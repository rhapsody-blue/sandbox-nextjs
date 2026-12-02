# Agent guidance

## Documentation maintenance

**Important**: After completing any new development or changes, update this AGENTS.md file with:

- New architectural decisions or patterns introduced
- Changes to project structure or conventions
- New dependencies or tools and how to use them
- Common pitfalls or gotchas discovered
- Any setup steps or commands that differ from the documented workflow

This ensures future AI agents and developers have accurate, up-to-date guidance.

## Project structure

- This is a Next.js App Router application with PostgreSQL and Drizzle ORM.
- All application code is in the root directory.
- Structure follows Next.js conventions:
  - `app/`: Application routes and layouts
  - `components/`: Reusable React components
  - `lib/`: Shared utilities, database client, and Server Actions
  - `instrumentation.ts`: Next.js instrumentation hook (`onRequestError` logs unexpected server errors)
  - `__tests__/`: Vitest unit, component and integration tests; `test/`: shared Vitest setup, fixtures and helpers
  - `e2e/`: Playwright specs; `scripts/e2e.sh`: entry point of the `e2e` Docker service
  - `.storybook/`: Storybook configuration; stories live next to components as `*.stories.tsx`
  - `.husky/`: Git hooks (`pre-commit` runs lint-staged)
  - `.devcontainer/`: Dev container definition (attaches to the `app` Compose service)

## Runtime and dependencies

- Node.js 20+ and pnpm 12 are used, running inside Docker containers.
- Run all commands through Docker Compose; do not install Node.js or pnpm on the host.
- Run one-off commands with `docker compose run --rm app <command>`.
- After changing `package.json`, update dependencies with `docker compose run --rm app pnpm install`.
- Build scripts for native/binary dependencies (such as `esbuild`) must be explicitly approved in `pnpm-workspace.yaml` (`allowBuilds`).
- Dependencies are managed with Docker volumes (`node_modules`) to persist across container restarts.
- Node 20 constraint: some newer tool majors require Node 22+. `lint-staged` is kept on v16 (v17 needs Node >= 22.22.1). Check `pnpm audit engines` before upgrading tools.

## Dev container

- `.devcontainer/devcontainer.json` reuses `docker-compose.yml`: it attaches to the `app` service (workspace `/app`), also starts `postgres`, keeps the service's own command (`overrideCommand: false`, so the Next.js dev server starts as usual) and forwards port 6006. The app is reached through the Compose port mapping (`localhost:3001`), not a dev container port forward, so it matches `APP_URL`.
- Inside the dev container, run commands directly (`pnpm run lint`, `pnpm exec vitest run`, ...) instead of `docker compose run --rm app ...`.
- E2E tests need the separate `e2e` service and Docker, so run `docker compose run --rm e2e` from the host.
- The `dev` image installs `git` (for husky / lint-staged) and marks `/app` as a `safe.directory`, because the bind-mounted repository is owned by the host user.

## Available scripts

Run these scripts from the repository root with `docker compose run --rm app pnpm run <script>`:

- `dev`: Start the Next.js development server (Turbopack)
- `build`: Build the application for production
- `start`: Start the production server
- `lint`: Run ESLint
- `lint:fix`: Run ESLint and fix issues automatically
- `type-check`: Run TypeScript type checking without emitting files
- `db:generate`: Generate Drizzle SQL migrations
- `db:migrate`: Apply Drizzle migrations to PostgreSQL
- `db:push`: Push schema changes directly to PostgreSQL
- `db:studio`: Open Drizzle Studio
- `authz:grant-admin <username|user id>` / `authz:revoke-admin <username|user id>`: Change a user's role (`scripts/set-role.ts`, run with `tsx`); see Authorization
- `test` / `test:watch`: Run Vitest in watch mode (use `pnpm exec vitest run` for a single run of all Vitest suites)
- `test:unit`: Run unit tests in `__tests__/unit`
- `test:integration`: Run integration tests in `__tests__/integration`
- `test:components`: Run component tests in `__tests__/components`
- `test:coverage`: Run all tests with V8 coverage
- `test:e2e` (`:ui`, `:headed`, `:debug`, `:report`): Playwright commands; normally run through the `e2e` service (`docker compose run --rm e2e`) instead of the `app` container, which has no browsers
- `storybook`: Start the Storybook dev server on port 6006 (use the `storybook` Compose service, see below)
- `build-storybook`: Build static Storybook into `storybook-static/` (git-ignored)
- `prepare`: Install husky Git hooks (runs automatically on `pnpm install`)

## Code quality

