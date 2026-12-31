import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SeriesNav } from "./SeriesNav";

afterEach(() => {
  cleanup();
});

describe("SeriesNav", () => {
  it("renders both previous and next links with Part N labels", () => {
    render(
      <SeriesNav
        seriesName="Server-driven UI"
        previous={{
          href: "/writing/part-1",
          title: "Foundations",
          part: 1,
        }}
        next={{
          href: "/writing/part-3",
          title: "Rendering",
          part: 3,
        }}
      />,
    );

    const nav = screen.getByRole("navigation", { name: "Series navigation" });
    expect(nav).toBeInTheDocument();
    expect(screen.getByText("Server-driven UI")).toBeInTheDocument();

    const previous = screen.getByRole("link", {
      name: "← Part 1: Foundations",
    });
    expect(previous).toHaveAttribute("href", "/writing/part-1");

    const next = screen.getByRole("link", {
      name: "Part 3: Rendering →",
    });
    expect(next).toHaveAttribute("href", "/writing/part-3");
    expect(screen.queryByText(/of \d/)).not.toBeInTheDocument();
  });

  it("renders only the previous link when next is absent", () => {
    render(
      <SeriesNav
        seriesName="Server-driven UI"
        previous={{
          href: "/writing/part-2",
          title: "Routing",
          part: 2,
        }}
      />,
    );

    expect(
      screen.getByRole("link", { name: "← Part 2: Routing" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /→$/ })).not.toBeInTheDocument();
  });

  it("renders only the next link when previous is absent", () => {
    render(
      <SeriesNav
        seriesName="Server-driven UI"
        next={{
          href: "/writing/part-2",
          title: "Routing",
          part: 2,
        }}
      />,
    );

    expect(
      screen.getByRole("link", { name: "Part 2: Routing →" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^←/ })).not.toBeInTheDocument();
  });

  it("renders nothing when there is neither a previous nor a next link", () => {
    const { container } = render(<SeriesNav seriesName="Server-driven UI" />);
    expect(container).toBeEmptyDOMElement();
  });
});
