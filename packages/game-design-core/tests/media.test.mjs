// 媒体安全测试：四层防护链 + assetRef 解析 + 符号链接（junction/symlink）逃逸拒绝
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { resolveMedia, resolveAssetRef, MediaPathError, mediaMime } from "../media/index.ts";

const PNG_4B = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

/** 构造媒体测试环境：research/pkg-a/screens/img/ok.png + screens.json；root/outside/secret.png */
function buildFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "gdc-media-"));
  const imgDir = path.join(root, "pkg-a/screens/img");
  fs.mkdirSync(imgDir, { recursive: true });
  fs.mkdirSync(path.join(root, "outside"), { recursive: true });
  fs.writeFileSync(path.join(imgDir, "ok.png"), PNG_4B);
  fs.writeFileSync(path.join(imgDir, "notes.txt"), "not media");
  fs.writeFileSync(path.join(root, "outside", "secret.png"), PNG_4B);
  fs.writeFileSync(
    path.join(root, "pkg-a/screens/screens.json"),
    JSON.stringify([
      {
        id: "SCR-001",
        name: "主页",
        screenshot: "img/ok.png",
        states: [
          { stateId: "STATE-001-01", state: "hover", sequence: 1, screenshot: "img/ok.png" },
        ],
      },
    ])
  );
  return root;
}

test("正常媒体解析返回绝对路径", () => {
  const root = buildFixture();
  try {
    const p = resolveMedia(root, "pkg-a", ["screens", "img", "ok.png"]);
    assert.ok(path.isAbsolute(p));
    assert.ok(p.endsWith(path.join("screens", "img", "ok.png")));
    assert.equal(mediaMime(p), "image/png");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("相对路径段逃逸被拒绝（../ 与分隔符）", () => {
  const root = buildFixture();
  try {
    assert.throws(() => resolveMedia(root, "pkg-a", ["screens", "..", "outside", "secret.png"]), MediaPathError);
    assert.throws(() => resolveMedia(root, "pkg-a", ["screens/img/ok.png"]), MediaPathError);
    assert.throws(() => resolveMedia(root, "pkg-a", ["screens", ".git", "x"]), MediaPathError);
    assert.throws(() => resolveMedia(root, "../pkg-a", ["screens"]), MediaPathError, "gameId 格式非法应拒绝");
    assert.throws(() => resolveMedia(root, "pkg-a", ["screens", "img", "notes.txt"]), MediaPathError, "扩展名白名单外应拒绝");
    assert.throws(() => resolveMedia(root, "pkg-a", ["screens", "img", "missing.png"]), MediaPathError, "文件不存在应拒绝");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("符号链接逃逸被拒绝（realpath 最终位置检查，M8）", () => {
  const root = buildFixture();
  const linkDir = path.join(root, "pkg-a/screens/img/linkdir");
  try {
    // Windows junction 无需管理员权限；POSIX 用目录 symlink
    try {
      fs.symlinkSync(path.join(root, "outside"), linkDir, process.platform === "win32" ? "junction" : "dir");
    } catch (e) {
      // 环境不支持符号链接时跳过该用例（CI 无权限场景）
      return;
    }
    // 逻辑前缀检查通过（linkdir 在包内），但真实位置在包外 → 必须拒绝
    assert.throws(
      () => resolveMedia(root, "pkg-a", ["screens", "img", "linkdir", "secret.png"]),
      /符号链接逃逸/
    );
  } finally {
    try { fs.rmSync(linkDir, { force: true }); } catch { /* 链接清理失败不阻塞 */ }
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("assetRef 解析：screen/state 截图定位与错误提示", () => {
  const root = buildFixture();
  try {
    const p1 = resolveAssetRef(root, "pkg-a/SCR-001/screenshot");
    assert.ok(p1.endsWith("ok.png"));
    const p2 = resolveAssetRef(root, "pkg-a/SCR-001/STATE-001-01/screenshot");
    assert.ok(p2.endsWith("ok.png"));
    assert.throws(() => resolveAssetRef(root, "pkg-a/SCR-999/screenshot"), /screen 'SCR-999' 不存在于 'pkg-a'。可用: SCR-001/);
    assert.throws(() => resolveAssetRef(root, "pkg-a/SCR-001/STATE-404-01/screenshot"), /state 'STATE-404-01' 不存在/);
    assert.throws(() => resolveAssetRef(root, "pkg-a/SCR-001/img/ok.png"), /assetRef 格式非法/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
