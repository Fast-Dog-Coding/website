/**
 * Canonical paths and route decisions for top-level and child pages.
 *
 * A hidden or unknown slug is never redirected. Visibility uses the same
 * `status` + `VERCEL_ENV` rule as the rest of the site, including the
 * parent-visibility rule for children.
 */

import { isPageVisible, type PageStatus } from "@/lib/page-visibility";
import { prisma } from "@/lib/prisma";

export type PageRouteDecision =
  | { kind: "render" }
  | { kind: "redirect"; path: string }
  | { kind: "notFound" };

interface RoutablePage {
  slug: string;
  parentSlug: string | null;
  status: PageStatus;
  parent: { status: PageStatus } | null;
}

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

async function loadPageBySlug(slug: string): Promise<RoutablePage | null> {
  return prisma.page.findUnique({
    where: { slug },
    select: {
      slug: true,
      parentSlug: true,
      status: true,
      parent: { select: { status: true } },
    },
  });
}

function visiblePage(page: RoutablePage | null): RoutablePage | null {
  if (!page || !isPageVisible(page)) {
    return null;
  }
  return page;
}

/**
 * Resolve `/<slug>`.
 * `/home` redirects to `/`. A visible child slug redirects to its
 * canonical `/<parent>/<slug>` path. Hidden and unknown slugs 404.
 */
export async function resolveTopLevelPageRoute(
  slug: string,
): Promise<PageRouteDecision> {
  const page = visiblePage(await loadPageBySlug(slug));
  if (!page) {
    return { kind: "notFound" };
  }

  const canonical = canonicalPagePath(page);
  if (canonical !== `/${slug}`) {
    return { kind: "redirect", path: canonical };
  }

  return { kind: "render" };
}

/**
 * Resolve `/<parent>/<slug>`.
 * A visible child requested under the wrong parent redirects to its
 * canonical path. Hidden children, children of hidden parents, top-level
 * slugs, and unknown slugs 404.
 */
export async function resolveChildPageRoute(
  parentSlug: string,
  childSlug: string,
): Promise<PageRouteDecision> {
  const page = visiblePage(await loadPageBySlug(childSlug));
  if (!page || page.parentSlug == null) {
    return { kind: "notFound" };
  }

  if (page.parentSlug !== parentSlug) {
    return { kind: "redirect", path: canonicalPagePath(page) };
  }

  return { kind: "render" };
}
