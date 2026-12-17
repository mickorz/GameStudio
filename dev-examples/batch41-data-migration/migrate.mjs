#!/usr/bin/env node
// Batch 4.1-B.1 三包数据迁移脚本（一次性，幂等可重跑）
// 内容：
//   1. manifest 补 classification/technology/interaction（v0.3 结构化元数据，M1）
//   2. flows.json 补 flowType（M2 标准分类）
//   3. screens.json 元素补 family/layer（M3 三层分类）
//   4. design.md 设计模式节 → design/patterns.json（M4/F2，24 条，evidence 逐条核对，
//      elements 用 SCR-NNN/ELM-NNN 局部引用）
// 原则：只新增字段，不修改/删除任何既有字段与原始证据（截图、actions.jsonl 不动）。
// 用法：node migrate.mjs [--check]（--check 只报告将做的变更，不写文件）
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../game-research");
const CHECK = process.argv.includes("--check");
const GAMES = ["antpixelpuzzle", "crispy-squishy-3d", "plop-toys"];
const read = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const write = (p, data, origRaw) => {
  if (CHECK) return;
  // 保持原文件格式：2 空格缩进；原文件以换行结尾则保留
  const nl = origRaw.endsWith("\n") ? "\n" : "";
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + nl);
};

// ---------- 1. manifest v0.3 元数据（事实依据：game.md + actions 操作类型分布） ----------
const MANIFEST_V3 = {
  antpixelpuzzle: {
    classification: { genre: ["puzzle", "casual"], gameplay: ["color-matching", "pixel-art", "level-progression"] },
    technology: { engine: "unknown", renderers: ["dom", "canvas2d"], platform: ["web"] },
    interaction: { inputModes: ["pointer-click"] },
  },
  "crispy-squishy-3d": {
    classification: { genre: ["casual", "simulation"], gameplay: ["creative-sandbox", "squishy-interaction"] },
    technology: { engine: "three.js", renderers: ["dom", "webgl"], platform: ["web"] },
    interaction: { inputModes: ["pointer-click", "pointer-drag", "pointer-hold"] },
  },
  "plop-toys": {
    classification: { genre: ["casual"], gameplay: ["squishy-interaction", "toy-collection", "zen-mode"] },
    technology: { engine: "unknown", renderers: ["dom", "canvas2d"], platform: ["web"] },
    interaction: { inputModes: ["pointer-click", "pointer-drag", "pointer-hold", "keyboard"] },
  },
};

// ---------- 2. flowType 映射（M2，按主要用途判定） ----------
const FLOW_TYPES = {
  antpixelpuzzle: { "FLOW-001": "level_selection", "FLOW-002": "game_entry", "FLOW-003": "interaction_feedback" },
  "crispy-squishy-3d": { "FLOW-001": "game_entry", "FLOW-002": "core_gameplay_loop", "FLOW-003": "navigation" },
  "plop-toys": { "FLOW-001": "navigation", "FLOW-002": "core_gameplay_loop", "FLOW-003": "settings", "FLOW-004": "custom" },
};

