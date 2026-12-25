#!/usr/bin/env node
// P10-Final 后 L2 反推流水线：本地镜像 DOM 采集 → design-reverse 转换 → 持久化落盘。
// 前置：1) GameLibrary 根目录静态服务（python -m http.server 8300）
//       2) 设计工作台实例（dev/prod 均可，BASE 指向）
//       3) 经 ego-browser nodejs 执行（采集依赖浏览器）
// 用法：BASE=http://127.0.0.1:3200 ego-browser nodejs < scripts/reverse-dom-design.mjs
// 说明：写入隔离/正式命名空间由 GAME 决定；每个游戏一个画板（入口态 DOM 快照）。

const BASE = process.env.BASE || "http://127.0.0.1:3200";
const OUT_ROOT = "E:/WorkProjects/GameStudio/gamelamma/.data/designs";
const VP = { width: 390, height: 844 };

const GAMES = [
  { gameId: "antpixelpuzzle", title: "蚂蚁搬画", dir: encodeURIComponent("蚂蚁搬家"), file: "index.html" },
  { gameId: "plop-toys", title: "Plop", dir: "plop-toys", file: "index.html" },
  { gameId: "crispy-squishy-3d", title: "脆皮捏捏 3D（B 站完整版）", dir: "crispy-squishy-3d", file: "index.html" },
];

const { DOM_CAPTURE_SCRIPT, convertCapturedDom } = await import(
  "file:///E:/WorkProjects/GameStudio/packages/design-reverse/index.ts"
);
import fs from "node:fs";
import path from "node:path";

let task;
try {
  task = await useTaskSpace("DOM 反推重生成");
} catch {
  task = await createTaskSpace("DOM 反推重生成");
}
const page = task.page("p1");

for (const g of GAMES) {
  const url = `http://127.0.0.1:8300/${g.dir}/${g.file}`;
  try {
    await page.cdp("Emulation.setDeviceMetricsOverride", { width: VP.width, height: VP.height, deviceScaleFactor: 1, mobile: true });
  } catch {}
  await page.goto(url, { timeout: 30000 });
  await new Promise((r) => setTimeout(r, 4000));
  const captured = await page.evaluate("(" + DOM_CAPTURE_SCRIPT + ")()");
  const doc = convertCapturedDom(captured, {
    boardName: `${g.title} 界面（DOM 反推）`,
    screen: "/",
    viewport: VP,
    minArea: 25,
  });
  const board = doc.children[0];
  const layerCount = (function count(n) {
    return 1 + (n.children || []).reduce((a, c) => a + count(c), 0);
  })(board);
  const outDir = path.join(OUT_ROOT, g.gameId);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "design.op"), JSON.stringify(doc), "utf8");
  const meta = {
    gameId: g.gameId,
    gameTitle: g.title,
    generatedAt: new Date().toISOString(),
    source: "design-reverse dom（L2 反推）",
    converterId: "dom",
    viewport: VP,
    level: "L2-partial",
    assetLicense: "research-only-internal",
    licenseNote:
      "DOM 结构与样式反推自研究游戏本地镜像，仅限内部研究，禁止对外发布或商用；canvas 区为运行时截图锁定层",
    boards: [{ boardId: board.id, boardName: board.name, screen: board.screen, layerCount }],
  };
  fs.writeFileSync(path.join(outDir, "design.meta.json"), JSON.stringify(meta, null, 2), "utf8");
  console.log(`${g.gameId}: 画板 ${board.width}x${board.height}, 图层 ${layerCount}, 文档 ${JSON.stringify(doc).length} bytes`);
}
console.log("ALL_DONE");
await task.finish({ keep: [] });
