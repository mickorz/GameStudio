// ref 引用机制测试：生成/解析往返、非法格式拒绝、board 作用域
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseRef,
  validateRefFormat,
  screenRef,
  elementRef,
  stateRef,
  flowRef,
  patternRef,
  boardRef,
  projectIdFromBoardRef,
} from "../references/index.ts";

test("各实体 ref 解析往返一致", () => {
  assert.deepEqual(parseRef("antpixelpuzzle"), { kind: "game", gameId: "antpixelpuzzle" });
  assert.deepEqual(parseRef(screenRef("antpixelpuzzle", "SCR-002")), {
    kind: "screen", gameId: "antpixelpuzzle", screenId: "SCR-002",
  });
  assert.deepEqual(parseRef(elementRef("pkg-a", "SCR-001", "ELM-019")), {
    kind: "element", gameId: "pkg-a", screenId: "SCR-001", id: "ELM-019",
  });
  assert.deepEqual(parseRef(stateRef("pkg-a", "SCR-001", "STATE-001-01")), {
    kind: "state", gameId: "pkg-a", screenId: "SCR-001", id: "STATE-001-01",
  });
  assert.deepEqual(parseRef(flowRef("pkg-a", "FLOW-001")), {
    kind: "flow", gameId: "pkg-a", id: "FLOW-001",
  });
  assert.deepEqual(parseRef(patternRef("pkg-a", "PAT-001")), {
    kind: "pattern", gameId: "pkg-a", id: "PAT-001",
  });
  assert.deepEqual(parseRef("pkg-a/ACT-007"), {
    kind: "action", gameId: "pkg-a", id: "ACT-007",
  });
});

test("board ref 携带 projectId 作用域", () => {
  const ref = boardRef("coral-restoration", "BOARD-001");
  assert.equal(ref, "coral-restoration/BOARD-001");
  const parsed = parseRef(ref);
  assert.equal(parsed.kind, "board");
  assert.equal(parsed.boardId, "BOARD-001");
  assert.equal(projectIdFromBoardRef(ref), "coral-restoration");
});

test("非法 ref 全部被拒绝且错误信息可执行", () => {
  const bad = [
    "",
    "../evil",
    "pkg-a/../SCR-001",
    "pkg-a/NOT-001",
    "pkg-a/SCR-001/extra",
    "pkg-a/SCR-001/FLOW-001", // element/state 位第二段必须 SCR-
    "pkg-a/FLOW-001/ELM-001", // flow 不接受第三段
    "UPPER/SCR-001",
    "pkg-a/SCR-12", // 格式不足三位
  ];
  for (const ref of bad) {
    const err = validateRefFormat(ref);
    assert.ok(err !== null, `应拒绝: ${ref}`);
  }
  assert.equal(validateRefFormat(screenRef("pkg-a", "SCR-001")), null);
});
