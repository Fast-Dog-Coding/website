/**
 * Page visibility keyed off `pages.status` and `VERCEL_ENV`.
 *
 * Production serves only `published` pages. Preview, local development,
 * tests, and an unset `VERCEL_ENV` also serve `draft` pages. `archived`
 * pages are never visible. A child page is visible only when its parent
 * is visible under the same rule.
 *
 * `VERCEL_ENV` is read at call time so tests can vary it.
 */

import type { PageStatus, Prisma } from "@prisma/client";

export type { PageStatus };

const PRODUCTION_STATUSES: readonly PageStatus[] = ["published"];
const NON_PRODUCTION_STATUSES: readonly PageStatus[] = ["draft", "published"];

export interface PageVisibilityInput {
  status: PageStatus;
  parentSlug: string | null;
  parent?: { status: PageStatus } | null;
}

/**
 * Statuses the current environment may serve.
 * Reads `VERCEL_ENV` at call time.
 */
export function visiblePageStatuses(): PageStatus[] {
  return process.env.VERCEL_ENV === "production"
    ? [...PRODUCTION_STATUSES]
    : [...NON_PRODUCTION_STATUSES];
}

/**
 * Prisma `where` fragment for pages the current environment may serve,
 * including the parent-visibility rule for child pages.
 */
export function visiblePageWhere(): Prisma.PageWhereInput {
  const statuses = visiblePageStatuses();
  return {
    status: { in: statuses },
    OR: [{ parentSlug: null }, { parent: { status: { in: statuses } } }],
  };
}

/**
 * Whether a loaded page is visible in the current environment.
 * A child with a missing parent is hidden.
 */
export function isPageVisible(page: PageVisibilityInput): boolean {
  const statuses = visiblePageStatuses();
  if (!statuses.includes(page.status)) {
    return false;
  }
  if (page.parentSlug == null) {
    return true;
  }
  if (!page.parent) {
    return false;
  }
  return statuses.includes(page.parent.status);
}

/**
 * `is_published` value that stays consistent with `status` for rollbacks.
 * `published` maps to true; `draft` and `archived` map to false.
 */
export function isPublishedForStatus(status: PageStatus): boolean {
  return status === "published";
}

/** Writer payload that sets `status` and a consistent `isPublished`. */
export function pageStatusWrite(status: PageStatus): {
  status: PageStatus;
  isPublished: boolean;
} {
  return {
    status,
    isPublished: isPublishedForStatus(status),
  };
}
