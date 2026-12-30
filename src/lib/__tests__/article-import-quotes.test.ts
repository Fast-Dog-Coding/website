import { describe, expect, it } from "vitest";
import {
  convertMarkdownQuotes,
  convertStraightQuotes,
} from "@/lib/article-import/quotes";

describe("convertStraightQuotes", () => {
  it("converts double and single pairs", () => {
    expect(convertStraightQuotes(`Say "hello" and 'goodbye'.`)).toEqual({
      text: "Say \u201Chello\u201D and \u2018goodbye\u2019.",
      changed: 4,
    });
  });

  it("converts apostrophes inside and at the end of words", () => {
    expect(convertStraightQuotes("don't stop, Grant's notes, dogs'")).toEqual({
      text: "don\u2019t stop, Grant\u2019s notes, dogs\u2019",
      changed: 3,
    });
  });

  it("leaves already-curly text unchanged", () => {
    const input = "Say \u201Chello\u201D and don\u2019t stop.";
    expect(convertStraightQuotes(input)).toEqual({ text: input, changed: 0 });
  });

  it("uses boundary context for a quote at the start or end of the string", () => {
    expect(convertStraightQuotes('"', { before: "i" })).toEqual({
      text: "\u201D",
      changed: 1,
    });
    expect(convertStraightQuotes("'s", { before: "m" })).toEqual({
      text: "\u2019s",
      changed: 1,
    });
    expect(convertStraightQuotes('"quoted"', { before: undefined })).toEqual({
      text: "\u201Cquoted\u201D",
      changed: 2,
    });
  });
});

describe("convertMarkdownQuotes", () => {
  it("leaves quotes inside inline code untouched", () => {
    const input = 'Use `"quoted"` in code and say "hello".';
    expect(convertMarkdownQuotes(input)).toEqual({
      text: 'Use `"quoted"` in code and say \u201Chello\u201D.',
      changed: 2,
    });
  });

  it("leaves quotes inside fenced code untouched", () => {
    const input = 'Say "hello".\n\n```\nconst x = "keep";\n```\n';
    expect(convertMarkdownQuotes(input).text).toBe(
      'Say \u201Chello\u201D.\n\n```\nconst x = "keep";\n```\n',
    );
  });

  it("leaves quotes in link URLs untouched", () => {
    const input = '[docs](https://example.com/search?q="sdui") and "go".';
    expect(convertMarkdownQuotes(input).text).toBe(
      '[docs](https://example.com/search?q="sdui") and \u201Cgo\u201D.',
    );
  });

  it("leaves quotes in autolinks untouched", () => {
    const input = '<https://example.com/search?q="sdui"> and "go".';
    expect(convertMarkdownQuotes(input).text).toBe(
      '<https://example.com/search?q="sdui"> and \u201Cgo\u201D.',
    );
  });

  it("closes a quote that follows inline code", () => {
    expect(convertMarkdownQuotes('use `npm ci`" here').text).toBe(
      "use `npm ci`\u201D here",
    );
  });

  it("closes a quote that follows emphasis", () => {
    expect(convertMarkdownQuotes('"**bold**"').text).toBe(
      "\u201C**bold**\u201D",
    );
  });

  it("keeps an opening quote inside emphasis", () => {
    expect(convertMarkdownQuotes('**"quoted"**').text).toBe(
      "**\u201Cquoted\u201D**",
    );
  });

  it("treats an apostrophe after a link as a closing single quote", () => {
    expect(convertMarkdownQuotes("[link text](https://x.y)'s").text).toBe(
      "[link text](https://x.y)\u2019s",
    );
  });

  it("treats an apostrophe after inline code as a closing single quote", () => {
    expect(convertMarkdownQuotes("`npm`'s").text).toBe("`npm`\u2019s");
  });

  it("wraps a link's text in curly quotes", () => {
    expect(convertMarkdownQuotes('"[docs](https://x.y)"').text).toBe(
      "\u201C[docs](https://x.y)\u201D",
    );
  });

  it("closes a quote at the end of a paragraph after a link", () => {
    expect(convertMarkdownQuotes('See [docs](https://x.y)"').text).toBe(
      "See [docs](https://x.y)\u201D",
    );
  });
});
