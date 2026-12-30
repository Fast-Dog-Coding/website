/**
 * Build an article import plan from the current rows and a parsed file.
 *
 * The builder never writes. It fails when a database rule is broken and
 * otherwise returns create / update / unchanged / left-in-place actions.
 */

import { isDeepStrictEqual } from "node:util";
import {
  articlePageFields,
  articleSectionSlug,
  CTA_SLUG,
  HERO_WRITING_DATA,
  HERO_WRITING_SLUG,
  proseSectionSlug,
  WRITING_GRID_DATA,
  WRITING_GRID_SLUG,
  WRITING_PAGE,
  WRITING_SLUG,
  type FieldChange,
  type ImportPage,
  type ImportPlacement,
  type ImportPlan,
  type ImportSection,
  type ImportSnapshot,
  type ParsedArticle,
  type PlanItem,
} from "./types";

export class ArticlePlanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ArticlePlanError";
  }
}

function fail(message: string): never {
  throw new ArticlePlanError(message);
}

function sectionBySlug(
  snapshot: ImportSnapshot,
  slug: string,
): ImportSection | undefined {
  return snapshot.sections.find((section) => section.slug === slug);
}

function placementsForSection(
  snapshot: ImportSnapshot,
  slug: string,
): ImportPlacement[] {
  return snapshot.placements.filter(
    (placement) => placement.sectionSlug === slug,
  );
}

function firstDifferingLine(before: string, after: string): number {
  const left = before.split("\n");
  const right = after.split("\n");
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    if (left[index] !== right[index]) return index + 1;
  }
  return length;
}

function markdownValue(data: unknown): string {
  if (
    typeof data === "object" &&
    data !== null &&
    "markdown" in data &&
    typeof data.markdown === "string"
  ) {
    return data.markdown;
  }
  return "";
}

function pageChanges(current: ImportPage, desired: ImportPage): FieldChange[] {
  const fields: Array<keyof ImportPage> = [
    "parentSlug",
    "title",
    "metaDesc",
    "status",
    "isNav",
    "navLabel",
    "sortOrder",
  ];
  const changes: FieldChange[] = [];
  for (const field of fields) {
    if (!isDeepStrictEqual(current[field], desired[field])) {
      changes.push({
        field,
        oldValue: current[field],
        newValue: desired[field],
      });
    }
  }
  return changes;
}

function dataChanges(current: unknown, desired: unknown): FieldChange[] {
  if (isDeepStrictEqual(current, desired)) return [];

  const currentRecord =
    typeof current === "object" && current !== null
      ? (current as Record<string, unknown>)
      : {};
  const desiredRecord =
    typeof desired === "object" && desired !== null
      ? (desired as Record<string, unknown>)
      : {};
  const keys = new Set([
    ...Object.keys(currentRecord),
    ...Object.keys(desiredRecord),
  ]);
  const changes: FieldChange[] = [];

  for (const field of [...keys].sort()) {
    if (isDeepStrictEqual(currentRecord[field], desiredRecord[field])) continue;
    if (field === "markdown") {
      const oldMarkdown =
        typeof currentRecord.markdown === "string"
          ? currentRecord.markdown
          : markdownValue(current);
      const newMarkdown =
        typeof desiredRecord.markdown === "string"
          ? desiredRecord.markdown
          : "";
      changes.push({
        field,
        oldValue: oldMarkdown.length,
        newValue: newMarkdown.length,
        markdown: {
          oldLength: oldMarkdown.length,
          newLength: newMarkdown.length,
          firstDifferingLine: firstDifferingLine(oldMarkdown, newMarkdown),
        },
      });
      continue;
    }
    changes.push({
      field,
      oldValue: currentRecord[field],
      newValue: desiredRecord[field],
    });
  }

  if (changes.length === 0) {
    changes.push({ field: "data", oldValue: current, newValue: desired });
  }
  return changes;
}

