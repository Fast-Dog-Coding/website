/**
 * CLI wiring for Publish.
 *
 * Dry run is the default. `--write` applies the plan to Production inside
 * one locked repeatable-read transaction, then revalidates unless
 * `--skip-revalidate` is set. The CLI reads `STAGING_DATABASE_URL`,
 * `PRODUCTION_DATABASE_URL`, and, for a write that revalidates,
 * `REVALIDATION_SECRET`.
 */

import { revalidateSite, resolveSiteUrl } from "@/lib/revalidate-site";
import { computePublishPlan } from "./diff";
import { formatPublishPlan, formatPublishPlanJson } from "./format";
import {
  readPublishSnapshot,
  readPublishSnapshotFromClient,
  type PublishQueryClient,
} from "./snapshot";
import {
  planHasChanges,
  planHasRefusals,
  type PublishPlan,
  type PublishSnapshot,
} from "./types";
import {
  formatDatabaseTarget,
  parseDatabaseTarget,
  sameDatabaseTarget,
} from "./url";
import {
  beginProductionWrite,
  commitProductionWrite,
  executePublishPlan,
  openProductionWriteClient,
  rollbackProductionWrite,
} from "./write";

export interface PublishCliArgs {
  write: boolean;
  json: boolean;
  skipRevalidate: boolean;
}

export interface PublishCliIo {
  env: Record<string, string | undefined>;
  readSnapshot?: (connectionString: string) => Promise<PublishSnapshot>;
  openProductionWrite?: (
    connectionString: string,
  ) => Promise<{ client: PublishQueryClient; close: () => Promise<void> }>;
  revalidate?: () => Promise<void>;
  resolveSiteUrl?: () => string;
  log: (message: string) => void;
  error: (message: string) => void;
}

export class PublishCliError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PublishCliError";
  }
}

function fail(message: string): never {
  throw new PublishCliError(message);
}

/** Parse Publish argv (without `node` and the script path). */
export function parsePublishArgs(argv: string[]): PublishCliArgs {
  let write = false;
  let json = false;
  let skipRevalidate = false;

  for (const arg of argv) {
    if (arg === "--dry-run") {
      continue;
    }
    if (arg === "--write") {
      write = true;
      continue;
    }
    if (arg === "--json") {
      json = true;
      continue;
    }
    if (arg === "--skip-revalidate") {
      skipRevalidate = true;
      continue;
    }
    if (arg.startsWith("-")) {
      fail(`unknown flag: ${arg}`);
    }
    fail(`unexpected argument: ${arg}`);
  }

  if (skipRevalidate && !write) {
    fail("--skip-revalidate requires --write");
  }

  return { write, json, skipRevalidate };
}

function requiredUrl(
  env: Record<string, string | undefined>,
  name: "STAGING_DATABASE_URL" | "PRODUCTION_DATABASE_URL",
): string {
  const value = env[name];
  if (typeof value !== "string" || value.trim() === "") {
    fail(`${name} is not set`);
  }
  return value.trim();
}

function requiredSecret(env: Record<string, string | undefined>): void {
  const value = env.REVALIDATION_SECRET;
  if (typeof value !== "string" || value.trim() === "") {
    fail("REVALIDATION_SECRET is not set");
  }
}

function exitCodeForPlan(plan: PublishPlan): number {
  return planHasRefusals(plan) ? 2 : 0;
}

function printPlan(
  plan: PublishPlan,
  json: boolean,
  log: (message: string) => void,
): void {
  if (json) {
    log(formatPublishPlanJson(plan));
  } else {
    log(formatPublishPlan(plan));
  }
}

