import { describe, expect, it, vi } from "vitest";
import { runImportCli } from "@/lib/article-import/cli";
import type {
  ArticleImportDb,
  ImportPlan,
  ImportSnapshot,
} from "@/lib/article-import/types";

const FILE = `---
slug: shipping-sdui
title: Shipping SDUI
summary: How the site renders from the database.
published_at: 2026-12-16
---

Body copy for the article.
`;

const LOCAL_URL =
  "postgresql://importer:secret@localhost:5432/fdc_website?sslmode=disable";

function emptySnapshot(): ImportSnapshot {
  return {
    writingPage: null,
    articlePage: null,
    ctaDefault: {
      slug: "cta-default",
      type: "cta",
      data: { heading: "Let's Connect" },
    },
    sections: [
      {
        slug: "cta-default",
        type: "cta",
        data: { heading: "Let's Connect" },
      },
    ],
    placements: [],
    siblingArticles: [],
  };
}

function fakeDb(): ArticleImportDb & {
  writes: ImportPlan[];
} {
  const writes: ImportPlan[] = [];
  return {
    writes,
    loadSnapshot: async () => emptySnapshot(),
    applyPlan: async (plan) => {
      writes.push(plan);
    },
  };
}

describe("runImportCli guards", () => {
  it("fails when --target is missing", async () => {
    const connect = vi.fn();
    const errors: string[] = [];
    const code = await runImportCli(["article.md"], {
      env: { IMPORT_DATABASE_URL: LOCAL_URL },
      connect,
      log: () => undefined,
      error: (message) => {
        errors.push(message);
      },
    });
    expect(code).toBe(1);
    expect(errors[0]).toBe("missing --target");
    expect(connect).not.toHaveBeenCalled();
  });

  it("fails when IMPORT_DATABASE_URL is missing", async () => {
    const connect = vi.fn();
    const errors: string[] = [];
    const code = await runImportCli(["article.md", "--target", "staging"], {
      env: { DATABASE_URL: LOCAL_URL },
      connect,
      log: () => undefined,
      error: (message) => {
        errors.push(message);
      },
    });
    expect(code).toBe(1);
    expect(errors[0]).toBe("IMPORT_DATABASE_URL is not set");
    expect(connect).not.toHaveBeenCalled();
  });

  it("refuses a production write without --yes-production before connecting", async () => {
    const connect = vi.fn();
    const errors: string[] = [];
    const code = await runImportCli(
      ["article.md", "--target", "production", "--write"],
      {
        env: { IMPORT_DATABASE_URL: LOCAL_URL },
        connect,
        log: () => undefined,
        error: (message) => {
          errors.push(message);
        },
      },
    );
    expect(code).toBe(1);
    expect(errors[0]).toBe(
      "refusing to write to production without --yes-production",
    );
    expect(connect).not.toHaveBeenCalled();
  });

  it("performs no writes on a dry run", async () => {
    const db = fakeDb();
    const logs: string[] = [];
    const code = await runImportCli(["article.md", "--target", "staging"], {
      env: { IMPORT_DATABASE_URL: LOCAL_URL },
      readFile: () => FILE,
      connect: async () => ({
        db,
        close: async () => undefined,
      }),
      log: (message) => {
        logs.push(message);
      },
      error: (message) => {
        throw new Error(message);
      },
    });
    expect(code).toBe(0);
    expect(db.writes).toHaveLength(0);
    expect(logs.join("\n")).toContain("Target: staging");
    expect(logs.join("\n")).toContain("Database host: localhost");
    expect(logs.join("\n")).not.toContain("secret");
    expect(logs.join("\n")).toContain("Dry run: no rows written.");
    expect(logs.join("\n")).toContain("Would write");
  });
});
