import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockGetResume = vi.fn();
const mockSyncResume = vi.fn();
const mockGetSyncPrismaClient = vi.fn();
const mockRevalidatePath = vi.fn();

vi.mock("@fastdogcoding/resume-master", () => ({
  getResume: (...args: unknown[]) => mockGetResume(...args),
}));

vi.mock("@/lib/sync-resume", () => ({
  syncResume: (...args: unknown[]) => mockSyncResume(...args),
}));

vi.mock("@/lib/sync-prisma", () => ({
  getSyncPrismaClient: (...args: unknown[]) => mockGetSyncPrismaClient(...args),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { tag: "prisma-singleton" },
}));

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

import { POST } from "../route";

function callSync(authorization?: string) {
  const headers = new Headers();
  if (authorization !== undefined) {
    headers.set("authorization", authorization);
  }
  return POST(
    new NextRequest("http://localhost/api/sync", {
      method: "POST",
      headers,
    }),
  );
}

describe("POST /api/sync", () => {
  beforeEach(() => {
    mockGetResume.mockReset();
    mockSyncResume.mockReset();
    mockGetSyncPrismaClient.mockReset();
    mockRevalidatePath.mockReset();
    process.env.REVALIDATION_SECRET = "test-secret";
    process.env.RESUME_API_KEY = "resume-key";
    process.env.SYNC_DATABASE_URL =
      "postgresql://localhost:5432/fdc_website_staging";
    process.env.DATABASE_URL = "postgresql://localhost:5432/fdc_website";
    delete process.env.DATABASE_URL_UNPOOLED;
    delete process.env.POSTGRES_URL_NON_POOLING;
    delete process.env.RESUME_API_KEY_PORTFOLIO;
    delete process.env.VERCEL_ENV;
    mockGetSyncPrismaClient.mockReturnValue({ tag: "sync-prisma" });
    mockGetResume.mockResolvedValue({ projects: [], references: [] });
    mockSyncResume.mockResolvedValue({
      exhibits: ["exhibit-portfolio-website"],
      testimonials: ["testimonial-andrew"],
      retired: [],
      dryRun: false,
    });
  });

  it("rejects a missing or wrong bearer token", async () => {
    const missing = await callSync();
    expect(missing.status).toBe(401);

    const wrong = await callSync("Bearer wrong-token");
    expect(wrong.status).toBe(401);
    expect(mockGetResume).not.toHaveBeenCalled();
  });

  it("reports that revalidation is not configured when the secret is missing", async () => {
    delete process.env.REVALIDATION_SECRET;
    const response = await callSync("Bearer test-secret");
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Revalidation is not configured",
    });
    expect(mockGetResume).not.toHaveBeenCalled();
  });

  it("reports that resume sync is not configured without an API key", async () => {
    delete process.env.RESUME_API_KEY;
    const response = await callSync("Bearer test-secret");
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Resume sync is not configured",
    });
  });

  it("reports that resume sync is not configured without SYNC_DATABASE_URL", async () => {
    delete process.env.SYNC_DATABASE_URL;
    const response = await callSync("Bearer test-secret");
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Resume sync is not configured",
    });
    expect(mockGetResume).not.toHaveBeenCalled();
    expect(mockGetSyncPrismaClient).not.toHaveBeenCalled();
  });

  it("falls back to RESUME_API_KEY_PORTFOLIO", async () => {
    delete process.env.RESUME_API_KEY;
    process.env.RESUME_API_KEY_PORTFOLIO = "portfolio-fallback-key";

    const response = await callSync("Bearer test-secret");
    expect(response.status).toBe(200);
    expect(mockGetResume).toHaveBeenCalledWith("portfolio-fallback-key");
  });

  it("syncs Staging through SYNC_DATABASE_URL and does not revalidate", async () => {
    const response = await callSync("Bearer test-secret");
    expect(response.status).toBe(200);
    const body = await response.json();

    expect(mockGetResume).toHaveBeenCalledWith("resume-key");
    expect(mockGetSyncPrismaClient).toHaveBeenCalledOnce();
    expect(mockSyncResume).toHaveBeenCalledWith(
      { tag: "sync-prisma" },
      { projects: [], references: [] },
      { dryRun: false },
    );
    expect(mockRevalidatePath).not.toHaveBeenCalled();
    expect(body).toMatchObject({
      synced: true,
      dryRun: false,
      exhibits: ["exhibit-portfolio-website"],
      testimonials: ["testimonial-andrew"],
      retired: [],
      revalidated: false,
      target: "staging",
    });
    expect(body.timestamp).toEqual(expect.any(String));
  });

  it("refuses production when SYNC_DATABASE_URL matches DATABASE_URL via Neon pooler host", async () => {
    process.env.VERCEL_ENV = "production";
    process.env.SYNC_DATABASE_URL =
      "postgresql://sync:secret@ep-abc.c-8.us-east-1.aws.neon.tech/fdc_production";
    process.env.DATABASE_URL =
      "postgresql://app:other@ep-abc-pooler.c-8.us-east-1.aws.neon.tech/fdc_production";
    delete process.env.DATABASE_URL_UNPOOLED;
    delete process.env.POSTGRES_URL_NON_POOLING;

    const response = await callSync("Bearer test-secret");
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Resume sync is not configured",
    });
    expect(mockGetResume).not.toHaveBeenCalled();
    expect(mockGetSyncPrismaClient).not.toHaveBeenCalled();
  });

  it("refuses production when SYNC_DATABASE_URL matches DATABASE_URL_UNPOOLED", async () => {
    process.env.VERCEL_ENV = "production";
    process.env.SYNC_DATABASE_URL =
      "postgresql://sync:secret@ep-abc.c-8.us-east-1.aws.neon.tech/fdc_production";
    process.env.DATABASE_URL =
      "postgresql://app:other@ep-other-pooler.c-8.us-east-1.aws.neon.tech/fdc_other";
    process.env.DATABASE_URL_UNPOOLED =
      "postgresql://app:other@ep-abc.c-8.us-east-1.aws.neon.tech/fdc_production";
    delete process.env.POSTGRES_URL_NON_POOLING;

    const response = await callSync("Bearer test-secret");
    expect(response.status).toBe(500);
    expect(mockGetResume).not.toHaveBeenCalled();
  });

  it("refuses production when SYNC_DATABASE_URL matches POSTGRES_URL_NON_POOLING", async () => {
    process.env.VERCEL_ENV = "production";
    process.env.SYNC_DATABASE_URL =
      "postgresql://sync:secret@ep-abc.c-8.us-east-1.aws.neon.tech/fdc_production";
    process.env.DATABASE_URL =
      "postgresql://app:other@ep-other-pooler.c-8.us-east-1.aws.neon.tech/fdc_other";
    delete process.env.DATABASE_URL_UNPOOLED;
    process.env.POSTGRES_URL_NON_POOLING =
      "postgresql://app:other@ep-abc.c-8.us-east-1.aws.neon.tech/fdc_production";

    const response = await callSync("Bearer test-secret");
    expect(response.status).toBe(500);
    expect(mockGetResume).not.toHaveBeenCalled();
  });

  it("allows production when SYNC_DATABASE_URL targets a different database", async () => {
    process.env.VERCEL_ENV = "production";
    process.env.SYNC_DATABASE_URL =
      "postgresql://localhost:5432/fdc_website_staging";
    process.env.DATABASE_URL = "postgresql://localhost:5432/fdc_website";
    process.env.DATABASE_URL_UNPOOLED =
      "postgresql://localhost:5432/fdc_website";
    process.env.POSTGRES_URL_NON_POOLING =
      "postgresql://localhost:5432/fdc_website";

    const response = await callSync("Bearer test-secret");
    expect(response.status).toBe(200);
    expect(mockSyncResume).toHaveBeenCalled();
  });

  it("dry run reports retirements without writing or revalidating", async () => {
    mockSyncResume.mockResolvedValue({
      exhibits: ["exhibit-homesalesone"],
      testimonials: [],
      retired: [
        {
          id: "page-phoenix",
          slug: "phoenix",
          title: "Phoenix — Investment Lifecycle Management",
          projectId: "phoenix",
          exhibitSlug: "exhibit-phoenix",
          path: "/gallery/phoenix",
        },
      ],
      dryRun: true,
    });

    const response = await POST(
      new NextRequest("http://localhost/api/sync?dryRun=true", {
        method: "POST",
        headers: { authorization: "Bearer test-secret" },
      }),
    );

    expect(response.status).toBe(200);
    expect(mockSyncResume).toHaveBeenCalledWith(
      { tag: "sync-prisma" },
      { projects: [], references: [] },
      { dryRun: true },
    );
    expect(mockRevalidatePath).not.toHaveBeenCalled();
    await expect(response.json()).resolves.toMatchObject({
      synced: false,
      dryRun: true,
      revalidated: false,
      target: "staging",
      exhibits: ["exhibit-homesalesone"],
      retired: [{ slug: "phoenix", path: "/gallery/phoenix" }],
    });
  });

  it("does not revalidate or echo secrets when the sync fails", async () => {
    const syncUrl =
      "postgresql://sync:sync-secret@localhost:5432/fdc_website_staging";
    process.env.SYNC_DATABASE_URL = syncUrl;
    mockGetResume.mockRejectedValue(
      new Error(
        `resume-master request failed and resume-key was not included; url=${syncUrl}`,
      ),
    );
    const response = await callSync("Bearer test-secret");
    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.error).toBe("Resume sync failed");
    expect(body.details).not.toContain("resume-key");
    expect(body.details).not.toContain(syncUrl);
    expect(body.details).toContain("[redacted]");
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });
});
