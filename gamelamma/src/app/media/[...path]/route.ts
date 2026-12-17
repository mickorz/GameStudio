import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { resolveMedia, mediaMime, MediaPathError } from "@gamestudio/game-design-core";

// media 媒体路由：页面地址 /media/<gameId>/screens/img/xxx.png → 资料包卷内真实文件
// Batch 4.1-D：路径安全改用共享解析器 resolveMedia（与 MCP 同源，六层防护：
// gameId 先行校验 / 段校验 / resolve 前缀 / realpath 文件层 / realpath 资料包目录层 / 扩展名白名单）

const MEDIA_ROOT = (() => {
  if (process.env.GAME_RESEARCH_ROOT) return path.resolve(process.env.GAME_RESEARCH_ROOT);
  // 向上探测 game-research（standalone server 会 chdir 到 .next/standalone，cwd 相对推算不可靠）
  let dir = process.cwd();
  for (let i = 0; i < 6; i++) {
    const candidate = path.resolve(dir, "game-research");
    if (fs.existsSync(candidate)) return candidate;
    dir = path.dirname(dir);
  }
  return path.resolve(process.cwd(), "../../game-research");
})();

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await params;
  // 页面地址约定：<gameId>/screens/<rel...>；gameId 决定访问边界
  const [gameId, ...rest] = segments;
  if (!gameId) {
    return NextResponse.json({ error: "非法路径" }, { status: 400 });
  }

  let filePath: string;
  try {
    filePath = resolveMedia(MEDIA_ROOT, gameId, rest);
  } catch (e) {
    if (e instanceof MediaPathError) {
      const notFound = e.message.includes("文件不存在") || e.message.includes("目录不存在");
      return NextResponse.json(
        notFound
          ? { error: "文件不存在", path: `/media/${segments.join("/")}` }
          : { error: "非法路径" },
        { status: notFound ? 404 : 400 }
      );
    }
    throw e;
  }

  const mime = mediaMime(filePath);
  const stat = fs.statSync(filePath);

  // 资料包为只读静态资产，允许浏览器缓存 1 小时
  return new NextResponse(fs.readFileSync(filePath), {
    headers: {
      "Content-Type": mime ?? "application/octet-stream",
      "Content-Length": String(stat.size),
      "Cache-Control": "public, max-age=3600",
    },
  });
}
