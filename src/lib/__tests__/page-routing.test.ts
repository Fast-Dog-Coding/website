import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PageStatus } from "@/lib/page-visibility";

const mockFindUnique = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    page: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
    },
  },
}));

import {
  canonicalPagePath,
  resolveChildPageRoute,
  resolveTopLevelPageRoute,
} from "@/lib/page-routing";

const originalVercelEnv = process.env.VERCEL_ENV;

function restoreVercelEnv() {
  if (originalVercelEnv === undefined) {
    delete process.env.VERCEL_ENV;
  } else {
    process.env.VERCEL_ENV = originalVercelEnv;
  }
}

function pageRow(overrides: {
  slug: string;
  parentSlug?: string | null;
  status?: PageStatus;
  parentStatus?: PageStatus | null;
}) {
  const parentSlug = overrides.parentSlug ?? null;
  return {
    slug: overrides.slug,
    parentSlug,
    status: overrides.status ?? "published",
    parent:
      parentSlug == null
        ? null
        : { status: overrides.parentStatus ?? "published" },
  };
}

describe("canonicalPagePath", () => {
  it("maps home to /, a top-level page to /slug, and a child to /parent/slug", () => {
    expect(canonicalPagePath({ slug: "home", parentSlug: null })).toBe("/");
    expect(canonicalPagePath({ slug: "gallery", parentSlug: null })).toBe(
      "/gallery",
    );
    expect(
      canonicalPagePath({ slug: "homesalesone", parentSlug: "gallery" }),
    ).toBe("/gallery/homesalesone");
  });
});

describe("resolveTopLevelPageRoute", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    restoreVercelEnv();
  });

  afterEach(() => {
    restoreVercelEnv();
  });

  it("redirects a visible /home request to /", async () => {
    mockFindUnique.mockResolvedValue(pageRow({ slug: "home" }));

    await expect(resolveTopLevelPageRoute("home")).resolves.toEqual({
      kind: "redirect",
      path: "/",
    });
  });

  it("404s /home when the home page is hidden", async () => {
    process.env.VERCEL_ENV = "production";
    mockFindUnique.mockResolvedValue(pageRow({ slug: "home", status: "draft" }));

    await expect(resolveTopLevelPageRoute("home")).resolves.toEqual({
      kind: "notFound",
    });
  });

  it("renders a visible top-level page", async () => {
    mockFindUnique.mockResolvedValue(pageRow({ slug: "gallery" }));

    await expect(resolveTopLevelPageRoute("gallery")).resolves.toEqual({
      kind: "render",
    });
  });

  it("redirects a visible child slug requested at the top level", async () => {
    mockFindUnique.mockResolvedValue(
      pageRow({ slug: "homesalesone", parentSlug: "gallery" }),
    );

    await expect(resolveTopLevelPageRoute("homesalesone")).resolves.toEqual({
      kind: "redirect",
      path: "/gallery/homesalesone",
    });
  });

  it("does not redirect a hidden child requested at the top level", async () => {
    mockFindUnique.mockResolvedValue(
      pageRow({
        slug: "phoenix",
        parentSlug: "gallery",
        status: "archived",
      }),
    );

    await expect(resolveTopLevelPageRoute("phoenix")).resolves.toEqual({
      kind: "notFound",
    });
  });

  it("404s a draft top-level page in Production and renders it in Preview", async () => {
    mockFindUnique.mockResolvedValue(
      pageRow({ slug: "draft-notes", status: "draft" }),
    );

    process.env.VERCEL_ENV = "production";
    await expect(resolveTopLevelPageRoute("draft-notes")).resolves.toEqual({
      kind: "notFound",
    });

    process.env.VERCEL_ENV = "preview";
    await expect(resolveTopLevelPageRoute("draft-notes")).resolves.toEqual({
      kind: "render",
    });
  });

  it("404s an archived top-level page", async () => {
    mockFindUnique.mockResolvedValue(
      pageRow({ slug: "retired", status: "archived" }),
    );

    await expect(resolveTopLevelPageRoute("retired")).resolves.toEqual({
      kind: "notFound",
    });
  });

  it("404s a child whose parent is hidden when requested at the top level", async () => {
    mockFindUnique.mockResolvedValue(
      pageRow({
        slug: "homesalesone",
        parentSlug: "gallery",
        parentStatus: "archived",
      }),
    );

    await expect(resolveTopLevelPageRoute("homesalesone")).resolves.toEqual({
      kind: "notFound",
    });
  });

  it("404s an unknown top-level slug", async () => {
    mockFindUnique.mockResolvedValue(null);

    await expect(
      resolveTopLevelPageRoute("this-page-does-not-exist-xyz"),
    ).resolves.toEqual({ kind: "notFound" });
  });
});

describe("resolveChildPageRoute", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    restoreVercelEnv();
  });

  afterEach(() => {
    restoreVercelEnv();
  });

  it("renders a visible child under its parent", async () => {
    mockFindUnique.mockResolvedValue(
      pageRow({ slug: "homesalesone", parentSlug: "gallery" }),
    );

    await expect(
      resolveChildPageRoute("gallery", "homesalesone"),
    ).resolves.toEqual({ kind: "render" });
  });

  it("redirects a visible child requested under the wrong parent", async () => {
    mockFindUnique.mockResolvedValue(
      pageRow({ slug: "homesalesone", parentSlug: "gallery" }),
    );

    await expect(
      resolveChildPageRoute("about", "homesalesone"),
    ).resolves.toEqual({
      kind: "redirect",
      path: "/gallery/homesalesone",
    });
  });

  it("does not redirect a hidden child requested under the wrong parent", async () => {
    mockFindUnique.mockResolvedValue(
      pageRow({
        slug: "phoenix",
        parentSlug: "gallery",
        status: "archived",
      }),
    );

    await expect(resolveChildPageRoute("about", "phoenix")).resolves.toEqual({
      kind: "notFound",
    });
  });

  it("404s an archived child under its parent", async () => {
    mockFindUnique.mockResolvedValue(
      pageRow({
        slug: "phoenix",
        parentSlug: "gallery",
        status: "archived",
      }),
    );

    await expect(resolveChildPageRoute("gallery", "phoenix")).resolves.toEqual({
      kind: "notFound",
    });
  });

  it("404s a draft child in Production", async () => {
    process.env.VERCEL_ENV = "production";
    mockFindUnique.mockResolvedValue(
      pageRow({
        slug: "draft-exhibit",
        parentSlug: "gallery",
        status: "draft",
      }),
    );

    await expect(
      resolveChildPageRoute("gallery", "draft-exhibit"),
    ).resolves.toEqual({ kind: "notFound" });
  });

  it("404s a visible child whose parent is hidden", async () => {
    mockFindUnique.mockResolvedValue(
      pageRow({
        slug: "homesalesone",
        parentSlug: "gallery",
        parentStatus: "archived",
      }),
    );

    await expect(
      resolveChildPageRoute("gallery", "homesalesone"),
    ).resolves.toEqual({ kind: "notFound" });
  });

  it("404s an unknown child slug", async () => {
    mockFindUnique.mockResolvedValue(null);

    await expect(
      resolveChildPageRoute("gallery", "nonexistent-xyz"),
    ).resolves.toEqual({ kind: "notFound" });
  });

  it("404s a top-level slug requested as a child", async () => {
    mockFindUnique.mockResolvedValue(pageRow({ slug: "about" }));

    await expect(resolveChildPageRoute("gallery", "about")).resolves.toEqual({
      kind: "notFound",
    });
  });
});
