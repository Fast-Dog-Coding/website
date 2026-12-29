import { describe, expect, it } from "vitest";
import { findSortOrderTies, PAGE_ORDER_BY } from "@/lib/page-order";

describe("PAGE_ORDER_BY", () => {
  it("orders by sortOrder then slug ascending", () => {
    expect(PAGE_ORDER_BY).toEqual([{ sortOrder: "asc" }, { slug: "asc" }]);
  });
});

describe("findSortOrderTies", () => {
  it("returns empty when sibling sortOrder values are unique", () => {
    expect(
      findSortOrderTies([
        { parentSlug: "gallery", slug: "a", sortOrder: 10 },
        { parentSlug: "gallery", slug: "b", sortOrder: 20 },
        { parentSlug: null, slug: "home", sortOrder: 10 },
      ]),
    ).toEqual([]);
  });

  it("groups siblings that share a sortOrder and ignores cross-parent matches", () => {
    expect(
      findSortOrderTies([
        { parentSlug: "gallery", slug: "zeta", sortOrder: 10 },
        { parentSlug: "gallery", slug: "alpha", sortOrder: 10 },
        { parentSlug: "gallery", slug: "beta", sortOrder: 20 },
        { parentSlug: null, slug: "about", sortOrder: 10 },
        { parentSlug: null, slug: "home", sortOrder: 10 },
        { parentSlug: "services", slug: "only", sortOrder: 10 },
      ]),
    ).toEqual([
      {
        parentSlug: null,
        sortOrder: 10,
        slugs: ["about", "home"],
      },
      {
        parentSlug: "gallery",
        sortOrder: 10,
        slugs: ["alpha", "zeta"],
      },
    ]);
  });

  it("reports multiple tie groups under the same parent", () => {
    expect(
      findSortOrderTies([
        { parentSlug: "gallery", slug: "c", sortOrder: 30 },
        { parentSlug: "gallery", slug: "a", sortOrder: 10 },
        { parentSlug: "gallery", slug: "b", sortOrder: 10 },
        { parentSlug: "gallery", slug: "d", sortOrder: 30 },
      ]),
    ).toEqual([
      {
        parentSlug: "gallery",
        sortOrder: 10,
        slugs: ["a", "b"],
      },
      {
        parentSlug: "gallery",
        sortOrder: 30,
        slugs: ["c", "d"],
      },
    ]);
  });
});
