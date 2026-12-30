import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProseSection } from "./ProseSection";

describe("ProseSection", () => {
  it("renders a GFM table with table, th, and td elements", () => {
    const { container } = render(
      <ProseSection
        data={{
          markdown: `| Name | Role |
| --- | --- |
| Ada | Engineer |`,
        }}
      />,
    );

    expect(container.querySelector("table")).toBeInTheDocument();
    expect(container.querySelector("th")).toHaveTextContent("Name");
    expect(container.querySelector("td")).toHaveTextContent("Ada");
  });

  it("renders fenced code as pre > code", () => {
    const { container } = render(
      <ProseSection
        data={{
          markdown: "```\nconst x = 1;\n```",
        }}
      />,
    );

    const pre = container.querySelector("pre");
    expect(pre).toBeInTheDocument();
    expect(pre?.querySelector("code")).toHaveTextContent("const x = 1;");
  });

  it("renders inline code as a code element", () => {
    render(
      <ProseSection
        data={{
          markdown: "Use the `useEffect` hook.",
        }}
      />,
    );

    expect(screen.getByText("useEffect").tagName).toBe("CODE");
  });

  it("renders strikethrough as del", () => {
    const { container } = render(
      <ProseSection
        data={{
          markdown: "~~obsolete~~",
        }}
      />,
    );

    expect(container.querySelector("del")).toHaveTextContent("obsolete");
  });

  it("autolinks a bare URL", () => {
    render(
      <ProseSection
        data={{
          markdown: "Visit https://fastdogcoding.com for more.",
        }}
      />,
    );

    const link = screen.getByRole("link", {
      name: "https://fastdogcoding.com",
    });
    expect(link).toHaveAttribute("href", "https://fastdogcoding.com");
  });

  it("does not render raw HTML as HTML elements", () => {
    const { container } = render(
      <ProseSection
        data={{
          markdown:
            'Hello <script>alert("xss")</script> and <div class="injected">nope</div> world.',
        }}
      />,
    );

    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("div.injected")).toBeNull();
    expect(container.querySelector(".prose-fdc")?.querySelector("div")).toBeNull();
  });

  it("renders nothing for empty Markdown", () => {
    const { container } = render(<ProseSection data={{ markdown: "" }} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing when markdown is missing", () => {
    const { container } = render(<ProseSection data={{}} />);

    expect(container).toBeEmptyDOMElement();
  });
});
