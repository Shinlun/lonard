# AGENTS.md

Guidance for AI coding agents working on **Lonard**, a private, invite-only family social network (news feed, calendar, genealogy, members directory). Read [README.md](./README.md) first for setup and the full command list.

## Stack

pnpm monorepo (Node `22.14.0`, pnpm `10.5.0`).

- `apps/api`: NestJS, MikroORM (PostgreSQL), Zod via `@lonestone/nzoth`, Better Auth, Sharp, Nodemailer/Mailjet.
- `apps/web-spa`: React 19, Vite, React Router v7, Tailwind, TanStack Query, i18next.
- `apps/landing`: public landing page, static HTML in French, English and Korean (React Router `prerender`, Tailwind, nginx). See [its README](./apps/landing/README.md).
- `packages/ui`: shared shadcn/Radix + Tailwind components.
- `packages/openapi-generator`: generated types, schemas and SDK used by the front. Never edit generated code by hand.
- `packages/schematics`: code generators for the API.

API modules live in `apps/api/src/modules/*`, front features in `apps/web-spa/app/features/*`.

## Rules to read before coding

The rules live in one place each. Read the ones that fit your task and follow them:

- API work (`apps/api`): [docs/api-guidelines.md](./docs/api-guidelines.md)
- Front work (`apps/web-spa`, `packages/ui`): [docs/front-guidelines.md](./docs/front-guidelines.md)
- Cursor rules in `.cursor/rules/` hold the same conventions (naming, module creation steps). Do not duplicate them elsewhere.

Key points:

- Use `pnpm` only. Use Node 22.14.0 (`fnm use` or `nvm use`).
- Naming: kebab-case for directories and component files, PascalCase for types/classes, camelCase for variables/functions, `handle*` for event handlers, `use*` for hooks, booleans prefixed with a verb (`isLoading`).
- API: a new module is created with `pnpm schematics:module <name>`, then entity, contract (Zod), service, controller, module. Validate with Zod contracts and use `TypedRoute`, `TypedBody`, `TypedParam` from `@lonestone/nzoth/server`.
- After changing an API contract or controller, run `pnpm generate` and commit the client so the front stays typed. It needs no running API, database or `.env` file.
- Database: schema changes need a MikroORM migration. Always generate it with `NODE_ENV=test pnpm --filter=api db:migrate:create` (no database needed) and commit the updated snapshot with it. A hand-written migration leaves the snapshot outdated. Check with `NODE_ENV=test pnpm --filter=api db:migrate:check`. `db:fresh*` is for local databases only.

## Commands (from the repo root)

| Task | Command |
| --- | --- |
| Install | `pnpm install` |
| Infrastructure (Postgres, RustFS) | `pnpm docker:up` / `pnpm docker:down` |
| Dev (API + web + landing) | `pnpm dev` |
| Lint / fix | `pnpm lint` / `pnpm lint:fix` |
| Typecheck | `pnpm typecheck` |
| Build | `pnpm build` |
| Tests | `pnpm test` (API Jest tests, landing and web Vitest tests) |
| OpenAPI client | `pnpm generate` |
| Create / check a migration | `NODE_ENV=test pnpm --filter=api db:migrate:create` / `db:migrate:check` |
| Local DB reset + seed | `pnpm --filter=api db:fresh:seed` |

Before opening or updating a PR, run `pnpm lint`, `pnpm typecheck` and `pnpm test`. CI runs lint, typecheck and test.

## Git and pull requests

- The integration branch is **`develop`**. Branch from `origin/develop` and open PRs against `develop`. `main` is for releases: never push to it.
- Branch name: `<type>/<issue-number>-<slug>` (for example `feat/12-event-reminders`).
- Commits follow Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`...).
- The PR description says why, what, and how it was tested, and contains `Closes #<n>`.
- If the PR contains a migration, add a "Migrations" section to the description: tables changed, effect on existing data, possible data loss, rollback, and what still needs manual testing. CI only runs migrations on an empty database, so it cannot catch problems with existing data.
- Do not commit `.env` files or secrets. Only `.env.example` files are tracked.

CI (`.github/workflows/ci.yml`, on PRs and pushes to `develop`/`main`) runs `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and fails if the committed OpenAPI client is outdated. A second job applies all migrations on an empty Postgres, reverts and reapplies the last one (except the initial migration, which has no `down()`), then runs `db:migrate:check`. A third job builds the Docker image of `apps/landing` and checks its redirects, 404s and pages. A fourth job builds the images of `apps/api` and `apps/web-spa` and starts them on an empty database (`.github/scripts/check-app-images.sh`). `apps/web-spa` imports a type from `apps/api/src`, so its tsconfig carries the API decorator options and a `src/*` path alias: keep them.
