// ref 引用机制（SPEC 第二节）：实体引用的生成、解析与格式验证
//
// ref 格式：
//   Game    {gameId}
//   Screen  {gameId}/{screenId}                      SCR-NNN
//   State   {gameId}/{screenId}/{stateId}           STATE-NNN-NN
//   Element {gameId}/{screenId}/{elementId}         ELM-NNN
//   Flow    {gameId}/{flowId}                       FLOW-NNN
//   Pattern {gameId}/{patternId}                    PAT-NNN
//   Action  {gameId}/{actionId}                     ACT-...
//   Board   {projectId}/{boardId}                   BOARD-NNN（projectId 作用域）
//
// 解析规则：按 "/" 分段后依据 ID 前缀（SCR-/STATE-/ELM-/FLOW-/PAT-/ACT-/BOARD-）判定实体种类。

export const GAME_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

/** 实体 ID 完整格式（解析时严格校验，不只是前缀） */
const PREFIX_KINDS: [RegExp, string][] = [
  [/^SCR-\d{3}$/, "screen"],
  [/^STATE-\d{3}-\d{2}$/,
    "state"],
  [/^ELM-\d{3}$/,
    "element"],
  [/^FLOW-\d{3}$/,
    "flow"],
  [/^PAT-\d{3}$/,
    "pattern"],
  [/^ACT-.+$/,
    "action"],
  [/^BOARD-\d{3}$/,
    "board"],
];

/**
 * 解析 ref 为结构化定位信息。
 * 格式非法时抛出带可执行提示的错误（返回 null 会掩盖调用方漏检）。
 */
export function parseRef(ref: string) {
  if (typeof ref !== "string" || ref.length === 0) {
    throw new Error(`ref 不能为空，格式：{gameId}[/{SCR-NNN}[/{ELM-NNN|STATE-NNN-NN}]] 或 {gameId}/{FLOW-NNN|PAT-NNN|ACT-...} 或 {projectId}/{BOARD-NNN}`);
  }
  const segments = ref.split("/");
  if (segments.some((s: any) => s.length === 0 || s === "." || s === "..")) {
    throw new Error(`ref 含非法段（空段或相对路径段）: ${ref}`);
  }
  if (segments.length === 1) {
    if (!GAME_ID_PATTERN.test(segments[0])) {
      throw new Error(`gameId 格式非法（应为小写字母数字连字符）: ${ref}`);
    }
    return { kind: "game", gameId: segments[0] };
  }
  const gameId = segments[0];
  if (!GAME_ID_PATTERN.test(gameId)) {
    throw new Error(`gameId 格式非法（应为小写字母数字连字符）: ${ref}`);
  }
  const last = segments[segments.length - 1];
  const kind = PREFIX_KINDS.find(([re]) => re.test(last))?.[1];
  if (!kind) {
    throw new Error(`ref 末段 ID 非法或前缀无法识别（支持 SCR-NNN / STATE-NNN-NN / ELM-NNN / FLOW-NNN / PAT-NNN / ACT-... / BOARD-NNN）: ${ref}`);
  }
  if (kind === "screen") {
    if (segments.length !== 2) {
      throw new Error(`Screen ref 应为 {gameId}/{SCR-NNN}: ${ref}`);
    }
    return { kind, gameId, screenId: last };
  }
  if (kind === "state" || kind === "element") {
    if (segments.length !== 3) {
      throw new Error(`${kind} ref 应为 {gameId}/{SCR-NNN}/{${kind === "state" ? "STATE-NNN-NN" : "ELM-NNN"}}: ${ref}`);
    }
    const screenId = segments[1];
    if (!screenId.startsWith("SCR-")) {
      throw new Error(`${kind} ref 的第二段必须是 SCR-NNN: ${ref}`);
    }
    return { kind, gameId, screenId, id: last };
  }
  if (kind === "board") {
    if (segments.length !== 2) {
      throw new Error(`Board ref 应为 {projectId}/{BOARD-NNN}: ${ref}`);
    }
    return { kind, gameId: projectIdFromBoardRef(ref), boardId: last };
  }
  if (segments.length !== 2) {
    throw new Error(`${kind} ref 应为 {gameId}/{${last.startsWith("FLOW-") ? "FLOW-NNN" : last.startsWith("PAT-") ? "PAT-NNN" : "ACT-..."}}: ${ref}`);
  }
  return { kind, gameId, id: last };
}

/** Board ref 的 projectId 作用域段（boardId = <projectId>/BOARD-NNN） */
export function projectIdFromBoardRef(ref: string): string {
  return ref.split("/")[0];
}

// ---------- 生成 ----------

export const gameRef = (gameId: string): string => gameId;
export const screenRef = (gameId: string, screenId: string): string =>`${gameId}/${screenId}`;
export const stateRef = (gameId: string, screenId: string, stateId: string): string =>`${gameId}/${screenId}/${stateId}`;
export const elementRef = (gameId: string, screenId: string, elementId: string): string =>`${gameId}/${screenId}/${elementId}`;
export const flowRef = (gameId: string, flowId: string): string =>`${gameId}/${flowId}`;
export const patternRef = (gameId: string, patternId: string): string =>`${gameId}/${patternId}`;
export const actionRef = (gameId: string, actionId: string): string =>`${gameId}/${actionId}`;
export const boardRef = (projectId: string, boardId: string): string =>`${projectId}/${boardId}`;

/** 纯格式校验（不访问磁盘），合法返回 null，非法返回错误消息 */
export function validateRefFormat(ref: string): string | null {
  try {
    parseRef(ref);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}
