// 游戏玩法分类体系（36 大类 × 8 玩法机制）
// 来源：Obsidian 剪藏《36 个大类、288 种游戏玩法》（X @2h3PPH12VFtmet5, 2026-12-29）
// 本文件是分类数据的唯一事实源；references/taxonomy.md 由它生成，脚本/校验统一引用这里。

export const TAXONOMY = [
  {
    id: "platformer",
    name: "平台跳跃",
    mechanics: ["踩头弹跳", "蹬墙跳", "二段跳", "蓄力跳", "滑翔", "攀爬", "移动平台", "重力反转"],
  },
  {
    id: "parkour",
    name: "跑酷",
    mechanics: ["左右换道", "滑铲", "贴墙跑", "钩索摆荡", "追逐", "逃亡", "踩点加速", "连续收集"],
  },
  {
    id: "physics",
    name: "物理",
    mechanics: ["抛物线射击", "弹射", "堆叠", "平衡", "切绳子", "磁力吸附", "搭桥", "惯性控制"],
  },
  {
    id: "action",
    name: "动作",
    mechanics: ["连招", "蓄力破防", "精准格挡", "极限闪避", "浮空追击", "背刺", "反击", "部位破坏"],
  },
  {
    id: "fighting",
    name: "格斗",
    mechanics: ["投技", "拆投", "压起身", "墙角压制", "浮空连段", "换人援护", "场外淘汰", "架势切换"],
  },
  {
    id: "shooter",
    name: "射击",
    mechanics: ["预判射击", "掩体", "狙击", "跳弹", "穿透", "擦弹", "吸收子弹", "弹幕拦截"],
  },
  {
    id: "musou",
    name: "割草",
    mechanics: ["聚怪", "自动攻击", "经验拾取", "技能三选一", "武器进化", "护送", "限时清场", "怪潮"],
  },
  {
    id: "stealth",
    name: "潜行",
    mechanics: ["视野躲避", "声音诱敌", "身份伪装", "隐藏踪迹", "断电", "巡逻躲避", "偷窃", "逃脱"],
  },
  {
    id: "racing",
    name: "竞速",
    mechanics: ["漂移", "尾流超车", "氮气加速", "抄近道", "计时赛", "幽灵车", "接力赛", "碰撞淘汰"],
  },
  {
    id: "sports",
    name: "体育",
    mechanics: ["足球", "篮球", "网球", "棒球", "台球", "高尔夫", "滑板", "射箭"],
  },
  {
    id: "rhythm",
    name: "音游",
    mechanics: ["节奏点击", "长按", "滑动", "双手交替", "记忆复奏", "听音辨位", "节奏战斗", "音乐合成"],
  },
  {
    id: "match3",
    name: "消除合成",
    mechanics: ["三消", "连线消除", "同色消除", "俄罗斯方块式消行", "泡泡射击", "碰撞合成", "滑动叠数", "三合一"],
  },
  {
    id: "spatial-puzzle",
    name: "空间解谜",
    mechanics: ["推箱子", "旋转管道", "拼图", "镜面反射", "折纸", "视觉错位", "一笔画", "华容道"],
  },
  {
    id: "logic-puzzle",
    name: "逻辑解谜",
    mechanics: ["数独", "扫雷", "数织", "真假话推理", "猜词", "拆字", "接龙", "密码破解"],
  },
  {
    id: "casual-puzzle",
    name: "休闲益智",
    mechanics: ["找茬", "隐藏物品", "记忆翻牌", "分类", "倒水分色", "收纳", "拆装", "影子配对"],
  },
  {
    id: "time-manipulation",
    name: "时间操控",
    mechanics: ["时间回溯", "分身协作", "时间暂停", "动作回放", "昼夜切换", "规则修改", "能力交换", "平行世界"],
  },
  {
    id: "tower-defense",
    name: "塔防",
    mechanics: ["固定炮塔", "自由布防", "陷阱连锁", "元素组合", "波次升级", "英雄塔防", "移动炮塔", "逆向塔防"],
  },
  {
    id: "tactics",
    name: "战棋",
    mechanics: ["走格子", "行动点", "高地优势", "侧翼夹击", "行动预判", "地形击杀", "警戒反击", "同步回合"],
  },
  {
    id: "rts",
    name: "即时战略",
    mechanics: ["资源采集", "工人分配", "战争迷雾", "据点争夺", "兵种克制", "分兵骚扰", "切断补给", "编队集火"],
  },
  {
    id: "card",
    name: "卡牌",
    mechanics: ["抽牌", "费用管理", "弃牌流", "卡牌连锁", "牌组精简", "手牌保留", "墓地回收", "轮抽构筑"],
  },
  {
    id: "auto-chess",
    name: "自走棋",
    mechanics: ["刷新商店", "利息", "合成升星", "阵营羁绊", "阵容站位", "装备搭配", "侦察对手", "共享卡池"],
  },
  {
    id: "board-game",
    name: "桌游博弈",
    mechanics: ["骰子", "拍卖", "秘密下注", "风险决策", "工人放置", "板块拼接", "区域控制", "资源交易"],
  },
  {
    id: "exploration",
    name: "探索冒险",
    mechanics: ["地图开荒", "足迹追踪", "捷径解锁", "能力解锁", "寻宝", "攀登", "图鉴收集", "航海探索"],
  },
  {
    id: "survival-building",
    name: "生存建造",
    mechanics: ["砍树挖矿", "工具制作", "基地建造", "饥饿管理", "温度管理", "水源净化", "装备维修", "昼夜求生"],
  },
  {
    id: "extraction",
    name: "搜打撤",
    mechanics: ["装备入场", "物资搜刮", "背包管理", "空投争夺", "听声辨位", "撤离决策", "呼叫救援", "基地升级"],
  },
  {
    id: "management",
    name: "模拟经营",
    mechanics: ["采购定价", "员工招聘", "订单制作", "排队管理", "装修扩店", "顾客满意度", "库存管理", "低买高卖"],
  },
  {
    id: "city-automation",
    name: "城市与自动化",
    mechanics: ["道路规划", "城市分区", "水电系统", "交通调度", "传送带", "流水线", "仓储物流", "资源循环"],
  },
  {
    id: "farming-life",
    name: "种田生活",
    mechanics: ["种植", "灌溉", "土地改良", "杂交", "养殖", "钓鱼", "赶海", "烹饪"],
  },
  {
    id: "character-growth",
    name: "角色养成",
    mechanics: ["属性加点", "技能树", "转职", "装备词条", "宠物捕捉", "训练", "进化", "好感度"],
  },
  {
    id: "idle",
    name: "放置挂机",
    mechanics: ["点击生产", "自动积累", "离线收益", "倍率叠加", "自动购买", "资源兑换", "转生", "限时冲榜"],
  },
  {
    id: "roguelike",
    name: "肉鸽",
    mechanics: ["随机地图", "路线选择", "随机奖励", "遗物组合", "诅咒", "篝火休整", "随机商店", "死亡重开"],
  },
  {
    id: "narrative-mystery",
    name: "剧情推理",
    mechanics: ["分支对话", "举证", "口供对照", "时间线还原", "碎片叙事", "多视角", "道德选择", "多周目"],
  },
  {
    id: "horror",
    name: "恐怖",
    mechanics: ["电量管理", "听声辨位", "屏息躲藏", "异常发现", "场景变化", "精神值", "怪物诱导", "封门逃生"],
  },
  {
    id: "multiplayer-competitive",
    name: "多人竞技",
    mechanics: ["夺旗", "占点", "推车", "爆破", "非对称追逃", "吃鸡", "抢尾巴", "团队资源争夺"],
  },
  {
    id: "social-coop",
    name: "社交合作",
    mechanics: ["双人机关", "信息差解谜", "协作驾驶", "搬运", "你画我猜", "隐藏身份", "卧底", "结盟背叛"],
  },
  {
    id: "sandbox-creation",
    name: "沙盒创造",
    mechanics: ["自由建造", "地形改造", "载具拼装", "逻辑电路", "机关设计", "关卡编辑", "生态模拟", "自定义挑战"],
  },
];

export const CATEGORY_BY_ID = new Map(TAXONOMY.map((c) => [c.id, c]));
export const ALL_CATEGORY_IDS = TAXONOMY.map((c) => c.id);
export const CONFIDENCE = ["high", "medium", "low"];

/** 模糊搜索：匹配大类名/ID/机制名，返回 [{category, matched}] */
export function searchTaxonomy(keyword) {
  const kw = String(keyword || "").trim();
  if (!kw) return [];
  const out = [];
  for (const c of TAXONOMY) {
    const matched = [];
    if (c.name.includes(kw) || c.id.includes(kw)) matched.push(c.name);
    for (const m of c.mechanics) if (m.includes(kw)) matched.push(m);
    if (matched.length) out.push({ category: c, matched });
  }
  return out;
}
