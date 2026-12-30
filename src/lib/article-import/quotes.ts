/**
 * Convert straight quotes to curly quotes.
 *
 * Straight `"` and `'` become `“ ” ‘ ’`. An apostrophe inside or at the end
 * of a word becomes `’`. Already-curly text is left unchanged.
 *
 * Markdown bodies rewrite only `text` nodes, using the original source
 * offsets so code, URLs, and link destinations stay byte-for-byte.
 */

import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import { visit } from "unist-util-visit";
import type { Link, Parents, PhrasingContent, Root, Text } from "mdast";

const OPENING_DOUBLE = "\u201C";
const CLOSING_DOUBLE = "\u201D";
const OPENING_SINGLE = "\u2018";
const CLOSING_SINGLE = "\u2019";

export interface QuoteConversion {
  text: string;
  changed: number;
}

function isWordChar(char: string | undefined): boolean {
  return char !== undefined && /[\p{L}\p{N}]/u.test(char);
}

function isOpeningContext(prev: string | undefined): boolean {
  if (prev === undefined) return true;
  if (/\s/u.test(prev)) return true;
  return "([{<\u2014\u2013\u201C\u2018\u00AB".includes(prev);
}

/**
 * Convert straight quotes in a plain string. Curly quotes already present
 * are not counted and are not rewritten.
 */
export function convertStraightQuotes(input: string): QuoteConversion {
  let changed = 0;
  let output = "";

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    const prev = index > 0 ? input[index - 1] : undefined;
    const next = index + 1 < input.length ? input[index + 1] : undefined;

    if (char === '"') {
      output += isOpeningContext(prev) ? OPENING_DOUBLE : CLOSING_DOUBLE;
      changed += 1;
      continue;
    }

    if (char === "'") {
      if (isWordChar(prev)) {
        output += CLOSING_SINGLE;
      } else if (
        isOpeningContext(prev) &&
        next !== undefined &&
        !/\s/u.test(next)
      ) {
        output += OPENING_SINGLE;
      } else {
        output += CLOSING_SINGLE;
      }
      changed += 1;
      continue;
    }

    output += char;
  }

  return { text: output, changed };
}

function phrasingText(nodes: PhrasingContent[]): string {
  let text = "";
  for (const node of nodes) {
    if (node.type === "text" || node.type === "inlineCode") {
      text += node.value;
    } else if ("children" in node) {
      text += phrasingText(node.children);
    }
  }
  return text;
}

function isAutolink(node: Link): boolean {
  const text = phrasingText(node.children);
  return (
    node.url === text ||
    node.url === `mailto:${text}` ||
    node.url === `http://${text}` ||
    node.url === `https://${text}`
  );
}

function isInsideAutolink(parent: Parents | undefined): boolean {
  return parent?.type === "link" && isAutolink(parent);
}

/**
 * Convert straight quotes in Markdown text nodes. Fenced code, inline code,
 * link destinations, and autolinks are left unchanged.
 */
export function convertMarkdownQuotes(markdown: string): QuoteConversion {
  const tree = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .parse(markdown) as Root;
  const replacements: Array<{ start: number; end: number; text: string }> = [];
  let changed = 0;

  visit(tree, "text", (node: Text, _index, parent) => {
    if (isInsideAutolink(parent)) return;
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) return;

    const source = markdown.slice(start, end);
    const converted = convertStraightQuotes(source);
    if (converted.changed === 0) return;

    replacements.push({ start, end, text: converted.text });
    changed += converted.changed;
  });

  replacements.sort((left, right) => right.start - left.start);

  let output = markdown;
  for (const replacement of replacements) {
    output =
      output.slice(0, replacement.start) +
      replacement.text +
      output.slice(replacement.end);
  }

  return { text: output, changed };
}
