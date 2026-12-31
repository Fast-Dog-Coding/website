import type { MetadataRoute } from "next";
import { validateArticleData } from "@/lib/article-data";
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
  /** Raw `article` section JSONB when the page has one; never prose bodies. */
  articleData?: unknown;
}

/**
 * Absolute sitemap URL for a canonical page path.
 * Home (`/`) is the bare origin with no trailing slash.
 */
export function absoluteSitemapUrl(baseUrl: string, path: string): string {
  return path === "/" ? baseUrl : `${baseUrl}${path}`;
}

/**
 * `lastModified` for a sitemap entry: article `updated_at` or `published_at`
 * as a `YYYY-MM-DD` string when the page has valid article data; otherwise
 * the page row's `updatedAt`.
 */
function sitemapLastModified(page: SitemapSourcePage): Date | string {
  if (page.articleData === undefined) {
    return page.updatedAt;
  }

  const parsed = validateArticleData(page.articleData);
  if (!parsed.ok) {
    return page.updatedAt;
  }

  return parsed.data.updated_at ?? parsed.data.published_at;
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
      lastModified: sitemapLastModified(page),
      changeFrequency: "weekly",
      priority: page.slug === "home" && page.parentSlug == null ? 1 : 0.8,
    });
  }

  return entries;
}
