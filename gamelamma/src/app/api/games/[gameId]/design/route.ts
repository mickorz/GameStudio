import { NextRequest, NextResponse } from "next/server";
import { readDoc, writeDoc } from "@/lib/designStore";
import { tokenOk } from "@/lib/apiGate";

// 设计工作台 .op 文档持久化（P10.4：原子写入 + 服务端版本 + If-Match 条件更新）
// GET  → { doc, rev }；404 = 尚无文档（可开空白），500 = 服务器错误（前端禁用保存）
// PUT  → If-Match: <rev> 条件更新；409 = 版本过期；无 If-Match = 强制覆盖（兼容模式）
// 写操作受 GAMESTUDIO_API_TOKEN 令牌门保护（P10.5）

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ gameId: string }> },
) {
  const { gameId } = await params;
  try {
    const r = readDoc(gameId);
    if (!r) return NextResponse.json({ error: "设计文档不存在" }, { status: 404 });
    return NextResponse.json({ doc: r.doc, rev: r.rev });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 120) }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ gameId: string }> },
) {
  const { gameId } = await params;
  if (!tokenOk(req)) return NextResponse.json({ error: "令牌缺失或不匹配" }, { status: 401 });
  const ifMatch = req.headers.get("if-match");
  const expectedRev = ifMatch === null ? null : Number.parseInt(ifMatch, 10);
  if (ifMatch !== null && !Number.isFinite(expectedRev)) {
    return NextResponse.json({ error: "If-Match 必须为版本号" }, { status: 400 });
  }
  const body = await req.text();
  const r = await writeDoc(gameId, body, expectedRev);
  if (r.ok) return NextResponse.json({ ok: true, rev: r.rev, bytes: r.bytes });
  const status = r.code === "conflict" ? 409 : 400;
  return NextResponse.json({ error: r.error, currentRev: r.currentRev }, { status });
}
