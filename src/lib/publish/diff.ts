/**
 * Pure Publish planner. Compares two snapshots and returns the ordered
 * plan T3.2 will execute. No I/O.
 */

import { isDeepStrictEqual } from "node:util";
import { compareFingerprints, formatFingerprintDiffs } from "./fingerprint";
import { isPublishOwnedPage, isResumeOwnedSection } from "./scope";
import {
  emptyPublishPlan,
  type PagePlanItem,
  type PlacementPlanItem,
  type PublishPage,
  type PublishPlacement,
  type PublishPlan,
  type PublishSection,
  type PublishSnapshot,
  type SectionPlanItem,
} from "./types";

const PAGE_COMPARE_FIELDS = [
  "slug",
  "parentSlug",
  "title",
  "metaDesc",
  "status",
  "isNav",
  "navLabel",
  "sortOrder",
] as const;

const SECTION_COMPARE_FIELDS = ["slug", "type", "data"] as const;

const PLACEMENT_COMPARE_FIELDS = ["sortOrder", "displayHint"] as const;

function pageLabel(page: PublishPage): string {
  return page.parentSlug ? `${page.parentSlug}/${page.slug}` : page.slug;
}

function sectionLabel(section: PublishSection): string {
  return section.slug ?? section.id;
}

function pagesById(pages: readonly PublishPage[]): Map<string, PublishPage> {
  return new Map(pages.map((page) => [page.id, page]));
}

function pagesBySlug(pages: readonly PublishPage[]): Map<string, PublishPage> {
  return new Map(pages.map((page) => [page.slug, page]));
}

function sectionsById(
  sections: readonly PublishSection[],
): Map<string, PublishSection> {
  return new Map(sections.map((section) => [section.id, section]));
}

function sectionsBySlug(
  sections: readonly PublishSection[],
): Map<string, PublishSection> {
  const map = new Map<string, PublishSection>();
  for (const section of sections) {
    if (section.slug) map.set(section.slug, section);
  }
  return map;
}

function changedPageColumns(
  staging: PublishPage,
  production: PublishPage,
): string[] {
  const changed: string[] = [];
  for (const field of PAGE_COMPARE_FIELDS) {
    if (staging[field] !== production[field]) changed.push(field);
  }
  return changed;
}

function changedSectionColumns(
  staging: PublishSection,
  production: PublishSection,
): string[] {
  const changed: string[] = [];
  for (const field of SECTION_COMPARE_FIELDS) {
    if (field === "data") {
      if (!isDeepStrictEqual(staging.data, production.data))
        changed.push(field);
      continue;
    }
    if (staging[field] !== production[field]) changed.push(field);
  }
  return changed;
}

function changedPlacementColumns(
  staging: PublishPlacement,
  production: PublishPlacement,
): string[] {
  const changed: string[] = [];
  for (const field of PLACEMENT_COMPARE_FIELDS) {
    if (staging[field] !== production[field]) changed.push(field);
  }
  return changed;
}

function pageContentDiffers(
  staging: PublishPage,
  production: PublishPage,
): boolean {
  return changedPageColumns(staging, production).length > 0;
}

function refuse(plan: PublishPlan, code: string, message: string): void {
  if (plan.refusals.some((item) => item.message === message)) return;
  plan.refusals.push({ code, message });
}

function note(plan: PublishPlan, message: string): void {
  if (plan.notes.some((item) => item.message === message)) return;
  plan.notes.push({ message });
}

function inScopeUnion(
  staging: PublishSnapshot,
  production: PublishSnapshot,
): { stagingIds: Set<string>; productionIds: Set<string>; ids: Set<string> } {
  const stagingIds = new Set(
    staging.pages
      .filter((page) => isPublishOwnedPage(page, staging.pages))
      .map((page) => page.id),
  );
  const productionIds = new Set(
    production.pages
      .filter((page) => isPublishOwnedPage(page, production.pages))
      .map((page) => page.id),
  );
  return {
    stagingIds,
    productionIds,
    ids: new Set([...stagingIds, ...productionIds]),
  };
}

function pageIdentityInScope(
  page: PublishPage | undefined,
  staging: PublishSnapshot,
  production: PublishSnapshot,
  scopeIds: Set<string>,
): boolean {
  if (!page) return false;
  if (scopeIds.has(page.id)) return true;
  return (
    isPublishOwnedPage(page, staging.pages) ||
    isPublishOwnedPage(page, production.pages)
  );
}

