#!/usr/bin/env node
/**
 * shoot-all.mjs — 4.4-T4：三组 15 张界面统一口径截图 + console 错误检查
 * 口径：CDP Emulation 390×844 @ DPR2（与 T0 验证过的模式同源）
 * 输出：game-design/projects/coral-restoration/validation/screenshots/<group>/<NN>-<screen>.png
 * 附：每组 console 错误/警告计数（加载期），写入 validation/console-report.json
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "../..");
const EXPORTS = path.join(REPO, "game-design/projects/coral-restoration/exports");
const OUT = path.join(REPO, "game-design/projects/coral-restoration/validation/screenshots");

const SCREENS = [
  ["01", "01-home.html"],
  ["02", "02-level-select.html"],
  ["03", "03-gameplay.html"],
  ["04", "04-tutorial.html"],
  ["05", "05-result.html"],
];
const GROUPS = ["group-a", "group-b", "group-c"];

const chrome = ["C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((p) => fs.existsSync(p));
if (!chrome) { console.error("未找到 Chrome/Edge"); process.exit(2); }

const PORT = 9444;
const proc = spawn(chrome, [
  "--headless=new", "--disable-gpu", `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${path.join(HERE, ".chrome-t4-profile")}`,
  "--no-first-run", "--no-default-browser-check", "--window-size=390,844", "about:blank",
], { stdio: ["ignore", "ignore", "pipe"] });

const wsUrl = await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("DevTools 超时")), 15000);
  let buf = "";
  proc.stderr.on("data", (d) => {
    buf += d.toString();
    const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
    if (m) { clearTimeout(timer); resolve(m[1]); }
  });
});
const ws = new WebSocket(wsUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { const p = pending.get(msg.id); pending.delete(msg.id); msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result); }
};
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const mid = ++id; pending.set(mid, { resolve, reject });
  ws.send(JSON.stringify({ id: mid, method, params, ...(sessionId ? { sessionId } : {}) }));
});

const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
await send("Page.enable", {}, sessionId);
await send("Runtime.enable", {}, sessionId);
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }, sessionId);

const consoleReport = {};
const consoleErrors = {}; // sessionId → 计数（在 navigate 前重置由 Log 清空代替：记录 navigate 后收到的 entryAdded）

let currentSessionErrors = 0;
const onEntry = (ev) => {
  if (ev.params.entry.level === "error") currentSessionErrors++;
};
ws.addEventListener("message", (raw) => {
  const msg = JSON.parse(raw.data);
  if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") currentSessionErrors++;
});
await send("Log.enable", {}, sessionId);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (const group of GROUPS) {
  const groupDir = path.join(EXPORTS, group, "screens");
  const outDir = path.join(OUT, group);
  fs.mkdirSync(outDir, { recursive: true });
  consoleReport[group] = {};
  for (const [nn, file] of SCREENS) {
    const url = "file:///" + path.join(groupDir, file).split(path.sep).join("/");
    currentSessionErrors = 0;
    await send("Page.navigate", { url }, sessionId);
    await sleep(1200);
    const { data } = await send("Page.captureScreenshot", { format: "png" }, sessionId);
    const outFile = path.join(outDir, `${nn}-${file.replace(".html", "")}.png`);
    fs.writeFileSync(outFile, Buffer.from(data, "base64"));
    const buf = fs.readFileSync(outFile);
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    consoleReport[group][file] = { consoleErrors: currentSessionErrors, png: `${w}x${h}` };
    console.log(`[${group}] ${file} → ${w}x${h}, console errors: ${currentSessionErrors}`);
  }
  // 原型串流程首页也截一张（交互验收留档）
  const protoUrl = "file:///" + path.join(EXPORTS, group, "prototype", "index.html").split(path.sep).join("/");
  currentSessionErrors = 0;
  await send("Page.navigate", { url: protoUrl }, sessionId);
  await sleep(1200);
  const { data } = await send("Page.captureScreenshot", { format: "png" }, sessionId);
  fs.writeFileSync(path.join(outDir, "00-prototype-index.png"), Buffer.from(data, "base64"));
  consoleReport[group]["prototype/index.html"] = { consoleErrors: currentSessionErrors };
  console.log(`[${group}] prototype/index.html → 截图留档, console errors: ${currentSessionErrors}`);
}

fs.writeFileSync(path.join(OUT, "..", "console-report.json"), JSON.stringify(consoleReport, null, 2));
console.log("\n[T4] 截图完成：" + GROUPS.length * SCREENS.length + " 张界面 + 3 张原型留档");

ws.close();
proc.kill();
process.exit(0);
