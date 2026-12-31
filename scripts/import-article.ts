/**
 * Import one Field Notes Markdown article into a database.
 *
 *   npm run import:article -- ./article.md --target staging
 *   npm run import:article -- ./article.md --target staging --write
 *   npm run import:article -- ./article.md --target production --write --yes-production
 *
 * Reads only IMPORT_DATABASE_URL. Dry run is the default.
 */

import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { pgPoolConfig } from "../src/lib/pg-config";
import { runImportCli } from "../src/lib/article-import/cli";
import { createPrismaArticleImportDb } from "../src/lib/article-import/db";

async function main(): Promise<void> {
  const code = await runImportCli(process.argv.slice(2), {
    env: process.env,
    connect: async (connectionString) => {
      const pool = new Pool(pgPoolConfig(connectionString));
      const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
      return {
        db: createPrismaArticleImportDb(prisma),
        close: async () => {
          await prisma.$disconnect();
          await pool.end();
        },
      };
    },
    log: (message) => {
      console.log(message);
    },
    error: (message) => {
      console.error(message);
    },
  });

  if (code !== 0) {
    process.exit(code);
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exit(1);
});
