# How-To Guides

Task-oriented: one section per common task, step-by-step.

## Add a new game project

Scenario: you want to start a new game.

Steps:

1. Create a new directory under `GameLibrary/` (naming consistent with existing directories).
2. Write the requirement doc first (e.g. `<game>初步需求.md`) plus `技术选型.md`, using `GameLibrary/脆皮捏捏` as a reference.
3. Only after requirements are settled, scaffold the source project (Vite + TypeScript is a good start for web games).
4. Record designs and progress in `dev-docs/design/` and `dev-docs/progress/`.

Expected result: a new game directory with requirement docs under `GameLibrary/`, plus matching dev-process docs in `dev-docs/`.

## Capture a game-design research package

Scenario: you want to study the design of a competitor/reference game.

Steps:

1. Use the `game-design-capture` skill to capture the target game (live browser operation producing screenshots, flows and evidence).
2. Write output to `game-research/<game>/`: `game.md`, `manifest.json`, `exploration.json`, `flows/`, `screens/`, `design/`, `evidence/`.
3. Commit the package following the existing commit style (e.g. "xxx Golden Sample: ... research package").

Expected result: a complete package under `game-research/`; reading `game.md` gives the design overview.

## Run a game project

Scenario: you want to run a web game from GameLibrary locally.

Steps:

1. Enter the sub-directory (e.g. `GameLibrary/脆皮捏捏`).
2. `npm install` (first time) then `npm run dev`.
3. Open the local address printed in the terminal.

Expected result: playable in the browser; verify builds with `npm run build` and `npm run check`.

## Bring in a third-party reference project

Scenario: you want to reference an external repo's methodology or code.

Steps:

1. Add it under `thirdparties/` (local read-only directory or Git submodule).
2. Register a row in `thirdparties/REFERENCES.md` (ID, repo URL, pinned commit, License, purpose); full process is in that file.
3. Read-only by default; repos owned by mickorz are exempt.

Expected result: the reference is browsable and fully registered; `.gitmodules` (if submodule) and the registry are committed together.
