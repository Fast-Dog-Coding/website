import { afterEach, describe, expect, it } from "vitest";
import {
  isPageVisible,
  isPublishedForStatus,
  pageStatusWrite,
  visiblePageStatuses,
  visiblePageWhere,
  type PageStatus,
} from "@/lib/page-visibility";

const STATUSES: PageStatus[] = ["draft", "published", "archived"];

const originalVercelEnv = process.env.VERCEL_ENV;

afterEach(() => {
  if (originalVercelEnv === undefined) {
    delete process.env.VERCEL_ENV;
  } else {
    process.env.VERCEL_ENV = originalVercelEnv;
  }
});

function setVercelEnv(value: string | undefined) {
  if (value === undefined) {
    delete process.env.VERCEL_ENV;
  } else {
    process.env.VERCEL_ENV = value;
  }
}

describe("visiblePageStatuses", () => {
  it.each([
    ["production", ["published"]],
    ["preview", ["draft", "published"]],
    ["development", ["draft", "published"]],
    [undefined, ["draft", "published"]],
  ] as const)(
    "returns the visible statuses when VERCEL_ENV is %s",
    (env, expected) => {
      setVercelEnv(env);
      expect(visiblePageStatuses()).toEqual([...expected]);
    },
  );
});

describe("isPageVisible", () => {
  it.each([
    ["production", "draft", false],
    ["production", "published", true],
    ["production", "archived", false],
    ["preview", "draft", true],
    ["preview", "published", true],
    ["preview", "archived", false],
    ["development", "draft", true],
    ["development", "published", true],
    ["development", "archived", false],
    [undefined, "draft", true],
    [undefined, "published", true],
    [undefined, "archived", false],
  ] as const)(
    "when VERCEL_ENV is %s, a top-level %s page is visible=%s",
    (env, status, visible) => {
      setVercelEnv(env);
      expect(isPageVisible({ status, parentSlug: null, parent: null })).toBe(
        visible,
      );
    },
  );

  it("hides a draft page in Production and shows it in Preview", () => {
    const draft = {
      status: "draft" as const,
      parentSlug: null,
      parent: null,
    };

    setVercelEnv("production");
    expect(isPageVisible(draft)).toBe(false);

    setVercelEnv("preview");
    expect(isPageVisible(draft)).toBe(true);
  });

  it("hides an archived page in every environment", () => {
    const archived = {
      status: "archived" as const,
      parentSlug: null,
      parent: null,
    };

    for (const env of ["production", "preview", "development", undefined]) {
      setVercelEnv(env);
      expect(isPageVisible(archived)).toBe(false);
    }
  });

  it("hides a visible child whose parent is hidden", () => {
    setVercelEnv("preview");

    expect(
      isPageVisible({
        status: "published",
        parentSlug: "gallery",
        parent: { status: "archived" },
      }),
    ).toBe(false);

    expect(
      isPageVisible({
        status: "draft",
        parentSlug: "gallery",
        parent: { status: "published" },
      }),
    ).toBe(true);

    setVercelEnv("production");
    expect(
      isPageVisible({
        status: "published",
        parentSlug: "gallery",
        parent: { status: "draft" },
      }),
    ).toBe(false);
  });

  it("hides a child whose parent row is missing", () => {
    setVercelEnv("preview");
    expect(
      isPageVisible({
        status: "published",
        parentSlug: "gallery",
        parent: null,
      }),
    ).toBe(false);
  });
});

describe("visiblePageWhere", () => {
  it("filters Production reads to published pages and visible parents", () => {
    setVercelEnv("production");
    expect(visiblePageWhere()).toEqual({
      status: { in: ["published"] },
      OR: [{ parentSlug: null }, { parent: { status: { in: ["published"] } } }],
    });
  });

  it("includes draft pages outside Production and never includes archived", () => {
    for (const env of ["preview", "development", undefined]) {
      setVercelEnv(env);
      const where = visiblePageWhere();
      expect(where).toEqual({
        status: { in: ["draft", "published"] },
        OR: [
          { parentSlug: null },
          { parent: { status: { in: ["draft", "published"] } } },
        ],
      });
      expect(JSON.stringify(where)).not.toContain("archived");
    }
  });

  it("reads VERCEL_ENV at call time", () => {
    setVercelEnv("preview");
    expect(visiblePageStatuses()).toEqual(["draft", "published"]);
    setVercelEnv("production");
    expect(visiblePageStatuses()).toEqual(["published"]);
  });
});

describe("writer consistency", () => {
  it.each(STATUSES)("maps %s to a consistent isPublished flag", (status) => {
    expect(pageStatusWrite(status)).toEqual({
      status,
      isPublished: status === "published",
    });
    expect(isPublishedForStatus(status)).toBe(status === "published");
  });
});
