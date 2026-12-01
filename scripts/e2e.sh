#!/bin/sh
# Entry point of the `e2e` Docker Compose service.
# Prepares the app against the test database and runs Playwright.
# Any arguments are forwarded to `playwright test`.
set -eu

pnpm install --frozen-lockfile --store-dir /pnpm-store
pnpm run db:migrate
pnpm run build
exec pnpm exec playwright test "$@"
