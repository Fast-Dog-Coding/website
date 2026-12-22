/**
 * Refuse to seed anything but a local database.
 *
 * Seed clears pages/sections/page_sections. That must never run against
 * Staging or Production. The guard only parses URLs for the host check; it
 * does not open a socket or look up DNS. Error messages name the variable
 * and host when known, and never include userinfo or the connection string.
 *
 * Rules:
 * - Host must be localhost, 127.0.0.1, or ::1.
 * - The pages table must be empty, unless ALLOW_NON_EMPTY_LOCAL_SEED is set.
 * - The override only applies on a local host; a remote host always refuses.
 */

export const SEED_DATABASE_URL_ENV_VARS = [
  "DATABASE_URL_UNPOOLED",
  "DATABASE_URL",
] as const;

export const ALLOW_NON_EMPTY_LOCAL_SEED = "ALLOW_NON_EMPTY_LOCAL_SEED";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

function databaseHost(connectionString: string): string | undefined {
  try {
    const url = new URL(connectionString);
    const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    if (host.length === 0) return undefined;
    return host;
  } catch {
    return undefined;
  }
}

export function isTruthyEnvFlag(value: string | undefined): boolean {
  if (value === undefined) return false;
  const trimmed = value.trim().toLowerCase();
  return trimmed !== "" && trimmed !== "0" && trimmed !== "false";
}

export type SeedDatabaseGuardInput = {
  env?: Record<string, string | undefined>;
  pageCount: number;
};

/**
 * Resolve the connection string seed would use (unpooled preferred).
 */
export function resolveSeedConnectionString(
  env: Record<string, string | undefined> = process.env,
): { name: string; value: string } | undefined {
  for (const name of SEED_DATABASE_URL_ENV_VARS) {
    const value = env[name];
    if (value !== undefined && value !== "") {
      return { name, value };
    }
  }
  return undefined;
}

export function assertSeedDatabaseAllowed({
  env = process.env,
  pageCount,
}: SeedDatabaseGuardInput): void {
  const resolved = resolveSeedConnectionString(env);
  if (resolved === undefined) {
    throw new Error(
      "Seed refused: DATABASE_URL_UNPOOLED and DATABASE_URL are unset or empty.",
    );
  }

  const host = databaseHost(resolved.value);
  if (host === undefined) {
    throw new Error(`${resolved.name} is not a parseable database URL.`);
  }
  if (!LOOPBACK_HOSTS.has(host)) {
    throw new Error(
      `Seed refused: ${resolved.name} host ${host} is not a local database.`,
    );
  }

  if (pageCount > 0 && !isTruthyEnvFlag(env[ALLOW_NON_EMPTY_LOCAL_SEED])) {
    throw new Error(
      `Seed refused: pages table has ${pageCount} row${pageCount === 1 ? "" : "s"}. ` +
        `Re-seeding a non-empty local database requires ${ALLOW_NON_EMPTY_LOCAL_SEED}=1.`,
    );
  }
}
