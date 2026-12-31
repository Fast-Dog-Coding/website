/**
 * Print the read-only Publish plan from Staging to Production.
 *
 *   npm run publish:content -- --dry-run
 *   npm run publish:content -- --dry-run --json
 *
 * Reads only STAGING_DATABASE_URL and PRODUCTION_DATABASE_URL.
 * This release is dry run only.
 */

import "dotenv/config";
import { runPublishCli } from "../src/lib/publish/cli";

async function main(): Promise<void> {
  const code = await runPublishCli(process.argv.slice(2), {
    env: process.env,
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
