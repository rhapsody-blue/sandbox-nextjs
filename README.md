# sandbox-nextjs

Task management application built with Next.js App Router, PostgreSQL, and Drizzle ORM.

## Requirements

- Docker Desktop (or another Docker Compose-compatible engine)

## Getting Started

Start the development server (installs dependencies, applies Drizzle migrations, and starts Next.js):

```sh
docker compose up
```

The application is available at <http://localhost:3001> (the container listens on 3000; Compose publishes it on host port 3001 so it can run next to other local apps on 3000).

After editing `package.json`, reinstall dependencies:

```sh
docker compose down
docker compose run --rm app pnpm install
docker compose up
```

## Local Keycloak (authentication)

`docker compose up` also starts a development-only Keycloak at <http://localhost:8180> (admin console `admin` / `admin`) with the `task-app` realm and test users `alice` / `alice` and `bob` / `bob`. These credentials are for local development only.

Open <http://localhost:3001>: you are sent to the login page. Click **Log in**, sign in as `alice` on Keycloak, and you return to the app with "Signed in as alice" in the sidebar. **Log out** ends both the app session and the Keycloak session. Each user sees only their own tasks: create a task as `alice`, log out, sign in as `bob`, and Alice's task is not listed (opening its URL shows "Task not found."). Admins see every task. Grant or revoke the admin role after the user has signed in once (takes effect on the next request):

```sh
docker compose run --rm app pnpm run authz:grant-admin bob
docker compose run --rm app pnpm run authz:revoke-admin bob
```

See the Authentication and authorization section in `AGENTS.md` for the design and the variables needed to switch to Amazon Cognito.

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

## Testing

| Layer | Location | Tooling |
| --- | --- | --- |
| Unit | `__tests__/unit/` | Vitest |
| Component | `__tests__/components/` | Vitest + React Testing Library (jsdom) |
| Integration | `__tests__/integration/` | Vitest + PGlite (in-memory PostgreSQL, no running database needed) |
| E2E | `e2e/` | Playwright (Chromium) against a production build and a disposable PostgreSQL |

### Unit, component and integration tests

Run all Vitest suites once:

```sh
docker compose run --rm app pnpm exec vitest run
```

Run a single layer:

```sh
docker compose run --rm app pnpm run test:unit
docker compose run --rm app pnpm run test:components
docker compose run --rm app pnpm run test:integration
```

Run in watch mode:

```sh
docker compose run --rm app pnpm run test:watch
```

Generate a coverage report (`coverage/`):

```sh
docker compose run --rm app pnpm run test:coverage
```

If tests fail and the output ends with `Map.groupBy is not a function`, rerun with `--reporter=tap-flat` to see the failure details (the container's Node 20 lacks `Map.groupBy`):

```sh
docker compose run --rm app pnpm exec vitest run --reporter=tap-flat
```

### E2E tests

E2E tests run in a dedicated `e2e` service built from the official Playwright image. It installs dependencies, migrates the `postgres-test` database (`tasks_test`, separate from the development database), builds the app, and runs Playwright:

```sh
docker compose run --rm e2e
```

Arguments are passed to `playwright test`, for example to run one spec file or filter by test name:

```sh
docker compose run --rm e2e e2e/delete-task.spec.ts
docker compose run --rm e2e --grep "cancel"
```

The HTML report is written to `playwright-report/` and failure screenshots/traces to `test-results/`.

The test database keeps running after the E2E run. Stop it when you are done (its data is discarded):

```sh
docker compose stop postgres-test
```

## Storybook

Start Storybook for UI components at <http://localhost:6006>:

```sh
docker compose --profile storybook up storybook
```

Build a static Storybook (`storybook-static/`):

```sh
docker compose run --rm app pnpm run build-storybook
```

## Dev Container

Open the repository in VS Code and choose **Dev Containers: Reopen in Container**. It attaches to the `app` service (with `postgres`), starts the Next.js dev server, and forwards port 6006; the app itself is reached through the Compose port mapping at <http://localhost:3001>. Inside the container, run commands directly (for example `pnpm run lint`). Run E2E tests from the host with `docker compose run --rm e2e`.

## Deployment

The `runner` Dockerfile target is the standalone production image. Apply migrations with the `migrate` target before starting it:

```sh
docker build --target migrate -t sandbox-nextjs-migrate .
docker run --rm -e DATABASE_URL=postgresql://... sandbox-nextjs-migrate
```

## Environment Variables

For local non-Docker execution, copy `.env.example` to `.env.local` and adjust `DATABASE_URL` as needed.

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `APP_URL`, `AUTH_ISSUER`, `AUTH_CLIENT_ID`, `AUTH_CLIENT_SECRET`, `AUTH_BACKCHANNEL_ORIGIN`, `AUTH_LOGOUT_URL` | Sign-in configuration; see Authentication and authorization in `AGENTS.md`. Docker Compose sets them for the local Keycloak |
| `LOG_LEVEL` | Minimum Pino log level (`trace`, `debug`, `info`, `warn`, `error`, `fatal`, `silent`). Defaults to `info`; Docker Compose forwards the host value, e.g. `LOG_LEVEL=debug docker compose up` |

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

A pre-commit hook (husky + lint-staged) runs `eslint --fix` on staged files. From the host it runs inside the `app` container, so Docker must be running when you commit.
