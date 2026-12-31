import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SectionRenderer } from "./SectionRenderer";
import type { SectionRecord } from "@/types";

vi.mock("@/_components/sections/WritingGrid", () => ({
  WritingGrid: ({ data }: { data: Record<string, unknown> }) => (
    <h2>Writing grid for {String(data.parent_slug)}</h2>
  ),
}));

vi.mock("@/_components/sections/WritingTeaser", () => ({
  WritingTeaser: ({ data }: { data: Record<string, unknown> }) => (
    <h2>Writing teaser for {String(data.parent_slug)}</h2>
  ),
}));

const baseSection = {
  slug: null,
  data: {},
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
};

function testimonial(
  id: string,
  displayHint: string | null = null,
): SectionRecord {
  return {
    ...baseSection,
    id,
    type: "testimonial",
    sortOrder: 0,
    displayHint,
    data: {
      name: `Person ${id}`,
      role: "CTO",
      company: "Acme",
      content: `Quote from ${id}`,
      snippets: [],
    },
  };
}

describe("SectionRenderer", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders known section types", () => {
    render(
      <SectionRenderer
        sections={[
          {
            ...baseSection,
            id: "hero-1",
            type: "hero",
            sortOrder: 0,
            displayHint: null,
            data: { heading: "Principal Architecture" },
          },
        ]}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Principal Architecture" }),
    ).toBeInTheDocument();
  });

  it("renders a writing_grid section", () => {
    render(
      <SectionRenderer
        sections={[
          {
            ...baseSection,
            id: "writing-grid-1",
            type: "writing_grid",
            sortOrder: 0,
            displayHint: null,
            data: { parent_slug: "writing" },
          },
        ]}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Writing grid for writing" }),
    ).toBeInTheDocument();
  });

  it("renders a writing_teaser section", () => {
    render(
      <SectionRenderer
        sections={[
          {
            ...baseSection,
            id: "writing-teaser-1",
            type: "writing_teaser",
            sortOrder: 0,
            displayHint: null,
            data: { parent_slug: "writing" },
          },
        ]}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Writing teaser for writing" }),
    ).toBeInTheDocument();
  });

  it("renders an article section", () => {
    render(
      <SectionRenderer
        sections={[
          {
            ...baseSection,
            id: "article-1",
            type: "article",
            sortOrder: 0,
            displayHint: null,
            data: {
              title: "Shipping SDUI",
              summary: "How the site renders from the database.",
              published_at: "2026-12-16",
            },
          },
        ]}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Shipping SDUI" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Shipping SDUI" }).parentElement,
    ).toHaveTextContent("By Grant Lindsay · December 16, 2026");
  });

  it("groups consecutive full-mode testimonials into one grid", () => {
    const { container } = render(
      <SectionRenderer
        sections={[testimonial("t-1"), testimonial("t-2"), testimonial("t-3")]}
      />,
    );

    const groupWrappers = container.querySelectorAll("section.bg-surface");
    expect(groupWrappers).toHaveLength(1);
    expect(screen.getByText("Person t-1")).toBeInTheDocument();
    expect(screen.getByText("Person t-2")).toBeInTheDocument();
    expect(screen.getByText("Person t-3")).toBeInTheDocument();
  });

  it("does not group compact testimonials with full-mode blocks", async () => {
    const { container } = render(
      <SectionRenderer
        sections={[
          testimonial("full-1"),
          testimonial("compact-1", "compact"),
          testimonial("full-2"),
        ]}
      />,
    );

    const groupWrappers = container.querySelectorAll("section.bg-surface");
    expect(groupWrappers).toHaveLength(2);
    expect(screen.getByText("Person full-1")).toBeInTheDocument();
    expect(screen.getByText("Person full-2")).toBeInTheDocument();
    expect(
      await screen.findByText("View all testimonials"),
    ).toBeInTheDocument();
    // The compact quote fades in on a second animation frame. Wait for that
    // update so it does not run after jsdom has torn the file down.
    await waitFor(() => {
      expect(container.querySelector(".opacity-100")).not.toBeNull();
    });
  });

  it("skips unknown section types without crashing", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    render(
      <SectionRenderer
        sections={[
          {
            ...baseSection,
            id: "unknown-1",
            type: "future_widget",
            sortOrder: 0,
            displayHint: null,
            data: {},
          },
        ]}
      />,
    );

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('Unknown section type: "future_widget"'),
    );
    warnSpy.mockRestore();
  });

  it("handles missing sections input", () => {
    const { container } = render(
      <SectionRenderer sections={undefined as unknown as SectionRecord[]} />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
