// MCP 工具层：15 个只读工具的处理器（SPEC v0.2.2 契约实现）
// 设计：冻结的 tools/*.schema.json 直接作为 tools/list 的 inputSchema（单一事实源，无 zod 双轨）；
// 数据读取全部经由 @gamestudio/game-design-core（validator/repository/references/media）。
// 按 4.1-C 评审以研究场景分六组：游戏检索 / 界面研究 / 流程研究 / 组件研究 / 模式研究 / 研究收藏。

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  discoverPackages,
  loadGame,
  flowMemberScreens,
  evidenceStatus,
  gameEvidenceStatus,
  gameSummary,
  paginate,
  getScreen as coreGetScreen,
  getFlow as coreGetFlow,
  getPattern as coreGetPattern,
  parseRef,
  resolveAssetRef,
  mediaMime,
} from "@gamestudio/game-design-core";

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** 解析资料包根：--root 参数 > GAME_RESEARCH_ROOT > 默认仓库 game-research */
export function resolveResearchRoot(rootArg) {
  const root = rootArg ?? process.env.GAME_RESEARCH_ROOT ?? path.resolve(HERE, "../../../game-research");
  if (!fs.existsSync(root)) {
    throw new Error(`资料包根目录不存在: ${root}（可用 --root 或 GAME_RESEARCH_ROOT 指定）`);
  }
  return path.resolve(root);
}

/** 仓库根（game-design/projects 研究收藏所在），GAMESTUDIO_ROOT 可覆盖 */
export function resolveStudioRoot(researchRoot) {
  return path.resolve(process.env.GAMESTUDIO_ROOT ?? path.dirname(researchRoot));
}

// ---------- 冻结契约装载（tools/list 直接暴露，单一事实源） ----------

// ---------- 冻结契约装载（tools/list 直接暴露，单一事实源） ----------

/** 将跨包外部 $ref（../../../game-design-core/schemas/X#/definitions/Y）内联为定义对象，
 *  使 tools/list 的 inputSchema 自包含——严格 Agent 解析器无法解析相对文件路径（4.2 评审问题 2） */
function inlineExternalRefs(node) {
  const readExternal = (ref) => {
    const m = /^\.\.\/\.\.\/\.\.\/game-design-core\/schemas\/([A-Za-z.-]+\.schema\.json)#(.+)$/.exec(ref);
    if (!m) return null;
    const schema = JSON.parse(fs.readFileSync(path.join(HERE, "../../game-design-core/schemas", m[1]), "utf8"));
    let target = schema;
    for (const seg of m[2].split("/").filter(Boolean)) target = target[seg];
    if (target === undefined) throw new Error(`契约 $ref 解析失败: ${ref}`);
    return { schema, target };
  };
  const walk = (node) => {
    if (Array.isArray(node)) return node.map(walk);
    if (node && typeof node === "object") {
      if (typeof node.$ref === "string") {
        const ext = readExternal(node.$ref);
        if (ext) {
          const inlined = walk(ext.target);
          // 内联子树若仍引用源文件内部 definitions（如 screen→state/transition/element），一并内联挂载
          if (JSON.stringify(inlined).includes('"#/definitions/')) {
            inlined.definitions = walk(ext.schema.definitions ?? {});
          }
          const { $ref: _ignored, ...siblings } = node;
          return { ...inlined, ...Object.fromEntries(Object.entries(siblings).map(([k, v]) => [k, walk(v)])) };
        }
      }
      const out = {};
      for (const [k, v] of Object.entries(node)) out[k] = walk(v);
      return out;
    }
    return node;
  };
  return walk(node);
}

export function loadToolContracts() {
  const dir = path.resolve(HERE, "../schemas/tools");
  const tools = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".schema.json"))) {
    const contract = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    const inputSchema = (contract.properties ?? {}).input;
    if (!inputSchema) throw new Error(`工具契约 ${f} 缺 properties.input 定义`);
    tools.push({
      name: contract.title,
      description: contract.description ?? "",
      inputSchema: inlineExternalRefs(inputSchema),
    });
  }
  tools.sort((a, b) => a.name.localeCompare(b.name));
  return tools;
}

