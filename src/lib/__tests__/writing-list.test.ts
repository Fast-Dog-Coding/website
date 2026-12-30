import { describe, expect, it } from "vitest";
import { featuredWritingCards, writingCards } from "@/lib/writing-list";
import type { PageSummaryRecord } from "@/types";

function articlePage(
  overrides: Partial<PageSummaryRecord> & {
    slug: string;
    article?: Record<string, unknown> | null;
  },
): PageSummaryRecord {
  const { article, ...page } = overrides;
  const sections =
    article === null
      ? (page.sections ?? [])
      : [
          {
            type: "article",
            data: article ?? {
              title: page.title ?? overrides.slug,
              summary: `${overrides.slug} summary`,
              published_at: "2026-06-01",
            },
          },
        ];

  return {
    slug: overrides.slug,
    parentSlug: page.parentSlug === undefined ? "writing" : page.parentSlug,
    title: page.title ?? overrides.slug,
    sections,
  };
}

describe("writingCards", () => {
  it("orders newest published_at first, then slug ascending for ties", () => {
    const cards = writingCards([
      articlePage({
        slug: "zeta",
        article: {
          title: "Zeta",
          summary: "Older tie.",
          published_at: "2026-03-01",
        },
      }),
      articlePage({
        slug: "newest",
        article: {
          title: "Newest",
          summary: "Latest note.",
          published_at: "2026-12-16",
        },
      }),
      articlePage({
        slug: "alpha",
        article: {
          title: "Alpha",
          summary: "Older tie.",
          published_at: "2026-03-01",
        },
      }),
    ]);

    expect(cards.map((card) => card.title)).toEqual([
      "Newest",
      "Alpha",
      "Zeta",
    ]);
  });

  it("skips pages whose article summary is missing or invalid", () => {
    const cards = writingCards([
      articlePage({
        slug: "valid",
        article: {
          title: "Valid",
          summary: "A complete summary.",
          published_at: "2026-04-01",
        },
      }),
      articlePage({
        slug: "missing-title",
        article: {
          summary: "No title.",
          published_at: "2026-05-01",
        },
      }),
      articlePage({
        slug: "bad-date",
        article: {
          title: "Bad date",
          summary: "Not a calendar day.",
          published_at: "16-12-2026",
        },
      }),
      articlePage({
        slug: "empty-article",
        article: {},
      }),
    ]);

    expect(cards).toHaveLength(1);
    expect(cards[0]?.title).toBe("Valid");
  });

  it("skips pages that have no article section", () => {
    const cards = writingCards([
      articlePage({
        slug: "listed",
        article: {
          title: "Listed",
          summary: "Has an article section.",
          published_at: "2026-04-01",
        },
      }),
      {
        slug: "exhibit-only",
        parentSlug: "writing",
        title: "Exhibit only",
        sections: [{ type: "exhibit", data: { title: "Nope", lede: "Skip." } }],
      },
      articlePage({ slug: "no-sections", article: null, sections: [] }),
    ]);

    expect(cards.map((card) => card.title)).toEqual(["Listed"]);
  });

  it("leaves the list uncapped when limit is absent", () => {
    const cards = writingCards([
      articlePage({
        slug: "one",
        article: {
          title: "One",
          summary: "First.",
          published_at: "2026-03-01",
        },
      }),
      articlePage({
        slug: "two",
        article: {
          title: "Two",
          summary: "Second.",
          published_at: "2026-02-01",
        },
      }),
    ]);

    expect(cards).toHaveLength(2);
  });

  it("caps the sorted list when limit is a positive integer", () => {
    const cards = writingCards(
      [
        articlePage({
          slug: "older",
          article: {
            title: "Older",
            summary: "Earlier.",
            published_at: "2026-01-01",
          },
        }),
        articlePage({
          slug: "newer",
          article: {
            title: "Newer",
            summary: "Later.",
            published_at: "2026-06-01",
          },
        }),
        articlePage({
          slug: "middle",
          article: {
            title: "Middle",
            summary: "Between.",
            published_at: "2026-03-01",
          },
        }),
      ],
      2,
    );

    expect(cards.map((card) => card.title)).toEqual(["Newer", "Middle"]);
  });

  it("ignores a zero or negative limit", () => {
    const pages = [
      articlePage({
        slug: "one",
        article: {
          title: "One",
          summary: "First.",
          published_at: "2026-03-01",
        },
      }),
      articlePage({
        slug: "two",
        article: {
          title: "Two",
          summary: "Second.",
          published_at: "2026-02-01",
        },
      }),
    ];

    expect(writingCards(pages, 0)).toHaveLength(2);
    expect(writingCards(pages, -1)).toHaveLength(2);
  });

  it("builds href from the canonical child path", () => {
    const cards = writingCards([
      articlePage({
        slug: "shipping-sdui",
        parentSlug: "writing",
        article: {
          title: "Shipping SDUI",
          summary: "How the site renders from the database.",
          published_at: "2026-12-16",
        },
      }),
    ]);

    expect(cards[0]?.href).toBe("/writing/shipping-sdui");
  });

  it("includes articles whether or not they are featured", () => {
    const cards = writingCards([
      articlePage({
        slug: "featured",
        article: {
          title: "Featured",
          summary: "Flagged.",
          published_at: "2026-04-01",
          is_featured: true,
        },
      }),
      articlePage({
        slug: "plain",
        article: {
          title: "Plain",
          summary: "Not flagged.",
          published_at: "2026-03-01",
        },
      }),
    ]);

    expect(cards.map((card) => card.title)).toEqual(["Featured", "Plain"]);
  });
});

