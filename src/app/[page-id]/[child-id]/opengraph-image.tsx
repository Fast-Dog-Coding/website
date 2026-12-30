/**
 * Child-page Open Graph image for Field Notes articles and gallery exhibits.
 *
 * Fetches with PAGE_QUERY so a hidden or unknown page 404s the same way the
 * child route does. Cached with the child page (`revalidate = false`) and
 * refreshed by the whole-site `revalidatePath("/", "layout")` call.
 */

import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import { OgChildPanel } from "@/_components/og/OgChildPanel";
import {
  OG_IMAGE_CONTENT_TYPE,
  OG_IMAGE_SIZE,
  OgFrame,
} from "@/_components/og/OgFrame";
import { gqlFetch } from "@/lib/gql/fetch";
import { PAGE_QUERY } from "@/lib/gql/queries";
import { chooseOgImageContent } from "@/lib/og-image-content";
import { pageTitleForMetadata } from "@/lib/page-metadata";
import type { PageQueryResponse, PageRecord } from "@/types";

export const revalidate = false;
export const size = OG_IMAGE_SIZE;
export const contentType = OG_IMAGE_CONTENT_TYPE;

interface ChildImageParams {
  "page-id": string;
  "child-id": string;
}

async function loadVisibleChildPage(
  pageId: string,
  childId: string,
): Promise<PageRecord> {
  const { page } = await gqlFetch<PageQueryResponse>(PAGE_QUERY, {
    slug: childId,
    parentSlug: pageId,
  });

  if (!page) notFound();
  return page;
}

export async function generateImageMetadata({
  params,
}: {
  params: Promise<ChildImageParams> | ChildImageParams;
}) {
  const { "page-id": pageId, "child-id": childId } = await params;
  const page = await loadVisibleChildPage(pageId, childId);

  return [
    {
      id: "og",
      alt: pageTitleForMetadata(page.title),
      size,
      contentType,
    },
  ];
}

export default async function ChildOpenGraphImage({
  params,
}: {
  params: Promise<ChildImageParams>;
  id: Promise<string | number>;
}) {
  const { "page-id": pageId, "child-id": childId } = await params;
  const page = await loadVisibleChildPage(pageId, childId);
  const content = chooseOgImageContent(page);

  return new ImageResponse(
    (
      <OgFrame>
        <OgChildPanel content={content} />
      </OgFrame>
    ),
    { ...size },
  );
}
