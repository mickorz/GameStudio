#!/usr/bin/env node
// audit-capture-dimensions.mts — 采集数据尺寸完整性审计（Batch A.2 P1）
// 扫描全部资料包 PNG 实际尺寸（IHDR 解析），对比 manifest viewport 与 screens.json 记录。
// 只读审计：不修改任何原始采集证据。输出不一致清单到 stdout。

import fs from "node:fs";
import path from "node:path";

const RESEARCH_ROOT = process.env.GAME_RESEARCH_ROOT ?? path.resolve(process.cwd(), "../game-research");

// PNG IHDR：宽度在字节 16-20（大端），高度 20-24
function pngSize(file: string): { w: number; h: number } | null {
  try {
    const buf = Buffer.alloc(24);
    const fd = fs.openSync(file, "r");
    fs.readSync(fd, buf, 0, 24, 0);
    fs.closeSync(fd);
    // PNG 签名校验
    if (buf.readUInt32BE(0) !== 0x89504e47) return null;
    return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  } catch {
    return null;
  }
}

function ratio(w: number, h: number): number {
  return +(w / h).toFixed(4);
}

interface Row {
  game: string;
  file: string;
  pngW: number;
  pngH: number;
  pngRatio: number;
  viewport: string;
  vpW: number | null;
  vpH: number | null;
  vpRatio: number | null;
  ratioDelta: number | null;
  verdict: string;
}

const rows: Row[] = [];
const packages = fs
  .readdirSync(RESEARCH_ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(path.join(RESEARCH_ROOT, d.name, "manifest.json")))
  .map((d) => d.name);

for (const game of packages) {
  const dir = path.join(RESEARCH_ROOT, game);
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  const vp = manifest.environment?.viewport;
  const vpW: number | null = vp?.width ?? null;
  const vpH: number | null = vp?.height ?? null;
  const vpRatio = vpW && vpH ? ratio(vpW, vpH) : null;

  const screensDir = path.join(dir, "screens", "img");
  if (!fs.existsSync(screensDir)) continue;
  for (const f of fs.readdirSync(screensDir).filter((f) => f.endsWith(".png")).sort()) {
    const file = path.join(screensDir, f);
    const size = pngSize(file);
    if (!size) {
      rows.push({ game, file: f, pngW: 0, pngH: 0, pngRatio: 0, viewport: `${vpW}x${vpH}`, vpW, vpH, vpRatio, ratioDelta: null, verdict: "PNG 解析失败" });
      continue;
    }
    const pr = ratio(size.w, size.h);
    const delta = vpRatio ? Math.abs(pr - vpRatio) : null;
    const verdict =
      vpW && vpH && size.w === vpW && size.h === vpH
        ? "与 viewport 完全一致"
        : delta != null && delta <= 0.02
          ? "宽高比一致（DPR 缩放）"
          : "宽高比不一致";
    rows.push({ game, file: f, pngW: size.w, pngH: size.h, pngRatio: pr, viewport: `${vpW}x${vpH}`, vpW, vpH, vpRatio, ratioDelta: delta, verdict });
  }
}

// 输出
console.log(`审计范围：${packages.length} 个资料包，${rows.length} 张 PNG\n`);
const inconsistent = rows.filter((r) => r.verdict === "宽高比不一致");
const ok = rows.filter((r) => r.verdict !== "宽高比不一致" && r.verdict !== "PNG 解析失败");

console.log("=== 全部记录 ===");
for (const r of rows) {
  const flag = r.verdict === "宽高比不一致" ? "✗" : "✓";
  console.log(`${flag} [${r.game}] ${r.file}  PNG ${r.pngW}×${r.pngH} (${r.pngRatio})  viewport ${r.viewport} (${r.vpRatio})  ${r.verdict}`);
}

console.log(`\n=== 汇总 ===`);
console.log(`总计 ${rows.length} 张：一致 ${ok.length + (rows.length - inconsistent.length - ok.length) >= 0 ? rows.length - inconsistent.length : 0}，宽高比不一致 ${inconsistent.length}，解析失败 ${rows.filter((r) => r.verdict === "PNG 解析失败").length}`);
if (inconsistent.length) {
  console.log(`\n=== 不一致清单（需人工确认：历史采集错误 / DPR / 裁切）===`);
  for (const r of inconsistent) {
    console.log(`  [${r.game}] ${r.file}  PNG ${r.pngW}×${r.pngH} 比例 ${r.pngRatio}  vs viewport ${r.vpW}×${r.vpH} 比例 ${r.vpRatio}`);
  }
}
