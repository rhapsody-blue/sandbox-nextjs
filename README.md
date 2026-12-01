# sandbox-nextjs

Task management application built with Next.js App Router, PostgreSQL, and Drizzle ORM.

## Requirements

- Docker Desktop (or another Docker Compose-compatible engine)

## Getting Started

Start the development server:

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
