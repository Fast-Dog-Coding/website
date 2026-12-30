import type { MetadataRoute } from "next";
import { PAGE_ORDER_BY } from "@/lib/page-order";
import { prisma } from "@/lib/prisma";
import { visiblePageWhere } from "@/lib/page-visibility";
import { publishedSitemapEntries } from "@/lib/sitemap-entries";
import { siteBaseUrl } from "@/lib/site-url";

/**
 * Next caches sitemap handlers unless they opt into dynamic rendering.
 * Read visible pages on each request so an exhibit archived by resume
 * sync leaves the sitemap without a rebuild. `revalidatePath("/sitemap.xml")`
 * still runs after sync for any copy a CDN already stored.
 */
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = await prisma.page.findMany({
    where: visiblePageWhere(),
    orderBy: [...PAGE_ORDER_BY],
    select: {
      slug: true,
      parentSlug: true,
      updatedAt: true,
      status: true,
      parent: {
        select: { status: true },
      },
      // Article dates only — never prose or other section bodies.
      pageSections: {
        where: {
          section: { type: "article" },
        },
        select: {
          section: {
            select: { data: true },
          },
        },
      },
    },
  });

  return publishedSitemapEntries(
    pages.map(({ pageSections, ...page }) => ({
      ...page,
      ...(pageSections[0] ? { articleData: pageSections[0].section.data } : {}),
    })),
    siteBaseUrl(),
  );
}