// ---------- 数据装载（实时读盘，无缓存层，SPEC 第八节） ----------

/** 全部合法资料包（含游戏数据）；跳过包原因经启动报告/错误信息透出 */
function loadAllGames(researchRoot) {
  const { packages, skipped } = discoverPackages(researchRoot);
  const games = packages.map((p) => loadGame(researchRoot, p.gameId));
  return { games, skipped };
}

/** 关键词包含匹配：多词 AND，不分大小写 */
function matchAllWords(haystacks, query) {
  if (!query) return true;
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const text = haystacks.filter(Boolean).join("\n").toLowerCase();
  return words.every((w) => text.includes(w));
}

/** 数组过滤：指定的每个过滤值都须被游戏侧包含（枚举精确匹配语义，AND） */
function includesAll(have, want) {
  if (!want || want.length === 0) return true;
  return want.every((v) => (have ?? []).includes(v));
}

function screenCountOf(game) {
  return game.screens.length;
}
function elementCountOf(game) {
  return game.screens.reduce((n, s) => n + (s.elements ?? []).length, 0);
}
function flowTypeOf(flow) {
  return flow.flowType ?? "custom";
}
function screenEvidenceStatus(screen) {
  const statuses = (screen.transitions ?? []).map((t) => (t.verified ? "verified" : "unverified"));
  return evidenceStatus(statuses);
}
function patternEvidenceStatus(pattern) {
  return evidenceStatus([pattern.observationConfidence]);
}

// ---------- 六组工具处理器 ----------

// 组一 · 游戏检索 ----------------------------------------------------------

function listGames(args, ctx) {
  const { games } = loadAllGames(ctx.researchRoot);
  const f = args.filters ?? {};
  let items = games.map((game) => {
    const summary = gameSummary(game.manifest);
    return {
      ref: game.gameId,
      gameId: game.gameId,
      genre: summary.genre,
      gameplay: summary.gameplay,
      engine: summary.engine,
      renderers: summary.renderers,
      inputModes: summary.inputModes,
      screenCount: screenCountOf(game),
      patternCount: game.patterns.length,
      evidenceStatus: gameEvidenceStatus(game),
      _meta: { game },
    };
  });
  items = items.filter((it) => {
    if (!matchAllWords([it.gameId, it._meta.game.manifest.source], args.query)) return false;
    if (f.genre && !includesAll(it.genre, f.genre)) return false;
    if (f.gameplay && !includesAll(it.gameplay, f.gameplay)) return false;
    if (f.engine && it.engine !== f.engine) return false;
    if (f.renderer && !it.renderers.includes(f.renderer)) return false;
    if (f.inputMode && !includesAll(it.inputModes, f.inputMode)) return false;
    return true;
  });
  if (args.sort === "screens") items.sort((a, b) => b.screenCount - a.screenCount || (a.gameId < b.gameId ? -1 : 1));
  else if (args.sort === "patterns") items.sort((a, b) => b.patternCount - a.patternCount || (a.gameId < b.gameId ? -1 : 1));
  else items.sort((a, b) => (a.gameId < b.gameId ? -1 : 1));
  const page = paginate(items, { limit: args.limit, offset: args.offset });
  return { ...page, items: page.items.map(({ _meta, ...rest }) => rest) };
}

function getGame(args, ctx) {
  const game = loadGame(ctx.researchRoot, args.gameId);
  const counts = {
    screens: game.screens.length,
    flows: game.flows.length,
    elements: elementCountOf(game),
    patterns: game.patterns.length,
    explorationEntries: (game.exploration.entries ?? []).length,
    actions: (game.actions ?? []).length,
  };
  return {
    ref: game.gameId,
    data: { manifest: game.manifest, gameMd: game.gameMd, counts, unexplored: game.manifest.unexplored ?? [] },
    evidenceStatus: gameEvidenceStatus(game),
  };
}

// 组二 · 界面研究 ----------------------------------------------------------

