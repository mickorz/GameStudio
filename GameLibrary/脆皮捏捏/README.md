# 脆皮捏捏 3D

30 秒竖屏 H5 解压休闲小游戏 Demo。Three.js + TypeScript + Vite。

## 快速开始

```bash
npm install
npm run dev      # 开发服务器 http://localhost:5170
npm run build    # 类型检查 + 生产构建
```

## 目录结构

```
├── index.html                 页面入口（竖屏容器 + HUD + 开始/结算面板）
├── src/
│   ├── main.ts                启动入口 + UI 装配
│   ├── core/                  引擎层
│   │   ├── Game.ts            主循环、渲染器、音频解锁、输入接线
│   │   ├── Scene.ts           相机、灯光、地面
│   │   └── InputManager.ts    Pointer Events + Raycaster 拾取（支持递归）
│   ├── squishy/               捏捏玩法层
│   │   ├── SquishyConfig.ts   配置类型定义
│   │   ├── SquishyObject.ts   组合体（内芯+外壳+爆浆+音效+震动）
│   │   ├── SoftDeformer.ts    软体形变（单点弹簧 + 纯函数位移场）
   │   ├── ShellFracture.ts    Voronoi 球面贴片外壳 + 受力脱离
│   │   ├── FragmentPhysics.ts 碎片物理（重力/弹跳/淡出）+ InstancedMesh 碎屑池
│   │   └── FillingSystem.ts   爆浆液滴（飞行 + 落地摊平）
│   ├── audio/
│   │   └── ASMRAudioSystem.ts ASMR 音效（Web Audio 程序化合成，无需素材）
│   └── gameplay/
│       ├── GameSession.ts     30 秒局管理（计时/计分/切换/结算/震动）
│       └── ObjectSpawner.ts   配置加载与物体组装
├── public/configs/squishies/  物体 JSON 配置（index.json 定义顺序）
├── scripts/selfcheck.ts       核心逻辑自检（npm run check）
└── tools/fracture-generator/  [待建] 独立切割工具（如需离线预生成）
```

## 全部阶段已完成

| 阶段 | 内容 | 状态 |
|------|------|------|
| P0 | 场景与占位物体 | 完成 |
| P1 | 软体形变（按压凹陷+膨胀+慢回弹） | 完成 |
| P2 | Voronoi 外壳碎裂 + 碎片物理 | 完成 |
| P3 | ASMR 音效（合成音，与碎裂同步） | 完成 |
| P4 | 爆浆（液滴飞行+落地摊平） | 完成 |
| P5 | 五种物体配置化（JSON 驱动） | 完成 |
| P6 | 30 秒游戏闭环（计时/切换/结算/震动） | 完成 |

## 变更配置即新增物体

在 `public/configs/squishies/` 新增 JSON，并更新 `index.json` 顺序即可。

## V0.2 程序化资产（Batch 1~3 完成）

- 程序化建模：lathe 轮廓 warp（五种物体）+ 苹果果柄叶片 + 草莓籽冠
- 程序化材质：CanvasTexture 表皮斑点渐变 + 蜡质 clearcoat + 断面蜡色
- 实体脆皮：Voronoi 贴片网格增厚（外表面/内表面/断面材质组），碎片可见真实断面
- 全部程序化生成，零外部资产依赖

## V0.2.1 体验收口（当前）

- 体验指标：首次碎片脱落 ~0.4s、单物体捏碎 ~3s（逻辑时间，60fps 设备）、30 秒局异常 0 次
- 性能：update 68.5ms → 14ms（音效按帧聚合 + 接缝 attribute 缓存 + followDisplacement 距离剪枝）
- Debug Studio：?debug=1 启用 lil-gui 实时调参（软体/裂纹/材质/音频），支持导出 JSON 预设
- 已知限制：headless 测试环境 rAF 节流，帧率数据不代表真机；真机验收待 P5

## 当前状态

MVP 全部六个阶段已实现并在桌面与移动端竖屏（390x844 触摸模拟）验证：
按压形变、碎裂脱落、露芯、音效同步、爆浆摊平、自动切换、计分结算均可运行。
真实录制音频素材与 GLB 模型资产尚未接入（现为程序化合成音效与参数化几何）。