- ESLint is configured with `eslint-config-next` for Next.js best practices.
- Run `docker compose run --rm app pnpm run type-check` to check TypeScript types.
- Run `docker compose run --rm app pnpm run lint:fix` to automatically fix ESLint issues.
- A husky `pre-commit` hook runs lint-staged, which runs `eslint --fix --max-warnings=0` on staged JS/TS files (config: `lint-staged` in `package.json`). Biome is intentionally not used.
  - The hook detects where it runs: inside a container (`/.dockerenv` exists, e.g. the dev container) it calls `pnpm exec lint-staged` directly; on the host it runs `docker compose run --rm --no-deps -T app pnpm exec lint-staged`. Docker must be running to commit from the host.
  - Hooks are installed by `pnpm install` (`prepare: husky` sets `core.hooksPath` to `.husky/_`). If they are missing, run `docker compose run --rm --no-deps app pnpm run prepare`.
- **All comments and strings in source code should be in English.**

## Claude Code configuration

- `CLAUDE.md` is the entry point Claude Code loads; it imports this file with `@AGENTS.md`. Keep shared guidance here and only Claude Code-specific notes in `CLAUDE.md`.
- `.claude/settings.json` (committed) holds shared permissions:
  - Allowed without prompting: `lint`, `type-check`, `test`, `db:generate` via `docker compose run --rm app pnpm run ...`, plus read-only `docker compose` and `git` commands.
  - Require confirmation: `git push`, `db:push`, `db:migrate`.
  - Denied: reading `.env` and `.env.*` (this also blocks `.env.example`, because deny rules take precedence over allow rules).
- `.claude/settings.local.json` is for personal overrides and is git-ignored.

## Development workflow

- The Docker Compose environment runs `pnpm install && pnpm run db:migrate && pnpm dev` in the `app` container.
- The application is accessible at `http://localhost:3001`. The dev server listens on 3000 inside the container; Compose publishes it on host port 3001 so it can run next to other local apps on 3000. `APP_URL` and the Keycloak client's redirect URIs use 3001; change them together.
- Hot reloading is enabled through volume mounts.
- `NODE_ENV` is not hardcoded in `docker-compose.yml` so `pnpm run dev`, `pnpm run build`, and `pnpm run start` each use Next.js's standard environment mode.

## Database

- PostgreSQL 15 runs as a Docker Compose service (`postgres`). Containers reach it at `postgres:5432`; from the host it is published on `localhost:5433` (not 5432, so it can run next to other local PostgreSQL instances).
- Gotcha: if `docker compose up` fails with `port is already allocated`, Compose can leave the container without any network. A later `docker compose up` reuses it, the in-container healthcheck still passes, and `db:migrate` exits with code 1 and no message (the hostname `postgres` does not resolve). Free the port, then recreate the container with `docker compose up --force-recreate`.
- Drizzle ORM (`postgres` driver) is used for database access (`lib/db/index.ts`) and schema definition (`lib/db/schema.ts`).
- Drizzle Kit (`drizzle.config.ts`) manages SQL migrations in `drizzle/`.
- Database connection is configured via `DATABASE_URL` environment variable.
- Tables (`lib/db/schema.ts`):
  - `users`: application users identified by the identity provider's `(issuer, subject)` pair (unique index `users_issuer_subject_key`), with `username` and `role` (`USER_ROLES`: `user` default, `admin`). Everything else references the internal `users.id`, never the IdP `sub`, so switching identity providers (Keycloak → Cognito) only means relinking `issuer` / `subject`.
  - `sessions`: server-side login sessions. `id` is the SHA-256 hex hash of the random cookie token (the raw token is never stored); `id_token` is kept only as the logout `id_token_hint`; `expires_at` is the sliding idle expiry and `absolute_expires_at` the hard limit. Sessions are deleted with their user (`ON DELETE CASCADE`).
  - `tasks.owner_id`: required FK to `users.id` (`ON DELETE NO ACTION`, so a user who still owns tasks cannot be deleted), indexed.
- `LEGACY_USER_ID` (nil UUID) is a non-loginable user (issuer `urn:sandbox-nextjs:legacy`) created by migration `0001`, which assigns all pre-existing tasks to it. Its issuer is never a real IdP, so no session resolves to it; its tasks are hidden from regular users and visible only to admins. `setUserRole()` refuses to change it.
- Migration `0001_add_users_sessions_task_owner.sql` is hand-edited after `drizzle-kit generate` (legacy user insert and owner backfill before `SET NOT NULL`). When a generated migration adds a `NOT NULL` column to a table with data, edit it the same way and keep the final schema identical to the snapshot.

## Authentication and authorization

