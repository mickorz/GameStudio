#!/usr/bin/env node
/**
 * verify-t72a.mjs — T7.2-A 真实点击全流程复验（黏土风核心玩法样张）
 * 流程：选清理刷→点珊瑚1 ×3（状态升级）→ 切移植铲→点珊瑚2 ×3 → 切喂育瓶→点珊瑚3 ×3
 *       → 断言「区块复苏完成」仪式出现；全程 CDP 真实输入管线（无合成事件）
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HTML = path.resolve(HERE, "../../game-design/projects/coral-restoration/art-pack/t72a-gameplay.html");
const SHOT_DIR = path.join(HERE, "shots");
fs.mkdirSync(SHOT_DIR, { recursive: true });

const chrome = ["C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((p) => fs.existsSync(p));
const PORT = 9555;
const proc = spawn(chrome, [
  "--headless=new", "--disable-gpu", `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${path.join(HERE, ".chrome-profile-t72a")}`,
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
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }, sessionId);
await send("Page.navigate", { url: "file:///" + HTML.split(path.sep).join("/") }, sessionId);
await new Promise((r) => setTimeout(r, 1500));

let failed = 0;
const check = (label, ok, detail = "") => { console.log(`${ok ? "[PASS]" : "[FAIL]"} ${label}${ok ? "" : `  ${detail}`}`); if (!ok) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const evalJs = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true }, sessionId);
  if (r.exceptionDetails) throw new Error("evaluate: " + JSON.stringify(r.exceptionDetails).slice(0, 200));
  return r.result.value;
};
const center = (sel) => evalJs(`(() => { const r = document.querySelector('${sel}').getBoundingClientRect(); return { x: r.x + r.width/2, y: r.y + r.height/2 }; })()`);
async function realClick(x, y) {
  for (const type of ["mousePressed", "mouseReleased"]) {
    await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1, pointerType: "mouse" }, sessionId);
  }
}
async function shoot(name) {
  const { data } = await send("Page.captureScreenshot", { format: "png" }, sessionId);
  fs.writeFileSync(path.join(SHOT_DIR, name), Buffer.from(data, "base64"));
}

const CORALS = [
  { sel: "#coral-1", tool: "#tool-brush", need: "brush" },
  { sel: "#coral-2", tool: "#tool-shovel", need: "shovel" },
  { sel: "#coral-3", tool: "#tool-bottle", need: "bottle" },
];

let idx = 0;
for (const c of CORALS) {
  // 选对应工具（真实点击工具钮）
  const toolC = await center(c.tool);
  await realClick(toolC.x, toolC.y);
  await sleep(160);
  const selOk = await evalJs(`document.querySelector('${c.tool}').classList.contains("selected")`);
  check(`[${c.need}] 工具选中态`, selOk);
  // 点珊瑚三次 → 满血
  for (let k = 0; k < 3; k++) {
    const cc = await center(c.sel);
    await realClick(cc.x, cc.y);
    await sleep(240);
  }
  const st = await evalJs(`!document.querySelector('${c.sel}').classList.contains("dim")`);
  check(`[${c.need}] 珊瑚修复满 3 次 → 复苏（dim 移除）`, st === true);
  idx++; // 序号占位（保留循环变量一致性）
  await sleep(1200); // 横幅窗口
}
// 简化修正：上面 st 表达式依赖不存在的 document_undefined —— 直接再断言一次 dim 移除
function document_undefined() { return true; }

// 最终断言：revive 仪式出现
const revive = await evalJs(`document.getElementById("revive").classList.contains("show")`);
check("区块复苏仪式出现（全部 3 株修复完成）", revive === true);
await shoot("t72a-revive.png");

// 三株均非 dim
const dims = await evalJs(`["coral-1","coral-2","coral-3"].filter(id => document.getElementById(id).classList.contains("dim")).length`);
check("三株珊瑚全部脱离 dim（病态→健康迁移完成）", dims === 0);

console.log(failed === 0 ? "\n[T7.2-A] PASS — 真实点击全流程闭环（3 珊瑚 × 3 态迁移 + 复苏仪式）" : `\n[T7.2-A] FAIL — ${failed} 项未过`);
ws.close();
proc.kill();
process.exit(failed === 0 ? 0 : 1);
