/**
 * BreadcrumbList JSON-LD for nested (child) pages.
 *
 * Absolute URLs use `siteBaseUrl` plus canonical paths so they match
 * sitemap and metadata canonicals. Home is the bare origin (no trailing
 * slash). Serialize with `serializeJsonLd` before embedding in a script
 * tag so `<` becomes `\u003c`.
 */

import { siteBaseUrl } from "@/lib/site-url";

export interface BreadcrumbListItem {
  "@type": "ListItem";
  position: number;
  name: string;
  item: string;
}

export interface BreadcrumbListJsonLd {
  "@context": "https://schema.org";
  "@type": "BreadcrumbList";
  itemListElement: BreadcrumbListItem[];
}

export interface BreadcrumbJsonLdInput {
  parentLabel: string;
  parentPath: string;
  pageTitle: string;
  pagePath: string;
}

/** Absolute URL for a canonical path; home (`/`) is the bare origin. */
function absoluteCanonicalUrl(path: string): string {
  const base = siteBaseUrl();
  if (path === "/") return base;
  return `${base}${path}`;
}

/**
 * Three-item BreadcrumbList: Home → parent list → current page.
 */
export function buildBreadcrumbJsonLd(
  input: BreadcrumbJsonLdInput,
): BreadcrumbListJsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: absoluteCanonicalUrl("/"),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: input.parentLabel,
        item: absoluteCanonicalUrl(input.parentPath),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: input.pageTitle,
        item: absoluteCanonicalUrl(input.pagePath),
      },
    ],
  };
}

/**
 * JSON string safe for an inline `application/ld+json` script tag.
 * Escapes `<` as `\u003c` per the Next.js JSON-LD guide.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
