/**
 * Estimate reading time from a Markdown body.
 *
 * Words are whitespace-separated. Fenced code blocks are excluded. The
 * result is words / 200, rounded up, with a minimum of 1.
 */

import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import { visit } from "unist-util-visit";
import type { Code, Root } from "mdast";

const WORDS_PER_MINUTE = 200;

function isFencedCode(markdown: string, node: Code): boolean {
  const start = node.position?.start.offset;
  if (start === undefined) return false;
  const fence = markdown.slice(start, start + 3);
  return fence === "```" || fence === "~~~";
}

/** Markdown body with fenced code blocks removed. */
export function withoutFencedCode(markdown: string): string {
  const tree = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .parse(markdown) as Root;
  const ranges: Array<{ start: number; end: number }> = [];

  visit(tree, "code", (node: Code) => {
    if (!isFencedCode(markdown, node)) return;
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) return;
    ranges.push({ start, end });
  });

  ranges.sort((left, right) => right.start - left.start);

  let output = markdown;
  for (const range of ranges) {
    output = `${output.slice(0, range.start)} ${output.slice(range.end)}`;
  }
  return output;
}

/** Count whitespace-separated words, excluding fenced code blocks. */
export function countReadingWords(markdown: string): number {
  const text = withoutFencedCode(markdown).trim();
  if (text === "") return 0;
  return text.split(/\s+/u).length;
}

/** Reading minutes for `markdown`, at least 1. */
export function readingMinutes(markdown: string): number {
  const words = countReadingWords(markdown);
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}
