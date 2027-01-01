import { describe, expect, it } from "vitest";
import {
  formatSyncDatabaseTargetLine,
  resolveSyncDatabaseUrl,
  sameSyncHostAndDatabase,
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

describe("sameSyncHostAndDatabase", () => {
  it("matches host and database even when ports differ", () => {
    expect(
      sameSyncHostAndDatabase(
        "postgresql://a:x@db.example:5432/fdc",
        "postgresql://b:y@db.example:6543/fdc",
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
