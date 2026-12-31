import { describe, expect, it, vi } from "vitest";
import { runPublishCli } from "@/lib/publish/cli";
import { homePage, snapshot } from "@/lib/publish/fixtures";

const STAGING_URL =
  "postgresql://publisher:secret@staging.example:5432/fdc_staging";
const PRODUCTION_URL =
  "postgresql://publisher:secret@production.example:5432/fdc_production";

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

describe("runPublishCli", () => {
  it("refuses --write because the write path is not built yet", async () => {
    const { io, errors, readSnapshot } = ioWithSnapshots();
    const code = await runPublishCli(["--write"], io);
    expect(code).toBe(1);
    expect(errors[0]).toBe("the write path is not built yet");
    expect(readSnapshot).not.toHaveBeenCalled();
  });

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
});
