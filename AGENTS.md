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

## Runtime and dependencies

- Node.js 20+ and pnpm 12 are used, running inside Docker containers.
- Run all commands through Docker Compose; do not install Node.js or pnpm on the host.
- Run one-off commands with `docker compose run --rm app <command>`.
- After changing `package.json`, update dependencies with `docker compose run --rm app pnpm install`.
- Build scripts for native/binary dependencies (such as `esbuild`) must be explicitly approved in `pnpm-workspace.yaml` (`allowBuilds`).
- Dependencies are managed with Docker volumes (`node_modules`) to persist across container restarts.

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

## Code quality

- ESLint is configured with `eslint-config-next` for Next.js best practices.
- Run `docker compose run --rm app pnpm run type-check` to check TypeScript types.
- Run `docker compose run --rm app pnpm run lint:fix` to automatically fix ESLint issues.
- **All comments and strings in source code should be in English.**

## Development workflow

- The Docker Compose environment runs `pnpm install && pnpm run db:migrate && pnpm dev` in the `app` container.
- The application is accessible at `http://localhost:3000`.
- Hot reloading is enabled through volume mounts.
- `NODE_ENV` is not hardcoded in `docker-compose.yml` so `pnpm run dev`, `pnpm run build`, and `pnpm run start` each use Next.js's standard environment mode.

## Database

- PostgreSQL 15 runs as a Docker Compose service (`postgres`).
- Drizzle ORM (`postgres` driver) is used for database access (`lib/db/index.ts`) and schema definition (`lib/db/schema.ts`).
- Drizzle Kit (`drizzle.config.ts`) manages SQL migrations in `drizzle/`.
- Database connection is configured via `DATABASE_URL` environment variable.

## Application structure

- **`app/page.tsx`**: Home page (task list)
- **`app/tasks/new/page.tsx`**: Create task page
- **`app/tasks/[id]/page.tsx`**: Task detail page
- **`app/tasks/[id]/edit/page.tsx`**: Edit task page
- **`app/layout.tsx`**: Root layout with sidebar and global styles
- **`app/globals.css`**: Tailwind CSS imports and theme variables
- **`components/`**: Reusable React components
  - `components/layout/`: Sidebar and `PageContent` layout wrappers
  - `components/tasks/`: Task list, detail, form, status badge, delete dialog
  - `components/ui/`: Reusable UI primitives
- **`lib/`**: Shared utilities, queries, and Server Actions
  - `lib/db/`: Database client and schema
  - `lib/queries/`: Server-side read queries (`getTasks`, `getTaskById`)
  - `lib/actions/`: Server Actions for CRUD mutations (`createTask`, `updateTask`, `deleteTask`)
  - `lib/validations/`: Zod schemas for input validation
  - `lib/constants/`: Shared task labels, colors, and `FormState` type

## Validation and error handling

- Zod is used for input validation in Server Actions.
- Server Actions return `{ success: boolean, errors?: Record<string, string | string[]> }`.
- Form components use `useActionState` to display validation errors.
- Database and system errors are stored in `errors._form` for display at the form level.

## Styling

- Tailwind CSS v4 is used for styling.
- The project uses the default Tailwind configuration.
- Global styles are in `app/globals.css` (only Tailwind directives).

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

- **Rebuild the Docker image after Dockerfile changes**:

  ```sh
  docker compose build
  ```
