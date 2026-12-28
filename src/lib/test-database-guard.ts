/**
 * Refuse to run tests against anything but a loopback database.
 *
 * The guard only parses URLs. It does not open a socket, look up DNS, or
 * import the Prisma client or `pg`.
 *
 * Unset and empty values are allowed. A parseable URL is allowed only when
 * its host is localhost, 127.0.0.1, or ::1. Anything else throws. The error
 * names the variable and, when one could be parsed, the host. It never
 * includes userinfo or the connection string.
 */

export const TEST_DATABASE_URL_ENV_VARS = [
  "DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "POSTGRES_URL",
  "POSTGRES_PRISMA_URL",
  "POSTGRES_URL_NON_POOLING",
  "POSTGRES_URL_NO_SSL",
] as const;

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

export function assertLocalTestDatabase(
  env: Record<string, string | undefined> = process.env,
): void {
  for (const name of TEST_DATABASE_URL_ENV_VARS) {
    const value = env[name];
    if (value === undefined || value === "") continue;

    const host = databaseHost(value);
    if (host === undefined) {
      throw new Error(`${name} is not a parseable database URL.`);
    }
    if (!LOOPBACK_HOSTS.has(host)) {
      throw new Error(`${name} host ${host} is not a local test database.`);
    }
  }
}
