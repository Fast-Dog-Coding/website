import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { visiblePageWhere } from "@/lib/page-visibility";
import { publishedSitemapEntries } from "@/lib/sitemap-entries";

/**
 * Next caches sitemap handlers unless they opt into dynamic rendering.
 * Read visible pages on each request so an exhibit archived by resume
 * sync leaves the sitemap without a rebuild. `revalidatePath("/sitemap.xml")`
 * still runs after sync for any copy a CDN already stored.
 */
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://fastdogcoding.com";

  const pages = await prisma.page.findMany({
    where: visiblePageWhere(),
    select: {
      slug: true,
      parentSlug: true,
      updatedAt: true,
      status: true,
      parent: {
        select: { status: true },
      },
    },
  });

  return publishedSitemapEntries(pages, baseUrl);
}
