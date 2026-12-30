/**
 * Slugs an article importer must not claim.
 *
 * Includes App Router and metadata routes, plus every seeded top-level
 * page slug. `pages.slug` stays globally unique; this list is only a
 * reservation check for future article URLs.
 */

export const RESERVED_ARTICLE_SLUGS = [
  "api",
  "series",
  "sitemap.xml",
  "robots.txt",
  "feed.xml",
  "gallery",
  "services",
  "about",
  "contact",
  "testimonials",
  "legal",
  "privacy",
  "home",
] as const;

export type ReservedArticleSlug = (typeof RESERVED_ARTICLE_SLUGS)[number];

const RESERVED_ARTICLE_SLUG_SET: ReadonlySet<string> = new Set(
  RESERVED_ARTICLE_SLUGS,
);

/** Whether `slug` is reserved and cannot be used as an article slug. */
export function isReservedArticleSlug(slug: string): boolean {
  return RESERVED_ARTICLE_SLUG_SET.has(slug);
}
