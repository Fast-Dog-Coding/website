import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    page: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
  },
}));

import { GET, POST } from "../route";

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

afterEach(() => {
  if (originalVercelEnv === undefined) {
    delete process.env.VERCEL_ENV;
  } else {
    process.env.VERCEL_ENV = originalVercelEnv;
  }
});

function getRequest() {
  // Accept: text/html selects Apollo's landing page / Sandbox (playground).
  return new NextRequest("http://localhost/api/graphql", {
    headers: { accept: "text/html" },
  });
}

function postRequest(query: string) {
  return new NextRequest("http://localhost/api/graphql", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "apollo-require-preflight": "true",
    },
    body: JSON.stringify({ query }),
  });
}

describe("/api/graphql", () => {
  it("returns 404 for GET and POST when VERCEL_ENV is production", async () => {
    setVercelEnv("production");

    const getResponse = await GET(getRequest());
    const postResponse = await POST(postRequest("{ __typename }"));

    expect(getResponse.status).toBe(404);
    expect(postResponse.status).toBe(404);
    await expect(getResponse.text()).resolves.toBe("Not Found");
    await expect(postResponse.text()).resolves.toBe("Not Found");
  });

  it("serves GraphQL with introspection when VERCEL_ENV is preview", async () => {
    setVercelEnv("preview");

    const getResponse = await GET(getRequest());
    expect(getResponse.status).toBe(200);

    const postResponse = await POST(postRequest(INTROSPECTION_QUERY));
    expect(postResponse.status).toBe(200);
    const body: unknown = await postResponse.json();
    expect(body).toMatchObject({
      data: { __schema: { queryType: { name: "Query" } } },
    });
  });

  it("serves GraphQL with introspection when VERCEL_ENV is unset", async () => {
    setVercelEnv(undefined);

    const getResponse = await GET(getRequest());
    expect(getResponse.status).toBe(200);

    const postResponse = await POST(postRequest(INTROSPECTION_QUERY));
    expect(postResponse.status).toBe(200);
    const body: unknown = await postResponse.json();
    expect(body).toMatchObject({
      data: { __schema: { queryType: { name: "Query" } } },
    });
  });
});
