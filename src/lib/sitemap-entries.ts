import type { MetadataRoute } from "next";
import { isPageVisible, type PageStatus } from "@/lib/page-visibility";

/**
 * Pages the public site will serve.
 *
 * Gallery grids, page routes, and this sitemap all key off `pages.status`
 * through the shared visibility helper. Resume sync retires a stale exhibit
 * by setting `status` to `archived` (and `isPublished` to false) and leaving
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
 * Sitemap entries for pages visible in the current environment.
 * Home is the site origin. A gallery exhibit is `/{parentSlug}/{slug}`
 * (the same path GalleryGrid links to).
 */
export function publishedSitemapEntries(
  pages: readonly SitemapSourcePage[],
  baseUrl: string,
): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];

  for (const page of pages) {
    if (!isPageVisible(page)) continue;

    const path = page.parentSlug
      ? `/${page.parentSlug}/${page.slug}`
      : `/${page.slug}`;
    const routeUrl = page.slug === "home" && !page.parentSlug ? "" : path;

    entries.push({
      url: `${baseUrl}${routeUrl}`,
      lastModified: page.updatedAt,
      changeFrequency: "weekly",
      priority: page.slug === "home" ? 1 : 0.8,
    });
  }

  return entries;
}
