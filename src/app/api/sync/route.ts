/**
 * Resume sync webhook.
 *
 * Authorization matches POST /api/revalidate (Bearer REVALIDATION_SECRET).
 * Fetches the portfolio projection from resume-master, upserts exhibits and
 * testimonials in Staging Neon, and unpublishes catalog gallery pages that
 * left the projection. Publish revalidates after it copies Staging to
 * Production; this route does not revalidate.
 *
 *   POST /api/sync
 *   Authorization: Bearer <REVALIDATION_SECRET>
 *
 *   POST /api/sync?dryRun=true
 *   Authorization: Bearer <REVALIDATION_SECRET>
 *
 * dryRun=true (or dryRun=1) reports exhibits, testimonials, and gallery
 * pages that would be unpublished, and does not write.
 */

import { NextRequest } from "next/server";
import { getResume } from "@fastdogcoding/resume-master";
import { authorizeRevalidation } from "@/lib/revalidation-auth";
import { sameSyncHostAndDatabase } from "@/lib/sync-database-url";
import { getSyncPrismaClient } from "@/lib/sync-prisma";
import { syncResume } from "@/lib/sync-resume";

function resumeApiKey(): string | undefined {
  const key =
    process.env.RESUME_API_KEY || process.env.RESUME_API_KEY_PORTFOLIO;
  if (typeof key !== "string") return undefined;
  const trimmed = key.trim();
  return trimmed === "" ? undefined : trimmed;
}

function syncDatabaseUrl(): string | undefined {
  const value = process.env.SYNC_DATABASE_URL;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

function readDryRun(request: NextRequest): boolean {
  const value = request.nextUrl.searchParams.get("dryRun");
  if (value === null) return false;
  const normalized = value.trim().toLowerCase();
  return normalized === "1" || normalized === "true";
}

function redact(message: string, secrets: Array<string | undefined>): string {
  let redacted = message;
  for (const secret of secrets) {
    if (secret) redacted = redacted.split(secret).join("[redacted]");
  }
  return redacted;
}

export async function POST(request: NextRequest) {
  const denied = authorizeRevalidation(request);
  if (denied) return denied;

  const apiKey = resumeApiKey();
  if (!apiKey) {
    console.error("RESUME_API_KEY is not configured");
    return Response.json(
      { error: "Resume sync is not configured" },
      { status: 500 },
    );
  }

  const syncUrl = syncDatabaseUrl();
  if (!syncUrl) {
    console.error("SYNC_DATABASE_URL is not configured");
    return Response.json(
      { error: "Resume sync is not configured" },
      { status: 500 },
    );
  }

  if (
    process.env.VERCEL_ENV === "production" &&
    typeof process.env.DATABASE_URL === "string" &&
    process.env.DATABASE_URL.trim() !== "" &&
    sameSyncHostAndDatabase(syncUrl, process.env.DATABASE_URL.trim())
  ) {
    console.error(
      "Resume sync refused: SYNC_DATABASE_URL matches the Production database (host and database name); resume sync must not write the Production database",
    );
    return Response.json(
      { error: "Resume sync is not configured" },
      { status: 500 },
    );
  }

  try {
    const projection = await getResume(apiKey);
    const dryRun = readDryRun(request);
    const prisma = getSyncPrismaClient();
    const result = await syncResume(prisma, projection, { dryRun });
    return Response.json({
      synced: !dryRun,
      dryRun,
      exhibits: result.exhibits,
      testimonials: result.testimonials,
      retired: result.retired,
      revalidated: false,
      target: "staging",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Resume sync failed:", redact(message, [apiKey]));
    return Response.json(
      {
        error: "Resume sync failed",
        details: redact(message, [
          apiKey,
          process.env.REVALIDATION_SECRET,
          process.env.DATABASE_URL,
          process.env.DATABASE_URL_UNPOOLED,
          process.env.SYNC_DATABASE_URL,
        ]),
      },
      { status: 500 },
    );
  }
}
