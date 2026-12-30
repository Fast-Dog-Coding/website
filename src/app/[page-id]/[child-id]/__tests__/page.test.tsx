import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockResolveChildPageRoute = vi.fn();
const mockGqlFetch = vi.fn();
const mockNotFound = vi.fn(() => {
  throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
});
const mockPermanentRedirect = vi.fn((path: string) => {
  throw new Error(`NEXT_REDIRECT;${path}`);
});

vi.mock("@/lib/page-routing", () => ({
  resolveChildPageRoute: (...args: unknown[]) =>
    mockResolveChildPageRoute(...args),
}));

vi.mock("@/lib/gql/fetch", () => ({
  gqlFetch: (...args: unknown[]) => mockGqlFetch(...args),
}));

vi.mock("next/navigation", () => ({
  notFound: () => mockNotFound(),
  permanentRedirect: (path: string) => mockPermanentRedirect(path),
}));

vi.mock("@/_components/SectionRenderer", () => ({
  SectionRenderer: ({
    sections,
  }: {
    sections: Array<{ id: string; type: string }>;
  }) => (
    <div data-testid="section-group">
      {sections.map((section) => (
        <p key={section.id}>{section.type}</p>
      ))}
    </div>
  ),
}));

import ChildPage from "../page";
import { PAGE_QUERY, PAGES_SUMMARY_QUERY } from "@/lib/gql/queries";

const seriesArticle = {
  title: "Routing",
  summary: "How child pages resolve.",
  published_at: "2026-01-02",
  series: {
    slug: "sdui",
    name: "Server-driven UI",
    part: 2,
  },
};

describe("ChildPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("permanently redirects a visible child requested under the wrong parent", async () => {
    mockResolveChildPageRoute.mockResolvedValue({
      kind: "redirect",
      path: "/gallery/homesalesone",
    });

    await expect(
      ChildPage({
        params: Promise.resolve({
          "page-id": "about",
          "child-id": "homesalesone",
        }),
      }),
    ).rejects.toThrow("NEXT_REDIRECT;/gallery/homesalesone");
    expect(mockPermanentRedirect).toHaveBeenCalledWith("/gallery/homesalesone");
    expect(mockGqlFetch).not.toHaveBeenCalled();
  });

  it("returns not found for an archived, hidden-parent, or unknown child", async () => {
    mockResolveChildPageRoute.mockResolvedValue({ kind: "notFound" });

    await expect(
      ChildPage({
        params: Promise.resolve({
          "page-id": "gallery",
          "child-id": "phoenix",
        }),
      }),
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    expect(mockNotFound).toHaveBeenCalled();
    expect(mockPermanentRedirect).not.toHaveBeenCalled();
  });

  it("renders a visible child page", async () => {
    mockResolveChildPageRoute.mockResolvedValue({ kind: "render" });
    mockGqlFetch.mockResolvedValue({
      page: {
        sections: [{ id: "exhibit-1", type: "exhibit" }],
      },
    });

    render(
      await ChildPage({
        params: Promise.resolve({
          "page-id": "gallery",
          "child-id": "homesalesone",
        }),
      }),
    );

    expect(screen.getByText("exhibit")).toBeInTheDocument();
    expect(mockNotFound).not.toHaveBeenCalled();
    expect(mockPermanentRedirect).not.toHaveBeenCalled();
  });

  it("inserts series navigation immediately before the cta section", async () => {
    mockResolveChildPageRoute.mockResolvedValue({ kind: "render" });
    mockGqlFetch.mockImplementation(async (query: string) => {
      if (query === PAGE_QUERY) {
        return {
          page: {
            sections: [
              { id: "article-1", type: "article", data: seriesArticle },
              { id: "prose-1", type: "prose", data: { markdown: "Body" } },
              { id: "cta-1", type: "cta", data: { heading: "Hire me" } },
            ],
          },
        };
      }
      if (query === PAGES_SUMMARY_QUERY) {
        return {
          pagesSummary: [
            {
              slug: "part-1",
              parentSlug: "writing",
              title: "Foundations",
              sections: [
                {
                  type: "article",
                  data: {
                    title: "Foundations",
                    summary: "Start here.",
                    published_at: "2026-01-01",
                    series: {
                      slug: "sdui",
                      name: "Server-driven UI",
                      part: 1,
                    },
                  },
                },
              ],
            },
            {
              slug: "part-2",
              parentSlug: "writing",
              title: "Routing",
              sections: [{ type: "article", data: seriesArticle }],
            },
            {
              slug: "part-3",
              parentSlug: "writing",
              title: "Rendering",
              sections: [
                {
                  type: "article",
                  data: {
                    title: "Rendering",
                    summary: "Finish here.",
                    published_at: "2026-01-03",
                    series: {
                      slug: "sdui",
                      name: "Server-driven UI",
                      part: 3,
                    },
                  },
                },
              ],
            },
          ],
        };
      }
      throw new Error(`Unexpected query: ${query}`);
    });

    const { container } = render(
      await ChildPage({
        params: Promise.resolve({
          "page-id": "writing",
          "child-id": "part-2",
        }),
      }),
    );

    const groups = screen.getAllByTestId("section-group");
    expect(within(groups[0]).getByText("article")).toBeInTheDocument();
    expect(within(groups[0]).getByText("prose")).toBeInTheDocument();
    expect(within(groups[0]).queryByText("cta")).not.toBeInTheDocument();
    expect(within(groups[1]).getByText("cta")).toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: "Series navigation" });
    expect(nav).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "← Part 1: Foundations" }),
    ).toHaveAttribute("href", "/writing/part-1");
    expect(
      screen.getByRole("link", { name: "Part 3: Rendering →" }),
    ).toHaveAttribute("href", "/writing/part-3");

    const order = Array.from(
      container.querySelectorAll(
        "[data-testid='section-group'], [aria-label='Series navigation']",
      ),
    ).map((el) =>
      el.getAttribute("aria-label") === "Series navigation"
        ? "series-nav"
        : "sections",
    );
    expect(order).toEqual(["sections", "series-nav", "sections"]);

    expect(mockGqlFetch).toHaveBeenCalledWith(PAGES_SUMMARY_QUERY, {
      parentSlug: "writing",
    });
  });

  it("does not render series navigation on pages without a series", async () => {
    mockResolveChildPageRoute.mockResolvedValue({ kind: "render" });
    mockGqlFetch.mockResolvedValue({
      page: {
        sections: [
          {
            id: "article-1",
            type: "article",
            data: {
              title: "Standalone",
              summary: "No series.",
              published_at: "2026-01-01",
            },
          },
          { id: "cta-1", type: "cta", data: { heading: "Hire me" } },
        ],
      },
    });

    render(
      await ChildPage({
        params: Promise.resolve({
          "page-id": "writing",
          "child-id": "standalone",
        }),
      }),
    );

    expect(
      screen.queryByRole("navigation", { name: "Series navigation" }),
    ).not.toBeInTheDocument();
    expect(mockGqlFetch).toHaveBeenCalledTimes(1);
    expect(mockGqlFetch).toHaveBeenCalledWith(PAGE_QUERY, {
      slug: "standalone",
      parentSlug: "writing",
    });
  });
});
