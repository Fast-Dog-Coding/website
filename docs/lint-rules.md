# Lint rules

Every rule is **error** or **off**. There are no warnings. The lint script is `eslint . --max-warnings=0`, so a warning fails the run even if a rule is mis-set to `warn`.

Do not get past a rule with an inline disable (`eslint-disable`, `eslint-disable-next-line`, `@ts-ignore`, or the equivalent) or with an ignore entry that hides source.

**Appeals.** Anyone can appeal a rule that is too strict for this codebase, case by case. The owner decides one of two outcomes:

- **Relax:** the rule is relaxed or turned off in the linter config, with a one-line comment saying why, and a row is added to the appeals log below.
- **Comply:** the code changes to satisfy the rule.

An inline disable is not an acceptable outcome.

## Enforcement

- **Lint script.** `npm run lint` is the local check. It will be `eslint . --max-warnings=0` (the script change lands with the ESLint config, not in this file's commit).
- **CI.** The GitHub workflow will run lint (that workflow change is a later step).
- **Pre-commit hook.** A hook will run lint-staged. The hook lands in step 8 of `docs/plans/lint-standard.md`. CI still runs full lint; the hook is a convenience.

## Rule decisions

| Rule or preset | Decision | Reason |
| --- | --- | --- |
| `eslint-config-next/core-web-vitals` | Keep. Every `warn` becomes `error`. | Official Next 16 preset. Nothing is firing, so raising severity does not create a fix commit. |
| `eslint-config-next/typescript` | Keep (`typescript-eslint` recommended). Raise `no-unused-vars` and `no-unused-expressions` to `error`. | Same. Next downgrades both to `warn`; this repo does not use warnings. |
| `typescript-eslint` strict | Add, all `error`. | Adds non-null assertions, useless constructors, dynamic delete, and a few similar rules. One test file needs a real fix. |
| `eslint-plugin-jsx-a11y` recommended | Add by merging its `rules` into the existing plugin block, then `error`. | Accessibility preset, already clean. Spreading the flat config crashes ESLint. |
| `import/no-anonymous-default-export` | `error` | Already on as `warn`. 0 hits. |
| `react-hooks` recommended warns | `error` | `exhaustive-deps` is a real bug class. 0 hits today. |
| `reportUnusedDisableDirectives` | `error` | There are no disable comments today. |
| `react/react-in-jsx-scope`, `react/prop-types`, `react/no-unknown-property` | `off` | Next turns these off. React 19 JSX runtime, TypeScript props, non-DOM attributes. |
| `react/jsx-no-target-blank` | `off` | Next turns it off. Current browsers imply `noopener` for `target="_blank"`. `SiteFooter` links the résumé PDF that way with no `rel`; leave it. |
| Prettier 3 + `eslint-config-prettier` last | Add | Checklist. Prettier owns formatting. See the quote decision below. |
| Lint script | `eslint . --max-warnings=0` | A warning is a failure even if a future rule is mis-set to `warn`. |

Prettier: **do not set `singleQuote`**. This repo has 165 `from "..."` imports and 0 `from '...'`. Prettier 3.6.2 defaults (double quotes) already match. A `--check` of source, scripts, prisma, configs, and markdown reported **43 files**. Ignore `packages/resume-master` (generated) and `Technical_Design_Spec.md` (historical blueprint; reformatting it is noise). Format everything else Prettier touches, including `CONTEXT.md` and `README.md`.

## Not adding yet

| Item | Why |
| --- | --- |
| `typescript-eslint` `recommendedTypeChecked` | 32 errors: `require-await` 11 (test mocks and `revalidate/route.ts`), `no-unsafe-return` 8, `no-unnecessary-type-assertion` 4, `no-unsafe-member-access` 4, `no-unsafe-assignment` 2, `restrict-template-expressions` 2, `no-base-to-string` 1. The project service also cannot parse `eslint.config.mjs`, `postcss.config.mjs`, `packages/resume-master/index.js`, `packages/resume-master/index.cjs`, `prisma/seed.ts`, or `prisma/seed-content.ts` (`prisma/` is excluded from `tsconfig.json`). Revisit when those files are in a project and the test mocks are typed. |
| `typescript-eslint` stylistic | 11 errors, no bugs: `array-type` 5 (`sync/route.ts`, `sync-resume.test.ts`, `cn.ts`, `resolvers.ts`, `revalidate-site.ts`), `no-empty-function` 5 (test stubs in `SectionRenderer.test.tsx` and `sync-resume.test.ts`), `consistent-generic-constructors` 1 (`resolvers.ts`). Preference only. |
| `eslint-plugin-import` recommended | Next turns on one import rule. The rest overlaps TypeScript and is slow. |
| `"type": "module"` | Next, Prisma, and the vendored CJS client are not an ESM package. Vitest 4 only warns that `vitest.config.ts` is loaded as CJS. |
| `no-console` | `src/app/api/graphql/route.ts` logs server errors on purpose. |
| `npm run build` in GitHub CI | Not sensible. The build script requires a database URL and pushes schema to it, then runs tests in that environment. `next build` imports `src/lib/prisma.ts`, which builds a Pool from `DATABASE_URL`. Use `tsc --noEmit` instead. Do not add a Postgres service in this rollout. |
| `npm audit fix` | `npm ci` reported 13 vulnerabilities. Out of scope. Do not run `npm audit fix` or `--force`. |

## Appeals log

| Date | Rule | File | Decision (relax / comply) | Reason |
| --- | --- | --- | --- | --- |
