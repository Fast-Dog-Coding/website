import dns from "node:dns";
import net from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ALLOW_NON_EMPTY_LOCAL_SEED,
  assertSeedDatabaseAllowed,
  assertSeedHostAllowed,
  isTruthyEnvFlag,
  resolveSeedConnectionString,
} from "./seed-database-guard";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("resolveSeedConnectionString", () => {
  it("prefers DATABASE_URL_UNPOOLED over DATABASE_URL", () => {
    expect(
      resolveSeedConnectionString({
        DATABASE_URL_UNPOOLED: "postgresql://127.0.0.1/unpooled",
        DATABASE_URL: "postgresql://127.0.0.1/pooled",
      }),
    ).toEqual({
      name: "DATABASE_URL_UNPOOLED",
      value: "postgresql://127.0.0.1/unpooled",
    });
  });

  it("falls back to DATABASE_URL when unpooled is empty", () => {
    expect(
      resolveSeedConnectionString({
        DATABASE_URL_UNPOOLED: "",
        DATABASE_URL: "postgresql://localhost/db",
      }),
    ).toEqual({
      name: "DATABASE_URL",
      value: "postgresql://localhost/db",
    });
  });

  it("returns undefined when both are unset or empty", () => {
    expect(resolveSeedConnectionString({})).toBeUndefined();
    expect(
      resolveSeedConnectionString({
        DATABASE_URL_UNPOOLED: "",
        DATABASE_URL: "",
      }),
    ).toBeUndefined();
  });
});

describe("isTruthyEnvFlag", () => {
  it("treats unset, empty, 0, and false as off", () => {
    expect(isTruthyEnvFlag(undefined)).toBe(false);
    expect(isTruthyEnvFlag("")).toBe(false);
    expect(isTruthyEnvFlag("  ")).toBe(false);
    expect(isTruthyEnvFlag("0")).toBe(false);
    expect(isTruthyEnvFlag("false")).toBe(false);
    expect(isTruthyEnvFlag("FALSE")).toBe(false);
  });

  it("treats other non-empty values as on", () => {
    expect(isTruthyEnvFlag("1")).toBe(true);
    expect(isTruthyEnvFlag("true")).toBe(true);
    expect(isTruthyEnvFlag("yes")).toBe(true);
  });
});

