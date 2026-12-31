import { describe, expect, it } from "vitest";
import {
  SECTION_SUMMARY_KEYS,
  summarizeSectionData,
} from "@/lib/section-summary-keys";

describe("SECTION_SUMMARY_KEYS", () => {
  it("allows only the least-necessary keys per registered type", () => {
    expect(SECTION_SUMMARY_KEYS.exhibit).toEqual(["title", "lede"]);
    expect(SECTION_SUMMARY_KEYS.article).toEqual([
      "title",
      "summary",
      "published_at",
      "updated_at",
      "series",
      "is_featured",
    ]);
    expect(SECTION_SUMMARY_KEYS.prose).toEqual([]);
  });
});

describe("summarizeSectionData", () => {
  it("keeps only exhibit title and lede", () => {
    expect(
      summarizeSectionData("exhibit", {
        title: "HomesalesONE",
        lede: "A marketplace rebuild.",
        challenge: "Scale the catalog.",
        approach: "Event-driven services.",
        impact: "Faster listings.",
        tech_stack: ["Next.js"],
        client: "Acme",
        role: "Architect",
      }),
    ).toEqual({
      title: "HomesalesONE",
      lede: "A marketplace rebuild.",
    });
  });

  it("keeps article summary keys and never the body", () => {
    expect(
      summarizeSectionData("article", {
        title: "Shipping SDUI",
        summary: "How the site renders from the database.",
        published_at: "2026-01-01",
        updated_at: "2026-02-01",
        series: "architecture",
        body: "# Full markdown body that must not leak",
        is_featured: true,
      }),
    ).toEqual({
      title: "Shipping SDUI",
      summary: "How the site renders from the database.",
      published_at: "2026-01-01",
      updated_at: "2026-02-01",
      series: "architecture",
      is_featured: true,
    });
  });

  it("returns an empty object for prose and unregistered types", () => {
    expect(
      summarizeSectionData("prose", {
        markdown: "# Secret body",
      }),
    ).toEqual({});
    expect(
      summarizeSectionData("hero", {
        heading: "Hello",
      }),
    ).toEqual({});
    expect(
      summarizeSectionData("testimonial", {
        content: "Great work",
      }),
    ).toEqual({});
  });

  it("treats Object prototype names as unregistered types", () => {
    for (const type of ["toString", "constructor", "__proto__"]) {
      expect(summarizeSectionData(type, { title: "Nope" })).toEqual({});
    }
  });

  it("returns an empty object when data is not an object", () => {
    for (const data of [null, "body text", ["title"], 42]) {
      expect(summarizeSectionData("exhibit", data)).toEqual({});
    }
  });

  it("omits allowed keys that are absent from the source data", () => {
    expect(
      summarizeSectionData("exhibit", {
        title: "Only title",
      }),
    ).toEqual({ title: "Only title" });
  });
});