function assertSectionReusable(
  snapshot: ImportSnapshot,
  slug: string,
  type: string,
  articleSlug: string,
): ImportSection | undefined {
  const existing = sectionBySlug(snapshot, slug);
  if (!existing) return undefined;
  if (existing.type !== type) {
    fail(`section ${slug} exists with type ${existing.type}, expected ${type}`);
  }
  const foreign = placementsForSection(snapshot, slug).filter(
    (placement) => placement.pageSlug !== articleSlug,
  );
  if (foreign.length > 0) {
    fail(`section ${slug} is placed on ${foreign[0]?.pageSlug}`);
  }
  return existing;
}

function planParent(snapshot: ImportSnapshot, items: PlanItem[]): void {
  if (snapshot.writingPage) {
    items.push({
      action: "unchanged",
      entity: "page",
      slug: WRITING_SLUG,
    });
    return;
  }

  items.push({
    action: "create",
    entity: "page",
    slug: WRITING_SLUG,
    page: WRITING_PAGE,
  });

  const parentSections: Array<{
    slug: string;
    type: string;
    data: unknown;
  }> = [
    { slug: HERO_WRITING_SLUG, type: "hero", data: HERO_WRITING_DATA },
    { slug: WRITING_GRID_SLUG, type: "writing_grid", data: WRITING_GRID_DATA },
  ];

  for (const desired of parentSections) {
    const existing = sectionBySlug(snapshot, desired.slug);
    if (!existing) {
      items.push({
        action: "create",
        entity: "section",
        slug: desired.slug,
        section: desired,
      });
    } else if (existing.type !== desired.type) {
      fail(
        `section ${desired.slug} exists with type ${existing.type}, expected ${desired.type}`,
      );
    } else {
      items.push({
        action: "unchanged",
        entity: "section",
        slug: desired.slug,
      });
    }
  }

  const parentPlacements: ImportPlacement[] = [
    { pageSlug: WRITING_SLUG, sectionSlug: HERO_WRITING_SLUG, sortOrder: 0 },
    { pageSlug: WRITING_SLUG, sectionSlug: WRITING_GRID_SLUG, sortOrder: 1 },
    { pageSlug: WRITING_SLUG, sectionSlug: CTA_SLUG, sortOrder: 2 },
  ];
  for (const placement of parentPlacements) {
    items.push({
      action: "create",
      entity: "placement",
      slug: placement.sectionSlug ?? "",
      pageSlug: WRITING_SLUG,
      placement,
    });
  }
}

function planArticlePage(
  snapshot: ImportSnapshot,
  article: ParsedArticle,
  items: PlanItem[],
): void {
  const desired: ImportPage = {
    slug: article.slug,
    ...articlePageFields(article),
  };

  if (!snapshot.articlePage) {
    items.push({
      action: "create",
      entity: "page",
      slug: article.slug,
      page: desired,
    });
    return;
  }

  if (snapshot.articlePage.parentSlug !== WRITING_SLUG) {
    fail(
      `page ${article.slug} exists with parent ${snapshot.articlePage.parentSlug ?? "null"}`,
    );
  }

  const changes = pageChanges(snapshot.articlePage, desired);
  items.push({
    action: changes.length === 0 ? "unchanged" : "update",
    entity: "page",
    slug: article.slug,
    page: desired,
    changes: changes.length === 0 ? undefined : changes,
  });
}

function planArticleSection(
  snapshot: ImportSnapshot,
  slug: string,
  type: string,
  data: unknown,
  articleSlug: string,
  items: PlanItem[],
): void {
  const existing = assertSectionReusable(snapshot, slug, type, articleSlug);
  if (!existing) {
    items.push({
      action: "create",
      entity: "section",
      slug,
      section: { slug, type, data },
    });
    return;
  }

  const changes = dataChanges(existing.data, data);
  items.push({
    action: changes.length === 0 ? "unchanged" : "update",
    entity: "section",
    slug,
    section: { slug, type, data },
    changes: changes.length === 0 ? undefined : changes,
  });
}

