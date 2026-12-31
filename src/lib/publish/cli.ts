/**
 * CLI wiring for the Publish planner.
 *
 * Dry run is the default. `--write` is not built yet. `--dry-run` is
 * accepted and ignored. The CLI reads only `STAGING_DATABASE_URL` and
 * `PRODUCTION_DATABASE_URL`.
 */

import { computePublishPlan } from "./diff";
import { formatPublishPlan, formatPublishPlanJson } from "./format";
import { readPublishSnapshot } from "./snapshot";
import {
  planHasRefusals,
  type PublishPlan,
  type PublishSnapshot,
} from "./types";
import {
  formatDatabaseTarget,
  parseDatabaseTarget,
  sameDatabaseTarget,
} from "./url";

export interface PublishCliArgs {
  write: boolean;
  json: boolean;
}

export interface PublishCliIo {
  env: Record<string, string | undefined>;
  readSnapshot?: (connectionString: string) => Promise<PublishSnapshot>;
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
    if (arg.startsWith("-")) {
      fail(`unknown flag: ${arg}`);
    }
    fail(`unexpected argument: ${arg}`);
  }

  return { write, json };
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

function exitCodeForPlan(plan: PublishPlan): number {
  return planHasRefusals(plan) ? 2 : 0;
}

/**
 * Run the planner. Returns a process exit code. Does not call
 * `process.exit`.
 */
export async function runPublishCli(
  argv: string[],
  io: PublishCliIo,
): Promise<number> {
  try {
    const args = parsePublishArgs(argv);
    if (args.write) {
      fail("the write path is not built yet");
    }

    const stagingUrl = requiredUrl(io.env, "STAGING_DATABASE_URL");
    const productionUrl = requiredUrl(io.env, "PRODUCTION_DATABASE_URL");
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

    io.log(`Staging: ${formatDatabaseTarget(stagingTarget)}`);
    io.log(`Production: ${formatDatabaseTarget(productionTarget)}`);

    const readSnapshot = io.readSnapshot ?? readPublishSnapshot;
    const staging = await readSnapshot(stagingUrl);
    const production = await readSnapshot(productionUrl);
    const plan = computePublishPlan(staging, production);

    if (args.json) {
      io.log(formatPublishPlanJson(plan));
    } else {
      io.log(formatPublishPlan(plan));
    }

    return exitCodeForPlan(plan);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    io.error(message);
    return 1;
  }
}
