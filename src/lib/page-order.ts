/**
 * Deterministic page ordering.
 *
 * Convention for sibling `sortOrder` values:
 * - Prefer sparse increments (10, 20, 30, …) so inserts land between existing
 *   siblings without renumbering the whole list.
 * - Ties among the same `parentSlug` break by `slug` ascending.
 * - Resume sync writes gallery exhibit `sortOrder` from `EXHIBIT_CATALOG`.
 * - Article lists (Track 2) sort by `published_at` instead of this helper.
 *
 * `findSortOrderTies` is a developer tool for spotting accidental duplicates;
 * it is not called on every request.
 */

import type { Prisma } from "@prisma/client";

/** Prisma `orderBy` for page lists: sortOrder, then slug. */
export const PAGE_ORDER_BY = [
  { sortOrder: "asc" },
  { slug: "asc" },
] as const satisfies Prisma.PageOrderByWithRelationInput[];

export interface SortOrderTiePage {
  parentSlug: string | null;
  slug: string;
  sortOrder: number;
}

export interface SortOrderTieGroup {
  parentSlug: string | null;
  sortOrder: number;
  slugs: string[];
}

/**
 * Groups of sibling pages (same `parentSlug`) that share a `sortOrder`.
 * Empty when every sibling `sortOrder` is unique.
 */
export function findSortOrderTies(
  pages: readonly SortOrderTiePage[],
): SortOrderTieGroup[] {
  const buckets = new Map<string, SortOrderTiePage[]>();

  for (const page of pages) {
    const key = `${page.parentSlug ?? ""}\0${page.sortOrder}`;
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.push(page);
    } else {
      buckets.set(key, [page]);
    }
  }

  const ties: SortOrderTieGroup[] = [];
  for (const bucket of buckets.values()) {
    if (bucket.length < 2) continue;
    const slugs = bucket
      .map((page) => page.slug)
      .sort((a, b) => a.localeCompare(b));
    ties.push({
      parentSlug: bucket[0].parentSlug,
      sortOrder: bucket[0].sortOrder,
      slugs,
    });
  }

  return ties.sort((a, b) => {
    const parentCmp = (a.parentSlug ?? "").localeCompare(b.parentSlug ?? "");
    if (parentCmp !== 0) return parentCmp;
    return a.sortOrder - b.sortOrder;
  });
}
