/**
 * Execute a {@link PublishPlan} against Production.
 *
 * Statements run in the plan's existing order. Each statement must affect
 * exactly one row. JSON `data` is always a bound parameter cast to jsonb.
 */

import { Pool } from "pg";
import { pgPoolConfig } from "@/lib/pg-config";
import type {
  PublishPage,
  PublishPlacement,
  PublishPlan,
  PublishSection,
} from "./types";
import { asPublishQueryResult, type PublishQueryClient } from "./snapshot";

export type { PublishQueryClient, PublishQueryResult } from "./snapshot";

/**
 * Transaction-scoped advisory lock for Publish writes. One constant so two
 * `--write` runs cannot interleave on Production.
 */
export const PUBLISH_ADVISORY_LOCK_KEY = BigInt("872014336201");

export const PRODUCTION_WRITE_BEGIN_SQL =
  "BEGIN ISOLATION LEVEL REPEATABLE READ";

export const PRODUCTION_WRITE_LOCK_SQL = "SELECT pg_advisory_xact_lock($1)";

export const PRODUCTION_WRITE_COMMIT_SQL = "COMMIT";

export const PRODUCTION_WRITE_ROLLBACK_SQL = "ROLLBACK";

const INSERT_SECTION_SQL = `
INSERT INTO sections (id, slug, type, data, created_at, updated_at)
VALUES ($1, $2, $3, $4::jsonb, $5, $6)
`.trim();

const UPDATE_SECTION_SQL = `
UPDATE sections
SET slug = $2, type = $3, data = $4::jsonb, created_at = $5, updated_at = $6
WHERE id = $1
`.trim();

const INSERT_PAGE_SQL = `
INSERT INTO pages (
  id, slug, parent_slug, title, meta_desc, status, is_nav, nav_label,
  sort_order, created_at, updated_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
`.trim();

const UPDATE_PAGE_SQL = `
UPDATE pages
SET
  slug = $2,
  parent_slug = $3,
  title = $4,
  meta_desc = $5,
  status = $6,
  is_nav = $7,
  nav_label = $8,
  sort_order = $9,
  created_at = $10,
  updated_at = $11
WHERE id = $1
`.trim();

const INSERT_PLACEMENT_SQL = `
INSERT INTO page_sections (id, page_id, section_id, sort_order, display_hint)
VALUES ($1, $2, $3, $4, $5)
`.trim();

const UPDATE_PLACEMENT_SQL = `
UPDATE page_sections
SET sort_order = $3, display_hint = $4
WHERE page_id = $1 AND section_id = $2
`.trim();

const DELETE_PLACEMENT_SQL = `
DELETE FROM page_sections
WHERE page_id = $1 AND section_id = $2
`.trim();

const DELETE_PAGE_SQL = "DELETE FROM pages WHERE id = $1";

const DELETE_SECTION_SQL = "DELETE FROM sections WHERE id = $1";

function sectionLabel(section: PublishSection): string {
  return section.slug ?? section.id;
}

function pageLabel(page: PublishPage): string {
  return page.parentSlug ? `${page.parentSlug}/${page.slug}` : page.slug;
}

function placementLabel(placement: PublishPlacement): string {
  return `${placement.pageId}:${placement.sectionId}`;
}

function sectionParams(section: PublishSection): unknown[] {
  return [
    section.id,
    section.slug,
    section.type,
    JSON.stringify(section.data ?? {}),
    section.createdAt,
    section.updatedAt,
  ];
}

function pageParams(page: PublishPage): unknown[] {
  return [
    page.id,
    page.slug,
    page.parentSlug,
    page.title,
    page.metaDesc,
    page.status,
    page.isNav,
    page.navLabel,
    page.sortOrder,
    page.createdAt,
    page.updatedAt,
  ];
}

async function execOne(
  client: PublishQueryClient,
  sql: string,
  params: readonly unknown[],
  description: string,
): Promise<void> {
  const result = await client.query(sql, params);
  if (result.rowCount !== 1) {
    throw new Error(
      `${description} affected ${String(result.rowCount)} rows, expected 1`,
    );
  }
}

