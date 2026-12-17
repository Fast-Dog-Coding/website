# Lint standard rollout

Audit only. Implement later, one step per commit, from this file. Do not open a pull request. The owner approves every PR.

Base: `develop` at `be47e0b504880a863dd671397971ab7094458f98` (PR #31, resume-master 2.2.1). GitHub's default branch is `main` (`2f37194`, parent of that commit). Feature PRs merge into `develop`; `develop` → `main` is a release. `main` does not have 2.2.1 yet, so this branch does not start there.

Measured on Node v26.15.1 (`engines` is `^26.13.0`). `npm ci` runs `prisma generate` and does not connect. Tests below ran with no database env vars set. Do not connect to a real database while implementing.

## Current state

| Item        | What is in the repo                                                                                                                                                                                                                                                   |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ESLint      | 9.39.4, flat config. Direct devDependency.                                                                                                                                                                                                                            |
| Preset      | `eslint-config-next` 16.4.6: `core-web-vitals` then `typescript`.                                                                                                                                                                                                     |
| Transitive  | `typescript-eslint` 8.59.4, `eslint-plugin-react` 7.37.5, `eslint-plugin-react-hooks` 7.1.1, `eslint-plugin-jsx-a11y` 6.10.2, `eslint-plugin-import` 2.32.0.                                                                                                          |
| Not present | Prettier, `eslint-config-prettier`, husky, lint-staged, `.nvmrc`, `.editorconfig`, `docs/lint-rules.md`.                                                                                                                                                              |
| Lint script | `"lint": "eslint"`. No `--max-warnings=0`.                                                                                                                                                                                                                            |
| Typecheck   | No script. `npx tsc --noEmit` exits 0 (TypeScript 5.9.3).                                                                                                                                                                                                             |
| Tests       | `"test:run": "NODE_ENV=test vitest run"`. Vitest 4.1.12. 9 files, 68 tests, all passed.                                                                                                                                                                               |
| CI          | `.github/workflows/ci.yml`: `push` to `main` only, plus every `pull_request`. One job, `npm ci` and `npm run test:run`. Node `26.x`, not `.nvmrc`. No lint, typecheck, or build.                                                                                      |
| Build       | `"build": "sh scripts/vercel-build.sh"`. Sources `.env` if present, `prisma generate`, sets `DATABASE_URL` from `DATABASE_URL_UNPOOLED` or `POSTGRES_URL_NON_POOLING` or `DATABASE_URL`, `prisma db push`, optional seed, then `npm run test:run`, then `next build`. |
| Agent docs  | `AGENTS.md` is only the Next.js `BEGIN`/`END` block. `CLAUDE.md` is `@AGENTS.md`.                                                                                                                                                                                     |
| Ignores     | ESLint ignores `.next/**`, `out/**`, `build/**`, `next-env.d.ts`. `.gitignore` already ignores `node_modules`, `.next`, `coverage`, and `.env*` except `.env.example`.                                                                                                |

`npx eslint .` on this tree: **69 files, 0 errors, 0 warnings**, exit 0. Per-rule counts are all zero. That includes `eslint.config.mjs`, `postcss.config.mjs`, `prisma/`, `scripts/`, and `packages/resume-master` (vendored client lints clean; do not ignore it).

Preset severities that are still `warn` (each fired 0 times):

- `@next/next`: `google-font-display`, `google-font-preconnect`, `next-script-for-ga`, `no-async-client-component`, `no-before-interactive-script-outside-document`, `no-css-tags`, `no-head-element`, `no-img-element`, `no-location-assign-relative-destination`, `no-page-custom-font`, `no-styled-jsx-in-document`, `no-title-in-document-head`, `no-typos`, `no-unwanted-polyfillio`. `core-web-vitals` already makes `no-html-link-for-pages` and `no-sync-scripts` errors.
- `jsx-a11y`: `alt-text`, `aria-props`, `aria-proptypes`, `aria-unsupported-elements`, `role-has-required-aria-props`, `role-supports-aria-props`.
- `import/no-anonymous-default-export`.
- `@typescript-eslint/no-unused-vars`, `@typescript-eslint/no-unused-expressions` (the Next typescript block downgrades these from recommended's error).
- `react-hooks/exhaustive-deps`, `react-hooks/incompatible-library`, `react-hooks/unsupported-syntax`. The other `react-hooks` recommended rules are already errors, including `rules-of-hooks` and `set-state-in-effect`.

ESLint 9.39.4 will not accept a later config object that sets those rules unless that object also declares the plugin, and it throws `Cannot redefine plugin` if the plugin is declared twice. Do not spread `jsx-a11y` `flatConfigs` or a `{ plugins, rules }` override after `eslint-config-next`. Rewrite `warn` to `error` inside the existing preset blocks, and merge extra `jsx-a11y` rules into the block that already registers the plugin.

A trial of that rewrite, plus `typescript-eslint` `strict`, produced **3 errors and 0 warnings**, all `@typescript-eslint/no-non-null-assertion` in `src/lib/__tests__/resume-adapter.test.ts` lines 274, 306, and 314. No other strict rule fired.

`eslint-plugin-jsx-a11y` recommended is 34 rules. Merged into the existing plugin block, the tree stays at 0 errors and 0 warnings. The plugin's `strict` config is a smaller set of the same rules. Use recommended.

## Rule decisions

| Rule or preset                                                              | Decision                                                                                               | Reason                                                                                                                                          |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `eslint-config-next/core-web-vitals`                                        | Keep. Every `warn` becomes `error`.                                                                    | Official Next 16 preset. Nothing is firing, so raising severity does not create a fix commit.                                                   |
| `eslint-config-next/typescript`                                             | Keep (`typescript-eslint` recommended). Raise `no-unused-vars` and `no-unused-expressions` to `error`. | Same. Next downgrades both to `warn`; this repo does not use warnings.                                                                          |
| `typescript-eslint` strict                                                  | Add, all `error`.                                                                                      | Adds non-null assertions, useless constructors, dynamic delete, and a few similar rules. One test file needs a real fix.                        |
| `eslint-plugin-jsx-a11y` recommended                                        | Add by merging its `rules` into the existing plugin block, then `error`.                               | Accessibility preset, already clean. Spreading the flat config crashes ESLint.                                                                  |
| `import/no-anonymous-default-export`                                        | `error`                                                                                                | Already on as `warn`. 0 hits.                                                                                                                   |
| `react-hooks` recommended warns                                             | `error`                                                                                                | `exhaustive-deps` is a real bug class. 0 hits today.                                                                                            |
| `reportUnusedDisableDirectives`                                             | `error`                                                                                                | There are no disable comments today.                                                                                                            |
| `react/react-in-jsx-scope`, `react/prop-types`, `react/no-unknown-property` | `off`                                                                                                  | Next turns these off. React 19 JSX runtime, TypeScript props, non-DOM attributes.                                                               |
| `react/jsx-no-target-blank`                                                 | `off`                                                                                                  | Next turns it off. Current browsers imply `noopener` for `target="_blank"`. `SiteFooter` links the résumé PDF that way with no `rel`; leave it. |
| Prettier 3 + `eslint-config-prettier` last                                  | Add                                                                                                    | Checklist. Prettier owns formatting. See the quote decision below.                                                                              |
| Lint script                                                                 | `eslint . --max-warnings=0`                                                                            | A warning is a failure even if a future rule is mis-set to `warn`.                                                                              |

Prettier: **do not set `singleQuote`**. This repo has 165 `from "..."` imports and 0 `from '...'`. Prettier 3.6.2 defaults (double quotes) already match. A `--check` of source, scripts, prisma, configs, and markdown reported **43 files**. Ignore `packages/resume-master` (generated) and `Technical_Design_Spec.md` (historical blueprint; reformatting it is noise). Format everything else Prettier touches, including `CONTEXT.md` and `README.md`.

## Not adding yet

| Item                                         | Why                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `typescript-eslint` `recommendedTypeChecked` | 32 errors: `require-await` 11 (test mocks and `revalidate/route.ts`), `no-unsafe-return` 8, `no-unnecessary-type-assertion` 4, `no-unsafe-member-access` 4, `no-unsafe-assignment` 2, `restrict-template-expressions` 2, `no-base-to-string` 1. The project service also cannot parse `eslint.config.mjs`, `postcss.config.mjs`, `packages/resume-master/index.js`, `packages/resume-master/index.cjs`, `prisma/seed.ts`, or `prisma/seed-content.ts` (`prisma/` is excluded from `tsconfig.json`). Revisit when those files are in a project and the test mocks are typed. |
| `typescript-eslint` stylistic                | 11 errors, no bugs: `array-type` 5 (`sync/route.ts`, `sync-resume.test.ts`, `cn.ts`, `resolvers.ts`, `revalidate-site.ts`), `no-empty-function` 5 (test stubs in `SectionRenderer.test.tsx` and `sync-resume.test.ts`), `consistent-generic-constructors` 1 (`resolvers.ts`). Preference only.                                                                                                                                                                                                                                                                              |
| `eslint-plugin-import` recommended           | Next turns on one import rule. The rest overlaps TypeScript and is slow.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `"type": "module"`                           | Next, Prisma, and the vendored CJS client are not an ESM package. Vitest 4 only warns that `vitest.config.ts` is loaded as CJS.                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `no-console`                                 | `src/app/api/graphql/route.ts` logs server errors on purpose.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `npm run build` in GitHub CI                 | Not sensible. The build script requires a database URL and pushes schema to it, then runs tests in that environment. `next build` imports `src/lib/prisma.ts`, which builds a Pool from `DATABASE_URL`. Use `tsc --noEmit` instead. Do not add a Postgres service in this rollout.                                                                                                                                                                                                                                                                                          |
| `npm audit fix`                              | `npm ci` reported 13 vulnerabilities. Out of scope. Do not run `npm audit fix` or `--force`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

## Database guard

Confirmed, not assumed. `scripts/vercel-build.sh` assigns the deploy-time URL (unpooled, then non-pooling, then `DATABASE_URL`) and then runs `npm run test:run` in that same environment. `src/lib/prisma.ts` builds a `pg` Pool and a Prisma client at import whenever `DATABASE_URL` is set. It does not check the host.

Today's tests do not query. `resolvers.test.ts` and `src/app/api/sync/__tests__/route.test.ts` mock `@/lib/prisma`. `vitest.setup.ts` mocks `@/lib/gql/fetch`. Nothing clears or rejects a database URL. CI does not set one. Vitest 4's package has no `.env` loader. The hole is the Vercel script, and any shell where a real URL is already exported: a new or unmocked import would use it. `new Pool()` is lazy, so import alone is not a connection. The suite must still refuse before any query.

Guard, in the same commit as the build-script change:

- Add a function that inspects `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `POSTGRES_URL`, `POSTGRES_PRISMA_URL`, `POSTGRES_URL_NON_POOLING`, and `POSTGRES_URL_NO_SSL`.
- Unset or empty is fine. A parseable URL whose host is `localhost`, `127.0.0.1`, or `::1` is fine. Any other host throws. The message names the variable and the host only. Never print userinfo or the full URL.
- Do not open a socket and do not run `SELECT 1`.
- Call it from Vitest `globalSetup` so the run fails before test modules load.
- Delete the `npm run test:run` line from `scripts/vercel-build.sh`. Leave `prisma db push` and `next build` there; those are the deploy. CI already runs the suite. Update the README sentence that says production Vercel builds run tests.
- Do not "fix" this by unsetting the URL in a subshell inside the build script. The next edit would put the tests back next to the production URL.

## Unused dependencies and dead files

Remove in one commit. Do not do it in this audit.

- `graphql-tag` is a direct dependency and is not imported. `npm uninstall graphql-tag`.
- `src/lib/gql/fetch.ts` imports `@graphql-tools/schema`, which is not a direct dependency. `@apollo/server` 5.5.2 pins `^10.0.0 <10.1.2`. The lock resolves 10.1.1. Add `@graphql-tools/schema` at 10.1.1. Do not install 10.1.2 or later.
- `prisma.config.ts` imports `dotenv/config`. Prisma 7.10.1 depends on dotenv 17.2.3. Add `dotenv` as a direct dependency at that version.
- Delete unused create-next-app files: `public/file.svg`, `public/globe.svg`, `public/next.svg`, `public/vercel.svg`, `public/window.svg`. No references. Keep `public/files/resume.pdf` (footer and seed link it).
- Delete `localhost_2026-05-22_15-49-23.report.html` (Lighthouse HTML, 579924 bytes, repo root, no references) and empty `ROADMAP.md`.

Keep `db/schema.sql` (reference DDL for the three Prisma models), `Technical_Design_Spec.md`, and `packages/resume-master`.

Do not rewrite `CONTEXT.md` here. It is partly stale: deploy is Vercel (README), not an open question; résumé content is synced from `@fastdogcoding/resume-master` 2.2.1 via `src/lib/sync-resume.ts` and `POST /api/sync`; `brain-storm/` is not in the repo; seed is `prisma/seed.ts` plus `prisma/seed-content.ts`. The seven section types in `SectionRenderer.tsx` match the CONTEXT table. README still says codebase version 1.0.0; `package.json` is 1.2.0. The GraphQL route comment says Apollo Server 4; the dependency is Apollo Server 5. Leave those unless a step's own sentence has to change (the Vercel-test sentence in the README does).

## Steps

Each step is one commit on `chore/lint-standard`. Do not combine them. Do not bump `package.json` version. No inline disables, no new ignore entries for source, no `--no-verify`.

### 1. AGENTS.md

Keep the Next.js block inside `<!-- BEGIN:nextjs-agent-rules -->` and `<!-- END:nextjs-agent-rules -->`. Append the shared core below it. Leave `CLAUDE.md` as `@AGENTS.md`.

Fill the core from this audit:

- What: portfolio site for Fast Dog Coding (`fastdogcoding.com`), a server-driven UI on Next.js, GraphQL, and Prisma.
- Stack: Node 26, Next.js 16.4.6, React 19.2.4, TypeScript 5.9, Tailwind CSS 4, Prisma 7, Apollo Server 5, Vitest 4.
- Pull requests go to `develop`. `main` is production. Say that GitHub's default branch is still `main`.
- Working directory: repository root.
- Key paths: `src/app` (routes and API), `src/_components/SectionRenderer.tsx` (section type map), `src/lib/prisma.ts` (client; Pool is built from `DATABASE_URL` at import), `src/lib/graphql`, `src/lib/sync-resume.ts`, `prisma/schema.prisma`, `scripts/vercel-build.sh`, `packages/resume-master` (vendored, do not hand-edit).
- Commands that exist today: `npm ci`, `npm run lint`, `npm run test:run`, `npx tsc --noEmit`, `npm run build`. Repo-specific: do not run `npm run build`, `db:push`, or `db:seed` unless the database is local. The build script pushes schema to whatever `DATABASE_URL` resolves to.
- Appeals log path: `docs/lint-rules.md`.
- Repo-specific: a new page is database rows, not a new route. A new section type is one component plus a `SECTION_MAP` entry. Node 26 before install, build, or test.

Done when: `CLAUDE.md` is unchanged, the Next markers are intact, and the new sections match the commands that exist at this commit (lint is still plain `eslint`; typecheck is still `npx tsc --noEmit`).

### 2. `.nvmrc`, `.editorconfig`, `docs/lint-rules.md`

- `.nvmrc` contains `26` and nothing else.
- `.editorconfig`: utf-8, LF, space indent 2, final newline, trim trailing whitespace, Markdown exempt from trim.
- `docs/lint-rules.md`: short policy (error or off, `--max-warnings=0`, no inline disables, appeal by relaxing in config with a one-line comment plus an appeals row, or comply). The decision table and "Not adding yet" section from this plan. Enforcement: lint script, CI, and the pre-commit hook (hook lands in step 8; say so). Empty appeals log:

```markdown
## Appeals log

| Date | Rule | File | Decision (relax / comply) | Reason |
| ---- | ---- | ---- | ------------------------- | ------ |
```

Done when: those three files exist and the decision table matches this plan. Do not change ESLint yet.

### 3. ESLint and Prettier config

Direct devDependencies, using versions already measured: `typescript-eslint` 8.59.4, `eslint-plugin-jsx-a11y` 6.10.2, `eslint-config-prettier`, `prettier` (3.x; the check used 3.6.2).

`eslint.config.mjs`:

- Map `core-web-vitals` and `typescript` blocks and replace severity `warn` / `1` with `error`, keeping rule options.
- Merge `eslint-plugin-jsx-a11y` `flatConfigs.recommended.rules` into the block that already has the `jsx-a11y` plugin. Do not add a second plugin entry.
- Append `typescript-eslint` `configs.strict`.
- `linterOptions.reportUnusedDisableDirectives` = `"error"`.
- `eslint-config-prettier` last (rules only, so it does not redefine a plugin).
- Keep the current ignores. Do not ignore `packages/resume-master` or `src`.

`package.json` lint script: `eslint . --max-warnings=0`.

Prettier: no `singleQuote`. `.prettierignore` includes `.next`, `node_modules`, `coverage`, `packages/resume-master`, `Technical_Design_Spec.md`. Do not run `prettier --write` in this commit.

Update the AGENTS.md lint command to `npm run lint` in this same commit.

Done when: config matches the decisions, and `npm run lint` fails with exactly the three `no-non-null-assertion` errors and no warnings. Do not fix those tests in this commit.

### 4. Fix `no-non-null-assertion`

In `src/lib/__tests__/resume-adapter.test.ts`, the three `!` assertions follow `expect(...).toBeDefined()` on optional `projects?.[0]` and `references?.[0]`. Narrow with a const and a throw, or assign after the assertion, so the call sites type-check without `!` and without a disable comment.

Done when: `npm run lint` exits 0 and the three assertions are gone. `npm run test:run` still passes (68). No database URL in the environment.

### 5. Dependencies and dead files

Do the removals and the two direct-dependency adds from the section above. One commit.

Done when: nothing imports `graphql-tag`, `fetch.ts` still imports `@graphql-tools/schema` from a direct dependency at 10.1.1, `prisma.config.ts` still imports `dotenv/config`, the listed files are gone, `npm run lint` and `npm run test:run` pass, and `public/files/resume.pdf` remains.

### 6. Test database guard

Implement the guard section. Update README. Do not run `npm run build`.

Done when:

- A unit call of the guard with `postgresql://example.invalid/db` throws and does not open a connection. Use the reserved `.invalid` name. Do not use a real host, and do not put that URL into `vitest run`.
- A unit call with `postgresql://127.0.0.1:5432/unused` and with an empty string does not throw.
- `npm run test:run` with no database env vars still passes.
- `scripts/vercel-build.sh` has no `test:run` line. `prisma db push` and `next build` are still there.

### 7. CI

Edit `.github/workflows/ci.yml`. Triggers: `pull_request`, and `push` to `develop` and `main`. `actions/setup-node` with `node-version-file: .nvmrc` and `cache: npm`. Steps: `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test:run`.

Add `"typecheck": "tsc --noEmit"`. Point the AGENTS.md typecheck line at `npm run typecheck`.

Do not run `npm run build`. Do not set a database secret. Do not mark the check required (GitHub free plan; the owner cannot).

Done when: the workflow file matches that, and the four commands pass locally on Node 26 with no database URL.

### 8. Pre-commit hook, last

Only after step 4, so lint is already green. `husky` and `lint-staged` as devDependencies. `"prepare": "husky"` next to the existing `postinstall` (`prisma generate` stays). `.husky/pre-commit` runs `npx lint-staged`. lint-staged runs `eslint --max-warnings=0` on staged JS/TS and `prettier --write` on the formatted extensions. The hook is a convenience. CI still runs full lint.

Run `prettier --write` in this commit for the files that failed `--check`, honoring `.prettierignore`, so the first hooked commit is not a repo-wide format fight. Keep that format diff in this commit, not mixed into earlier steps.

Done when: `npm ci` installs the hook, `npm run lint`, `npm run typecheck`, and `npm run test:run` pass, Prettier `--check` passes on the files it is allowed to see, and a staged lint-clean file gets through `npx lint-staged`. Do not use `--no-verify`.

## Open questions

1. Change GitHub's default branch from `main` to `develop`? This plan does not. Agents will be told to open PRs against `develop` either way. `main` stays the production branch.
2. Delete `localhost_2026-05-22_15-49-23.report.html` and empty `ROADMAP.md`? Step 5 assumes yes. Say so if either should stay.
