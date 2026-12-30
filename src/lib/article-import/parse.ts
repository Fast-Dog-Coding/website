/**
 * Parse a Field Notes Markdown article: YAML frontmatter plus body.
 *
 * Frontmatter uses the YAML core schema so an unquoted `2026-12-16` stays a
 * string. The first body line may be a level-1 heading that supplies the
 * title and is stripped from the stored Markdown.
 */

import { parse as parseYaml } from "yaml";
import { validateArticleData } from "@/lib/article-data";
import { isReservedArticleSlug } from "@/lib/reserved-slugs";
import type { ArticleData, ArticleSeries, Author, CrossPost } from "@/types";
import { convertMarkdownQuotes, convertStraightQuotes } from "./quotes";
import { readingMinutes } from "./reading-time";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_SLUG_LENGTH = 90;
const PAGE_STATUSES = ["draft", "published", "archived"] as const;
const ALLOWED_KEYS = new Set([
  "slug",
  "title",
  "subtitle",
  "summary",
  "published_at",
  "updated_at",
  "series",
  "cross_posts",
  "authors",
  "is_featured",
  "status",
]);

export type ArticleStatus = (typeof PAGE_STATUSES)[number];

export interface ParsedArticle {
  slug: string;
  status: ArticleStatus;
  title: string;
  body: string;
  article: ArticleData;
  quotesChanged: number;
}

export class ArticleParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ArticleParseError";
  }
}

function fail(message: string): never {
  throw new ArticleParseError(message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function splitFrontmatter(source: string): { yaml: string; body: string } {
  const text = source.replace(/^\uFEFF/, "");
  const opening = /^(---)(\r?\n)/.exec(text);
  if (!opening) {
    fail("missing frontmatter");
  }

  const afterOpen = text.slice(opening[0].length);
  const closing = /(?:^|\r?\n)---(?:\r?\n|$)/.exec(afterOpen);
  if (!closing || closing.index === undefined) {
    fail("missing frontmatter");
  }

  const yaml = afterOpen.slice(0, closing.index);
  return { yaml, body: afterOpen.slice(closing.index + closing[0].length) };
}

function parseFrontmatter(yaml: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = parseYaml(yaml);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    fail(`invalid frontmatter: ${message}`);
  }

  if (parsed === null || parsed === undefined) {
    fail("missing frontmatter");
  }
  if (!isRecord(parsed)) {
    fail("frontmatter must be a mapping");
  }

  for (const key of Object.keys(parsed)) {
    if (!ALLOWED_KEYS.has(key)) {
      fail(`unknown frontmatter key: ${key}`);
    }
  }

  return parsed;
}

function requireString(value: unknown, key: string): string {
  if (typeof value !== "string") {
    fail(`${key} must be a string`);
  }
  return value;
}

function optionalString(value: unknown, key: string): string | undefined {
  if (value === undefined) return undefined;
  return requireString(value, key);
}

function parseSlug(value: unknown): string {
  const slug = requireString(value, "slug").trim();
  if (slug === "") fail("missing slug");
  if (slug.length > MAX_SLUG_LENGTH) {
    fail(`slug must be at most ${MAX_SLUG_LENGTH} characters`);
  }
  if (!SLUG_PATTERN.test(slug)) {
    fail(`invalid slug: ${slug}`);
  }
  if (slug === "writing" || isReservedArticleSlug(slug)) {
    fail(`reserved slug: ${slug}`);
  }
  return slug;
}

function parseStatus(value: unknown): ArticleStatus {
  if (value === undefined) return "draft";
  if (
    typeof value !== "string" ||
    !PAGE_STATUSES.includes(value as ArticleStatus)
  ) {
    fail("status must be draft, published, or archived");
  }
  return value as ArticleStatus;
}

function parseHttpUrl(value: unknown, key: string): string {
  const url = requireString(value, key);
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      fail(`${key} must be an http or https URL`);
    }
  } catch (error: unknown) {
    if (error instanceof ArticleParseError) throw error;
    fail(`${key} must be an http or https URL`);
  }
  return url;
}

function parseCrossPosts(value: unknown): CrossPost[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) fail("cross_posts must be an array");
  return value.map((entry, index) => {
    if (!isRecord(entry)) fail(`cross_posts[${index}] must be a mapping`);
    return {
      name: requireString(entry.name, `cross_posts[${index}].name`),
      url: parseHttpUrl(entry.url, `cross_posts[${index}].url`),
    };
  });
}

function parseAuthors(value: unknown): Author[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) fail("authors must be an array");
  return value.map((entry, index) => {
    if (!isRecord(entry)) fail(`authors[${index}] must be a mapping`);
    const author: Author = {
      name: requireString(entry.name, `authors[${index}].name`),
    };
    if (entry.url !== undefined) {
      author.url = parseHttpUrl(entry.url, `authors[${index}].url`);
    }
    return author;
  });
}

function parseSeries(value: unknown): ArticleSeries | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) fail("series must be a mapping");
  const slug = requireString(value.slug, "series.slug");
  const name = requireString(value.name, "series.name");
  if (
    typeof value.part !== "number" ||
    !Number.isInteger(value.part) ||
    value.part < 1
  ) {
    fail("series.part must be an integer >= 1");
  }
  const series: ArticleSeries = { slug, name, part: value.part };
  if (value.total !== undefined) {
    if (
      typeof value.total !== "number" ||
      !Number.isInteger(value.total) ||
      value.total < series.part
    ) {
      fail("series.total must be an integer >= series.part");
    }
    series.total = value.total;
  }
  return series;
}

