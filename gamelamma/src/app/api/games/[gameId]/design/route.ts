import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

// 设计工作台 .op 文档持久化（一个游戏一份设计文档，业务关联数据走 sidecar，不污染 .op 规范文档）
// 存储位置：GAME_DESIGNS_ROOT/<gameId>/design.op（可写卷，与只读采集数据分离）

const DESIGNS_ROOT = process.env.GAME_DESIGNS_ROOT ?? path.resolve(process.cwd(), ".data/designs");

function resolveSafe(gameId: string): { err: string } | { dir: string; file: string } {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(gameId)) return { err: "非法游戏ID" };
  const dir = path.resolve(DESIGNS_ROOT, gameId);
  const file = path.resolve(dir, "design.op");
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
  if (!fs.existsSync(file)) return NextResponse.json({ error: "设计文档不存在" }, { status: 404 });
  try {
    const doc = fs.readFileSync(file, "utf8");
    return NextResponse.json({ doc });
  } catch {
    return NextResponse.json({ error: "读取失败" }, { status: 500 });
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
  const body = await req.text();
  try {
    const parsed = JSON.parse(body);
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.children)) {
      return NextResponse.json({ error: "非 .op 文档结构" }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ error: "文档不是合法 JSON" }, { status: 400 });
  }
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, body, "utf8");
  return NextResponse.json({ ok: true, bytes: Buffer.byteLength(body, "utf8") });
}
