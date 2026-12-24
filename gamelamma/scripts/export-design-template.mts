#!/usr/bin/env node
// P9 设计稿模板打包：把 .data/designs/<gameId>/ 的设计文档与 sidecar 打包为
// game-design/templates/<gameId>-ui/ 模板包（design.op + design.meta.json + template.json + README.md）。
// 幂等：重复执行覆盖输出。
//
// 用法：node --experimental-strip-types scripts/export-design-template.mts [--game <gameId>] [--all]
//   默认打包全部已迁移游戏。

import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const argOf = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const designsRoot = path.resolve(process.env.GAME_DESIGNS_ROOT ?? path.resolve(process.cwd(), ".data/designs"));
const templatesRoot = path.resolve(process.cwd(), "../game-design/templates");

const targets = argOf("--game")
  ? [argOf("--game")]
  : fs.existsSync(designsRoot)
    ? fs.readdirSync(designsRoot).filter((d) => fs.existsSync(path.resolve(designsRoot, d, "design.op")))
    : [];

if (targets.length === 0) {
  console.error("没有可打包的设计文档（先执行 migrate-design.mts 或在工作台保存）");
  process.exit(1);
}

for (const gameId of targets) {
  const srcDir = path.resolve(designsRoot, gameId);
  const doc = fs.readFileSync(path.resolve(srcDir, "design.op"), "utf8");
  const metaFile = path.resolve(srcDir, "design.meta.json");
  const meta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, "utf8")) : null;

  const parsed = JSON.parse(doc);
  const boardCount = Array.isArray(parsed.children) ? parsed.children.length : 0;
  const templateId = `${gameId}-ui`;
  const outDir = path.resolve(templatesRoot, templateId);
  fs.mkdirSync(outDir, { recursive: true });

  fs.writeFileSync(path.resolve(outDir, "design.op"), doc, "utf8");
  if (meta) fs.writeFileSync(path.resolve(outDir, "design.meta.json"), JSON.stringify(meta, null, 2), "utf8");
  // P10.6 模板等级：迁移产物（截图底图）属 L1 资料模板，含他人游戏截图，授权受限
  const level = "L1";
  const assetLicense = "research-only-internal";
  fs.writeFileSync(
    path.resolve(outDir, "template.json"),
    JSON.stringify(
      {
        id: templateId,
        name: `${meta?.gameTitle ?? gameId} 界面设计模板`,
        version: "1.0.0",
        level,
        assetLicense,
        licenseNote: "含他人游戏截图（研究采集），仅限内部竞品研究，禁止对外发布或商用",
        source: { kind: "gamestudio-design", gameId, docVersion: parsed.version },
        exportedAt: new Date().toISOString(),
        boardCount,
        files: meta ? ["design.op", "design.meta.json", "template.json", "README.md"] : ["design.op", "template.json", "README.md"],
      },
      null,
      2,
    ),
    "utf8",
  );
  fs.writeFileSync(
    path.resolve(outDir, "README.md"),
    `# ${meta?.gameTitle ?? gameId} 界面设计模板\n\n` +
      `- 模板 ID：${templateId}\n- 画板数：${boardCount}\n- 来源：GameStudio 统一设计工作台（OP Studio .op 格式）\n` +
      `- 画板与游戏研究界面的映射见 design.meta.json（boardId ↔ screenId）\n` +
      `- 使用：用 OP Studio 打开 design.op，或经 GameStudio 设计工作台 API 导入\n`,
    "utf8",
  );
  console.log(`${templateId}: ${boardCount} 画板 → ${path.relative(process.cwd(), outDir)}`);
}
console.log(`模板打包完成（${targets.length} 个）`);
