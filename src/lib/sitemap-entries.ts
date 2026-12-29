import type { MetadataRoute } from "next";
import { canonicalPagePath } from "@/lib/page-path";
import { isPageVisible, type PageStatus } from "@/lib/page-visibility";

/**
 * Pages the public site will serve.
 *
 * Gallery grids, page routes, and this sitemap all key off `pages.status`
 * through the shared visibility helper. Resume sync retires a stale exhibit
 * by setting `status` to `archived` and leaving
 * the row in place, so the URL drops out of the sitemap and 404s.
 */

export interface SitemapSourcePage {
  slug: string;
  parentSlug: string | null;
  updatedAt: Date;
  status: PageStatus;
  parent?: { status: PageStatus } | null;
}

/**
 * Absolute sitemap URL for a canonical page path.
 * Home (`/`) is the bare origin with no trailing slash.
 */
export function absoluteSitemapUrl(baseUrl: string, path: string): string {
  return path === "/" ? baseUrl : `${baseUrl}${path}`;
}

/**
 * Sitemap entries for pages visible in the current environment.
 * Paths match T1.9 canonical routes: `/` for home, `/<slug>`, or
 * `/<parent>/<slug>` for gallery exhibits.
 */
export function publishedSitemapEntries(
  pages: readonly SitemapSourcePage[],
  baseUrl: string,
): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];

  for (const page of pages) {
    if (!isPageVisible(page)) continue;

    const path = canonicalPagePath(page);

    entries.push({
      url: absoluteSitemapUrl(baseUrl, path),
      lastModified: page.updatedAt,
      changeFrequency: "weekly",
      priority: page.slug === "home" && page.parentSlug == null ? 1 : 0.8,
    });
  }

  return entries;
}
