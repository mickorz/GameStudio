#!/usr/bin/env node
// style-align-check.mts — GameLamma 与 appllama 归档样式对齐检查（每阶段必跑）
// 用法：node --experimental-strip-types scripts/style-align-check.mts
// 原理：归档 HTML+CSS 反解出的视觉规格冻结为 ALIGN_RULES 基线（含归档原始值），
//       检查 GameLamma 源码是否落实了每个规格标记。新增页面/组件后跑一次，MISS 项需修或注明豁免理由。

import fs from "node:fs";
import path from "node:path";

const scriptDir = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const projectRoot = path.resolve(scriptDir, "..");
const srcRoot = path.join(projectRoot, "src");

// 基线：appllama 归档反解值（thirdparties/appllama .../_next/static/css），冻结不动
const ALIGN_RULES = [
  { id: "container", desc: "内容容器 1440px + px-5/8", archive: "max-w-[1440px] px-5 sm:px-8", marks: ["max-w-[1440px]", "px-5", "sm:px-8"] },
  { id: "nav-height", desc: "导航高度 62/80px", archive: "h-[62px] lg:h-20", marks: ["h-[62px]", "lg:h-20"] },
  { id: "nav-link", desc: "导航链接 clamp 字号 + medium 字重", archive: "text-[clamp(13.5px,1.15vw,16px)] font-medium tracking-[-0.01em]", marks: ["text-[clamp(13.5px,1.15vw,16px)]", "tracking-[-0.01em]"] },
  { id: "hero-title", desc: "Hero 标题 48/72/84px medium 紧字距（appllama 88px，中文 84px 本地化微调）", archive: "text-[48px] sm:text-[72px] lg:text-[88px] leading tracking-[-0.035em]", marks: ["text-[48px]", "sm:text-[72px]", "lg:text-[84px]", "tracking-[-0.035em]"] },
  { id: "cta", desc: "主/次 CTA 按钮", archive: "btn-accent h-14 / btn-glass h-14", marks: ["btn-accent", "btn-glass"] },
  { id: "grid", desc: "卡片网格 lg 3 列 gap-y-12", archive: "lg:grid-cols-3 lg:gap-x-6 lg:gap-y-12", marks: ["lg:grid-cols-3", "lg:gap-y-12"] },
  { id: "card", desc: "卡片 20px 圆角 + catalog 阴影 + hover 抬升", archive: "rounded-[1.25rem] border-sep hover:bg-surface-raised", marks: ["rounded-[1.25rem]", "shadow-catalog-card", "hover:bg-surface-raised"] },
  { id: "filter-active", desc: "标签/排序激活态白底墨字 + 阴影", archive: "bg-label-primary text-ink shadow 0 5px 18px 24%", marks: ["shadow-filter-active"] },
  { id: "token-surface", desc: "卡片底/hover token 同值", archive: "--color-surface:33 32 32 / raised:50 49 49", marks: ["rgb(33 32 32)", "rgb(50 49 49)"] },
  { id: "token-sep", desc: "分隔线 token（白基色低透明）", archive: "--color-sep:247 245 243", marks: ["rgb(247 245 243"] },
  { id: "ease-spring", desc: "弹性缓动", archive: "cubic-bezier(.32,.72,0,1)", marks: ["cubic-bezier(.32,.72,0,1)"] },
  { id: "ticket-hero", desc: "详情页磨砂玻璃撕票卡（AppHero 复刻）", archive: "AppHero_doc radius 28px + face 170deg 白光渐变 + perf 撕线 + 双层投影", marks: ["ticket-hero", "ticket-perf", "ticket-notch", "ticket-ring"] },
  { id: "gate-fields", desc: "栅栏字段（fieldLabel uppercase .145em + numeral .86）", archive: "AppHero_fieldLabel 10.5px/600/.145em + AppHero_numeral lh.86", marks: ["gate-label", "gate-numeral"] },
  { id: "rank-chip", desc: "rank 徽章 pill", archive: "AppHero_rankChip chip-bg/chip-rule", marks: ["rank-chip"] },
  { id: "screens-rail", desc: "详情页资产流横滑轨道", archive: "screens rail 横向滚动", marks: ["overflow-x-auto"] },
];

// 已知豁免（有意保留的差异，注明理由）
const WAIVERS: Record<string, string> = {
  "card aspect": "归档封面为竖版手机截图 aspect-[0.4627/1]；本站数据是横屏网页截图，保留 16:10，强行竖版会裁内容",
};

function collectSource(): string {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, f.name);
      if (f.isDirectory()) walk(p);
      else if (/\.(tsx?|css)$/.test(f.name)) files.push(p);
    }
  };
  walk(srcRoot);
  // tailwind token 配置也算（color/shadow 值定义处）
  files.push(path.join(projectRoot, "tailwind.config.ts"));
  return files.map((f) => fs.readFileSync(f, "utf8")).join("\n");
}

function main() {
  const src = collectSource();
  let pass = 0;
  let miss = 0;
  console.log("[align] 样式对齐检查（GameLamma vs appllama 归档基线）\n");
  for (const rule of ALIGN_RULES) {
    const missing = rule.marks.filter((m) => !src.includes(m));
    if (missing.length === 0) {
      pass++;
      console.log(`  [PASS] ${rule.id} — ${rule.desc}`);
    } else {
      miss++;
      console.log(`  [MISS] ${rule.id} — ${rule.desc}`);
      console.log(`         归档值: ${rule.archive}`);
      console.log(`         缺少标记: ${missing.join(", ")}`);
    }
  }
  console.log(`\n[align] 结果: ${pass} 通过 / ${miss} 待修（豁免: ${Object.keys(WAIVERS).length} 项已登记）`);
  if (miss > 0) process.exit(1);
}

main();
