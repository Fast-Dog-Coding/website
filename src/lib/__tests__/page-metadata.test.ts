import { describe, expect, it } from "vitest";
import {
  buildPageMetadata,
  pageTitleForMetadata,
  SITE_NAME,
} from "@/lib/page-metadata";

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

describe("buildPageMetadata", () => {
  it("sets home canonical and Open Graph from the home page", () => {
    const metadata = buildPageMetadata({
      title: "Fast Dog Coding — Principal-Level Architecture",
      metaDesc: "Home description.",
      slug: "home",
      parentSlug: null,
    });

    expect(metadata.title).toBe(
      "Fast Dog Coding — Principal-Level Architecture",
    );
    expect(metadata.description).toBe("Home description.");
    expect(metadata.alternates).toEqual({ canonical: "/" });
    expect(metadata.openGraph).toMatchObject({
      type: "website",
      url: "/",
      title: "Fast Dog Coding — Principal-Level Architecture",
      description: "Home description.",
      siteName: SITE_NAME,
    });
  });

  it("sets top-level canonical and Open Graph without doubling the site name", () => {
    const metadata = buildPageMetadata({
      title: "Showcases",
      metaDesc: "Gallery description.",
      slug: "gallery",
      parentSlug: null,
    });

    expect(metadata.title).toBe("Showcases");
    expect(metadata.alternates).toEqual({ canonical: "/gallery" });
    expect(metadata.openGraph).toMatchObject({
      type: "website",
      url: "/gallery",
      title: "Showcases",
      description: "Gallery description.",
    });
  });

  it("sets child canonical and Open Graph and strips a stored site-name suffix", () => {
    const metadata = buildPageMetadata({
      title: "HomeSalesOne — Enterprise Home Sales Automation",
      metaDesc: "Exhibit description.",
      slug: "homesalesone",
      parentSlug: "gallery",
    });

    expect(metadata.title).toBe(
      "HomeSalesOne — Enterprise Home Sales Automation",
    );
    expect(metadata.alternates).toEqual({
      canonical: "/gallery/homesalesone",
    });
    expect(metadata.openGraph).toMatchObject({
      type: "website",
      url: "/gallery/homesalesone",
      title: "HomeSalesOne — Enterprise Home Sales Automation",
      description: "Exhibit description.",
    });

    const withSuffix = buildPageMetadata({
      title: "Resume Master — Fast Dog Coding",
      metaDesc: "Resume Master description.",
      slug: "resume-master",
      parentSlug: "gallery",
    });
    expect(withSuffix.title).toBe("Resume Master");
    expect(withSuffix.openGraph).toMatchObject({
      title: "Resume Master",
      url: "/gallery/resume-master",
    });
  });
});
