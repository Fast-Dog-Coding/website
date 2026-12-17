import dns from "node:dns";
import net from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  TEST_DATABASE_URL_ENV_VARS,
  assertLocalTestDatabase,
} from "./test-database-guard";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("assertLocalTestDatabase", () => {
  it("throws for a non-loopback host and does not open a connection", () => {
    const connect = vi.spyOn(net.Socket.prototype, "connect");
    const lookup = vi.spyOn(dns, "lookup");
    const lookupPromise = vi.spyOn(dns.promises, "lookup");

    expect(() =>
      assertLocalTestDatabase({
        DATABASE_URL: "postgresql://user:s3cret@example.invalid/db",
      }),
    ).toThrow(
      "DATABASE_URL host example.invalid is not a local test database.",
    );

    try {
      assertLocalTestDatabase({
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

  it("throws for every inspected variable when the host is not loopback", () => {
    for (const name of TEST_DATABASE_URL_ENV_VARS) {
      expect(() =>
        assertLocalTestDatabase({
          [name]: "postgresql://example.invalid/db",
        }),
      ).toThrow(`${name} host example.invalid is not a local test database.`);
    }
  });

  it("allows a loopback URL and an empty string", () => {
    expect(() =>
      assertLocalTestDatabase({
        DATABASE_URL: "postgresql://127.0.0.1:5432/unused",
      }),
    ).not.toThrow();
    expect(() =>
      assertLocalTestDatabase({
        DATABASE_URL: "",
      }),
    ).not.toThrow();
    expect(() => assertLocalTestDatabase({})).not.toThrow();
  });

  it("allows localhost and ::1 and rejects other hosts", () => {
    expect(() =>
      assertLocalTestDatabase({
        DATABASE_URL: "postgresql://localhost:5432/unused",
        POSTGRES_URL: "postgresql://[::1]:5432/unused",
      }),
    ).not.toThrow();
    expect(() =>
      assertLocalTestDatabase({
        POSTGRES_URL_NON_POOLING: "postgresql://127.0.0.2:5432/unused",
      }),
    ).toThrow(
      "POSTGRES_URL_NON_POOLING host 127.0.0.2 is not a local test database.",
    );
  });

  it("fails closed when the value is not a parseable URL", () => {
    expect(() =>
      assertLocalTestDatabase({ DATABASE_URL: "not a url" }),
    ).toThrow("DATABASE_URL is not a parseable database URL.");
  });
});
