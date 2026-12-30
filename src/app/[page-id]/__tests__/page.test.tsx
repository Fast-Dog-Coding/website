import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockResolveTopLevelPageRoute = vi.fn();
const mockGqlFetch = vi.fn();
const mockNotFound = vi.fn(() => {
  throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
});
const mockPermanentRedirect = vi.fn((path: string) => {
  throw new Error(`NEXT_REDIRECT;${path}`);
});

vi.mock("@/lib/page-routing", () => ({
  resolveTopLevelPageRoute: (...args: unknown[]) =>
    mockResolveTopLevelPageRoute(...args),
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
    <div>
      {sections.map((section) => (
        <p key={section.id}>{section.type}</p>
      ))}
    </div>
  ),
}));

import TopLevelPage from "../page";

describe("TopLevelPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("permanently redirects /home to /", async () => {
    mockResolveTopLevelPageRoute.mockResolvedValue({
      kind: "redirect",
      path: "/",
    });

    await expect(
      TopLevelPage({ params: Promise.resolve({ "page-id": "home" }) }),
    ).rejects.toThrow("NEXT_REDIRECT;/");
    expect(mockPermanentRedirect).toHaveBeenCalledWith("/");
    expect(mockGqlFetch).not.toHaveBeenCalled();
  });

  it("permanently redirects a visible child slug to its canonical path", async () => {
    mockResolveTopLevelPageRoute.mockResolvedValue({
      kind: "redirect",
      path: "/gallery/homesalesone",
    });

    await expect(
      TopLevelPage({ params: Promise.resolve({ "page-id": "homesalesone" }) }),
    ).rejects.toThrow("NEXT_REDIRECT;/gallery/homesalesone");
    expect(mockPermanentRedirect).toHaveBeenCalledWith("/gallery/homesalesone");
  });

  it("returns not found for a hidden or unknown top-level slug", async () => {
    mockResolveTopLevelPageRoute.mockResolvedValue({ kind: "notFound" });

    await expect(
      TopLevelPage({
        params: Promise.resolve({ "page-id": "nonexistent-xyz" }),
      }),
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    expect(mockNotFound).toHaveBeenCalled();
    expect(mockPermanentRedirect).not.toHaveBeenCalled();
  });

  it("renders a visible top-level page", async () => {
    mockResolveTopLevelPageRoute.mockResolvedValue({ kind: "render" });
    mockGqlFetch.mockResolvedValue({
      page: {
        sections: [{ id: "hero-1", type: "hero" }],
      },
    });

    render(
      await TopLevelPage({
        params: Promise.resolve({ "page-id": "gallery" }),
      }),
    );

    expect(screen.getByText("hero")).toBeInTheDocument();
    expect(mockNotFound).not.toHaveBeenCalled();
    expect(mockPermanentRedirect).not.toHaveBeenCalled();
  });
});
