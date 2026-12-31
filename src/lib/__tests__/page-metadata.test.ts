import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Metadata, ResolvingMetadata } from "next";

const mockGqlFetch = vi.fn();

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/gql/fetch", () => ({
  gqlFetch: (...args: unknown[]) => mockGqlFetch(...args),
}));
vi.mock("@/_components/SectionRenderer", () => ({
  SectionRenderer: () => null,
}));
vi.mock("@/_components/SiteHeader", () => ({ SiteHeader: () => null }));
vi.mock("@/_components/SiteFooter", () => ({ SiteFooter: () => null }));
vi.mock("next/font/google", () => ({
  Geist: () => ({ variable: "" }),
  Geist_Mono: () => ({ variable: "" }),
}));

import { metadata as layoutMetadata } from "@/app/layout";
import { generateMetadata as homeMetadata } from "@/app/page";
import { generateMetadata as topLevelMetadata } from "@/app/[page-id]/page";
import { generateMetadata as childMetadata } from "@/app/[page-id]/[child-id]/page";
import {
  buildPageMetadata,
  pageTitleForMetadata,
  parentPageLabel,
  SITE_NAME,
} from "@/lib/page-metadata";
import { SITE_OWNER_NAME } from "@/lib/site-copy";
import type { ArticleData } from "@/types";

const siteImage = { url: "https://www.fastdogcoding.com/opengraph-image" };
const twitterImage = {
  url: "https://www.fastdogcoding.com/opengraph-image?twitter",
};
const parent = Promise.resolve({
  openGraph: { images: [siteImage] },
  twitter: { images: [twitterImage], site: "@FastDogCoding" },
}) as unknown as ResolvingMetadata;

const samplePage = {
  title: "Sample Note",
  metaDesc: "A Field Notes article.",
  slug: "sample-note",
  parentSlug: "writing",
};

const baseArticle: ArticleData = {
  title: "Sample Note",
  summary: "A short summary.",
  published_at: "2026-03-15",
};

/** The document title Next renders for a child route segment. */
function documentTitle(metadata: Metadata): string {
  const { template } = layoutMetadata.title as { template: string };
  return template.replace("%s", String(metadata.title));
}

function childRoute(slug: string) {
  return childMetadata(
    { params: Promise.resolve({ "page-id": "gallery", "child-id": slug }) },
    parent,
  );
}

describe("buildPageMetadata", () => {
  it("keeps type website and carries images when no article is passed", async () => {
    const metadata = await buildPageMetadata(samplePage, parent);

    expect(metadata.openGraph).toMatchObject({
      type: "website",
      locale: "en_US",
      siteName: SITE_NAME,
      url: "/writing/sample-note",
      title: "Sample Note",
      description: "A Field Notes article.",
      images: [siteImage],
    });
    expect(metadata.openGraph).not.toHaveProperty("publishedTime");
    expect(metadata.openGraph).not.toHaveProperty("modifiedTime");
    expect(metadata.openGraph).not.toHaveProperty("authors");
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      title: "Sample Note",
      description: "A Field Notes article.",
      images: [twitterImage],
      site: "@FastDogCoding",
    });
  });

  it("sets article Open Graph fields with the default author", async () => {
    const metadata = await buildPageMetadata(samplePage, parent, {
      article: { ...baseArticle, updated_at: "2026-04-01" },
    });

    expect(metadata.openGraph).toMatchObject({
      type: "article",
      publishedTime: "2026-03-15",
      modifiedTime: "2026-04-01",
      authors: [SITE_OWNER_NAME],
      images: [siteImage],
    });
    expect(metadata.twitter).toMatchObject({
      site: "@FastDogCoding",
      images: [twitterImage],
    });
  });

  it("lists article authors when present", async () => {
    const metadata = await buildPageMetadata(samplePage, parent, {
      article: {
        ...baseArticle,
        authors: [
          { name: "Ada Lovelace" },
          { name: "Grace Hopper", url: "https://example.com/grace" },
        ],
      },
    });

    expect(metadata.openGraph).toMatchObject({
      type: "article",
      publishedTime: "2026-03-15",
      authors: ["Ada Lovelace", "Grace Hopper"],
    });
    expect(metadata.openGraph).not.toHaveProperty("modifiedTime");
  });

  it("defaults authors when the article lists none", async () => {
    const metadata = await buildPageMetadata(samplePage, parent, {
      article: { ...baseArticle, authors: [] },
    });

    expect(metadata.openGraph).toMatchObject({
      type: "article",
      authors: [SITE_OWNER_NAME],
    });
    expect(metadata.openGraph).not.toHaveProperty("modifiedTime");
  });

  it("omits copied parent images when skipCopiedImages is set", async () => {
    const metadata = await buildPageMetadata(samplePage, parent, {
      skipCopiedImages: true,
    });

    expect(metadata.openGraph).not.toHaveProperty("images");
    expect(metadata.twitter).not.toHaveProperty("images");
    expect(metadata.twitter).toMatchObject({ site: "@FastDogCoding" });
  });

  it("omits modifiedTime when updated_at is absent", async () => {
    const metadata = await buildPageMetadata(samplePage, parent, {
      article: baseArticle,
    });

    expect(metadata.openGraph).toMatchObject({
      type: "article",
      publishedTime: "2026-03-15",
    });
    expect(metadata.openGraph).not.toHaveProperty("modifiedTime");
  });
});

