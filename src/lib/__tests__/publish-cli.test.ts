import { describe, expect, it, vi } from "vitest";
import { runPublishCli } from "@/lib/publish/cli";
import {
  homePage,
  IDS,
  placement,
  section,
  snapshot,
} from "@/lib/publish/fixtures";
import {
  asPublishQueryResult,
  type PublishQueryClient,
} from "@/lib/publish/snapshot";
import type { PublishSnapshot } from "@/lib/publish/types";
import {
  PRODUCTION_WRITE_BEGIN_SQL,
  PRODUCTION_WRITE_COMMIT_SQL,
  PRODUCTION_WRITE_LOCK_SQL,
  PRODUCTION_WRITE_ROLLBACK_SQL,
  PUBLISH_ADVISORY_LOCK_KEY,
} from "@/lib/publish/write";

const STAGING_URL =
  "postgresql://publisher:secret@staging.example:5432/fdc_staging";
const PRODUCTION_URL =
  "postgresql://publisher:secret@production.example:5432/fdc_production";

function homeHero() {
  return section({
    id: IDS.heroHome,
    slug: "hero-home",
    type: "hero",
    data: { heading: "Home" },
  });
}

function snapshotRows(data: PublishSnapshot) {
  return {
    pages: data.pages.map((page) => ({
      id: page.id,
      slug: page.slug,
      parent_slug: page.parentSlug,
      title: page.title,
      meta_desc: page.metaDesc,
      status: page.status,
      is_nav: page.isNav,
      nav_label: page.navLabel,
      sort_order: page.sortOrder,
      created_at: page.createdAt,
      updated_at: page.updatedAt,
    })),
    sections: data.sections.map((item) => ({
      id: item.id,
      slug: item.slug,
      type: item.type,
      data: item.data,
      created_at: item.createdAt,
      updated_at: item.updatedAt,
    })),
    placements: data.placements.map((item) => ({
      id: item.id,
      page_id: item.pageId,
      section_id: item.sectionId,
      sort_order: item.sortOrder,
      display_hint: item.displayHint,
    })),
    fingerprint: data.fingerprint.map((column, index) => ({
      table_name: column.table,
      column_name: column.column,
      data_type: column.dataType,
      is_nullable: column.nullable ? "YES" : "NO",
      column_default: column.default,
      ordinal_position: index + 1,
    })),
  };
}

function fakeProduction(
  production: PublishSnapshot,
  options: { writeRowCount?: number; failOnWrite?: boolean } = {},
) {
  const queries: Array<{
    text: string;
    params: readonly unknown[] | undefined;
  }> = [];
  const rows = snapshotRows(production);
  const client: PublishQueryClient = {
    async query(text, params) {
      queries.push({ text, params });
      if (text.includes("FROM pages") && text.includes("SELECT")) {
        return asPublishQueryResult({
          rows: rows.pages,
          rowCount: rows.pages.length,
        });
      }
      if (text.includes("FROM sections") && text.includes("SELECT")) {
        return asPublishQueryResult({
          rows: rows.sections,
          rowCount: rows.sections.length,
        });
      }
      if (text.includes("FROM page_sections") && text.includes("SELECT")) {
        return asPublishQueryResult({
          rows: rows.placements,
          rowCount: rows.placements.length,
        });
      }
      if (text.includes("information_schema.columns")) {
        return asPublishQueryResult({
          rows: rows.fingerprint,
          rowCount: rows.fingerprint.length,
        });
      }
      if (
        options.failOnWrite &&
        (text.startsWith("INSERT") ||
          text.startsWith("UPDATE") ||
          text.startsWith("DELETE"))
      ) {
        throw new Error("write failed");
      }
      const writeRowCount = options.writeRowCount ?? 1;
      return asPublishQueryResult({ rows: [], rowCount: writeRowCount });
    },
  };
  const close = vi.fn(async () => undefined);
  return {
    queries,
    close,
    openProductionWrite: vi.fn(async (url: string) => {
      void url;
      return { client, close };
    }),
  };
}

