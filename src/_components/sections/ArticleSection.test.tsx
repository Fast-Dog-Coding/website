import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ArticleSection } from "./ArticleSection";

const validData = {
  title: "Shipping SDUI",
  summary: "How the site renders from the database.",
  published_at: "2026-12-16",
};

afterEach(() => {
  cleanup();
});

function articleColumn() {
  return screen.getByRole("heading", { level: 1, name: "Shipping SDUI" })
    .parentElement;
}

describe("ArticleSection", () => {
  it("renders the series line, title, and subtitle", () => {
    render(
      <ArticleSection
        data={{
          ...validData,
          subtitle: "A field note",
          series: {
            slug: "sdui",
            name: "Server-driven UI",
            part: 2,
            total: 4,
          },
        }}
      />,
    );

    expect(
      screen.getByText("Server-driven UI · Part 2 of 4"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Shipping SDUI" }),
    ).toBeInTheDocument();
    expect(screen.getByText("A field note")).toBeInTheDocument();
    expect(
      screen.queryByText("How the site renders from the database."),
    ).not.toBeInTheDocument();
  });

  it("renders the default byline with the published date", () => {
    render(<ArticleSection data={validData} />);

    expect(articleColumn()).toHaveTextContent(
      "By Grant Lindsay · December 16, 2026",
    );
    const published = screen.getByText("December 16, 2026");
    expect(published.tagName).toBe("TIME");
    expect(published).toHaveAttribute("dateTime", "2026-12-16");
  });

  it("lists two authors with a natural join and links when a url is set", () => {
    render(
      <ArticleSection
        data={{
          ...validData,
          authors: [
            { name: "Ada Lovelace", url: "https://example.com/ada" },
            { name: "Grace Hopper" },
          ],
        }}
      />,
    );

    const ada = screen.getByRole("link", { name: "Ada Lovelace" });
    expect(ada).toHaveAttribute("href", "https://example.com/ada");
    expect(screen.queryByRole("link", { name: "Grace Hopper" })).toBeNull();
    expect(articleColumn()).toHaveTextContent(
      "By Ada Lovelace and Grace Hopper · December 16, 2026",
    );
  });

  it("lists three authors as A, B and C", () => {
    render(
      <ArticleSection
        data={{
          ...validData,
          authors: [
            { name: "Ada Lovelace" },
            { name: "Grace Hopper" },
            { name: "Alan Turing" },
          ],
        }}
      />,
    );

    expect(articleColumn()).toHaveTextContent(
      "By Ada Lovelace, Grace Hopper and Alan Turing · December 16, 2026",
    );
  });

  it("appends an Updated note when updated_at is set", () => {
    render(
      <ArticleSection
        data={{
          ...validData,
          updated_at: "2026-12-20",
        }}
      />,
    );

    const updated = screen.getByText("December 20, 2026");
    expect(updated.tagName).toBe("TIME");
    expect(updated).toHaveAttribute("dateTime", "2026-12-20");
    expect(articleColumn()).toHaveTextContent(
      "By Grant Lindsay · December 16, 2026 · Updated December 20, 2026",
    );
  });

  it("renders cross-post links with safe external attributes", () => {
    render(
      <ArticleSection
        data={{
          ...validData,
          cross_posts: [
            { name: "LinkedIn", url: "https://www.linkedin.com/pulse/example" },
            { name: "Medium", url: "https://medium.com/example" },
          ],
        }}
      />,
    );

    const linkedIn = screen.getByRole("link", { name: "LinkedIn" });
    expect(linkedIn).toHaveAttribute(
      "href",
      "https://www.linkedin.com/pulse/example",
    );
    expect(linkedIn).toHaveAttribute("target", "_blank");
    expect(linkedIn).toHaveAttribute("rel", "noopener noreferrer");
    const medium = screen.getByRole("link", { name: "Medium" });
    expect(medium).toHaveAttribute("href", "https://medium.com/example");
    expect(medium).toHaveAttribute("target", "_blank");
    expect(medium).toHaveAttribute("rel", "noopener noreferrer");
    expect(articleColumn()).toHaveTextContent("Also on LinkedIn, Medium");
  });

  it("renders nothing and warns with the failed check when article data is invalid", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const missingSummary = render(
      <ArticleSection data={{ title: "Missing the rest" }} />,
    );
    expect(missingSummary.container).toBeEmptyDOMElement();
    expect(warnSpy).toHaveBeenCalledWith(
      "[ArticleSection] Invalid article section data: missing summary.",
    );

    warnSpy.mockClear();
    const missingTitle = render(
      <ArticleSection
        data={{
          summary: validData.summary,
          published_at: validData.published_at,
        }}
      />,
    );
    expect(missingTitle.container).toBeEmptyDOMElement();
    expect(warnSpy).toHaveBeenCalledWith(
      "[ArticleSection] Invalid article section data: missing title.",
    );

    warnSpy.mockClear();
    const invalidDate = render(
      <ArticleSection
        data={{
          ...validData,
          published_at: "2026-02-30",
        }}
      />,
    );
    expect(invalidDate.container).toBeEmptyDOMElement();
    expect(warnSpy).toHaveBeenCalledWith(
      "[ArticleSection] Invalid article section data: invalid published_at.",
    );

    warnSpy.mockClear();
    const notObject = render(
      <ArticleSection data={null as unknown as Record<string, unknown>} />,
    );
    expect(notObject.container).toBeEmptyDOMElement();
    expect(warnSpy).toHaveBeenCalledWith(
      "[ArticleSection] Invalid article section data: not an object.",
    );

    warnSpy.mockRestore();
  });

  it("does not link an author whose url is not http or https", () => {
    render(
      <ArticleSection
        data={{
          ...validData,
          authors: [{ name: "Ada Lovelace", url: "javascript:alert(1)" }],
        }}
      />,
    );

    expect(screen.queryByRole("link", { name: "Ada Lovelace" })).toBeNull();
    expect(articleColumn()).toHaveTextContent(
      "By Ada Lovelace · December 16, 2026",
    );
  });
});