describe("pageTitleForMetadata", () => {
  it("leaves titles that do not end with the site name unchanged", () => {
    expect(
      pageTitleForMetadata("HomeSalesOne — Enterprise Home Sales Automation"),
    ).toBe("HomeSalesOne — Enterprise Home Sales Automation");
    expect(
      pageTitleForMetadata("Fast Dog Coding — Principal-Level Architecture"),
    ).toBe("Fast Dog Coding — Principal-Level Architecture");
    expect(pageTitleForMetadata("Showcases")).toBe("Showcases");
  });

  it("strips a trailing site-name suffix so the layout template does not double it", () => {
    expect(pageTitleForMetadata("Resume Master — Fast Dog Coding")).toBe(
      "Resume Master",
    );
    expect(pageTitleForMetadata("Candidate Brief — Fast Dog Coding")).toBe(
      "Candidate Brief",
    );
    expect(pageTitleForMetadata(`About | ${SITE_NAME}`)).toBe("About");
    expect(pageTitleForMetadata(`Services - ${SITE_NAME}`)).toBe("Services");
  });
});

describe("parentPageLabel", () => {
  it("prefers a non-empty nav label", () => {
    expect(
      parentPageLabel({
        navLabel: "Field Notes",
        title: "Writing — Fast Dog Coding",
      }),
    ).toBe("Field Notes");
    expect(
      parentPageLabel({
        navLabel: "  Gallery  ",
        title: "Showcases",
      }),
    ).toBe("Gallery");
  });

  it("falls back to the title with the site-name suffix stripped", () => {
    expect(
      parentPageLabel({
        navLabel: null,
        title: "Showcases — Fast Dog Coding",
      }),
    ).toBe("Showcases");
    expect(
      parentPageLabel({
        navLabel: "   ",
        title: `About | ${SITE_NAME}`,
      }),
    ).toBe("About");
  });
});

