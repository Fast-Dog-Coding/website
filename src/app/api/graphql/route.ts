/**
 * GraphQL API Route Handler
 *
 * Apollo Server 4 integrated as a Next.js 16 route handler.
 * Exports GET and POST for the /api/graphql endpoint.
 *
 * Disabled in Vercel Production (`VERCEL_ENV === "production"`): every method
 * returns a plain 404 and the Apollo server is never built. Preview, local
 * development, and an unset `VERCEL_ENV` keep the endpoint, playground, and
 * introspection. In-process `gqlFetch` does not use this route.
 *
 * Note: @as-integrations/next's handler has a legacy NextApiRequest overload
 * that doesn't satisfy Next.js 16's strict route handler type. We wrap the
 * handler to match the expected (req: Request) => Promise<Response> signature.
 */

import { ApolloServer } from "@apollo/server";
import { ApolloServerPluginLandingPageLocalDefault } from "@apollo/server/plugin/landingPage/default";
import { startServerAndCreateNextHandler } from "@as-integrations/next";
import { NextRequest } from "next/server";
import { typeDefs } from "@/lib/graphql/schema";
import { resolvers } from "@/lib/graphql/resolvers";
import { isProductionDeployment } from "@/lib/page-visibility";

type GraphqlHandler = (req: NextRequest) => Promise<Response>;

let handler: GraphqlHandler | undefined;

function getHandler(): GraphqlHandler {
  if (!handler) {
    const server = new ApolloServer({
      typeDefs,
      resolvers,
      // Introspection and the playground are enabled whenever this route is.
      // Apollo would otherwise disable both under NODE_ENV=production, which
      // includes Vercel Preview.
      introspection: true,
      plugins: [
        ApolloServerPluginLandingPageLocalDefault({
          embed: true,
          // Sandbox requests need the Vercel Authentication cookie that
          // protects Preview deployments.
          includeCookies: true,
        }),
      ],
      formatError: (formattedError) => {
        // Log the full error server-side for debugging
        console.error("[GraphQL Error]", formattedError);

        // In production, strip internal details from client-facing errors
        if (process.env.NODE_ENV === "production") {
          return {
            message: formattedError.message,
            locations: formattedError.locations,
            path: formattedError.path,
          };
        }

        return formattedError;
      },
    });

    handler = startServerAndCreateNextHandler(server) as GraphqlHandler;
  }
  return handler;
}

function notFoundResponse(): Response {
  return new Response("Not Found", { status: 404 });
}

// Wrap to satisfy Next.js 16 route handler signature:
//   (req: NextRequest, ctx: { params: Promise<{}> }) => Promise<Response>
export async function GET(req: NextRequest) {
  if (isProductionDeployment()) {
    return notFoundResponse();
  }
  return getHandler()(req);
}

export async function POST(req: NextRequest) {
  if (isProductionDeployment()) {
    return notFoundResponse();
  }
  return getHandler()(req);
}
