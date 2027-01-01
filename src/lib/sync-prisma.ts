/**
 * Prisma client for resume sync writes.
 *
 * Always uses SYNC_DATABASE_URL (Staging). Never falls back to DATABASE_URL.
 * In development, the client is cached on globalThis across hot reloads.
 */

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { pgPoolConfig } from "./pg-config";

function createSyncPrismaClient(connectionString: string): PrismaClient {
  const pool = new Pool(pgPoolConfig(connectionString));
  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

const globalForSyncPrisma = globalThis as unknown as {
  syncPrisma: PrismaClient | undefined;
};

let syncPrisma: PrismaClient | undefined;

/**
 * Return the Staging Prisma client for resume sync.
 *
 * Callers must verify SYNC_DATABASE_URL is set before calling.
 */
export function getSyncPrismaClient(): PrismaClient {
  const connectionString = process.env.SYNC_DATABASE_URL;
  if (typeof connectionString !== "string" || connectionString.trim() === "") {
    throw new Error("SYNC_DATABASE_URL environment variable is not set.");
  }

  if (process.env.NODE_ENV !== "production") {
    if (!globalForSyncPrisma.syncPrisma) {
      globalForSyncPrisma.syncPrisma = createSyncPrismaClient(
        connectionString.trim(),
      );
    }
    return globalForSyncPrisma.syncPrisma;
  }

  syncPrisma ??= createSyncPrismaClient(connectionString.trim());
  return syncPrisma;
}
