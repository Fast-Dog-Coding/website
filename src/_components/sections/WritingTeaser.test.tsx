import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WritingTeaser } from "./WritingTeaser";
import { PAGES_SUMMARY_QUERY } from "@/lib/gql/queries";

const mockGqlFetch = vi.fn();

vi.mock("@/lib/gql/fetch", () => ({
  gqlFetch: (...args: unknown[]) => mockGqlFetch(...args),
}));

const featuredArticle = {
  slug: "shipping-sdui",
  parentSlug: "writing",
  title: "Shipping SDUI page title",
  sections: [
    {
      type: "article",
      data: {
        title: "Shipping SDUI",
        summary: "How the site renders from the database.",
        published_at: "2026-12-16",
        updated_at: "2026-12-20",
        is_featured: true,
        series: {
          slug: "sdui",
          name: "Server-driven UI",
          part: 2,
          total: 4,
        },
      },
    },
  ],
};

describe("WritingTeaser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("defaults the heading to Field Notes and renders cards plus the index link", async () => {
    mockGqlFetch.mockResolvedValue({
      pagesSummary: [featuredArticle],
    });

    const ui = await WritingTeaser({
      data: { parent_slug: "writing" },
    });
    render(ui);

    expect(mockGqlFetch).toHaveBeenCalledWith(PAGES_SUMMARY_QUERY, {
      parentSlug: "writing",
    });
    expect(
      screen.getByRole("heading", { level: 2, name: "Field Notes" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Server-driven UI · Part 2 of 4"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Shipping SDUI" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("How the site renders from the database."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Shipping SDUI/i }),
    ).toHaveAttribute("href", "/writing/shipping-sdui");
    expect(
      screen.getByRole("link", { name: "Read all Field Notes here." }),
    ).toHaveAttribute("href", "/writing");
  });

  it("uses an overridden heading when provided", async () => {
    mockGqlFetch.mockResolvedValue({
      pagesSummary: [featuredArticle],
    });

    const ui = await WritingTeaser({
      data: { parent_slug: "writing", heading: "From the notebook" },
    });
    render(ui);

    expect(
      screen.getByRole("heading", { level: 2, name: "From the notebook" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { level: 2, name: "Field Notes" }),
    ).not.toBeInTheDocument();
  });

  it("returns null when no article is featured", async () => {
    mockGqlFetch.mockResolvedValue({
      pagesSummary: [
        {
          slug: "plain",
          parentSlug: "writing",
          title: "Plain",
          sections: [
            {
              type: "article",
              data: {
                title: "Plain",
                summary: "Not featured.",
                published_at: "2026-04-01",
              },
            },
          ],
        },
      ],
    });

    const ui = await WritingTeaser({
      data: { parent_slug: "writing" },
    });

    expect(ui).toBeNull();
  });

  it("returns null and warns when parent_slug is missing", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const ui = await WritingTeaser({
      data: {},
    });

    expect(ui).toBeNull();
    expect(mockGqlFetch).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("missing parent_slug"),
    );
    warnSpy.mockRestore();
  });

  it("returns null and warns when parent_slug is not a string", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const ui = await WritingTeaser({
      data: { parent_slug: 12 },
    });

    expect(ui).toBeNull();
    expect(mockGqlFetch).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("parent_slug is not a string"),
    );
    warnSpy.mockRestore();
  });
});
