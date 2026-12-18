#!/usr/bin/env node
/**
 * cdp-click-verify.mjs — 4.4-T0 验收：真实输入管线点击验证（P0-1）
 * 通过 Chrome DevTools Protocol 的 Input.dispatchMouseEvent 走浏览器真实命中检测
 * （与 JS element.dispatchEvent 合成事件本质不同：后者绕过 hit-testing，被评审禁止）。
 * 流程：真实点击「开始尝试」→ 断言进入 Stage B → 真实点击果冻中心 → 断言进入 Stage C
 * → 三阶段真实交互截图留档。
 * 零依赖：Node 24 内置 WebSocket。
 * 用法：node cdp-click-verify.mjs
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROTO = path.resolve(HERE, "../../game-design/projects/ui-design-selftest/prototype/index.html");
const SHOT_DIR = path.join(HERE, "shots");
fs.mkdirSync(SHOT_DIR, { recursive: true });

const CHROME_CANDIDATES = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
];
const chrome = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!chrome) { console.error("未找到 Chrome/Edge"); process.exit(2); }

const PORT = 9333;
const chromeProc = spawn(chrome, [
  "--headless=new", "--disable-gpu", "--remote-debugging-port=" + PORT,
  `--user-data-dir=${path.join(HERE, ".chrome-profile")}`,
  "--no-first-run", "--no-default-browser-check", "--window-size=390,844",
  "about:blank",
], { stdio: ["ignore", "ignore", "pipe"] });

const wsUrl = await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("等待 DevTools endpoint 超时")), 15000);
  let buf = "";
  chromeProc.stderr.on("data", (d) => {
    buf += d.toString();
    const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
    if (m) { clearTimeout(timer); resolve(m[1]); }
  });
});

const ws = new WebSocket(wsUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });

let msgId = 0;
const pending = new Map();
const events = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
  } else if (msg.method) {
    events.push(msg.method);
  }
};
const send = (method, params = {}, sessionId) =>
  new Promise((resolve, reject) => {
    const id = ++msgId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });

const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
await send("Page.enable", {}, sessionId);
// P0-2：精确锁定移动端视口（GAME_BRIEF：390×844 DPR2）——headless --window-size 实测不可靠（504×714）
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }, sessionId);
const loaded = new Promise((r) => {
  const h = (ev) => { if (ev.params.frameId && events.includes("Page.loadEventFired")) r(); };
  // 简化：轮询 readyState 代替事件监听（flatten 会话事件同名无法区分）
  void h;
});
await send("Page.navigate", { url: "file:///" + PROTO.split(path.sep).join("/") }, sessionId);
await new Promise((r) => setTimeout(r, 1500)); // 等待 load + 入场动画

const evalJs = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true }, sessionId);
  if (r.exceptionDetails) throw new Error("evaluate 失败: " + JSON.stringify(r.exceptionDetails).slice(0, 300));
  return r.result.value;
};

let failed = 0;
const check = (label, ok, detail = "") => {
  console.log(`${ok ? "[PASS]" : "[FAIL]"} ${label}${ok ? "" : `  ${detail}`}`);
  if (!ok) failed++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function realClick(x, y) {
  // 真实输入管线：mousePressed → mouseReleased（经浏览器 hit-testing，非 JS 合成事件）
  for (const type of ["mousePressed", "mouseReleased"]) {
    await send("Input.dispatchMouseEvent", {
      type, x, y, button: "left", clickCount: 1, pointerType: "mouse",
    }, sessionId);
  }
}

async function shot(name) {
  const { data } = await send("Page.captureScreenshot", { format: "png" }, sessionId);
  fs.writeFileSync(path.join(SHOT_DIR, name), Buffer.from(data, "base64"));
  return path.join(SHOT_DIR, name);
}

// 视口与布局同源记录（P0-2 要求）
const metrics = await evalJs(`JSON.stringify({
  href: location.href, title: document.title, hasJelly: !!document.getElementById("jelly-target"),
  innerWidth: window.innerWidth, innerHeight: window.innerHeight,
  jellyRect: (() => { const el = document.getElementById("jelly-target"); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })(),
  startBtn: (() => { const el = document.getElementById("btn-start"); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()
})`);
console.log("[metrics]", metrics);
fs.writeFileSync(path.join(SHOT_DIR, "metrics.json"), metrics);
const m = JSON.parse(metrics);
if (!m.jellyRect || !m.startBtn) { console.log("[diagnose]", metrics); ws.close(); chromeProc.kill(); process.exit(1); }

// 断言 0：视口尺寸与截图口径
check("T0-2 视口 390×844（headless 实测）", m.innerWidth === 390 && m.innerHeight === 844,
  `innerWidth=${m.innerWidth} innerHeight=${m.innerHeight}`);

// ---- 真实点击 1：开始按钮中心 → Stage B ----
const btnCx = m.startBtn.x + m.startBtn.w / 2;
const btnCy = m.startBtn.y + m.startBtn.h / 2;
await realClick(btnCx, btnCy);
await sleep(400);
const stageB = await evalJs(`JSON.stringify({
  modalGone: !document.getElementById("modal"),
  peNone: getComputedStyle(document.getElementById("teaching")).pointerEvents === "none",
  ringVisible: !document.getElementById("ring").classList.contains("hidden")
})`);
const sb = JSON.parse(stageB);
check("T0-1 真实点击「开始尝试」→ 进入 Stage B（模态移除）", sb.modalGone);
check("T0-1 Stage B 教学容器不再拦截（pointer-events:none）", sb.peNone);
check("T0-1 Stage B 目标环可见", sb.ringVisible);
const shotB = await shot("stage-B-real-click.png");

// ---- 真实点击 2：果冻中心 → Stage C ----
const jellyCx = m.jellyRect.x + m.jellyRect.w / 2;
const jellyCy = m.jellyRect.y + m.jellyRect.h / 2;
await realClick(jellyCx, jellyCy);
await sleep(500); // 1.2s 完成提示窗口内
const mid = JSON.parse(await evalJs(`JSON.stringify({ doneShown: document.getElementById("hint")?.textContent.includes("继续实验") ?? false })`));
check("T0-1 Stage C 完成提示展示", mid.doneShown);
await sleep(1300); // 240ms 淡出后 teaching 移除
const stageC = JSON.parse(await evalJs(`JSON.stringify({ teachingGone: !document.getElementById("teaching") })`));
check("T0-1 真实点击果冻 → 进入 Stage C（teaching 移除，控制权交还）", stageC.teachingGone);
const shotC = await shot("stage-C-real-click.png");

console.log(`\n真实交互截图：${shotB}\n              ${shotC}`);

// ---- P0-2 收尾：以 Emulation 锁定的 390×844@2x 视口重截正式 previews（口径修复） ----
const shootPreview = async (url, out) => {
  await send("Page.navigate", { url }, sessionId);
  await sleep(1500);
  const { data } = await send("Page.captureScreenshot", { format: "png" }, sessionId);
  const outPath = path.resolve(HERE, "../../game-design/projects/ui-design-selftest/previews", out);
  fs.writeFileSync(outPath, Buffer.from(data, "base64"));
  const buf = fs.readFileSync(outPath);
  // PNG IHDR 宽高（同源记录截图实际尺寸）
  return `${out} ← ${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}px`;
};
const base = "file:///" + PROTO.split(path.sep).join("/");
const previewLog = [];
previewLog.push(await shootPreview(base + "?l1", "L1-SCR-001.png"));
previewLog.push(await shootPreview(base, "SCR-001.png"));
previewLog.push(await shootPreview(base + "?stage=b", "SCR-001-stage-B.png"));
previewLog.push(await shootPreview(base + "?stage=c", "SCR-001-stage-C.png"));
console.log("[previews 重截（390×844@2x 同源口径）]");
for (const l of previewLog) console.log("  " + l);
console.log(failed === 0 ? "\n[T0-1] PASS — 真实输入管线点击全通过（无合成事件证据）" : `\n[T0-1] FAIL — ${failed} 项未过`);

ws.close();
chromeProc.kill();
ws.close();
chromeProc.kill();
process.exit(failed === 0 ? 0 : 1);
