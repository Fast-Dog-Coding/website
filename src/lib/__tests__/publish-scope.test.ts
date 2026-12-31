import { describe, expect, it } from "vitest";
import {
  articlePage,
  galleryPage,
  homePage,
  IDS,
  page,
  placement,
  section,
  snapshot,
  writingPage,
} from "@/lib/publish/fixtures";
import {
  isPublishOwnedPage,
  isResumeOwnedSection,
  PUBLISH_NAMED_PAGE_SLUGS,
} from "@/lib/publish/scope";

describe("Publish scope", () => {
  it("exports home as a named Publish page", () => {
    expect(PUBLISH_NAMED_PAGE_SLUGS).toEqual(["home"]);
  });

  it("owns writing, writing descendants, and home", () => {
    const pages = [
      homePage(),
      writingPage(),
      articlePage(),
      galleryPage(),
      page({
        id: IDS.galleryChild,
        slug: "fast-dog",
        parentSlug: "gallery",
      }),
    ];
    expect(isPublishOwnedPage(homePage(), pages)).toBe(true);
    expect(isPublishOwnedPage(writingPage(), pages)).toBe(true);
    expect(isPublishOwnedPage(articlePage(), pages)).toBe(true);
    expect(isPublishOwnedPage(galleryPage(), pages)).toBe(false);
  });

  it("treats exhibit and testimonial types as resume-owned", () => {
    const empty = snapshot();
    expect(
      isResumeOwnedSection(
        section({ id: IDS.testimonial, type: "testimonial" }),
        empty,
        empty,
      ),
    ).toBe(true);
    expect(
      isResumeOwnedSection(
        section({ id: IDS.exhibit, type: "exhibit" }),
        empty,
        empty,
      ),
    ).toBe(true);
    expect(
      isResumeOwnedSection(section({ id: IDS.cta, type: "cta" }), empty, empty),
    ).toBe(false);
  });

  it("treats a section placed on a gallery child as resume-owned", () => {
    const world = snapshot({
      pages: [
        galleryPage(),
        page({
          id: IDS.galleryChild,
          slug: "fast-dog",
          parentSlug: "gallery",
        }),
      ],
      sections: [
        section({ id: IDS.exhibit, slug: "exhibit-fast-dog", type: "prose" }),
      ],
      placements: [
        placement({
          id: IDS.exhibitPlace,
          pageId: IDS.galleryChild,
          sectionId: IDS.exhibit,
        }),
      ],
    });
    const gallerySection = world.sections[0];
    expect(gallerySection).toBeDefined();
    if (!gallerySection) return;
    expect(isResumeOwnedSection(gallerySection, world, snapshot())).toBe(true);
  });
});