function planArticlePlacements(
  snapshot: ImportSnapshot,
  articleSlug: string,
  items: PlanItem[],
): void {
  const desired: ImportPlacement[] = [
    {
      pageSlug: articleSlug,
      sectionSlug: articleSectionSlug(articleSlug),
      sortOrder: 0,
    },
    {
      pageSlug: articleSlug,
      sectionSlug: proseSectionSlug(articleSlug),
      sortOrder: 1,
    },
    { pageSlug: articleSlug, sectionSlug: CTA_SLUG, sortOrder: 2 },
  ];
  const desiredSlugs = new Set(
    desired.map((placement) => placement.sectionSlug),
  );
  const current = snapshot.placements.filter(
    (placement) => placement.pageSlug === articleSlug,
  );

  for (const placement of desired) {
    const existing = current.find(
      (row) => row.sectionSlug === placement.sectionSlug,
    );
    if (!existing) {
      items.push({
        action: "create",
        entity: "placement",
        slug: placement.sectionSlug ?? "",
        pageSlug: articleSlug,
        placement,
      });
      continue;
    }
    if (existing.sortOrder !== placement.sortOrder) {
      items.push({
        action: "update",
        entity: "placement",
        slug: placement.sectionSlug ?? "",
        pageSlug: articleSlug,
        placement,
        changes: [
          {
            field: "sortOrder",
            oldValue: existing.sortOrder,
            newValue: placement.sortOrder,
          },
        ],
      });
      continue;
    }
    items.push({
      action: "unchanged",
      entity: "placement",
      slug: placement.sectionSlug ?? "",
      pageSlug: articleSlug,
      placement,
    });
  }

  for (const extra of current) {
    if (desiredSlugs.has(extra.sectionSlug)) continue;
    items.push({
      action: "left_in_place",
      entity: "placement",
      slug: extra.sectionSlug ?? "(no slug)",
      pageSlug: articleSlug,
      placement: extra,
      detail: "left in place",
    });
  }
}

function seriesWarnings(
  snapshot: ImportSnapshot,
  article: ParsedArticle,
): string[] {
  const series = article.article.series;
  if (!series) return [];

  const warnings: string[] = [];
  for (const sibling of snapshot.siblingArticles) {
    if (sibling.pageSlug === article.slug) continue;
    if (!sibling.series || sibling.series.slug !== series.slug) continue;
    if (sibling.series.part === series.part) {
      fail(
        `series ${series.slug} part ${series.part} is already used by ${sibling.pageSlug}`,
      );
    }
    if (sibling.series.name !== series.name) {
      warnings.push(
        `series ${series.slug} name differs from ${sibling.pageSlug}`,
      );
    }
    if (sibling.series.total !== series.total) {
      warnings.push(
        `series ${series.slug} total differs from ${sibling.pageSlug}`,
      );
    }
  }
  return warnings;
}

/**
 * Build the import plan. Throws {@link ArticlePlanError} when a rule fails.
 */
export function buildImportPlan(
  snapshot: ImportSnapshot,
  article: ParsedArticle,
): ImportPlan {
  if (!snapshot.ctaDefault) {
    fail(`section ${CTA_SLUG} must already exist`);
  }

  const items: PlanItem[] = [];
  planParent(snapshot, items);
  planArticlePage(snapshot, article, items);
  planArticleSection(
    snapshot,
    articleSectionSlug(article.slug),
    "article",
    article.article,
    article.slug,
    items,
  );
  planArticleSection(
    snapshot,
    proseSectionSlug(article.slug),
    "prose",
    { markdown: article.body },
    article.slug,
    items,
  );
  planArticlePlacements(snapshot, article.slug, items);

  const warnings = seriesWarnings(snapshot, article);
  const parentStatus = snapshot.writingPage?.status ?? WRITING_PAGE.status;
  if (article.status === "published" && parentStatus !== "published") {
    warnings.push(
      `article ${article.slug} is published but parent ${WRITING_SLUG} is ${parentStatus}; it stays hidden until the parent is published`,
    );
  }

  return { article, items, warnings };
}

/** Whether the plan would create or update any row. */
export function planHasWrites(plan: ImportPlan): boolean {
  return plan.items.some(
    (item) => item.action === "create" || item.action === "update",
  );
}
