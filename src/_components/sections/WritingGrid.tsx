/**
 * WritingGrid
 *
 * Server Component that fetches Field Notes child pages and renders a grid of
 * article cards. Card fields come from the `article` summary on each child.
 */

import { WritingCardItem } from "@/_components/sections/WritingCardItem";
import { Card } from "@/_components/ui/Card";
import { gqlFetch } from "@/lib/gql/fetch";
import { PAGES_SUMMARY_QUERY } from "@/lib/gql/queries";
import { writingCards } from "@/lib/writing-list";
import type { PagesSummaryQueryResponse } from "@/types";

export async function WritingGrid({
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
    console.warn(`[WritingGrid] Invalid writing_grid section data: ${reason}.`);
    return null;
  }

  const { pagesSummary } = await gqlFetch<PagesSummaryQueryResponse>(
    PAGES_SUMMARY_QUERY,
    {
      parentSlug,
    },
  );

  const limit = typeof data.limit === "number" ? data.limit : undefined;
  const cards = writingCards(pagesSummary || [], limit);

  if (cards.length === 0) {
    return null;
  }

  return (
    <section className="w-full py-16 md:py-24 bg-surface border-y border-border">
      <div className="container mx-auto max-w-7xl px-4">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          {cards.map((card) => (
            <Card key={card.href} href={card.href}>
              <WritingCardItem card={card} />
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
