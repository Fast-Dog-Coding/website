/**
 * Read a Publish snapshot from one database.
 *
 * All three tables and the schema fingerprint are read inside a single
 * `REPEATABLE READ READ ONLY` transaction so the rows are a consistent
 * point-in-time view. This module never writes.
 */

import { Pool } from "pg";
import { pgPoolConfig } from "@/lib/pg-config";
import {
  FINGERPRINT_SQL,
  fingerprintFromRows,
  type FingerprintRow,
} from "./fingerprint";
import type {
  PageStatus,
  PublishPage,
  PublishPlacement,
  PublishSection,
  PublishSnapshot,
} from "./types";

/** Minimal query client used by snapshot reads and the write executor. */
export interface PublishQueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number | null;
}

export interface PublishQueryClient {
  query<T = Record<string, unknown>>(
    text: string,
    params?: readonly unknown[],
  ): Promise<PublishQueryResult<T>>;
}

export function asPublishQueryResult<T>(result: {
  rows: unknown[];
  rowCount: number | null;
}): PublishQueryResult<T> {
  return result as PublishQueryResult<T>;
}

export const SNAPSHOT_BEGIN_SQL =
  "BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY";

const PAGES_SQL = `
SELECT
  id,
  slug,
  parent_slug,
  title,
  meta_desc,
  status,
  is_nav,
  nav_label,
  sort_order,
  created_at,
  updated_at
FROM pages
ORDER BY slug
`.trim();

const SECTIONS_SQL = `
SELECT
  id,
  slug,
  type,
  data,
  created_at,
  updated_at
FROM sections
ORDER BY slug NULLS LAST, id
`.trim();

const PLACEMENTS_SQL = `
SELECT
  id,
  page_id,
  section_id,
  sort_order,
  display_hint
FROM page_sections
ORDER BY page_id, sort_order, section_id
`.trim();

interface PageRow {
  id: string;
  slug: string;
  parent_slug: string | null;
  title: string;
  meta_desc: string | null;
  status: PageStatus;
  is_nav: boolean;
  nav_label: string | null;
  sort_order: number;
  created_at: Date | string;
  updated_at: Date | string;
}

interface SectionRow {
  id: string;
  slug: string | null;
  type: string;
  data: unknown;
  created_at: Date | string;
  updated_at: Date | string;
}

interface PlacementRow {
  id: string;
  page_id: string;
  section_id: string;
  sort_order: number;
  display_hint: string | null;
}

function isoTimestamp(value: Date | string): string {
  if (value instanceof Date) return value.toISOString();
  return new Date(value).toISOString();
}

export function mapPageRow(row: PageRow): PublishPage {
  return {
    id: row.id,
    slug: row.slug,
    parentSlug: row.parent_slug,
    title: row.title,
    metaDesc: row.meta_desc,
    status: row.status,
    isNav: row.is_nav,
    navLabel: row.nav_label,
    sortOrder: row.sort_order,
    createdAt: isoTimestamp(row.created_at),
    updatedAt: isoTimestamp(row.updated_at),
  };
}

export function mapSectionRow(row: SectionRow): PublishSection {
  return {
    id: row.id,
    slug: row.slug,
    type: row.type,
    data: row.data,
    createdAt: isoTimestamp(row.created_at),
    updatedAt: isoTimestamp(row.updated_at),
  };
}

export function mapPlacementRow(row: PlacementRow): PublishPlacement {
  return {
    id: row.id,
    pageId: row.page_id,
    sectionId: row.section_id,
    sortOrder: row.sort_order,
    displayHint: row.display_hint,
  };
}

/** Read pages, sections, placements, and the fingerprint on an open client. */
export async function readPublishSnapshotFromClient(
  client: PublishQueryClient,
): Promise<PublishSnapshot> {
  const pages = await client.query<PageRow>(PAGES_SQL);
  const sections = await client.query<SectionRow>(SECTIONS_SQL);
  const placements = await client.query<PlacementRow>(PLACEMENTS_SQL);
  const fingerprint = await client.query<FingerprintRow>(FINGERPRINT_SQL);
  return {
    pages: pages.rows.map(mapPageRow),
    sections: sections.rows.map(mapSectionRow),
    placements: placements.rows.map(mapPlacementRow),
    fingerprint: fingerprintFromRows(fingerprint.rows),
  };
}

async function readSnapshotFromClient(
  client: PublishQueryClient,
): Promise<PublishSnapshot> {
  await client.query(SNAPSHOT_BEGIN_SQL);
  try {
    const snapshot = await readPublishSnapshotFromClient(client);
    await client.query("COMMIT");
    return snapshot;
  } catch (error: unknown) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // The connection may already be closed.
    }
    throw error;
  }
}

/** Read one database. Opens a pool, reads, and closes it. */
export async function readPublishSnapshot(
  connectionString: string,
): Promise<PublishSnapshot> {
  const pool = new Pool(pgPoolConfig(connectionString));
  const pooled = await pool.connect();
  const client: PublishQueryClient = {
    query: async (text, params) => {
      const result = await pooled.query(text, params ? [...params] : undefined);
      return asPublishQueryResult(result);
    },
  };
  try {
    return await readSnapshotFromClient(client);
  } finally {
    pooled.release();
    await pool.end();
  }
}
