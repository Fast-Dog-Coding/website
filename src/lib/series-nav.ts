/**
 * Previous/next links for articles that share a series.
 *
 * Neighbors are chosen among visible siblings from `pagesSummary`. Gaps
 * (unpublished or archived middle parts) fall out of that list and are
 * skipped. The current article is matched by slug, not by part number.
 */

import { validateArticleData } from "@/lib/article-data";
import { canonicalPagePath } from "@/lib/page-path";
import type { ArticleSeries, PageSummaryRecord } from "@/types";

export interface SeriesLink {
  href: string;
  title: string;
  part: number;
}

interface SeriesSibling {
  slug: string;
  parentSlug: string | null;
  title: string;
  part: number;
}

function articleSeriesSibling(
  page: PageSummaryRecord,
  seriesSlug: string,
): SeriesSibling | null {
  const articleSection = page.sections?.find(
    (section) => section.type === "article",
  );
  if (!articleSection) return null;

  const parsed = validateArticleData(articleSection.data);
  if (!parsed.ok || !parsed.data.series) return null;
  if (parsed.data.series.slug !== seriesSlug) return null;

  return {
    slug: page.slug,
    parentSlug: page.parentSlug,
    title: parsed.data.title,
    part: parsed.data.series.part,
  };
}

/** Ascending part, then lexicographically smaller slug on a tie. */
function byPartAscThenSlug(a: SeriesSibling, b: SeriesSibling): number {
  if (a.part !== b.part) return a.part - b.part;
  return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
}

/** Descending part, then lexicographically smaller slug on a tie. */
function byPartDescThenSlug(a: SeriesSibling, b: SeriesSibling): number {
  if (a.part !== b.part) return b.part - a.part;
  return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
}

function toSeriesLink(sibling: SeriesSibling): SeriesLink {
  return {
    href: canonicalPagePath({
      slug: sibling.slug,
      parentSlug: sibling.parentSlug,
    }),
    title: sibling.title,
    part: sibling.part,
  };
}

/**
 * Previous and next articles in the same series.
 * Previous: greatest `part` strictly below the current part.
 * Next: smallest `part` strictly above the current part.
 * When two siblings share a part, the smaller slug wins.
 */
export function seriesNeighbors(
  current: { slug: string; series: ArticleSeries },
  siblings: PageSummaryRecord[],
): { previous?: SeriesLink; next?: SeriesLink } {
  const candidates = (siblings ?? [])
    .map((page) => articleSeriesSibling(page, current.series.slug))
    .filter((sibling): sibling is SeriesSibling => sibling !== null)
    .filter((sibling) => sibling.slug !== current.slug);

  const previous = candidates
    .filter((sibling) => sibling.part < current.series.part)
    .sort(byPartDescThenSlug)[0];
  const next = candidates
    .filter((sibling) => sibling.part > current.series.part)
    .sort(byPartAscThenSlug)[0];

  return {
    ...(previous ? { previous: toSeriesLink(previous) } : {}),
    ...(next ? { next: toSeriesLink(next) } : {}),
  };
}

/**
 * Index at which series navigation is inserted: immediately before the
 * first `cta` section, or after the last section when there is no CTA.
 */
export function seriesNavInsertIndex(
  sections: Array<{ type: string }>,
): number {
  const ctaIndex = sections.findIndex((section) => section.type === "cta");
  return ctaIndex === -1 ? sections.length : ctaIndex;
}
