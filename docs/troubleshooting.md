# Troubleshooting

## Installation

**`npm install` fails or is slow**

Most likely a network issue: confirm the npm registry is reachable (use a proxy or a regional mirror). If it still fails, delete `node_modules/` and `package-lock.json` inside the sub-project and retry.

**Node version errors**

Web projects here require Node.js 18+. Check with `node -v` and switch via nvm if needed.

## Runtime

**`npm run dev` port already in use**

When Vite's default port 5173 is taken it auto-picks another one — check the actual address in the terminal output. To pin a port, edit the sub-project's `vite.config.ts`.

**Cannot enter Chinese-named directories**

`GameLibrary/` contains Chinese directory names (e.g. `脆皮捏捏`, `蚂蚁搬家`). If your terminal fails to cd into them on Windows, ensure the terminal encoding is UTF-8, or use Tab completion.

**Type check failures (`npm run build`)**

`build` runs `tsc` first. Fix the type errors at the reported file and line — do not bypass the check.

## Still Stuck

Record the symptom, investigation and root cause in `dev-docs/experience/` (one issue per file), and open a GitHub issue.
