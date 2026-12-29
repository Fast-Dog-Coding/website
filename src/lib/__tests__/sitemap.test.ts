import { describe, expect, it, vi } from "vitest";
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
