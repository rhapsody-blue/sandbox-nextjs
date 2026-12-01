# sandbox-nextjs

Task management application built with Next.js App Router, PostgreSQL, and Drizzle ORM.

## Requirements

- Docker Desktop (or another Docker Compose-compatible engine)

## Getting Started

Start the development server (installs dependencies, applies Drizzle migrations, and starts Next.js):

```sh
docker compose up
```

The application is available at <http://localhost:3000>.

After editing `package.json`, reinstall dependencies:

```sh
docker compose down
docker compose run --rm app pnpm install
docker compose up
```

## Database

Generate Drizzle SQL migrations after updating `lib/db/schema.ts`:

```sh
docker compose run --rm app pnpm run db:generate
```

Apply migrations to PostgreSQL:

```sh
docker compose run --rm app pnpm run db:migrate
```

Open Drizzle Studio:

```sh
docker compose run --rm app pnpm run db:studio
```

## Production Build

Run production build:

```sh
docker compose run --rm app pnpm run build
```

Start production server:

```sh
docker compose run --rm --service-ports app pnpm run start
```

## Environment Variables

For local non-Docker execution, copy `.env.example` to `.env.local` and adjust `DATABASE_URL` as needed.

## Code Quality

Run TypeScript type checking:

```sh
docker compose run --rm app pnpm run type-check
```

Run ESLint:

```sh
docker compose run --rm app pnpm run lint
```

Fix ESLint issues:

```sh
docker compose run --rm app pnpm run lint:fix
```
