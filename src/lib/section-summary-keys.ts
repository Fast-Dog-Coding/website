/**
 * Keys each section type may carry in a page summary.
 *
 * Summaries follow "least necessary data": only the fields a card or list
 * needs. Types not listed here contribute an empty `data` object. Article
 * and prose bodies are never included.
 */

export const SECTION_SUMMARY_KEYS = {
  exhibit: ["title", "lede"],
  article: ["title", "summary", "published_at", "updated_at", "series"],
  prose: [],
} as const satisfies Record<string, readonly string[]>;

export type SectionSummaryType = keyof typeof SECTION_SUMMARY_KEYS;

/**
 * Pick only the summary-allowed keys for a section type.
 * Unknown types and types with an empty allow-list yield `{}`.
 */
export function summarizeSectionData(
  type: string,
  data: Record<string, unknown>,
): Record<string, unknown> {
  const keys = SECTION_SUMMARY_KEYS[type as SectionSummaryType];
  if (!keys || keys.length === 0) {
    return {};
  }

  const summary: Record<string, unknown> = {};
  for (const key of keys) {
    if (Object.hasOwn(data, key)) {
      summary[key] = data[key];
    }
  }
  return summary;
}
