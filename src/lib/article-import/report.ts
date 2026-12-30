/**
 * Format an article import plan for the CLI.
 */

import type { FieldChange, ImportPlan, PlanItem } from "./types";

function formatValue(value: unknown): string {
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

function formatChange(change: FieldChange): string {
  if (change.markdown) {
    return `  markdown: length ${change.markdown.oldLength} -> ${change.markdown.newLength}, first differing line ${change.markdown.firstDifferingLine}`;
  }
  return `  ${change.field}: ${formatValue(change.oldValue)} -> ${formatValue(change.newValue)}`;
}

function itemLabel(item: PlanItem): string {
  if (item.entity === "placement") {
    return `placement ${item.slug} on ${item.pageSlug}`;
  }
  return `${item.entity} ${item.slug}`;
}

/**
 * Render the plan. `write` selects “Wrote” versus “Would write”.
 */
export function formatImportReport(
  plan: ImportPlan,
  options: { write: boolean },
): string {
  const verb = options.write ? "Wrote" : "Would write";
  const lines: string[] = [
    `Quotes changed: ${plan.article.quotesChanged}`,
    `Reading minutes: ${plan.article.article.reading_minutes ?? 1}`,
  ];

  for (const item of plan.items) {
    if (item.action === "unchanged") {
      lines.push(`unchanged ${itemLabel(item)}`);
      continue;
    }
    if (item.action === "left_in_place") {
      lines.push(`left in place ${itemLabel(item)}`);
      continue;
    }
    lines.push(`${verb} ${item.action} ${itemLabel(item)}`);
    if (item.changes) {
      for (const change of item.changes) {
        lines.push(formatChange(change));
      }
    }
  }

  for (const warning of plan.warnings) {
    lines.push(`Warning: ${warning}`);
  }

  return lines.join("\n");
}
