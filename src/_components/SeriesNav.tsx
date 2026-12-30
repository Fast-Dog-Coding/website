/**
 * Previous/next links between visible articles in the same series.
 * Rendered by the child page route immediately before the first CTA.
 */

import Link from "next/link";
import type { SeriesLink } from "@/lib/series-nav";

const LINK_CLASS =
  "text-sm text-accent underline-offset-4 transition-colors duration-150 hover:text-accent-hover hover:underline";

export function SeriesNav({
  seriesName,
  previous,
  next,
}: {
  seriesName: string;
  previous?: SeriesLink;
  next?: SeriesLink;
}) {
  if (!previous && !next) return null;

  return (
    <nav aria-label="Series navigation" className="w-full pb-8 md:pb-10">
      <div className="container mx-auto max-w-3xl border-t border-border px-4 pt-8">
        <p className="text-sm text-secondary">{seriesName}</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
          {previous ? (
            <Link href={previous.href} className={LINK_CLASS}>
              ← Part {previous.part}: {previous.title}
            </Link>
          ) : (
            <span className="hidden sm:block" />
          )}
          {next ? (
            <Link href={next.href} className={`${LINK_CLASS} sm:text-right`}>
              Part {next.part}: {next.title} →
            </Link>
          ) : null}
        </div>
      </div>
    </nav>
  );
}
