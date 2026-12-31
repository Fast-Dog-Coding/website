import { afterEach, describe, expect, it } from "vitest";
import {
  buildBreadcrumbJsonLd,
  serializeJsonLd,
} from "@/lib/breadcrumb-jsonld";
import { DEFAULT_SITE_URL } from "@/lib/site-url";

const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

afterEach(() => {
  if (originalSiteUrl === undefined) {
    delete process.env.NEXT_PUBLIC_SITE_URL;
  } else {
    process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
  }
});

describe("buildBreadcrumbJsonLd", () => {
  it("builds Home → parent → page with absolute URLs and bare-origin home", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;

    const jsonLd = buildBreadcrumbJsonLd({
      parentLabel: "Field Notes",
      parentPath: "/writing",
      pageTitle: "Routing",
      pagePath: "/writing/routing",
    });

    expect(jsonLd).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: DEFAULT_SITE_URL,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Field Notes",
          item: `${DEFAULT_SITE_URL}/writing`,
        },
        {
          "@type": "ListItem",
          position: 3,
          name: "Routing",
          item: `${DEFAULT_SITE_URL}/writing/routing`,
        },
      ],
    });
    expect(jsonLd.itemListElement[0]?.item).not.toMatch(/\/$/);
  });

  it("uses NEXT_PUBLIC_SITE_URL when set", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://preview.example.com/";

    const jsonLd = buildBreadcrumbJsonLd({
      parentLabel: "Gallery",
      parentPath: "/gallery",
      pageTitle: "HomesalesONE",
      pagePath: "/gallery/homesalesone",
    });

    expect(jsonLd.itemListElement.map((item) => item.item)).toEqual([
      "https://preview.example.com",
      "https://preview.example.com/gallery",
      "https://preview.example.com/gallery/homesalesone",
    ]);
  });
});

describe("serializeJsonLd", () => {
  it("escapes < as \\u003c", () => {
    const serialized = serializeJsonLd({
      name: "A <script> title",
    });

    expect(serialized).toBe('{"name":"A \\u003cscript> title"}');
    expect(serialized).not.toContain("<");
  });
});
