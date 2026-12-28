<p align="center">
  <img src="./assets/logo-preview.webp" alt="Lonard logo" width="200">
</p>

# Lonard

**Lonard** is a private, family-oriented social network. It gives a family its own small, closed space to stay in touch across generations: sharing news, keeping a shared calendar of events and birthdays, exploring the family genealogy, and maintaining member profiles and relations.

Everything is invite-only and access-controlled: there is no public feed, no advertising, and no third-party tracking. It is meant to be self-hosted by a family for a family.

## ✨ Features

- **News feed / Timeline** — Family members publish posts, comment, react, and mention each other.
- **Calendar & Events** — A shared calendar with events, reminders, and automatically generated birthday events.
- **Genealogy** — An interactive family tree built from members and their relations.
- **Members directory** — Member profiles with contact info, biographical details, and family relations.
- **Home dashboard** — Upcoming events & birthdays, recent news, and member statistics at a glance.
- **Notifications** — In-app notifications for relevant activity.
- **Email digests** — Scheduled weekly recaps and event reminders (via Mailjet in production, MailDev locally).
- **Media** — Image uploads with automatically generated variants, stored in S3-compatible storage.
- **Authentication** — Email/password login with email verification and password reset.

## 📋 Table of Contents

- [Lonard](#lonard)
  - [✨ Features](#-features)
  - [🛠️ Tech Stack](#️-tech-stack)
  - [📁 Project Structure](#-project-structure)
  - [📋 Prerequisites](#-prerequisites)
  - [🚀 Run the project locally](#-run-the-project-locally)
  - [🐳 Run the project with Docker](#-run-the-project-with-docker)
  - [🔌 Services & URLs](#-services--urls)
  - [⌨️ Useful Commands](#️-useful-commands)
  - [💻 Development](#-development)
  - [🔄 Continuous Integration (CI)](#-continuous-integration-ci)
  - [📚 Documentation](#-documentation)
  - [🚀 Deployment](#-deployment)
  - [🤖 Assistant (Claude)](#-assistant-claude)
  - [📄 License](#-license)

## 🛠️ Tech Stack

The project is a **monorepo** managed with **pnpm workspaces**. This keeps the full stack in one place, enables end-to-end type safety, and lets a single change span backend and frontend in one PR.

### Frontend

- [React 19](https://react.dev/) - JavaScript library for building user interfaces
- [React Router v7](https://reactrouter.com/) - Declarative routing for React
- [Tailwind CSS](https://tailwindcss.com/) - Utility-first CSS framework
- [Shadcn UI](https://ui.shadcn.com/) / [Radix UI](https://www.radix-ui.com/) - Accessible, reusable components
- [TanStack Query](https://tanstack.com/query/latest) - Asynchronous state management
- [i18next](https://www.i18next.com/) - Internationalization

### Backend

- [NestJS](https://nestjs.com/) - Progressive Node.js framework
- [MikroORM](https://mikro-orm.io/) - TypeScript ORM for Node.js
- [Zod](https://zod.dev/) - TypeScript-first schema validation
- [Better Auth](https://www.better-auth.com/docs) - Authentication and authorization
- [Sharp](https://sharp.pixelplumbing.com/) - Image processing for media variants
- [Nodemailer](https://nodemailer.com/) / [Mailjet](https://www.mailjet.com/) - Transactional & scheduled emails

### Infrastructure

- [Docker](https://www.docker.com/) - Containerization platform
- [PostgreSQL](https://www.postgresql.org/) - Relational database
- [RustFS](https://rustfs.com/) - S3-compatible object storage
- [DotenvX](https://dotenvx.com/) - Environment variable management

## 📁 Project Structure

```
lonard/
├── apps/                       # Main applications
│   ├── api/                    # Backend API (NestJS)
│   │   └── src/modules/        # auth, members, posts, events, media,
│   │                           # relations, reactions, notifications,
│   │                           # scheduled-emails, email, users, db
│   ├── web-spa/                # Web SPA (React / Vite / React Router)
│   │   └── app/features/       # home, timeline, calendar, members,
│   │                           # genealogy, settings, auth
│   └── landing/                # Public landing page (static, fr / en / ko)
├── packages/                   # Shared packages
│   ├── ui/                     # Reusable UI components (shadcn/ui + Tailwind)
│   ├── openapi-generator/      # Generated types, schemas & SDK (API ↔ front)
│   └── schematics/             # Code generators for the API
├── docs/                       # Project documentation & guidelines
├── docker-compose.yml          # Local infrastructure (Postgres + RustFS)
└── .github/                    # GitHub Actions workflows
```

## 📋 Prerequisites

- [Node.js](https://nodejs.org/) `22.14.0` (see the `engines` field in the root `package.json`)
- [pnpm](https://pnpm.io/) `10.5.0`
- [Docker](https://www.docker.com/) and [Docker Compose](https://docs.docker.com/compose/)

We recommend [fnm](https://github.com/Schniz/fnm) (or `nvm`) to manage Node versions.

## 🚀 Run the project locally

This is the recommended setup for day-to-day development: infrastructure (database + storage) runs in Docker, while the API and the web app run directly on your machine with hot reload.

**1. Clone the repository**

```bash
git clone git@github.com:Shinlun/lonard.git
cd lonard
```

**2. Use the correct Node & pnpm versions**

```bash
fnm use 22.14.0      # or: nvm use 22.14.0
npm i -g pnpm@10.5.0
```

**3. Install dependencies** (from the repo root — this installs every workspace)

```bash
pnpm install
```

**4. Set up environment variables**

The root `.env` is used by Docker Compose; each app has its own `.env`.

```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web-spa/.env.example apps/web-spa/.env
cp apps/landing/.env.example apps/landing/.env
cp packages/openapi-generator/.env.example packages/openapi-generator/.env
```

> ⚠️ The API URL and ports appear in several of these files. If you change a port, update every file that references it (including `TRUSTED_ORIGINS` in the API env).

**5. Start the infrastructure (Postgres + RustFS)**

```bash
pnpm docker:up
```

**6. Set up the database schema and seed data**

For a fresh local database, this creates the schema from the entities and loads sample data:

```bash
pnpm --filter=api db:fresh:seed
```

It creates two accounts to sign in with, both with the password `Password123!`: `admin@example.com` (admin) and `user@lonestone.com`.

> See the [API README](apps/api/README.md#database-management) for the migration-based workflow used when production data must be preserved.

**7. Generate the OpenAPI client** (shared types & SDK used by the frontend)

```bash
pnpm generate
```

**8. Start the applications in development mode**

```bash
pnpm dev
```

This starts the API, the web app and the landing page in parallel with hot reload. See [Services & URLs](#-services--urls) for where to reach them.

> 📧 **Optional — local emails:** transactional and scheduled emails are sent through [MailDev](https://maildev.github.io/maildev/) in development. Install it (`npm i -g maildev`) and run `maildev` to catch emails locally on `http://localhost:1080`. See the [Email module README](apps/api/src/modules/email/README.md).

## 🐳 Run the project with Docker

You can run the whole stack in containers. The provided `docker-compose.yml` only defines the **infrastructure** (Postgres + RustFS); the API and web app are built from their respective `Dockerfile`s.

**1. Prerequisites**

- Docker and Docker Compose installed and running.
- A configured root `.env` file (`cp .env.example .env`).

**2. Start the infrastructure**

```bash
pnpm docker:up
# equivalent to: docker-compose up -d
```

This brings up PostgreSQL and RustFS with the credentials/ports defined in your root `.env`.

**3. Build the application images** (run from the repo root)

```bash
# API image
docker build -t lonard/api -f apps/api/Dockerfile .

# Web SPA image (the API URL is baked in at build time)
docker build -t lonard/web-spa \
  --build-arg VITE_API_URL=http://localhost:3000 \
  -f apps/web-spa/Dockerfile .
```

**4. Run the API container**

Point the container at the Postgres started by Docker Compose. On macOS/Windows use `host.docker.internal` as the DB host; on Linux, run it on the compose network or use the host IP.

```bash
docker run -p 3000:3000 \
  -e DATABASE_HOST=host.docker.internal \
  -e DATABASE_PORT=5111 \
  -e DATABASE_USER=postgres \
  -e DATABASE_PASSWORD=postgres \
  -e DATABASE_NAME=lonestone_test \
  -e API_PORT=3000 \
  -e BETTER_AUTH_SECRET=test_secret_key_for_better_auth \
  -e TRUSTED_ORIGINS=http://localhost:3000,http://localhost:5173 \
  -e INITIAL_ADMIN_EMAIL=you@example.com \
  -e INITIAL_ADMIN_PASSWORD='<at least 12 characters>' \
  lonard/api
```

The last two variables create the [first admin account](apps/api/README.md#first-admin-account).

> If you need to apply migrations on startup, override the command:
> `... lonard/api sh -c "pnpm db:migrate:up && node dist/src/main.js"`

**5. Run the web app container**

```bash
docker run -p 8080:80 lonard/web-spa
```

The web app is then available on `http://localhost:8080`.

> For image build details and runtime variable replacement, see the [API README](apps/api/README.md#building-with-docker) and [Web SPA README](apps/web-spa/README.md#building-with-docker).

## 🔌 Services & URLs

With the default configuration, the following endpoints are available locally:

| Service              | URL                                      | Notes                                  |
| -------------------- | ---------------------------------------- | -------------------------------------- |
| Web app (SPA)        | `http://localhost:5173`                  | Vite dev server                        |
| Landing page         | `http://localhost:5175/fr`               | Also `/en` and `/ko`                   |
| API                  | `http://localhost:3000`                  | NestJS                                 |
| API docs (OpenAPI)   | `http://localhost:3000/api/docs`         | Scalar reference                       |
| Auth docs            | `http://localhost:3000/api/auth/reference` | Better Auth reference                |
| PostgreSQL           | `localhost:5111`                         | Port from root `.env`                  |
| RustFS (S3 API)      | `http://localhost:9000`                  | Object storage                         |
| RustFS console       | `http://localhost:9001/rustfs/console/`  | Web UI                                 |
| MailDev (optional)   | `http://localhost:1080`                  | Local email inbox                      |

## ⌨️ Useful Commands

### Docker

- **Start infrastructure**: `pnpm docker:up`
- **Stop infrastructure**: `pnpm docker:down`
- **View logs**: `pnpm docker:logs`

### Development

- **Start everything (parallel)**: `pnpm dev`
- **Build all apps/packages**: `pnpm build`
- **Type-check**: `pnpm typecheck`
- **Lint**: `pnpm lint` (auto-fix: `pnpm lint:fix`)
- **Generate the OpenAPI client**: `pnpm generate`

### Database (run with `pnpm --filter=api ...`)

- **Recreate schema from entities**: `db:fresh`
- **Recreate schema + seed**: `db:fresh:seed`
- **Create a migration**: `db:migrate:create`
- **Run / rollback migrations**: `db:migrate:up` / `db:migrate:down`
- **Recreate via migrations (+ seed)**: `db:migrate:fresh` / `db:migrate:seed`

### Tests

- **Run all tests**: `pnpm test`

## 💻 Development

- The **API** is built with NestJS and exposes a REST API documented with OpenAPI. See the [API README](apps/api/README.md).
- The **web-spa** is a React single-page application. See the [Web SPA README](apps/web-spa/README.md).
- The **landing** page is a set of static pages, deployed separately from the app. See the [Landing README](apps/landing/README.md).

You can run each app individually:

```bash
# API only (from the repo root)
pnpm --filter=api dev

# Web app only
pnpm --filter=web-spa dev

# Landing page only
pnpm --filter=@lonestone/landing dev
```

Shared packages:

- **`packages/ui`** — Reusable UI components built with shadcn/ui and Tailwind.
- **`packages/openapi-generator`** — Generates the types, validators, and SDK the frontend uses to talk to the API. Regenerate with `pnpm generate` after changing API contracts.

## 🔄 Continuous Integration (CI)

CI runs on GitHub Actions (`.github/workflows/ci.yml`) for pushes and pull requests to the main branches. It runs **lint**, **type-check**, and **build** jobs. See the [GitHub Workflows README](.github/README.md).

## 📚 Documentation

Additional documentation lives in the `docs/` folder and in each app's README. It is also consumed by the project's Cursor rules.

- [Self-hosting guide](docs/self-hosting.md)
- [Frontend Guidelines](docs/front-guidelines.md)
- [Backend Guidelines / API Guidelines](docs/api-guidelines.md)
- [API README](apps/api/README.md)
- [Web SPA README](apps/web-spa/README.md)
- [Landing README](apps/landing/README.md)

## 🚀 Deployment

Lonard is designed to be self-hosted. **To install it on your own server, follow the [self-hosting guide](docs/self-hosting.md).** The main options are:

- Use a PaaS (e.g. Render, Dokploy) that builds and hosts the API and web app images.
- Build the Docker images yourself, push them to a registry, and deploy them wherever you like.
- Use Docker Compose for a simple single-host setup, with the files of [`self-hosting`](self-hosting): this is what the guide describes.

Whichever you choose, you will need a managed or self-hosted PostgreSQL database and an S3-compatible object store for media. Refer to the [API README](apps/api/README.md) and [Web SPA README](apps/web-spa/README.md) for image build and configuration details.

## 🤖 Assistant (Claude)

The API has an optional assistant that answers questions about Lonard data with Claude (Anthropic). It is off by default.

**Privacy:** when the assistant is enabled, the messages users write and the Lonard data the assistant reads to answer them (members, events...) are sent to Anthropic.

Configure it in `apps/api/.env` (see `apps/api/.env.example`):

| Variable | Default | Meaning |
| --- | --- | --- |
| `ASSISTANT_ENABLED` | `false` | Turns the assistant on |
| `ANTHROPIC_API_KEY` | none | Key from the Claude Console. Without it, the assistant is disabled |
| `ASSISTANT_MONTHLY_BUDGET_USD` | `100` | Budget per period for all accounts together |
| `ASSISTANT_USER_MONTHLY_BUDGET_USD` | `20` | Budget per period for each account |
| `ASSISTANT_BUDGET_RESET_DAY` | `1` | Day of the month a period starts (the last day in shorter months) |
| `ASSISTANT_KEY_ENCRYPTION_SECRET` | none | At least 32 characters. Encrypts the personal Anthropic keys of the accounts. Without it, personal keys are unavailable |

- Create the key in a Claude Console workspace of its own, with a spend limit as a safety net.
- Consumption is counted per database. If several environments share the same credits, split the budget between them.
- With `NODE_ENV=demo`, Claude is never called.
- Each account can add its own Claude Console key (`sk-ant-api...`). With it, the account's and the common limits do not apply to that account and its usage is not counted in them. Changing `ASSISTANT_KEY_ENCRYPTION_SECRET` makes the stored keys unusable: those accounts use the common key until they add theirs again.

## 📄 License

Lonard is source-available under the [PolyForm Noncommercial License 1.0.0](LICENSE.md): you can read, install, change and share it for any noncommercial purpose, such as hosting your own family. Commercial use, including selling hosting, is not allowed.

Parts of the code come from other projects, under their own licenses: see the [third-party notices](THIRD_PARTY_NOTICES.md).
