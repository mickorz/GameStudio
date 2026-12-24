// P7 Pi Agent 画布操作接口：六步约束流程
// 1 snapshot+revision 获取快照 → 2 结构化修改生成候选 → 3 合法性校验
// → 4 版本冲突检查 → 5 apply_shared 应用（保留撤销）→ 6 持久化
// 禁止无限制覆盖画布 JSON：任何一步失败即中止，画布保持原状。
import { getMountedEditor, type PortableCanvas } from "./editor.ts";

export type AgentEditResult = {
  applied: boolean;
  /** 各步骤执行轨迹（诊断用） */
  steps: string[];
  reason?: string;
  revisionBefore?: number;
  revisionAfter?: number;
};

type OpNode = {
  id?: unknown;
  type?: unknown;
  screen?: unknown;
  events?: unknown;
  fill?: unknown;
  children?: unknown;
};

function revision(editor: PortableCanvas): number {
  try {
    return JSON.parse(editor.status()).revision ?? 0;
  } catch {
    return 0;
  }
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
          errs.push(`节点 ${String(node.id)} 图片引用必须为 data: 或 https:// 地址`);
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
 * 执行一次 Agent 设计修改。mutate 收到当前文档的深拷贝，返回修改后的候选文档；
 * 抛异常视为修改阶段失败。全流程遵循 P7 约束，任何失败均不触碰画布。
 */
export async function agentRunDesignEdit(
  gameId: string,
  mutate: (doc: Record<string, unknown>) => unknown,
): Promise<AgentEditResult> {
  const steps: string[] = [];
  const editor = getMountedEditor();
  if (!editor) return { applied: false, steps, reason: "编辑器未挂载" };

  // 1. 获取快照与版本
  const before = editor.snapshot();
  const revisionBefore = revision(editor);
  steps.push(`快照 ${before.length} bytes, revision=${revisionBefore}`);

  // 2. 结构化修改（深拷贝隔离，避免半成品污染当前文档）
  let candidate: unknown;
  try {
    candidate = mutate(JSON.parse(before));
  } catch (e) {
    return { applied: false, steps, reason: `修改阶段失败: ${String(e).slice(0, 120)}`, revisionBefore };
  }
  steps.push("结构化修改完成");

  // 3. 合法性校验
  const errs = validateOpDoc(candidate);
  if (errs.length > 0) return { applied: false, steps, reason: `校验失败: ${errs.slice(0, 5).join("; ")}`, revisionBefore };
  steps.push(`校验通过`);

  // 4. 版本冲突检查（AI 执行期间用户动了画布则放弃本次应用）
  const revisionNow = revision(editor);
  if (revisionNow !== revisionBefore) {
    return {
      applied: false,
      steps,
      reason: `版本冲突: 快照时 revision=${revisionBefore}, 当前=${revisionNow}，请基于最新快照重试`,
      revisionBefore,
      revisionAfter: revisionNow,
    };
  }
  steps.push("无版本冲突");

  // 5. 应用（apply_shared 保留撤销能力）
  editor.apply_shared(JSON.stringify(candidate));
  const revisionAfter = revision(editor);
  steps.push(`已应用, revision=${revisionAfter}`);

  // 6. 持久化
  const snapshot = editor.snapshot();
  const resp = await fetch(`/api/games/${gameId}/design`, {
    method: "PUT",
    headers: { "Content-Type": "text/plain; charset=utf-8" },
    body: snapshot,
  });
  if (!resp.ok) {
    return {
      applied: true,
      steps,
      reason: `应用成功但持久化失败（HTTP ${resp.status}），请手动保存`,
      revisionBefore,
      revisionAfter,
    };
  }
  steps.push(`已持久化 ${snapshot.length} bytes`);
  return { applied: true, steps, revisionBefore, revisionAfter };
}
