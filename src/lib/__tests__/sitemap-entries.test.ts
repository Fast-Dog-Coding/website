import { afterEach, describe, expect, it } from "vitest";
import { publishedSitemapEntries } from "@/lib/sitemap-entries";

const updatedAt = new Date("2026-05-01T00:00:00.000Z");
const originalVercelEnv = process.env.VERCEL_ENV;

afterEach(() => {
  if (originalVercelEnv === undefined) {
    delete process.env.VERCEL_ENV;
  } else {
    process.env.VERCEL_ENV = originalVercelEnv;
  }
});

describe("publishedSitemapEntries", () => {
  it("lists published pages and omits archived gallery exhibits", () => {
    delete process.env.VERCEL_ENV;

    const entries = publishedSitemapEntries(
      [
        {
          slug: "home",
          parentSlug: null,
          updatedAt,
          status: "published",
        },
        {
          slug: "services",
          parentSlug: null,
          updatedAt,
          status: "published",
        },
        {
          slug: "gallery",
          parentSlug: null,
          updatedAt,
          status: "published",
        },
        {
          slug: "homesalesone",
          parentSlug: "gallery",
          updatedAt,
          status: "published",
          parent: { status: "published" },
        },
        {
          slug: "phoenix",
          parentSlug: "gallery",
          updatedAt,
          status: "archived",
          parent: { status: "published" },
        },
        {
          slug: "about",
          parentSlug: null,
          updatedAt,
          status: "archived",
        },
      ],
      "https://fastdogcoding.com",
    );

    expect(entries.map((entry) => entry.url)).toEqual([
      "https://fastdogcoding.com",
      "https://fastdogcoding.com/services",
      "https://fastdogcoding.com/gallery",
      "https://fastdogcoding.com/gallery/homesalesone",
    ]);
    expect(entries.some((entry) => entry.url.endsWith("/home"))).toBe(false);
    expect(entries[0]).toMatchObject({
      priority: 1,
      changeFrequency: "weekly",
    });
    expect(entries[3]).toMatchObject({
      priority: 0.8,
      lastModified: updatedAt,
    });
    expect(entries.some((entry) => entry.url.includes("phoenix"))).toBe(false);
  });

  it("uses canonical paths for home, top-level, and gallery children", () => {
    const entries = publishedSitemapEntries(
      [
        {
          slug: "home",
          parentSlug: null,
          updatedAt,
          status: "published",
        },
        {
          slug: "gallery",
          parentSlug: null,
          updatedAt,
          status: "published",
        },
        {
          slug: "homesalesone",
          parentSlug: "gallery",
          updatedAt,
          status: "published",
          parent: { status: "published" },
        },
      ],
      "https://www.fastdogcoding.com",
    );

    expect(entries.map((entry) => entry.url)).toEqual([
      "https://www.fastdogcoding.com",
      "https://www.fastdogcoding.com/gallery",
      "https://www.fastdogcoding.com/gallery/homesalesone",
    ]);
  });

  it("hides a draft page in Production and lists it in Preview", () => {
    const pages = [
      {
        slug: "home",
        parentSlug: null,
        updatedAt,
        status: "published" as const,
      },
      {
        slug: "draft-notes",
        parentSlug: null,
        updatedAt,
        status: "draft" as const,
      },
    ];

    process.env.VERCEL_ENV = "production";
    expect(
      publishedSitemapEntries(pages, "https://fastdogcoding.com").map(
        (entry) => entry.url,
      ),
    ).toEqual(["https://fastdogcoding.com"]);

    process.env.VERCEL_ENV = "preview";
    expect(
      publishedSitemapEntries(pages, "https://fastdogcoding.com").map(
        (entry) => entry.url,
      ),
    ).toEqual([
      "https://fastdogcoding.com",
      "https://fastdogcoding.com/draft-notes",
    ]);
  });

  it("omits a visible child whose parent is hidden", () => {
    process.env.VERCEL_ENV = "preview";

    const entries = publishedSitemapEntries(
      [
        {
          slug: "gallery",
          parentSlug: null,
          updatedAt,
          status: "archived",
        },
        {
          slug: "homesalesone",
          parentSlug: "gallery",
          updatedAt,
          status: "published",
          parent: { status: "archived" },
        },
      ],
      "https://fastdogcoding.com",
    );

    expect(entries).toEqual([]);
  });
});
