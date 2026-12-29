/**
 * Home Page
 *
 * Fetches the 'home' page record and renders its sections.
 * Source: TDS § 1 — "app/page.tsx fetches slug='home'"
 */

import { gqlFetch } from "@/lib/gql/fetch";
import { PAGE_QUERY } from "@/lib/gql/queries";
import { buildPageMetadata } from "@/lib/page-metadata";
import { SectionRenderer } from "@/_components/SectionRenderer";
import { notFound } from "next/navigation";
import type { Metadata, ResolvingMetadata } from "next";
import type { PageQueryResponse } from "@/types";

// Fully static after first render; revalidated on-demand via /api/revalidate
export const revalidate = false;

export async function generateMetadata(
  _props: unknown,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const { page } = await gqlFetch<PageQueryResponse>(PAGE_QUERY, {
    slug: "home",
  });

  if (!page) return {};

  return buildPageMetadata(page, parent);
}

export default async function HomePage() {
  const { page } = await gqlFetch<PageQueryResponse>(PAGE_QUERY, {
    slug: "home",
  });

  if (!page) notFound();

  return <SectionRenderer sections={page.sections} />;
}
