import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { visiblePageWhere } from "@/lib/page-visibility";
import { resolvers } from "./resolvers";

const mockFindFirst = vi.fn();
const mockFindMany = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    page: {
      findFirst: (...args: unknown[]) => mockFindFirst(...args),
      findMany: (...args: unknown[]) => mockFindMany(...args),
    },
  },
}));

const createdAt = new Date("2026-01-15T12:00:00.000Z");
const updatedAt = new Date("2026-01-16T12:00:00.000Z");
const originalVercelEnv = process.env.VERCEL_ENV;

function restoreVercelEnv() {
  if (originalVercelEnv === undefined) {
    delete process.env.VERCEL_ENV;
  } else {
    process.env.VERCEL_ENV = originalVercelEnv;
  }
}

function buildPageWithSections(overrides: Record<string, unknown> = {}) {
  return {
    id: "page-1",
    slug: "home",
    parentSlug: null,
    title: "Home",
    metaDesc: null,
    isPublished: true,
    status: "published",
    isNav: true,
    navLabel: "Home",
    sortOrder: 0,
    createdAt,
    updatedAt,
    pageSections: [
      {
        sortOrder: 1,
        displayHint: null,
        section: {
          id: "section-1",
          slug: "home-hero",
          type: "hero",
          data: { heading: "Hello" },
          createdAt,
          updatedAt,
        },
      },
      {
        sortOrder: 0,
        displayHint: "compact",
        section: {
          id: "section-2",
          slug: "home-cta",
          type: "cta",
          data: { label: "Contact" },
          createdAt,
          updatedAt,
        },
      },
    ],
    ...overrides,
  };
}

describe("resolvers.Page.isPublished", () => {
  it("derives isPublished from status", () => {
    expect(resolvers.Page.isPublished({ status: "published" })).toBe(true);
    expect(resolvers.Page.isPublished({ status: "draft" })).toBe(false);
    expect(resolvers.Page.isPublished({ status: "archived" })).toBe(false);
  });
});

describe("resolvers.Query.page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    restoreVercelEnv();
  });

  afterEach(() => {
    restoreVercelEnv();
  });

  it("returns null when no page matches", async () => {
    mockFindFirst.mockResolvedValue(null);

    const result = await resolvers.Query.page(null, { slug: "missing" });

    expect(result).toBeNull();
  });

  it("flattens page_sections into ordered sections with join metadata", async () => {
    mockFindFirst.mockResolvedValue(buildPageWithSections());

    const result = await resolvers.Query.page(null, { slug: "home" });

    expect(result).toMatchObject({
      slug: "home",
      sections: [
        {
          id: "section-1",
          type: "hero",
          sortOrder: 1,
          displayHint: null,
        },
        {
          id: "section-2",
          type: "cta",
          sortOrder: 0,
          displayHint: "compact",
        },
      ],
    });
    expect(result).not.toHaveProperty("pageSections");
  });

  it("filters by parentSlug and the shared visibility rule", async () => {
    mockFindFirst.mockResolvedValue(null);
    process.env.VERCEL_ENV = "preview";

    await resolvers.Query.page(null, {
      slug: "child",
      parentSlug: "gallery",
    });

    expect(mockFindFirst).toHaveBeenCalledWith({
      where: {
        slug: "child",
        parentSlug: "gallery",
        ...visiblePageWhere(),
      },
      include: {
        pageSections: {
          orderBy: { sortOrder: "asc" },
          include: { section: true },
        },
      },
    });
  });

  it("does not return a hidden page", async () => {
    mockFindFirst.mockResolvedValue(null);
    process.env.VERCEL_ENV = "production";

    const result = await resolvers.Query.page(null, { slug: "draft-notes" });

    expect(result).toBeNull();
    expect(mockFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          slug: "draft-notes",
          status: { in: ["published"] },
        }),
      }),
    );
  });
});

describe("resolvers.Query.pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    restoreVercelEnv();
  });

  afterEach(() => {
    restoreVercelEnv();
  });

  it("applies parentSlug and the shared visibility rule", async () => {
    mockFindMany.mockResolvedValue([buildPageWithSections()]);
    process.env.VERCEL_ENV = "preview";

    await resolvers.Query.pages(null, {
      parentSlug: "gallery",
      isPublished: true,
    });

    expect(mockFindMany).toHaveBeenCalledWith({
      where: {
        parentSlug: "gallery",
        ...visiblePageWhere(),
      },
      orderBy: { sortOrder: "asc" },
      include: {
        pageSections: {
          orderBy: { sortOrder: "asc" },
          include: { section: true },
        },
      },
    });
    expect(mockFindMany.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        where: expect.not.objectContaining({ isPublished: true }),
      }),
    );
  });

  it("never asks Prisma for hidden pages", async () => {
    mockFindMany.mockResolvedValue([]);
    process.env.VERCEL_ENV = "production";

    await resolvers.Query.pages(null, { parentSlug: "gallery" });

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          parentSlug: "gallery",
          status: { in: ["published"] },
          OR: [
            { parentSlug: null },
            { parent: { status: { in: ["published"] } } },
          ],
        }),
      }),
    );
  });
});

describe("resolvers.Query.navPages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    restoreVercelEnv();
  });

  afterEach(() => {
    restoreVercelEnv();
  });

  it("returns only nav-visible pages in sort order", async () => {
    mockFindMany.mockResolvedValue([
      { slug: "home", navLabel: "Home", sortOrder: 0 },
    ]);
    process.env.VERCEL_ENV = "preview";

    const result = await resolvers.Query.navPages();

    expect(mockFindMany).toHaveBeenCalledWith({
      where: { isNav: true, ...visiblePageWhere() },
      orderBy: { sortOrder: "asc" },
      select: {
        slug: true,
        navLabel: true,
        sortOrder: true,
      },
    });
    expect(result).toEqual([{ slug: "home", navLabel: "Home", sortOrder: 0 }]);
  });

  it("never asks Prisma for hidden nav pages", async () => {
    mockFindMany.mockResolvedValue([]);
    process.env.VERCEL_ENV = "production";

    await resolvers.Query.navPages();

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isNav: true,
          status: { in: ["published"] },
        }),
      }),
    );
  });
});

describe("resolvers.DateTime", () => {
  it("serializes Date values to ISO strings", () => {
    const date = new Date("2026-06-05T08:00:00.000Z");

    expect(resolvers.DateTime.serialize(date)).toBe("2026-06-05T08:00:00.000Z");
  });
});
