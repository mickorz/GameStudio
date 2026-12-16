# Contributor Guide

For contributors; dev-process docs live in `dev-docs/` (committed to git), rules in root `CLAUDE.md`.

## Environment & Common Commands

- Node.js 18+, npm, Git.
- Sub-project commands (run inside the sub-project directory):

| Command | Description |
|---------|-------------|
| `npm install` | Install sub-project dependencies |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type check + production build |
| `npm run check` | Run self-check script (crispy-squishy) |

## Architecture at a Glance

- `GameLibrary/`: one directory per game, requirement docs (`*需求.md`, `技术选型.md`) alongside the source project.
- `game-research/`: one package per game — `game.md` (overview), `manifest.json` (index), `exploration.json` (exploration log), `flows/`, `screens/`, `design/`, `evidence/` — captured by the `game-design-capture` skill.
- Root-level dirs (`docs/`, `dev-docs/`, `dev-examples/`, `thirdparties/`): see README and `CLAUDE.md`.

## Tests

- Sub-project self-check: `npm run check` (`scripts/selfcheck.ts` shipped with crispy-squishy).
- Docs and research packages are reviewed manually.

## Local Development Loop

1. New game: create a directory under `GameLibrary/`, land the requirement doc first, then the project.
2. Dev-process docs (designs, progress, pitfalls) go to the matching `dev-docs/` sub-directory, see the table in `CLAUDE.md`.
3. Experiment scripts go to `dev-examples/` (one topic per directory); graduate them into the real project once validated.
4. Before committing, confirm `.gitignore` is effective (node_modules, dist, etc. stay out).

## Release

- Each game builds and ships independently (e.g. crispy-squishy `npm run build` produces static files; crispy-squishy-3d targets the Bilibili mini-game platform).
- No root-level unified release pipeline.
