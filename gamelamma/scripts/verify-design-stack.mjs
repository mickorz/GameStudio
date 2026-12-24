#!/usr/bin/env node
// P10.7 设计工作台自动化回归：固化 POC 关键断言，可在 dev/prod 任意实例上重复执行。
// 前置：ego lite 已装；目标实例已加载迁移文档（migrate-design.mts 已执行）。
// 用法：ego-browser nodejs < scripts/verify-design-stack.mjs        （需先设置 BASE）
//   或：BASE=http://127.0.0.1:3100 ego-browser nodejs scripts/verify-design-stack.mjs
// 通过 runInSpace 需要 BASE：脚本第一行从环境读取。

const BASE = process.env.BASE || "http://127.0.0.1:3100";
// F05：使用隔离测试命名空间，探针写入不污染正式游戏设计稿
const GAME = process.env.GAME || "design-regression-test";
const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
};

const spaceName = `设计栈回归 ${GAME}`;
let task;
try {
  task = await useTaskSpace(spaceName);
} catch {
  task = await createTaskSpace(spaceName);
}
const page = task.page("p1");

// R1 挂载：轮询等待编辑器就绪（首载含 18 MB wasm 与字体，冷启动可达数十秒）
// 种子：先加载夹具文档，首个 Agent 持久化即落盘到隔离命名空间
await page.goto(`${BASE}/games/${GAME}/design?doc=/op-canvas/op-t04-boards.op`, { timeout: 40000 });
let mount = { agent: false, regions: 0 };
for (let i = 0; i < 15; i++) {
  await new Promise((r) => setTimeout(r, 2000));
  mount = await page.evaluate(() => ({
    agent: typeof window.__opAgentEdit === "function",
    debugEditor: !!window.__opEditor,
    regions: document.querySelectorAll('[aria-label*="Frame:"]').length,
  }));
  if (mount.agent && mount.regions > 0) break;
}
check("R1 编辑器挂载", mount.agent && mount.regions > 0, `${mount.regions} 区域; debug入口=${mount.debugEditor}`);

// R2 Agent 正常流 → committed
const r2 = await page.evaluate(async () => {
  const r = await window.__opAgentEdit((doc) => {
    doc.children[0].children.push({
      type: "text", id: `regress-${Date.now()}`, name: "回归探针",
      x: 10, y: 10, content: "regression probe", fontSize: 12,
    });
    return doc;
  }, { serverRev: null });
  return { status: r.status, revAfter: r.revisionAfter };
});
check("R2 Agent 正常流", r2.status === "committed", `status=${r2.status}`);

// R3 Agent 校验失败 → rejected
const r3 = await page.evaluate(async () => {
  const r = await window.__opAgentEdit((doc) => {
    doc.children[0].children.push({ type: "text", id: "dup" });
    doc.children[0].children.push({ type: "text", id: "dup" });
    return doc;
  });
  return { status: r.status };
});
check("R3 Agent 校验拒绝", r3.status === "rejected", `status=${r3.status}`);

// R4 文档往返：reload 后节点 ID 集合一致（经由正式协议 __opAgentEdit，恒等变更采集结构）
const collectIds = () => page.evaluate(async () => {
  const ids = [];
  const r = await window.__opAgentEdit((doc) => {
    const walk = (n) => { if (typeof n.id === "string") ids.push(n.id); (n.children || []).forEach(walk); };
    walk(doc);
    return doc;
  });
  return { status: r.status, ids: ids.sort().join(",") };
});
const before = await collectIds();
check("R4a 往返前状态 committed", before.status === "committed", `status=${before.status}`);
await page.reload();
await new Promise((r) => setTimeout(r, 9000));
const after = await collectIds();
check("R4 文档往返一致", before.ids === after.ids && after.ids.length > 0, `${before.ids.length} vs ${after.ids.length} 个节点`);

// R5 HTTP 层：409 过期冲突 + meta 悬空 422
const designApiPath = `/api/games/${GAME}/design`;
const rev = await page.evaluate(`(async () => { const r = await fetch('${designApiPath}'); return (await r.json()).rev; })()`);
const c409 = await fetch(`${BASE}/api/games/${GAME}/design`, {
  method: "PUT", headers: { "If-Match": "deadbeefdeadbeef", "Content-Type": "text/plain" }, body: '{"children":[]}',
});
check("R5a 过期保存 409", c409.status === 409, `status=${c409.status}`);
const c422 = await fetch(`${BASE}/api/games/${GAME}/design/meta`, {
  method: "PUT", headers: { "Content-Type": "application/json" }, body: '{"boards":[{"boardId":"不存在的画板"}]}',
});
check("R5b sidecar 悬空 422", c422.status === 422, `status=${c422.status}`);

// 汇总
const failed = results.filter((r) => !r.pass);
console.log(`\n回归结果: ${results.length - failed.length}/${results.length} 通过${failed.length ? "，存在失败项" : ""}`);
if (failed.length) process.exit(1);
await task.finish({ keep: ["p1"] });
