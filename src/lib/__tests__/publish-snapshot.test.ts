import { afterEach, describe, expect, it } from "vitest";
import { computePublishPlan } from "@/lib/publish/diff";
import { homePage, IDS, snapshot } from "@/lib/publish/fixtures";
import {
  asPublishQueryResult,
  mapPageRow,
  mapPlacementRow,
  mapSectionRow,
  PAGES_SQL,
  readPublishSnapshotFromClient,
  SECTIONS_SQL,
  SNAPSHOT_BEGIN_SQL,
  type PublishQueryClient,
} from "@/lib/publish/snapshot";
import { executePublishPlan } from "@/lib/publish/write";

const ORIGINAL_TZ = process.env.TZ;

afterEach(() => {
  if (ORIGINAL_TZ === undefined) {
    delete process.env.TZ;
  } else {
    process.env.TZ = ORIGINAL_TZ;
  }
});

describe("publish snapshot mapping", () => {
  it("opens a repeatable-read read-only transaction", () => {
    expect(SNAPSHOT_BEGIN_SQL).toBe(
      "BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY",
    );
  });

  it("reads created_at and updated_at as text", () => {
    expect(PAGES_SQL).toContain("created_at::text AS created_at");
    expect(PAGES_SQL).toContain("updated_at::text AS updated_at");
    expect(SECTIONS_SQL).toContain("created_at::text AS created_at");
    expect(SECTIONS_SQL).toContain("updated_at::text AS updated_at");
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
        created_at: "2026-01-01 00:00:00",
        updated_at: "2026-01-02 00:00:00",
      }),
    ).toMatchObject({
      slug: "home",
      parentSlug: null,
      isNav: true,
      createdAt: "2026-01-01 00:00:00",
    });

    expect(
      mapSectionRow({
        id: "00000000-0000-4000-8000-000000000102",
        slug: "cta-default",
        type: "cta",
        data: { heading: "Hi" },
        created_at: "2026-01-01 00:00:00",
        updated_at: "2026-01-02 00:00:00",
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

  it("writes the same timestamp text that was read when TZ is America/Toronto", async () => {
    process.env.TZ = "America/Toronto";
    const createdAt = "2026-01-01 00:00:00";
    const updatedAt = "2026-01-02 15:04:05.123";

    const mappedPage = mapPageRow({
      id: IDS.home,
      slug: "home",
      parent_slug: null,
      title: "Home",
      meta_desc: null,
      status: "published",
      is_nav: false,
      nav_label: null,
      sort_order: 0,
      created_at: createdAt,
      updated_at: updatedAt,
    });
    const mappedSection = mapSectionRow({
      id: IDS.heroHome,
      slug: "hero-home",
      type: "hero",
      data: { heading: "Home" },
      created_at: createdAt,
      updated_at: updatedAt,
    });
    expect(mappedPage.createdAt).toBe(createdAt);
    expect(mappedPage.updatedAt).toBe(updatedAt);
    expect(mappedSection.createdAt).toBe(createdAt);
    expect(mappedSection.updatedAt).toBe(updatedAt);

    const queries: Array<{
      text: string;
      params: readonly unknown[] | undefined;
    }> = [];
    const client: PublishQueryClient = {
      async query(text, params) {
        queries.push({ text, params });
        if (text === PAGES_SQL) {
          return asPublishQueryResult({
            rows: [
              {
                id: IDS.home,
                slug: "home",
                parent_slug: null,
                title: "Copied Home",
                meta_desc: null,
                status: "published",
                is_nav: false,
                nav_label: null,
                sort_order: 0,
                created_at: createdAt,
                updated_at: updatedAt,
              },
            ],
            rowCount: 1,
          });
        }
        if (text === SECTIONS_SQL) {
          return asPublishQueryResult({
            rows: [
              {
                id: IDS.heroHome,
                slug: "hero-home",
                type: "hero",
                data: { heading: "Home" },
                created_at: createdAt,
                updated_at: updatedAt,
              },
            ],
            rowCount: 1,
          });
        }
        if (text.includes("FROM page_sections")) {
          return asPublishQueryResult({
            rows: [
              {
                id: IDS.homeHeroPlace,
                page_id: IDS.home,
                section_id: IDS.heroHome,
                sort_order: 0,
                display_hint: null,
              },
            ],
            rowCount: 1,
          });
        }
        if (text.includes("information_schema.columns")) {
          return asPublishQueryResult({
            rows: snapshot().fingerprint.map((column, index) => ({
              table_name: column.table,
              column_name: column.column,
              data_type: column.dataType,
              is_nullable: column.nullable ? "YES" : "NO",
              column_default: column.default,
              ordinal_position: index + 1,
            })),
            rowCount: 2,
          });
        }
        return asPublishQueryResult({ rows: [], rowCount: 1 });
      },
    };

    const staging = await readPublishSnapshotFromClient(client);
    expect(staging.pages[0]?.createdAt).toBe(createdAt);
    expect(staging.pages[0]?.updatedAt).toBe(updatedAt);
    expect(staging.sections[0]?.createdAt).toBe(createdAt);
    expect(staging.sections[0]?.updatedAt).toBe(updatedAt);

    const production = snapshot({
      pages: [homePage("published", { title: "Home" })],
    });
    const plan = computePublishPlan(staging, production);
    expect(plan.pageUpdates).toHaveLength(1);
    expect(plan.sectionCreates).toHaveLength(1);

    queries.length = 0;
    await executePublishPlan(client, plan);

    const sectionInsert = queries.find((query) =>
      query.text.startsWith("INSERT INTO sections"),
    );
    const pageUpdate = queries.find((query) =>
      query.text.startsWith("UPDATE pages"),
    );
    expect(sectionInsert?.params?.slice(-2)).toEqual([createdAt, updatedAt]);
    expect(pageUpdate?.params?.slice(-2)).toEqual([createdAt, updatedAt]);
  });
});
