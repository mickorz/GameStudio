// P10.5 写操作令牌门：设置 GAMESTUDIO_API_TOKEN 时，写操作必须携带 x-api-token 头。
// 未配置时放行（本地单机模式）。公开部署必须配置令牌，详见工作台集成文档。
import type { NextRequest } from "next/server";

export function tokenOk(req: NextRequest): boolean {
  const token = process.env.GAMESTUDIO_API_TOKEN;
  if (!token) return true;
  return req.headers.get("x-api-token") === token;
}
