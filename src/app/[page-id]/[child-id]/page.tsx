/**
 * Universal Child Page Handler
 *
 * Handles nested routes: /gallery/[project], etc.
 * Source: TDS § 1 — "app/[page-id]/[child-id]/page.tsx"
 *
 * Visibility and canonical redirects run before any streamed output so a
 * missing page can return HTTP 404 and a wrong-parent URL can return 308.
 *
 * Field Notes articles that belong to a series get previous/next links
 * inserted immediately before the first `cta` section (or after the last
 * section when there is no CTA). SectionRenderer itself is unchanged.
 */

import { SeriesNav } from "@/_components/SeriesNav";
import { SectionRenderer } from "@/_components/SectionRenderer";
import { validateArticleData } from "@/lib/article-data";
import { gqlFetch } from "@/lib/gql/fetch";
import { PAGE_QUERY, PAGES_SUMMARY_QUERY } from "@/lib/gql/queries";
import { buildPageMetadata } from "@/lib/page-metadata";
import { resolveChildPageRoute } from "@/lib/page-routing";
import { seriesNavInsertIndex, seriesNeighbors } from "@/lib/series-nav";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata, ResolvingMetadata } from "next";
import type {
  PageQueryResponse,
  PagesSummaryQueryResponse,
  SectionRecord,
} from "@/types";

export const revalidate = false;

interface ChildPageProps {
  params: Promise<{ "page-id": string; "child-id": string }>;
}

function articleSeriesFromSections(sections: SectionRecord[]) {
  const articleSection = sections.find((section) => section.type === "article");
  if (!articleSection) return undefined;

  const parsed = validateArticleData(articleSection.data);
  if (!parsed.ok || !parsed.data.series) return undefined;
  return parsed.data.series;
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

  return buildPageMetadata(page, parent);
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

  const series = articleSeriesFromSections(page.sections);
  if (!series) {
    return <SectionRenderer sections={page.sections} />;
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
    return <SectionRenderer sections={page.sections} />;
  }

  const insertAt = seriesNavInsertIndex(page.sections);
  const before = page.sections.slice(0, insertAt);
  const after = page.sections.slice(insertAt);

  return (
    <>
      <SectionRenderer sections={before} />
      <SeriesNav
        seriesName={series.name}
        previous={neighbors.previous}
        next={neighbors.next}
      />
      <SectionRenderer sections={after} />
    </>
  );
}