// ---------- 3. 元素 family/layer 映射（M3；62 个，键 SCR-NNN/ELM-NNN） ----------
const EL = {
  antpixelpuzzle: {
    "SCR-001/ELM-001": ["decoration", "dom_overlay"],
    "SCR-001/ELM-002": ["tutorial_hint", "dom_overlay"],
    "SCR-001/ELM-003": ["advertisement", "dom_overlay"],
    "SCR-001/ELM-004": ["decoration", "dom_overlay"],
    "SCR-001/ELM-005": ["primary_action", "dom_overlay"],
    "SCR-001/ELM-006": ["settings_control", "dom_overlay"],
    "SCR-001/ELM-007": ["progress_indicator", "dom_overlay"],
    "SCR-001/ELM-008": ["navigation", "dom_overlay"],
    "SCR-002/ELM-010": ["navigation", "dom_overlay"],
    "SCR-002/ELM-011": ["hud", "dom_overlay"],
    "SCR-002/ELM-012": ["progress_indicator", "dom_overlay"],
    "SCR-002/ELM-013": ["secondary_action", "dom_overlay"],
    "SCR-002/ELM-014": ["settings_control", "dom_overlay"],
    "SCR-002/ELM-015": ["settings_control", "dom_overlay"],
    "SCR-002/ELM-016": ["game_board", "canvas2d"],
    "SCR-002/ELM-017": ["game_board", "canvas2d"],
    "SCR-002/ELM-018": ["tutorial_hint", "dom_overlay"],
    "SCR-002/ELM-019": ["primary_action", "dom_overlay"],
    "SCR-002/ELM-020": ["navigation", "dom_overlay"],
    "SCR-003/ELM-030": ["navigation", "dom_overlay"],
    "SCR-003/ELM-031": ["secondary_action", "dom_overlay"],
    "SCR-003/ELM-032": ["settings_control", "dom_overlay"],
    "SCR-003/ELM-033": ["settings_control", "dom_overlay"],
    "SCR-003/ELM-034": ["primary_action", "dom_overlay"],
    "SCR-004/ELM-040": ["decoration", "dom_overlay"],
    "SCR-004/ELM-041": ["tutorial_hint", "dom_overlay"],
    "SCR-004/ELM-042": ["tutorial_hint", "dom_overlay"],
    "SCR-004/ELM-043": ["tutorial_hint", "dom_overlay"],
    "SCR-004/ELM-044": ["primary_action", "dom_overlay"],
  },
  "crispy-squishy-3d": {
    "SCR-001/ELM-001": ["decoration", "dom_overlay"],
    "SCR-001/ELM-002": ["settings_control", "dom_overlay"],
    "SCR-001/ELM-003": ["settings_control", "dom_overlay"],
    "SCR-001/ELM-004": ["tutorial_hint", "dom_overlay"],
    "SCR-001/ELM-005": ["tutorial_hint", "dom_overlay"],
    "SCR-001/ELM-006": ["primary_action", "dom_overlay"],
    "SCR-001/ELM-007": ["primary_action", "dom_overlay"],
    "SCR-001/ELM-008": ["primary_action", "dom_overlay"],
    "SCR-001/ELM-009": ["settings_control", "dom_overlay"],
    "SCR-001/ELM-010": ["navigation", "dom_overlay"],
  },
  "plop-toys": {
    "SCR-001/ELM-001": ["decoration", "dom_overlay"],
    "SCR-001/ELM-002": ["settings_control", "dom_overlay"],
    "SCR-001/ELM-003": ["settings_control", "dom_overlay"],
    "SCR-001/ELM-004": ["settings_control", "dom_overlay"],
    "SCR-001/ELM-005": ["progress_indicator", "dom_overlay"],
    "SCR-001/ELM-006": ["navigation", "dom_overlay"],
    "SCR-001/ELM-007": ["primary_action", "dom_overlay"],
    "SCR-001/ELM-008": ["game_board", "canvas2d"],
    "SCR-002/ELM-001": ["game_board", "canvas2d"],
    "SCR-002/ELM-002": ["tutorial_hint", "dom_overlay"],
    "SCR-002/ELM-003": ["navigation", "dom_overlay"],
    "SCR-002/ELM-004": ["progress_indicator", "dom_overlay"],
    "SCR-003/ELM-001": ["game_board", "canvas2d"],
    "SCR-003/ELM-002": ["tutorial_hint", "dom_overlay"],
    "SCR-003/ELM-003": ["navigation", "dom_overlay"],
    "SCR-004/ELM-001": ["game_board", "canvas2d"],
    "SCR-004/ELM-002": ["navigation", "dom_overlay"],
    "SCR-005/ELM-001": ["game_board", "canvas2d"],
    "SCR-005/ELM-002": ["tutorial_hint", "dom_overlay"],
    "SCR-005/ELM-003": ["navigation", "dom_overlay"],
    "SCR-006/ELM-001": ["game_board", "canvas2d"],
    "SCR-006/ELM-002": ["tutorial_hint", "dom_overlay"],
    "SCR-006/ELM-003": ["navigation", "dom_overlay"],
  },
};

