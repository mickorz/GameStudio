#!/usr/bin/env node
/**
 * psd-run.mjs — PSD 编辑任务统一执行器（psd-ui-edit Skill）
 *
 * 职责：跨平台（Windows exe / Linux AppImage AppRun）调用 Patchy headless 脚本，
 *       并把「字体注入 → 执行 → 产物检查 → 字体回退校验」串成一次可验证任务。
 *
 * 用法：
 *   node scripts/psd-run.mjs <task> [options]
 *
 * task:
 *   list-layers | edit-text | probe-fonts | check-resolved | button-adapt | button-adapt-bitmap
 *
 * options:
 *   --patchy <path>         Patchy 可执行文件（或 PATCHY_BIN 环境变量）
 *   --psd <path>            输入 PSD/PNG（probe-fonts 可省略）
 *   --out <dir>             输出目录（默认 ./out-psd-edit）；patchy 以该目录为 cwd
 *   --fonts <dir>           字体目录 → 设置 PATCHY_USER_FONTS_DIR
 *   --expect-font <family>  期望字体家族名（默认取 --arg font= 的值）；用于 resolved 校验
 *   --arg key=value         透传给 Patchy 脚本的 --script-arg（可重复）
 *   --allow-warn            允许 [warn] 输出（默认任何 [warn] 视为失败）
 *
 * 输出：stdout 打印一次 JSON 结果摘要；退出码 0 = 成功且通过校验，1 = 失败。
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TASKS = {
  "list-layers": "list-layers.js",
  "edit-text": "edit-text.js",
  "probe-fonts": "probe-fonts.js",
  "check-resolved": "check-resolved.js",
  "button-adapt": "button-adapt.js",
  "button-adapt-bitmap": "button-adapt-bitmap.js",
};
const NEED_PSD = new Set(["list-layers", "edit-text", "check-resolved", "button-adapt", "button-adapt-bitmap"]);

function fail(message, extra = {}) {
  console.log(JSON.stringify({ ok: false, error: message, ...extra }, null, 2));
  process.exit(1);
}

// ---------- 参数解析 ----------
const argv = process.argv.slice(2);
const task = argv.shift();
if (!task || !TASKS[task]) {
  fail(`未知 task: ${task ?? "(缺失)"}。可用: ${Object.keys(TASKS).join(", ")}`);
}
const opts = { args: {}, patchy: process.env.PATCHY_BIN || "", psd: "", out: "out-psd-edit", fonts: "", expectFont: "", allowWarn: false };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const next = () => { i++; if (i >= argv.length) fail(`选项 ${a} 缺少值`); return argv[i]; };
  if (a === "--patchy") opts.patchy = next();
  else if (a === "--psd") opts.psd = next();
  else if (a === "--out") opts.out = next();
  else if (a === "--fonts") opts.fonts = next();
  else if (a === "--expect-font") opts.expectFont = next();
  else if (a === "--allow-warn") opts.allowWarn = true;
  else if (a === "--arg") {
    const kv = next();
    const idx = kv.indexOf("=");
    if (idx <= 0) fail(`--arg 需为 key=value: ${kv}`);
    opts.args[kv.slice(0, idx)] = kv.slice(idx + 1);
  } else fail(`未知选项: ${a}`);
}

if (!opts.patchy || !fs.existsSync(opts.patchy)) fail(`Patchy 不存在: ${opts.patchy || "(未指定 --patchy 或 PATCHY_BIN)"}`);
opts.patchy = path.resolve(opts.patchy);
if (NEED_PSD.has(task) && (!opts.psd || !fs.existsSync(opts.psd))) fail(`输入 PSD/PNG 不存在: ${opts.psd || "(未指定 --psd)"}`);
const outDir = path.resolve(opts.out);
fs.mkdirSync(outDir, { recursive: true });
const fontsDir = opts.fonts ? path.resolve(opts.fonts) : "";
if (fontsDir && !fs.existsSync(fontsDir)) fail(`字体目录不存在: ${fontsDir}`);

const env = { ...process.env };
if (fontsDir) env.PATCHY_USER_FONTS_DIR = fontsDir;

// ---------- 执行 Patchy ----------
function runPatchy(scriptName, outputTxt, psdPath, args) {
  const cliArgs = ["--headless", "--run-script", path.join(HERE, scriptName), "--script-output", outputTxt];
  for (const [k, v] of Object.entries(args)) cliArgs.push("--script-arg", `${k}=${v}`);
  if (psdPath) cliArgs.push(psdPath);
  const res = spawnSync(opts.patchy, cliArgs, { cwd: outDir, env, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  if (res.error) fail(`启动 Patchy 失败: ${res.error.message}`, { command: opts.patchy });
  fs.writeFileSync(path.join(outDir, `${task}.stdout.log`), res.stdout ?? "");
  fs.writeFileSync(path.join(outDir, `${task}.stderr.log`), (res.stderr ?? "") + `\nexit=${res.status}\n`);
  const resultText = fs.existsSync(outputTxt) ? fs.readFileSync(outputTxt, "utf8") : "";
  return { status: res.status, resultText, stderr: res.stderr ?? "" };
}

const resultTxt = path.join(outDir, `${task}-result.txt`);
if (fs.existsSync(resultTxt)) fs.rmSync(resultTxt);
const r = runPatchy(TASKS[task], resultTxt, opts.psd ? path.resolve(opts.psd) : "", opts.args);

const warnings = r.resultText.split(/\r?\n/).filter((l) => /^\[warn\]/.test(l));
const errors = r.resultText.split(/\r?\n/).filter((l) => /^\[error\]|^\[failed\]/.test(l));
const done = r.resultText.includes("[done]");

let ok = r.status === 0 && done && errors.length === 0;
if (!opts.allowWarn && warnings.length > 0) ok = false;

// ---------- 提取 JSON 结果 ----------
function parsePayload(text) {
  // 去掉 [warn]/[error]/[done]/[failed] 行后解析首个 JSON 值
  const cleaned = text.split(/\r?\n/).filter((l) => !/^\[(warn|error|done|failed)\]/.test(l)).join("\n").trim();
  if (!cleaned) return null;
  try { return JSON.parse(cleaned); } catch { return null; }
}
const payload = parsePayload(r.resultText);

// ---------- 产物检查 ----------
const outputs = {};
for (const key of ["output", "preview"]) {
  if (opts.args[key]) {
    const p = path.resolve(outDir, opts.args[key]);
    outputs[key] = { path: p, exists: fs.existsSync(p) };
    if (!fs.existsSync(p)) ok = false;
  }
}

// ---------- 字体回退校验（resolvedTextFonts） ----------
let resolved = null;
let expectFont = opts.expectFont || opts.args.font || "";
const psdToCheck = opts.args.output ? path.resolve(outDir, opts.args.output)
  : (task === "check-resolved" ? path.resolve(opts.psd) : "");
const norm = (s) => String(s ?? "").replace(/\s+/g, "").toLowerCase();

if (task === "check-resolved" && payload) {
  resolved = payload.resolved ?? null;
} else if (psdToCheck && /\.psd$/i.test(psdToCheck) && fs.existsSync(psdToCheck) && task !== "probe-fonts") {
  const checkTxt = path.join(outDir, "check-resolved-result.txt");
  if (fs.existsSync(checkTxt)) fs.rmSync(checkTxt);
  const cr = runPatchy("check-resolved.js", checkTxt, psdToCheck, {});
  const crPayload = parsePayload(cr.resultText);
  resolved = crPayload?.resolved ?? null;
  if (cr.status !== 0 || !cr.resultText.includes("[done]")) ok = false;
  if (resolved) {
    const families = resolved.map((x) => x.family);
    if (expectFont) {
      if (!families.some((f) => norm(f) === norm(expectFont))) ok = false;
    } else if (crPayload?.storedFont && families.length > 0) {
      // 未指定期望字体时，至少检查解析 family 与存储字体是否同族（忽略空格大小写；
      // 跨平台差异：Linux storedFont 可能为 "FZLTH Pro Global"）
      const stored = crPayload.storedFont;
      if (!families.some((f) => norm(f) === norm(stored))) ok = false;
    }
  }
}

console.log(JSON.stringify({
  ok,
  task,
  exitCode: r.status,
  done,
  warnings,
  errors,
  outputs,
  expectFont: expectFont || null,
  resolved,
  resultFile: resultTxt,
  payload: payload && typeof payload === "object" ? payload : undefined,
}, null, 2));
process.exit(ok ? 0 : 1);
