import { describe, expect, it } from "vitest";
import {
  formatCalendarDate,
  parseArticleData,
  seriesLabel,
  validateArticleData,
} from "@/lib/article-data";

const validArticle = {
  title: "Shipping SDUI",
  summary: "How the site renders from the database.",
  published_at: "2026-12-16",
};

describe("parseArticleData", () => {
  it("returns a complete article when required and optional fields are valid", () => {
    expect(
      parseArticleData({
        ...validArticle,
        subtitle: "A field note",
        updated_at: "2026-12-20",
        cross_posts: [
          { name: "LinkedIn", url: "https://www.linkedin.com/pulse/example" },
        ],
        series: {
          slug: "sdui",
          name: "Server-driven UI",
          part: 2,
          total: 4,
        },
        authors: [
          { name: "Ada Lovelace", url: "https://example.com/ada" },
          { name: "Grace Hopper" },
        ],
        is_featured: true,
        reading_minutes: 8,
      }),
    ).toEqual({
      title: "Shipping SDUI",
      summary: "How the site renders from the database.",
      published_at: "2026-12-16",
      subtitle: "A field note",
      updated_at: "2026-12-20",
      cross_posts: [
        { name: "LinkedIn", url: "https://www.linkedin.com/pulse/example" },
      ],
      series: {
        slug: "sdui",
        name: "Server-driven UI",
        part: 2,
        total: 4,
      },
      authors: [
        { name: "Ada Lovelace", url: "https://example.com/ada" },
        { name: "Grace Hopper" },
      ],
      is_featured: true,
      reading_minutes: 8,
    });
  });

  it("accepts an article with only the required fields", () => {
    expect(parseArticleData(validArticle)).toEqual(validArticle);
  });

  it("returns null when title is missing", () => {
    expect(
      parseArticleData({
        summary: validArticle.summary,
        published_at: validArticle.published_at,
      }),
    ).toBeNull();
  });

  it("returns null when summary is missing", () => {
    expect(
      parseArticleData({
        title: validArticle.title,
        published_at: validArticle.published_at,
      }),
    ).toBeNull();
  });

  it("returns null when published_at is missing", () => {
    expect(
      parseArticleData({
        title: validArticle.title,
        summary: validArticle.summary,
      }),
    ).toBeNull();
  });

  it("returns null when a required field has the wrong type", () => {
    expect(parseArticleData({ ...validArticle, title: 12 })).toBeNull();
    expect(parseArticleData({ ...validArticle, summary: null })).toBeNull();
    expect(
      parseArticleData({ ...validArticle, published_at: 20261216 }),
    ).toBeNull();
  });

  it("treats an empty or whitespace-only title or summary as missing", () => {
    expect(parseArticleData({ ...validArticle, title: "" })).toBeNull();
    expect(parseArticleData({ ...validArticle, title: "   " })).toBeNull();
    expect(parseArticleData({ ...validArticle, summary: "" })).toBeNull();
    expect(parseArticleData({ ...validArticle, summary: "\n\t" })).toBeNull();
  });

  it("returns null for dates that are not real YYYY-MM-DD calendar days", () => {
    expect(
      parseArticleData({ ...validArticle, published_at: "2026-02-30" }),
    ).toBeNull();
    expect(
      parseArticleData({ ...validArticle, published_at: "2026-13-01" }),
    ).toBeNull();
    expect(
      parseArticleData({ ...validArticle, published_at: "2026-00-10" }),
    ).toBeNull();
    expect(
      parseArticleData({ ...validArticle, published_at: "2026-12-00" }),
    ).toBeNull();
    expect(
      parseArticleData({ ...validArticle, published_at: "2026-2-03" }),
    ).toBeNull();
    expect(
      parseArticleData({
        ...validArticle,
        published_at: "2026-12-16T00:00:00",
      }),
    ).toBeNull();
    expect(
      parseArticleData({ ...validArticle, published_at: "December 16, 2026" }),
    ).toBeNull();
  });

  it("accepts a leap day and rejects February 29 in a non-leap year", () => {
    expect(
      parseArticleData({ ...validArticle, published_at: "2024-02-29" }),
    ).toEqual({ ...validArticle, published_at: "2024-02-29" });
    expect(
      parseArticleData({ ...validArticle, published_at: "2026-02-29" }),
    ).toBeNull();
  });

  it("drops a series whose part is not a positive integer", () => {
    expect(
      parseArticleData({
        ...validArticle,
        series: { slug: "sdui", name: "Server-driven UI", part: 0 },
      }),
    ).toEqual(validArticle);
    expect(
      parseArticleData({
        ...validArticle,
        series: { slug: "sdui", name: "Server-driven UI", part: -1 },
      }),
    ).toEqual(validArticle);
    expect(
      parseArticleData({
        ...validArticle,
        series: { slug: "sdui", name: "Server-driven UI", part: 1.5 },
      }),
    ).toEqual(validArticle);
    expect(
      parseArticleData({
        ...validArticle,
        series: { slug: "sdui", name: "Server-driven UI", part: "2" },
      }),
    ).toEqual(validArticle);
  });

  it("drops a series whose total is smaller than part or not an integer", () => {
    expect(
      parseArticleData({
        ...validArticle,
        series: {
          slug: "sdui",
          name: "Server-driven UI",
          part: 3,
          total: 2,
        },
      }),
    ).toEqual(validArticle);
    expect(
      parseArticleData({
        ...validArticle,
        series: {
          slug: "sdui",
          name: "Server-driven UI",
          part: 2,
          total: 2.5,
        },
      }),
    ).toEqual(validArticle);
  });

  it("keeps a series when total equals part", () => {
    expect(
      parseArticleData({
        ...validArticle,
        series: {
          slug: "sdui",
          name: "Server-driven UI",
          part: 4,
          total: 4,
        },
      }),
    ).toEqual({
      ...validArticle,
      series: {
        slug: "sdui",
        name: "Server-driven UI",
        part: 4,
        total: 4,
      },
    });
  });

  it("drops invalid optional fields and keeps the article", () => {
    expect(
      parseArticleData({
        ...validArticle,
        subtitle: 12,
        updated_at: "2026-02-30",
        cross_posts: "LinkedIn",
        series: { slug: "sdui", name: "Server-driven UI" },
        authors: "Grant Lindsay",
        is_featured: "yes",
        reading_minutes: "8",
      }),
    ).toEqual(validArticle);
  });

  it("drops invalid items inside optional arrays", () => {
    expect(
      parseArticleData({
        ...validArticle,
        cross_posts: [
          { name: "LinkedIn", url: "https://www.linkedin.com/pulse/example" },
          { name: "Missing URL" },
          "nope",
        ],
        authors: [
          { name: "Ada Lovelace", url: 12 },
          { url: "https://example.com/nobody" },
          { name: "Grace Hopper" },
        ],
      }),
    ).toEqual({
      ...validArticle,
      cross_posts: [
        { name: "LinkedIn", url: "https://www.linkedin.com/pulse/example" },
      ],
      authors: [{ name: "Ada Lovelace" }, { name: "Grace Hopper" }],
    });
  });

  it("returns null when data is not an object", () => {
    expect(parseArticleData(null)).toBeNull();
    expect(parseArticleData("article")).toBeNull();
    expect(parseArticleData([])).toBeNull();
  });

  it("drops a cross-post whose url is not an absolute http or https URL", () => {
    expect(
      parseArticleData({
        ...validArticle,
        cross_posts: [
          { name: "LinkedIn", url: "https://www.linkedin.com/pulse/example" },
          { name: "Script", url: "javascript:alert(1)" },
          { name: "Relative", url: "/writing/example" },
          { name: "FTP", url: "ftp://example.com/file" },
        ],
      }),
    ).toEqual({
      ...validArticle,
      cross_posts: [
        { name: "LinkedIn", url: "https://www.linkedin.com/pulse/example" },
      ],
    });
  });

  it("keeps an author as plain text when the url is not an absolute http or https URL", () => {
    expect(
      parseArticleData({
        ...validArticle,
        authors: [
          { name: "Ada Lovelace", url: "https://example.com/ada" },
          { name: "Grace Hopper", url: "javascript:alert(1)" },
          { name: "Alan Turing", url: "/about" },
          { name: "Katherine Johnson", url: "http://example.com/katherine" },
        ],
      }),
    ).toEqual({
      ...validArticle,
      authors: [
        { name: "Ada Lovelace", url: "https://example.com/ada" },
        { name: "Grace Hopper" },
        { name: "Alan Turing" },
        { name: "Katherine Johnson", url: "http://example.com/katherine" },
      ],
    });
  });
});