function ioWithSnapshots(
  staging = snapshot({ pages: [homePage()] }),
  production = snapshot({ pages: [homePage()] }),
) {
  const logs: string[] = [];
  const errors: string[] = [];
  const readSnapshot = vi.fn(async (url: string) => {
    if (url === STAGING_URL) return staging;
    if (url === PRODUCTION_URL) return production;
    throw new Error("unexpected url");
  });
  return {
    logs,
    errors,
    readSnapshot,
    io: {
      env: {
        STAGING_DATABASE_URL: STAGING_URL,
        PRODUCTION_DATABASE_URL: PRODUCTION_URL,
        DATABASE_URL: "postgresql://localhost:5432/should-not-be-used",
      },
      readSnapshot,
      log: (message: string) => {
        logs.push(message);
      },
      error: (message: string) => {
        errors.push(message);
      },
    },
  };
}

function writeIo(
  staging: PublishSnapshot,
  production: PublishSnapshot,
  options: {
    writeRowCount?: number;
    failOnWrite?: boolean;
    env?: Record<string, string | undefined>;
    revalidate?: () => Promise<void>;
  } = {},
) {
  const logs: string[] = [];
  const errors: string[] = [];
  const readSnapshot = vi.fn(async (url: string) => {
    if (url === STAGING_URL) return staging;
    throw new Error("dry-run production read should not run on --write");
  });
  const fake = fakeProduction(production, options);
  const revalidate = vi.fn(options.revalidate ?? (async () => undefined));
  return {
    logs,
    errors,
    readSnapshot,
    revalidate,
    fake,
    io: {
      env: {
        STAGING_DATABASE_URL: STAGING_URL,
        PRODUCTION_DATABASE_URL: PRODUCTION_URL,
        REVALIDATION_SECRET: "revalidate-secret",
        DATABASE_URL: "postgresql://localhost:5432/should-not-be-used",
        ...options.env,
      },
      readSnapshot,
      openProductionWrite: fake.openProductionWrite,
      revalidate,
      resolveSiteUrl: () => "https://www.fastdogcoding.com",
      log: (message: string) => {
        logs.push(message);
      },
      error: (message: string) => {
        errors.push(message);
      },
    },
  };
}

function changedWorld() {
  const staging = snapshot({
    pages: [homePage()],
    sections: [homeHero()],
    placements: [
      placement({
        id: IDS.homeHeroPlace,
        pageId: IDS.home,
        sectionId: IDS.heroHome,
      }),
    ],
  });
  const production = snapshot({ pages: [homePage()] });
  return { staging, production };
}