Equivalent to `sandbox-bun-hono-react-router`'s Keycloak + Casbin setup, implemented without Keycloak-specific code or Casbin: OIDC via `openid-client`, database-backed sessions, and an owner/admin policy in the application. It was added in phases 0–3 (local IdP, schema, sign-in, authorization).

### How sign-in works

- **Flow**: Authorization Code + PKCE with a confidential client, entirely on the server (BFF). The browser never sees IdP tokens.
  - `GET /auth/login` (`app/auth/login/route.ts`): creates PKCE verifier, `state`, `nonce`, stores them with the sanitized `returnTo` in the `auth_tx` cookie (httpOnly, `SameSite=Lax`, path `/auth/callback`, 10 minutes), and redirects to the IdP. Login is a GET link (`<a>`, not `next/link`, not a form) so the cross-origin redirect is a navigation unaffected by CSP `form-action 'self'` and is never prefetched.
  - `GET /auth/callback` (`app/auth/callback/route.ts`): verifies state, PKCE, nonce and the ID token (signature, issuer, audience, expiry) with `openid-client`, upserts the user by `(issuer, subject)`, creates a session and redirects to `returnTo`. Any failure (missing transaction, IdP `error`, verification failure) goes to `/login?reason=failed`; IdP unreachable at login start goes to `/login?reason=unavailable`. The transaction cookie is cleared in every case.
  - `logout` Server Action (`lib/actions/auth.ts`): deletes the session row and cookie first, then `redirect()`s to the IdP logout (`end_session_endpoint` with `id_token_hint` and `post_logout_redirect_uri` = `/login`). If the IdP has no `end_session_endpoint`, `AUTH_LOGOUT_URL` is used Cognito-style (`client_id`, `logout_uri`); if the IdP is unreachable, it ends at `/login`. A Server Action redirect is a client-side navigation, so CSP `form-action` does not block it (it needs JavaScript).
- **Sessions** (`lib/auth/session.ts`): the cookie (`session`, or `__Host-session` with `Secure` when `APP_URL` is HTTPS; httpOnly, `SameSite=Lax`, expires at the absolute limit) holds 32 random bytes; the DB stores only the SHA-256 hash. Idle timeout 30 minutes (extended at most once a minute), absolute lifetime 10 hours (`lib/auth/config.ts`). IdP access/refresh tokens are not stored; only the ID token is kept for logout. Expired rows are deleted when read.
- **Data Access Layer** (`lib/auth/dal.ts`): `getCurrentUser()` / `requireUser()` (per-request `cache()`d). `requireUser()` redirects to `/login`, or `/login?reason=expired` when a cookie was present but the session is invalid. Every page that shows user data and every Server Action calls it; Server Actions are public endpoints, so page checks alone are not enough. Roles are never taken from the IdP; new users get `user`.
- **`proxy.ts`**: optimistic check only. Requests without a session cookie (except `/login` and `/auth/*`) are redirected to `/login?returnTo=<path>`. It never validates the session.
- **`returnTo`** is sanitized by `sanitizeReturnTo()` (`lib/auth/return-to.ts`): only same-origin paths, never `//…`, backslashes, control characters or auth routes.
- **UI**: `app/login/page.tsx` (welcome card like the reference app; `reason` → message from `lib/auth/messages.ts`). `components/layout/user-menu.tsx` shows "Signed in as …" and the Log out button in the sidebar inside a `<Suspense>` boundary. Pages live in the `app/(app)` route group, whose layout renders the sidebar; `/login` and the root `not-found.tsx` render without it.
- **Logging**: `User signed in` / `User signed out` (info, `userId`) and `Sign-in failed` (warn, `reason`, `errorType`). Tokens, codes and claims are never logged.

### Authorization

- Policy (`lib/auth/authorization.ts`): `user` may create tasks and list/read/update/delete their own; `admin` may do everything with every task (including legacy tasks). `can(user, action, task?)` decides single actions; `taskScope(user)` is the same rule as a Drizzle condition (`owner_id = user.id`, or none for admins). Keep the two in sync when the policy changes; the unit tests cover both.
- Enforcement is in the data layer, not the UI:
  - `lib/queries/tasks.ts` resolves the user itself with `requireUser()` (callers cannot pass another user) and filters with `taskScope()`; `getTaskById()` returns `null` for tasks the user may not read, so pages show the same "Task not found." as for missing tasks and other users' task IDs are not disclosed.
  - `updateTask` / `deleteTask` add `taskScope()` to the `WHERE` clause of the single `UPDATE` / `DELETE`, so the check and the write are atomic; a task the user may not change returns "Task not found.". Editing never changes `owner_id`. `createTask` always sets `owner_id` to the signed-in user.