describe("route metadata", () => {
  beforeEach(() => {
    mockGqlFetch.mockReset();
  });

  it("sets home canonical and Open Graph from the home page", async () => {
    const title = "Fast Dog Coding — Principal-Level Architecture";
    mockGqlFetch.mockResolvedValue({
      page: {
        title,
        metaDesc: "Home description.",
        slug: "home",
        parentSlug: null,
      },
    });

    const metadata = await homeMetadata({}, parent);

    expect(metadata.title).toBe(title);
    expect(metadata.description).toBe("Home description.");
    expect(metadata.alternates).toEqual({ canonical: "/" });
    expect(metadata.openGraph).toMatchObject({
      type: "website",
      url: "/",
      title,
      description: "Home description.",
      siteName: SITE_NAME,
      images: [siteImage],
    });
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      title,
      description: "Home description.",
      images: [twitterImage],
      site: "@FastDogCoding",
    });
    expect(metadata.twitter).not.toHaveProperty("creator");
  });

  it("sets top-level canonical and Open Graph without doubling the site name", async () => {
    mockGqlFetch.mockResolvedValue({
      page: {
        title: "Showcases",
        metaDesc: "Gallery description.",
        slug: "gallery",
        parentSlug: null,
      },
    });

    const metadata = await topLevelMetadata(
      { params: Promise.resolve({ "page-id": "gallery" }) },
      parent,
    );

    expect(documentTitle(metadata)).toBe("Showcases | Fast Dog Coding");
    expect(metadata.alternates).toEqual({ canonical: "/gallery" });
    expect(metadata.openGraph).toMatchObject({
      type: "website",
      url: "/gallery",
      title: "Showcases",
      description: "Gallery description.",
      images: [siteImage],
    });
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      title: "Showcases",
      description: "Gallery description.",
      images: [twitterImage],
      site: "@FastDogCoding",
    });
  });

  it("sets child canonical and Open Graph without doubling the site name", async () => {
    const title = "HomeSalesOne — Enterprise Home Sales Automation";
    mockGqlFetch.mockResolvedValue({
      page: {
        title,
        metaDesc: "Exhibit description.",
        slug: "homesalesone",
        parentSlug: "gallery",
        sections: [],
      },
    });

    const metadata = await childRoute("homesalesone");

    expect(documentTitle(metadata)).toBe(
      "HomeSalesOne — Enterprise Home Sales Automation | Fast Dog Coding",
    );
    expect(metadata.alternates).toEqual({
      canonical: "/gallery/homesalesone",
    });
    expect(metadata.openGraph).toMatchObject({
      type: "website",
      url: "/gallery/homesalesone",
      title,
      description: "Exhibit description.",
    });
    expect(metadata.openGraph).not.toHaveProperty("images");
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      title,
      description: "Exhibit description.",
      site: "@FastDogCoding",
    });
    expect(metadata.twitter).not.toHaveProperty("images");
  });

  it("sets article Open Graph from a valid article section on the child page", async () => {
    mockGqlFetch.mockResolvedValue({
      page: {
        title: "Sample Note",
        metaDesc: "A Field Notes article.",
        slug: "sample-note",
        parentSlug: "writing",
        sections: [
          {
            id: "sec-1",
            slug: null,
            type: "article",
            sortOrder: 0,
            displayHint: null,
            data: {
              title: "Sample Note",
              summary: "A short summary.",
              published_at: "2026-03-15",
              updated_at: "2026-04-01",
            },
            createdAt: new Date("2026-01-01"),
            updatedAt: new Date("2026-01-01"),
          },
        ],
      },
    });

    const metadata = await childRoute("sample-note");

    expect(metadata.alternates).toEqual({
      canonical: "/writing/sample-note",
    });
    expect(metadata.openGraph).toMatchObject({
      type: "article",
      publishedTime: "2026-03-15",
      modifiedTime: "2026-04-01",
      authors: [SITE_OWNER_NAME],
    });
    expect(metadata.openGraph).not.toHaveProperty("images");
    expect(metadata.twitter).toMatchObject({
      site: "@FastDogCoding",
    });
    expect(metadata.twitter).not.toHaveProperty("images");
  });

  it("keeps the site-wide image on a top-level page and omits it on a child page", async () => {
    mockGqlFetch.mockResolvedValueOnce({
      page: {
        title: "Showcases",
        metaDesc: "Gallery description.",
        slug: "gallery",
        parentSlug: null,
      },
    });

    const topLevel = await topLevelMetadata(
      { params: Promise.resolve({ "page-id": "gallery" }) },
      parent,
    );

    mockGqlFetch.mockResolvedValueOnce({
      page: {
        title: "HomeSalesOne — Enterprise Home Sales Automation",
        metaDesc: "Exhibit description.",
        slug: "homesalesone",
        parentSlug: "gallery",
        sections: [],
      },
    });

    const child = await childRoute("homesalesone");

    expect(topLevel.openGraph).toMatchObject({ images: [siteImage] });
    expect(topLevel.twitter).toMatchObject({ images: [twitterImage] });
    expect(child.openGraph).not.toHaveProperty("images");
    expect(child.twitter).not.toHaveProperty("images");
  });

  it("keeps website Open Graph when article section data is invalid", async () => {
    mockGqlFetch.mockResolvedValue({
      page: {
        title: "Broken Note",
        metaDesc: "Missing required fields.",
        slug: "broken-note",
        parentSlug: "writing",
        sections: [
          {
            id: "sec-1",
            slug: null,
            type: "article",
            sortOrder: 0,
            displayHint: null,
            data: { title: "Broken Note" },
            createdAt: new Date("2026-01-01"),
            updatedAt: new Date("2026-01-01"),
          },
        ],
      },
    });

    const metadata = await childRoute("broken-note");

    expect(metadata.openGraph).toMatchObject({ type: "website" });
    expect(metadata.openGraph).not.toHaveProperty("publishedTime");
  });

  it("does not double a site-name suffix stored in the title", async () => {
    mockGqlFetch.mockResolvedValue({
      page: {
        title: "Resume Master — Fast Dog Coding",
        metaDesc: "Resume Master description.",
        slug: "resume-master",
        parentSlug: "gallery",
        sections: [],
      },
    });

    const metadata = await childRoute("resume-master");

    expect(documentTitle(metadata)).toBe("Resume Master | Fast Dog Coding");
    expect(metadata.openGraph).toMatchObject({ title: "Resume Master" });
    expect(metadata.twitter).toMatchObject({
      title: "Resume Master",
      description: "Resume Master description.",
    });
  });

  it("falls back to Open Graph images when the parent has no Twitter images", async () => {
    mockGqlFetch.mockResolvedValue({
      page: {
        title: "About",
        metaDesc: "About description.",
        slug: "about",
        parentSlug: null,
      },
    });

    const metadata = await topLevelMetadata(
      { params: Promise.resolve({ "page-id": "about" }) },
      Promise.resolve({
        openGraph: { images: [siteImage] },
      }) as unknown as ResolvingMetadata,
    );

    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      title: "About",
      description: "About description.",
      images: [siteImage],
    });
    expect(metadata.twitter).not.toHaveProperty("creator");
    expect(metadata.twitter?.site).toBeUndefined();
  });

  it("inherits twitter:site from the root layout metadata", async () => {
    expect(layoutMetadata.twitter).toMatchObject({
      site: "@FastDogCoding",
    });
    expect(layoutMetadata.twitter).not.toHaveProperty("creator");
  });

  it("returns no metadata for a missing page", async () => {
    mockGqlFetch.mockResolvedValue({ page: null });
    await expect(childRoute("missing")).resolves.toEqual({});
  });
});
