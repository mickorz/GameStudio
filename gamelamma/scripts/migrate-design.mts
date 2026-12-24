#!/usr/bin/env node
// P5 旧数据迁移：研究截图 + 旧画布标注 → 游戏级 .op 设计文档
// 每个游戏生成一份 design.op（每个界面截图一个画板，截图作锁定底图图层，标注转描边矩形图层），
// 另写 design.meta.json sidecar 记录 画板 → screenId 业务映射（P8 需求关联的基础）。
// 旧标注文件（screens/annotations/<screenId>.annotations.json）存在则转换，不存在则只迁移截图。
// 幂等：重复执行覆盖生成产物；旧标注原始文件只读不迁移删除。
//
// 用法：node --experimental-strip-types scripts/migrate-design.mts [--game <gameId>] [--dry-run]
//   路径优先级：--root > GAME_RESEARCH_ROOT > 默认 ../game-research（相对本工程）
//   输出根：GAME_DESIGNS_ROOT > 默认 .data/designs（与 design API 一致）

import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const args = process.argv.slice(2);
const argOf = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const dryRun = args.includes("--dry-run");
const onlyGame = argOf("--game");
const researchRoot = path.resolve(argOf("--root") ?? process.env.GAME_RESEARCH_ROOT ?? path.resolve(process.cwd(), "../game-research"));
const designsRoot = path.resolve(process.env.GAME_DESIGNS_ROOT ?? path.resolve(process.cwd(), ".data/designs"));
const dbFile = process.env.GAMELAMMA_DB ?? path.resolve(process.cwd(), "data/gamelamma.db");

// PNG IHDR 尺寸（字节 16-24 大端宽高），避免整图解码依赖
function pngSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24 || buf.toString("ascii", 12, 16) !== "IHDR") return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

// 高分辨率截图按 2x 采样归一化为逻辑尺寸（采集规范：竖屏 390x844 dpr2）
function logicalSize(natural: { width: number; height: number }) {
  return natural.width >= 700
    ? { width: Math.round(natural.width / 2), height: Math.round(natural.height / 2) }
    : natural;
}

function readAnnotations(gameId: string, screenId: string): { id: string; name?: string; note?: string; bounds?: { x: number; y: number; width: number; height: number } | null; color?: string }[] {
  const file = path.resolve(researchRoot, gameId, "screens", "annotations", `${screenId}.annotations.json`);
  try {
    const j = JSON.parse(fs.readFileSync(file, "utf8"));
    return Array.isArray(j.annotations) ? j.annotations : [];
  } catch {
    return [];
  }
}

const db = new Database(dbFile, { readonly: true });
const games = (onlyGame
  ? db.prepare("SELECT game_id, title FROM games WHERE game_id = ?").all(onlyGame)
  : db.prepare("SELECT game_id, title FROM games").all()) as { game_id: string; title: string }[];
if (games.length === 0) {
  console.error(`未找到游戏: ${onlyGame ?? "(全部)"}`);
  process.exit(1);
}

let totalBoards = 0;
let totalAnnotations = 0;

for (const game of games) {
  const screens = db
    .prepare("SELECT screen_id, name, image_path FROM screens WHERE game_id = ? AND image_path != '' ORDER BY screen_id")
    .all(game.game_id) as { screen_id: string; name: string; image_path: string }[];

  const boards: object[] = [];
  const metaBoards: object[] = [];
  let cursorX = 0;
  let annotationCount = 0;

  for (const screen of screens) {
    // /media/<gameId>/screens/img/x.png → 资料包内真实路径
    const rel = screen.image_path.replace(/^\/media\//, "");
    const imgFile = path.resolve(researchRoot, rel);
    if (!fs.existsSync(imgFile)) {
      console.warn(`  跳过 ${screen.screen_id}（图片不存在: ${rel}）`);
      continue;
    }
    const png = fs.readFileSync(imgFile);
    const natural = pngSize(png);
    if (!natural) {
      console.warn(`  跳过 ${screen.screen_id}（非 PNG: ${rel}）`);
      continue;
    }
    const logical = logicalSize(natural);

    // 截图作锁定底图图层（fill image fit，data URI 内嵌，文档自包含）
    const children: object[] = [
      {
        type: "rectangle",
        id: `${screen.screen_id}-shot`,
        name: "截图底图（锁定）",
        x: 0,
        y: 0,
        width: logical.width,
        height: logical.height,
        fill: [{ type: "image", url: `data:image/png;base64,${png.toString("base64")}`, mode: "fit" }],
      },
    ];

    // 旧标注转描边矩形图层（note 进图层名，颜色沿用标注色）
    const annotations = readAnnotations(game.game_id, screen.screen_id);
    for (const a of annotations) {
      if (!a.bounds) continue;
      children.push({
        type: "rectangle",
        id: `anno-${a.id}`,
        name: a.note || a.name || "标注",
        x: a.bounds.x,
        y: a.bounds.y,
        width: a.bounds.width,
        height: a.bounds.height,
        fill: [],
        stroke: { thickness: 2, fill: [{ type: "solid", color: a.color || "#F04438" }], align: "inside" },
      });
      annotationCount += 1;
    }

    const boardId = `board-${screen.screen_id.toLowerCase()}`;
    boards.push({
      type: "frame",
      id: boardId,
      name: screen.name,
      screen: `/${screen.screen_id.toLowerCase()}`,
      x: cursorX,
      y: 0,
      width: logical.width,
      height: logical.height,
      clipContent: true,
      fill: [{ type: "solid", color: "#101828" }],
      children,
    });
    metaBoards.push({
      boardId,
      screenId: screen.screen_id,
      screenName: screen.name,
      imagePath: screen.image_path,
      annotationCount: annotations.length,
    });
    cursorX += logical.width + 60;
    totalBoards += 1;
    totalAnnotations += annotationCount;
  }

  const doc = { version: "1.1", name: `${game.title} 界面设计`, children: boards };
  const meta = {
    gameId: game.game_id,
    gameTitle: game.title,
    generatedAt: new Date().toISOString(),
    source: "migrate-design.mts P5",
    boards: metaBoards,
  };

  const outDir = path.resolve(designsRoot, game.game_id);
  console.log(`${game.title}（${game.game_id}）: ${boards.length} 画板, ${annotationCount} 标注 → ${path.relative(process.cwd(), outDir)}`);
  if (!dryRun) {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.resolve(outDir, "design.op"), JSON.stringify(doc), "utf8");
    fs.writeFileSync(path.resolve(outDir, "design.meta.json"), JSON.stringify(meta, null, 2), "utf8");
  }
}

db.close();
console.log(`完成: ${totalBoards} 画板, ${totalAnnotations} 标注${dryRun ? "（dry-run 未写盘）" : ""}`);
