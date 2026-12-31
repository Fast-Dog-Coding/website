/**
 * Schema fingerprint for the three Publish tables.
 *
 * Built from `information_schema.columns` in schema `public`. Two
 * fingerprints match only when every column agrees on table, name, data
 * type, nullability, and default, in the same order.
 */

import type { ColumnDiff, SchemaColumn } from "./types";

export const PUBLISH_TABLES = ["page_sections", "pages", "sections"] as const;

export const FINGERPRINT_SQL = `
SELECT
  table_name,
  column_name,
  data_type,
  is_nullable,
  column_default,
  ordinal_position
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('pages', 'sections', 'page_sections')
ORDER BY table_name, ordinal_position
`.trim();

export interface FingerprintRow {
  table_name: string;
  column_name: string;
  data_type: string;
  is_nullable: string;
  column_default: string | null;
}

export function fingerprintFromRows(rows: FingerprintRow[]): SchemaColumn[] {
  return rows.map((row) => ({
    table: row.table_name,
    column: row.column_name,
    dataType: row.data_type,
    nullable: row.is_nullable === "YES",
    default: row.column_default,
  }));
}

function columnKey(column: SchemaColumn): string {
  return `${column.table}.${column.column}`;
}

function columnsEqual(left: SchemaColumn, right: SchemaColumn): boolean {
  return (
    left.table === right.table &&
    left.column === right.column &&
    left.dataType === right.dataType &&
    left.nullable === right.nullable &&
    left.default === right.default
  );
}

/**
 * Compare two fingerprints. Returns every column that is missing or whose
 * type, nullability, or default differs. An empty list means they match.
 */
export function compareFingerprints(
  staging: SchemaColumn[],
  production: SchemaColumn[],
): ColumnDiff[] {
  const diffs: ColumnDiff[] = [];
  const productionByKey = new Map(
    production.map((column) => [columnKey(column), column]),
  );
  const seen = new Set<string>();

  for (const column of staging) {
    const key = columnKey(column);
    seen.add(key);
    const other = productionByKey.get(key) ?? null;
    if (!other || !columnsEqual(column, other)) {
      diffs.push({
        table: column.table,
        column: column.column,
        staging: column,
        production: other,
      });
    }
  }

  for (const column of production) {
    const key = columnKey(column);
    if (seen.has(key)) continue;
    diffs.push({
      table: column.table,
      column: column.column,
      staging: null,
      production: column,
    });
  }

  return diffs;
}

export function formatFingerprintDiffs(diffs: ColumnDiff[]): string {
  const labels = diffs.map((diff) => `${diff.table}.${diff.column}`);
  return `schema fingerprint mismatch: ${labels.join(", ")}`;
}
