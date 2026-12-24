import { NextRequest, NextResponse } from "next/server";
import { readDoc, writeDoc } from "@/lib/designStore";
import { tokenOk } from "@/lib/apiGate";

// 设计工作台 .op 文档持久化（P10-Final：内容哈希版本，单文件原子提交）
// GET  → { doc, rev }；404 = 尚无文档（rev 视为 "0"，可显式新建）；500 = 服务器错误（前端禁用保存）
// PUT  → If-Match: <rev哈希> 条件更新；"0" = 显式新建；409 = 版本过期；无 If-Match = 强制覆盖（兼容模式）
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
  if (ifMatch !== null && !/^[0-9a-f]{16}$|^0$/.test(ifMatch)) {
    return NextResponse.json({ error: "If-Match 必须为 16 位内容哈希或 0（新建哨兵）" }, { status: 400 });
  }
  const body = await req.text();
  const r = await writeDoc(gameId, body, ifMatch);
  if (r.ok) {
    return NextResponse.json({ ok: true, rev: r.rev, bytes: r.bytes, ...(r.pruned?.length ? { prunedBoardIds: r.pruned } : {}) });
  }
  const status = r.code === "conflict" ? 409 : 400;
  return NextResponse.json({ error: r.error, currentRev: r.currentRev }, { status });
}