function sectionsPlacedOnInScopePages(
  staging: PublishSnapshot,
  production: PublishSnapshot,
  scope: { stagingIds: Set<string>; productionIds: Set<string> },
): Set<string> {
  const ids = new Set<string>();
  const stagingPages = pagesById(staging.pages);
  const productionPages = pagesById(production.pages);

  for (const placement of staging.placements) {
    const page = stagingPages.get(placement.pageId);
    if (
      page &&
      (scope.stagingIds.has(page.id) || isPublishOwnedPage(page, staging.pages))
    ) {
      ids.add(placement.sectionId);
    }
  }

  for (const placement of production.placements) {
    const page = productionPages.get(placement.pageId);
    if (
      page &&
      (scope.productionIds.has(page.id) ||
        isPublishOwnedPage(page, production.pages))
    ) {
      ids.add(placement.sectionId);
    }
  }

  return ids;
}

function reportIdentityIssue(
  plan: PublishPlan,
  inScope: boolean,
  code: string,
  message: string,
): void {
  if (inScope) {
    refuse(plan, code, message);
    return;
  }
  note(plan, `out-of-scope ${message}`);
}

function collectIdentityRefusals(
  plan: PublishPlan,
  staging: PublishSnapshot,
  production: PublishSnapshot,
  scope: {
    stagingIds: Set<string>;
    productionIds: Set<string>;
    ids: Set<string>;
  },
): void {
  const productionPagesBySlug = pagesBySlug(production.pages);
  const productionPagesById = pagesById(production.pages);
  const productionSectionsBySlug = sectionsBySlug(production.sections);
  const productionSectionsById = sectionsById(production.sections);
  const identitySectionIds = sectionsPlacedOnInScopePages(
    staging,
    production,
    scope,
  );

  for (const page of staging.pages) {
    const sameSlug = productionPagesBySlug.get(page.slug);
    if (sameSlug && sameSlug.id !== page.id) {
      const inScope =
        pageIdentityInScope(page, staging, production, scope.ids) ||
        pageIdentityInScope(sameSlug, staging, production, scope.ids);
      reportIdentityIssue(
        plan,
        inScope,
        "page_slug_id_conflict",
        `page slug ${page.slug} has Staging id ${page.id} and Production id ${sameSlug.id}`,
      );
    }
    const sameId = productionPagesById.get(page.id);
    if (sameId && sameId.slug !== page.slug) {
      const inScope =
        pageIdentityInScope(page, staging, production, scope.ids) ||
        pageIdentityInScope(sameId, staging, production, scope.ids);
      reportIdentityIssue(
        plan,
        inScope,
        "page_slug_change",
        `page id ${page.id} changed slug from ${sameId.slug} to ${page.slug}`,
      );
    }
  }

  for (const section of staging.sections) {
    if (!section.slug) continue;
    const sameSlug = productionSectionsBySlug.get(section.slug);
    const sameId = productionSectionsById.get(section.id);
    const inScope =
      identitySectionIds.has(section.id) ||
      (sameSlug !== undefined && identitySectionIds.has(sameSlug.id)) ||
      (sameId !== undefined && identitySectionIds.has(sameId.id));

    if (sameSlug && sameSlug.id !== section.id) {
      reportIdentityIssue(
        plan,
        inScope,
        "section_slug_id_conflict",
        `section slug ${section.slug} has Staging id ${section.id} and Production id ${sameSlug.id}`,
      );
    }
    if (sameId?.slug && sameId.slug !== section.slug) {
      const conflict = productionSectionsBySlug.get(section.slug);
      if (conflict && conflict.id !== section.id) {
        reportIdentityIssue(
          plan,
          inScope,
          "section_slug_id_conflict",
          `section slug ${section.slug} has Staging id ${section.id} and Production id ${conflict.id}`,
        );
      }
    }
  }
}

