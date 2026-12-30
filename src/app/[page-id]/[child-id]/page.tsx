/**
 * Universal Child Page Handler
 *
 * Handles nested routes: /gallery/[project], etc.
 * Source: TDS § 1 — "app/[page-id]/[child-id]/page.tsx"
 *
 * Visibility and canonical redirects run before any streamed output so a
 * missing page can return HTTP 404 and a wrong-parent URL can return 308.
 */

import { gqlFetch } from "@/lib/gql/fetch";
import { PAGE_QUERY } from "@/lib/gql/queries";
import { buildPageMetadata } from "@/lib/page-metadata";
import { resolveChildPageRoute } from "@/lib/page-routing";
import { SectionRenderer } from "@/_components/SectionRenderer";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata, ResolvingMetadata } from "next";
import type { PageQueryResponse } from "@/types";

export const revalidate = false;

interface ChildPageProps {
  params: Promise<{ "page-id": string; "child-id": string }>;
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

  return <SectionRenderer sections={page.sections} />;
}
