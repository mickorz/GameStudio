#!/usr/bin/env node
// smoke.mjs — 游戏模板包结构与构建产物自检（Node ≥18）
// 用法：node tests/smoke.mjs [--install]
//   --install  在 template/ 内执行 npm install（无 node_modules 时）
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const PACK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TPL = path.join(PACK, "template");
let failed = 0;
const check = (label, ok, detail = "") => {
  console.log(`${ok ? "[PASS]" : "[FAIL]"} ${label}${ok ? "" : `  ${detail}`}`);
  if (!ok) failed++;
};

// 1. 结构
for (const rel of [
  "manifest.json", "LICENSE.md", "preview/cover.webp",
  "requirements/GAMEPLAY.md", "requirements/CONFIG_SPEC.md", "ai/AGENTS.md",
  "template/package.json", "template/build.mjs",
]) check(`存在 ${rel}`, fs.existsSync(path.join(PACK, rel)));

const manifest = JSON.parse(fs.readFileSync(path.join(PACK, "manifest.json"), "utf8"));
check("manifest.id 与目录名一致", manifest.id === path.basename(PACK));

// 2. 构建（可选）
const nm = path.join(TPL, "node_modules");
let hasNM = fs.existsSync(nm);
if (!hasNM && process.argv.includes("--install")) {
  const r = spawnSync("npm", ["install"], { cwd: TPL, stdio: "inherit", shell: true });
  check("template npm install", r.status === 0);
  hasNM = fs.existsSync(nm);
}
if (hasNM) {
  const r = spawnSync("npm", ["run", "build"], { cwd: TPL, stdio: "pipe", shell: true });
  check("template npm run build", r.status === 0, (r.stderr || "").toString().slice(0, 200));
} else {
  console.log("[SKIP] template/node_modules 不存在（加 --install 自动安装）");
}

// 3. 产物
const dist = path.join(TPL, "dist", "index.html");
if (fs.existsSync(dist)) {
  const html = fs.readFileSync(dist, "utf8");
  const size = fs.statSync(dist).size;
  const minBytes = manifest.build?.verified?.artifactBytes ? Math.floor(manifest.build.verified.artifactBytes * 0.95) : 500_000;
  check("dist/index.html 大小合理", size >= minBytes, `size=${size} min=${minBytes}`);
  check("dist/index.html 含 canvas", /<canvas/i.test(html), "未找到 <canvas>");
  check("dist/index.html 含 three 许可声明", /three\.js|THREE-LICENSE|three\.js authors/i.test(html));
} else {
  console.log("[SKIP] dist/index.html 尚未构建（先 npm install && npm run build）");
}

console.log(failed === 0 ? "\n[smoke] PASS" : `\n[smoke] FAIL — ${failed} 项`);
process.exit(failed === 0 ? 0 : 1);
