import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

const mockFindMany = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    page: {
      findMany: (...args: unknown[]) => mockFindMany(...args),
    },
  },
}));

describe("sitemap", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("builds sitemap and robots URLs from the normalized site URL", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://www.fastdogcoding.com/");
    const row = { updatedAt: new Date("2026-01-01"), status: "published" };
    mockFindMany.mockResolvedValue([
      { ...row, slug: "home", parentSlug: null, parent: null },
      { ...row, slug: "gallery", parentSlug: null, parent: null },
      {
        ...row,
        slug: "homesalesone",
        parentSlug: "gallery",
        parent: { status: "published" },
      },
    ]);

    const entries = await sitemap();

    expect(entries.map((entry) => entry.url)).toEqual([
      "https://www.fastdogcoding.com",
      "https://www.fastdogcoding.com/gallery",
      "https://www.fastdogcoding.com/gallery/homesalesone",
    ]);
    expect(robots().sitemap).toBe("https://www.fastdogcoding.com/sitemap.xml");
  });

  it("orders pages by sortOrder, then slug", async () => {
    mockFindMany.mockResolvedValue([
      {
        slug: "about",
        parentSlug: null,
        updatedAt: new Date("2026-01-01"),
        status: "published",
        parent: null,
      },
    ]);

    const entries = await sitemap();

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
      }),
    );
    expect(entries).toHaveLength(1);
    expect(entries[0].url).toMatch(/\/about$/);
  });
});
