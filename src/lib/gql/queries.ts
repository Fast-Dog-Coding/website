/**
 * GraphQL Client Query Strings
 *
 * Pre-defined queries for use by RSC page components.
 * These are plain strings (not gql tagged templates) — they'll be sent
 * as the `query` field in fetch POST bodies to /api/graphql.
 */

/** Fetch a single page with all its ordered sections */
export const PAGE_QUERY = `
  query Page($slug: String!, $parentSlug: String) {
    page(slug: $slug, parentSlug: $parentSlug) {
      id
      slug
      parentSlug
      title
      metaDesc
      status
      isNav
      navLabel
      sortOrder
      parent {
        slug
        title
        navLabel
      }
      sections {
        id
        slug
        type
        sortOrder
        displayHint
        data
      }
      createdAt
      updatedAt
    }
  }
`;

/**
 * Card-grid projection: visible children with SECTION_SUMMARY_KEYS-filtered
 * section data. Never returns article or prose bodies.
 */
export const PAGES_SUMMARY_QUERY = `
  query PagesSummary($parentSlug: String) {
    pagesSummary(parentSlug: $parentSlug) {
      slug
      parentSlug
      title
      sections {
        type
        data
      }
    }
  }
`;

/** Fetch all nav-visible pages for SiteHeader */
export const NAV_PAGES_QUERY = `
  query NavPages {
    navPages {
      slug
      navLabel
      sortOrder
    }
  }
`;
