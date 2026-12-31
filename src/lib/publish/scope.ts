/**
 * Which pages Publish owns.
 *
 * Publish owns the `writing` page and every descendant by `parent_slug`,
 * plus the named pages in {@link PUBLISH_NAMED_PAGE_SLUGS}. Every other
 * page is out of scope.
 */

import type { PublishPage, PublishSection, PublishSnapshot } from "./types";

export const PUBLISH_ROOT_SLUG = "writing";
export const PUBLISH_NAMED_PAGE_SLUGS = ["home"] as const;
export const GALLERY_PARENT_SLUG = "gallery";
export const RESUME_SYNC_SECTION_TYPES = ["exhibit", "testimonial"] as const;

export function isNamedPublishPage(slug: string): boolean {
  return (PUBLISH_NAMED_PAGE_SLUGS as readonly string[]).includes(slug);
}

/**
 * True when `page` is `writing`, a descendant of `writing`, or a named
 * Publish page. Walks `parent_slug` on the snapshot that owns `page`.
 */
export function isPublishOwnedPage(
  page: PublishPage,
  pages: readonly PublishPage[],
): boolean {
  if (page.slug === PUBLISH_ROOT_SLUG || isNamedPublishPage(page.slug)) {
    return true;
  }

  const bySlug = new Map(pages.map((row) => [row.slug, row]));
  const seen = new Set<string>();
  let current: PublishPage | undefined = page;

  while (current?.parentSlug) {
    if (seen.has(current.slug)) return false;
    seen.add(current.slug);
    if (current.parentSlug === PUBLISH_ROOT_SLUG) return true;
    current = bySlug.get(current.parentSlug);
  }

  return false;
}

export function publishOwnedPages(
  pages: readonly PublishPage[],
): PublishPage[] {
  return pages.filter((page) => isPublishOwnedPage(page, pages));
}

export function isGalleryChild(page: PublishPage): boolean {
  return page.parentSlug === GALLERY_PARENT_SLUG;
}

function sectionPlacedOnGalleryChild(
  sectionId: string,
  snapshot: PublishSnapshot,
): boolean {
  const pagesById = new Map(snapshot.pages.map((page) => [page.id, page]));
  return snapshot.placements.some((placement) => {
    if (placement.sectionId !== sectionId) return false;
    const page = pagesById.get(placement.pageId);
    return page !== undefined && isGalleryChild(page);
  });
}

/**
 * Resume sync owns exhibit and testimonial sections, and any section
 * placed on a child page of `gallery`. Publish never writes those rows.
 */
export function isResumeOwnedSection(
  section: PublishSection,
  staging: PublishSnapshot,
  production: PublishSnapshot,
): boolean {
  if ((RESUME_SYNC_SECTION_TYPES as readonly string[]).includes(section.type)) {
    return true;
  }
  return (
    sectionPlacedOnGalleryChild(section.id, staging) ||
    sectionPlacedOnGalleryChild(section.id, production)
  );
}
