import { describe, expect, it } from "vitest";
import { seriesNavInsertIndex, seriesNeighbors } from "@/lib/series-nav";
import type { PageSummaryRecord } from "@/types";

const SERIES = {
  slug: "sdui",
  name: "Server-driven UI",
} as const;

function articleSibling(
  slug: string,
  part: number,
  extras: {
    title?: string;
    seriesSlug?: string;
    published_at?: string;
    invalid?: boolean;
  } = {},
): PageSummaryRecord {
  if (extras.invalid) {
    return {
      slug,
      parentSlug: "writing",
      title: slug,
      sections: [{ type: "article", data: { title: "Missing fields" } }],
    };
  }

  return {
    slug,
    parentSlug: "writing",
    title: slug,
    sections: [
      {
        type: "article",
        data: {
          title: extras.title ?? `Title for ${slug}`,
          summary: "A short summary.",
          published_at: extras.published_at ?? "2026-01-01",
          series: {
            slug: extras.seriesSlug ?? SERIES.slug,
            name: SERIES.name,
            part,
          },
        },
      },
    ],
  };
}

describe("seriesNeighbors", () => {
  it("gives the first part only a next link", () => {
    const siblings = [
      articleSibling("part-1", 1, { title: "Foundations" }),
      articleSibling("part-2", 2, { title: "Routing" }),
      articleSibling("part-3", 3, { title: "Rendering" }),
    ];

    expect(
      seriesNeighbors(
        { slug: "part-1", series: { ...SERIES, part: 1 } },
        siblings,
      ),
    ).toEqual({
      next: {
        href: "/writing/part-2",
        title: "Routing",
        part: 2,
      },
    });
  });

  it("gives the last part only a previous link", () => {
    const siblings = [
      articleSibling("part-1", 1, { title: "Foundations" }),
      articleSibling("part-2", 2, { title: "Routing" }),
      articleSibling("part-3", 3, { title: "Rendering" }),
    ];

    expect(
      seriesNeighbors(
        { slug: "part-3", series: { ...SERIES, part: 3 } },
        siblings,
      ),
    ).toEqual({
      previous: {
        href: "/writing/part-2",
        title: "Routing",
        part: 2,
      },
    });
  });

  it("gives a middle part both previous and next", () => {
    const siblings = [
      articleSibling("part-1", 1, { title: "Foundations" }),
      articleSibling("part-2", 2, { title: "Routing" }),
      articleSibling("part-3", 3, { title: "Rendering" }),
    ];

    expect(
      seriesNeighbors(
        { slug: "part-2", series: { ...SERIES, part: 2 } },
        siblings,
      ),
    ).toEqual({
      previous: {
        href: "/writing/part-1",
        title: "Foundations",
        part: 1,
      },
      next: {
        href: "/writing/part-3",
        title: "Rendering",
        part: 3,
      },
    });
  });

  it("skips a missing middle part so part 1 links to part 3", () => {
    const siblings = [
      articleSibling("part-1", 1, { title: "Foundations" }),
      articleSibling("part-3", 3, { title: "Rendering" }),
    ];

    expect(
      seriesNeighbors(
        { slug: "part-1", series: { ...SERIES, part: 1 } },
        siblings,
      ),
    ).toEqual({
      next: {
        href: "/writing/part-3",
        title: "Rendering",
        part: 3,
      },
    });
  });

  it("ignores siblings from another series", () => {
    const siblings = [
      articleSibling("part-1", 1, { title: "Foundations" }),
      articleSibling("other-2", 2, {
        title: "Unrelated",
        seriesSlug: "other-series",
      }),
      articleSibling("part-3", 3, { title: "Rendering" }),
    ];

    expect(
      seriesNeighbors(
        { slug: "part-1", series: { ...SERIES, part: 1 } },
        siblings,
      ),
    ).toEqual({
      next: {
        href: "/writing/part-3",
        title: "Rendering",
        part: 3,
      },
    });
  });

  it("ignores siblings with invalid article data", () => {
    const siblings = [
      articleSibling("part-1", 1, { title: "Foundations" }),
      articleSibling("broken", 2, { invalid: true }),
      articleSibling("part-3", 3, { title: "Rendering" }),
    ];

    expect(
      seriesNeighbors(
        { slug: "part-1", series: { ...SERIES, part: 1 } },
        siblings,
      ),
    ).toEqual({
      next: {
        href: "/writing/part-3",
        title: "Rendering",
        part: 3,
      },
    });
  });

  it("picks the smaller slug when two siblings share a part number", () => {
    const siblings = [
      articleSibling("zeta-part", 1, { title: "Zeta" }),
      articleSibling("alpha-part", 1, { title: "Alpha" }),
      articleSibling("part-2", 2, { title: "Routing" }),
      articleSibling("omega-part", 3, { title: "Omega" }),
      articleSibling("beta-part", 3, { title: "Beta" }),
    ];

    expect(
      seriesNeighbors(
        { slug: "part-2", series: { ...SERIES, part: 2 } },
        siblings,
      ),
    ).toEqual({
      previous: {
        href: "/writing/alpha-part",
        title: "Alpha",
        part: 1,
      },
      next: {
        href: "/writing/beta-part",
        title: "Beta",
        part: 3,
      },
    });
  });

  it("excludes the current article by slug even when part numbers match", () => {
    const siblings = [
      articleSibling("part-1", 1, { title: "Foundations" }),
      articleSibling("part-2-a", 2, { title: "Routing A" }),
      articleSibling("part-2-b", 2, { title: "Routing B" }),
      articleSibling("part-3", 3, { title: "Rendering" }),
    ];

    expect(
      seriesNeighbors(
        { slug: "part-2-b", series: { ...SERIES, part: 2 } },
        siblings,
      ),
    ).toEqual({
      previous: {
        href: "/writing/part-1",
        title: "Foundations",
        part: 1,
      },
      next: {
        href: "/writing/part-3",
        title: "Rendering",
        part: 3,
      },
    });
  });
});

describe("seriesNavInsertIndex", () => {
  it("inserts immediately before the first cta section", () => {
    expect(
      seriesNavInsertIndex([
        { type: "article" },
        { type: "prose" },
        { type: "cta" },
      ]),
    ).toBe(2);
  });

  it("inserts after the last section when there is no cta", () => {
    expect(seriesNavInsertIndex([{ type: "article" }, { type: "prose" }])).toBe(
      2,
    );
  });
});
