import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

// P9 设计稿导出：把游戏设计文档与 sidecar 打包为可交付的模板清单（JSON）。
// 模板落盘交付用 scripts/export-design-template.mts；本接口供程序化消费。

const DESIGNS_ROOT = process.env.GAME_DESIGNS_ROOT ?? path.resolve(process.cwd(), ".data/designs");

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ gameId: string }> },
) {
  const { gameId } = await params;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(gameId)) {
    return NextResponse.json({ error: "非法游戏ID" }, { status: 400 });
  }
  const dir = path.resolve(DESIGNS_ROOT, gameId);
  const docFile = path.resolve(dir, "design.op");
  const metaFile = path.resolve(dir, "design.meta.json");
  if (!fs.existsSync(docFile)) {
    return NextResponse.json({ error: "设计文档不存在（先在工作台保存或执行迁移）" }, { status: 404 });
  }
  let doc: string;
  try {
    doc = fs.readFileSync(docFile, "utf8");
  } catch {
    return NextResponse.json({ error: "读取失败" }, { status: 500 });
  }
  const meta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, "utf8")) : null;
  const boards = meta?.boards?.length ?? JSON.parse(doc).children?.length ?? 0;
  return NextResponse.json({
    templateId: `${gameId}-ui`,
    name: `${meta?.gameTitle ?? gameId} 界面设计模板`,
    exportedAt: new Date().toISOString(),
    boardCount: boards,
    doc,
    meta,
  });
}