/** Open a Production connection for a write transaction. */
export async function openProductionWriteClient(
  connectionString: string,
): Promise<{ client: PublishQueryClient; close: () => Promise<void> }> {
  const pool = new Pool(pgPoolConfig(connectionString));
  const pooled = await pool.connect();
  const client: PublishQueryClient = {
    query: async (text, params) => {
      const result = await pooled.query(text, params ? [...params] : undefined);
      return asPublishQueryResult(result);
    },
  };
  return {
    client,
    close: async () => {
      pooled.release();
      await pool.end();
    },
  };
}

/** Begin a repeatable-read write transaction and take the Publish lock. */
export async function beginProductionWrite(
  client: PublishQueryClient,
): Promise<void> {
  await client.query(PRODUCTION_WRITE_BEGIN_SQL);
  await client.query(PRODUCTION_WRITE_LOCK_SQL, [
    PUBLISH_ADVISORY_LOCK_KEY.toString(),
  ]);
}

export async function commitProductionWrite(
  client: PublishQueryClient,
): Promise<void> {
  await client.query(PRODUCTION_WRITE_COMMIT_SQL);
}

export async function rollbackProductionWrite(
  client: PublishQueryClient,
): Promise<void> {
  try {
    await client.query(PRODUCTION_WRITE_ROLLBACK_SQL);
  } catch {
    // The connection may already be closed.
  }
}

/**
 * Apply the plan in order. Throws if any statement does not affect exactly
 * one row.
 */
export async function executePublishPlan(
  client: PublishQueryClient,
  plan: PublishPlan,
): Promise<void> {
  for (const item of plan.sectionCreates) {
    await execOne(
      client,
      INSERT_SECTION_SQL,
      sectionParams(item.section),
      `create section ${sectionLabel(item.section)}`,
    );
  }
  for (const item of plan.sectionUpdates) {
    await execOne(
      client,
      UPDATE_SECTION_SQL,
      sectionParams(item.section),
      `update section ${sectionLabel(item.section)}`,
    );
  }
  for (const item of plan.pageCreates) {
    await execOne(
      client,
      INSERT_PAGE_SQL,
      pageParams(item.page),
      `create page ${pageLabel(item.page)}`,
    );
  }
  for (const item of plan.pageUpdates) {
    await execOne(
      client,
      UPDATE_PAGE_SQL,
      pageParams(item.page),
      `update page ${pageLabel(item.page)}`,
    );
  }
  for (const item of plan.placementAdds) {
    const placement = item.placement;
    await execOne(
      client,
      INSERT_PLACEMENT_SQL,
      [
        placement.id,
        placement.pageId,
        placement.sectionId,
        placement.sortOrder,
        placement.displayHint,
      ],
      `add placement ${placementLabel(placement)}`,
    );
  }
  for (const item of plan.placementUpdates) {
    const placement = item.placement;
    await execOne(
      client,
      UPDATE_PLACEMENT_SQL,
      [
        placement.pageId,
        placement.sectionId,
        placement.sortOrder,
        placement.displayHint,
      ],
      `update placement ${placementLabel(placement)}`,
    );
  }
  for (const item of plan.placementRemovals) {
    const placement = item.placement;
    await execOne(
      client,
      DELETE_PLACEMENT_SQL,
      [placement.pageId, placement.sectionId],
      `remove placement ${placementLabel(placement)}`,
    );
  }
  for (const item of plan.pageDeletes) {
    await execOne(
      client,
      DELETE_PAGE_SQL,
      [item.page.id],
      `delete page ${pageLabel(item.page)}`,
    );
  }
  for (const item of plan.sectionDeletes) {
    await execOne(
      client,
      DELETE_SECTION_SQL,
      [item.section.id],
      `delete section ${sectionLabel(item.section)}`,
    );
  }
}
