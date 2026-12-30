/**
 * Chooses the copy and title size for a child-page Open Graph image.
 *
 * Article pages win over exhibits. Anything else falls back to the page
 * title used in metadata. Title size steps down so a long title can wrap
 * onto at most three lines without clipping a word.
 */

import {
  formatCalendarDate,
  seriesLabel,
  validateArticleData,
} from "@/lib/article-data";
import { pageTitleForMetadata } from "@/lib/page-metadata";
import type { SectionRecord } from "@/types";

export const OG_LEDE_MAX_CHARS = 160;

/** Title sizes from largest to smallest. Long titles step down this list. */
export const OG_TITLE_FONT_SIZES = [42, 36, 30, 24] as const;

export type OgTitleFontSize = (typeof OG_TITLE_FONT_SIZES)[number];

export interface OgImagePageSource {
  title: string;
  sections: SectionRecord[];
}

export type OgImageContent =
  | {
      kind: "article";
      label: "Field Notes";
      seriesLine: string | null;
      title: string;
      date: string;
      titleFontSize: OgTitleFontSize;
    }
  | {
      kind: "exhibit";
      label: "Gallery";
      title: string;
      lede: string | null;
      titleFontSize: OgTitleFontSize;
    }
  | {
      kind: "page";
      title: string;
      titleFontSize: OgTitleFontSize;
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPresentText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

/**
 * Approximate characters that fit on one title line at each size, inside
 * the 760px content column. Tuned so three wrapped lines stay in the panel.
 */
function charsPerTitleLine(fontSize: OgTitleFontSize): number {
  switch (fontSize) {
    case 42:
      return 28;
    case 36:
      return 34;
    case 30:
      return 40;
    case 24:
      return 50;
  }
}

function titleFitsThreeLines(
  title: string,
  fontSize: OgTitleFontSize,
): boolean {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;

  const width = charsPerTitleLine(fontSize);
  let lines = 1;
  let used = 0;

  for (const word of words) {
    if (word.length > width) return false;
    const next = used === 0 ? word.length : used + 1 + word.length;
    if (next <= width) {
      used = next;
      continue;
    }
    lines += 1;
    used = word.length;
    if (lines > 3) return false;
  }

  return true;
}

/** Largest title size that keeps `title` within three lines. */
export function titleFontSize(title: string): OgTitleFontSize {
  for (const size of OG_TITLE_FONT_SIZES) {
    if (titleFitsThreeLines(title, size)) return size;
  }
  return OG_TITLE_FONT_SIZES[OG_TITLE_FONT_SIZES.length - 1];
}

/**
 * Cut `text` to at most `max` characters at a word boundary and append
 * an ellipsis. Text that already fits is returned unchanged.
 */
export function truncateAtWordBoundary(
  text: string,
  max: number = OG_LEDE_MAX_CHARS,
): string {
  const trimmed = text.trim();
  if (trimmed.length <= max) return trimmed;

  const budget = Math.max(0, max - 1);
  const slice = trimmed.slice(0, budget);
  const lastSpace = slice.lastIndexOf(" ");
  const cut = (lastSpace > 0 ? slice.slice(0, lastSpace) : slice).trimEnd();
  return `${cut}…`;
}

function articleContent(
  sections: SectionRecord[],
): Extract<OgImageContent, { kind: "article" }> | null {
  const articleSection = sections.find((section) => section.type === "article");
  if (!articleSection) return null;

  const parsed = validateArticleData(articleSection.data);
  if (!parsed.ok) return null;

  const article = parsed.data;
  const seriesLine = article.series
    ? `${article.series.name} · ${seriesLabel(article.series)}`
    : null;

  return {
    kind: "article",
    label: "Field Notes",
    seriesLine,
    title: article.title,
    date: formatCalendarDate(article.published_at),
    titleFontSize: titleFontSize(article.title),
  };
}

function exhibitContent(
  sections: SectionRecord[],
): Extract<OgImageContent, { kind: "exhibit" }> | null {
  const exhibitSection = sections.find((section) => section.type === "exhibit");
  if (!exhibitSection || !isRecord(exhibitSection.data)) return null;
  if (!isPresentText(exhibitSection.data.title)) return null;

  const title = exhibitSection.data.title.trim();
  const lede = isPresentText(exhibitSection.data.lede)
    ? truncateAtWordBoundary(exhibitSection.data.lede)
    : null;

  return {
    kind: "exhibit",
    label: "Gallery",
    title,
    lede,
    titleFontSize: titleFontSize(title),
  };
}

/** Pick article, exhibit, or page-title content for a child Open Graph image. */
export function chooseOgImageContent(page: OgImagePageSource): OgImageContent {
  const article = articleContent(page.sections);
  if (article) return article;

  const exhibit = exhibitContent(page.sections);
  if (exhibit) return exhibit;

  const title = pageTitleForMetadata(page.title);
  return {
    kind: "page",
    title,
    titleFontSize: titleFontSize(title),
  };
}
