/**
 * Database URL helpers for Publish.
 *
 * Printed output includes host and database name only — never userinfo or
 * the query string.
 */

export interface DatabaseTarget {
  host: string;
  port: string;
  database: string;
}

function stripBrackets(host: string): string {
  return host.replace(/^\[|\]$/g, "");
}

/** Parse host, port, and database name from a database URL. */
export function parseDatabaseTarget(
  connectionString: string,
): DatabaseTarget | null {
  try {
    const url = new URL(connectionString);
    const host = stripBrackets(url.hostname).toLowerCase();
    const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
    if (host.length === 0 || database.length === 0) return null;
    return {
      host,
      port: url.port || "5432",
      database,
    };
  } catch {
    return null;
  }
}

export function formatDatabaseTarget(target: DatabaseTarget): string {
  return `${target.host}/${target.database}`;
}

export function sameDatabaseTarget(
  left: DatabaseTarget,
  right: DatabaseTarget,
): boolean {
  return (
    left.host === right.host &&
    left.port === right.port &&
    left.database === right.database
  );
}