- Roles live in `users.role` (`user` default, `admin`) and are read from the database on every request, so changes take effect on the next request (no restart, unlike the reference app's in-memory Casbin enforcer). IdP roles/groups are not used.
- Grant or revoke admin from an operator-controlled environment; the user must have signed in once. Usernames must be unique (otherwise pass the user id from the `users` table):

  ```sh
  docker compose run --rm app pnpm run authz:grant-admin alice
  docker compose run --rm app pnpm run authz:revoke-admin alice
  ```

  The logic is `setUserRole()` in `lib/auth/roles.ts`; `scripts/set-role.ts` is a thin CLI around it, run with `tsx` (dev dependency; the standalone production image does not contain it, so run the command from the dev image against the target `DATABASE_URL`).
- Admins see no owner column; the UI is the same for every role.

### Configuration

| Variable | Description |
| --- | --- |
| `APP_URL` | Public base URL (default `http://localhost:3000`). Derives the redirect URI (`/auth/callback`), the post-logout URI (`/login`) and whether cookies are `Secure`. |
| `AUTH_ISSUER` | OIDC issuer URL (discovery at `/.well-known/openid-configuration`). |
| `AUTH_CLIENT_ID`, `AUTH_CLIENT_SECRET` | Confidential client credentials (`client_secret_post`). |
| `AUTH_SCOPE` | Optional, default `openid profile email`. |
| `AUTH_BACKCHANNEL_ORIGIN` | Development only: origin that server-side requests to the issuer origin are sent to (`http://keycloak:8080` in Compose). |
| `AUTH_LOGOUT_URL` | For providers without `end_session_endpoint` (Cognito: `https://<domain>/logout`). |

Docker Compose sets these for the local Keycloak. Switching to Amazon Cognito: set `AUTH_ISSUER` to `https://cognito-idp.<region>.amazonaws.com/<userPoolId>`, the app client ID/secret, `AUTH_LOGOUT_URL` to the user pool domain's `/logout`, unset `AUTH_BACKCHANNEL_ORIGIN`, and register `<APP_URL>/auth/callback` and `<APP_URL>/login` as callback / sign-out URLs. Usernames come from `preferred_username`, then `cognito:username`, `email`, `name`. Existing users can be relinked by updating `users.issuer` / `users.subject`.

### Cache Components gotchas (found in phase 2)

- Reading the session is request-time data. With `cacheComponents`, `new Date()` / `Date.now()` during rendering is an error even after `cookies()` (runtime prefetches render with cookies available), and `connection()` makes dev validation flag the route. `readSession()` therefore compares expiry with the database clock (`now()` in the same query); tests pass an explicit time.
- Dev "instant navigation" validation flags pages that `await requireUser()` at the top level: client navigations between task routes only re-render below the shared segment, so `(app)/loading.tsx` does not cover them. Task detail and edit pages render their content in an inner component behind `<Suspense fallback={<PageLoading />}>`; `/tasks/new` keeps its static form and checks the session with `<Suspense fallback={null}><RequireSession /></Suspense>` (`components/auth/require-session.tsx`). The warning's stack may point at `UserMenu` because the per-request `cache()` attributes the session read to its first caller.
- `getByRole("alert")` matches Next.js' route announcer as well; E2E specs locate messages by text.

- **Local identity provider**: the `keycloak` Compose service (Keycloak 26, `start-dev`) imports `keycloak/realm-export.json` (realm `task-app`) and the login theme in `keycloak/themes/task-app` (copied from `sandbox-bun-hono-react-router`; theme caching is disabled). Keycloak is only a development stand-in: the app must speak plain OIDC so that Amazon Cognito can replace it by configuration.
  - Browser URL: `http://localhost:8180` (host port 8180 so it can run next to other local Keycloak instances on 8080). Admin console: `admin` / `admin`. Test users: `alice` / `alice`, `bob` / `bob`. Development only.
  - Client `task-next`: confidential (secret `task-next-dev-secret`), Authorization Code only (no direct access grants), PKCE `S256` required, redirect URI `http://localhost:3001/auth/callback`, post-logout redirect `http://localhost:3001/*`, scopes `basic profile email`.
  - Realm changes in the JSON only apply to a fresh import. Recreate the container (`docker compose rm -sf keycloak && docker compose up -d keycloak`) or edit the realm in the admin console.
- **Issuer vs. Docker network (verified in Phase 0)**: Keycloak runs with `--hostname http://localhost:8180`, so the issuer and every endpoint in its discovery document use `localhost:8180`, which the `app` container cannot reach. Discovering through `http://keycloak:8080` fails `openid-client`'s issuer check (`OAUTH_JSON_ATTRIBUTE_COMPARISON_FAILED`). The working approach is to keep the public issuer and pass a `customFetch` to `openid-client` that rewrites the issuer origin to `http://keycloak:8080` for server-side requests (discovery, token, JWKS); it must be set on the discovery options and on the returned configuration. Gate it behind a development-only setting; it is not needed when the issuer is reachable (e.g. Cognito). `allowInsecureRequests` is needed for the plain-HTTP local issuer only.
- **Verified Keycloak behavior**: the ID token carries `sub`, `preferred_username`, `email` and `name` with `aud` = `task-next` (lifetime 300 s); the callback includes the RFC 9207 `iss` parameter; requests without PKCE are rejected; `buildEndSessionUrl` with `id_token_hint` and `post_logout_redirect_uri` ends the Keycloak SSO session and redirects without a confirmation page. Cognito has no `end_session_endpoint` in discovery, so logout needs a provider-specific fallback.

## Application structure

- **`app/(app)/`**: Route group for signed-in pages; `layout.tsx` renders the sidebar, `loading.tsx` / `error.tsx` cover its pages
  - `app/(app)/page.tsx`: Home page (task list)
  - `app/(app)/tasks/new/page.tsx`: Create task page
  - `app/(app)/tasks/[id]/page.tsx`: Task detail page
  - `app/(app)/tasks/[id]/edit/page.tsx`: Edit task page
- **`app/login/page.tsx`**, **`app/auth/login/route.ts`**, **`app/auth/callback/route.ts`**: Sign-in (see Authentication)
- **`app/layout.tsx`**: Root layout (fonts and global styles only)
- **`app/not-found.tsx`**: Global 404 (rendered without the sidebar)
- **`app/globals.css`**: Tailwind CSS imports and theme variables
- **`components/`**: Reusable React components
  - `components/layout/`: Sidebar, `UserMenu`, `PageContent` and `PageLoading`
  - `components/auth/`: `RequireSession` (session check for pages whose content does not depend on the user)
  - `components/tasks/`: Task list, detail, form, status badge, delete button with confirmation dialog
  - `components/ui/`: Reusable UI primitives
- **`lib/`**: Shared utilities, queries, and Server Actions
  - `lib/db/`: Database client and schema
  - `lib/queries/`: Server-side read queries (`getTasks`, `getTaskById`), scoped to the signed-in user
  - `lib/actions/`: Server Actions for CRUD mutations (`createTask`, `updateTask`, `deleteTask`)
  - `lib/validations/`: Zod schemas for input validation
  - `lib/constants/`: Shared task labels, colors, and `FormState` type
  - `lib/logger.ts`: Pino logger (`logger`, `createLogger`) and `errorFields()`
  - `lib/auth/`: Authentication and authorization (`config`, `oidc`, `session`, `users`, `dal`, `return-to`, `messages`, `authorization`, `roles`); `lib/actions/auth.ts`: `logout` Server Action
- **`scripts/set-role.ts`**: CLI behind `authz:grant-admin` / `authz:revoke-admin`

## Validation and error handling

- Zod is used for input validation in Server Actions.
- Server Actions return `{ success: boolean, errors?: Record<string, string | string[]> }`.
- Form components use `useActionState` to display validation errors.
- Database and system errors are stored in `errors._form` for display at the form level.

## Logging

- Server-side logs use Pino (`lib/logger.ts`) and are JSON lines on standard output with `service: "sandbox-nextjs"`. Set the minimum level with `LOG_LEVEL` (default `info`); Docker Compose forwards the host variable to the `app` service. Do not use `console.*` in server code.
- Pino redacts common credential fields (`password`, `token`, `authorization`, `cookie`, ...) at the top level and up to five nested levels.
- Never log raw error messages or stacks: they can contain secrets or submitted data. Spread `errorFields(error)` into the log object instead; it returns `errorType` (the error name) and, when present on the error or its `cause` chain, the string `errorCode` (e.g. PostgreSQL SQLSTATE).
- Logging responsibility:
  - Server Actions catch their own failures and return `errors._form`, so they log with `logger.error({ action, taskId?, ...errorFields(error) }, ...)` before returning.
  - Query functions (`lib/queries`) do not log; they rethrow (with `cause`) and the failure is logged once by `onRequestError` in `instrumentation.ts`, with `digest`, `method`, `path` (query string removed), `routePath` and `routeType`. The `digest` matches the one Next.js shows on the error page, so use it to correlate user reports with logs.
  - `instrumentation.ts` imports the logger dynamically and only when `NEXT_RUNTIME === "nodejs"`, because Pino needs Node.js APIs. Do not import `lib/logger.ts` from Client Components or Edge code.
- `pino` is in Next.js's built-in `serverExternalPackages` list, so it is not bundled and works without extra `next.config.ts` settings (including the standalone output). Do not add Pino transports such as `pino-pretty` to the app; they run in worker threads and are fragile under bundling. Pipe the output through a formatter locally if needed.
- There is no per-request ID yet. Adding one would need a `proxy.ts` that sets an `X-Request-ID` request header and code that reads it with `headers()`, which makes the reading component dynamic under `cacheComponents`.
- `app/error.tsx` still uses `console.error`; it runs in the browser, where Pino is not used.
- Gotcha: besides the `onRequestError` JSON line, the Next.js server itself prints uncaught rendering errors to stderr as `⨯ Error: ...` with the full `cause` chain (including Drizzle's SQL text and query params). This is Next.js's built-in output, not Pino, and redaction does not apply to it. Log collectors should treat stderr as potentially sensitive, or ingest only the JSON lines from stdout.

## Security headers

- `next.config.ts` sends a Content Security Policy and `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` on every route, and disables `X-Powered-By`.
- `script-src` includes `'unsafe-inline'` because Next.js injects inline scripts. A nonce-based CSP would remove it but forces dynamic rendering of every page, which defeats Cache Components / Partial Prerendering. Development additionally allows `'unsafe-eval'` and `ws:` (HMR).
- Fonts are self-hosted by `next/font`, so `font-src 'self'` is enough. When adding an external resource (images, analytics, ...), extend the matching directive.

## Deployment

- `Dockerfile` target `runner` is the standalone production image (`node server.js`). It contains no migrations or drizzle-kit.
- Apply migrations with the `migrate` target (a one-off job), e.g. `docker build --target migrate -t sandbox-nextjs-migrate . && docker run --rm -e DATABASE_URL=... sandbox-nextjs-migrate`.
- No health check endpoint exists yet; add one (e.g. `app/api/health/route.ts`) when a Docker healthcheck or load balancer needs it.

## Storybook

- Storybook 10 with `@storybook/nextjs-vite` (`next/link`, `next/navigation`, `next/font` work in stories; `nextjs.appDirectory` is enabled in `.storybook/preview.ts`).
- Start it with `docker compose --profile storybook up storybook` and open `http://localhost:6006`. Build static output with `docker compose run --rm app pnpm run build-storybook`.
- The app compiles Tailwind through `@tailwindcss/turbopack`, which Vite cannot use, so `.storybook/main.ts` adds `@tailwindcss/vite` in `viteFinal`. `app/globals.css` is imported in `preview.ts`.
- Stories are colocated (`components/**/*.stories.tsx`). Components that receive mutations as props (`TaskForm`, `DeleteTaskButton`) get fake actions built with `fn()` from `storybook/test`.
- `TaskList` and `TaskDetail` import the `deleteTask` Server Action (and therefore `@/lib/db`) directly, so they have no stories; importing them in Storybook would require a database connection.
- The `"use client"` "module level directive may not be preserved" warnings during `build-storybook` are expected and harmless.

## Testing

### Test layers

| Layer | Location | Tooling | What it covers |
| --- | --- | --- | --- |
| Unit | `__tests__/unit/` | Vitest | Zod schemas (`lib/validations`), schema constants and types (`lib/db/schema.ts`), logger (`lib/logger.ts`), `onRequestError` (`instrumentation.ts`), `proxy.ts`, and auth modules (`auth/`: helpers, policy, DAL, OIDC client) |
| Component | `__tests__/components/` | Vitest + React Testing Library (jsdom) | Client components in `components/tasks/` |
| Integration | `__tests__/integration/` | Vitest + PGlite | Queries (`lib/queries`) and Server Actions (`lib/actions`) including owner/admin authorization; sign-in route handlers, logout, sessions and roles (`auth/`); schema constraints / the `0001` backfill migration (`db/schema.test.ts`) against a real PostgreSQL engine |
| E2E | `e2e/` | Playwright (Chromium) | Full user flows through the built app and a real PostgreSQL |

- Async Server Components (`app/**/page.tsx`) are not unit-tested; they are covered by E2E, as the Next.js docs recommend. Keep logic out of pages so it can be tested in `lib/`.
- Suggested cadence: unit/component tests on every change, integration tests before committing, E2E before opening a PR.
- Coverage targets: 80%+ overall and 90%+ for validation and business logic (`lib/validations`, `lib/actions`). Check with `test:coverage`.
- Known gaps (intentionally not covered): the error path when a query fails (`lib/queries` only rethrows), and the database-down case that renders `app/error.tsx`.

### Shared test code

- `test/setup.ts`: Vitest setup (jest-dom matchers, RTL `cleanup`, Node 20 `ReadableStream` workaround).
- `test/fixtures/tasks.ts`: `createTaskFixture(overrides)` and `mockTasks` for component tests.
- `test/helpers/database.ts`: `createTestDb()`, `resetDb()` (deletes sessions, tasks and every user except the legacy owner), `seedTasks()` (`ownerId` defaults to `LEGACY_USER_ID`) and `seedUser()` (unique test `issuer` / `subject`) for PGlite-based integration tests.
- There are no shared mock modules. Each test file declares its own `vi.mock(...)`; when the factory needs outer variables (e.g. spies to assert on), create them with `vi.hoisted()` because `vi.mock` is hoisted above imports.

### Unit, component and integration tests (Vitest)

- Components receive mutations as props (`action` for `TaskForm`, `onDelete` for `DeleteTaskButton`), so tests pass a `vi.fn` instead of mocking Server Actions. `useActionState` works in jsdom and does not need mocking. `TaskList` and `TaskDetail` import `deleteTask` directly, so their tests mock `@/lib/actions/tasks`.
- Icon-only and per-row buttons carry an `aria-label` that includes the task title (e.g. `Delete {title}`); tests and E2E specs locate them by that accessible name.
- Integration tests run against PGlite, an in-memory PostgreSQL (`@electric-sql/pglite`). Each file replaces `@/lib/db` with `createTestDb()` (applies the `drizzle/` migrations) and calls `resetDb()` in `beforeEach`; no running database is required. Mark these files with `// @vitest-environment node`. Simulate DB failures with `vi.spyOn(db, "insert")` etc.
- Vitest sets `LOG_LEVEL=silent` (`vitest.config.mts`), so Pino writes nothing during tests. To assert logging, `vi.spyOn(logger, "error")` (from `@/lib/logger`) and check the fields; also assert that the raw error message is absent. To test output or redaction, build a logger with `createLogger({ level: "info", destination })`.
- Query and Server Action tests mock `@/lib/auth/dal` (`requireUser`) with a `vi.hoisted` spy that resolves to a user from `seedUser()` (pass `{ role: "admin" }` for admins); make it throw `REDIRECT:/login` to test unauthenticated calls. Seed tasks with the current user's `ownerId` (the actions test uses a local `seedOwnTasks()`), otherwise they belong to the legacy owner and are invisible to regular users. Session tests (`__tests__/integration/auth/session.test.ts`) mock `next/headers` `cookies()` with an in-memory map and pass an explicit time to `readSession()`. `proxy.ts` is unit-tested with `new NextRequest(...)`.
- The successful sign-in flow is tested without an identity provider, split at `lib/auth/oidc.ts`:
  - `__tests__/unit/auth/oidc.test.ts` replaces `openid-client` and checks what the module passes to it (discovery options, backchannel rewrite, PKCE/state/nonce, the callback URL rebuilt from `APP_URL`, verification checks, logout URLs). The module caches the discovered configuration, so each test loads a fresh copy with `vi.resetModules()` + dynamic `import()` and sets variables with `vi.stubEnv`.
  - `__tests__/integration/auth/routes.test.ts` calls the `GET` exports of `app/auth/login/route.ts` and `app/auth/callback/route.ts` with `NextRequest`s, mocking only `startLogin` / `completeLogin`; user upsert, session creation, cookies and redirects run against PGlite. Read response cookies with `response.cookies.get()`.
  - `__tests__/integration/auth/logout.test.ts` runs the `logout` Server Action with the in-memory `cookies()` mock, a throwing `redirect` mock and a mocked `buildLogoutUrl`. `__tests__/unit/auth/dal.test.ts` mocks `readSession` and reloads the module per test so React's `cache()` starts empty.
  - Real protocol verification (signatures, Keycloak itself) is only checked manually; see README.
- When testing Server Actions, mock `next/navigation`'s `redirect` to throw (as Next.js does) and assert with `rejects.toThrow("REDIRECT:...")`; mock `revalidatePath` from `next/cache`.
- Write typed mocks in the Vitest 2+ form `vi.fn<(a: A) => R>()`; the old `vi.fn<[A], R>()` form fails `type-check`.
- jsdom enforces form constraint validation: a form with an empty `required` field is never submitted, so fill required inputs before clicking submit.
- Node 20 workarounds (do not change without re-running the whole suite): `jsdom` is pinned to 25.0.1, `undici` is pinned to 6.21.0 (direct dependency plus the override in `.npmrc`), Vitest uses `pool: "forks"`, and `test/setup.ts` polyfills `ReadableStream`.
- Gotcha: the container runs Node 20, which lacks `Map.groupBy`. When tests fail, Vitest's default reporter crashes while printing the summary. Use `pnpm exec vitest run --reporter=tap-flat` to see failure messages.

### E2E tests (Playwright)

- Specs live in `e2e/` and are excluded from Vitest. Run them with `docker compose run --rm e2e`; extra args go to `playwright test` (e.g. `docker compose run --rm e2e e2e/delete-task.spec.ts`).
- The `e2e` service (profile `test`, Dockerfile target `e2e`) uses the official Playwright image. `scripts/e2e.sh` runs `pnpm install`, `db:migrate`, `next build`, then `playwright test` against `next start`.
- It talks to the `postgres-test` service (`tasks_test` on tmpfs), never the dev database. `e2e/support/db.ts` refuses any database whose name does not end in `_test`. `postgres-test` keeps running after `docker compose run --rm e2e`; stop it with `docker compose stop postgres-test` (its data is discarded).
- E2E specs do not go through Keycloak. `signIn(context, { username, role, expiresInMs })` from `e2e/support/auth.ts` inserts a user and a session row directly and sets the `session` cookie; a negative `expiresInMs` creates an expired session. No `AUTH_*` variables are set in the `e2e` service, so `/auth/login` ends at `/login?reason=unavailable` and logout ends at `/login` (both are covered by `e2e/auth.spec.ts`). Verify the real Keycloak flow manually (see README).
- Each spec calls `resetDatabase()` (truncates tasks and sessions, deletes all users except the legacy owner) and `signIn(context)` in `beforeEach`, and seeds rows directly with `seedTask()` from `e2e/support/db.ts`. Seeded tasks belong to the most recently signed-in user unless `ownerId` is given; `e2e/authorization.spec.ts` covers user isolation (two browser contexts) and admin access; because the DB is shared, Playwright runs with `workers: 1`.
- Only Chromium is configured. The Playwright image also ships Firefox and WebKit, so adding them to `projects` in `playwright.config.ts` is enough.
- The Playwright image is glibc-based, so the `e2e` service has its own `e2e_node_modules` / `e2e_next` volumes. Do not share them with the Alpine `app` service.
- Keep `@playwright/test` (pinned exactly) and the image tag in the Dockerfile `e2e` stage on the same version.
- Gotcha: with `cacheComponents`, the previous route stays in the DOM as hidden `<Activity>` content after navigation, so `getByText` can hit hidden duplicates (strict mode violation). Prefer role-scoped locators.
- The `"next start" does not work with "output: standalone"` warning during E2E runs is expected and harmless.
- Reports land in `playwright-report/` and `test-results/` (git-ignored).

## Styling

- Tailwind CSS v4 is used for styling (compiled by `@tailwindcss/turbopack`; no `tailwind.config`).
- `app/globals.css` imports Tailwind, `tw-animate-css` (animation utilities such as `animate-in` / `fade-in-*`) and `shadcn/tailwind.css` (variants such as `data-open:` / `data-closed:` mapped to Radix `data-state`), then defines the theme tokens. The shadcn/ui components in `components/ui/` rely on both imports.
- `cn()` in `lib/utils.ts` is `twMerge(clsx(...))`. tailwind-merge is required: without it, a `className` override such as `p-0` loses to a component default like `py-(--card-spacing)` because Tailwind orders the generated CSS, not the class string.

## Common tasks

- **Start the development server**:

  ```sh
  docker compose up
  ```

- **Stop the development server**:

  ```sh
  docker compose down
  ```

- **Add a dependency**:

  ```sh
  docker compose run --rm app pnpm add <package>
  ```

- **Add a dev dependency**:

  ```sh
  docker compose run --rm app pnpm add -D <package>
  ```

- **Run type checking**:

  ```sh
  docker compose run --rm app pnpm run type-check
  ```

- **Run linting**:

  ```sh
  docker compose run --rm app pnpm run lint:fix
  ```

- **Run unit, component and integration tests**:

  ```sh
  docker compose run --rm app pnpm exec vitest run
  ```

- **Start Storybook**:

  ```sh
  docker compose --profile storybook up storybook
  ```

- **Run E2E tests**:

  ```sh
  docker compose run --rm e2e
  ```

- **Rebuild the Docker image after Dockerfile changes**:

  ```sh
  docker compose build
  ```
