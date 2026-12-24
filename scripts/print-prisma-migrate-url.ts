/**
 * Print the connection string `prisma migrate deploy` should use.
 * Quaint cannot honor sslmode=verify-full; see prismaMigrateUrl.
 */
import { prismaMigrateUrl } from "../src/lib/pg-config";

process.stdout.write(prismaMigrateUrl(process.env.DATABASE_URL ?? ""));
