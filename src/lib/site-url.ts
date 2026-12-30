/**
 * Canonical public site origin.
 *
 * Every absolute URL (metadata base, canonical, Open Graph, sitemap,
 * robots) should go through `siteBaseUrl` so trailing slashes stay off
 * and the fallback host stays consistent.
 */

export const DEFAULT_SITE_URL = "https://www.fastdogcoding.com";

export function stripTrailingSlashes(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

/**
 * Normalized site origin from `NEXT_PUBLIC_SITE_URL`, or the canonical
 * production host when that env is unset or blank.
 */
export function siteBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL;
  if (typeof raw === "string" && raw.trim() !== "") {
    return stripTrailingSlashes(raw);
  }
  return DEFAULT_SITE_URL;
}
