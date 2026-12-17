// 媒体安全读取（SPEC 第三节 M5 + 第七节 M8）：GameLamma 与 MCP 共用，不各自实现路径安全逻辑
//
// 防护链（先校验、后读取，P0-4 加固后共六层）：
//   1. gameId 格式校验（小写字母数字连字符）——在任何文件读取之前
//   2. 段校验：拒绝 .. / 绝对路径 / 含路径分隔符 / 隐藏段
//   3. resolve 后前缀检查：仍位于逻辑包含根内
//   4. realpath 文件层：文件真实位置（含符号链接落点）必须仍在包含根真实位置内
//   5. realpath 目录层（resolveMedia 专属）：资料包真实根目录必须处于 researchRoot
//      真实根内——整个游戏目录为外部 junction 时同样逃逸失败
//   6. 扩展名白名单（只允许媒体文件）
// validator 的截图路径检查复用 resolveContainedPath（共享安全解析器），不再各自实现。

import fs from "node:fs";
import path from "node:path";
import { GAME_ID_PATTERN } from "../references/index.ts";

const ALLOWED_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".mp4", ".webm",
]);

/** 媒体路径非法（逃逸 / 越权 / 非法扩展名）时抛出 */
export class MediaPathError extends Error {}

/** 单个路径段合法性：不允许 ..、. 开头隐藏段、任何路径分隔符 */
function assertSafeSegment(seg: unknown, ref: string): void {
  if (typeof seg !== "string" || seg.length === 0) {
    throw new MediaPathError(`路径段为空: ${ref}`);
  }
  if (seg === ".." || seg === ".") {
    throw new MediaPathError(`路径段非法（拒绝相对路径段）: ${ref}`);
  }
  if (seg.startsWith(".")) {
    throw new MediaPathError(`路径段非法（拒绝隐藏文件）: ${ref}`);
  }
  if (seg.includes("/") || seg.includes("\\")) {
    throw new MediaPathError(`路径段含路径分隔符: ${ref}`);
  }
  if (path.isAbsolute(seg)) {
    throw new MediaPathError(`路径段为绝对路径: ${ref}`);
  }
}

/**
 * 共享安全解析器（P0-4）：段校验 + resolve 前缀 + realpath 文件层包含检查。
 * @param baseDir   逻辑包含根（资料包目录或其子目录）
 * @param segments  相对路径段
 * @param opts.mustExist true（默认）时文件缺失抛错；false 时允许定位不存在的路径
 *        （供 validator 先做包含检查，再自行产出「截图不存在」等精确错误）
 * @returns { resolved, realFile }——realFile 为 null 表示文件不存在（仅 mustExist:false）
 */
export function resolveContainedPath(
  baseDir: string,
  segments: string[] | string,
  { mustExist = true }: { mustExist?: boolean } = {}
): { resolved: string; realFile: string | null } {
  const segs = Array.isArray(segments) ? segments : [segments];
  for (const seg of segs) assertSafeSegment(seg, segs.join("/"));

  const logicalBase = path.resolve(baseDir);
  const resolved = path.resolve(logicalBase, ...segs);
  // 第 3 层：逻辑前缀检查
  if (!resolved.startsWith(logicalBase + path.sep)) {
    throw new MediaPathError(`路径越界（目标不在 ${logicalBase} 内）: ${segs.join("/")}`);
  }

  let realFile = null;
  if (fs.existsSync(resolved)) {
    realFile = fs.realpathSync(resolved);
    // 第 4 层：文件真实位置必须在包含根真实位置内（含符号链接落点）
    const realBase = fs.realpathSync(logicalBase);
    if (!realFile.startsWith(realBase + path.sep)) {
      throw new MediaPathError(
        `符号链接逃逸（真实位置 ${realFile} 不在 ${realBase} 内）: ${segs.join("/")}`
      );
    }
  } else if (mustExist) {
    throw new MediaPathError(`文件不存在: ${path.join(logicalBase, ...segs)}`);
  }
  return { resolved, realFile };
}

/**
 * 安全解析资料包内媒体文件的绝对路径（只定位不读取）。
 * @param researchRoot game-research 根目录
 * @param gameId       资料包 id（决定访问边界，最先校验）
 * @param segments     包内相对路径段（如 ["screens", "img", "SCR-001-home.png"]）
 * @returns 校验通过的文件真实绝对路径
 */
