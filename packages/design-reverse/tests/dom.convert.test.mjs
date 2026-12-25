import { test } from "node:test";
import assert from "node:assert/strict";
import { convertCapturedDom, parseCssColor, parseLinearGradient, convertToOp } from "../index.ts";

test("颜色解析 rgba→hex 含 alpha", () => {
  const c = parseCssColor("rgba(255, 187, 0, 1)");
  assert.equal(c.hex, "#ffbb00");
  assert.equal(c.alpha, 1);
});

test("线性渐变解析为 op gradient", () => {
  const g = parseLinearGradient("linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)");
  assert.ok(Array.isArray(g));
  assert.equal(g[0].type, "linear_gradient");
  assert.equal(g[0].angle, 135);
  assert.equal(g[0].stops.length, 2);
});

test("DOM 采集结果转换：层级、文本、锁定底图、screen 路由", () => {
  const captured = {
    viewport: { w: 390, h: 844 },
    title: "测试游戏",
    nodes: [
      {
        tag: "body",
        rect: { x: 0, y: 0, w: 390, h: 844 },
        bg: "rgb(16, 24, 40)",
        children: [
          {
            tag: "div",
            rect: { x: 16, y: 40, w: 358, h: 48 },
            text: "关卡选择",
            color: "rgb(255, 255, 255)",
            font: { size: "28px", weight: "700", family: "Fredoka" },
            children: [],
          },
          {
            tag: "button",
            rect: { x: 95, y: 600, w: 200, h: 56 },
            bg: "rgba(18, 183, 106, 1)",
            radius: "28px",
            text: "开始游戏",
            color: "rgb(255, 255, 255)",
            font: { size: "18px", weight: "500", family: "Fredoka" },
            children: [{ tag: "span", rect: { x: 95, y: 600, w: 200, h: 56 }, text: "开始游戏", color: "rgb(255,255,255)", font: { size: "18px", weight: "500", family: "F" }, children: [] }],
          },
          { tag: "canvas", rect: { x: 0, y: 0, w: 390, h: 500 }, canvasPng: "data:image/png;base64,AA==", children: [] },
        ],
      },
    ],
  };
  const doc = convertCapturedDom(captured, { boardName: "反推测试", screen: "/scr-001", viewport: { width: 390, height: 844 } });
  assert.equal(doc.children.length, 1);
  const board = doc.children[0];
  assert.equal(board.type, "frame");
  assert.equal(board.screen, "/scr-001");
  assert.equal(board.width, 390);
  // 文本节点映射
  const texts = [];
  const walk = (n) => { if (n.type === "text") texts.push(n); (n.children || []).forEach(walk); };
  walk(board);
  assert.ok(texts.some((t) => t.content === "关卡选择" && t.fontSize === 28));
  // 按钮映射为带填充与圆角的 frame
  const btn = [];
  const walkBtn = (n) => { if (n.type === "frame" && n.cornerRadius === 28) btn.push(n); (n.children || []).forEach(walkBtn); };
  walkBtn(board);
  assert.equal(btn.length, 1);
  assert.equal(btn[0].fill[0].color, "#12b76a");
  // canvas/img → rectangle + fill image + locked（P10-Final 修正：不再产出缺 src 的 image 节点）
  const lockedShots = [];
  const walkImg = (n) => { if (n.locked === true && n.fill?.[0]?.type === "image") lockedShots.push(n); (n.children || []).forEach(walkImg); };
  walkImg(board);
  assert.ok(lockedShots.length >= 1, "应有锁定截图图层");
  assert.ok(lockedShots.every((i) => i.type === "rectangle"), "锁定截图应为 rectangle 形态");
  // 全树不应存在缺 src 的 image 节点
  const badImg = [];
  const walkBad = (n) => { if (n.type === "image" && !("src" in n)) badImg.push(n.id); (n.children || []).forEach(walkBad); };
  walkBad(board);
  assert.equal(badImg.length, 0, "不应存在缺 src 的 image 节点");
});

test("wrapper 折叠：同矩形无视觉包装层被跳过", () => {
  const captured = {
    viewport: { w: 100, h: 100 },
    nodes: [
      {
        tag: "div", rect: { x: 0, y: 0, w: 100, h: 100 },
        children: [
          { tag: "div", rect: { x: 0, y: 0, w: 100, h: 100 }, children: [{ tag: "button", rect: { x: 10, y: 10, w: 80, h: 30 }, bg: "rgb(0, 128, 0)", children: [] }] },
        ],
      },
    ],
  };
  const doc = convertToOp(captured, { viewport: { width: 100, height: 100 } });
  const board = doc.children[0];
  // 包装层折叠后：board 下直接是 button frame
  assert.equal(board.children.length, 1);
  assert.equal(board.children[0].tag === undefined, true);
});

test("面积过滤：小于阈值节点丢弃", () => {
  const captured = {
    viewport: { w: 100, h: 100 },
    nodes: [
      { tag: "div", rect: { x: 0, y: 0, w: 100, h: 100 }, children: [
        { tag: "div", rect: { x: 0, y: 0, w: 2, h: 2 }, bg: "rgb(0,0,0)", children: [] },
      ] },
    ],
  };
  const doc = convertCapturedDom(captured, { minArea: 25 });
  const walkCount = (n) => 1 + (n.children || []).reduce((a, c) => a + walkCount(c), 0);
  assert.equal(walkCount(doc.children[0]), 1); // 只剩画板本体
});
