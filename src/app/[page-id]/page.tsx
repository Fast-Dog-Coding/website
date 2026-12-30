/**
 * Universal Top-Level Page Handler
 *
 * Handles all routes: /gallery, /services, /about, /contact, etc.
 * Source: TDS § 1 — "app/[page-id]/page.tsx"
 *
 * Visibility and canonical redirects run before any streamed output so a
 * missing page can return HTTP 404 and a legacy child URL can return 308.
 */

import { gqlFetch } from "@/lib/gql/fetch";
import { PAGE_QUERY } from "@/lib/gql/queries";
import { buildPageMetadata } from "@/lib/page-metadata";
import { resolveTopLevelPageRoute } from "@/lib/page-routing";
import { SectionRenderer } from "@/_components/SectionRenderer";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata, ResolvingMetadata } from "next";
import type { PageQueryResponse } from "@/types";

export const revalidate = false;

interface PageProps {
  params: Promise<{ "page-id": string }>;
}

export async function generateMetadata(
  { params }: PageProps,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const { "page-id": pageId } = await params;

  const { page } = await gqlFetch<PageQueryResponse>(PAGE_QUERY, {
    slug: pageId,
  });

  if (!page) return {};

  return buildPageMetadata(page, parent);
}

export default async function TopLevelPage({ params }: PageProps) {
  const { "page-id": pageId } = await params;

  const route = await resolveTopLevelPageRoute(pageId);
  if (route.kind === "redirect") {
    permanentRedirect(route.path);
  }
  if (route.kind === "notFound") {
    notFound();
  }

  const { page } = await gqlFetch<PageQueryResponse>(PAGE_QUERY, {
    slug: pageId,
  });

  if (!page) notFound();

  return <SectionRenderer sections={page.sections} />;
}
