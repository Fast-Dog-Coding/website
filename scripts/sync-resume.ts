/**
 * Pull the portfolio projection from resume-master and upsert Staging in place.
 *
 *   npm run sync:db
 *   npm run sync:db -- --no-revalidate
 *   npm run sync:db -- --dry-run
 *
 * Catalog gallery pages whose project is absent from the projection are
 * unpublished (the row is kept). --dry-run prints the upsert and unpublish
 * sets and writes nothing.
 *
 * Writes use SYNC_DATABASE_URL, else DATABASE_URL_UNPOOLED, else DATABASE_URL.
 * This command does not revalidate; --no-revalidate is accepted as a no-op.
 * After a real sync, publish Staging to Production with npm run publish:content.
 */

import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { getResume } from "@fastdogcoding/resume-master";
import { pgPoolConfig } from "../src/lib/pg-config";
import {
  formatSyncDatabaseTargetLine,
  resolveSyncDatabaseUrl,
} from "../src/lib/sync-database-url";
import { syncResume } from "../src/lib/sync-resume";

function readApiKey(): string {
  const apiKey =
    process.env.RESUME_API_KEY || process.env.RESUME_API_KEY_PORTFOLIO;
  if (typeof apiKey !== "string" || apiKey.trim() === "") {
    throw new Error(
      "RESUME_API_KEY is not set. Set RESUME_API_KEY or RESUME_API_KEY_PORTFOLIO to the portfolio key issued by resume-master.",
    );
  }
  return apiKey.trim();
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  // --no-revalidate remains accepted for older scripts; sync never revalidates.
  const apiKey = readApiKey();
  const connectionString = resolveSyncDatabaseUrl();
  if (!connectionString) {
    throw new Error(
      "SYNC_DATABASE_URL, DATABASE_URL_UNPOOLED, or DATABASE_URL must be set.",
    );
  }

  const targetLine = formatSyncDatabaseTargetLine(connectionString);
  if (!targetLine) {
    throw new Error("Sync database URL is not a parseable database URL.");
  }
  console.log(`Sync target: ${targetLine}`);

  const projection = await getResume(apiKey);
  const pool = new Pool(pgPoolConfig(connectionString));
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const result = await syncResume(prisma, projection, { dryRun });
    const exhibitSummary = result.exhibits.join(", ") || "(none)";
    const testimonialSummary = result.testimonials.join(", ") || "(none)";
    const retiredSummary =
      result.retired.map((entry) => entry.slug).join(", ") || "(none)";
    const wrote = dryRun ? "Would upsert" : "Upserted";
    const retiredVerb = dryRun ? "Would unpublish" : "Unpublished";
    console.log(
      `${wrote} ${result.exhibits.length} exhibit${result.exhibits.length === 1 ? "" : "s"}: ${exhibitSummary}`,
    );
    console.log(
      `${wrote} ${result.testimonials.length} testimonial${result.testimonials.length === 1 ? "" : "s"}: ${testimonialSummary}`,
    );
    console.log(
      `${retiredVerb} ${result.retired.length} gallery exhibit${result.retired.length === 1 ? "" : "s"}: ${retiredSummary}`,
    );
    if (dryRun) {
      console.log("Dry run: no rows written.");
      return;
    }
    console.log("Run npm run publish:content to publish to Production.");
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exit(1);
});
