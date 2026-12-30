import { describe, expect, it } from "vitest";
import {
  chooseOgImageContent,
  OG_LEDE_MAX_CHARS,
  titleFontSize,
  truncateAtWordBoundary,
} from "@/lib/og-image-content";
import type { SectionRecord } from "@/types";

function section(type: string, data: Record<string, unknown>): SectionRecord {
  return {
    id: `${type}-1`,
    slug: null,
    type,
    sortOrder: 0,
    displayHint: null,
    data,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
  };
}

const articleData = {
  title: "Shipping SDUI",
  summary: "How the site renders from the database.",
  published_at: "2026-12-16",
};

describe("chooseOgImageContent", () => {
  it("uses Field Notes copy for an article without a series", () => {
    expect(
      chooseOgImageContent({
        title: "Page title",
        sections: [section("article", articleData)],
      }),
    ).toEqual({
      kind: "article",
      label: "Field Notes",
      seriesLine: null,
      title: "Shipping SDUI",
      date: "December 16, 2026",
      titleFontSize: titleFontSize("Shipping SDUI"),
    });
  });

  it("includes the series line when the article belongs to a series", () => {
    expect(
      chooseOgImageContent({
        title: "Page title",
        sections: [
          section("article", {
            ...articleData,
            series: {
              slug: "sdui",
              name: "Server-driven UI",
              part: 2,
              total: 4,
            },
          }),
        ],
      }),
    ).toMatchObject({
      kind: "article",
      seriesLine: "Server-driven UI · Part 2 of 4",
    });
  });

  it("uses Gallery copy for an exhibit without a lede", () => {
    expect(
      chooseOgImageContent({
        title: "HomeSalesOne — Enterprise Home Sales Automation",
        sections: [section("exhibit", { title: "HomeSalesOne" })],
      }),
    ).toEqual({
      kind: "exhibit",
      label: "Gallery",
      title: "HomeSalesOne",
      lede: null,
      titleFontSize: titleFontSize("HomeSalesOne"),
    });
  });

  it("includes the exhibit lede when present", () => {
    expect(
      chooseOgImageContent({
        title: "HomeSalesOne",
        sections: [
          section("exhibit", {
            title: "HomeSalesOne",
            lede: "Automation for home sales offices.",
          }),
        ],
      }),
    ).toMatchObject({
      kind: "exhibit",
      lede: "Automation for home sales offices.",
    });
  });

  it("truncates a long exhibit lede at a word boundary", () => {
    const lede =
      "Full-stack enterprise automation platform for home sales offices, augmenting in-house teams with high-value features that stay current as the office grows and the catalog expands.";
    const content = chooseOgImageContent({
      title: "HomeSalesOne",
      sections: [section("exhibit", { title: "HomeSalesOne", lede })],
    });

    expect(content.kind).toBe("exhibit");
    if (content.kind !== "exhibit") return;
    expect(content.lede).toBe(truncateAtWordBoundary(lede));
    expect(content.lede?.endsWith("…")).toBe(true);
    expect(content.lede?.includes("expands")).toBe(false);
    expect(content.lede?.length).toBeLessThanOrEqual(OG_LEDE_MAX_CHARS);
  });

  it("falls back to the page title when there is no article or exhibit", () => {
    expect(
      chooseOgImageContent({
        title: "Resume Master — Fast Dog Coding",
        sections: [section("prose", { markdown: "Body" })],
      }),
    ).toEqual({
      kind: "page",
      title: "Resume Master",
      titleFontSize: titleFontSize("Resume Master"),
    });
  });

  it("falls back when article data is invalid", () => {
    expect(
      chooseOgImageContent({
        title: "Broken Note",
        sections: [section("article", { title: "Broken Note" })],
      }),
    ).toMatchObject({
      kind: "page",
      title: "Broken Note",
    });
  });
});

describe("truncateAtWordBoundary", () => {
  it("leaves text that already fits unchanged", () => {
    expect(truncateAtWordBoundary("Short lede.")).toBe("Short lede.");
  });

  it("cuts at a word boundary and appends an ellipsis", () => {
    const text =
      "Alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima mike november oscar papa quebec romeo sierra tango uniform victor whiskey xray yankee zulu";
    const truncated = truncateAtWordBoundary(text);

    expect(truncated.endsWith("…")).toBe(true);
    expect(truncated.length).toBeLessThanOrEqual(OG_LEDE_MAX_CHARS);
    expect(text.startsWith(truncated.slice(0, -1))).toBe(true);
    expect(truncated.slice(0, -1).includes(" ")).toBe(true);
    expect(truncated).not.toMatch(/\s…$/);
    const lastWord = truncated.slice(0, -1).split(" ").at(-1);
    expect(text.split(" ")).toContain(lastWord);
  });
});

describe("titleFontSize", () => {
  it("keeps the largest size for a short title", () => {
    expect(titleFontSize("HomeSalesOne")).toBe(42);
  });

  it("steps the size down as the title grows", () => {
    const short = titleFontSize("Short title");
    const medium = titleFontSize(
      "A medium length exhibit title that needs more than three lines at the largest size",
    );
    const long = titleFontSize(
      "A much longer Field Notes title that has to wrap across the Open Graph panel and still keep every word visible without clipping",
    );

    expect(medium).toBeLessThan(short);
    expect(long).toBeLessThanOrEqual(medium);
    expect(long).toBeGreaterThanOrEqual(24);
  });
});
