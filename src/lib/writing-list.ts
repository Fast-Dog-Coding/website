/**
 * Card view models for the Field Notes writing index and home teaser.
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

type IncludedCard = WritingCard & { slug: string; is_featured: boolean };

function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

function compareNewestThenSlug(
  left: IncludedCard,
  right: IncludedCard,
): number {
  if (left.published_at > right.published_at) return -1;
  if (left.published_at < right.published_at) return 1;
  if (left.slug < right.slug) return -1;
  if (left.slug > right.slug) return 1;
  return 0;
}

/** Article date for teaser sort: `updated_at` when set, else `published_at`. */
function articleDate(card: IncludedCard): string {
  return card.updated_at ?? card.published_at;
}

/**
 * Newest article date first, then `published_at` descending, then `slug`
 * ascending.
 */
function compareFeaturedThenSlug(
  left: IncludedCard,
  right: IncludedCard,
): number {
  const leftDate = articleDate(left);
  const rightDate = articleDate(right);
  if (leftDate > rightDate) return -1;
  if (leftDate < rightDate) return 1;
  if (left.published_at > right.published_at) return -1;
  if (left.published_at < right.published_at) return 1;
  if (left.slug < right.slug) return -1;
  if (left.slug > right.slug) return 1;
  return 0;
}

function toWritingCard(card: IncludedCard): WritingCard {
  return {
    href: card.href,
    title: card.title,
    summary: card.summary,
    published_at: card.published_at,
    ...(card.updated_at ? { updated_at: card.updated_at } : {}),
    ...(card.series ? { series: card.series } : {}),
  };
}

/**
 * Validate the page's `article` summary and build a card, or return null when
 * the page has no usable article.
 */
function includedWritingCard(page: PageSummaryRecord): IncludedCard | null {
  const articleSection = page.sections?.find(
    (section) => section.type === "article",
  );
  if (!articleSection) return null;

  const parsed = validateArticleData(articleSection.data);
  if (!parsed.ok) return null;

  const card: IncludedCard = {
    slug: page.slug,
    href: canonicalPagePath(page),
    title: parsed.data.title,
    summary: parsed.data.summary,
    published_at: parsed.data.published_at,
    is_featured: parsed.data.is_featured === true,
  };
  if (parsed.data.updated_at) {
    card.updated_at = parsed.data.updated_at;
  }
  if (parsed.data.series) {
    card.series = parsed.data.series;
  }
  return card;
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
  const included: IncludedCard[] = [];

  for (const page of pages) {
    const card = includedWritingCard(page);
    if (card) included.push(card);
  }

  included.sort(compareNewestThenSlug);

  const cards = included.map(toWritingCard);

  if (limit !== undefined && isPositiveInteger(limit)) {
    return cards.slice(0, limit);
  }
  return cards;
}

/**
 * Build home-teaser cards from page summaries.
 *
 * Includes only valid articles with `is_featured === true`. Order is newest
 * article date first (`updated_at` when set, else `published_at`), then
 * `published_at` descending, then `slug` ascending. Capped at 3 after sorting.
 */
export function featuredWritingCards(
  pages: PageSummaryRecord[],
): WritingCard[] {
  const included: IncludedCard[] = [];

  for (const page of pages) {
    const card = includedWritingCard(page);
    if (card?.is_featured) included.push(card);
  }

  included.sort(compareFeaturedThenSlug);
  return included.map(toWritingCard).slice(0, 3);
}
