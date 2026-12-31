/**
 * Shared Field Notes card body for writing_grid and writing_teaser.
 */

import { formatCalendarDate, seriesLabel } from "@/lib/article-data";
import type { WritingCard } from "@/lib/writing-list";

export function WritingCardItem({ card }: { card: WritingCard }) {
  return (
    <div className="flex flex-col gap-4">
      {card.series && (
        <p className="text-sm text-secondary">
          {card.series.name} · {seriesLabel(card.series)}
        </p>
      )}
      <h3 className="text-2xl font-semibold text-primary">{card.title}</h3>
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
  );
}
