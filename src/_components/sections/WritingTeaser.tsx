/**
 * WritingTeaser
 *
 * Home teaser of featured Field Notes articles. Card fields come from the
 * `article` summary on each child of `parent_slug`.
 */

import Link from "next/link";
import { WritingCardItem } from "@/_components/sections/WritingCardItem";
import { Card } from "@/_components/ui/Card";
import { gqlFetch } from "@/lib/gql/fetch";
import { PAGES_SUMMARY_QUERY } from "@/lib/gql/queries";
import { featuredWritingCards } from "@/lib/writing-list";
import type { PagesSummaryQueryResponse } from "@/types";

export async function WritingTeaser({
  data,
}: {
  data: Record<string, unknown>;
  displayHint?: string | null;
}) {
  const parentSlug = data.parent_slug;
  if (typeof parentSlug !== "string") {
    const reason =
      parentSlug === undefined
        ? "missing parent_slug"
        : "parent_slug is not a string";
    console.warn(
      `[WritingTeaser] Invalid writing_teaser section data: ${reason}.`,
    );
    return null;
  }

  const { pagesSummary } = await gqlFetch<PagesSummaryQueryResponse>(
    PAGES_SUMMARY_QUERY,
    {
      parentSlug,
    },
  );

  const cards = featuredWritingCards(pagesSummary || []);
  if (cards.length === 0) {
    return null;
  }

  const heading =
    typeof data.heading === "string" && data.heading.trim() !== ""
      ? data.heading
      : "Field Notes";

  return (
    <section className="w-full py-16 md:py-24 bg-surface border-y border-border">
      <div className="container mx-auto max-w-7xl px-4">
        <h2 className="text-4xl font-bold tracking-tight text-primary">
          {heading}
        </h2>
        <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => (
            <Card key={card.href} href={card.href}>
              <WritingCardItem card={card} />
            </Card>
          ))}
        </div>
        <p className="mt-8">
          <Link
            href={`/${parentSlug}`}
            className="text-sm font-medium text-accent underline-offset-4 transition-colors duration-150 hover:text-accent-hover hover:underline"
          >
            View all Field Notes
          </Link>
        </p>
      </div>
    </section>
  );
}
