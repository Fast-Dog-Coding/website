/**
 * Human-readable and JSON forms of a {@link PublishPlan}.
 *
 * Text mode names kinds, counts, slugs, and differing columns. It never
 * prints full row contents or article bodies.
 */

import type {
  PagePlanItem,
  PlacementPlanItem,
  PublishPlan,
  PublishSection,
  SectionPlanItem,
} from "./types";
import { planHasChanges } from "./types";

function pageSlug(item: PagePlanItem): string {
  return item.page.parentSlug
    ? `${item.page.parentSlug}/${item.page.slug}`
    : item.page.slug;
}

function sectionSlug(section: PublishSection): string {
  return section.slug ?? section.id;
}

function placementLabel(item: PlacementPlanItem): string {
  const section = item.sectionSlug ?? item.placement.sectionId;
  return `${item.pageSlug} -> ${section}`;
}

function columnList(columns: string[] | undefined): string {
  if (!columns || columns.length === 0) return "";
  return `: ${columns.join(", ")}`;
}

function pushGroup(lines: string[], title: string, items: string[]): void {
  if (items.length === 0) return;
  lines.push(`${title} (${items.length})`);
  for (const item of items) {
    lines.push(`  ${item}`);
  }
}

function sectionCreateLine(item: SectionPlanItem): string {
  return `create section ${sectionSlug(item.section)}`;
}

function sectionUpdateLine(item: SectionPlanItem): string {
  return `update section ${sectionSlug(item.section)}${columnList(item.changedColumns)}`;
}

function sectionDeleteLine(item: SectionPlanItem): string {
  return `delete section ${sectionSlug(item.section)}`;
}

function pageCreateLine(item: PagePlanItem): string {
  return `create page ${pageSlug(item)}`;
}

function pageUpdateLine(item: PagePlanItem): string {
  return `update page ${pageSlug(item)}${columnList(item.changedColumns)}`;
}

function pageDeleteLine(item: PagePlanItem): string {
  return `delete page ${pageSlug(item)}`;
}

/** Render the plan as grouped text. */
export function formatPublishPlan(plan: PublishPlan): string {
  const lines: string[] = [];

  if (!planHasChanges(plan) && plan.refusals.length === 0) {
    lines.push("No changes.");
  }

  pushGroup(
    lines,
    "Section creates",
    plan.sectionCreates.map(sectionCreateLine),
  );
  pushGroup(
    lines,
    "Section updates",
    plan.sectionUpdates.map(sectionUpdateLine),
  );
  pushGroup(lines, "Page creates", plan.pageCreates.map(pageCreateLine));
  pushGroup(lines, "Page updates", plan.pageUpdates.map(pageUpdateLine));
  pushGroup(
    lines,
    "Placement adds",
    plan.placementAdds.map((item) => `add placement ${placementLabel(item)}`),
  );
  pushGroup(
    lines,
    "Placement updates",
    plan.placementUpdates.map(
      (item) =>
        `update placement ${placementLabel(item)}${columnList(item.changedColumns)}`,
    ),
  );
  pushGroup(
    lines,
    "Placement removals",
    plan.placementRemovals.map(
      (item) => `remove placement ${placementLabel(item)}`,
    ),
  );
  pushGroup(lines, "Page deletes", plan.pageDeletes.map(pageDeleteLine));
  pushGroup(
    lines,
    "Section deletes",
    plan.sectionDeletes.map(sectionDeleteLine),
  );

  if (plan.refusals.length > 0) {
    lines.push(`Refusals (${plan.refusals.length})`);
    for (const refusal of plan.refusals) {
      lines.push(`  ${refusal.message}`);
    }
  }

  if (plan.notes.length > 0) {
    lines.push(`Notes (${plan.notes.length})`);
    for (const item of plan.notes) {
      lines.push(`  ${item.message}`);
    }
  }

  return lines.join("\n");
}

/** JSON form of the same plan, including full target rows for T3.2. */
export function formatPublishPlanJson(plan: PublishPlan): string {
  return JSON.stringify(plan, null, 2);
}
