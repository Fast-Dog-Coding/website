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

/**
 * Neon pooled endpoints differ from direct ones by a `-pooler` suffix on the
 * first DNS label. Strip that before comparing hosts.
 */
export function normalizeSyncHost(host: string): string {
  const lower = host.toLowerCase();
  const dot = lower.indexOf(".");
  const first = dot === -1 ? lower : lower.slice(0, dot);
  const rest = dot === -1 ? "" : lower.slice(dot);
  const normalizedFirst = first.endsWith("-pooler")
    ? first.slice(0, -"-pooler".length)
    : first;
  return `${normalizedFirst}${rest}`;
}

/** True when both URLs share the same host and database name. */
export function sameSyncHostAndDatabase(
  leftUrl: string,
  rightUrl: string,
): boolean {
  const left = parseDatabaseTarget(leftUrl);
  const right = parseDatabaseTarget(rightUrl);
  if (!left || !right) return false;
  return (
    normalizeSyncHost(left.host) === normalizeSyncHost(right.host) &&
    left.database === right.database
  );
}

/** Production deployment URLs that resume sync must not target. */
export const PRODUCTION_SYNC_REFUSAL_ENV_VARS = [
  "DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "POSTGRES_URL_NON_POOLING",
] as const;

/**
 * True when syncUrl matches any set Production database URL by host and
 * database name (after Neon pooler normalisation).
 */
export function syncUrlMatchesProductionDatabase(
  syncUrl: string,
  env: Record<string, string | undefined> = process.env,
): boolean {
  for (const name of PRODUCTION_SYNC_REFUSAL_ENV_VARS) {
    const value = env[name];
    if (typeof value !== "string" || value.trim() === "") continue;
    if (sameSyncHostAndDatabase(syncUrl, value.trim())) return true;
  }
  return false;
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