export function resolveMedia(researchRoot: string, gameId: string, segments: string[] | string): string {
  // 第 1 层：gameId 先校验（P0-4：任何文件读取之前）
  if (!GAME_ID_PATTERN.test(gameId)) {
    throw new MediaPathError(`gameId 格式非法（应为小写字母数字连字符）: ${gameId}`);
  }
  const logicalRoot = path.resolve(researchRoot, gameId);
  if (!fs.existsSync(logicalRoot)) {
    throw new MediaPathError(`资料包目录不存在: ${gameId}`);
  }

  // 第 2~4 层：包含根 = 资料包目录
  const { resolved, realFile } = resolveContainedPath(logicalRoot, segments, { mustExist: true });

  // 第 5 层：资料包真实根目录必须处于 researchRoot 真实根内（整目录 junction 逃逸防护）
  const realRoot = fs.realpathSync(logicalRoot);
  const realResearchRoot = fs.realpathSync(path.resolve(researchRoot));
  if (!realRoot.startsWith(realResearchRoot + path.sep)) {
    throw new MediaPathError(
      `资料包目录逃逸（${gameId} 真实位置 ${realRoot} 不在 researchRoot ${realResearchRoot} 内）`
    );
  }

  // 第 6 层：扩展名白名单
  const ext = path.extname(resolved).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new MediaPathError(`不支持的媒体类型 ${ext}（白名单: ${[...ALLOWED_EXTENSIONS].join(" ")}）`);
  }
  // mustExist=true 保证文件存在，realFile 非 null
  return realFile as string;
}

/**
 * 解析 assetRef（SPEC M5：{gameId}/{screenId}/screenshot 或 {gameId}/{screenId}/{stateId}/screenshot）
 * 为截图文件绝对路径。查资料包 screens.json 定位实际文件（不接受任意文件路径）。
 * P0-4：gameId 先校验，后读取 screens.json。
 */
export function resolveAssetRef(researchRoot: string, assetRef: string): string {
  const parts = typeof assetRef === "string" ? assetRef.split("/") : [];
  const isState = parts.length === 4;
  if (!(parts.length === 3 || isState) || parts[parts.length - 1] !== "screenshot") {
    throw new MediaPathError(
      `assetRef 格式非法（应为 {gameId}/{screenId}/screenshot 或 {gameId}/{screenId}/{stateId}/screenshot）: ${assetRef}`
    );
  }
  const [gameId, screenId, stateId] = parts;
  if (!GAME_ID_PATTERN.test(gameId)) {
    throw new MediaPathError(`gameId 格式非法（应为小写字母数字连字符）: ${gameId}`);
  }

  const screensFile = path.join(researchRoot, gameId, "screens", "screens.json");
  let screens: any;
  try {
    screens = JSON.parse(fs.readFileSync(screensFile, "utf8"));
  } catch (e) {
    throw new MediaPathError(`screens.json 读取失败（${gameId}）: ${e instanceof Error ? e.message : String(e)}`);
  }
  const screen = Array.isArray(screens) ? screens.find((s: any) => s && s.id === screenId) : undefined;
  if (!screen) {
    const available = Array.isArray(screens) ? screens.map((s: any) => s.id).join(", ") : "(无)";
    throw new MediaPathError(`screen '${screenId}' 不存在于 '${gameId}'。可用: ${available}`);
  }

  let relPath;
  if (isState) {
    const st = (screen.states ?? []).find((s: any) => s.stateId === stateId);
    if (!st) {
      const available = (screen.states ?? []).map((s: any) => s.stateId).join(", ") || "(无)";
      throw new MediaPathError(`state '${stateId}' 不存在于 ${gameId}/${screenId}。可用: ${available}`);
    }
    relPath = st.screenshot;
  } else {
    relPath = screen.screenshot;
  }
  if (typeof relPath !== "string" || relPath.length === 0) {
    throw new MediaPathError(`${assetRef} 未登记截图路径`);
  }
  // screenshot 是相对 screens/ 目录的路径（可能含 img/ 子目录段）
  const relSegments = relPath.split(/[\\/]/);
  return resolveMedia(researchRoot, gameId, ["screens", ...relSegments]);
}

/** 媒体 MIME 类型（与 GameLamma media 路由一致） */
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
export function mediaMime(filePath: string): string | null {
  return MIME[path.extname(filePath).toLowerCase()] ?? null;
}