describe("runPublishCli", () => {
  it("defaults to a dry run and ignores --dry-run", async () => {
    const { io, logs, readSnapshot } = ioWithSnapshots();
    const code = await runPublishCli(["--dry-run"], io);
    expect(code).toBe(0);
    expect(readSnapshot).toHaveBeenCalledTimes(2);
    expect(logs.join("\n")).toContain("No changes.");
  });

  it("fails when STAGING_DATABASE_URL is missing and does not fall back", async () => {
    const connect = vi.fn();
    const errors: string[] = [];
    const code = await runPublishCli([], {
      env: {
        DATABASE_URL: STAGING_URL,
        PRODUCTION_DATABASE_URL: PRODUCTION_URL,
      },
      readSnapshot: connect,
      log: () => undefined,
      error: (message) => {
        errors.push(message);
      },
    });
    expect(code).toBe(1);
    expect(errors[0]).toBe("STAGING_DATABASE_URL is not set");
    expect(connect).not.toHaveBeenCalled();
  });

  it("fails when PRODUCTION_DATABASE_URL is missing", async () => {
    const errors: string[] = [];
    const code = await runPublishCli([], {
      env: { STAGING_DATABASE_URL: STAGING_URL },
      readSnapshot: vi.fn(),
      log: () => undefined,
      error: (message) => {
        errors.push(message);
      },
    });
    expect(code).toBe(1);
    expect(errors[0]).toBe("PRODUCTION_DATABASE_URL is not set");
  });

  it("fails when both URLs point at the same host and database", async () => {
    const errors: string[] = [];
    const code = await runPublishCli([], {
      env: {
        STAGING_DATABASE_URL: STAGING_URL,
        PRODUCTION_DATABASE_URL:
          "postgresql://other:secret@staging.example:5432/fdc_staging",
      },
      readSnapshot: vi.fn(),
      log: () => undefined,
      error: (message) => {
        errors.push(message);
      },
    });
    expect(code).toBe(1);
    expect(errors[0]).toBe(
      "STAGING_DATABASE_URL and PRODUCTION_DATABASE_URL point at the same host and database",
    );
  });

  it("prints host and database only, then the plan, and exits 0", async () => {
    const { io, logs, readSnapshot } = ioWithSnapshots();
    const code = await runPublishCli([], io);
    expect(code).toBe(0);
    expect(readSnapshot).toHaveBeenCalledTimes(2);
    expect(logs[0]).toBe("Staging: staging.example/fdc_staging");
    expect(logs[1]).toBe("Production: production.example/fdc_production");
    expect(logs.join("\n")).toContain("No changes.");
    expect(logs.join("\n")).not.toContain("secret");
  });

  it("exits 2 when the plan has refusals", async () => {
    const staging = snapshot({ pages: [homePage()] });
    const production = snapshot({
      pages: [homePage()],
      fingerprint: [
        {
          table: "pages",
          column: "id",
          dataType: "text",
          nullable: false,
          default: null,
        },
      ],
    });
    const { io, logs } = ioWithSnapshots(staging, production);
    const code = await runPublishCli([], io);
    expect(code).toBe(2);
    expect(logs.join("\n")).toContain("schema fingerprint mismatch");
  });

  it("prints JSON when --json is set", async () => {
    const { io, logs } = ioWithSnapshots();
    const code = await runPublishCli(["--json"], io);
    expect(code).toBe(0);
    const jsonLine = logs.find((line) => line.startsWith("{"));
    expect(jsonLine).toBeDefined();
    expect(JSON.parse(jsonLine ?? "{}").refusals).toEqual([]);
  });

  it("rejects --skip-revalidate without --write", async () => {
    const { io, errors, readSnapshot } = ioWithSnapshots();
    const code = await runPublishCli(["--skip-revalidate"], io);
    expect(code).toBe(1);
    expect(errors[0]).toBe("--skip-revalidate requires --write");
    expect(readSnapshot).not.toHaveBeenCalled();
  });
});

