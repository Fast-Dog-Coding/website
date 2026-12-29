import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    page: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
  },
}));

const INTROSPECTION_QUERY = `
  query IntrospectionQuery {
    __schema {
      queryType {
        name
      }
    }
  }
`;

const originalVercelEnv = process.env.VERCEL_ENV;

function setVercelEnv(value: string | undefined) {
  if (value === undefined) {
    delete process.env.VERCEL_ENV;
  } else {
    process.env.VERCEL_ENV = value;
  }
}

function getRequest() {
  // Accept: text/html selects Apollo's landing page / Sandbox (playground).
  return new NextRequest("http://localhost/api/graphql", {
    headers: { accept: "text/html" },
  });
}

function postRequest(query: string) {
  return new NextRequest("http://localhost/api/graphql", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query }),
  });
}

describe("/api/graphql", () => {
  let route: typeof import("../route");

  beforeEach(async () => {
    // Load a fresh module so each test builds its own Apollo server.
    vi.resetModules();
    route = await import("../route");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    setVercelEnv(originalVercelEnv);
  });

  it("returns 404 for GET and POST when VERCEL_ENV is production", async () => {
    setVercelEnv("production");

    const getResponse = await route.GET(getRequest());
    const postResponse = await route.POST(postRequest("{ __typename }"));

    expect(getResponse.status).toBe(404);
    expect(postResponse.status).toBe(404);
    await expect(getResponse.text()).resolves.toBe("Not Found");
    await expect(postResponse.text()).resolves.toBe("Not Found");
  });

  it.each([
    // Vercel Preview deployments run with NODE_ENV=production.
    ["preview", "production"],
    [undefined, "development"],
    [undefined, "production"],
  ] as const)(
    "serves the playground and introspection when VERCEL_ENV is %s and NODE_ENV is %s",
    async (vercelEnv, nodeEnv) => {
      setVercelEnv(vercelEnv);
      vi.stubEnv("NODE_ENV", nodeEnv);

      const getResponse = await route.GET(getRequest());
      expect(getResponse.status).toBe(200);
      const html = await getResponse.text();
      expect(html).toContain('id="embeddableSandbox"');
      expect(html).toContain('"includeCookies":true');

      const postResponse = await route.POST(postRequest(INTROSPECTION_QUERY));
      expect(postResponse.status).toBe(200);
      const body: unknown = await postResponse.json();
      expect(body).toMatchObject({
        data: { __schema: { queryType: { name: "Query" } } },
      });
    },
  );

  it("reads VERCEL_ENV on each request", async () => {
    setVercelEnv("preview");
    const enabled = await route.POST(postRequest("{ __typename }"));
    expect(enabled.status).toBe(200);

    setVercelEnv("production");
    const disabled = await route.POST(postRequest("{ __typename }"));
    expect(disabled.status).toBe(404);
  });
});
