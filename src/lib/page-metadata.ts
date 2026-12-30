/**
 * Per-page Metadata for route handlers.
 *
 * Titles come from `pages.title`. The root layout owns the
 * `%s | Fast Dog Coding` template, so this module never appends the site
 * name. Titles that already end with the site name are stripped here so
 * the template does not double the suffix.
 */

import type { Metadata, ResolvingMetadata } from "next";
import { canonicalPagePath } from "@/lib/page-path";

export const SITE_NAME = "Fast Dog Coding";

/** The one document title template, applied by the root layout. */
export const TITLE_TEMPLATE = `%s | ${SITE_NAME}`;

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
 * Canonical path, Open Graph and Twitter fields, and a title that will
 * not double the root layout template suffix.
 */
export async function buildPageMetadata(
  page: PageMetadataSource,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  // A page-level `openGraph` or `twitter` object replaces the parent's,
  // including the site-wide image from app/opengraph-image.tsx, so carry
  // images and twitter:site over. The X handle lives only in the root layout.
  const parentMetadata = await parent;
  const images = parentMetadata.openGraph?.images ?? [];
  const twitterImages = parentMetadata.twitter?.images ?? images;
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
      images,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: twitterImages,
      ...(parentMetadata.twitter?.site
        ? { site: parentMetadata.twitter.site }
        : {}),
    },
  };
}
