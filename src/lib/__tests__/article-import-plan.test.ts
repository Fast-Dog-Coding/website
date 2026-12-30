import { describe, expect, it } from "vitest";
import { parseArticleFile } from "@/lib/article-import/parse";
import {
  ArticlePlanError,
  buildImportPlan,
  planHasWrites,
} from "@/lib/article-import/plan";
import type {
  ImportPage,
  ImportPlacement,
  ImportSection,
  ImportSnapshot,
} from "@/lib/article-import/types";

const FILE = `---
slug: shipping-sdui
title: Shipping SDUI
summary: How the site renders from the database.
published_at: 2026-12-16
status: draft
---

Body copy for the article.
`;

const SERIES_FILE = `---
slug: shipping-sdui
title: Shipping SDUI
summary: How the site renders from the database.
published_at: 2026-12-16
series:
  slug: sdui
  name: Server-driven UI
  part: 2
  total: 4
---

Body copy for the article.
`;

function parsed(source = FILE) {
  return parseArticleFile(source);
}

function writingPage(status: ImportPage["status"] = "draft"): ImportPage {
  return {
    slug: "writing",
    parentSlug: null,
    title: "Field Notes",
    metaDesc: null,
    status,
    isNav: false,
    navLabel: "Field Notes",
    sortOrder: 0,
  };
}

function articlePage(overrides: Partial<ImportPage> = {}): ImportPage {
  return {
    slug: "shipping-sdui",
    parentSlug: "writing",
    title: "Shipping SDUI",
    metaDesc: "How the site renders from the database.",
    status: "draft",
    isNav: false,
    navLabel: null,
    sortOrder: 0,
    ...overrides,
  };
}

function cta(): ImportSection {
  return {
    slug: "cta-default",
    type: "cta",
    data: { heading: "Let's Connect" },
  };
}

function emptySnapshot(
  overrides: Partial<ImportSnapshot> = {},
): ImportSnapshot {
  return {
    writingPage: null,
    articlePage: null,
    ctaDefault: cta(),
    sections: [cta()],
    placements: [],
    siblingArticles: [],
    ...overrides,
  };
}

function importedSnapshot(): ImportSnapshot {
  const article = parsed();
  return {
    writingPage: writingPage("published"),
    articlePage: articlePage(),
    ctaDefault: cta(),
    sections: [
      cta(),
      {
        slug: "article-shipping-sdui",
        type: "article",
        data: article.article,
      },
      {
        slug: "prose-shipping-sdui",
        type: "prose",
        data: { markdown: article.body },
      },
    ],
    placements: [
      {
        pageSlug: "shipping-sdui",
        sectionSlug: "article-shipping-sdui",
        sortOrder: 0,
      },
      {
        pageSlug: "shipping-sdui",
        sectionSlug: "prose-shipping-sdui",
        sortOrder: 1,
      },
      { pageSlug: "shipping-sdui", sectionSlug: "cta-default", sortOrder: 2 },
    ],
    siblingArticles: [{ pageSlug: "shipping-sdui" }],
  };
}