describe("runPublishCli --write", () => {
  it("refuses to start when VERCEL is set", async () => {
    const { io, errors, readSnapshot, fake } = writeIo(
      snapshot({ pages: [homePage()] }),
      snapshot({ pages: [homePage()] }),
      { env: { VERCEL: "1" } },
    );
    const code = await runPublishCli(["--write"], io);
    expect(code).toBe(1);
    expect(errors[0]).toBe("Publish never runs from a Vercel deployment");
    expect(readSnapshot).not.toHaveBeenCalled();
    expect(fake.openProductionWrite).not.toHaveBeenCalled();
  });

  it("requires REVALIDATION_SECRET unless --skip-revalidate is set", async () => {
    const missing = writeIo(
      snapshot({ pages: [homePage()] }),
      snapshot({ pages: [homePage()] }),
      { env: { REVALIDATION_SECRET: undefined } },
    );
    const missingCode = await runPublishCli(["--write"], missing.io);
    expect(missingCode).toBe(1);
    expect(missing.errors[0]).toBe("REVALIDATION_SECRET is not set");
    expect(missing.readSnapshot).not.toHaveBeenCalled();

    const skipped = writeIo(
      snapshot({ pages: [homePage()] }),
      snapshot({ pages: [homePage()] }),
      { env: { REVALIDATION_SECRET: undefined } },
    );
    const skippedCode = await runPublishCli(
      ["--write", "--skip-revalidate"],
      skipped.io,
    );
    expect(skippedCode).toBe(0);
    expect(skipped.revalidate).not.toHaveBeenCalled();
  });

  it("begins, locks, reads Production in the transaction, writes, then commits", async () => {
    const { staging, production } = changedWorld();
    const { io, fake, revalidate, logs } = writeIo(staging, production);
    const code = await runPublishCli(["--write"], io);
    expect(code).toBe(0);

    const texts = fake.queries.map((query) => query.text);
    expect(texts[0]).toBe(PRODUCTION_WRITE_BEGIN_SQL);
    expect(texts[1]).toBe(PRODUCTION_WRITE_LOCK_SQL);
    expect(fake.queries[1]?.params).toEqual([
      PUBLISH_ADVISORY_LOCK_KEY.toString(),
    ]);
    const firstSelect = texts.findIndex((text) => text.includes("FROM pages"));
    const firstInsert = texts.findIndex((text) => text.startsWith("INSERT"));
    const commit = texts.lastIndexOf(PRODUCTION_WRITE_COMMIT_SQL);
    expect(firstSelect).toBeGreaterThan(1);
    expect(firstInsert).toBeGreaterThan(firstSelect);
    expect(commit).toBeGreaterThan(firstInsert);
    expect(texts).not.toContain(PRODUCTION_WRITE_ROLLBACK_SQL);
    expect(revalidate).toHaveBeenCalledTimes(1);
    expect(logs).toContain("https://www.fastdogcoding.com");
    expect(fake.close).toHaveBeenCalledTimes(1);
  });

  it("rolls back and skips revalidation when the plan has refusals", async () => {
    const staging = snapshot({ pages: [homePage()] });
    const production = snapshot({
      pages: [homePage()],
      fingerprint: [
        {
          table: "pages",
          column: "id",
          dataType: "text",
          nullable: false,
          default: null,
        },
      ],
    });
    const { io, fake, revalidate } = writeIo(staging, production);
    const code = await runPublishCli(["--write"], io);
    expect(code).toBe(2);
    expect(fake.queries.map((query) => query.text)).toContain(
      PRODUCTION_WRITE_ROLLBACK_SQL,
    );
    expect(fake.queries.map((query) => query.text)).not.toContain(
      PRODUCTION_WRITE_COMMIT_SQL,
    );
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("rolls back, prints Nothing to publish, and skips revalidation when there are no changes", async () => {
    const world = snapshot({ pages: [homePage()] });
    const { io, fake, revalidate, logs } = writeIo(world, world);
    const code = await runPublishCli(["--write"], io);
    expect(code).toBe(0);
    expect(logs).toContain("Nothing to publish.");
    expect(fake.queries.map((query) => query.text)).toContain(
      PRODUCTION_WRITE_ROLLBACK_SQL,
    );
    expect(fake.queries.map((query) => query.text)).not.toContain(
      PRODUCTION_WRITE_COMMIT_SQL,
    );
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("rolls back and skips revalidation when a write fails", async () => {
    const { staging, production } = changedWorld();
    const { io, fake, revalidate, errors } = writeIo(staging, production, {
      failOnWrite: true,
    });
    const code = await runPublishCli(["--write"], io);
    expect(code).toBe(1);
    expect(errors[0]).toBe("write failed");
    expect(fake.queries.map((query) => query.text)).toContain(
      PRODUCTION_WRITE_ROLLBACK_SQL,
    );
    expect(fake.queries.map((query) => query.text)).not.toContain(
      PRODUCTION_WRITE_COMMIT_SQL,
    );
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("revalidates only after COMMIT and exits 3 when revalidation fails", async () => {
    const { staging, production } = changedWorld();
    const order: string[] = [];
    const { io, fake, errors } = writeIo(staging, production, {
      revalidate: async () => {
        order.push("revalidate");
        throw new Error("revalidate failed");
      },
    });
    const wrappedIo = {
      ...io,
      openProductionWrite: async (url: string) => {
        const session = await fake.openProductionWrite(url);
        const inner = session.client.query.bind(session.client);
        session.client.query = async (text, params) => {
          const result = await inner(text, params);
          if (text === PRODUCTION_WRITE_COMMIT_SQL) order.push("commit");
          return asPublishQueryResult(result);
        };
        return session;
      },
    };

    const code = await runPublishCli(["--write"], wrappedIo);
    expect(code).toBe(3);
    expect(order).toEqual(["commit", "revalidate"]);
    expect(errors.join("\n")).toContain("Publish succeeded.");
    expect(errors.join("\n")).toContain("The cache is stale.");
    expect(errors.join("\n")).toContain("npm run revalidate");
  });

  it("skips revalidation after a successful write when --skip-revalidate is set", async () => {
    const { staging, production } = changedWorld();
    const { io, revalidate, fake } = writeIo(staging, production);
    const code = await runPublishCli(["--write", "--skip-revalidate"], io);
    expect(code).toBe(0);
    expect(fake.queries.map((query) => query.text)).toContain(
      PRODUCTION_WRITE_COMMIT_SQL,
    );
    expect(revalidate).not.toHaveBeenCalled();
  });
});
