import { describe, expect, it } from "vitest";
import {
  countReadingWords,
  readingMinutes,
} from "@/lib/article-import/reading-time";

describe("readingMinutes", () => {
  it("excludes fenced code blocks from the word count", () => {
    const markdown = `One two three four five.

\`\`\`
ignored words inside the fence do not count toward reading time at all
\`\`\`
`;
    expect(countReadingWords(markdown)).toBe(5);
    expect(readingMinutes(markdown)).toBe(1);
  });

  it("rounds up and never returns less than 1", () => {
    expect(readingMinutes("")).toBe(1);
    expect(readingMinutes("only a few words")).toBe(1);
    const words = Array.from({ length: 201 }, (_, index) => `w${index}`).join(
      " ",
    );
    expect(readingMinutes(words)).toBe(2);
  });
});
