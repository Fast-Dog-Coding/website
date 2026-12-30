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
import type {
  BlockContent,
  DefinitionContent,
  Link,
  PhrasingContent,
  Root,
  RootContent,
  Text,
} from "mdast";

const OPENING_DOUBLE = "\u201C";
const CLOSING_DOUBLE = "\u201D";
const OPENING_SINGLE = "\u2018";
const CLOSING_SINGLE = "\u2019";

const PHRASING_CONTAINERS = new Set(["link", "emphasis", "strong", "delete"]);

export interface QuoteConversion {
  text: string;
  changed: number;
}

export interface QuoteBoundaryContext {
  before?: string;
  after?: string;
}

function isWordChar(char: string | undefined): boolean {
  return char !== undefined && /[\p{L}\p{N}]/u.test(char);
}

function isOpeningContext(prev: string | undefined): boolean {
  if (prev === undefined) return true;
  if (/\s/u.test(prev)) return true;
  return "([{<\u2014\u2013\u201C\u2018\u00AB".includes(prev);
}

function boundaryChar(
  value: string | undefined,
  edge: "first" | "last",
): string | undefined {
  if (value === undefined || value.length === 0) return undefined;
  return edge === "first" ? value[0] : value[value.length - 1];
}

/**
 * Convert straight quotes in a plain string. Curly quotes already present
 * are not counted and are not rewritten.
 *
 * `before` and `after` supply the nearest visible characters outside
 * `input`, used when a quote sits at the start or end of the string.
 */
export function convertStraightQuotes(
  input: string,
  context: QuoteBoundaryContext = {},
): QuoteConversion {
  let changed = 0;
  let output = "";
  const before = boundaryChar(context.before, "last");
  const after = boundaryChar(context.after, "first");

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    const prev = index > 0 ? input[index - 1] : before;
    const next = index + 1 < input.length ? input[index + 1] : after;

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

interface VisiblePiece {
  node: Text | { type: "inlineCode"; value: string };
  value: string;
  skipQuotes: boolean;
}

function collectVisible(
  nodes: PhrasingContent[],
  skipQuotes: boolean,
  pieces: VisiblePiece[],
): void {
  for (const node of nodes) {
    if (node.type === "text") {
      pieces.push({ node, value: node.value, skipQuotes });
      continue;
    }
    if (node.type === "inlineCode") {
      pieces.push({ node, value: node.value, skipQuotes: true });
      continue;
    }
    if (PHRASING_CONTAINERS.has(node.type) && "children" in node) {
      const nestedSkip =
        skipQuotes || (node.type === "link" && isAutolink(node));
      collectVisible(node.children, nestedSkip, pieces);
    }
  }
}

function nearestVisible(
  pieces: VisiblePiece[],
  index: number,
  direction: -1 | 1,
): string | undefined {
  for (
    let cursor = index + direction;
    cursor >= 0 && cursor < pieces.length;
    cursor += direction
  ) {
    const value = pieces[cursor]?.value ?? "";
    if (value.length === 0) continue;
    return direction === -1 ? value[value.length - 1] : value[0];
  }
  return undefined;
}

function isQuoteBlock(
  node: Root | RootContent | BlockContent | DefinitionContent,
): node is Extract<
  RootContent | BlockContent | DefinitionContent,
  { type: "paragraph" | "heading" | "tableCell" }
> {
  return (
    node.type === "paragraph" ||
    node.type === "heading" ||
    node.type === "tableCell"
  );
}

function convertBlockQuotes(
  markdown: string,
  phrasing: PhrasingContent[],
  replacements: Array<{ start: number; end: number; text: string }>,
): number {
  const pieces: VisiblePiece[] = [];
  collectVisible(phrasing, false, pieces);
  let changed = 0;

  for (let index = 0; index < pieces.length; index += 1) {
    const piece = pieces[index];
    if (!piece || piece.node.type !== "text" || piece.skipQuotes) continue;

    const start = piece.node.position?.start.offset;
    const end = piece.node.position?.end.offset;
    if (start === undefined || end === undefined) continue;

    const source = markdown.slice(start, end);
    const converted = convertStraightQuotes(source, {
      before: nearestVisible(pieces, index, -1),
      after: nearestVisible(pieces, index, 1),
    });
    if (converted.changed === 0) continue;

    replacements.push({ start, end, text: converted.text });
    changed += converted.changed;
  }

  return changed;
}

function walkBlocks(
  markdown: string,
  node: Root | RootContent | BlockContent | DefinitionContent,
  replacements: Array<{ start: number; end: number; text: string }>,
): number {
  if (isQuoteBlock(node)) {
    return convertBlockQuotes(markdown, node.children, replacements);
  }

  if (!("children" in node)) return 0;

  let changed = 0;
  for (const child of node.children) {
    changed += walkBlocks(
      markdown,
      child as RootContent | BlockContent | DefinitionContent,
      replacements,
    );
  }
  return changed;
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
  const changed = walkBlocks(markdown, tree, replacements);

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