function firstNonBlankLine(
  body: string,
): { line: string; start: number; end: number } | null {
  const lines = body.split(/\n/);
  let offset = 0;
  for (const raw of lines) {
    const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
    const nextOffset = offset + raw.length + 1;
    if (line.trim() !== "") {
      return { line, start: offset, end: offset + raw.length };
    }
    offset = nextOffset;
  }
  return null;
}

function headingText(line: string): string | null {
  const match = /^ {0,3}#(?:[ \t]+(.*)|[ \t]*)$/.exec(line);
  if (!match) return null;
  return (match[1] ?? "").replace(/[ \t]+#*[ \t]*$/, "").trim();
}

function stripHeading(body: string, headingEnd: number): string {
  let rest = body.slice(headingEnd);
  if (rest.startsWith("\r\n")) rest = rest.slice(2);
  else if (rest.startsWith("\n")) rest = rest.slice(1);
  rest = rest.replace(/^(?:[ \t]*\r?\n)+/, "");
  return rest;
}

function resolveTitle(
  frontmatterTitle: string | undefined,
  heading: string | null,
): string {
  const normalizedHeading =
    heading === null ? null : convertStraightQuotes(heading).text;
  const normalizedTitle =
    frontmatterTitle === undefined
      ? null
      : convertStraightQuotes(frontmatterTitle).text;

  if (normalizedTitle && normalizedHeading) {
    if (normalizedTitle !== normalizedHeading) {
      fail("frontmatter title and heading differ");
    }
    return frontmatterTitle ?? heading ?? "";
  }
  if (frontmatterTitle) return frontmatterTitle;
  if (heading) return heading;
  fail("missing title");
}

/**
 * Parse one Markdown article file into validated article data and body.
 */
export function parseArticleFile(source: string): ParsedArticle {
  const { yaml, body: rawBody } = splitFrontmatter(source);
  const frontmatter = parseFrontmatter(yaml);

  if (frontmatter.slug === undefined) fail("missing slug");
  const slug = parseSlug(frontmatter.slug);
  const status = parseStatus(frontmatter.status);

  if (frontmatter.summary === undefined) fail("missing summary");
  const summary = requireString(frontmatter.summary, "summary");
  if (frontmatter.published_at === undefined) fail("missing published_at");
  const publishedAt = requireString(frontmatter.published_at, "published_at");

  const frontmatterTitle = optionalString(frontmatter.title, "title");
  const subtitle = optionalString(frontmatter.subtitle, "subtitle");
  const updatedAt = optionalString(frontmatter.updated_at, "updated_at");
  const series = parseSeries(frontmatter.series);
  const crossPosts = parseCrossPosts(frontmatter.cross_posts);
  const authors = parseAuthors(frontmatter.authors);

  let isFeatured: boolean | undefined;
  if (frontmatter.is_featured !== undefined) {
    if (typeof frontmatter.is_featured !== "boolean") {
      fail("is_featured must be a boolean");
    }
    isFeatured = frontmatter.is_featured;
  }

  const first = firstNonBlankLine(rawBody);
  const heading = first ? headingText(first.line) : null;
  const bodyWithoutHeading =
    heading !== null && first ? stripHeading(rawBody, first.end) : rawBody;
  const title = resolveTitle(frontmatterTitle, heading);

  let quotesChanged = 0;
  const quotedTitle = convertStraightQuotes(title);
  quotesChanged += quotedTitle.changed;

  let quotedSubtitle: string | undefined;
  if (subtitle !== undefined) {
    const converted = convertStraightQuotes(subtitle);
    quotedSubtitle = converted.text;
    quotesChanged += converted.changed;
  }

  const quotedSummary = convertStraightQuotes(summary);
  quotesChanged += quotedSummary.changed;

  let quotedSeries = series;
  if (series) {
    const converted = convertStraightQuotes(series.name);
    quotedSeries = { ...series, name: converted.text };
    quotesChanged += converted.changed;
  }

  const quotedBody = convertMarkdownQuotes(bodyWithoutHeading);
  quotesChanged += quotedBody.changed;

  const articleInput: Record<string, unknown> = {
    title: quotedTitle.text,
    summary: quotedSummary.text,
    published_at: publishedAt,
    reading_minutes: readingMinutes(quotedBody.text),
  };
  if (quotedSubtitle !== undefined) articleInput.subtitle = quotedSubtitle;
  if (updatedAt !== undefined) articleInput.updated_at = updatedAt;
  if (quotedSeries) articleInput.series = quotedSeries;
  if (crossPosts) articleInput.cross_posts = crossPosts;
  if (authors) articleInput.authors = authors;
  if (isFeatured !== undefined) articleInput.is_featured = isFeatured;

  const validated = validateArticleData(articleInput);
  if (!validated.ok) {
    fail(validated.reason);
  }

  return {
    slug,
    status,
    title: validated.data.title,
    body: quotedBody.text,
    article: validated.data,
    quotesChanged,
  };
}
