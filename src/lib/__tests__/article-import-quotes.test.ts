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
});
