import { assertLocalTestDatabase } from "./src/lib/test-database-guard";

/**
 * Runs in the Vitest main process before workers load test modules, so a
 * remote DATABASE_URL cannot be used by a later import of src/lib/prisma.ts.
 */
export function setup(): void {
  assertLocalTestDatabase();
}
