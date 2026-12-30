import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_SITE_URL,
  siteBaseUrl,
  stripTrailingSlashes,
} from "@/lib/site-url";

const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

afterEach(() => {
  if (originalSiteUrl === undefined) {
    delete process.env.NEXT_PUBLIC_SITE_URL;
  } else {
    process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
  }
});

describe("stripTrailingSlashes", () => {
  it("removes one or more trailing slashes and trims whitespace", () => {
    expect(stripTrailingSlashes("https://www.fastdogcoding.com/")).toBe(
      "https://www.fastdogcoding.com",
    );
    expect(stripTrailingSlashes("https://www.fastdogcoding.com///")).toBe(
      "https://www.fastdogcoding.com",
    );
    expect(stripTrailingSlashes("  https://example.com/path/  ")).toBe(
      "https://example.com/path",
    );
  });
});

describe("siteBaseUrl", () => {
  it("defaults to the canonical www host", () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(siteBaseUrl()).toBe(DEFAULT_SITE_URL);
    expect(siteBaseUrl()).toBe("https://www.fastdogcoding.com");
  });

  it("normalizes NEXT_PUBLIC_SITE_URL by stripping trailing slashes", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://preview.example.com/";
    expect(siteBaseUrl()).toBe("https://preview.example.com");
  });

  it("treats a blank NEXT_PUBLIC_SITE_URL as unset", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "   ";
    expect(siteBaseUrl()).toBe(DEFAULT_SITE_URL);
  });
});