describe("featuredWritingCards", () => {
  it("includes only articles with is_featured === true", () => {
    const cards = featuredWritingCards([
      articlePage({
        slug: "featured",
        article: {
          title: "Featured",
          summary: "Flagged.",
          published_at: "2026-04-01",
          is_featured: true,
        },
      }),
      articlePage({
        slug: "false-flag",
        article: {
          title: "False flag",
          summary: "Explicitly not featured.",
          published_at: "2026-05-01",
          is_featured: false,
        },
      }),
      articlePage({
        slug: "missing-flag",
        article: {
          title: "Missing flag",
          summary: "No featured key.",
          published_at: "2026-06-01",
        },
      }),
    ]);

    expect(cards.map((card) => card.title)).toEqual(["Featured"]);
  });

  it("skips pages whose article summary is missing or invalid", () => {
    const cards = featuredWritingCards([
      articlePage({
        slug: "valid",
        article: {
          title: "Valid",
          summary: "A complete summary.",
          published_at: "2026-04-01",
          is_featured: true,
        },
      }),
      articlePage({
        slug: "missing-title",
        article: {
          summary: "No title.",
          published_at: "2026-05-01",
          is_featured: true,
        },
      }),
      articlePage({
        slug: "bad-date",
        article: {
          title: "Bad date",
          summary: "Not a calendar day.",
          published_at: "16-12-2026",
          is_featured: true,
        },
      }),
      articlePage({ slug: "no-sections", article: null, sections: [] }),
    ]);

    expect(cards).toHaveLength(1);
    expect(cards[0]?.title).toBe("Valid");
  });

  it("orders by updated_at when set, else published_at, then tie-breaks", () => {
    const cards = featuredWritingCards([
      articlePage({
        slug: "zeta",
        article: {
          title: "Zeta",
          summary: "Same article date as alpha; later slug.",
          published_at: "2026-01-01",
          updated_at: "2026-06-01",
          is_featured: true,
        },
      }),
      articlePage({
        slug: "alpha",
        article: {
          title: "Alpha",
          summary: "Same article date as zeta; earlier slug.",
          published_at: "2026-02-01",
          updated_at: "2026-06-01",
          is_featured: true,
        },
      }),
      articlePage({
        slug: "published-only",
        article: {
          title: "Published only",
          summary:
            "No updated_at; newer published day wins over older updates.",
          published_at: "2026-07-01",
          is_featured: true,
        },
      }),
      articlePage({
        slug: "old-update",
        article: {
          title: "Old update",
          summary: "Updated earlier than published-only's publish day.",
          published_at: "2026-08-01",
          updated_at: "2026-05-01",
          is_featured: true,
        },
      }),
    ]);

    expect(cards.map((card) => card.title)).toEqual([
      "Published only",
      "Alpha",
      "Zeta",
    ]);
  });

  it("caps the sorted list at 3", () => {
    const cards = featuredWritingCards([
      articlePage({
        slug: "one",
        article: {
          title: "One",
          summary: "First.",
          published_at: "2026-04-01",
          is_featured: true,
        },
      }),
      articlePage({
        slug: "two",
        article: {
          title: "Two",
          summary: "Second.",
          published_at: "2026-03-01",
          is_featured: true,
        },
      }),
      articlePage({
        slug: "three",
        article: {
          title: "Three",
          summary: "Third.",
          published_at: "2026-02-01",
          is_featured: true,
        },
      }),
      articlePage({
        slug: "four",
        article: {
          title: "Four",
          summary: "Fourth.",
          published_at: "2026-01-01",
          is_featured: true,
        },
      }),
    ]);

    expect(cards.map((card) => card.title)).toEqual(["One", "Two", "Three"]);
  });

  it("builds href from the canonical child path", () => {
    const cards = featuredWritingCards([
      articlePage({
        slug: "shipping-sdui",
        parentSlug: "writing",
        article: {
          title: "Shipping SDUI",
          summary: "How the site renders from the database.",
          published_at: "2026-12-16",
          is_featured: true,
        },
      }),
    ]);

    expect(cards[0]?.href).toBe("/writing/shipping-sdui");
  });
});
