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
  const boardCount = meta?.boards?.length ?? JSON.parse(doc).children?.length ?? 0;
  // P10.6 导出一致性：sidecar.boardId 必须存在于文档节点，脱节时写入警告
  const warnings: string[] = [];
  try {
    const ids = new Set<string>();
    const walk = (n: { id?: unknown; children?: unknown }) => {
      if (typeof n.id === "string") ids.add(n.id);
      if (Array.isArray(n.children)) for (const c of n.children) walk(c as typeof n);
    };
    for (const c of JSON.parse(doc).children ?? []) walk(c);
    for (const b of meta?.boards ?? []) {
      if (!ids.has(b.boardId)) warnings.push(`sidecar.boardId 不存在于文档节点: ${b.boardId}`);
    }
  } catch (e) {
    warnings.push(`一致性核对失败: ${String(e).slice(0, 80)}`);
  }
  return NextResponse.json({
    templateId: `${gameId}-ui`,
    name: `${meta?.gameTitle ?? gameId} 界面设计模板`,
    exportedAt: new Date().toISOString(),
    boardCount,
    consistencyWarning: warnings,
    doc,
    meta,
  });
}
