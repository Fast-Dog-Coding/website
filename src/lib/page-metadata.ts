/**
 * Per-page Metadata for route handlers.
 *
 * Titles come from `pages.title`. The root layout owns the
 * `%s | Fast Dog Coding` template, so this module never appends the site
 * name. Titles that already end with the site name are stripped here so
 * the template does not double the suffix.
 */

import type { Metadata } from "next";
import { canonicalPagePath } from "@/lib/page-path";

export const SITE_NAME = "Fast Dog Coding";

const SITE_NAME_SUFFIXES = [
  ` — ${SITE_NAME}`,
  ` | ${SITE_NAME}`,
  ` - ${SITE_NAME}`,
] as const;

/**
 * Page title for the document title template and Open Graph.
 * Strips a trailing site-name suffix when the stored title already
 * includes one; does not append the site name.
 */
export function pageTitleForMetadata(title: string): string {
  const trimmed = title.trim();
  for (const suffix of SITE_NAME_SUFFIXES) {
    if (trimmed.endsWith(suffix)) {
      return trimmed.slice(0, -suffix.length).trimEnd();
    }
  }
  return trimmed;
}

export interface PageMetadataSource {
  title: string;
  metaDesc: string | null;
  slug: string;
  parentSlug: string | null;
}

/**
 * Canonical path, Open Graph website fields, and a title that will not
 * double the root layout template suffix.
 */
export function buildPageMetadata(page: PageMetadataSource): Metadata {
  const path = canonicalPagePath(page);
  const title = pageTitleForMetadata(page.title);
  const description = page.metaDesc ?? undefined;

  return {
    title,
    description,
    alternates: {
      canonical: path,
    },
    openGraph: {
      type: "website",
      locale: "en_US",
      siteName: SITE_NAME,
      url: path,
      title,
      description,
    },
  };
}
