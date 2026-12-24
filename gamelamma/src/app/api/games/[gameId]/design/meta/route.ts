import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { readMeta, writeMeta } from "@/lib/designStore";
import { tokenOk } from "@/lib/apiGate";

// P8 需求关联 sidecar（P10.4/P10.5 加固）：
// GET  → sidecar JSON，响应头 X-Meta-Rev 携带版本；404 = 尚无 sidecar
// PUT  → If-Match: <metaRev> 条件更新；boardId 必须存在于当前设计文档（服务端核对引用完整性）
// 写操作受 GAMESTUDIO_API_TOKEN 令牌门保护

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ gameId: string }> },
) {
  const { gameId } = await params;
  try {
    const meta = readMeta(gameId);
    if (!meta) return NextResponse.json({ error: "sidecar 不存在" }, { status: 404 });
    const resp = NextResponse.json(meta);
    const { readMetaRev } = await import("@/lib/designStore");
    resp.headers.set("X-Meta-Rev", readMetaRev(gameId));
    return resp;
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
  let meta: unknown;
  try {
    meta = JSON.parse(await req.text());
  } catch {
    return NextResponse.json({ error: "sidecar 不是合法 JSON" }, { status: 400 });
  }
  const r = await writeMeta(gameId, meta as Record<string, unknown>, ifMatch);
  if (r.ok) return NextResponse.json({ ok: true });
  const status = r.code === "conflict" ? 409 : r.code === "dangling" ? 422 : 400;
  return NextResponse.json({ error: r.error }, { status });
}

