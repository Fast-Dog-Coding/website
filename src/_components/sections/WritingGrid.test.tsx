import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WritingGrid } from "./WritingGrid";
import { PAGES_SUMMARY_QUERY } from "@/lib/gql/queries";

const mockGqlFetch = vi.fn();

vi.mock("@/lib/gql/fetch", () => ({
  gqlFetch: (...args: unknown[]) => mockGqlFetch(...args),
}));

const seriesArticle = {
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
        series: {
          slug: "sdui",
          name: "Server-driven UI",
          part: 2,
          total: 4,
        },
      },
    },
    {
      type: "prose",
      data: {},
    },
  ],
};

describe("WritingGrid", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders card content including the series line and Updated note", async () => {
    mockGqlFetch.mockResolvedValue({
      pagesSummary: [seriesArticle],
    });

    const ui = await WritingGrid({
      data: { parent_slug: "writing" },
    });
    render(ui);

    expect(mockGqlFetch).toHaveBeenCalledWith(PAGES_SUMMARY_QUERY, {
      parentSlug: "writing",
    });
    expect(
      screen.getByText("Server-driven UI · Part 2 of 4"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Shipping SDUI" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("How the site renders from the database."),
    ).toBeInTheDocument();

    const published = screen.getByText("December 16, 2026");
    expect(published.tagName).toBe("TIME");
    expect(published).toHaveAttribute("dateTime", "2026-12-16");
    expect(screen.getByText(/Updated/)).toBeInTheDocument();
    expect(screen.getByText("December 20, 2026")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Shipping SDUI/i }),
    ).toHaveAttribute("href", "/writing/shipping-sdui");
    expect(screen.queryByText(/Grant Lindsay/)).not.toBeInTheDocument();
    expect(screen.queryByText(/min read/i)).not.toBeInTheDocument();
  });

  it("returns null when the writing list is empty", async () => {
    mockGqlFetch.mockResolvedValue({ pagesSummary: [] });

    const ui = await WritingGrid({
      data: { parent_slug: "writing" },
    });

    expect(ui).toBeNull();
  });

  it("returns null and warns when parent_slug is missing", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const ui = await WritingGrid({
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

    const ui = await WritingGrid({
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
