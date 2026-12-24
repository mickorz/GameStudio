import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

// P8 需求关联 sidecar：design.meta.json 与 .op 文档分离存储。
// sidecar 承载画板与游戏研究/需求文档的业务映射（boardId ↔ screenId、需求引用、备注），
// 不污染 .op 规范文档；结构见 packages/game-design-canvas/README.md。
// 存储位置：GAME_DESIGNS_ROOT/<gameId>/design.meta.json

const DESIGNS_ROOT = process.env.GAME_DESIGNS_ROOT ?? path.resolve(process.cwd(), ".data/designs");

function resolveSafe(gameId: string): { err: string } | { dir: string; file: string } {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(gameId)) return { err: "非法游戏ID" };
  const dir = path.resolve(DESIGNS_ROOT, gameId);
  const file = path.resolve(dir, "design.meta.json");
  if (!file.startsWith(path.resolve(DESIGNS_ROOT) + path.sep)) return { err: "非法路径" };
  return { dir, file };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ gameId: string }> },
) {
  const { gameId } = await params;
  const r = resolveSafe(gameId);
  if ("err" in r) return NextResponse.json({ error: r.err }, { status: 400 });
  const { file } = r;
  if (!fs.existsSync(file)) return NextResponse.json({ error: "sidecar 不存在" }, { status: 404 });
  try {
    const meta = JSON.parse(fs.readFileSync(file, "utf8"));
    return NextResponse.json(meta);
  } catch {
    return NextResponse.json({ error: "解析失败" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ gameId: string }> },
) {
  const { gameId } = await params;
  const r = resolveSafe(gameId);
  if ("err" in r) return NextResponse.json({ error: r.err }, { status: 400 });
  const { dir, file } = r;
  let meta: unknown;
  try {
    meta = JSON.parse(await req.text());
  } catch {
    return NextResponse.json({ error: "sidecar 不是合法 JSON" }, { status: 400 });
  }
  const m = meta as { boards?: unknown };
  if (!m || typeof m !== "object" || !Array.isArray(m.boards)) {
    return NextResponse.json({ error: "sidecar 缺少 boards 数组" }, { status: 400 });
  }
  for (const b of m.boards as { boardId?: unknown }[]) {
    if (typeof b?.boardId !== "string" || !b.boardId) {
      return NextResponse.json({ error: "boards[].boardId 必须为非空字符串" }, { status: 400 });
    }
  }
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(m, null, 2), "utf8");
  return NextResponse.json({ ok: true });
}
