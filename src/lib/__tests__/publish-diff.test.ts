import { describe, expect, it } from "vitest";
import { computePublishPlan } from "@/lib/publish/diff";
import {
  articlePage,
  galleryPage,
  homePage,
  IDS,
  page,
  placement,
  section,
  snapshot,
  writingPage,
} from "@/lib/publish/fixtures";
import { planHasChanges } from "@/lib/publish/types";

function homeHero() {
  return section({
    id: IDS.heroHome,
    slug: "hero-home",
    type: "hero",
    data: { heading: "Home" },
  });
}

function cta(data: unknown = { heading: "Let's Connect" }) {
  return section({
    id: IDS.cta,
    slug: "cta-default",
    type: "cta",
    data,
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

function articleSection(body = "Article body") {
  return section({
    id: IDS.articleSection,
    slug: "article-ai-that-doesnt-write",
    type: "article",
    data: { markdown: body },
  });
}

function testimonial() {
  return section({
    id: IDS.testimonial,
    slug: "testimonial-andrew",
    type: "testimonial",
    data: { quote: "Great" },
  });
}

function publishedHomeWorld() {
  return snapshot({
    pages: [homePage(), writingPage(), articlePage(), galleryPage()],
    sections: [
      homeHero(),
      cta(),
      writingGrid(),
      articleSection(),
      testimonial(),
    ],
    placements: [
      placement({
        id: IDS.homeHeroPlace,
        pageId: IDS.home,
        sectionId: IDS.heroHome,
        sortOrder: 0,
      }),
      placement({
        id: IDS.homeCtaPlace,
        pageId: IDS.home,
        sectionId: IDS.cta,
        sortOrder: 3,
      }),
      placement({
        id: IDS.homeQuotePlace,
        pageId: IDS.home,
        sectionId: IDS.testimonial,
        sortOrder: 2,
      }),
      placement({
        id: IDS.writingGridPlace,
        pageId: IDS.writing,
        sectionId: IDS.writingGrid,
      }),
      placement({
        id: IDS.articlePlace,
        pageId: IDS.article,
        sectionId: IDS.articleSection,
      }),
    ],
  });
}

describe("computePublishPlan", () => {
  it("returns an empty plan for identical snapshots", () => {
    const world = publishedHomeWorld();
    const plan = computePublishPlan(world, world);
    expect(planHasChanges(plan)).toBe(false);
    expect(plan.refusals).toEqual([]);
    expect(plan.notes).toEqual([]);
  });

  it("leaves a draft Staging page unchanged in Production", () => {
    const staging = snapshot({
      pages: [writingPage("draft")],
      sections: [writingGrid()],
      placements: [
        placement({
          id: IDS.writingGridPlace,
          pageId: IDS.writing,
          sectionId: IDS.writingGrid,
        }),
      ],
    });
    const production = snapshot({
      pages: [writingPage("published", { title: "Old title" })],
      sections: [writingGrid()],
      placements: [
        placement({
          id: IDS.writingGridPlace,
          pageId: IDS.writing,
          sectionId: IDS.writingGrid,
        }),
      ],
    });
    const plan = computePublishPlan(staging, production);
    expect(planHasChanges(plan)).toBe(false);
    expect(plan.refusals).toEqual([]);
  });

  it("creates a published page, its placements, and Publish-owned sections", () => {
    const staging = snapshot({
      pages: [writingPage(), articlePage()],
      sections: [writingGrid(), articleSection()],
      placements: [
        placement({
          id: IDS.writingGridPlace,
          pageId: IDS.writing,
          sectionId: IDS.writingGrid,
        }),
        placement({
          id: IDS.articlePlace,
          pageId: IDS.article,
          sectionId: IDS.articleSection,
        }),
      ],
    });
    const production = snapshot();
    const plan = computePublishPlan(staging, production);
    expect(plan.pageCreates.map((item) => item.page.slug)).toEqual([
      "writing",
      "ai-that-doesnt-write",
    ]);
    expect(plan.sectionCreates.map((item) => item.section.slug)).toEqual([
      "article-ai-that-doesnt-write",
      "writing-grid",
    ]);
    expect(plan.placementAdds).toHaveLength(2);
    expect(plan.placementAdds.map((item) => item.placement.id).sort()).toEqual(
      [IDS.articlePlace, IDS.writingGridPlace].sort(),
    );
    expect(plan.refusals).toEqual([]);
  });

  it("updates a published page when a compared column differs", () => {
    const staging = snapshot({
      pages: [homePage("published", { title: "New home" })],
    });
    const production = snapshot({
      pages: [homePage("published", { title: "Home" })],
    });
    const plan = computePublishPlan(staging, production);
    expect(plan.pageUpdates).toHaveLength(1);
    expect(plan.pageUpdates[0]?.changedColumns).toEqual(["title"]);
    expect(plan.pageUpdates[0]?.page.title).toBe("New home");
  });

  it("ignores created_at and updated_at when deciding page updates", () => {
    const staging = snapshot({
      pages: [homePage("published", { updatedAt: "2026-06-01T00:00:00.000Z" })],
    });
    const production = snapshot({ pages: [homePage()] });
    const plan = computePublishPlan(staging, production);
    expect(plan.pageUpdates).toEqual([]);
  });

  it("adds, updates, and removes placements on a published page", () => {
    const staging = snapshot({
      pages: [homePage()],
      sections: [homeHero(), cta()],
      placements: [
        placement({
          id: IDS.homeHeroPlace,
          pageId: IDS.home,
          sectionId: IDS.heroHome,
          sortOrder: 1,
          displayHint: "wide",
        }),
        placement({
          id: IDS.homeCtaPlace,
          pageId: IDS.home,
          sectionId: IDS.cta,
          sortOrder: 2,
        }),
      ],
    });
    const production = snapshot({
      pages: [homePage()],
      sections: [homeHero(), cta(), writingGrid()],
      placements: [
        placement({
          id: IDS.homeHeroPlace,
          pageId: IDS.home,
          sectionId: IDS.heroHome,
          sortOrder: 0,
        }),
        placement({
          id: IDS.writingGridPlace,
          pageId: IDS.home,
          sectionId: IDS.writingGrid,
        }),
      ],
    });
    const plan = computePublishPlan(staging, production);
    expect(plan.placementAdds.map((item) => item.sectionSlug)).toEqual([
      "cta-default",
    ]);
    expect(plan.placementUpdates[0]?.changedColumns).toEqual([
      "sortOrder",
      "displayHint",
    ]);
    expect(plan.placementRemovals.map((item) => item.sectionSlug)).toEqual([
      "writing-grid",
    ]);
  });

  it("does not treat a differing placement id as an update", () => {
    const staging = snapshot({
      pages: [homePage()],
      sections: [homeHero()],
      placements: [
        placement({
          id: IDS.homeHeroPlace,
          pageId: IDS.home,
          sectionId: IDS.heroHome,
          sortOrder: 0,
        }),
      ],
    });
    const production = snapshot({
      pages: [homePage()],
      sections: [homeHero()],
      placements: [
        placement({
          id: "00000000-0000-4000-8000-000000000299",
          pageId: IDS.home,
          sectionId: IDS.heroHome,
          sortOrder: 0,
        }),
      ],
    });
    const plan = computePublishPlan(staging, production);
    expect(plan.placementUpdates).toEqual([]);
    expect(planHasChanges(plan)).toBe(false);
  });

  it("deletes an archived page and keeps a section still placed by a published page", () => {
    const staging = snapshot({
      pages: [homePage(), writingPage("archived"), articlePage("archived")],
      sections: [cta(), writingGrid(), articleSection()],
      placements: [
        placement({
          id: IDS.homeCtaPlace,
          pageId: IDS.home,
          sectionId: IDS.cta,
        }),
      ],
    });
    const production = snapshot({
      pages: [homePage(), writingPage(), articlePage()],
      sections: [cta(), writingGrid(), articleSection()],
      placements: [
        placement({
          id: IDS.homeCtaPlace,
          pageId: IDS.home,
          sectionId: IDS.cta,
        }),
        placement({
          id: IDS.writingGridPlace,
          pageId: IDS.writing,
          sectionId: IDS.writingGrid,
        }),
        placement({
          id: IDS.articlePlace,
          pageId: IDS.article,
          sectionId: IDS.articleSection,
        }),
        placement({
          id: IDS.homeHeroPlace,
          pageId: IDS.writing,
          sectionId: IDS.cta,
        }),
      ],
    });
    const plan = computePublishPlan(staging, production);
    expect(plan.pageDeletes.map((item) => item.page.slug)).toEqual([
      "ai-that-doesnt-write",
      "writing",
    ]);
    expect(plan.sectionDeletes.map((item) => item.section.slug)).toEqual([
      "article-ai-that-doesnt-write",
      "writing-grid",
    ]);
    expect(plan.sectionDeletes.map((item) => item.section.slug)).not.toContain(
      "cta-default",
    );
  });

  it("does not create, update, or delete out-of-scope pages and notes differences", () => {
    const staging = snapshot({
      pages: [
        homePage(),
        galleryPage(),
        page({
          id: IDS.galleryChild,
          slug: "fast-dog",
          parentSlug: "gallery",
          title: "New exhibit title",
        }),
      ],
    });
    const production = snapshot({
      pages: [
        homePage(),
        galleryPage(),
        page({
          id: IDS.galleryChild,
          slug: "fast-dog",
          parentSlug: "gallery",
          title: "Old exhibit title",
        }),
      ],
    });
    const plan = computePublishPlan(staging, production);
    expect(planHasChanges(plan)).toBe(false);
    expect(plan.notes.map((item) => item.message)).toContain(
      "out-of-scope page fast-dog differs",
    );
  });

  it("never writes resume-sync sections and still plans their placements", () => {
    const staging = snapshot({
      pages: [homePage()],
      sections: [testimonial()],
      placements: [
        placement({
          id: IDS.homeQuotePlace,
          pageId: IDS.home,
          sectionId: IDS.testimonial,
        }),
      ],
    });
    const production = snapshot({
      pages: [homePage()],
      sections: [
        section({
          id: IDS.testimonial,
          slug: "testimonial-andrew",
          type: "testimonial",
          data: { quote: "Older" },
        }),
      ],
    });
    const plan = computePublishPlan(staging, production);
    expect(plan.sectionCreates).toEqual([]);
    expect(plan.sectionUpdates).toEqual([]);
    expect(plan.placementAdds).toHaveLength(1);
    expect(plan.refusals).toEqual([]);
  });

  it("refuses when a resume-sync section placed in scope is missing from Production", () => {
    const staging = snapshot({
      pages: [homePage()],
      sections: [testimonial()],
      placements: [
        placement({
          id: IDS.homeQuotePlace,
          pageId: IDS.home,
          sectionId: IDS.testimonial,
        }),
      ],
    });
    const production = snapshot({ pages: [homePage()] });
    const plan = computePublishPlan(staging, production);
    expect(plan.refusals[0]?.code).toBe("resume_section_missing");
  });

  it("refuses a page slug that exists in Production with a different id", () => {
    const staging = snapshot({
      pages: [homePage()],
    });
    const production = snapshot({
      pages: [
        page({
          id: "00000000-0000-4000-8000-000000000099",
          slug: "home",
        }),
      ],
    });
    const plan = computePublishPlan(staging, production);
    expect(plan.refusals[0]?.message).toContain(IDS.home);
    expect(plan.refusals[0]?.message).toContain(
      "00000000-0000-4000-8000-000000000099",
    );
  });

  it("notes an out-of-scope exhibit slug conflict instead of refusing", () => {
    const galleryChild = page({
      id: IDS.galleryChild,
      slug: "fast-dog",
      parentSlug: "gallery",
    });
    const staging = snapshot({
      pages: [homePage(), galleryPage(), galleryChild],
      sections: [
        section({
          id: IDS.exhibit,
          slug: "exhibit-fast-dog",
          type: "exhibit",
        }),
      ],
      placements: [
        placement({
          id: IDS.exhibitPlace,
          pageId: IDS.galleryChild,
          sectionId: IDS.exhibit,
        }),
      ],
    });
    const production = snapshot({
      pages: [homePage(), galleryPage(), galleryChild],
      sections: [
        section({
          id: "00000000-0000-4000-8000-000000000198",
          slug: "exhibit-fast-dog",
          type: "exhibit",
        }),
      ],
      placements: [
        placement({
          id: IDS.exhibitPlace,
          pageId: IDS.galleryChild,
          sectionId: "00000000-0000-4000-8000-000000000198",
        }),
      ],
    });
    const plan = computePublishPlan(staging, production);
    expect(plan.refusals).toEqual([]);
    expect(plan.notes.map((item) => item.message).join("\n")).toContain(
      "exhibit-fast-dog",
    );
    expect(planHasChanges(plan)).toBe(false);
  });

  it("refuses an in-scope article section slug that exists in Production with a different id", () => {
    const staging = snapshot({
      pages: [writingPage(), articlePage()],
      sections: [articleSection()],
      placements: [
        placement({
          id: IDS.articlePlace,
          pageId: IDS.article,
          sectionId: IDS.articleSection,
        }),
      ],
    });
    const production = snapshot({
      pages: [writingPage(), articlePage()],
      sections: [
        section({
          id: "00000000-0000-4000-8000-000000000197",
          slug: "article-ai-that-doesnt-write",
          type: "article",
        }),
      ],
      placements: [
        placement({
          id: IDS.articlePlace,
          pageId: IDS.article,
          sectionId: "00000000-0000-4000-8000-000000000197",
        }),
      ],
    });
    const plan = computePublishPlan(staging, production);
    expect(
      plan.refusals.some((item) => item.code === "section_slug_id_conflict"),
    ).toBe(true);
  });

  it("refuses a section slug that exists in Production with a different id", () => {
    const staging = snapshot({
      pages: [homePage()],
      sections: [cta()],
      placements: [
        placement({
          id: IDS.homeCtaPlace,
          pageId: IDS.home,
          sectionId: IDS.cta,
        }),
      ],
    });
    const production = snapshot({
      pages: [homePage()],
      sections: [
        section({
          id: "00000000-0000-4000-8000-000000000199",
          slug: "cta-default",
          type: "cta",
        }),
      ],
    });
    const plan = computePublishPlan(staging, production);
    expect(
      plan.refusals.some((item) => item.code === "section_slug_id_conflict"),
    ).toBe(true);
  });

  it("refuses a page slug change for an id that already exists in Production", () => {
    const staging = snapshot({
      pages: [homePage("published", { slug: "start" })],
    });
    const production = snapshot({
      pages: [homePage()],
    });
    const plan = computePublishPlan(staging, production);
    expect(plan.refusals[0]?.code).toBe("page_slug_change");
  });

  it("orders page creates parents first", () => {
    const staging = snapshot({
      pages: [articlePage(), writingPage()],
    });
    const plan = computePublishPlan(staging, snapshot());
    expect(plan.pageCreates.map((item) => item.page.slug)).toEqual([
      "writing",
      "ai-that-doesnt-write",
    ]);
  });

  it("refuses a published writing child whose parent is not published", () => {
    const staging = snapshot({
      pages: [writingPage("draft"), articlePage("published")],
    });
    const production = snapshot({
      pages: [writingPage("draft")],
    });
    const plan = computePublishPlan(staging, production);
    expect(plan.refusals[0]?.code).toBe("unpublished_parent");
  });

  it("refuses a fingerprint mismatch and lists the differing columns", () => {
    const staging = snapshot();
    const production = snapshot({
      fingerprint: [
        {
          table: "pages",
          column: "id",
          dataType: "uuid",
          nullable: false,
          default: "gen_random_uuid()",
        },
        {
          table: "pages",
          column: "slug",
          dataType: "text",
          nullable: false,
          default: null,
        },
      ],
    });
    const plan = computePublishPlan(staging, production);
    expect(plan.refusals[0]?.code).toBe("fingerprint_mismatch");
    expect(plan.refusals[0]?.message).toContain("pages.slug");
    expect(planHasChanges(plan)).toBe(false);
  });
});
