<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->

# AGENTS.md: website

Agent instructions for this repo. Keep this file short. Repo-specific rules belong in a "Repo-specific" section at the end.

If a `CLAUDE.md` is present, it must contain only `@AGENTS.md`, so that every tool reads the same instructions.

## Project basics

- **What this repo is:** Portfolio site for Fast Dog Coding (`fastdogcoding.com`), a server-driven UI on Next.js, GraphQL, and Prisma.
- **Stack:** Node 26, Next.js 16.4.6, React 19.2.4, TypeScript 5.9, Tailwind CSS 4, Prisma 7, Apollo Server 5, Vitest 4.
- **Default branch:** `develop`. GitHub's default branch is being switched to `develop`. Open feature pull requests against `develop`. `main` is production; a `develop` → `main` pull request is the production release.
- **Working directory:** repository root.

Layout:

| Path                                  | Role                                                                                          |
| ------------------------------------- | --------------------------------------------------------------------------------------------- |
| `src/app`                             | Routes and API                                                                                |
| `src/_components/SectionRenderer.tsx` | Section type map (`SECTION_MAP`)                                                              |
| `src/lib/prisma.ts`                   | Prisma client; the `pg` Pool is built from `DATABASE_URL` at import                           |
| `src/lib/graphql`                     | GraphQL schema and resolvers                                                                  |
| `src/lib/sync-resume.ts`              | Résumé sync from the vendored client                                                          |
| `prisma/schema.prisma`                | Prisma schema                                                                                 |
| `scripts/vercel-build.sh`             | Deploy build: generate, schema push, optional seed, then `next build`. Tests are not run here |
| `packages/resume-master`              | Vendored résumé client; do not hand-edit                                                      |

Commands (run from the repository root):

```bash
npm ci
npm run build          # pushes schema to whatever DATABASE_URL resolves to; local database only
npm run test:run       # NODE_ENV=test vitest run
npm run typecheck      # tsc --noEmit
npm run lint           # eslint . --max-warnings=0
```

## Working rules

- **No pull request until the owner (Grant) approves it.**
- **Multi-commit work follows a static plan file in `docs/plans/`.** Each step is one small commit. Update the plan between steps, not mid-run, and check off finished steps.
- **Node 26.** Check with `node -v` (must print v26.x) before installing, building or testing.
- Keep changes scoped to the task. Match the existing code style.
- Never commit secrets or `.env*` files, and never print secret values.
- Add or update tests for the code you change. Test behaviour, not implementation details.
- Don't add a dependency for something the standard library already does.
- Remove obsolete code, workarounds and unused dependencies rather than keeping them "just in case".

## Branching and versions

- `develop` is the integration branch; `main` is production only. Branch topic work from `develop` as `feature/*`, `fix/*` or `chore/*`, and open PRs into `develop`, never `main`.
- Releases are a `develop` → `main` PR. Bump semver in `package.json` (and the lockfile root version) only for a release or when the owner asks, never mixed into a feature or fix PR.
- Tag releases on `main` with the bare version (`1.2.3`, no `v`) unless the repo already uses `v*` tags. Never move or delete a published tag, and never force-push `develop` or `main`.

## Lint policy

1. **Audit the rules** against current best practice: strict where appropriate, relaxed where we can. Every rule is either **error** or **off**. There are no warnings.
2. **Follow the rules** that are turned on, in every language and framework.
3. **Enforce the rules.** No PR if linting fails.

Run lint before every commit:

    npm run lint

Do not commit if lint fails. A warning is a failure.

Do not get past a rule with an inline disable (for example `eslint-disable`, `eslint-disable-next-line`, `@ts-ignore`, `# noqa`, or the equivalent in any other linter) or with an ignore entry. Existing ignore entries for build output or separate packages are not a place to hide new code.

**Appeals.** Anyone (agent, bot or human) can appeal a rule that is too strict for this codebase, case by case. Write the appeal in the pull request description: the rule name, the file, and why the rule should change for everyone. The owner decides one of two outcomes:

- **Relax:** the rule is relaxed or turned off in the linter config, with a one-line comment saying why, and a row is added to the appeals log in `docs/lint-rules.md`.
- **Comply:** the code changes to satisfy the rule.

Never ignore a rule. An inline disable is not an acceptable outcome.

## Before finishing

From the repository root on Node 26:

```bash
node -v
npm ci
npm run lint
npm run typecheck
npm run test:run
npm run build
```

`npm run build` pushes schema. Run it only when `DATABASE_URL` points at a local database.

Then confirm: no secrets or `.env*` files are staged, no new inline disables or ignore entries, and no PR opened without the owner's approval.

## Repo-specific

- A new page is database rows, not a new route.
- A new section type is one component plus a `SECTION_MAP` entry in `src/_components/SectionRenderer.tsx`.
- Use Node 26 before install, build, or test.
- Do not run `npm run build`, `db:push`, or `db:seed` unless the database is local. `scripts/vercel-build.sh` pushes schema to whatever `DATABASE_URL` resolves to.
