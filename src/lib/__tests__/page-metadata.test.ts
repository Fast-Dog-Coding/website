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
import { pageTitleForMetadata, SITE_NAME } from "@/lib/page-metadata";

const siteImage = { url: "https://www.fastdogcoding.com/opengraph-image" };
const twitterImage = {
  url: "https://www.fastdogcoding.com/opengraph-image?twitter",
};
const parent = Promise.resolve({
  openGraph: { images: [siteImage] },
  twitter: { images: [twitterImage], site: "@FastDogCoding" },
}) as unknown as ResolvingMetadata;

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
      images: [siteImage],
    });
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      title,
      description: "Exhibit description.",
      images: [twitterImage],
      site: "@FastDogCoding",
    });
  });

  it("does not double a site-name suffix stored in the title", async () => {
    mockGqlFetch.mockResolvedValue({
      page: {
        title: "Resume Master — Fast Dog Coding",
        metaDesc: "Resume Master description.",
        slug: "resume-master",
        parentSlug: "gallery",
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
