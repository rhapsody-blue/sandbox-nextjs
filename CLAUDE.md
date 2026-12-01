# CLAUDE.md

@AGENTS.md

## Claude Code specific notes

- Always run commands via `docker compose run --rm app ...` (never on the host). Inside the dev container, run them directly.
- After changes, run `type-check`, `lint:fix`, and the relevant `test:*` scripts.
- Shared Claude Code settings live in `.claude/settings.json`; personal overrides go in `.claude/settings.local.json` (git-ignored).
