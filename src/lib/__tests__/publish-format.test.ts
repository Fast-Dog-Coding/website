import { describe, expect, it } from "vitest";
import { computePublishPlan } from "@/lib/publish/diff";
import { formatPublishPlan, formatPublishPlanJson } from "@/lib/publish/format";
import {
  articlePage,
  IDS,
  placement,
  section,
  snapshot,
  writingPage,
} from "@/lib/publish/fixtures";

describe("formatPublishPlan", () => {
  it("groups creates and names differing columns without printing bodies", () => {
    const staging = snapshot({
      pages: [writingPage(), articlePage()],
      sections: [
        section({
          id: IDS.articleSection,
          slug: "article-ai-that-doesnt-write",
          type: "article",
          data: { markdown: "SECRET ARTICLE BODY" },
        }),
      ],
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
          id: IDS.articleSection,
          slug: "article-ai-that-doesnt-write",
          type: "article",
          data: { markdown: "old body" },
        }),
      ],
      placements: [
        placement({
          id: IDS.articlePlace,
          pageId: IDS.article,
          sectionId: IDS.articleSection,
        }),
      ],
    });
    const plan = computePublishPlan(staging, production);
    const text = formatPublishPlan(plan);
    expect(text).toContain("update section article-ai-that-doesnt-write: data");
    expect(text).not.toContain("SECRET ARTICLE BODY");
    expect(text).not.toContain("old body");

    const json = formatPublishPlanJson(plan);
    expect(json).toContain("SECRET ARTICLE BODY");
    expect(JSON.parse(json).sectionUpdates).toHaveLength(1);
  });

  it("prints No changes for an empty plan", () => {
    const world = snapshot({ pages: [writingPage()] });
    expect(formatPublishPlan(computePublishPlan(world, world))).toBe(
      "No changes.",
    );
  });

  it("labels a created article page with its parent slug", () => {
    const staging = snapshot({
      pages: [writingPage(), articlePage()],
    });
    const text = formatPublishPlan(computePublishPlan(staging, snapshot()));
    expect(text).toContain("create page writing");
    expect(text).toContain("create page writing/ai-that-doesnt-write");
  });
});
