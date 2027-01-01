/**
 * Resolve and describe the database URL used by resume sync.
 *
 * Printed output includes host and database name only — never userinfo or
 * the query string.
 */

import { formatDatabaseTarget, parseDatabaseTarget } from "@/lib/publish/url";

/**
 * Prefer SYNC_DATABASE_URL, then DATABASE_URL_UNPOOLED, then DATABASE_URL.
 */
export function resolveSyncDatabaseUrl(
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  for (const name of [
    "SYNC_DATABASE_URL",
    "DATABASE_URL_UNPOOLED",
    "DATABASE_URL",
  ] as const) {
    const value = env[name];
    if (typeof value === "string" && value.trim() !== "") {
      return value.trim();
    }
  }
  return undefined;
}

/** True when both URLs share the same host and database name. */
export function sameSyncHostAndDatabase(
  leftUrl: string,
  rightUrl: string,
): boolean {
  const left = parseDatabaseTarget(leftUrl);
  const right = parseDatabaseTarget(rightUrl);
  if (!left || !right) return false;
  return left.host === right.host && left.database === right.database;
}

/**
 * One-line host/database label for CLI output, or null when the URL cannot
 * be parsed.
 */
export function formatSyncDatabaseTargetLine(
  connectionString: string,
): string | null {
  const target = parseDatabaseTarget(connectionString);
  if (!target) return null;
  return formatDatabaseTarget(target);
}
