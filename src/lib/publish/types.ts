/**
 * Shared types for the Publish planner.
 *
 * Staging is the source of truth. Production is a projection of published
 * content. The write path executes {@link PublishPlan} as written.
 */

export type PageStatus = "draft" | "published" | "archived";

export interface PublishPage {
  id: string;
  slug: string;
  parentSlug: string | null;
  title: string;
  metaDesc: string | null;
  status: PageStatus;
  isNav: boolean;
  navLabel: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublishSection {
  id: string;
  slug: string | null;
  type: string;
  data: unknown;
  createdAt: string;
  updatedAt: string;
}

export interface PublishPlacement {
  id: string;
  pageId: string;
  sectionId: string;
  sortOrder: number;
  displayHint: string | null;
}

export interface SchemaColumn {
  table: string;
  column: string;
  dataType: string;
  nullable: boolean;
  default: string | null;
}

export interface PublishSnapshot {
  pages: PublishPage[];
  sections: PublishSection[];
  placements: PublishPlacement[];
  fingerprint: SchemaColumn[];
}

export interface ColumnDiff {
  table: string;
  column: string;
  staging: SchemaColumn | null;
  production: SchemaColumn | null;
}

export interface SectionPlanItem {
  section: PublishSection;
  changedColumns?: string[];
}

export interface PagePlanItem {
  page: PublishPage;
  changedColumns?: string[];
}

export interface PlacementPlanItem {
  placement: PublishPlacement;
  pageSlug: string;
  sectionSlug: string | null;
  changedColumns?: string[];
}

export interface PublishRefusal {
  code: string;
  message: string;
}

export interface PublishNote {
  message: string;
}

/**
 * Ordered write plan. The executor applies groups in this field order:
 * section creates and updates, page creates and updates (parents first),
 * placement adds, updates and removals, page deletes (children first),
 * then section deletes.
 */
export interface PublishPlan {
  sectionCreates: SectionPlanItem[];
  sectionUpdates: SectionPlanItem[];
  pageCreates: PagePlanItem[];
  pageUpdates: PagePlanItem[];
  placementAdds: PlacementPlanItem[];
  placementUpdates: PlacementPlanItem[];
  placementRemovals: PlacementPlanItem[];
  pageDeletes: PagePlanItem[];
  sectionDeletes: SectionPlanItem[];
  refusals: PublishRefusal[];
  notes: PublishNote[];
}

export function emptyPublishPlan(): PublishPlan {
  return {
    sectionCreates: [],
    sectionUpdates: [],
    pageCreates: [],
    pageUpdates: [],
    placementAdds: [],
    placementUpdates: [],
    placementRemovals: [],
    pageDeletes: [],
    sectionDeletes: [],
    refusals: [],
    notes: [],
  };
}

export function planHasChanges(plan: PublishPlan): boolean {
  return (
    plan.sectionCreates.length > 0 ||
    plan.sectionUpdates.length > 0 ||
    plan.pageCreates.length > 0 ||
    plan.pageUpdates.length > 0 ||
    plan.placementAdds.length > 0 ||
    plan.placementUpdates.length > 0 ||
    plan.placementRemovals.length > 0 ||
    plan.pageDeletes.length > 0 ||
    plan.sectionDeletes.length > 0
  );
}

export function planHasRefusals(plan: PublishPlan): boolean {
  return plan.refusals.length > 0;
}
