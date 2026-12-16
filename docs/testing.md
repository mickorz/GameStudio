# Install & Run Acceptance Checklist

## Overview

Verify the clone is complete, doc structure is in place, and sub-projects run. Check items in order.

## Installation Checks

- [ ] `git clone` finished without errors
- [ ] `GameLibrary/`, `game-research/`, `docs/`, `dev-docs/`, `dev-examples/`, `thirdparties/` all exist
- [ ] `docs/` and `docs/zh-CN/` each contain the 6 same-named docs
- [ ] `dev-docs/` has exactly 10 sub-directories (design, meeting, todos, troubleshooting, research, planning, progress, progress-result, guides, experience)
- [ ] `thirdparties/REFERENCES.md` exists

## Smoke Test

- [ ] `npm install` succeeds inside `GameLibrary/脆皮捏捏`
- [ ] `npm run dev` starts and the game scene is visible in the browser
- [ ] `npm run build` succeeds
- [ ] `npm run check` passes

## Final Checklist

- [ ] `git status` shows no unexpected untracked artifacts (node_modules, dist are ignored)
- [ ] `docs/` bilingual versions are consistent (same names, same structure)
- [ ] New dev-process docs are filed under the matching `dev-docs/` sub-directory