describe("assertSeedHostAllowed", () => {
  it("throws for a non-loopback host without needing a page count", () => {
    const connect = vi.spyOn(net.Socket.prototype, "connect");
    const lookup = vi.spyOn(dns, "lookup");
    const lookupPromise = vi.spyOn(dns.promises, "lookup");

    expect(() =>
      assertSeedHostAllowed({
        DATABASE_URL: "postgresql://user:s3cret@example.invalid/db",
      }),
    ).toThrow(
      "Seed refused: DATABASE_URL host example.invalid is not a local database.",
    );

    try {
      assertSeedHostAllowed({
        DATABASE_URL: "postgresql://user:s3cret@example.invalid/db",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).not.toContain("s3cret");
      expect(message).not.toContain("postgresql://");
      expect(message).not.toContain("user");
    }

    expect(connect).not.toHaveBeenCalled();
    expect(lookup).not.toHaveBeenCalled();
    expect(lookupPromise).not.toHaveBeenCalled();
  });

  it("refuses a remote host even when the non-empty override is set", () => {
    expect(() =>
      assertSeedHostAllowed({
        DATABASE_URL: "postgresql://db.neon.example/neondb",
        [ALLOW_NON_EMPTY_LOCAL_SEED]: "1",
      }),
    ).toThrow(
      "Seed refused: DATABASE_URL host db.neon.example is not a local database.",
    );
  });

  it("allows a local host without querying pages", () => {
    expect(() =>
      assertSeedHostAllowed({
        DATABASE_URL: "postgresql://127.0.0.1:5432/fdc_website",
      }),
    ).not.toThrow();
    expect(() =>
      assertSeedHostAllowed({
        DATABASE_URL: "postgresql://localhost/fdc_website",
      }),
    ).not.toThrow();
    expect(() =>
      assertSeedHostAllowed({
        DATABASE_URL: "postgresql://[::1]:5432/fdc_website",
      }),
    ).not.toThrow();
  });

  it("fails closed when no URL is set or the value is not parseable", () => {
    expect(() => assertSeedHostAllowed({})).toThrow(
      "Seed refused: DATABASE_URL_UNPOOLED and DATABASE_URL are unset or empty.",
    );
    expect(() => assertSeedHostAllowed({ DATABASE_URL: "not a url" })).toThrow(
      "DATABASE_URL is not a parseable database URL.",
    );
  });
});

describe("assertSeedDatabaseAllowed", () => {
  it("throws for a non-loopback host and does not open a connection", () => {
    const connect = vi.spyOn(net.Socket.prototype, "connect");
    const lookup = vi.spyOn(dns, "lookup");
    const lookupPromise = vi.spyOn(dns.promises, "lookup");

    expect(() =>
      assertSeedDatabaseAllowed({
        env: {
          DATABASE_URL: "postgresql://user:s3cret@example.invalid/db",
        },
        pageCount: 0,
      }),
    ).toThrow(
      "Seed refused: DATABASE_URL host example.invalid is not a local database.",
    );

    try {
      assertSeedDatabaseAllowed({
        env: {
          DATABASE_URL: "postgresql://user:s3cret@example.invalid/db",
        },
        pageCount: 0,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).not.toContain("s3cret");
      expect(message).not.toContain("postgresql://");
      expect(message).not.toContain("user");
    }

    expect(connect).not.toHaveBeenCalled();
    expect(lookup).not.toHaveBeenCalled();
    expect(lookupPromise).not.toHaveBeenCalled();
  });

  it("refuses a remote host even when the non-empty override is set", () => {
    expect(() =>
      assertSeedDatabaseAllowed({
        env: {
          DATABASE_URL: "postgresql://db.neon.example/neondb",
          [ALLOW_NON_EMPTY_LOCAL_SEED]: "1",
        },
        pageCount: 0,
      }),
    ).toThrow(
      "Seed refused: DATABASE_URL host db.neon.example is not a local database.",
    );
  });

  it("allows a local empty database", () => {
    expect(() =>
      assertSeedDatabaseAllowed({
        env: { DATABASE_URL: "postgresql://127.0.0.1:5432/fdc_website" },
        pageCount: 0,
      }),
    ).not.toThrow();
    expect(() =>
      assertSeedDatabaseAllowed({
        env: { DATABASE_URL: "postgresql://localhost/fdc_website" },
        pageCount: 0,
      }),
    ).not.toThrow();
    expect(() =>
      assertSeedDatabaseAllowed({
        env: { DATABASE_URL: "postgresql://[::1]:5432/fdc_website" },
        pageCount: 0,
      }),
    ).not.toThrow();
  });

  it("refuses a local non-empty database without the override", () => {
    expect(() =>
      assertSeedDatabaseAllowed({
        env: { DATABASE_URL: "postgresql://127.0.0.1/fdc_website" },
        pageCount: 22,
      }),
    ).toThrow(
      `Seed refused: pages table has 22 rows. Re-seeding a non-empty local database requires ${ALLOW_NON_EMPTY_LOCAL_SEED}=1.`,
    );
    expect(() =>
      assertSeedDatabaseAllowed({
        env: { DATABASE_URL: "postgresql://127.0.0.1/fdc_website" },
        pageCount: 1,
      }),
    ).toThrow(
      `Seed refused: pages table has 1 row. Re-seeding a non-empty local database requires ${ALLOW_NON_EMPTY_LOCAL_SEED}=1.`,
    );
  });

  it("allows a local non-empty database when the override is set", () => {
    expect(() =>
      assertSeedDatabaseAllowed({
        env: {
          DATABASE_URL: "postgresql://127.0.0.1/fdc_website",
          [ALLOW_NON_EMPTY_LOCAL_SEED]: "1",
        },
        pageCount: 22,
      }),
    ).not.toThrow();
  });

  it("fails closed when no URL is set or the value is not parseable", () => {
    expect(() =>
      assertSeedDatabaseAllowed({
        env: {},
        pageCount: 0,
      }),
    ).toThrow(
      "Seed refused: DATABASE_URL_UNPOOLED and DATABASE_URL are unset or empty.",
    );
    expect(() =>
      assertSeedDatabaseAllowed({
        env: { DATABASE_URL: "not a url" },
        pageCount: 0,
      }),
    ).toThrow("DATABASE_URL is not a parseable database URL.");
  });

  it("runs the host check before the empty-pages check", () => {
    // A remote non-empty DB must refuse on host, never reach the pages message.
    expect(() =>
      assertSeedDatabaseAllowed({
        env: {
          DATABASE_URL: "postgresql://db.neon.example/neondb",
        },
        pageCount: 99,
      }),
    ).toThrow(
      "Seed refused: DATABASE_URL host db.neon.example is not a local database.",
    );

    expect(() =>
      assertSeedDatabaseAllowed({
        env: {
          DATABASE_URL: "postgresql://db.neon.example/neondb",
        },
        pageCount: 99,
      }),
    ).not.toThrow(/pages table/);
  });
});