function requireDatabaseUrls(env: Record<string, string | undefined>): {
  stagingUrl: string;
  productionUrl: string;
} {
  const stagingUrl = requiredUrl(env, "STAGING_DATABASE_URL");
  const productionUrl = requiredUrl(env, "PRODUCTION_DATABASE_URL");
  const stagingTarget = parseDatabaseTarget(stagingUrl);
  const productionTarget = parseDatabaseTarget(productionUrl);
  if (!stagingTarget) {
    fail("STAGING_DATABASE_URL is not a parseable database URL");
  }
  if (!productionTarget) {
    fail("PRODUCTION_DATABASE_URL is not a parseable database URL");
  }
  if (sameDatabaseTarget(stagingTarget, productionTarget)) {
    fail(
      "STAGING_DATABASE_URL and PRODUCTION_DATABASE_URL point at the same host and database",
    );
  }
  return { stagingUrl, productionUrl };
}

async function runDryRun(
  args: PublishCliArgs,
  io: PublishCliIo,
): Promise<number> {
  const { stagingUrl, productionUrl } = requireDatabaseUrls(io.env);
  const stagingTarget = parseDatabaseTarget(stagingUrl);
  const productionTarget = parseDatabaseTarget(productionUrl);
  if (!stagingTarget || !productionTarget) {
    fail("database URL is not parseable");
  }

  io.log(`Staging: ${formatDatabaseTarget(stagingTarget)}`);
  io.log(`Production: ${formatDatabaseTarget(productionTarget)}`);

  const readSnapshot = io.readSnapshot ?? readPublishSnapshot;
  const staging = await readSnapshot(stagingUrl);
  const production = await readSnapshot(productionUrl);
  const plan = computePublishPlan(staging, production);
  printPlan(plan, args.json, io.log);
  return exitCodeForPlan(plan);
}

async function runWrite(
  args: PublishCliArgs,
  io: PublishCliIo,
): Promise<number> {
  if (typeof io.env.VERCEL === "string") {
    fail("Publish never runs from a Vercel deployment");
  }

  const { stagingUrl, productionUrl } = requireDatabaseUrls(io.env);
  if (!args.skipRevalidate) {
    requiredSecret(io.env);
  }

  const stagingTarget = parseDatabaseTarget(stagingUrl);
  const productionTarget = parseDatabaseTarget(productionUrl);
  if (!stagingTarget || !productionTarget) {
    fail("database URL is not parseable");
  }

  io.log(`Staging: ${formatDatabaseTarget(stagingTarget)}`);
  io.log(`Production: ${formatDatabaseTarget(productionTarget)}`);

  const readSnapshot = io.readSnapshot ?? readPublishSnapshot;
  const staging = await readSnapshot(stagingUrl);

  const openProductionWrite =
    io.openProductionWrite ?? openProductionWriteClient;
  const session = await openProductionWrite(productionUrl);
  let finished = false;
  try {
    await beginProductionWrite(session.client);
    const production = await readPublishSnapshotFromClient(session.client);
    const plan = computePublishPlan(staging, production);
    printPlan(plan, args.json, io.log);

    if (planHasRefusals(plan)) {
      await rollbackProductionWrite(session.client);
      finished = true;
      return 2;
    }
    if (!planHasChanges(plan)) {
      await rollbackProductionWrite(session.client);
      finished = true;
      io.log("Nothing to publish.");
      return 0;
    }

    await executePublishPlan(session.client, plan);
    await commitProductionWrite(session.client);
    finished = true;
  } catch (error: unknown) {
    if (!finished) {
      await rollbackProductionWrite(session.client);
    }
    throw error;
  } finally {
    await session.close();
  }

  if (args.skipRevalidate) {
    return 0;
  }

  const origin = (io.resolveSiteUrl ?? (() => resolveSiteUrl()))();
  io.log(origin);
  try {
    await (io.revalidate ?? (() => revalidateSite()))();
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    io.error(message);
    io.error("Publish succeeded. The cache is stale. Run npm run revalidate.");
    return 3;
  }

  return 0;
}

/**
 * Run the planner or the write path. Returns a process exit code. Does not
 * call `process.exit`.
 */
export async function runPublishCli(
  argv: string[],
  io: PublishCliIo,
): Promise<number> {
  try {
    const args = parsePublishArgs(argv);
    if (args.write) {
      return await runWrite(args, io);
    }
    return await runDryRun(args, io);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    io.error(message);
    return 1;
  }
}
