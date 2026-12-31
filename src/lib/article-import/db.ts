/**
 * Prisma-backed database layer for the article importer.
 */

import type { Prisma, PrismaClient } from "@prisma/client";
import { validateArticleData } from "@/lib/article-data";
import {
  articleSectionSlug,
  CTA_SLUG,
  HERO_WRITING_SLUG,
  proseSectionSlug,
  WRITING_GRID_SLUG,
  WRITING_SLUG,
  type ArticleImportDb,
  type ImportPage,
  type ImportPlacement,
  type ImportPlan,
  type ImportSection,
  type ImportSnapshot,
  type PlanItem,
  type SiblingArticle,
} from "./types";

function toJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function asPage(row: {
  slug: string;
  parentSlug: string | null;
  title: string;
  metaDesc: string | null;
  status: ImportPage["status"];
  isNav: boolean;
  navLabel: string | null;
  sortOrder: number;
}): ImportPage {
  return {
    slug: row.slug,
    parentSlug: row.parentSlug,
    title: row.title,
    metaDesc: row.metaDesc,
    status: row.status,
    isNav: row.isNav,
    navLabel: row.navLabel,
    sortOrder: row.sortOrder,
  };
}

function asSection(row: {
  slug: string | null;
  type: string;
  data: unknown;
}): ImportSection | null {
  if (!row.slug) return null;
  return { slug: row.slug, type: row.type, data: row.data };
}

async function loadSnapshot(
  prisma: PrismaClient,
  articleSlug: string,
): Promise<ImportSnapshot> {
  const writingPage = await prisma.page.findUnique({
    where: { slug: WRITING_SLUG },
  });
  const articlePage = await prisma.page.findUnique({
    where: { slug: articleSlug },
  });

  const sectionSlugs = [
    CTA_SLUG,
    HERO_WRITING_SLUG,
    WRITING_GRID_SLUG,
    articleSectionSlug(articleSlug),
    proseSectionSlug(articleSlug),
  ];
  const sectionRows = await prisma.section.findMany({
    where: { slug: { in: sectionSlugs } },
  });
  const sections = sectionRows
    .map(asSection)
    .filter((section): section is ImportSection => section !== null);

  const placementRows = await prisma.pageSection.findMany({
    where: {
      OR: [
        { page: { slug: articleSlug } },
        { section: { slug: { in: sectionSlugs } } },
        { page: { slug: WRITING_SLUG } },
      ],
    },
    include: {
      page: { select: { slug: true } },
      section: { select: { slug: true } },
    },
  });
  const placements: ImportPlacement[] = placementRows.map((row) => ({
    pageSlug: row.page.slug,
    sectionSlug: row.section.slug,
    sortOrder: row.sortOrder,
  }));

  const siblings = await prisma.page.findMany({
    where: { parentSlug: WRITING_SLUG },
    include: {
      pageSections: {
        include: { section: true },
      },
    },
  });
  const siblingArticles: SiblingArticle[] = siblings.map((page) => {
    const articleSection = page.pageSections.find(
      (placement) => placement.section.type === "article",
    );
    const parsed = articleSection
      ? validateArticleData(articleSection.section.data)
      : null;
    return {
      pageSlug: page.slug,
      series: parsed?.ok ? parsed.data.series : undefined,
    };
  });

  const cta = sections.find((section) => section.slug === CTA_SLUG) ?? null;

  return {
    writingPage: writingPage ? asPage(writingPage) : null,
    articlePage: articlePage ? asPage(articlePage) : null,
    ctaDefault: cta,
    sections,
    placements,
    siblingArticles,
  };
}

async function applyItem(
  tx: Prisma.TransactionClient,
  item: PlanItem,
): Promise<void> {
  if (item.action !== "create" && item.action !== "update") return;

  if (item.entity === "page" && item.page) {
    const data = {
      parentSlug: item.page.parentSlug,
      title: item.page.title,
      metaDesc: item.page.metaDesc,
      status: item.page.status,
      isNav: item.page.isNav,
      navLabel: item.page.navLabel,
      sortOrder: item.page.sortOrder,
    };
    if (item.action === "create") {
      await tx.page.create({ data: { slug: item.page.slug, ...data } });
    } else {
      await tx.page.update({ where: { slug: item.page.slug }, data });
    }
    return;
  }

  if (item.entity === "section" && item.section) {
    if (item.action === "create") {
      await tx.section.create({
        data: {
          slug: item.section.slug,
          type: item.section.type,
          data: toJson(item.section.data),
        },
      });
    } else {
      await tx.section.update({
        where: { slug: item.section.slug },
        data: { data: toJson(item.section.data) },
      });
    }
    return;
  }

  if (item.entity === "placement" && item.placement?.sectionSlug) {
    const page = await tx.page.findUnique({
      where: { slug: item.placement.pageSlug },
    });
    const section = await tx.section.findUnique({
      where: { slug: item.placement.sectionSlug },
    });
    if (!page || !section) {
      throw new Error(
        `cannot place ${item.placement.sectionSlug} on ${item.placement.pageSlug}`,
      );
    }
    if (item.action === "create") {
      await tx.pageSection.create({
        data: {
          pageId: page.id,
          sectionId: section.id,
          sortOrder: item.placement.sortOrder,
        },
      });
    } else {
      await tx.pageSection.update({
        where: {
          pageId_sectionId: { pageId: page.id, sectionId: section.id },
        },
        data: { sortOrder: item.placement.sortOrder },
      });
    }
  }
}

async function applyPlan(
  prisma: PrismaClient,
  plan: ImportPlan,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    for (const item of plan.items) {
      await applyItem(tx, item);
    }
  });
}

/** Prisma implementation of {@link ArticleImportDb}. */
export function createPrismaArticleImportDb(
  prisma: PrismaClient,
): ArticleImportDb {
  return {
    loadSnapshot: (articleSlug) => loadSnapshot(prisma, articleSlug),
    applyPlan: (plan) => applyPlan(prisma, plan),
  };
}