function listGameScreens(args, ctx) {
  const game = loadGame(ctx.researchRoot, args.gameId);
  let screens = game.screens;
  if (args.flowId) {
    const flow = getFlow(game, args.flowId);
    const memberIds = new Set((flow.screens ?? []));
    screens = screens.filter((s) => memberIds.has(s.id));
  }
  if (args.type) screens = screens.filter((s) => s.type === args.type);
  const all = screens.map((s) => ({
    ref: `${game.gameId}/${s.id}`,
    screenId: s.id,
    name: s.name,
    type: s.type ?? null,
    stateCount: (s.states ?? []).length,
    elementCount: (s.elements ?? []).length,
    flows: s.flows ?? [],
  }));
  return paginate(all, { limit: args.limit, offset: args.offset });
}

function searchScreens(args, ctx) {
  const { games } = loadAllGames(ctx.researchRoot);
  const f = args.filters ?? {};
  const items = [];
  for (const game of games) {
    if (f.gameId && game.gameId !== f.gameId) continue;
    for (const s of game.screens) {
      if (f.type && s.type !== f.type) continue;
      if (f.state && !(s.states ?? []).some((st) => st.state === f.state)) continue;
      if (f.elementFamily) {
        const hit = (s.elements ?? []).some((el) => el.family === f.elementFamily);
        if (!hit) continue;
      }
      const elementNames = (s.elements ?? []).map((el) => `${el.name ?? ""} ${el.type ?? ""} ${el.family ?? ""}`);
      if (!matchAllWords([s.name, s.type ?? "", s.samplingNote ?? "", ...elementNames], args.query)) continue;
      items.push({
        ref: `${game.gameId}/${s.id}`,
        gameId: game.gameId,
        screenId: s.id,
        name: s.name,
        type: s.type ?? null,
        matchedReason: `命中: ${args.query}`,
      });
    }
  }
  return paginate(items, { limit: args.limit, offset: args.offset });
}

/** M6 relatedScreens：确定性多维度匹配，附 matchReasons；不足返回空数组不凑数 */
function relatedScreens(target, targetGame, games) {
  const targetSummary = gameSummary(targetGame.manifest);
  const targetFamilies = new Set((target.elements ?? []).map((el) => el.family).filter(Boolean));
  const targetFlowTypes = new Set(
    targetGame.flows.filter((f) => (target.flows ?? []).includes(f.id)).map(flowTypeOf)
  );
  const HIGH = [], MED = [], LOW = [];
  const results = [];
  for (const game of games) {
    const summary = gameSummary(game.manifest);
    const sameGame = game.gameId === targetGame.gameId;
    for (const s of game.screens) {
      if (sameGame && s.id === target.id) continue;
      const reasons = [];
      let high = false;
      // Flow 用途相同（高）
      if (!sameGame) {
        const sTypes = new Set(
          game.flows.filter((f) => (s.flows ?? []).includes(f.id)).map(flowTypeOf)
        );
        for (const t of targetFlowTypes) {
          if (sTypes.has(t)) { reasons.push(`相同 Flow 用途: ${t}`); high = true; }
        }
        // 游戏玩法相似（高）
        const sharedGameplay = summary.gameplay.filter((g) => targetSummary.gameplay.includes(g));
        if (sharedGameplay.length > 0) { reasons.push(`游戏玩法相似: ${sharedGameplay.join("/")}`); high = true; }
        // Element Family 相似（高）
        const sFamilies = new Set((s.elements ?? []).map((el) => el.family).filter(Boolean));
        const sharedFamilies = [...targetFamilies].filter((f) => sFamilies.has(f));
        if (sharedFamilies.length > 0) { reasons.push(`共享元素家族: ${sharedFamilies.join("/")}`); high = true; }
        // 输入方式（中）
        const sharedInput = summary.inputModes.filter((m) => targetSummary.inputModes.includes(m));
        if (sharedInput.length > 0) reasons.push(`输入方式相似: ${sharedInput.join("/")}`);
        // 渲染方式（中）
        const sharedRender = summary.renderers.filter((r) => targetSummary.renderers.includes(r));
        if (sharedRender.length > 0) reasons.push(`渲染方式相似: ${sharedRender.join("/")}`);
      } else {
        // 同游戏候选：只用结构相似维度，避免全屏因元数据相同而互推
        const sFamilies = new Set((s.elements ?? []).map((el) => el.family).filter(Boolean));
        const sharedFamilies = [...targetFamilies].filter((f) => sFamilies.has(f));
        if (sharedFamilies.length > 0) { reasons.push(`同游戏共享元素家族: ${sharedFamilies.join("/")}`); high = true; }
        const sTypes = new Set(
          game.flows.filter((f) => (s.flows ?? []).includes(f.id)).map(flowTypeOf)
        );
        for (const t of targetFlowTypes) {
          if (sTypes.has(t)) { reasons.push(`同游戏相同 Flow 用途: ${t}`); high = true; }
        }
      }
      // Screen type 相同（低）
      if (!sameGame && s.type && s.type === target.type) reasons.push(`相同 Screen 用途: ${s.type}`);

      const med = reasons.filter((r) => r.startsWith("输入") || r.startsWith("渲染")).length;
      if (reasons.length === 0) continue;
      if (!high && reasons.length - med < 2) continue; // 门槛：至少一个高优先维度，或 ≥2 个中低维度
      results.push({
        ref: `${game.gameId}/${s.id}`,
        name: s.name,
        matchReasons: reasons,
        _score: reasons.length,
      });
    }
  }
  results.sort((a, b) => b._score - a._score);
  return results.slice(0, 6).map(({ _score, ...rest }) => rest);
}

