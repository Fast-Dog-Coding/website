/**
 * CLI wiring for the Markdown article importer.
 *
 * Dry run is the default. Writes require `--write`. Production writes also
 * require `--yes-production`, checked before any connection is opened.
 */

import { readFileSync } from "node:fs";
import { databaseHost } from "./host";
import { parseArticleFile } from "./parse";
import { buildImportPlan, planHasWrites } from "./plan";
import { formatImportReport } from "./report";
import type { ArticleImportDb } from "./types";

export type ImportTarget = "staging" | "production";

export interface ImportCliArgs {
  file: string;
  target: ImportTarget;
  write: boolean;
  yesProduction: boolean;
}

export interface ImportCliIo {
  env: Record<string, string | undefined>;
  readFile?: (path: string) => string;
  connect: (connectionString: string) => Promise<{
    db: ArticleImportDb;
    close: () => Promise<void>;
  }>;
  log: (message: string) => void;
  error: (message: string) => void;
}

export class ImportCliError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportCliError";
  }
}

function fail(message: string): never {
  throw new ImportCliError(message);
}

function readFlagValue(
  argv: string[],
  index: number,
  flag: string,
): { value: string; nextIndex: number } {
  const current = argv[index];
  if (current.startsWith(`${flag}=`)) {
    return { value: current.slice(flag.length + 1), nextIndex: index };
  }
  const next = argv[index + 1];
  if (next === undefined || next.startsWith("-")) {
    fail(`${flag} requires a value`);
  }
  return { value: next, nextIndex: index + 1 };
}

/** Parse importer argv (without `node` and the script path). */
export function parseImportArgs(argv: string[]): ImportCliArgs {
  let file: string | undefined;
  let target: ImportTarget | undefined;
  let write = false;
  let yesProduction = false;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--write") {
      write = true;
      continue;
    }
    if (arg === "--yes-production") {
      yesProduction = true;
      continue;
    }
    if (arg === "--target" || arg.startsWith("--target=")) {
      const parsed = readFlagValue(argv, index, "--target");
      if (parsed.value !== "staging" && parsed.value !== "production") {
        fail("--target must be staging or production");
      }
      target = parsed.value;
      index = parsed.nextIndex;
      continue;
    }
    if (arg.startsWith("-")) {
      fail(`unknown flag: ${arg}`);
    }
    if (file !== undefined) {
      fail("expected a single Markdown file");
    }
    file = arg;
  }

  if (!file) fail("missing Markdown file");
  if (!target) fail("missing --target");

  return { file, target, write, yesProduction };
}

function importDatabaseUrl(env: Record<string, string | undefined>): string {
  const value = env.IMPORT_DATABASE_URL;
  if (typeof value !== "string" || value.trim() === "") {
    fail("IMPORT_DATABASE_URL is not set");
  }
  return value.trim();
}

/**
 * Run the importer. Returns a process exit code. Does not call
 * `process.exit`.
 */
export async function runImportCli(
  argv: string[],
  io: ImportCliIo,
): Promise<number> {
  try {
    const args = parseImportArgs(argv);

    if (args.target === "production" && args.write && !args.yesProduction) {
      fail("refusing to write to production without --yes-production");
    }

    const connectionString = importDatabaseUrl(io.env);
    const host = databaseHost(connectionString);
    if (!host) {
      fail("IMPORT_DATABASE_URL is not a parseable database URL");
    }

    io.log(`Target: ${args.target}`);
    io.log(`Database host: ${host}`);

    const readFile =
      io.readFile ?? ((path: string) => readFileSync(path, "utf8"));
    const article = parseArticleFile(readFile(args.file));

    const connection = await io.connect(connectionString);
    try {
      const snapshot = await connection.db.loadSnapshot(article.slug);
      const plan = buildImportPlan(snapshot, article);
      io.log(formatImportReport(plan, { write: args.write }));

      if (!args.write) {
        io.log("Dry run: no rows written.");
        return 0;
      }

      if (!planHasWrites(plan)) {
        io.log("No rows written.");
        return 0;
      }

      await connection.db.applyPlan(plan);
      io.log(
        "Cached pages may need `npm run revalidate`. The importer does not revalidate.",
      );
      return 0;
    } finally {
      await connection.close();
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    io.error(message);
    return 1;
  }
}
