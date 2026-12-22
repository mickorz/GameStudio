import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

// 画布标注读写（人工标注单独保存，不污染采集证据）
// 存储位置：GAME_ANNOTATIONS_ROOT/<gameId>/<screenId>.annotations.json（可写卷，与只读采集数据分离）

const ANNOTATIONS_ROOT =
  process.env.GAME_ANNOTATIONS_ROOT ?? path.resolve(process.cwd(), ".data/annotations");

function resolveSafe(gameId: string, screenId: string): { err: string } | { dir: string; file: string } {
  const dir = path.resolve(ANNOTATIONS_ROOT, gameId);
  const file = path.resolve(dir, `${screenId}.annotations.json`);
  if (!file.startsWith(path.resolve(ANNOTATIONS_ROOT) + path.sep)) {
    return { err: "非法路径" };
  }
  return { dir, file };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ gameId: string; screenId: string }> },
) {
  const { gameId, screenId } = await params;
  const r = resolveSafe(gameId, screenId);
  if ("err" in r) return NextResponse.json({ error: r.err }, { status: 400 });
  const { file } = r;
  if (!fs.existsSync(file)) return NextResponse.json({ annotations: [] });
  try {
    const j = JSON.parse(fs.readFileSync(file, "utf8"));
    return NextResponse.json({ annotations: j.annotations ?? [] });
  } catch {
    return NextResponse.json({ error: "解析失败" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ gameId: string; screenId: string }> },
) {
  const { gameId, screenId } = await params;
  const r = resolveSafe(gameId, screenId);
  if ("err" in r) return NextResponse.json({ error: r.err }, { status: 400 });
  const { file, dir } = r;
  try {
    const body = (await req.json()) as { annotations?: unknown };
    if (!Array.isArray(body.annotations)) {
      return NextResponse.json({ error: "annotations 必须为数组" }, { status: 400 });
    }
    fs.mkdirSync(dir, { recursive: true });
    const doc = {
      screenId,
      updatedAt: new Date().toISOString(),
      annotations: body.annotations,
    };
    fs.writeFileSync(file, JSON.stringify(doc, null, 2));
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
