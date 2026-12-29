/**
 * GraphQL Type Definitions
 * Source: Technical Design Spec § 2
 *
 * Architecture: M:N reusable sections.
 * Pages compose sections via page_sections join table.
 * Sections are standalone content atoms.
 */

export const typeDefs = `#graphql
  scalar JSON
  scalar DateTime

  enum PageStatus {
    draft
    published
    archived
  }

  type Page {
    id:          ID!
    slug:        String!
    parentSlug:  String
    title:       String!
    metaDesc:    String
    status:      PageStatus!
    isNav:       Boolean!
    navLabel:    String
    sortOrder:   Int!
    sections:    [Section!]!
    createdAt:   DateTime!
    updatedAt:   DateTime!
  }

  type Section {
    id:          ID!
    slug:        String
    type:        String!
    sortOrder:   Int!
    displayHint: String
    data:        JSON!
    createdAt:   DateTime!
    updatedAt:   DateTime!
  }

  type NavPage {
    slug:      String!
    navLabel:  String!
    sortOrder: Int!
  }

  """Card-grid projection: page fields plus section data filtered by SECTION_SUMMARY_KEYS"""
  type PageSummary {
    id:         ID!
    slug:       String!
    parentSlug: String
    title:      String!
    sortOrder:  Int!
    sections:   [SectionSummary!]!
  }

  """Placed section with only summary-allowed data keys (never article/prose bodies)"""
  type SectionSummary {
    type: String!
    data: JSON!
  }

  type Query {
    """Fetch a single page with all its sections (ordered by sort_order)"""
    page(slug: String!, parentSlug: String): Page

    """Fetch all child pages of a parent (e.g., all gallery projects)"""
    pages(parentSlug: String): [Page!]!

    """Fetch visible child pages with summary-only section data for card grids"""
    pagesSummary(parentSlug: String): [PageSummary!]!

    """Fetch all nav-visible pages for SiteHeader"""
    navPages: [NavPage!]!
  }
`;