function noteOutOfScopePages(
  plan: PublishPlan,
  staging: PublishSnapshot,
  production: PublishSnapshot,
  inScopeIds: Set<string>,
): void {
  const productionById = pagesById(production.pages);
  const stagingById = pagesById(staging.pages);
  const noted = new Set<string>();

  for (const page of staging.pages) {
    if (inScopeIds.has(page.id) || isPublishOwnedPage(page, staging.pages)) {
      continue;
    }
    const other = productionById.get(page.id);
    if (!other || pageContentDiffers(page, other)) {
      noted.add(page.slug);
    }
  }

  for (const page of production.pages) {
    if (inScopeIds.has(page.id) || isPublishOwnedPage(page, production.pages)) {
      continue;
    }
    if (!stagingById.has(page.id)) {
      noted.add(page.slug);
    }
  }

  for (const slug of [...noted].sort()) {
    note(plan, `out-of-scope page ${slug} differs`);
  }
}

function writingDescendant(
  page: PublishPage,
  pages: readonly PublishPage[],
): boolean {
  if (page.slug === "writing") return false;
  return isPublishOwnedPage(page, pages) && page.slug !== "home";
}

function placementsForPage(
  placements: readonly PublishPlacement[],
  pageId: string,
): PublishPlacement[] {
  return placements.filter((placement) => placement.pageId === pageId);
}

function placementKey(placement: PublishPlacement): string {
  return `${placement.pageId}:${placement.sectionId}`;
}

function orderParentsFirst(pages: PublishPage[]): PublishPage[] {
  const bySlug = new Map(pages.map((page) => [page.slug, page]));
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const ordered: PublishPage[] = [];

  function visit(page: PublishPage): void {
    if (visited.has(page.id) || visiting.has(page.id)) return;
    visiting.add(page.id);
    if (page.parentSlug) {
      const parent = bySlug.get(page.parentSlug);
      if (parent) visit(parent);
    }
    visiting.delete(page.id);
    visited.add(page.id);
    ordered.push(page);
  }

  const sorted = [...pages].sort((left, right) =>
    left.slug.localeCompare(right.slug),
  );
  for (const page of sorted) visit(page);
  return ordered;
}

function orderChildrenFirst(pages: PublishPage[]): PublishPage[] {
  return orderParentsFirst(pages).reverse();
}

function sortBySectionLabel(items: SectionPlanItem[]): SectionPlanItem[] {
  return [...items].sort((left, right) =>
    sectionLabel(left.section).localeCompare(sectionLabel(right.section)),
  );
}

function sortPlacements(items: PlacementPlanItem[]): PlacementPlanItem[] {
  return [...items].sort((left, right) => {
    const page = left.pageSlug.localeCompare(right.pageSlug);
    if (page !== 0) return page;
    return (left.sectionSlug ?? left.placement.sectionId).localeCompare(
      right.sectionSlug ?? right.placement.sectionId,
    );
  });
}

function sectionForPlacement(
  snapshot: PublishSnapshot,
  sectionId: string,
): PublishSection | undefined {
  return snapshot.sections.find((section) => section.id === sectionId);
}

/**
 * Compute the Publish plan from two snapshots. Identical snapshots yield
 * an empty plan. Schema mismatches refuse before any content comparison.
 */
