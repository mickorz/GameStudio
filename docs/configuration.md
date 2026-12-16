# Configuration Reference

This repo is a workspace collection and has **no root-level global configuration system**. Configuration lives at two levels:

## Configuration Fields

| Name | Type | Location | Description |
|------|------|----------|-------------|
| Sub-project build config | TS/JSON | `GameLibrary/<game>/vite.config.ts` etc. | Each game ships its own build/run config |
| Sub-project dependencies | JSON | `GameLibrary/<game>/package.json` | Each game ships its own deps and scripts |
| Docs management convention | MD | `CLAUDE.md` | dev-docs/ usage rules (for dev workflow) |
| Ignore rules | gitignore | `.gitignore` | Build artifacts, local config, etc. |

## Taking Effect & Verification

- Sub-project config: run `npm run dev` / `npm run check` inside that sub-project after changes.
- `CLAUDE.md`: pure convention, nothing to verify; later sessions follow it.
- `.gitignore`: run `git status` to confirm target files no longer appear.

## Upgrade

- Upgrade sub-project deps with `npm update` inside the sub-project or by editing its `package.json`.
- No global lockfile or unified version policy in this repo.

## Uninstall

Delete the whole sub-directory to remove a game; delete `game-research/<package>/` for a research package.
