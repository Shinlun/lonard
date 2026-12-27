# API Backend

This API is built with NestJS and serves as the backend for frontend applications.
[API Guidelines](../docs/api-guidelines.md)

## Architecture

The API is organized into modules following NestJS's modular architecture:

### Modules
- [Auth](./src/modules/auth/README.md)
- [Config](./src/modules/config/README.md)
- [Db](./src/modules/db/README.md)
- [Email](./src/modules/email/README.md)

## Stack

Among the most important:
- [NestJS](https://github.com/nestjs/nest) as the backend framework
- [MikroORM](https://mikro-orm.io/) as the ORM
- [better-auth](https://www.better-auth.com/docs) as the authentication module
- [Zod](https://zod.dev/) for input and output API data validation
- [ESLint](https://eslint.org/) for code formatting and implementing various syntax rules
- [Antfu](https://github.com/antfu/eslint-config)'s ESLint configuration as a base
- [DotEnv](https://github.com/motdotla/dotenv) to manage configuration files (.env) regardless of OS

## Installation

```bash
pnpm install
```

## Configuration

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `DATABASE_PORT` | Database connection port | Yes | - |
| `DATABASE_HOST` | Database connection host | Yes | - |
| `DATABASE_USER` | Database connection user | Yes | - |
| `DATABASE_PASSWORD` | Database connection password | Yes | - |
| `DATABASE_NAME` | Database name | Yes | - |
| `API_PORT` | Port on which the API listens | Yes | - |
| `BETTER_AUTH_SECRET` | Secret key for JWTs | Yes | - |
| `NODE_ENV` | Environment (`development`, `test`, `develop`, `demo`, `production`). `demo` unlocks the demo restore endpoint. | No | `development` |
| `DEMO_SHARED_PASSWORD` | Password of every login account after a demo restore. Only used with `NODE_ENV=demo`. | For the demo restore | - |
| `TRUSTED_ORIGINS` | List of trusted origins. ⚠️ If you change the port of your frontends, you need to update this variable. | Yes | - |

See [`apps/api/.env.example`](/apps/api/.env.example) for reference.

## Getting Started

```bash
# Copy basic env
cp .env.example .env

# Run the API in development
pnpm run dev

# Run the API in production
pnpm run build
node dist/main.js
```

## OpenAPI documentation

The API is automatically documented with OpenAPI (if you use the correct decorators and add `openapi()` to your zod schemas).

By default you can access the documentation at `http://localhost:3000/api/docs`.

Better-auth also has a plugin to generate the documentation for you. You can find its specific documentation at `http://localhost:3000/api/auth/reference` by default.

## Database management

### Migrations flow

There are 2 cases:

1. You are still in development, and no data exists in production. At this point, you do not need to handle migrations yet (but you can if you want).

2. Some data exists in production (or staging), that you need to keep between deployments. At this point, you need to handle migrations.

1. No data exists in production

Reset your db

```bash
pnpm db:fresh # Drop the database and re-create from your entity files
```

Reset + seed

```bash
pnpm db:seed # Same but run seeders afterwards
```

2. Some data exists in production

Drop the DB and perform database migrations without seeding:

```bash
pnpm db:migrate:fresh # Drop the database and migrate up to the latest version
```

Or migration + seed

```bash
pnpm db:migrate:seed # Same but run seeders afterwards
```

After making changes to your entities, you will need to create and commit a new migration.

⚠️ Remember to reset your db state before creating a migration.

```bash
# Generate a migration
pnpm db:migrate:create

# Run migrations
pnpm db:migrate:up

# Rollback last migration
pnpm db:migrate:down
```

## Demo environment

The demo environment (`NODE_ENV=demo`) hosts an anonymized, shareable copy of the app. Its data is frozen as committed JSON fixtures under [`src/seeders/demo-data/`](src/seeders/demo-data/) and can be restored on demand by an admin via `POST /api/admin/demo/restore` (surfaced as a "Restore demo" button in the SPA settings, only when `VITE_DEMO=true`). The endpoint truncates every table and reseeds from the fixtures. Nothing is removed from the object storage.

`POST /api/admin/demo/restore?language=` accepts `fr` (default), `en` or `kr`. It sets the language of the content and of the interface of the demo accounts. In the fixtures, each text holds its three versions side by side: `{ "fr": "…", "en": "…", "kr": "…" }`.

The post photos are committed in [`demo-data/photos/`](src/seeders/demo-data/photos/) and the restore uploads those missing from the bucket, before it deletes any data. `demo-photo-<n>.jpg` is `https://picsum.photos/id/<n>/1200/800`. The avatars are only in the demo bucket: keep their media rows.

`DEMO_SHARED_PASSWORD` is **required for the restore** and has no default. It sets the password given to every reseeded login account. Without it, the restore is refused before any data is deleted. A new value applies at the next restore, after the API has restarted.

With `NODE_ENV=demo`, the API does not create the default `admin@example.com` account at startup. An account created by an earlier version is removed by the next restore.

### Safety: restore can only run against a marked demo database

Restore is protected by **two independent guards**, both of which must pass:

1. `NODE_ENV=demo` (cheap check, but spoofable by misconfiguration).
2. The connected database must physically contain a sentinel row in the unmanaged `demo_environment_marker` table.

The marker is placed deliberately (see below), so a production database has no such row and can **never** be wiped by this endpoint — even if `NODE_ENV=demo` were set by mistake. Because the marker lives in an unmanaged table (not a MikroORM entity), `clearDatabase()` leaves it intact, so it survives every restore.

Stamp the demo database once, directly against the demo Postgres (a fresh/recreated demo DB must be re-stamped before restore works again):

```sql
CREATE TABLE IF NOT EXISTS demo_environment_marker (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  marked_at timestamptz NOT NULL DEFAULT now(),
  note text
);
INSERT INTO demo_environment_marker (note) VALUES ('demo environment');
```

### Dates and tours after a restore

On restore, posts, comments, reactions and events move by the same number of whole days, so that the most recent published post is from the current day (UTC). Birth, death and relation dates, and the birthday and anniversary events that repeat them, do not move. When editing the fixtures:

- Give the most recent post an early time (UTC), and no later comment or reaction: otherwise they are in the future right after a restore.
- Set all-day events at `12:00:00.000Z`: an event at midnight local time can change day when the shift crosses a daylight saving change.
- Do not name a day of the week, a season or a holiday in the texts: a restore can happen on any date.
- Keep at least three public events in the 14 days after the most recent post: the home page shows them.
- Look at a photo before writing about it.

After a restore, the guided tours are completed for the admin account only.

## Building with Docker

### Building the Image

```bash
# At the project root
docker build -t lonestone/api -f apps/api/Dockerfile .
```

### Running the Container

```bash
docker run -p 3000:3000 \
  -e DATABASE_PASSWORD=password \
  -e DATABASE_USER=user \
  -e DATABASE_NAME=dbname \
  -e DATABASE_HOST=db \
  -e DATABASE_PORT=5432 \
  -e BETTER_AUTH_SECRET=secret \
  -e API_PORT=3000 \
  lonestone/api
```

### Running with Migrations (if applicable)

If you use database migrations, you can run them when starting the container by uncommenting the appropriate line in the Dockerfile or using a custom command:

```bash
docker run -p 3000:3000 \
  -e DATABASE_PASSWORD=password \
  -e DATABASE_USER=user \
  -e DATABASE_NAME=dbname \
  -e DATABASE_HOST=db \
  -e DATABASE_PORT=5432 \
  -e BETTER_AUTH_SECRET=secret \
  -e API_PORT=3000 \
  lonestone/api sh -c "pnpm migration:run && node dist/main.js"
```
