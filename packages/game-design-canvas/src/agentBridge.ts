// P7/P10.3 Pi Agent 画布操作接口：六步约束流程 + 明确失败状态机
// 1 snapshot+generation+revision 获取快照 → 2 结构化修改（支持异步）→ 3 合法性校验
// → 4 版本冲突检查 → 5 apply_shared 应用（保留撤销）→ 6 持久化
//
// 状态机（P10.3）：rejected 校验/快照失败未应用；conflict 版本冲突未应用；
// applied_unsaved 已应用但持久化失败（画布为新版、磁盘仍旧版）；committed 全部成功。
// 禁止无限制覆盖画布 JSON：前四步任何失败即中止，画布保持原状。
import { getMountedEditor, type PortableCanvas } from "./editor.ts";

export type AgentEditStatus = "rejected" | "conflict" | "applied_unsaved" | "committed";

export type AgentEditResult = {
  status: AgentEditStatus;
  /** 兼容字段：status 为 committed 或 applied_unsaved 时 true */
  applied: boolean;
  /** 各步骤执行轨迹（诊断用） */
  steps: string[];
  reason?: string;
  revisionBefore?: number;
  revisionAfter?: number;
  /** 仅 committed 携带：持久化成功后的内容哈希版本（调用方唯一可安全合并的基线） */
  serverRev?: string | null;
  /** 仅 conflict / applied_unsaved 携带：服务端当前版本（仅供诊断，禁止合并进本地基线） */
  serverCurrentRev?: string | null;
};

export type AgentEditOptions = {
  /** 持久化时的服务端版本哈希（来自读取时 GET 的 rev）；提供则走 If-Match 条件更新 */
  serverRev?: string | null;
};

type OpNode = {
  id?: unknown;
  type?: unknown;
  screen?: unknown;
  events?: unknown;
  fill?: unknown;
  children?: unknown;
};

// 版本键：generation + revision 二元组（P10.3：避免切文档后 revision 撞号）。
// status 解析失败抛错（调用方按 rejected 处理），不做 0 降级。
function versionKey(editor: PortableCanvas): string {
  const st = JSON.parse(editor.status()) as { generation?: unknown; revision?: unknown };
  if (typeof st.generation !== "number" || typeof st.revision !== "number") {
    throw new Error(`status 缺少 generation/revision 数值字段: ${editor.status().slice(0, 80)}`);
  }
  return `${st.generation}:${st.revision}`;
}

// 合法性校验：结构、节点 ID 唯一性、screen 路由唯一性、events 交互形态、图片资产引用
export function validateOpDoc(doc: unknown): string[] {
  const errs: string[] = [];
  if (!doc || typeof doc !== "object") return ["文档不是对象"];
  const d = doc as Record<string, unknown>;
  if (typeof d.version !== "string" || !d.version) errs.push("缺少 version");
  if (!Array.isArray(d.children)) errs.push("缺少 children 数组");

  const ids = new Map<string, number>();
  const screens = new Set<string>();
  const walk = (node: OpNode) => {
    if (typeof node.id !== "string" || !node.id) {
      errs.push(`节点缺少字符串 id（type=${String(node.type)}）`);
    } else {
      ids.set(node.id, (ids.get(node.id) ?? 0) + 1);
    }
    if (node.screen !== undefined && typeof node.screen !== "string") {
      errs.push(`节点 ${String(node.id)} 的 screen 必须是字符串路由`);
    } else if (typeof node.screen === "string" && node.screen) {
      if (screens.has(node.screen)) errs.push(`screen 路由重复: ${node.screen}`);
      screens.add(node.screen);
    }
    if (node.events !== undefined) {
      if (!node.events || typeof node.events !== "object" || Array.isArray(node.events)) {
        errs.push(`节点 ${String(node.id)} 的 events 必须是对象`);
      } else {
        for (const [trigger, actions] of Object.entries(node.events as Record<string, unknown>)) {
          if (!trigger.startsWith("on")) errs.push(`节点 ${String(node.id)} 事件键 ${trigger} 不以 on 开头`);
          if (!Array.isArray(actions)) errs.push(`节点 ${String(node.id)} 事件 ${trigger} 的动作必须是数组`);
          else
            for (const action of actions)
              if (!action || typeof action !== "object" || Array.isArray(action) || Object.keys(action).length !== 1)
                errs.push(`节点 ${String(node.id)} 事件 ${trigger} 的动作必须是单键对象`);
        }
      }
    }
    if (Array.isArray(node.fill)) {
      for (const f of node.fill) {
        const url = (f as { url?: unknown })?.url;
        if (
          (f as { type?: unknown })?.type === "image" &&
          typeof url === "string" &&
          !url.startsWith("data:") &&
          !url.startsWith("https://") &&
          !url.startsWith("http://") &&
          !url.startsWith("op-image:")
        ) {
          errs.push(`节点 ${String(node.id)} 图片引用必须为 data:、http(s): 或 op-image: 地址`);
        }
      }
    }
    if (Array.isArray(node.children)) for (const child of node.children) walk(child as OpNode);
  };
  for (const child of d.children as unknown[]) walk(child as OpNode);

  for (const [id, count] of ids) if (count > 1) errs.push(`节点 id 重复: ${id}（${count} 次）`);
  return errs;
}

