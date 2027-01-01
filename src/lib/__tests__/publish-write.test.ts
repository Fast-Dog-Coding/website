import { describe, expect, it } from "vitest";
import { computePublishPlan } from "@/lib/publish/diff";
import {
  homePage,
  IDS,
  page,
  placement,
  section,
  snapshot,
} from "@/lib/publish/fixtures";
import { emptyPublishPlan, type PublishPlan } from "@/lib/publish/types";
import {
  executePublishPlan,
  PUBLISH_ADVISORY_LOCK_KEY,
} from "@/lib/publish/write";
import {
  asPublishQueryResult,
  type PublishQueryClient,
} from "@/lib/publish/snapshot";

interface RecordedQuery {
  text: string;
  params: readonly unknown[] | undefined;
}

function fakeClient(rowCount = 1): {
  client: PublishQueryClient;
  queries: RecordedQuery[];
} {
  const queries: RecordedQuery[] = [];
  return {
    queries,
    client: {
      async query(text, params) {
        queries.push({ text, params });
        return asPublishQueryResult({ rows: [], rowCount });
      },
    },
  };
}

function homeHero() {
  return section({
    id: IDS.heroHome,
    slug: "hero-home",
    type: "hero",
    data: { heading: "Home" },
  });
}

function cta() {
  return section({
    id: IDS.cta,
    slug: "cta-default",
    type: "cta",
    data: { heading: "Let's Connect" },
  });
}

function writingGrid() {
  return section({
    id: IDS.writingGrid,
    slug: "writing-grid",
    type: "writing_grid",
    data: {},
  });
}

describe("executePublishPlan", () => {
  it("exports one advisory lock constant", () => {
    expect(typeof PUBLISH_ADVISORY_LOCK_KEY).toBe("bigint");
  });

  it("runs statements in plan order with Staging values as parameters", async () => {
    const createdSection = homeHero();
    const updatedSection = cta();
    const createdPage = page({
      id: IDS.writing,
      slug: "writing",
      title: "Field Notes",
      createdAt: "2026-03-01T00:00:00.000Z",
      updatedAt: "2026-03-02T00:00:00.000Z",
    });
    const updatedPage = homePage("published", {
      title: "New Home",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-04-01T00:00:00.000Z",
    });
    const added = placement({
      id: IDS.homeHeroPlace,
      pageId: IDS.home,
      sectionId: IDS.heroHome,
      sortOrder: 1,
      displayHint: "wide",
    });
    const updatedPlacement = placement({
      id: IDS.homeCtaPlace,
      pageId: IDS.home,
      sectionId: IDS.cta,
      sortOrder: 4,
      displayHint: "compact",
    });
    const removed = placement({
      id: IDS.writingGridPlace,
      pageId: IDS.home,
      sectionId: IDS.writingGrid,
    });
    const deletedPage = page({
      id: IDS.article,
      slug: "ai-that-doesnt-write",
      parentSlug: "writing",
    });
    const deletedSection = writingGrid();

    const plan: PublishPlan = {
      ...emptyPublishPlan(),
      sectionCreates: [{ section: createdSection }],
      sectionUpdates: [{ section: updatedSection }],
      pageCreates: [{ page: createdPage }],
      pageUpdates: [{ page: updatedPage }],
      placementAdds: [
        {
          placement: added,
          pageSlug: "home",
          sectionSlug: "hero-home",
        },
      ],
      placementUpdates: [
        {
          placement: updatedPlacement,
          pageSlug: "home",
          sectionSlug: "cta-default",
        },
      ],
      placementRemovals: [
        {
          placement: removed,
          pageSlug: "home",
          sectionSlug: "writing-grid",
        },
      ],
      pageDeletes: [{ page: deletedPage }],
      sectionDeletes: [{ section: deletedSection }],
    };

    const { client, queries } = fakeClient();
    await executePublishPlan(client, plan);

    expect(queries.map((query) => query.text.split("\n")[0])).toEqual([
      "INSERT INTO sections (id, slug, type, data, created_at, updated_at)",
      "UPDATE sections",
      "INSERT INTO pages (",
      "UPDATE pages",
      "INSERT INTO page_sections (id, page_id, section_id, sort_order, display_hint)",
      "UPDATE page_sections",
      "DELETE FROM page_sections",
      "DELETE FROM pages WHERE id = $1",
      "DELETE FROM sections WHERE id = $1",
    ]);

    expect(queries[0]?.params).toEqual([
      createdSection.id,
      createdSection.slug,
      createdSection.type,
      JSON.stringify(createdSection.data),
      createdSection.createdAt,
      createdSection.updatedAt,
    ]);
    expect(queries[0]?.text).toContain("$4::jsonb");
    expect(queries[0]?.text).not.toContain("Home");

    expect(queries[1]?.params).toEqual([
      updatedSection.id,
      updatedSection.slug,
      updatedSection.type,
      JSON.stringify(updatedSection.data),
      updatedSection.createdAt,
      updatedSection.updatedAt,
    ]);
    expect(queries[1]?.text).toContain("created_at = $5");
    expect(queries[1]?.text).toContain("updated_at = $6");

    expect(queries[2]?.params).toEqual([
      createdPage.id,
      createdPage.slug,
      createdPage.parentSlug,
      createdPage.title,
      createdPage.metaDesc,
      createdPage.status,
      createdPage.isNav,
      createdPage.navLabel,
      createdPage.sortOrder,
      createdPage.createdAt,
      createdPage.updatedAt,
    ]);

    expect(queries[3]?.params).toEqual([
      updatedPage.id,
      updatedPage.slug,
      updatedPage.parentSlug,
      updatedPage.title,
      updatedPage.metaDesc,
      updatedPage.status,
      updatedPage.isNav,
      updatedPage.navLabel,
      updatedPage.sortOrder,
      updatedPage.createdAt,
      updatedPage.updatedAt,
    ]);

    expect(queries[4]?.params).toEqual([
      added.id,
      added.pageId,
      added.sectionId,
      added.sortOrder,
      added.displayHint,
    ]);
    expect(queries[5]?.params).toEqual([
      updatedPlacement.pageId,
      updatedPlacement.sectionId,
      updatedPlacement.sortOrder,
      updatedPlacement.displayHint,
    ]);
    expect(queries[5]?.text).toContain(
      "WHERE page_id = $1 AND section_id = $2",
    );
    expect(queries[5]?.text).not.toMatch(/\bWHERE id\b/);
    expect(queries[6]?.params).toEqual([removed.pageId, removed.sectionId]);
    expect(queries[7]?.params).toEqual([deletedPage.id]);
    expect(queries[8]?.params).toEqual([deletedSection.id]);
  });

  it("throws when a statement does not affect exactly one row", async () => {
    const plan = computePublishPlan(
      snapshot({
        pages: [homePage()],
        sections: [homeHero()],
        placements: [
          placement({
            id: IDS.homeHeroPlace,
            pageId: IDS.home,
            sectionId: IDS.heroHome,
          }),
        ],
      }),
      snapshot({ pages: [homePage()] }),
    );
    const { client } = fakeClient(0);
    await expect(executePublishPlan(client, plan)).rejects.toThrow(
      "create section hero-home affected 0 rows, expected 1",
    );
  });
});