// ---------- 4. patterns.json（M4/F2；observation=事实 / interpretation=解读 分离） ----------
const PATTERNS = {
  antpixelpuzzle: [
    {
      id: "PAT-001", name: "背景叙事",
      observation: "页面深棕背景对应地下蚁穴，顶部横幅沙地带对应地面世界，配色本身表达世界观。",
      interpretation: "背景色承担叙事功能，玩家无需文字即可感知场景转换。",
      evidence: { screens: ["SCR-001", "SCR-002"], elements: ["SCR-001/ELM-004"] },
      observationConfidence: "high", tags: ["theme", "visual-language"],
    },
    {
      id: "PAT-002", name: "装饰即教程",
      observation: "首页蚂蚁扛方块行军横幅动画直观演示了『搬运方块』的核心机制，零文字成本。",
      interpretation: "用装饰性动画承担新手第一课，比说明文案更低的认知负担。",
      evidence: { screens: ["SCR-001"], elements: ["SCR-001/ELM-004"] },
      observationConfidence: "high", tags: ["onboarding", "animation"],
    },
    {
      id: "PAT-003", name: "颜色即功能",
      observation: "数字盒子颜色 = 蚂蚁颜色 = 像素画目标色，三者颜色一致（DOM 实测）。",
      interpretation: "颜色承担玩法识别功能，三重绑定把『放哪种蚂蚁』的决策压缩为颜色匹配。",
      evidence: { screens: ["SCR-002", "SCR-003"], elements: ["SCR-002/ELM-019", "SCR-003/ELM-034"] },
      observationConfidence: "high", tags: ["color-coding", "core-mechanic"],
    },
    {
      id: "PAT-004", name: "教学弹窗范式",
      observation: "新机制教学为固定结构：NEW MECHANIC eyebrow + 像素标题 + SVG 图示 + 强制确认按钮，多步序列逐步引入机制。",
      interpretation: "强制阅读的教学序列保证机制理解，唯一出口防止跳过。",
      evidence: { screens: ["SCR-004"], elements: ["SCR-004/ELM-040", "SCR-004/ELM-041", "SCR-004/ELM-042", "SCR-004/ELM-044"] },
      observationConfidence: "high", tags: ["tutorial", "modal"],
    },
    {
      id: "PAT-005", name: "图示极简原则",
      observation: "教学 SVG 图示仅包含『两个盒子 + 一条折线』，用方块/圆点端子区分连接端语义。",
      interpretation: "机制图示只保留理解所需的最小元素，装饰信息清零。",
      evidence: { screens: ["SCR-004"], elements: ["SCR-004/ELM-042"] },
      observationConfidence: "high", tags: ["tutorial", "svg"],
    },
    {
      id: "PAT-006", name: "新手引导气泡",
      observation: "玩法屏首次进入出现引导气泡，橙色高亮关键词（『最前排』『同色』）并带指向箭头。",
      interpretation: "关键词高亮 + 空间指向的组合以低成本完成首次操作引导。",
      evidence: { screens: ["SCR-002"], elements: ["SCR-002/ELM-018"] },
      observationConfidence: "high", tags: ["onboarding", "bubble"],
    },
    {
      id: "PAT-007", name: "运营范式",
      observation: "首页同时呈现每日一关期数制（第 48 期）、全局星级进度（0/2520★）、章节制关卡（840 关）与微信扫码引流。",
      interpretation: "成熟的休闲游戏留存组合：每日回访 + 长期目标 + 章节推进 + 私域引流。",
      evidence: { screens: ["SCR-001"], elements: ["SCR-001/ELM-003", "SCR-001/ELM-005", "SCR-001/ELM-007", "SCR-001/ELM-008"] },
      observationConfidence: "high", tags: ["retention", "meta"],
    },
    {
      id: "PAT-008", name: "可改进点：LOCKED 无解锁引导",
      observation: "LOCKED 关卡卡片 disabled 压暗，但无任何点击引导（无『完成 NO.01 解锁』类提示）。",
      interpretation: "禁用态缺失解锁路径说明是转化引导缺口；自己的设计应在 disabled 态附解锁条件。",
      evidence: { screens: ["SCR-001"], elements: ["SCR-001/ELM-008"] },
      observationConfidence: "high", tags: ["improvement", "disabled-state"],
    },
  ],
  "crispy-squishy-3d": [
    {
      id: "PAT-001", name: "统计面板即状态可视化",
      observation: "玩法屏常驻四项实时数值：脆壳破损% / 塑性形变% / 脱壳片 / 咔嚓次数，随交互即时变化。",
      interpretation: "数值面板既是玩法反馈也是状态权威来源——统计面板是游戏状态的投影而非独立动画。",
      evidence: { screens: ["SCR-002"] },
      observationConfidence: "high", tags: ["hud", "state-feedback"],
    },
    {
      id: "PAT-002", name: "工具栏动词化交互",
      observation: "工具栏按钮为动词：揉捏 / 戳压 / 夹捏 / 轻敲，每个按钮对应一种 pointer 交互模式。",
      interpretation: "把『手感』拆解为可选择动词，操作语义直接可见。",
      evidence: { screens: ["SCR-002"] },
      observationConfidence: "high", tags: ["toolbar", "interaction"],
    },
    {
      id: "PAT-003", name: "手感预设系统",
      observation: "提供 5 种手感预设（揉面团 / 慢回弹 / 超软水感 / 黏糯拉丝 / 高弹果冻），作为物理参数包整体切换；入口文案『直接开捏（挑经典手感）』可见，5 种清单未逐项交互验证。",
      interpretation: "物理参数打包为可命名预设，同一模型切换反馈风格，降低表达成本。",
      evidence: { screens: ["SCR-001"] },
      observationConfidence: "medium", tags: ["preset", "physics"],
    },
    {
      id: "PAT-004", name: "工坊流程分步导航",
      observation: "从头制作入口进入配方→灌模→封蜡→开捏四步流程；首页提供『直接开捏』按钮可跳过前三步直达第 4 步。",
      interpretation: "分步导航与跳步入口并存：新手走全流程，熟客直达玩法。",
      evidence: { screens: ["SCR-001"], elements: ["SCR-001/ELM-006", "SCR-001/ELM-007"] },
      observationConfidence: "high", tags: ["flow", "navigation"],
    },
    {
      id: "PAT-005", name: "渐进破坏模型",
      observation: "交互实测：壳碎而芯不变形（脆壳吸收压力逐步崩裂），破损率与咔嚓音效次数强相关（约 7 次咔嚓/片）。",
      interpretation: "破坏分层的物理反馈让『解压』有可感知的进度尺度，音效计数即隐藏进度条。",
      evidence: { screens: ["SCR-002"] },
      observationConfidence: "high", tags: ["physics", "feedback"],
    },
    {
      id: "PAT-006", name: "场景主题即环境皮肤",
      observation: "场景切换提供 5 种主题（胡桃工坊 / 静谧星夜 / 抹茶茶室 / 甜品奶油 / 极简石台），只换环境不影响玩法。",
      interpretation: "主题与玩法解耦：皮肤系统不影响物理参数，扩展成本低。",
      evidence: { screens: ["SCR-001"], elements: ["SCR-001/ELM-002", "SCR-001/ELM-009"] },
      observationConfidence: "high", tags: ["theme", "customization"],
    },
    {
      id: "PAT-007", name: "恢复机制显性化",
      observation: "玩法屏工具栏常驻『探回复原（青色）』与『新脆壳』按钮，破坏类玩法的恢复操作始终可达。",
      interpretation: "破坏—恢复成对出现：允许破坏的同时保证恢复路径永远可见，避免不可逆挫败。",
      evidence: { screens: ["SCR-002"] },
      observationConfidence: "high", tags: ["recovery", "toolbar"],
    },
    {
      id: "PAT-008", name: "多指支持预期",
      observation: "界面提示『多指自由揉捏』宣称多点触控支持；本次采集为单指操作，多指行为未实测。",
      interpretation: "解压品类需承诺多点触控预期；实现时应验证多 pointer 事件并发处理。",
      evidence: { screens: ["SCR-002"] },
      observationConfidence: "medium", tags: ["touch", "pointer"],
    },
  ],
  "plop-toys": [
    {
      id: "PAT-001", name: "一环八格的进度隐喻",
      observation: "所有玩具统一 8 格进度环；完成一环 = 升一级 = 解锁下一玩具。进度组件仅 3 元素（星标 + 数字 + 轨道）。",
      interpretation: "全局统一进度隐喻让『玩任何一个玩具都在推进同一目标』，组件极简。",
      evidence: { screens: ["SCR-001", "SCR-002", "SCR-003"], elements: ["SCR-001/ELM-005", "SCR-002/ELM-004"] },
      observationConfidence: "high", tags: ["progress", "gamification"],
    },
    {
      id: "PAT-002", name: "门控即引导",
      observation: "锁定玩具显示锁标；点击后弹出『After <上一玩具>』的 discovery 提示而非灰态禁用。",
      interpretation: "用提示传达解锁路径而非静默禁用——门控本身成为引导（对比蚂蚁搬画 LOCKED 无引导缺陷）。",
      evidence: { screens: ["SCR-001"], elements: ["SCR-001/ELM-006", "SCR-001/ELM-007"] },
      observationConfidence: "high", tags: ["gating", "onboarding"],
    },
    {
      id: "PAT-003", name: "lap 完成窗口的切换自由",
      observation: "升级瞬间出现『Finish the lap to play any toy』提示，放行手动切换玩具。",
      interpretation: "把门控规则写进文案（机制说明式文案），玩家在限制窗口内仍有选择权。",
      evidence: { screens: ["SCR-001", "SCR-002"], elements: ["SCR-001/ELM-006"] },
      observationConfidence: "high", tags: ["gating", "copy-as-mechanics"],
    },
    {
      id: "PAT-004", name: "终局仪式感",
      observation: "L5 Garden 为独立玩法（拉环音乐盒），进入前弹说明模态，进入后锁定不可切出。",
      interpretation: "终点模式与过程模式做明显区分（独立玩法 + 仪式化入口），奖励终点感。",
      evidence: { screens: ["SCR-006"], elements: ["SCR-006/ELM-001", "SCR-006/ELM-002"] },
      observationConfidence: "high", tags: ["endgame", "modal"],
    },
    {
      id: "PAT-005", name: "专注模式的克制",
      observation: "Focus（zen）模式隐藏全部 UI，仅保留放大的玩具本体。",
      interpretation: "解压品类的核心体验保护：沉浸时刻删除一切非必要界面。",
      evidence: { screens: ["SCR-001"], elements: ["SCR-001/ELM-004", "SCR-001/ELM-008"] },
      observationConfidence: "high", tags: ["zen", "minimal-ui"],
    },
    {
      id: "PAT-006", name: "触觉化阴影",
      observation: "按钮统一 inset 顶部白高光 + 底部落影双层阴影，按压时明暗反转，拟物按压一致贯穿全站。",
      interpretation: "双层光影让平面按钮获得可按压的触觉暗示，全站一致的物理隐喻。",
      evidence: { screens: ["SCR-001"], elements: ["SCR-001/ELM-002", "SCR-001/ELM-003", "SCR-001/ELM-007"] },
      observationConfidence: "high", tags: ["skeuomorphic", "button-style"],
    },
    {
      id: "PAT-007", name: "同一 HUD 五种玩法",
      observation: "托盘 / 进度 / 工具三组 HUD 跨 5 种玩具复用；切换玩具只换 stage 主体与 hint 文案。",
      interpretation: "外壳不变、内核替换：学习一次即通全部玩法，切换成本极低。",
      evidence: {
        screens: ["SCR-001", "SCR-002", "SCR-003", "SCR-004", "SCR-005"],
        elements: ["SCR-001/ELM-005", "SCR-001/ELM-006", "SCR-002/ELM-003", "SCR-003/ELM-003", "SCR-004/ELM-002", "SCR-005/ELM-003"],
      },
      observationConfidence: "high", tags: ["hud-reuse", "consistency"],
    },
    {
      id: "PAT-008", name: "可改进点：自动切换跳过玩具",
      observation: "升级自动切换会跳过部分玩具（Jelly 被跳过，需在 lap 窗口手动抢切）；自动切换的目标规则不透明。",
      interpretation: "自动推进与自由探索冲突时应显式声明目标规则，否则玩家容易错过玩法。",
      evidence: { screens: ["SCR-001", "SCR-002"], elements: ["SCR-001/ELM-006", "SCR-001/ELM-007"] },
      observationConfidence: "high", tags: ["improvement", "auto-switch"],
    },
  ],
};

