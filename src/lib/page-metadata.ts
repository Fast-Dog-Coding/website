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
import { SITE_OWNER_NAME } from "@/lib/site-copy";
import type { ArticleData } from "@/types";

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

/**
 * Visible label for a parent list page: nav label when set, otherwise
 * the page title with any trailing site-name suffix stripped.
 */
export function parentPageLabel(parent: {
  navLabel: string | null;
  title: string;
}): string {
  const navLabel = parent.navLabel?.trim();
  if (navLabel) return navLabel;
  return pageTitleForMetadata(parent.title);
}

export interface PageMetadataSource {
  title: string;
  metaDesc: string | null;
  slug: string;
  parentSlug: string | null;
}

/** Optional article fields and image handling for a page Metadata object. */
export interface BuildPageMetadataOptions {
  article?: ArticleData;
  /**
   * Omit copied parent Open Graph and Twitter images so a child-route
   * `opengraph-image` file can supply `og:image` and `twitter:image`.
   * Next.js applies a file-based image only when the current segment does
   * not set `images`. Top-level pages leave this unset.
   */
  skipCopiedImages?: boolean;
}

/** Author names for `article:author`, defaulting to the site owner. */
function articleAuthorNames(article: ArticleData): string[] {
  if (!article.authors || article.authors.length === 0) {
    return [SITE_OWNER_NAME];
  }
  return article.authors.map((author) => author.name);
}

/**
 * Canonical path, Open Graph and Twitter fields, and a title that will
 * not double the root layout template suffix.
 *
 * Pass `{ article }` for Field Notes children so Open Graph uses
 * `type: "article"` with calendar publish/update times and authors.
 * Dates stay as stored `YYYY-MM-DD` strings.
 *
 * Pass `{ skipCopiedImages: true }` on child pages so the colocated
 * `opengraph-image` file can set `og:image` and `twitter:image`. Copied
 * parent images would otherwise replace that file-based image.
 */
export async function buildPageMetadata(
  page: PageMetadataSource,
  parent: ResolvingMetadata,
  options?: BuildPageMetadataOptions,
): Promise<Metadata> {
  // A page-level `openGraph` or `twitter` object replaces the parent's,
  // including the site-wide image from app/opengraph-image.tsx, so carry
  // images and twitter:site over. The X handle lives only in the root layout.
  const parentMetadata = await parent;
  const skipCopiedImages = options?.skipCopiedImages === true;
  const images = parentMetadata.openGraph?.images ?? [];
  const twitterImages = parentMetadata.twitter?.images ?? images;
  const path = canonicalPagePath(page);
  const title = pageTitleForMetadata(page.title);
  const description = page.metaDesc ?? undefined;
  const article = options?.article;

  return {
    title,
    description,
    alternates: {
      canonical: path,
    },
    openGraph: article
      ? {
          type: "article",
          locale: "en_US",
          siteName: SITE_NAME,
          url: path,
          title,
          description,
          ...(skipCopiedImages ? {} : { images }),
          publishedTime: article.published_at,
          ...(article.updated_at ? { modifiedTime: article.updated_at } : {}),
          authors: articleAuthorNames(article),
        }
      : {
          type: "website",
          locale: "en_US",
          siteName: SITE_NAME,
          url: path,
          title,
          description,
          ...(skipCopiedImages ? {} : { images }),
        },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(skipCopiedImages ? {} : { images: twitterImages }),
      ...(parentMetadata.twitter?.site
        ? { site: parentMetadata.twitter.site }
        : {}),
    },
  };
}