function getScreen(args, ctx) {
  const parsed = parseRef(args.screenRef);
  const game = loadGame(ctx.researchRoot, parsed.gameId);
  const screen = coreGetScreen(game, parsed.screenId);
  const { games } = loadAllGames(ctx.researchRoot);
  return {
    ref: `${game.gameId}/${screen.id}`,
    data: screen,
    relatedScreens: relatedScreens(screen, game, games),
    evidenceStatus: screenEvidenceStatus(screen),
  };
}

function getScreenAsset(args, ctx) {
  const filePath = resolveAssetRef(ctx.researchRoot, args.assetRef);
  const mime = mediaMime(filePath);
  const data = fs.readFileSync(filePath).toString("base64");
  return {
    image: { type: "image", data, mimeType: mime ?? "application/octet-stream" },
    meta: `assetRef=${args.assetRef} → ${path.basename(filePath)}（${mime}，${data.length} base64 字符）`,
  };
}

// 组三 · 流程研究 ----------------------------------------------------------

function listFlows(args, ctx) {
  const { games } = loadAllGames(ctx.researchRoot);
  const selected = args.gameId ? [loadGame(ctx.researchRoot, args.gameId)] : games;
  const items = [];
  const groups = new Map();
  for (const game of selected) {
    for (const f of game.flows) {
      if (args.flowType && flowTypeOf(f) !== args.flowType) continue;
      items.push({
        ref: `${game.gameId}/${f.id}`,
        gameId: game.gameId,
        flowId: f.id,
        name: f.name,
        flowType: flowTypeOf(f),
        status: f.status,
        screenCount: (f.screens ?? []).length,
      });
      const g = groups.get(flowTypeOf(f)) ?? { flowType: flowTypeOf(f), flowCount: 0, gameCount: new Set() };
      g.flowCount++;
      g.gameCount.add(game.gameId);
      groups.set(flowTypeOf(f), g);
    }
  }
  const out = paginate(items, { limit: args.limit ?? 50, offset: args.offset });
  const result = { ...out };
  if (!args.gameId) {
    result.groups = [...groups.values()]
      .map((g) => ({ flowType: g.flowType, flowCount: g.flowCount, gameCount: g.gameCount.size }))
      .sort((a, b) => b.flowCount - a.flowCount);
  }
  return result;
}

function getFlow(args, ctx) {
  const parsed = parseRef(args.flowRef);
  const game = loadGame(ctx.researchRoot, parsed.gameId);
  const flow = coreGetFlow(game, parsed.id);
  return {
    ref: `${game.gameId}/${flow.id}`,
    data: flow,
    memberScreens: flowMemberScreens(game, flow).map((s) => ({
      ref: `${game.gameId}/${s.id}`,
      screenId: s.id,
      name: s.name,
    })),
  };
}

