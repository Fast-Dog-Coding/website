import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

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
    <div>
      {sections.map((section) => (
        <p key={section.id}>{section.type}</p>
      ))}
    </div>
  ),
}));

import ChildPage from "../page";

describe("ChildPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
});
