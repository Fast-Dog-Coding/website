import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BackLink } from "./BackLink";

afterEach(() => {
  cleanup();
});

describe("BackLink", () => {
  it("renders a breadcrumb nav with the parent label and decorative arrow", () => {
    render(<BackLink href="/writing" label="Field Notes" />);

    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(nav).toBeInTheDocument();

    const link = screen.getByRole("link", { name: "Field Notes" });
    expect(link).toHaveAttribute("href", "/writing");
    expect(link).toHaveTextContent("← Field Notes");

    const arrow = nav.querySelector("[aria-hidden='true']");
    expect(arrow).not.toBeNull();
    expect(arrow).toHaveTextContent("←");
  });
});
