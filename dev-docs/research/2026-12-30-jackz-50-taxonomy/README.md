# 50 款 TapTap Play 游戏玩法分类（36 大类体系）

> 日期：2026-12-30
> 输入：`thirdparties/Jack-Z-TapTap-Play-Games`（commit `43ba3ce`，MIT 代码）50 款游戏 README
> 分类工具：`.pi/skills/play-compass/`（36 大类 × 8 机制）
> 数据：`classifications/（50 个 JSON）`（50 条）
> 汇总：`catalog.md`（按大类统计 + 清单）

## 一、结论先说

1. **50 款里只有 2 套模板，不是技术限制，而是许可筛选**：10 款 Three.js 游戏全部
   `npm install && npm run build` 成功（见下方「模板」）；先挑的 2 套是
   **无第三方素材/授权最干净**（run-in-2046、breakline）。其余 8 套需要逐项审计素材授权
   （CC-BY、VRM、未署名音频/贴图），确认后可以继续出模板。
2. 分类结果覆盖 **21 / 36 个大类**；缺口 15 类（塔防、战棋、卡牌、自走棋之外的
   RTS/桌游/消除/模拟经营/角色养成/放置/恐怖/社交合作等）是**玩法与模板的空白区**，
   比继续加动作/跑酷类模板更有差异化价值。
3. 分类为 **AI 初判（reviewed=false）**，依据上游 README 副标题与玩法段落，未逐款实机；
   低置信项（halo-herd、kilncurve、rinse-it-clean、pelican-pedal、mobile-euro-truck、
   zero-toss）需人工复核后再用于决策。

## 二、大类分布（主类）

| 大类 | 数量 | 代表 |
| --- | --- | --- |
| 休闲益智 | 5 | 琥珀关、电器装配、清洗模拟… |
| 竞速 | 5 | 重庆夜骑、计时拉力、山野狂飙… |
| 物理 | 5 | 杠杆平衡、弹射连击、双钳接物… |
| 平台跳跃 | 4 | 齿轮飞渡、滑轨快递、重返银河… |
| 剧情推理 | 4 | 空车、夜班悬疑、公路怪谈… |
| 空间解谜 | 4 | 一笔铺轨、光路交换、空间投影… |
| 跑酷 | 3 | 跑酷2046、飞越陆家嘴、小奶猫下高架 |
| 动作 | 3 | 蚀痕、小小破坏王、连斩拆解 |
| 音游 / 生存建造 / 多人竞技 / 体育 | 各 2 | — |
| 其余 9 类 | 各 1 | 种田、沙盒、时间操控、自走棋、格斗、逻辑解谜、射击、肉鸽、城市自动化 |

**未覆盖的 15 类**（可作为下一批模板/玩法方向）：
割草、潜行、消除合成、塔防、战棋、即时战略、卡牌、桌游博弈、探索冒险、搜打撤、
模拟经营、角色养成、放置挂机、恐怖、社交合作。

## 三、模板视角：许可分级

全部 50 款代码 MIT；**素材另按各自授权**（上游根 README 明确）。Three.js 10 款构建状态：

| 分组 | 游戏 | 说明 |
| --- | --- | --- |
| 已模板化（许可最干净） | run-in-2046、breakline | 无第三方素材 / 仅原创 SVG + 程序化场景（breakline 有 3 张未署名 webp 贴图待核） |
| 可构建，需署名 | kitten-on-the-overpass（CC-BY 模型）、eclipse-scar / lu-bu（第三方音频）、coco / peters / rinse（CREDITS） | 需按各自 LICENSES/CREDITS 补署名与授权审查 |
| 谨慎 | ride-to-the-end（VRM 角色许可） | 二次分发限制需逐条核对 |

其余 40 款（非 Three.js）多为 2D/Canvas/DOM 小游戏，同样 MIT 代码；若要模板化，
需按同一流程补充 `manifest / requirements / ai / preview / tests` 并审计素材。

## 四、方法（目录级，可复用）

```bash
# 1. 扫描目录（单个游戏 / 多游戏目录 / <目录>/games/*）
node .pi/skills/play-compass/scripts/scan-games.mjs <目录> --out <out>/games-manifest.json

# 2. 查分类体系，逐条读证据后写 <out>/classifications/<gameId>.json
node .pi/skills/play-compass/scripts/taxonomy.mjs list
node .pi/skills/play-compass/scripts/taxonomy.mjs search 摆荡

# 3. 校验与汇总
node .pi/skills/play-compass/scripts/taxonomy.mjs validate <out>/classifications/*.json
node .pi/skills/play-compass/scripts/taxonomy.mjs catalog <out>/classifications > <out>/catalog.md
```

## 五、复核清单（下一步）

- [ ] 6 个低置信项人工复核（是否多人、机制近似归类是否接受）
- [ ] 50 条逐款对照实机/视频升级置信度（当前以 README 为准）
- [ ] 选 5 类缺口（建议：卡牌、塔防、战棋、模拟经营、潜行）做玩法调研与模板可行性评估
- [ ] 对可构建的 8 款 Three.js 游戏补素材授权审计，决定是否出第三批模板

## 引用

- 分类来源：Obsidian《游戏分类》剪藏（36 大类 288 玩法，X @2h3PPH12VFtmet5）
- Skill：`.pi/skills/play-compass/`
- 上游仓库：https://github.com/JackZH26/Jack-Z-TapTap-Play-Games
