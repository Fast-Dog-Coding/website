import { describe, expect, it } from "vitest";
import {
  mapPageRow,
  mapPlacementRow,
  mapSectionRow,
  SNAPSHOT_BEGIN_SQL,
} from "@/lib/publish/snapshot";

describe("publish snapshot mapping", () => {
  it("opens a repeatable-read read-only transaction", () => {
    expect(SNAPSHOT_BEGIN_SQL).toBe(
      "BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY",
    );
  });

  it("maps database rows onto snapshot records", () => {
    expect(
      mapPageRow({
        id: "00000000-0000-4000-8000-000000000001",
        slug: "home",
        parent_slug: null,
        title: "Home",
        meta_desc: null,
        status: "published",
        is_nav: true,
        nav_label: "Home",
        sort_order: 0,
        created_at: new Date("2026-01-01T00:00:00.000Z"),
        updated_at: new Date("2026-01-02T00:00:00.000Z"),
      }),
    ).toMatchObject({
      slug: "home",
      parentSlug: null,
      isNav: true,
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    expect(
      mapSectionRow({
        id: "00000000-0000-4000-8000-000000000102",
        slug: "cta-default",
        type: "cta",
        data: { heading: "Hi" },
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-02T00:00:00.000Z",
      }).data,
    ).toEqual({ heading: "Hi" });

    expect(
      mapPlacementRow({
        id: "00000000-0000-4000-8000-000000000201",
        page_id: "00000000-0000-4000-8000-000000000001",
        section_id: "00000000-0000-4000-8000-000000000102",
        sort_order: 3,
        display_hint: null,
      }),
    ).toMatchObject({
      pageId: "00000000-0000-4000-8000-000000000001",
      sortOrder: 3,
    });
  });
});
