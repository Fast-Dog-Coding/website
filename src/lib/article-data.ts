/**
 * Article section JSON helpers.
 *
 * Dates stay as calendar strings (`YYYY-MM-DD`). Parsing never constructs a
 * `Date`, so a shown day cannot shift with the local or UTC time zone.
 */

import type { ArticleData, ArticleSeries, Author, CrossPost } from "@/types";

const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

/** Year, month, and day from a real `YYYY-MM-DD` calendar date, or null. */
function parseCalendarDateParts(
  value: string,
): { year: number; month: number; day: number } | null {
  const match = CALENDAR_DATE.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

function isCalendarDate(value: unknown): value is string {
  return typeof value === "string" && parseCalendarDateParts(value) !== null;
}

function isPresentText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

/** Absolute `http:` or `https:` URL. Relative paths and other protocols fail. */
function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function parseCrossPost(value: unknown): CrossPost | null {
  if (!isRecord(value)) return null;
  if (typeof value.name !== "string" || typeof value.url !== "string") {
    return null;
  }
  if (!isHttpUrl(value.url)) return null;
  return { name: value.name, url: value.url };
}

function parseCrossPosts(value: unknown): CrossPost[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const posts = value
    .map(parseCrossPost)
    .filter((post): post is CrossPost => post !== null);
  return posts.length > 0 ? posts : undefined;
}

function parseAuthor(value: unknown): Author | null {
  if (!isRecord(value) || typeof value.name !== "string") return null;
  const author: Author = { name: value.name };
  if (typeof value.url === "string" && isHttpUrl(value.url)) {
    author.url = value.url;
  }
  return author;
}

function parseAuthors(value: unknown): Author[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value
    .map(parseAuthor)
    .filter((author): author is Author => author !== null);
}

function parseSeries(value: unknown): ArticleSeries | undefined {
  if (!isRecord(value)) return undefined;
  if (typeof value.slug !== "string" || typeof value.name !== "string") {
    return undefined;
  }
  if (
    typeof value.part !== "number" ||
    !Number.isInteger(value.part) ||
    value.part < 1
  ) {
    return undefined;
  }

  const series: ArticleSeries = {
    slug: value.slug,
    name: value.name,
    part: value.part,
  };

  if (value.total !== undefined) {
    if (
      typeof value.total !== "number" ||
      !Number.isInteger(value.total) ||
      value.total < series.part
    ) {
      return undefined;
    }
    series.total = value.total;
  }

  return series;
}

export type ArticleDataResult =
  | { ok: true; data: ArticleData }
  | { ok: false; reason: string };

/**
 * Validate article JSONB and report why a required check failed.
 * Invalid optional fields are dropped so the rest of the article can still
 * render.
 */
export function validateArticleData(data: unknown): ArticleDataResult {
  if (!isRecord(data)) {
    return { ok: false, reason: "not an object" };
  }
  if (!isPresentText(data.title)) {
    return { ok: false, reason: "missing title" };
  }
  if (!isPresentText(data.summary)) {
    return { ok: false, reason: "missing summary" };
  }
  if (data.published_at === undefined) {
    return { ok: false, reason: "missing published_at" };
  }
  if (!isCalendarDate(data.published_at)) {
    return { ok: false, reason: "invalid published_at" };
  }

  const article: ArticleData = {
    title: data.title,
    summary: data.summary,
    published_at: data.published_at,
  };

  if (typeof data.subtitle === "string") {
    article.subtitle = data.subtitle;
  }
  if (isCalendarDate(data.updated_at)) {
    article.updated_at = data.updated_at;
  }

  const crossPosts = parseCrossPosts(data.cross_posts);
  if (crossPosts) {
    article.cross_posts = crossPosts;
  }

  const series = parseSeries(data.series);
  if (series) {
    article.series = series;
  }

  if (data.authors !== undefined) {
    const authors = parseAuthors(data.authors);
    if (authors) {
      article.authors = authors;
    }
  }

  if (typeof data.is_featured === "boolean") {
    article.is_featured = data.is_featured;
  }
  if (
    typeof data.reading_minutes === "number" &&
    Number.isFinite(data.reading_minutes)
  ) {
    article.reading_minutes = data.reading_minutes;
  }

  return { ok: true, data: article };
}

/**
 * Validate article JSONB. Required fields that are missing, the wrong type,
 * empty, or not a real calendar date yield `null`. Invalid optional fields
 * are dropped so the rest of the article can still render.
 */
export function parseArticleData(data: unknown): ArticleData | null {
  const result = validateArticleData(data);
  return result.ok ? result.data : null;
}

/**
 * Format a `YYYY-MM-DD` calendar date as `December 16, 2026`.
 * Reads year, month, and day from the string. Does not use `Date`.
 */
export function formatCalendarDate(value: string): string {
  const parts = parseCalendarDateParts(value);
  if (!parts) return value;
  return `${MONTH_NAMES[parts.month - 1]} ${parts.day}, ${parts.year}`;
}

/** `Part N`, or `Part N of M` when `total` is set. */
export function seriesLabel(series: ArticleSeries): string {
  if (series.total !== undefined) {
    return `Part ${series.part} of ${series.total}`;
  }
  return `Part ${series.part}`;
}
