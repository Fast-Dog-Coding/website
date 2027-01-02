# Fast Dog Coding Website

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

The public portfolio site for [Fast Dog Coding](https://fastdogcoding.com) — a server-driven UI (SDUI) showcase built with Next.js, GraphQL, and Prisma. The site demonstrates principal-level architecture by being one of the projects in its own gallery.

**Live site:** [fastdogcoding.com](https://fastdogcoding.com)  
**Codebase version:** 1.0.0 (Website v2)

## What makes this different

Most portfolio sites are static brochures. This one works like a browser:

- **Vocabulary** — section `type` strings (`hero`, `exhibit`, `testimonial`, …) mapped in `SectionRenderer`
- **Document** — `pages` + ordered `page_sections` rows pointing at reusable `sections`
- **Renderer** — maps each type to a React component without hard-coded routes per page

Add a new page by seeding the database. Add a new section _type_ by creating one component and one map entry. Swap the database and you could run a different site from the same codebase.

### Page `sortOrder` convention

Sibling pages (same `parent_slug`) order by `sort_order` ascending, then `slug` ascending. Prefer sparse increments (10, 20, 30, …) so a new sibling can land between existing ones without renumbering. Ties break by `slug`. Resume sync writes gallery exhibit `sortOrder` from `EXHIBIT_CATALOG`. Article lists (Track 2) sort by `published_at` instead. The helper `findSortOrderTies` in `src/lib/page-order.ts` reports sibling ties for developers; it is not called on every request.

## Tech stack

| Layer     | Choice                                   |
| --------- | ---------------------------------------- |
| Framework | Next.js 16 (App Router, TypeScript)      |
| Styling   | Tailwind CSS v4                          |
| API       | GraphQL (Apollo Server 5) — queries only |
| Data      | PostgreSQL via Prisma 7                  |
| Deploy    | Vercel                                   |

## Quick start

**Prerequisites:** Node.js 26 (^26.13.0), PostgreSQL

```bash
git clone https://github.com/Fast-Dog-Coding/website.git
cd website
cp .env.example .env
# Edit .env — set DATABASE_URL, REVALIDATION_SECRET, NEXT_PUBLIC_SITE_URL

createdb fdc_website          # if needed
npm install
npx prisma migrate deploy
npx prisma db seed
npm run launch                # loads .env, checks DB, starts next dev
```

Open [http://localhost:3000](http://localhost:3000).

### Common scripts

| Command              | Purpose                                                        |
| -------------------- | -------------------------------------------------------------- |
| `npm run launch`     | Dev server with environment checks (`scripts/dev.sh`)          |
| `npm run dev`        | Next.js dev server only                                        |
| `npm run build`      | Production build (Vercel: `scripts/vercel-build.sh`)           |
| `npm run test`       | Vitest in watch mode                                           |
| `npm run test:run`   | Vitest single pass (CI)                                        |
| `npm run db:migrate` | Apply committed Prisma migrations (`prisma migrate deploy`)    |
| `npm run db:push`    | Local-only schema sync; prefer migrations for shared databases |
| `npm run db:seed`    | Seed local empty DB (or with `ALLOW_NON_EMPTY_LOCAL_SEED=1`)   |

## Project layout

```
src/
├── app/                    # Routes, API (GraphQL, revalidate), SEO
├── _components/
│   ├── SectionRenderer.tsx # SDUI "browser engine"
│   ├── sections/           # Section vocabulary components
│   └── ui/                 # Shared primitives
├── lib/
│   ├── graphql/            # Schema and resolvers
│   └── gql/                # In-process fetch for Server Components
prisma/
├── schema.prisma           # Canonical data model
├── migrations/             # Committed SQL applied by `prisma migrate deploy`
└── seed.ts                 # Local bootstrap content
```

## Documentation

| File                                                   | Purpose                                                 |
| ------------------------------------------------------ | ------------------------------------------------------- |
| [CONTEXT.md](./CONTEXT.md)                             | Architecture handoff — start here for deep context      |
| [Technical_Design_Spec.md](./Technical_Design_Spec.md) | Original design blueprint (historical; app has evolved) |
| [TRADEMARK.md](./TRADEMARK.md)                         | Brand guidelines for forks                              |
| [AGENTS.md](./AGENTS.md)                               | Notes for AI coding assistants                          |

When the TDS and the running app disagree, trust the code and `CONTEXT.md`.

## Importing an article

Field Notes articles are Markdown files with YAML frontmatter. The importer reads only `IMPORT_DATABASE_URL` and defaults to a dry run.

```markdown
---
slug: shipping-sdui
title: Shipping SDUI
summary: How the site renders from the database.
published_at: 2026-12-16
status: draft
---

# Shipping SDUI

The body starts here.
```

Dry run (prints the plan, writes nothing):

```bash
npm run import:article -- ./shipping-sdui.md --target staging
```

Write to Staging:

```bash
npm run import:article -- ./shipping-sdui.md --target staging --write
```

Writes go to Staging. Write to Production only after a backup, and only with `--yes-production`:

```bash
npm run import:article -- ./shipping-sdui.md --target production --write --yes-production
```

After a write, cached pages may need `npm run revalidate`. The importer does not revalidate.

## Resume sync

Resume sync pulls the portfolio projection from Resume Master and writes **Staging only**. Publish is what moves that content to Production.

```bash
npm run sync:db
npm run sync:db -- --dry-run
```

`POST /api/sync` uses `SYNC_DATABASE_URL` with no fallback. The CLI prefers `SYNC_DATABASE_URL`, then `DATABASE_URL_UNPOOLED`, then `DATABASE_URL`. Sync does not revalidate; after a real sync, run `npm run publish:content` to publish to Production.

## Publish

Publish copies published content from Staging to Production. Staging is the source of truth for the whole site, including gallery pages, exhibits, and testimonials. Dry run is the default: the command reads both databases, checks that the schemas match, and prints the plan. It writes nothing.

```bash
npm run publish:content
npm run publish:content -- --json
```

`--write` applies that plan to Production in one locked transaction, then asks the live site to revalidate:

```bash
npm run publish:content -- --write
npm run publish:content -- --write --skip-revalidate
```

Set `STAGING_DATABASE_URL` and `PRODUCTION_DATABASE_URL`. The command does not fall back to `DATABASE_URL`. A write that revalidates also needs `REVALIDATION_SECRET`. `--skip-revalidate` is accepted only with `--write`. Publish refuses to run `--write` when `VERCEL` is set.

Back up Production before the first write.

### Running from GitHub

You can also publish from Actions without a local Mac. Open Actions, choose “Publish content”, then Run workflow on `main`. Leave `write` unchecked for a dry run; check it to apply. The job summary shows the plan.

Configure these secrets in the `production` GitHub Environment:

- `STAGING_DATABASE_URL`
- `PRODUCTION_DATABASE_URL`
- `REVALIDATION_SECRET`

Back up Production before the first write.

Exit codes:

| Code | Meaning                                                                   |
| ---- | ------------------------------------------------------------------------- |
| `0`  | Dry run or write finished, or there was nothing to publish                |
| `1`  | The command refused to start or the write failed                          |
| `2`  | The plan has refusals; Production was not changed                         |
| `3`  | Production was updated, but revalidation failed; run `npm run revalidate` |

## Testing

Vitest covers GraphQL resolvers and `SectionRenderer` grouping logic. Tests run without a database connection.

```bash
npm run test:run
```

CI runs on every push and pull request. Production Vercel builds do not run the test suite. Before any test file loads, Vitest refuses `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, and the `POSTGRES_*` URL variables unless each set value is empty or its host is `localhost`, `127.0.0.1`, or `::1`.

## Deployment

Pushes to `main` deploy to Vercel automatically. The build script (`scripts/vercel-build.sh`) runs `prisma generate`, `prisma migrate deploy`, then `next build`. Schema changes land as committed SQL under `prisma/migrations/`. The build does not seed and does not run tests, so the production database URL is never passed to the suite. Local `prisma db seed` refuses non-loopback hosts and non-empty `pages` tables unless `ALLOW_NON_EMPTY_LOCAL_SEED=1`.

An existing database that already has the current tables must be baselined once with `prisma migrate resolve --applied 0_baseline` before `prisma migrate deploy` can succeed. After that, apply later migrations with `npx prisma migrate deploy` (or `npm run db:migrate`). `prisma db push` remains available for local experiments only.

Required Vercel environment variables:

| Variable                | Purpose                                         |
| ----------------------- | ----------------------------------------------- |
| `DATABASE_URL`          | PostgreSQL (Neon pooled URL)                    |
| `DATABASE_URL_UNPOOLED` | Direct URL for `migrate deploy` during build    |
| `REVALIDATION_SECRET`   | Bearer token for on-demand revalidation         |
| `NEXT_PUBLIC_SITE_URL`  | Canonical URL (`https://www.fastdogcoding.com`) |

## Forking

This project is [MIT licensed](./LICENSE). You are welcome to fork and adapt it for your own portfolio. Please replace Fast Dog Coding branding and see [TRADEMARK.md](./TRADEMARK.md) for trademark boundaries.

## Author

**Grant Lindsay** — Principal Software Architect, [Fast Dog Coding, LLC](https://fastdogcoding.com)  
[grant@fastdogcoding.com](mailto:grant@fastdogcoding.com)
