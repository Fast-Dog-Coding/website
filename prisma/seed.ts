/**
 * Database Seed — local bootstrap only
 *
 * Static pages and sections (home, services, about, contact, legal, privacy,
 * gallery index, testimonials index, CTAs) come from seed-content.ts.
 *
 * Exhibits and testimonials are upserted from the resume-master portfolio
 * projection when RESUME_API_KEY (or RESUME_API_KEY_PORTFOLIO) is set.
 * Without a key, the shell still seeds and a message explains how to sync.
 *
 * Guards (see src/lib/seed-database-guard.ts):
 * - Host must be loopback (localhost / 127.0.0.1 / ::1) — checked before
 *   opening a pool or querying.
 * - pages must be empty, unless ALLOW_NON_EMPTY_LOCAL_SEED=1 (local only).
 *
 * Run with: npx prisma db seed
 */

import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { getResume } from "@fastdogcoding/resume-master";
import { pgPoolConfig } from "../src/lib/pg-config";
import {
  assertSeedDatabaseAllowed,
  assertSeedHostAllowed,
} from "../src/lib/seed-database-guard";
import { syncResume } from "../src/lib/sync-resume";
import { seedStaticSite } from "./seed-content";

function resumeApiKey(): string | undefined {
  const key =
    process.env.RESUME_API_KEY || process.env.RESUME_API_KEY_PORTFOLIO;
  if (typeof key !== "string") return undefined;
  const trimmed = key.trim();
  return trimmed === "" ? undefined : trimmed;
}

async function main() {
  console.log("🌱 Seeding database...");

  // Refuse remote / missing URLs before any pool or query.
  assertSeedHostAllowed();

  const connectionString =
    process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  const pool = new Pool(pgPoolConfig(connectionString));
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    const existingPageCount = await prisma.page.count();
    assertSeedDatabaseAllowed({ pageCount: existingPageCount });

    // ── Clear existing data (local empty DB, or ALLOW_NON_EMPTY_LOCAL_SEED) ──
    await prisma.pageSection.deleteMany();
    await prisma.section.deleteMany();
    await prisma.page.deleteMany();

    await seedStaticSite(prisma);

    const apiKey = resumeApiKey();
    if (apiKey) {
      console.log("↻ Syncing exhibits and testimonials from resume-master...");
      const projection = await getResume(apiKey);
      const result = await syncResume(prisma, projection);
      const retiredNote =
        result.retired.length > 0
          ? `; unpublished ${result.retired.length} stale gallery exhibit${result.retired.length === 1 ? "" : "s"}`
          : "";
      console.log(
        `   ↳ synced ${result.exhibits.length} exhibits and ${result.testimonials.length} testimonials${retiredNote}`,
      );
    } else {
      console.log(
        "RESUME_API_KEY is not set (RESUME_API_KEY_PORTFOLIO is also unset). " +
          "Skipped resume-master sync — exhibits and testimonials were not seeded. " +
          "Set a portfolio API key and re-run prisma db seed, or run npm run sync:db.",
      );
    }

    const seededPageCount = await prisma.page.count();
    const sectionCount = await prisma.section.count();
    const placementCount = await prisma.pageSection.count();
    console.log(
      `✅ Seeded ${seededPageCount} pages, ${sectionCount} sections, ${placementCount} placements.`,
    );

    const ctaDefault = await prisma.section.findUnique({
      where: { slug: "cta-default" },
    });
    if (ctaDefault) {
      const ctaPlacements = await prisma.pageSection.count({
        where: { sectionId: ctaDefault.id },
      });
      console.log(
        `   ↳ cta-default reused on ${ctaPlacements} pages (zero duplication)`,
      );
    }

    const testimonialAndrew = await prisma.section.findUnique({
      where: { slug: "testimonial-andrew" },
    });
    if (testimonialAndrew) {
      const testimonialAndrewPlacements = await prisma.pageSection.count({
        where: { sectionId: testimonialAndrew.id },
      });
      console.log(
        `   ↳ testimonial-andrew reused on ${testimonialAndrewPlacements} pages`,
      );
    }
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error("❌ Seed failed:", error);
  process.exit(1);
});
