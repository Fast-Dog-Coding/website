/**
 * Shared TypeScript Types
 *
 * Domain types used across the application.
 * These mirror the Prisma models but are decoupled from the ORM —
 * used by GraphQL resolvers, section components, and data fetching.
 */

import type { PageStatus } from "@prisma/client";

export type { PageStatus };

// ── GraphQL Resolver Argument Types ──

/** Arguments for Query.page */
export interface PageQueryArgs {
  slug: string;
  parentSlug?: string;
}

/** Arguments for Query.pages */
export interface PagesQueryArgs {
  parentSlug?: string;
}

// ── Domain Types (mirror Prisma models) ──

/** Parent page identity from PAGE_QUERY (no sections) */
export interface PageParentRecord {
  slug: string;
  title: string;
  navLabel: string | null;
}

/** A page record — routing shell for a URL */
export interface PageRecord {
  id: string;
  slug: string;
  parentSlug: string | null;
  title: string;
  metaDesc: string | null;
  status: PageStatus;
  isNav: boolean;
  navLabel: string | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  /** Immediate parent when nested; null or omitted for top-level pages */
  parent?: PageParentRecord | null;
  sections: SectionRecord[];
}

/**
 * A section record — standalone content atom.
 *
 * `sortOrder` and `displayHint` come from the page_sections join table
 * when a section is fetched in the context of a page. They represent
 * the section's position and rendering mode on that specific page.
 */
export interface SectionRecord {
  id: string;
  slug: string | null;
  type: string;
  sortOrder: number;
  displayHint: string | null;
  data: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

/** A nav page projection — minimal data for SiteHeader */
export interface NavPageRecord {
  slug: string;
  navLabel: string | null;
  sortOrder: number;
}

// ── Section Data Shapes ──

/** Cross-post destination shown on an article header. */
export interface CrossPost {
  name: string;
  url: string;
}

/** Article author. A missing `url` renders as plain text. */
export interface Author {
  name: string;
  url?: string;
}

/** Series membership for an article. `total` is omitted when unknown. */
export interface ArticleSeries {
  slug: string;
  name: string;
  part: number;
  total?: number;
}

/** Article section data (JSONB). Header fields plus card and importer metadata. */
export interface ArticleData {
  title: string;
  subtitle?: string;
  summary: string;
  published_at: string;
  updated_at?: string;
  cross_posts?: CrossPost[];
  series?: ArticleSeries;
  authors?: Author[];
  is_featured?: boolean;
  reading_minutes?: number;
}

/** Exhibit section data (JSONB) */
export interface ExhibitData {
  title: string;
  client: string;
  role: string;
  lede: string;
  challenge: string;
  approach: string;
  impact: string;
  tech_stack: string[];
}

/** Testimonial section data (JSONB) */
export interface TestimonialData {
  name: string;
  role: string;
  company: string;
  content: string;
  snippets: string[];
}

/** Stored CTA channel row (seed / JSONB). Link attrs are added at fetch time. */
export interface CtaChannel {
  label: string;
  short_label?: string;
  href: string;
  icon: string;
  micro_copy: string;
}

/** CTA channel after fetch-time link enrichment. */
export interface EnrichedCtaChannel extends CtaChannel {
  target: "_blank";
  rel?: "noopener noreferrer";
}

/** CTA section data (JSONB) */
export interface CtaSectionData {
  heading: string;
  subheading?: string;
  channels: EnrichedCtaChannel[];
}

// ── GraphQL Response Types ──

/** Shape returned by the page() GraphQL query */
export interface PageQueryResponse {
  page: PageRecord | null;
}

/** Placed section in a page summary (filtered JSON data) */
export interface SectionSummaryRecord {
  type: string;
  data: Record<string, unknown>;
}

/** Page projection for card grids (pagesSummary) */
export interface PageSummaryRecord {
  slug: string;
  parentSlug: string | null;
  title: string;
  sections: SectionSummaryRecord[];
}

/** Shape returned by the pagesSummary() GraphQL query */
export interface PagesSummaryQueryResponse {
  pagesSummary: PageSummaryRecord[];
}

/** Shape returned by the navPages() GraphQL query */
export interface NavPagesQueryResponse {
  navPages: NavPageRecord[];
}