/**
 * 执行一次 Agent 设计修改。mutate 收到当前文档的深拷贝，返回修改后的候选文档，
 * 可返回 Promise（异步生成场景：await 之后再做冲突检查）。抛异常视为修改阶段失败。
 * @param opts.serverRev 持久化时的服务端版本；提供则 If-Match 条件更新，409 时状态为 applied_unsaved
 */
export async function agentRunDesignEdit(
  gameId: string,
  mutate: (doc: Record<string, unknown>) => unknown | Promise<unknown>,
  opts: AgentEditOptions = {},
): Promise<AgentEditResult> {
  const steps: string[] = [];
  const fail = (status: AgentEditStatus, reason: string, extra: Partial<AgentEditResult> = {}): AgentEditResult => ({
    status,
    applied: status === "committed" || status === "applied_unsaved",
    steps,
    reason,
    ...extra,
  });
  const editor = getMountedEditor();
  if (!editor) return fail("rejected", "编辑器未挂载");

  // 1. 获取快照与版本（generation + revision，解析失败直接拒绝）
  let versionBefore: string;
  let revisionBefore: number;
  try {
    versionBefore = versionKey(editor);
    revisionBefore = Number(versionBefore.split(":")[1]);
  } catch (e) {
    return fail("rejected", `读取版本失败: ${String(e).slice(0, 100)}`);
  }
  steps.push(`快照 ${editor.snapshot().length} bytes, version=${versionBefore}`);

  // 2. 结构化修改（深拷贝隔离；支持异步生成）
  let candidate: unknown;
  try {
    candidate = await mutate(JSON.parse(editor.snapshot()));
  } catch (e) {
    return fail("rejected", `修改阶段失败: ${String(e).slice(0, 120)}`, { revisionBefore });
  }
  steps.push("结构化修改完成");

  // 3. 合法性校验
  const errs = validateOpDoc(candidate);
  if (errs.length > 0) {
    return fail("rejected", `校验失败: ${errs.slice(0, 5).join("; ")}`, { revisionBefore });
  }
  steps.push("校验通过");

  // 4. 版本冲突检查（await 之后再查，覆盖异步生成期间的用户修改）
  let versionNow: string;
  try {
    versionNow = versionKey(editor);
  } catch (e) {
    return fail("rejected", `读取版本失败: ${String(e).slice(0, 100)}`, { revisionBefore });
  }
  if (versionNow !== versionBefore) {
    return fail(
      "conflict",
      `版本冲突: 快照时 ${versionBefore}, 当前 ${versionNow}，请基于最新快照重试`,
      { revisionBefore, revisionAfter: Number(versionNow.split(":")[1]) },
    );
  }
  steps.push("无版本冲突");

  // 5. 应用（apply_shared 保留撤销能力）
  editor.apply_shared(JSON.stringify(candidate));
  let revisionAfter: number;
  try {
    revisionAfter = Number(versionKey(editor).split(":")[1]);
  } catch {
    revisionAfter = NaN;
  }
  steps.push(`已应用, version=${versionKey(editor)}`);

  // 6. 持久化（serverRev 提供时走条件更新；409 = 他端已保存，画布为新版但磁盘仍旧版）
  const snapshot = editor.snapshot();
  const headers: Record<string, string> = { "Content-Type": "text/plain; charset=utf-8" };
  if (opts.serverRev !== undefined && opts.serverRev !== null) headers["If-Match"] = String(opts.serverRev);
  let resp: Response;
  try {
    resp = await fetch(`/api/games/${gameId}/design`, { method: "PUT", headers, body: snapshot });
  } catch (e) {
    return fail("applied_unsaved", `网络失败，持久化未完成: ${String(e).slice(0, 80)}`, { revisionBefore, revisionAfter });
  }
  if (!resp.ok) {
    const detail = resp.status === 409 ? "服务端版本已过期（他端已保存）" : `HTTP ${resp.status}`;
    let serverCurrentRev: string | null = null;
    try {
      serverCurrentRev = (await resp.json()).currentRev;
    } catch {}
    // P10-Final F01：applied_unsaved 时不更新调用方的本地版本基线——
    // 客户端文档并未基于服务端新版本重建，服务端当前 rev 只能单独字段呈现，禁止自动合并
    return fail("applied_unsaved", `应用成功但持久化失败（${detail}），请刷新合并后重试`, {
      revisionBefore,
      revisionAfter,
      serverCurrentRev,
    });
  }
  steps.push(`已持久化 ${snapshot.length} bytes`);
  let serverRev: string | null = null;
  try {
    serverRev = (await resp.json()).rev ?? null;
  } catch {}
  return { status: "committed", applied: true, steps, revisionBefore, revisionAfter, serverRev };
}
