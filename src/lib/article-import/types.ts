/**
 * Shared types for the Markdown article importer.
 */

import type { ArticleData, ArticleSeries } from "@/types";
import type { ArticleStatus, ParsedArticle } from "./parse";

export type { ArticleStatus, ParsedArticle };

export interface ImportPage {
  slug: string;
  parentSlug: string | null;
  title: string;
  metaDesc: string | null;
  status: ArticleStatus;
  isNav: boolean;
  navLabel: string | null;
  sortOrder: number;
}

export interface ImportSection {
  slug: string;
  type: string;
  data: unknown;
}

export interface ImportPlacement {
  pageSlug: string;
  sectionSlug: string | null;
  sortOrder: number;
}

export interface SiblingArticle {
  pageSlug: string;
  series?: ArticleSeries;
}

export interface ImportSnapshot {
  writingPage: ImportPage | null;
  articlePage: ImportPage | null;
  ctaDefault: ImportSection | null;
  sections: ImportSection[];
  placements: ImportPlacement[];
  siblingArticles: SiblingArticle[];
}

export interface FieldChange {
  field: string;
  oldValue: unknown;
  newValue: unknown;
  markdown?: {
    oldLength: number;
    newLength: number;
    firstDifferingLine: number;
  };
}

export type PlanEntity = "page" | "section" | "placement";

export interface PlanItem {
  action: "create" | "update" | "unchanged" | "left_in_place";
  entity: PlanEntity;
  slug: string;
  pageSlug?: string;
  detail?: string;
  changes?: FieldChange[];
  page?: ImportPage;
  section?: ImportSection;
  placement?: ImportPlacement;
}

export interface ImportPlan {
  article: ParsedArticle;
  items: PlanItem[];
  warnings: string[];
}

export interface ArticleImportDb {
  loadSnapshot(articleSlug: string): Promise<ImportSnapshot>;
  applyPlan(plan: ImportPlan): Promise<void>;
}

export const WRITING_SLUG = "writing";
export const CTA_SLUG = "cta-default";
export const HERO_WRITING_SLUG = "hero-writing";
export const WRITING_GRID_SLUG = "writing-grid";

export const WRITING_PAGE: ImportPage = {
  slug: WRITING_SLUG,
  parentSlug: null,
  title: "Field Notes",
  metaDesc: null,
  status: "draft",
  isNav: false,
  navLabel: "Field Notes",
  sortOrder: 0,
};

export const HERO_WRITING_DATA = {
  heading: "Field Notes",
  subheading: "From \u201Cworks on my machine\u201D to production.",
};

export const WRITING_GRID_DATA = { parent_slug: WRITING_SLUG };

export function articleSectionSlug(slug: string): string {
  return `article-${slug}`;
}

export function proseSectionSlug(slug: string): string {
  return `prose-${slug}`;
}

export function articlePageFields(
  article: ParsedArticle,
): Omit<ImportPage, "slug"> {
  return {
    parentSlug: WRITING_SLUG,
    title: article.title,
    metaDesc: article.article.summary,
    status: article.status,
    isNav: false,
    navLabel: null,
    sortOrder: 0,
  };
}

export function articleSectionData(article: ParsedArticle): ArticleData {
  return article.article;
}
