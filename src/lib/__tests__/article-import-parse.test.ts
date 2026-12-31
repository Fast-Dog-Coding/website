import { describe, expect, it } from "vitest";
import {
  ArticleParseError,
  parseArticleFile,
} from "@/lib/article-import/parse";

function articleFile(
  frontmatter: string,
  body = "Body copy for the article.\n",
): string {
  return `---\n${frontmatter}\n---\n${body}`;
}

const required = `slug: shipping-sdui
summary: How the site renders from the database.
published_at: 2026-12-16`;

describe("parseArticleFile", () => {
  it("fails when frontmatter is missing", () => {
    expect(() => parseArticleFile("# Title\n\nBody\n")).toThrow(
      ArticleParseError,
    );
    expect(() => parseArticleFile("# Title\n\nBody\n")).toThrow(
      "missing frontmatter",
    );
  });

  it("fails on an unknown frontmatter key and names the key", () => {
    expect(() =>
      parseArticleFile(articleFile(`${required}\nreading_minutes: 4`)),
    ).toThrow("unknown frontmatter key: reading_minutes");
  });

  it("fails on a bad slug", () => {
    expect(() =>
      parseArticleFile(
        articleFile(`slug: Shipping_SDUI
summary: Summary
published_at: 2026-12-16`),
      ),
    ).toThrow("invalid slug: Shipping_SDUI");
  });

  it("fails on a reserved slug", () => {
    expect(() =>
      parseArticleFile(
        articleFile(`slug: gallery
summary: Summary
published_at: 2026-12-16`),
      ),
    ).toThrow("reserved slug: gallery");
  });

  it("fails on the writing slug", () => {
    expect(() =>
      parseArticleFile(
        articleFile(`slug: writing
summary: Summary
published_at: 2026-12-16`),
      ),
    ).toThrow("reserved slug: writing");
  });

  it("takes the title from a leading heading", () => {
    const parsed = parseArticleFile(
      articleFile(required, "# Shipping SDUI\n\nBody copy for the article.\n"),
    );
    expect(parsed.title).toBe("Shipping SDUI");
    expect(parsed.body).toBe("Body copy for the article.\n");
  });

  it("takes the title from frontmatter", () => {
    const parsed = parseArticleFile(
      articleFile(`${required}\ntitle: Frontmatter Title`),
    );
    expect(parsed.title).toBe("Frontmatter Title");
    expect(parsed.body).toBe("Body copy for the article.\n");
  });

  it("accepts matching frontmatter and heading titles", () => {
    const parsed = parseArticleFile(
      articleFile(
        `${required}\ntitle: Shipping SDUI`,
        "# Shipping SDUI\n\nBody copy for the article.\n",
      ),
    );
    expect(parsed.title).toBe("Shipping SDUI");
  });

  it("fails when frontmatter and heading titles differ", () => {
    expect(() =>
      parseArticleFile(
        articleFile(
          `${required}\ntitle: Other Title`,
          "# Shipping SDUI\n\nBody copy for the article.\n",
        ),
      ),
    ).toThrow("frontmatter title and heading differ");
  });

  it("fails when neither title source exists", () => {
    expect(() => parseArticleFile(articleFile(required))).toThrow(
      "missing title",
    );
  });

  it("strips the H1 and the blank lines after it", () => {
    const parsed = parseArticleFile(
      articleFile(
        `${required}\ntitle: Shipping SDUI`,
        "# Shipping SDUI\n\n\nBody copy for the article.\n",
      ),
    );
    expect(parsed.body).toBe("Body copy for the article.\n");
  });

  it("keeps an unquoted published_at as a calendar string", () => {
    const parsed = parseArticleFile(
      articleFile(`${required}\ntitle: Shipping SDUI`),
    );
    expect(parsed.article.published_at).toBe("2026-12-16");
  });
});
