import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGqlFetch = vi.fn();
const mockNotFound = vi.fn(() => {
  throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
});

vi.mock("@/lib/gql/fetch", () => ({
  gqlFetch: (...args: unknown[]) => mockGqlFetch(...args),
}));

vi.mock("next/navigation", () => ({
  notFound: () => mockNotFound(),
}));

vi.mock("next/og", () => ({
  ImageResponse: class {
    element: unknown;
    options: unknown;
    constructor(element: unknown, options: unknown) {
      this.element = element;
      this.options = options;
    }
  },
}));

import ChildOpenGraphImage, { generateImageMetadata } from "../opengraph-image";
import { PAGE_QUERY } from "@/lib/gql/queries";

describe("child opengraph-image", () => {
  beforeEach(() => {
    mockGqlFetch.mockReset();
    mockNotFound.mockClear();
  });

  it("returns notFound for a missing page", async () => {
    mockGqlFetch.mockResolvedValue({ page: null });

    await expect(
      ChildOpenGraphImage({
        params: Promise.resolve({
          "page-id": "gallery",
          "child-id": "missing",
        }),
        id: Promise.resolve("og"),
      }),
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");

    expect(mockGqlFetch).toHaveBeenCalledWith(PAGE_QUERY, {
      slug: "missing",
      parentSlug: "gallery",
    });
    expect(mockNotFound).toHaveBeenCalled();
  });

  it("returns notFound from generateImageMetadata for a missing page", async () => {
    mockGqlFetch.mockResolvedValue({ page: null });

    await expect(
      generateImageMetadata({
        params: Promise.resolve({
          "page-id": "gallery",
          "child-id": "missing",
        }),
      }),
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    expect(mockNotFound).toHaveBeenCalled();
  });

  it("uses the page title as alt text for a visible child", async () => {
    mockGqlFetch.mockResolvedValue({
      page: {
        title: "HomeSalesOne — Enterprise Home Sales Automation",
        sections: [],
      },
    });

    await expect(
      generateImageMetadata({
        params: Promise.resolve({
          "page-id": "gallery",
          "child-id": "homesalesone",
        }),
      }),
    ).resolves.toEqual([
      {
        id: "og",
        alt: "HomeSalesOne — Enterprise Home Sales Automation",
        size: { width: 1200, height: 630 },
        contentType: "image/png",
      },
    ]);
  });
});