describe("buildImportPlan", () => {
  it("creates the writing parent and its placements before the article", () => {
    const plan = buildImportPlan(emptySnapshot(), parsed());
    const labels = plan.items.map(
      (item) => `${item.action} ${item.entity} ${item.slug}`,
    );
    expect(labels.indexOf("create page writing")).toBeLessThan(
      labels.indexOf("create page shipping-sdui"),
    );
    expect(labels).toEqual(
      expect.arrayContaining([
        "create page writing",
        "create section hero-writing",
        "create section writing-grid",
        "create placement hero-writing",
        "create placement writing-grid",
        "create placement cta-default",
        "create page shipping-sdui",
      ]),
    );
    const parentPlacements = plan.items.filter(
      (item) => item.entity === "placement" && item.pageSlug === "writing",
    );
    expect(parentPlacements).toHaveLength(3);
  });

  it("leaves an existing writing parent untouched", () => {
    const snapshot = emptySnapshot({
      writingPage: writingPage("published"),
      sections: [
        cta(),
        { slug: "hero-writing", type: "hero", data: { heading: "Keep me" } },
      ],
    });
    const plan = buildImportPlan(snapshot, parsed());
    expect(plan.items).toContainEqual(
      expect.objectContaining({
        action: "unchanged",
        entity: "page",
        slug: "writing",
      }),
    );
    expect(
      plan.items.some(
        (item) =>
          item.slug === "hero-writing" &&
          (item.action === "create" || item.action === "update"),
      ),
    ).toBe(false);
    expect(
      plan.items.some(
        (item) => item.entity === "placement" && item.pageSlug === "writing",
      ),
    ).toBe(false);
  });

  it("updates an existing article and reports field diffs", () => {
    const snapshot = importedSnapshot();
    snapshot.articlePage = articlePage({ title: "Old Title" });
    const plan = buildImportPlan(snapshot, parsed());
    const pageUpdate = plan.items.find(
      (item) => item.entity === "page" && item.slug === "shipping-sdui",
    );
    expect(pageUpdate?.action).toBe("update");
    expect(pageUpdate?.changes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: "title",
          oldValue: "Old Title",
          newValue: "Shipping SDUI",
        }),
      ]),
    );
  });

  it("reports an unchanged re-run with no writes", () => {
    const plan = buildImportPlan(importedSnapshot(), parsed());
    expect(plan.items.every((item) => item.action === "unchanged")).toBe(true);
    expect(planHasWrites(plan)).toBe(false);
  });

  it("fails when the article page has a different parent", () => {
    const snapshot = importedSnapshot();
    snapshot.articlePage = articlePage({ parentSlug: "gallery" });
    expect(() => buildImportPlan(snapshot, parsed())).toThrow(ArticlePlanError);
    expect(() => buildImportPlan(snapshot, parsed())).toThrow(
      "page shipping-sdui exists with parent gallery",
    );
  });

  it("fails when an article section is placed on another page", () => {
    const snapshot = importedSnapshot();
    snapshot.placements.push({
      pageSlug: "home",
      sectionSlug: "article-shipping-sdui",
      sortOrder: 0,
    });
    expect(() => buildImportPlan(snapshot, parsed())).toThrow(
      "section article-shipping-sdui is placed on home",
    );
  });

  it("fails when a section slug exists with a different type", () => {
    const snapshot = importedSnapshot();
    snapshot.sections = snapshot.sections.map((section) =>
      section.slug === "article-shipping-sdui"
        ? { ...section, type: "prose" }
        : section,
    );
    expect(() => buildImportPlan(snapshot, parsed())).toThrow(
      "section article-shipping-sdui exists with type prose, expected article",
    );
  });

  it("fails when cta-default is missing", () => {
    expect(() =>
      buildImportPlan(
        emptySnapshot({ ctaDefault: null, sections: [] }),
        parsed(),
      ),
    ).toThrow("section cta-default must already exist");
  });

  it("fails on a duplicate series part", () => {
    const snapshot = emptySnapshot({
      writingPage: writingPage("published"),
      siblingArticles: [
        {
          pageSlug: "other-note",
          series: {
            slug: "sdui",
            name: "Server-driven UI",
            part: 2,
            total: 4,
          },
        },
      ],
    });
    expect(() => buildImportPlan(snapshot, parsed(SERIES_FILE))).toThrow(
      "series sdui part 2 is already used by other-note",
    );
  });

  it("warns when a sibling series name differs", () => {
    const snapshot = emptySnapshot({
      writingPage: writingPage("published"),
      siblingArticles: [
        {
          pageSlug: "other-note",
          series: {
            slug: "sdui",
            name: "Different name",
            part: 1,
            total: 4,
          },
        },
      ],
    });
    const plan = buildImportPlan(snapshot, parsed(SERIES_FILE));
    expect(plan.warnings).toContain("series sdui name differs from other-note");
  });

  it("warns when a published article sits under a draft parent", () => {
    const published = FILE.replace("status: draft", "status: published");
    const plan = buildImportPlan(
      emptySnapshot({ writingPage: writingPage("draft") }),
      parsed(published),
    );
    expect(
      plan.warnings.some((warning) => warning.includes("stays hidden")),
    ).toBe(true);
  });

  it("leaves extra placements in place and never deletes", () => {
    const snapshot = importedSnapshot();
    const extra: ImportPlacement = {
      pageSlug: "shipping-sdui",
      sectionSlug: "extra-note",
      sortOrder: 9,
    };
    snapshot.placements.push(extra);
    const plan = buildImportPlan(snapshot, parsed());
    expect(plan.items).toContainEqual(
      expect.objectContaining({
        action: "left_in_place",
        entity: "placement",
        slug: "extra-note",
      }),
    );
    expect(plan.items.some((item) => item.action === ("delete" as never))).toBe(
      false,
    );
  });
});
