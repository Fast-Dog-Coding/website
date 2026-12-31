/**
 * Fixture builders for Publish tests. No database.
 */

import type {
  PageStatus,
  PublishPage,
  PublishPlacement,
  PublishSection,
  PublishSnapshot,
  SchemaColumn,
} from "./types";

export const MATCHING_FINGERPRINT: SchemaColumn[] = [
  {
    table: "pages",
    column: "id",
    dataType: "uuid",
    nullable: false,
    default: "gen_random_uuid()",
  },
  {
    table: "pages",
    column: "slug",
    dataType: "character varying",
    nullable: false,
    default: null,
  },
];

const CREATED = "2026-01-01T00:00:00.000Z";
const UPDATED = "2026-01-02T00:00:00.000Z";

export function page(
  overrides: Partial<PublishPage> & Pick<PublishPage, "id" | "slug">,
): PublishPage {
  return {
    parentSlug: null,
    title: overrides.slug,
    metaDesc: null,
    status: "published",
    isNav: false,
    navLabel: null,
    sortOrder: 0,
    createdAt: CREATED,
    updatedAt: UPDATED,
    ...overrides,
  };
}

export function section(
  overrides: Partial<PublishSection> & Pick<PublishSection, "id">,
): PublishSection {
  return {
    slug: overrides.slug ?? overrides.id,
    type: "prose",
    data: { body: "hello" },
    createdAt: CREATED,
    updatedAt: UPDATED,
    ...overrides,
  };
}

export function placement(
  overrides: Partial<PublishPlacement> &
    Pick<PublishPlacement, "id" | "pageId" | "sectionId">,
): PublishPlacement {
  return {
    sortOrder: 0,
    displayHint: null,
    ...overrides,
  };
}

export function snapshot(
  overrides: Partial<PublishSnapshot> = {},
): PublishSnapshot {
  return {
    pages: [],
    sections: [],
    placements: [],
    fingerprint: MATCHING_FINGERPRINT,
    ...overrides,
  };
}

export const IDS = {
  home: "00000000-0000-4000-8000-000000000001",
  writing: "00000000-0000-4000-8000-000000000002",
  article: "00000000-0000-4000-8000-000000000003",
  gallery: "00000000-0000-4000-8000-000000000004",
  galleryChild: "00000000-0000-4000-8000-000000000005",
  heroHome: "00000000-0000-4000-8000-000000000101",
  cta: "00000000-0000-4000-8000-000000000102",
  writingGrid: "00000000-0000-4000-8000-000000000103",
  articleSection: "00000000-0000-4000-8000-000000000104",
  testimonial: "00000000-0000-4000-8000-000000000105",
  exhibit: "00000000-0000-4000-8000-000000000106",
  galleryHero: "00000000-0000-4000-8000-000000000107",
  homeHeroPlace: "00000000-0000-4000-8000-000000000201",
  homeCtaPlace: "00000000-0000-4000-8000-000000000202",
  homeQuotePlace: "00000000-0000-4000-8000-000000000203",
  writingGridPlace: "00000000-0000-4000-8000-000000000204",
  articlePlace: "00000000-0000-4000-8000-000000000205",
  galleryPlace: "00000000-0000-4000-8000-000000000206",
  exhibitPlace: "00000000-0000-4000-8000-000000000207",
} as const;

export function homePage(
  status: PageStatus = "published",
  overrides: Partial<PublishPage> = {},
): PublishPage {
  return page({
    id: IDS.home,
    slug: "home",
    title: "Home",
    status,
    ...overrides,
  });
}

export function writingPage(
  status: PageStatus = "published",
  overrides: Partial<PublishPage> = {},
): PublishPage {
  return page({
    id: IDS.writing,
    slug: "writing",
    title: "Field Notes",
    status,
    ...overrides,
  });
}

export function articlePage(
  status: PageStatus = "published",
  overrides: Partial<PublishPage> = {},
): PublishPage {
  return page({
    id: IDS.article,
    slug: "ai-that-doesnt-write",
    parentSlug: "writing",
    title: "AI that does not write",
    status,
    ...overrides,
  });
}

export function galleryPage(): PublishPage {
  return page({
    id: IDS.gallery,
    slug: "gallery",
    title: "Gallery",
  });
}