function getFlowGames(args, ctx) {
  const { games } = loadAllGames(ctx.researchRoot);
  const items = [];
  for (const game of games) {
    const flows = game.flows.filter((f) => flowTypeOf(f) === args.flowType);
    if (flows.length === 0) continue;
    items.push({
      ref: game.gameId,
      gameId: game.gameId,
      flowCount: flows.length,
      flowRefs: flows.map((f) => `${game.gameId}/${f.id}`),
      evidenceStatus: gameEvidenceStatus(game),
    });
  }
  return { items, total: items.length };
}

// 组四 · 组件研究 ----------------------------------------------------------

function listUiElements(args, ctx) {
  const { games } = loadAllGames(ctx.researchRoot);
  const types = new Map();
  const families = new Map();
  let totalElements = 0;
  for (const game of games) {
    const seenType = new Map();
    const seenFamily = new Map();
    for (const s of game.screens) {
      for (const el of s.elements ?? []) {
        totalElements++;
        if (el.type) {
          const t = types.get(el.type) ?? { type: el.type, count: 0, _games: new Set() };
          t.count++;
          if (!seenType.has(el.type)) { t._games.add(game.gameId); seenType.set(el.type, 1); }
          types.set(el.type, t);
        }
        if (el.family) {
          const f = families.get(el.family) ?? { family: el.family, count: 0, _games: new Set() };
          f.count++;
          if (!seenFamily.has(el.family)) { f._games.add(game.gameId); seenFamily.set(el.family, 1); }
          families.set(el.family, f);
        }
      }
    }
  }
  const strip = (m) => [...m.values()].map(({ _games, ...rest }) => ({ ...rest, gameCount: _games.size }))
    .sort((a, b) => b.count - a.count);
  return { types: strip(types), families: strip(families), totalElements };
}

function getElementScreens(args, ctx) {
  const { games } = loadAllGames(ctx.researchRoot);
  const items = [];
  for (const game of games) {
    for (const s of game.screens) {
      const matched = (s.elements ?? []).filter(
        (el) => (args.family && el.family === args.family) || (args.type && el.type === args.type)
      );
      if (matched.length === 0) continue;
      items.push({
        ref: `${game.gameId}/${s.id}`,
        gameId: game.gameId,
        screenId: s.id,
        screenName: s.name,
        matchedElements: matched.map((el) => ({
          elementRef: `${game.gameId}/${s.id}/${el.id}`,
          elementId: el.id,
          name: el.name ?? null,
        })),
      });
    }
  }
  return { items, total: items.length };
}

// 组五 · 模式研究 ----------------------------------------------------------

function listPatterns(args, ctx) {
  const { games } = loadAllGames(ctx.researchRoot);
  let items = [];
  for (const game of games) {
    for (const p of game.patterns) {
      if (args.gameId && game.gameId !== args.gameId) continue;
      if (args.observationConfidence && p.observationConfidence !== args.observationConfidence) continue;
      items.push({
        ref: `${game.gameId}/${p.id}`,
        gameId: game.gameId,
        patternId: p.id,
        name: p.name,
        observationConfidence: p.observationConfidence,
        crossGameSupport: null, // P1-1：候选检索阶段不做已确认计数
      });
    }
  }
  return paginate(items, { limit: args.limit, offset: args.offset });
}

function getPattern(args, ctx) {
  const parsed = parseRef(args.patternRef);
  const game = loadGame(ctx.researchRoot, parsed.gameId);
  const pattern = coreGetPattern(game, parsed.id);
  // P1-1：MCP 只检索候选（共享 tag / 名称词元），是否同一设计规律由 Research Skill 判断
  const related = [];
  const nameTokens = pattern.name.toLowerCase().split(/\s+/).filter((t) => t.length > 1);
  const tags = new Set(pattern.tags ?? []);
  for (const other of loadAllGames(ctx.researchRoot).games) {
    for (const p of other.patterns) {
      if (other.gameId === game.gameId && p.id === pattern.id) continue;
      const reasons = [];
      for (const t of p.tags ?? []) {
        if (tags.has(t)) reasons.push(`shared-tag:${t}`);
      }
      const otherTokens = p.name.toLowerCase().split(/\s+/).filter((t) => t.length > 1);
      for (const t of otherTokens) {
        if (nameTokens.includes(t)) reasons.push(`name-token:${t}`);
      }
      if (reasons.length > 0) related.push({ ref: `${other.gameId}/${p.id}`, matchReasons: reasons });
    }
  }
  return {
    ref: `${game.gameId}/${pattern.id}`,
    data: pattern,
    related,
    crossGameSupport: null,
    generalizationConfidence: null,
  };
}

