// 媒体安全读取（SPEC 第三节 M5 + 第七节 M8）：GameLamma 与 MCP 共用，不各自实现路径安全逻辑
//
// 防护链（四层，缺一不可——评审问题 2 的根治）：
//   1. 段校验：拒绝 .. / 绝对路径 / 含路径分隔符 / 隐藏段
//   2. gameId 格式校验（小写字母数字连字符）
//   3. resolve 后前缀检查：仍位于 game-research/<gameId>/ 逻辑根内
//   4. realpath 最终位置检查：文件真实位置（含符号链接落点）必须仍在
//      game-research/<gameId/ 的真实根内，阻断符号链接逃逸
// 另有扩展名白名单（只允许媒体文件）。

import fs from "node:fs";
import path from "node:path";
import { GAME_ID_PATTERN } from "../references/index.ts";

const ALLOWED_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".mp4", ".webm",
]);

/** 媒体路径非法（逃逸 / 越权 / 非法扩展名）时抛出 */
export class MediaPathError extends Error {}

/** 单个路径段合法性：不允许 ..、. 开头隐藏段、任何路径分隔符 */
function assertSafeSegment(seg, ref) {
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
 * 安全解析资料包内媒体文件的绝对路径（只定位不读取）。
 * @param researchRoot game-research 根目录（绝对或相对路径均可）
 * @param gameId       资料包 id（决定访问边界）
 * @param segments     包内相对路径段（如 ["screens", "img", "SCR-001-home.png"]）
 * @returns 校验通过的文件绝对路径；文件不存在时抛 MediaPathError（带可执行提示）
 */
export function resolveMedia(researchRoot, gameId, segments) {
  if (!GAME_ID_PATTERN.test(gameId)) {
    throw new MediaPathError(`gameId 格式非法（应为小写字母数字连字符）: ${gameId}`);
  }
  const segs = Array.isArray(segments) ? segments : [segments];
  for (const seg of segs) assertSafeSegment(seg, `${gameId}/${segs.join("/")}`);

  const logicalRoot = path.resolve(researchRoot, gameId);
  const resolved = path.resolve(logicalRoot, ...segs);
  // 第 3 层：逻辑前缀检查
  if (!resolved.startsWith(logicalRoot + path.sep)) {
    throw new MediaPathError(`路径越界（目标不在 ${gameId}/ 内）: ${segs.join("/")}`);
  }
  if (!fs.existsSync(resolved)) {
    throw new MediaPathError(`文件不存在: ${gameId}/${segs.join("/")}`);
  }

  // 第 4 层：realpath 最终位置检查（含符号链接落点）
  const realFile = fs.realpathSync(resolved);
  const realRoot = fs.realpathSync(logicalRoot);
  if (!realFile.startsWith(realRoot + path.sep)) {
    throw new MediaPathError(
      `符号链接逃逸（真实位置 ${realFile} 不在 ${gameId}/ 真实根内）: ${segs.join("/")}`
    );
  }

  const ext = path.extname(realFile).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new MediaPathError(`不支持的媒体类型 ${ext}（白名单: ${[...ALLOWED_EXTENSIONS].join(" ")}）`);
  }
  return realFile;
}

/**
 * 解析 assetRef（SPEC M5：{gameId}/{screenId}/screenshot 或 {gameId}/{screenId}/{stateId}/screenshot）
 * 为截图文件绝对路径。查资料包 screens.json 定位实际文件（不接受任意文件路径）。
 */
export function resolveAssetRef(researchRoot, assetRef) {
  const parts = typeof assetRef === "string" ? assetRef.split("/") : [];
  const isState = parts.length === 4;
  if (!(parts.length === 3 || isState) || parts[parts.length - 1] !== "screenshot") {
    throw new MediaPathError(
      `assetRef 格式非法（应为 {gameId}/{screenId}/screenshot 或 {gameId}/{screenId}/{stateId}/screenshot）: ${assetRef}`
    );
  }
  const [gameId, screenId, stateId] = parts;

  const screensFile = path.join(researchRoot, gameId, "screens", "screens.json");
  let screens;
  try {
    screens = JSON.parse(fs.readFileSync(screensFile, "utf8"));
  } catch (e) {
    throw new MediaPathError(`screens.json 读取失败（${gameId}）: ${e.message}`);
  }
  const screen = Array.isArray(screens) ? screens.find((s) => s && s.id === screenId) : undefined;
  if (!screen) {
    const available = Array.isArray(screens) ? screens.map((s) => s.id).join(", ") : "(无)";
    throw new MediaPathError(`screen '${screenId}' 不存在于 '${gameId}'。可用: ${available}`);
  }

  let relPath;
  if (isState) {
    const st = (screen.states ?? []).find((s) => s.stateId === stateId);
    if (!st) {
      const available = (screen.states ?? []).map((s) => s.stateId).join(", ") || "(无)";
      throw new MediaPathError(`state '${stateId}' 不存在于 ${gameId}/${screenId}。可用: ${available}`);
    }
    relPath = st.screenshot;
  } else {
    relPath = screen.screenshot;
  }
  if (typeof relPath !== "string" || relPath.length === 0) {
    throw new MediaPathError(`${assetRef} 未登记截图路径`);
  }
  // screenshot 是相对 screens/ 目录的路径（可能含 img/ 子目录段，此处按整段路径拆分）
  const relSegments = relPath.split(/[\\/]/);
  return resolveMedia(researchRoot, gameId, ["screens", ...relSegments]);
}

/** 媒体 MIME 类型（与 GameLamma media 路由一致） */
const MIME = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};
export function mediaMime(filePath) {
  return MIME[path.extname(filePath).toLowerCase()] ?? null;
}