describe("validateArticleData", () => {
  it("reports which required check failed", () => {
    expect(validateArticleData(null)).toEqual({
      ok: false,
      reason: "not an object",
    });
    expect(
      validateArticleData({
        summary: validArticle.summary,
        published_at: validArticle.published_at,
      }),
    ).toEqual({ ok: false, reason: "missing title" });
    expect(
      validateArticleData({
        title: validArticle.title,
        published_at: validArticle.published_at,
      }),
    ).toEqual({ ok: false, reason: "missing summary" });
    expect(
      validateArticleData({
        title: validArticle.title,
        summary: validArticle.summary,
      }),
    ).toEqual({ ok: false, reason: "missing published_at" });
    expect(
      validateArticleData({ ...validArticle, published_at: "2026-02-30" }),
    ).toEqual({ ok: false, reason: "invalid published_at" });
  });
});

describe("formatCalendarDate", () => {
  it("formats a mid-year date without a time-zone shift", () => {
    expect(formatCalendarDate("2026-12-16")).toBe("December 16, 2026");
  });

  it("formats the first and last day of a year", () => {
    expect(formatCalendarDate("2026-01-01")).toBe("January 1, 2026");
    expect(formatCalendarDate("2026-12-31")).toBe("December 31, 2026");
  });

  it("formats a leap day", () => {
    expect(formatCalendarDate("2024-02-29")).toBe("February 29, 2024");
  });
});

describe("seriesLabel", () => {
  it("returns Part N when total is omitted", () => {
    expect(
      seriesLabel({ slug: "sdui", name: "Server-driven UI", part: 2 }),
    ).toBe("Part 2");
  });

  it("returns Part N of M when total is set", () => {
    expect(
      seriesLabel({
        slug: "sdui",
        name: "Server-driven UI",
        part: 2,
        total: 4,
      }),
    ).toBe("Part 2 of 4");
  });
});