// 组六 · 研究收藏 ----------------------------------------------------------

function boardsDir(ctx) {
  return path.join(resolveStudioRoot(ctx.researchRoot), "game-design", "projects");
}

function listBoards(args, ctx) {
  const projectsDir = boardsDir(ctx);
  const items = [];
  if (fs.existsSync(projectsDir)) {
    for (const project of fs.readdirSync(projectsDir, { withFileTypes: true })) {
      if (!project.isDirectory()) continue;
      if (args.projectId && project.name !== args.projectId) continue;
      const boards = path.join(projectsDir, project.name, "research", "boards");
      if (!fs.existsSync(boards)) continue;
      for (const f of fs.readdirSync(boards).filter((x) => x.endsWith(".json"))) {
        try {
          const b = JSON.parse(fs.readFileSync(path.join(boards, f), "utf8"));
          items.push({
            ref: b.boardId ?? `${project.name}/${path.basename(f, ".json")}`,
            boardId: b.boardId ?? `${project.name}/${path.basename(f, ".json")}`,
            projectId: b.projectId ?? project.name,
            topic: b.topic ?? "",
            createdAt: b.createdAt ?? null,
            accessMethod: b.accessMethod ?? null,
            referenceCount: (b.references ?? []).length,
          });
        } catch {
          items.push({
            ref: `${project.name}/${path.basename(f, ".json")}`,
            boardId: `${project.name}/${path.basename(f, ".json")}`,
            projectId: project.name,
            topic: `(损坏的 board 文件: ${f})`,
            createdAt: null,
            accessMethod: null,
            referenceCount: 0,
          });
        }
      }
    }
  }
  return paginate(items, { limit: args.limit, offset: args.offset });
}

function getBoard(args, ctx) {
  const parsed = parseRef(args.boardId); // board ref: <projectId>/BOARD-NNN
  const file = path.join(boardsDir(ctx), parsed.gameId, "research", "boards", `${parsed.boardId}.json`);
  if (!fs.existsSync(file)) {
    // 列出可用 board 帮助定位
    const available = [];
    const projectsDir = boardsDir(ctx);
    if (fs.existsSync(projectsDir)) {
      for (const project of fs.readdirSync(projectsDir, { withFileTypes: true })) {
        if (!project.isDirectory()) continue;
        const boards = path.join(projectsDir, project.name, "research", "boards");
        if (fs.existsSync(boards)) {
          for (const f of fs.readdirSync(boards).filter((x) => x.endsWith(".json"))) {
            available.push(`${project.name}/${path.basename(f, ".json")}`);
          }
        }
      }
    }
    throw new Error(`board '${args.boardId}' 不存在。可用: ${available.join(", ") || "(尚无研究收藏)"}`);
  }
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  return { ref: args.boardId, data };
}

// ---------- 分发表 ----------

export const HANDLERS = {
  list_games: listGames,
  get_game: getGame,
  list_game_screens: listGameScreens,
  search_screens: searchScreens,
  get_screen: getScreen,
  get_screen_asset: getScreenAsset,
  list_flows: listFlows,
  get_flow: getFlow,
  get_flow_games: getFlowGames,
  list_ui_elements: listUiElements,
  get_element_screens: getElementScreens,
  list_patterns: listPatterns,
  get_pattern: getPattern,
  list_boards: listBoards,
  get_board: getBoard,
};

/** 工具调用入口：返回 { content, isError? }（MCP CallToolResult 形态） */
export function callTool(name, args, ctx) {
  const handler = HANDLERS[name];
  if (!handler) {
    throw new Error(`未知工具 '${name}'。可用: ${Object.keys(HANDLERS).sort().join(", ")}`);
  }
  const result = handler(args ?? {}, ctx);
  if (name === "get_screen_asset" && result?.image) {
    return {
      content: [
        result.image,
        { type: "text", text: result.meta },
      ],
    };
  }
  return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
}
