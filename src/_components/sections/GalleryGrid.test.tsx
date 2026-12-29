import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GalleryGrid } from "./GalleryGrid";
import { PAGES_SUMMARY_QUERY } from "@/lib/gql/queries";

const mockGqlFetch = vi.fn();

vi.mock("@/lib/gql/fetch", () => ({
  gqlFetch: (...args: unknown[]) => mockGqlFetch(...args),
}));

describe("GalleryGrid", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders cards from pagesSummary data without needing full section bodies", async () => {
    mockGqlFetch.mockResolvedValue({
      pagesSummary: [
        {
          slug: "homesalesone",
          parentSlug: "gallery",
          title: "HomesalesONE page title",
          sections: [
            {
              type: "exhibit",
              data: {
                title: "HomesalesONE",
                lede: "Marketplace rebuild.",
              },
            },
            {
              type: "prose",
              data: {},
            },
          ],
        },
        {
          slug: "phoenix",
          parentSlug: "gallery",
          title: "Phoenix",
          sections: [
            {
              type: "exhibit",
              data: {
                title: "Phoenix",
                lede: "Compliance platform.",
              },
            },
          ],
        },
      ],
    });

    const ui = await GalleryGrid({
      data: { parent_slug: "gallery" },
    });
    render(ui);

    expect(mockGqlFetch).toHaveBeenCalledWith(PAGES_SUMMARY_QUERY, {
      parentSlug: "gallery",
    });
    expect(
      screen.getByRole("heading", { name: "HomesalesONE" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Marketplace rebuild.")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Phoenix" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Compliance platform.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /HomesalesONE/i })).toHaveAttribute(
      "href",
      "/gallery/homesalesone",
    );
  });

  it("falls back to the page title when exhibit title is missing", async () => {
    mockGqlFetch.mockResolvedValue({
      pagesSummary: [
        {
          slug: "lita",
          parentSlug: "gallery",
          title: "LITA page",
          sections: [{ type: "exhibit", data: { lede: "Only a lede." } }],
        },
      ],
    });

    const ui = await GalleryGrid({
      data: { parent_slug: "gallery" },
    });
    render(ui);

    expect(
      screen.getByRole("heading", { name: "LITA page" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Only a lede.")).toBeInTheDocument();
  });

  it("returns null when there are no child pages", async () => {
    mockGqlFetch.mockResolvedValue({ pagesSummary: [] });

    const ui = await GalleryGrid({
      data: { parent_slug: "gallery" },
    });

    expect(ui).toBeNull();
  });

  it("respects featured_limit when slicing summary pages", async () => {
    mockGqlFetch.mockResolvedValue({
      pagesSummary: [
        {
          slug: "a",
          parentSlug: "gallery",
          title: "A",
          sections: [{ type: "exhibit", data: { title: "A" } }],
        },
        {
          slug: "b",
          parentSlug: "gallery",
          title: "B",
          sections: [{ type: "exhibit", data: { title: "B" } }],
        },
      ],
    });

    const ui = await GalleryGrid({
      data: { parent_slug: "gallery", featured_limit: 1 },
    });
    render(ui);

    expect(screen.getByRole("heading", { name: "A" })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "B" }),
    ).not.toBeInTheDocument();
  });
});