export function computePublishPlan(
  staging: PublishSnapshot,
  production: PublishSnapshot,
): PublishPlan {
  const plan = emptyPublishPlan();

  const fingerprintDiffs = compareFingerprints(
    staging.fingerprint,
    production.fingerprint,
  );
  if (fingerprintDiffs.length > 0) {
    refuse(
      plan,
      "fingerprint_mismatch",
      formatFingerprintDiffs(fingerprintDiffs),
    );
    return plan;
  }

  const scope = inScopeUnion(staging, production);
  collectIdentityRefusals(plan, staging, production, scope);
  noteOutOfScopePages(plan, staging, production, scope.ids);

  const stagingPagesById = pagesById(staging.pages);
  const productionPagesById = pagesById(production.pages);
  const stagingPagesBySlug = pagesBySlug(staging.pages);
  const productionSectionsById = sectionsById(production.sections);
  const stagingSectionsById = sectionsById(staging.sections);

  for (const productionPage of production.pages) {
    if (!scope.productionIds.has(productionPage.id)) continue;
    if (!stagingPagesById.has(productionPage.id)) {
      refuse(
        plan,
        "in_scope_missing_from_staging",
        `in-scope page ${pageLabel(productionPage)} exists in Production and is missing from Staging`,
      );
    }
  }

  const publishedStagingPages: PublishPage[] = [];
  const archivedStagingPages: PublishPage[] = [];

  for (const page of staging.pages) {
    if (!scope.stagingIds.has(page.id)) continue;
    if (page.status === "draft") continue;
    if (page.status === "archived") {
      archivedStagingPages.push(page);
      continue;
    }
    publishedStagingPages.push(page);

    if (writingDescendant(page, staging.pages) && page.parentSlug) {
      const parent = stagingPagesBySlug.get(page.parentSlug);
      if (!parent || parent.status !== "published") {
        refuse(
          plan,
          "unpublished_parent",
          `published page ${pageLabel(page)} has parent ${page.parentSlug} that is not published in Staging`,
        );
      }
    }
  }

  const pageCreates: PublishPage[] = [];
  const pageUpdates: PagePlanItem[] = [];
  const pageDeletes: PublishPage[] = [];

  for (const page of publishedStagingPages) {
    const existing = productionPagesById.get(page.id);
    if (!existing) {
      pageCreates.push(page);
      continue;
    }
    const changedColumns = changedPageColumns(page, existing);
    if (changedColumns.length > 0) {
      pageUpdates.push({ page, changedColumns });
    }
  }

  for (const page of archivedStagingPages) {
    const existing = productionPagesById.get(page.id);
    if (existing) pageDeletes.push(existing);
  }

  const pagesAfter = new Map(
    production.pages.map((page) => [page.slug, page] as const),
  );
  for (const page of pageDeletes) {
    pagesAfter.delete(page.slug);
  }
  for (const page of pageCreates) {
    pagesAfter.set(page.slug, page);
  }
  for (const item of pageUpdates) {
    pagesAfter.set(item.page.slug, item.page);
  }

  for (const page of publishedStagingPages) {
    if (!page.parentSlug) continue;
    if (!pagesAfter.has(page.parentSlug)) {
      refuse(
        plan,
        "missing_parent",
        `published page ${pageLabel(page)} needs parent ${page.parentSlug} in Production after the run`,
      );
    }
  }

  const deletedPageIds = new Set(pageDeletes.map((page) => page.id));
  for (const deleted of pageDeletes) {
    for (const productionPage of production.pages) {
      if (productionPage.parentSlug !== deleted.slug) continue;
      if (deletedPageIds.has(productionPage.id)) continue;
      refuse(
        plan,
        "delete_blocked_by_child",
        `cannot delete page ${deleted.slug} while Production still has child ${productionPage.slug}`,
      );
    }
  }

  const sectionCreates: SectionPlanItem[] = [];
  const sectionUpdates: SectionPlanItem[] = [];
  const seenSectionWrites = new Set<string>();
  const placementAdds: PlacementPlanItem[] = [];
  const placementUpdates: PlacementPlanItem[] = [];
  const placementRemovals: PlacementPlanItem[] = [];

  for (const page of publishedStagingPages) {
    const stagingPlacements = placementsForPage(staging.placements, page.id);
    const productionPlacements = placementsForPage(
      production.placements,
      page.id,
    );
    const productionByKey = new Map(
      productionPlacements.map((placement) => [
        placementKey(placement),
        placement,
      ]),
    );
    const stagingKeys = new Set(stagingPlacements.map(placementKey));

    for (const placement of stagingPlacements) {
      const stagingSection = sectionForPlacement(staging, placement.sectionId);
      if (!stagingSection) {
        refuse(
          plan,
          "missing_staging_section",
          `page ${pageLabel(page)} places missing Staging section ${placement.sectionId}`,
        );
        continue;
      }

      const resumeOwned = isResumeOwnedSection(
        stagingSection,
        staging,
        production,
      );
      const productionSection = productionSectionsById.get(stagingSection.id);

      if (resumeOwned) {
        if (!productionSection) {
          refuse(
            plan,
            "resume_section_missing",
            `resume-sync section ${sectionLabel(stagingSection)} is placed on ${pageLabel(page)} and is missing from Production`,
          );
        }
      } else if (!seenSectionWrites.has(stagingSection.id)) {
        seenSectionWrites.add(stagingSection.id);
        if (!productionSection) {
          sectionCreates.push({ section: stagingSection });
        } else {
          const changedColumns = changedSectionColumns(
            stagingSection,
            productionSection,
          );
          if (changedColumns.length > 0) {
            sectionUpdates.push({
              section: stagingSection,
              changedColumns,
            });
          }
        }
      }

      const existing = productionByKey.get(placementKey(placement));
      const item: PlacementPlanItem = {
        placement,
        pageSlug: page.slug,
        sectionSlug: stagingSection.slug,
      };
      if (!existing) {
        placementAdds.push(item);
      } else {
        const changedColumns = changedPlacementColumns(placement, existing);
        if (changedColumns.length > 0) {
          placementUpdates.push({ ...item, changedColumns });
        }
      }
    }

    for (const placement of productionPlacements) {
      if (stagingKeys.has(placementKey(placement))) continue;
      const productionSection = productionSectionsById.get(placement.sectionId);
      const stagingSection = stagingSectionsById.get(placement.sectionId);
      placementRemovals.push({
        placement,
        pageSlug: page.slug,
        sectionSlug: stagingSection?.slug ?? productionSection?.slug ?? null,
      });
    }
  }

  const remainingPublished = new Map<string, PublishPage>();
  for (const page of production.pages) {
    if (page.status === "published") remainingPublished.set(page.id, page);
  }
  for (const page of pageDeletes) {
    remainingPublished.delete(page.id);
  }
  for (const page of publishedStagingPages) {
    remainingPublished.set(page.id, page);
  }
  for (const page of staging.pages) {
    if (!scope.stagingIds.has(page.id)) continue;
    if (page.status === "draft") {
      const existing = productionPagesById.get(page.id);
      if (existing?.status === "published") {
        remainingPublished.set(existing.id, existing);
      } else {
        remainingPublished.delete(page.id);
      }
    }
    if (page.status === "archived") {
      remainingPublished.delete(page.id);
    }
  }

  const remainingPlacements: PublishPlacement[] = [];
  const publishedInScopeIds = new Set(
    publishedStagingPages.map((page) => page.id),
  );
  for (const placement of production.placements) {
    if (publishedInScopeIds.has(placement.pageId)) continue;
    if (deletedPageIds.has(placement.pageId)) continue;
    remainingPlacements.push(placement);
  }
  for (const page of publishedStagingPages) {
    remainingPlacements.push(...placementsForPage(staging.placements, page.id));
  }

  const placedByPublished = new Set<string>();
  for (const placement of remainingPlacements) {
    if (remainingPublished.has(placement.pageId)) {
      placedByPublished.add(placement.sectionId);
    }
  }

  const sectionDeletes: SectionPlanItem[] = [];
  for (const section of production.sections) {
    if (placedByPublished.has(section.id)) continue;
    const stagingSection = stagingSectionsById.get(section.id) ?? section;
    if (isResumeOwnedSection(stagingSection, staging, production)) continue;
    const ownedByPublish =
      staging.placements.some((placement) => {
        if (placement.sectionId !== section.id) return false;
        const page = stagingPagesById.get(placement.pageId);
        return page !== undefined && scope.stagingIds.has(page.id);
      }) ||
      production.placements.some((placement) => {
        if (placement.sectionId !== section.id) return false;
        const page = productionPagesById.get(placement.pageId);
        return page !== undefined && scope.productionIds.has(page.id);
      });
    if (!ownedByPublish) continue;
    sectionDeletes.push({
      section: stagingSectionsById.get(section.id) ?? section,
    });
  }

  plan.sectionCreates = sortBySectionLabel(sectionCreates);
  plan.sectionUpdates = sortBySectionLabel(sectionUpdates);
  plan.pageCreates = orderParentsFirst(pageCreates).map((page) => ({ page }));
  plan.pageUpdates = orderParentsFirst(
    pageUpdates.map((item) => item.page),
  ).map((page) => {
    const item = pageUpdates.find((candidate) => candidate.page.id === page.id);
    return item ?? { page };
  });
  plan.placementAdds = sortPlacements(placementAdds);
  plan.placementUpdates = sortPlacements(placementUpdates);
  plan.placementRemovals = sortPlacements(placementRemovals);
  plan.pageDeletes = orderChildrenFirst(pageDeletes).map((page) => ({ page }));
  plan.sectionDeletes = sortBySectionLabel(sectionDeletes);

  return plan;
}
