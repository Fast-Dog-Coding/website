/**
 * Keys each section type may carry in a page summary.
 *
 * Summaries follow "least necessary data": only the fields a card or list
 * needs. Types not listed here contribute an empty `data` object. Article
 * and prose bodies are never included.
 */

export const SECTION_SUMMARY_KEYS = {
  exhibit: ["title", "lede"],
  article: [
    "title",
    "summary",
    "published_at",
    "updated_at",
    "series",
    "is_featured",
  ],
  prose: [],
} as const satisfies Record<string, readonly string[]>;

/**
 * Pick only the summary-allowed keys for a section type.
 * Unknown types, empty allow-lists, and non-object data yield `{}`.
 */
export function summarizeSectionData(
  type: string,
  data: unknown,
): Record<string, unknown> {
  if (!Object.hasOwn(SECTION_SUMMARY_KEYS, type)) {
    return {};
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return {};
  }

  const keys: readonly string[] =
    SECTION_SUMMARY_KEYS[type as keyof typeof SECTION_SUMMARY_KEYS];
  const source = data as Record<string, unknown>;
  const summary: Record<string, unknown> = {};
  for (const key of keys) {
    if (Object.hasOwn(source, key)) {
      summary[key] = source[key];
    }
  }
  return summary;
}
