/**
 * Database host helpers for the article importer.
 *
 * Printed output includes the host only — never userinfo or the query string.
 */

/** Hostname from a database URL, or null when the URL cannot be parsed. */
export function databaseHost(connectionString: string): string | null {
  try {
    const url = new URL(connectionString);
    const host = url.hostname.replace(/^\[|\]$/g, "");
    return host.length > 0 ? host : null;
  } catch {
    return null;
  }
}
