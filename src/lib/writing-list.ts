/**
 * Card view models for the Field Notes writing index.
 *
 * A child page is listed only when it has an `article` section whose summary
 * data passes `validateArticleData`. Article bodies are never read.
 */

import { validateArticleData } from "@/lib/article-data";
import { canonicalPagePath } from "@/lib/page-path";
import type { ArticleSeries, PageSummaryRecord } from "@/types";

/** One writing-index card, ready to render. */
export interface WritingCard {
  href: string;
  title: string;
  summary: string;
  published_at: string;
  updated_at?: string;
  series?: ArticleSeries;
}

function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

function compareNewestThenSlug(
  left: { published_at: string; slug: string },
  right: { published_at: string; slug: string },
): number {
  if (left.published_at > right.published_at) return -1;
  if (left.published_at < right.published_at) return 1;
  if (left.slug < right.slug) return -1;
  if (left.slug > right.slug) return 1;
  return 0;
}

/**
 * Build writing-index cards from page summaries.
 *
 * Order is newest `published_at` first, then `slug` ascending. `limit`, when
 * a positive integer, caps the list after sorting. Other `limit` values are
 * ignored.
 */
export function writingCards(
  pages: PageSummaryRecord[],
  limit?: number,
): WritingCard[] {
  const included: Array<WritingCard & { slug: string }> = [];

  for (const page of pages) {
    const articleSection = page.sections?.find(
      (section) => section.type === "article",
    );
    if (!articleSection) continue;

    const parsed = validateArticleData(articleSection.data);
    if (!parsed.ok) continue;

    const card: WritingCard & { slug: string } = {
      slug: page.slug,
      href: canonicalPagePath(page),
      title: parsed.data.title,
      summary: parsed.data.summary,
      published_at: parsed.data.published_at,
    };
    if (parsed.data.updated_at) {
      card.updated_at = parsed.data.updated_at;
    }
    if (parsed.data.series) {
      card.series = parsed.data.series;
    }
    included.push(card);
  }

  included.sort(compareNewestThenSlug);

  const cards = included.map((card) => ({
    href: card.href,
    title: card.title,
    summary: card.summary,
    published_at: card.published_at,
    ...(card.updated_at ? { updated_at: card.updated_at } : {}),
    ...(card.series ? { series: card.series } : {}),
  }));

  if (limit !== undefined && isPositiveInteger(limit)) {
    return cards.slice(0, limit);
  }
  return cards;
}
