/**
 * Publish content from Staging to Production.
 *
 *   npm run publish:content
 *   npm run publish:content -- --json
 *   npm run publish:content -- --write
 *   npm run publish:content -- --write --skip-revalidate
 *
 * Dry run is the default. `--write` applies the plan. Reads
 * STAGING_DATABASE_URL and PRODUCTION_DATABASE_URL. A write that
 * revalidates also needs REVALIDATION_SECRET.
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
