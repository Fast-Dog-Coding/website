/**
 * WritingGrid
 *
 * Server Component that fetches Field Notes child pages and renders a grid of
 * article cards. Card fields come from the `article` summary on each child.
 */

import { Card } from "@/_components/ui/Card";
import { formatCalendarDate, seriesLabel } from "@/lib/article-data";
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
              <div className="flex flex-col gap-4">
                {card.series && (
                  <p className="text-sm text-secondary">
                    {card.series.name} · {seriesLabel(card.series)}
                  </p>
                )}
                <h3 className="text-2xl font-semibold text-primary">
                  {card.title}
                </h3>
                <p className="text-base text-secondary">{card.summary}</p>
                <p className="text-sm text-secondary">
                  <time dateTime={card.published_at}>
                    {formatCalendarDate(card.published_at)}
                  </time>
                  {card.updated_at && (
                    <>
                      {" · Updated "}
                      <time dateTime={card.updated_at}>
                        {formatCalendarDate(card.updated_at)}
                      </time>
                    </>
                  )}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
