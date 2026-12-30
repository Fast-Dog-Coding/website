/**
 * Canonical public path for a page.
 * Home is `/`. A child is `/<parent-slug>/<slug>`. Any other top-level
 * page is `/<slug>`.
 */
export function canonicalPagePath(page: {
  slug: string;
  parentSlug: string | null;
}): string {
  if (page.parentSlug) {
    return `/${page.parentSlug}/${page.slug}`;
  }
  if (page.slug === "home") {
    return "/";
  }
  return `/${page.slug}`;
}
