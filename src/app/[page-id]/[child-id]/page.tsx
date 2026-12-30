/**
 * Universal Child Page Handler
 *
 * Handles nested routes: /gallery/[project], etc.
 * Source: TDS § 1 — "app/[page-id]/[child-id]/page.tsx"
 *
 * Visibility and canonical redirects run before any streamed output so a
 * missing page can return HTTP 404 and a wrong-parent URL can return 308.
 *
 * Every child page gets a back link to its parent list and BreadcrumbList
 * JSON-LD. Field Notes articles that belong to a series also get
 * previous/next links inserted immediately before the first `cta` section
 * (or after the last section when there is no CTA). SectionRenderer itself
 * is unchanged.
 */

import { BackLink } from "@/_components/BackLink";
import { SeriesNav } from "@/_components/SeriesNav";
import { SectionRenderer } from "@/_components/SectionRenderer";
import { validateArticleData } from "@/lib/article-data";
import {
  buildBreadcrumbJsonLd,
  serializeJsonLd,
} from "@/lib/breadcrumb-jsonld";
import { gqlFetch } from "@/lib/gql/fetch";
import { PAGE_QUERY, PAGES_SUMMARY_QUERY } from "@/lib/gql/queries";
import {
  buildPageMetadata,
  pageTitleForMetadata,
  parentPageLabel,
} from "@/lib/page-metadata";
import { canonicalPagePath } from "@/lib/page-path";
import { resolveChildPageRoute } from "@/lib/page-routing";
import { seriesNavInsertIndex, seriesNeighbors } from "@/lib/series-nav";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata, ResolvingMetadata } from "next";
import type { ReactNode } from "react";
import type {
  ArticleData,
  PageParentRecord,
  PageQueryResponse,
  PagesSummaryQueryResponse,
  SectionRecord,
} from "@/types";

export const revalidate = false;

interface ChildPageProps {
  params: Promise<{ "page-id": string; "child-id": string }>;
}

/** Validated article JSON from the first `article` section, if any. */
function articleDataFromSections(
  sections: SectionRecord[],
): ArticleData | undefined {
  const articleSection = sections.find((section) => section.type === "article");
  if (!articleSection) return undefined;

  const parsed = validateArticleData(articleSection.data);
  return parsed.ok ? parsed.data : undefined;
}

function articleSeriesFromSections(sections: SectionRecord[]) {
  return articleDataFromSections(sections)?.series;
}

function hasArticleSection(sections: SectionRecord[]): boolean {
  return sections.some((section) => section.type === "article");
}

/** Back link aligned with the article column; negative margin tightens the header. */
function ArticleBackLink({ href, label }: { href: string; label: string }) {
  return (
    <div className="container mx-auto max-w-3xl px-4 pt-10 md:pt-12 -mb-12 md:-mb-20">
      <BackLink href={href} label={label} />
    </div>
  );
}

/** Back link above exhibit (and other non-article) child sections. */
function DefaultBackLink({ href, label }: { href: string; label: string }) {
  return (
    <div className="container mx-auto max-w-6xl px-4 pt-8 md:pt-10 pb-2">
      <BackLink href={href} label={label} />
    </div>
  );
}

function ChildBreadcrumbChrome({
  parent,
  pageSlug,
  pageTitle,
  parentSlug,
  alignWithArticle,
  children,
}: {
  parent: PageParentRecord;
  pageSlug: string;
  pageTitle: string;
  parentSlug: string;
  alignWithArticle: boolean;
  children: ReactNode;
}) {
  const parentPath = canonicalPagePath({
    slug: parent.slug,
    parentSlug: null,
  });
  const pagePath = canonicalPagePath({
    slug: pageSlug,
    parentSlug,
  });
  const label = parentPageLabel(parent);
  const title = pageTitleForMetadata(pageTitle);
  const jsonLd = buildBreadcrumbJsonLd({
    parentLabel: label,
    parentPath,
    pageTitle: title,
    pagePath,
  });

  const Back = alignWithArticle ? ArticleBackLink : DefaultBackLink;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(jsonLd),
        }}
      />
      <Back href={parentPath} label={label} />
      {children}
    </>
  );
}

export async function generateMetadata(
  { params }: ChildPageProps,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const { "page-id": pageId, "child-id": childId } = await params;

  const { page } = await gqlFetch<PageQueryResponse>(PAGE_QUERY, {
    slug: childId,
    parentSlug: pageId,
  });

  if (!page) return {};

  const article = articleDataFromSections(page.sections);
  return buildPageMetadata(page, parent, {
    ...(article ? { article } : {}),
    skipCopiedImages: true,
  });
}

export default async function ChildPage({ params }: ChildPageProps) {
  const { "page-id": pageId, "child-id": childId } = await params;

  const route = await resolveChildPageRoute(pageId, childId);
  if (route.kind === "redirect") {
    permanentRedirect(route.path);
  }
  if (route.kind === "notFound") {
    notFound();
  }

  const { page } = await gqlFetch<PageQueryResponse>(PAGE_QUERY, {
    slug: childId,
    parentSlug: pageId,
  });

  if (!page) notFound();

  const parent = page.parent;
  if (!parent) notFound();

  const alignWithArticle = hasArticleSection(page.sections);
  const series = articleSeriesFromSections(page.sections);

  const wrap = (body: ReactNode) => (
    <ChildBreadcrumbChrome
      parent={parent}
      pageSlug={page.slug}
      pageTitle={page.title}
      parentSlug={page.parentSlug ?? pageId}
      alignWithArticle={alignWithArticle}
    >
      {body}
    </ChildBreadcrumbChrome>
  );

  if (!series) {
    return wrap(<SectionRenderer sections={page.sections} />);
  }

  const { pagesSummary } = await gqlFetch<PagesSummaryQueryResponse>(
    PAGES_SUMMARY_QUERY,
    { parentSlug: pageId },
  );
  const neighbors = seriesNeighbors(
    { slug: childId, series },
    pagesSummary ?? [],
  );

  if (!neighbors.previous && !neighbors.next) {
    return wrap(<SectionRenderer sections={page.sections} />);
  }

  const insertAt = seriesNavInsertIndex(page.sections);
  const before = page.sections.slice(0, insertAt);
  const after = page.sections.slice(insertAt);

  return wrap(
    <>
      <SectionRenderer sections={before} />
      <SeriesNav
        seriesName={series.name}
        previous={neighbors.previous}
        next={neighbors.next}
      />
      <SectionRenderer sections={after} />
    </>,
  );
}