// ---------- 执行 ----------
let stats = { manifest: 0, flows: 0, elements: 0, patterns: 0 };
for (const game of GAMES) {
  const dir = path.join(ROOT, game);

  // 1. manifest
  const mPath = path.join(dir, "manifest.json");
  let mRaw = fs.readFileSync(mPath, "utf8");
  const manifest = JSON.parse(mRaw);
  const v3 = MANIFEST_V3[game];
  const mNew = {};
  for (const [k, v] of Object.entries(manifest)) {
    mNew[k] = v;
    if (k === "environment") {
      mNew.classification = v3.classification;
      mNew.technology = v3.technology;
      mNew.interaction = v3.interaction;
    }
  }
  if (!mNew.classification) { // environment 不存在时追加到末尾
    Object.assign(mNew, { classification: v3.classification, technology: v3.technology, interaction: v3.interaction });
  }
  if (!CHECK) write(mPath, mNew, mRaw);
  stats.manifest++;

  // 2. flows flowType
  const fPath = path.join(dir, "flows", "flows.json");
  let fRaw = fs.readFileSync(fPath, "utf8");
  const flows = JSON.parse(fRaw);
  for (const f of flows) {
    const t = FLOW_TYPES[game][f.id];
    if (!t) throw new Error(`${game} ${f.id} 无 flowType 映射`);
    f.flowType = t;
    stats.flows++;
  }
  if (!CHECK) write(fPath, flows, fRaw);

  // 3. elements family/layer
  const sPath = path.join(dir, "screens", "screens.json");
  let sRaw = fs.readFileSync(sPath, "utf8");
  const screens = JSON.parse(sRaw);
  const missing = [];
  for (const s of screens) {
    for (const el of s.elements ?? []) {
      const key = `${s.id}/${el.id}`;
      const fl = EL[game][key];
      if (!fl) { missing.push(key); continue; }
      el.family = fl[0];
      el.layer = fl[1];
      stats.elements++;
    }
  }
  if (missing.length > 0) throw new Error(`${game} 元素缺少映射: ${missing.join(", ")}`);
  if (!CHECK) write(sPath, screens, sRaw);

  // 4. patterns.json（已存在则跳过，幂等）
  const pPath = path.join(dir, "design", "patterns.json");
  if (fs.existsSync(pPath)) {
    console.log(`[${game}] patterns.json 已存在，跳过`);
  } else {
    if (!CHECK) fs.writeFileSync(pPath, JSON.stringify(PATTERNS[game], null, 2) + "\n");
    stats.patterns += PATTERNS[game].length;
  }
  console.log(`[${game}] ${CHECK ? "检查" : "迁移"}完成: manifest v0.3 / ${flows.length} flowType / ${stats.elements} 元素累计 / patterns ${PATTERNS[game].length} 条`);
}

console.log(`${CHECK ? "[check] 预计" : "完成"}: manifest ${stats.manifest} 包 / flowType ${stats.flows} / elements ${stats.elements} / patterns ${stats.patterns} 条`);
