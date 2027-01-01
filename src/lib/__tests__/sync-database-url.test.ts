import { describe, expect, it } from "vitest";
import {
  formatSyncDatabaseTargetLine,
  normalizeSyncHost,
  resolveSyncDatabaseUrl,
  sameSyncHostAndDatabase,
  syncUrlMatchesProductionDatabase,
} from "@/lib/sync-database-url";

describe("resolveSyncDatabaseUrl", () => {
  it("prefers SYNC_DATABASE_URL over unpooled and pooled URLs", () => {
    expect(
      resolveSyncDatabaseUrl({
        SYNC_DATABASE_URL: "postgresql://localhost:5432/staging",
        DATABASE_URL_UNPOOLED: "postgresql://localhost:5432/unpooled",
        DATABASE_URL: "postgresql://localhost:5432/pooled",
      }),
    ).toBe("postgresql://localhost:5432/staging");
  });

  it("falls back to DATABASE_URL_UNPOOLED then DATABASE_URL", () => {
    expect(
      resolveSyncDatabaseUrl({
        DATABASE_URL_UNPOOLED: "postgresql://localhost:5432/unpooled",
        DATABASE_URL: "postgresql://localhost:5432/pooled",
      }),
    ).toBe("postgresql://localhost:5432/unpooled");

    expect(
      resolveSyncDatabaseUrl({
        DATABASE_URL: "postgresql://localhost:5432/pooled",
      }),
    ).toBe("postgresql://localhost:5432/pooled");
  });

  it("ignores blank values", () => {
    expect(
      resolveSyncDatabaseUrl({
        SYNC_DATABASE_URL: "   ",
        DATABASE_URL_UNPOOLED: "",
        DATABASE_URL: "postgresql://localhost:5432/pooled",
      }),
    ).toBe("postgresql://localhost:5432/pooled");
  });

  it("returns undefined when no URL is set", () => {
    expect(resolveSyncDatabaseUrl({})).toBeUndefined();
  });
});

describe("formatSyncDatabaseTargetLine", () => {
  it("prints host and database name only", () => {
    expect(
      formatSyncDatabaseTargetLine(
        "postgresql://sync:secret@staging.example:5432/fdc_staging?sslmode=require",
      ),
    ).toBe("staging.example/fdc_staging");
  });

  it("returns null for an unparseable URL", () => {
    expect(formatSyncDatabaseTargetLine("not-a-url")).toBeNull();
  });
});

describe("normalizeSyncHost", () => {
  it("removes a -pooler suffix from the first DNS label", () => {
    expect(
      normalizeSyncHost("ep-abc-pooler.c-8.us-east-1.aws.neon.tech"),
    ).toBe("ep-abc.c-8.us-east-1.aws.neon.tech");
  });

  it("lowercases and leaves non-pooler hosts unchanged", () => {
    expect(normalizeSyncHost("EP-ABC.C-8.US-EAST-1.AWS.NEON.TECH")).toBe(
      "ep-abc.c-8.us-east-1.aws.neon.tech",
    );
  });
});

describe("sameSyncHostAndDatabase", () => {
  it("matches host and database even when ports differ", () => {
    expect(
      sameSyncHostAndDatabase(
        "postgresql://a:x@db.example:5432/fdc",
        "postgresql://b:y@db.example:6543/fdc",
      ),
    ).toBe(true);
  });

  it("matches Neon pooled and direct hosts for the same database", () => {
    expect(
      sameSyncHostAndDatabase(
        "postgresql://u:p@ep-abc-pooler.c-8.us-east-1.aws.neon.tech/fdc_production",
        "postgresql://u:p@ep-abc.c-8.us-east-1.aws.neon.tech/fdc_production",
      ),
    ).toBe(true);
  });

  it("does not match different databases on the same host", () => {
    expect(
      sameSyncHostAndDatabase(
        "postgresql://localhost:5432/staging",
        "postgresql://localhost:5432/production",
      ),
    ).toBe(false);
  });
});

describe("syncUrlMatchesProductionDatabase", () => {
  const syncUrl =
    "postgresql://sync:s@ep-abc.c-8.us-east-1.aws.neon.tech/fdc_production";

  it("matches DATABASE_URL after pooler normalisation", () => {
    expect(
      syncUrlMatchesProductionDatabase(syncUrl, {
        DATABASE_URL:
          "postgresql://app:p@ep-abc-pooler.c-8.us-east-1.aws.neon.tech/fdc_production",
      }),
    ).toBe(true);
  });

  it("matches DATABASE_URL_UNPOOLED", () => {
    expect(
      syncUrlMatchesProductionDatabase(syncUrl, {
        DATABASE_URL_UNPOOLED:
          "postgresql://app:p@ep-abc.c-8.us-east-1.aws.neon.tech/fdc_production",
      }),
    ).toBe(true);
  });

  it("matches POSTGRES_URL_NON_POOLING", () => {
    expect(
      syncUrlMatchesProductionDatabase(syncUrl, {
        POSTGRES_URL_NON_POOLING:
          "postgresql://app:p@ep-abc.c-8.us-east-1.aws.neon.tech/fdc_production",
      }),
    ).toBe(true);
  });

  it("ignores unset Production URLs and different databases", () => {
    expect(
      syncUrlMatchesProductionDatabase(syncUrl, {
        DATABASE_URL:
          "postgresql://app:p@ep-other-pooler.c-8.us-east-1.aws.neon.tech/fdc_staging",
        DATABASE_URL_UNPOOLED: "   ",
      }),
    ).toBe(false);
  });
});
