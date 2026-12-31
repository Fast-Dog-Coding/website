import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { visiblePageWhere } from "@/lib/page-visibility";

const mockSectionFindFirst = vi.fn();
const mockPageFindFirst = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    section: {
      findFirst: (...args: unknown[]) => mockSectionFindFirst(...args),
    },
    page: {
      findFirst: (...args: unknown[]) => mockPageFindFirst(...args),
    },
  },
}));

import { SiteFooter } from "./SiteFooter";

const originalVercelEnv = process.env.VERCEL_ENV;

function restoreVercelEnv() {
  if (originalVercelEnv === undefined) {
    delete process.env.VERCEL_ENV;
  } else {
    process.env.VERCEL_ENV = originalVercelEnv;
  }
}

const ctaChannels = [
  {
    label: "Email",
    short_label: "Email",
    href: "mailto:hello@fastdogcoding.com",
  },
  {
    label: "LinkedIn",
    short_label: "LinkedIn",
    href: "https://www.linkedin.com/in/example",
  },
];

function stubQueries(options?: {
  writingPage?: { slug: string; navLabel: string | null } | null;
}) {
  mockSectionFindFirst.mockResolvedValue({
    data: { channels: ctaChannels },
  });
  mockPageFindFirst.mockResolvedValue(
    options && "writingPage" in options
      ? options.writingPage
      : { slug: "writing", navLabel: "Field Notes" },
  );
}

afterEach(() => {
  cleanup();
  restoreVercelEnv();
});

describe("SiteFooter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    restoreVercelEnv();
    stubQueries();
  });

  it("queries the writing page with visiblePageWhere and the CTA section together", async () => {
    process.env.VERCEL_ENV = "production";

    render(await SiteFooter());

    expect(mockSectionFindFirst).toHaveBeenCalledWith({
      where: { slug: "cta-default" },
      select: { data: true },
    });
    expect(mockPageFindFirst).toHaveBeenCalledWith({
      where: { slug: "writing", ...visiblePageWhere() },
      select: { slug: true, navLabel: true },
    });
    expect(mockPageFindFirst.mock.calls[0]?.[0]?.where).toEqual({
      slug: "writing",
      ...visiblePageWhere(),
    });
  });

  it("renders the Field Notes link before Testimonials when writing is visible", async () => {
    stubQueries({
      writingPage: { slug: "writing", navLabel: "Field Notes" },
    });

    render(await SiteFooter());

    const fieldNotes = screen.getByRole("link", { name: "Field Notes" });
    const testimonials = screen.getByRole("link", { name: "Testimonials" });
    expect(fieldNotes).toHaveAttribute("href", "/writing");
    expect(
      fieldNotes.compareDocumentPosition(testimonials) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("uses the writing page navLabel when set", async () => {
    stubQueries({
      writingPage: { slug: "writing", navLabel: "  Notes from the field  " },
    });

    render(await SiteFooter());

    expect(
      screen.getByRole("link", { name: "Notes from the field" }),
    ).toHaveAttribute("href", "/writing");
    expect(
      screen.queryByRole("link", { name: "Field Notes" }),
    ).not.toBeInTheDocument();
  });

  it('falls back to "Field Notes" when navLabel is null or blank', async () => {
    stubQueries({ writingPage: { slug: "writing", navLabel: null } });
    const { unmount } = render(await SiteFooter());
    expect(
      screen.getByRole("link", { name: "Field Notes" }),
    ).toBeInTheDocument();
    unmount();

    stubQueries({ writingPage: { slug: "writing", navLabel: "   " } });
    render(await SiteFooter());
    expect(
      screen.getByRole("link", { name: "Field Notes" }),
    ).toBeInTheDocument();
  });

  it("omits the Field Notes link when the writing page is not visible", async () => {
    stubQueries({ writingPage: null });

    render(await SiteFooter());

    expect(
      screen.queryByRole("link", { name: "Field Notes" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Testimonials" }),
    ).toBeInTheDocument();
  });

  it("keeps resume, CTA channels, and legal links", async () => {
    stubQueries({ writingPage: null });

    render(await SiteFooter());

    const resume = screen.getByRole("link", { name: "Resume" });
    expect(resume).toHaveAttribute("href", "/files/resume.pdf");
    expect(resume).toHaveAttribute("target", "_blank");

    const email = screen.getByRole("link", { name: "Email" });
    expect(email).toHaveAttribute("href", "mailto:hello@fastdogcoding.com");
    expect(email).toHaveAttribute("target", "_blank");
    expect(email).toHaveAttribute("rel", "noopener noreferrer");

    const linkedIn = screen.getByRole("link", { name: "LinkedIn" });
    expect(linkedIn).toHaveAttribute(
      "href",
      "https://www.linkedin.com/in/example",
    );
    expect(linkedIn).toHaveAttribute("rel", "noopener noreferrer");

    expect(screen.getByRole("link", { name: "Testimonials" })).toHaveAttribute(
      "href",
      "/testimonials",
    );
    expect(screen.getByRole("link", { name: "Legal" })).toHaveAttribute(
      "href",
      "/legal",
    );
    expect(screen.getByRole("link", { name: "Privacy" })).toHaveAttribute(
      "href",
      "/privacy",
    );

    const year = new Date().getFullYear();
    const brand = screen.getByText("Fast Dog Coding, LLC.");
    expect(brand.parentElement?.textContent).toContain(`© ${year}`);
  });

  it("stacks the legal group on narrow screens and keeps a single row from sm up", async () => {
    render(await SiteFooter());

    const copyright = screen.getByText("Fast Dog Coding, LLC.").parentElement;
    const legalGroup = copyright?.parentElement;
    expect(legalGroup).toHaveClass(
      "flex",
      "flex-col",
      "items-center",
      "gap-y-2",
      "sm:flex-row",
      "sm:items-center",
      "sm:gap-4",
    );

    const linksWrap = legalGroup?.querySelector(":scope > div");
    expect(linksWrap).toHaveClass(
      "flex",
      "flex-wrap",
      "justify-center",
      "gap-x-4",
      "gap-y-2",
      "sm:contents",
    );
  });
});
