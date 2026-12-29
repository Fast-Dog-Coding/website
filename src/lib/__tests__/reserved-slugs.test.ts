import { describe, expect, it } from "vitest";
import {
  isReservedArticleSlug,
  RESERVED_ARTICLE_SLUGS,
} from "@/lib/reserved-slugs";

const SEEDED_TOP_LEVEL_SLUGS = [
  "home",
  "gallery",
  "services",
  "about",
  "contact",
  "testimonials",
  "legal",
  "privacy",
] as const;

describe("RESERVED_ARTICLE_SLUGS", () => {
  it("reserves app routes, metadata routes, and every seeded top-level slug", () => {
    expect(RESERVED_ARTICLE_SLUGS).toEqual([
      "api",
      "series",
      "sitemap.xml",
      "robots.txt",
      "feed.xml",
      "gallery",
      "services",
      "about",
      "contact",
      "testimonials",
      "legal",
      "privacy",
      "home",
    ]);

    for (const slug of SEEDED_TOP_LEVEL_SLUGS) {
      expect(RESERVED_ARTICLE_SLUGS).toContain(slug);
    }
  });
});

describe("isReservedArticleSlug", () => {
  it.each([...RESERVED_ARTICLE_SLUGS])("treats %s as reserved", (slug) => {
    expect(isReservedArticleSlug(slug)).toBe(true);
  });

  it("allows a slug that is not reserved", () => {
    expect(isReservedArticleSlug("homesalesone")).toBe(false);
    expect(isReservedArticleSlug("my-first-article")).toBe(false);
  });
});
