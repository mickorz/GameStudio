import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

// media 媒体路由：页面地址 /media/<gameId>/screens/img/xxx.png → 资料包卷内真实文件
// 映射规则：GAME_RESEARCH_ROOT/<path>（资料包只读挂载，零拷贝）

const MEDIA_ROOT =
  process.env.GAME_RESEARCH_ROOT ?? path.resolve(process.cwd(), "../../game-research");

const MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await params;

  // 路径安全：拼出绝对路径后必须仍在 MEDIA_ROOT 内（拒绝 .. 逃逸与越权绝对路径）
  const resolved = path.resolve(MEDIA_ROOT, segments.join("/"));
  if (!resolved.startsWith(path.resolve(MEDIA_ROOT) + path.sep)) {
    return NextResponse.json({ error: "非法路径" }, { status: 400 });
  }

  let stat: fs.Stats;
  try {
    stat = fs.statSync(resolved);
  } catch {
    return NextResponse.json(
      { error: "文件不存在", path: `/media/${segments.join("/")}` },
      { status: 404 }
    );
  }
  if (!stat.isFile()) {
    return NextResponse.json({ error: "不是文件" }, { status: 400 });
  }

  const mime = MIME[path.extname(resolved).toLowerCase()];
  if (!mime) {
    return NextResponse.json({ error: "不支持的文件类型" }, { status: 415 });
  }

  // 资料包为只读静态资产，允许浏览器缓存 1 小时
  return new NextResponse(fs.readFileSync(resolved), {
    headers: {
      "Content-Type": mime,
      "Content-Length": String(stat.size),
      "Cache-Control": "public, max-age=3600",
    },
  });
}
