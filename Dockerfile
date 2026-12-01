FROM node:20-alpine AS base

RUN corepack enable && corepack prepare pnpm@12.25.1 --activate

FROM base AS deps
WORKDIR /app

COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml* ./
RUN pnpm install --frozen-lockfile

# Development image used by the `app` service and the dev container.
# git is needed by husky / lint-staged; the bind-mounted repository is owned by
# the host user, so mark it as safe for the root user in the container.
FROM base AS dev
WORKDIR /app

RUN apk add --no-cache git \
  && git config --system --add safe.directory /app

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

EXPOSE 3000 6006

CMD ["pnpm", "dev"]

FROM base AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1

RUN mkdir -p public && pnpm build

# One-off job that applies Drizzle migrations to the database in DATABASE_URL.
# The standalone `runner` image does not include drizzle-kit or the SQL files.
# Usage: docker build --target migrate -t sandbox-nextjs-migrate . &&
#        docker run --rm -e DATABASE_URL=... sandbox-nextjs-migrate
FROM base AS migrate
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY package.json drizzle.config.ts ./
COPY drizzle ./drizzle

CMD ["pnpm", "run", "db:migrate"]

FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

CMD ["node", "server.js"]

# E2E test runner. The Playwright image ships the browsers and their system
# dependencies. Keep this tag in sync with @playwright/test in package.json.
FROM mcr.microsoft.com/playwright:v1.65.1-noble AS e2e

RUN npm install -g pnpm@12.25.1

WORKDIR /app
