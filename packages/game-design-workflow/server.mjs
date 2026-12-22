// GameStudio 工作流接入服务：游戏需求文档生成的业务入口。
// 经 @pi-durable-bot/workflow-client SDK 远程调用统一持久化执行底座（pi-durable-assistant），
// 本服务不执行任何 Workflow 逻辑——只做发起/查询/事件/产物/取消的代理与产物入库。
// 环境变量：EXEC_BASE_URL（执行服务地址，默认 http://127.0.0.1:3000）、PORT（默认 8080）
// 启动：npm start（或 node server.mjs）
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { WorkflowClient, WorkflowApiError, isTerminalStatus } from "@pi-durable-bot/workflow-client";

const EXEC_BASE_URL = process.env.EXEC_BASE_URL || "http://127.0.0.1:3000";
const PORT = Number(process.env.PORT || 8080);
const HERE = dirname(fileURLToPath(import.meta.url));
const WORKFLOW_ID = "game-design-doc.workflow.js";
// 文档资产库导出目录（GameLibrary 下）
const EXPORT_DIR = join(HERE, "..", "..", "GameLibrary", "workflow-exports");

const client = new WorkflowClient({ baseUrl: EXEC_BASE_URL, projectId: "GameStudio" });

function sendJson(res, status, body) {
	res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
	res.end(JSON.stringify(body));
}

async function readBody(req) {
	let raw = "";
	for await (const chunk of req) raw += chunk;
	if (!raw) return {};
	return JSON.parse(raw);
}

function sdkError(res, error) {
	if (error instanceof WorkflowApiError) {
		sendJson(res, error.status, { error: error.message, runId: null });
	} else {
		console.error("[game-design-workflow] 请求出错：", error?.stack || error);
		sendJson(res, 500, { error: "接入服务出错，详情见服务日志" });
	}
}

const server = (await import("node:http")).createServer(async (req, res) => {
	const url = new URL(req.url, "http://localhost");
	const path = url.pathname;
	try {
		if (req.method === "GET" && path === "/") {
			res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
			res.end(PAGE);
			return;
		}

		// 发起：同参数重复提交 → 同 requestId（幂等，不重复创建任务）
		if (req.method === "POST" && path === "/api/game-design/runs") {
			const body = await readBody(req);
			const input = {
				gameType: String(body.gameType ?? "").trim(),
				theme: String(body.theme ?? "").trim(),
				gameplay: String(body.gameplay ?? "").trim(),
				platform: String(body.platform ?? "").trim(),
			};
			if (!input.theme) { sendJson(res, 400, { error: "主题（theme）必填" }); return; }
			// 业务幂等键：同参数 → 同 requestId → 执行服务返回 duplicate
			const requestId = "gdd-" + createHash("sha1").update(JSON.stringify(input)).digest("hex").slice(0, 12);
			const run = await client.start({ workflowId: WORKFLOW_ID, requestId, args: { ...input, requestId } });
			sendJson(res, run.duplicate ? 200 : 201, { runId: run.runId, status: run.status, duplicate: run.duplicate, requestId });
			return;
		}

		// 状态 + 首批事件（页面刷新后凭原 runId 恢复查看）
		const runMatch = path.match(/^\/api\/game-design\/runs\/(run-[a-z0-9-]+)$/);
		if (runMatch && req.method === "GET") {
			const [detail, events] = await Promise.all([
				client.getRun(runMatch[1]),
				client.getEvents(runMatch[1]),
			]);
			sendJson(res, 200, { detail, events, terminal: isTerminalStatus(detail.status) });
			return;
		}

		// 增量事件
		const eventsMatch = path.match(/^\/api\/game-design\/runs\/(run-[a-z0-9-]+)\/events$/);
		if (eventsMatch && req.method === "GET") {
			const after = Number(url.searchParams.get("after") || 0);
			const events = await client.getEvents(eventsMatch[1], { after });
			sendJson(res, 200, { events });
			return;
		}

		// 产物：列表（或 ?path= 读取内容预览）
		const artMatch = path.match(/^\/api\/game-design\/runs\/(run-[a-z0-9-]+)\/artifacts$/);
		if (artMatch && req.method === "GET") {
			const rel = url.searchParams.get("path");
			if (rel === null) {
				sendJson(res, 200, { artifacts: await client.listArtifacts(artMatch[1]) });
			} else {
				const content = await client.readArtifact(artMatch[1], rel);
				sendJson(res, 200, content);
			}
			return;
		}

		// 取消
		const cancelMatch = path.match(/^\/api\/game-design\/runs\/(run-[a-z0-9-]+)\/cancel$/);
		if (cancelMatch && req.method === "POST") {
			const result = await client.cancel(cancelMatch[1]);
			sendJson(res, 200, result);
			return;
		}

		// 导入文档资产库：读取产物 GDD.md（实例隔离目录内）→ 落 GameLibrary/workflow-exports/
		const exportMatch = path.match(/^\/api\/game-design\/runs\/(run-[a-z0-9-]+)\/export$/);
		if (exportMatch && req.method === "POST") {
			const runId = exportMatch[1];
			const detail = await client.getRun(runId);
			if (detail.status !== "completed") { sendJson(res, 409, { error: "仅 completed 的 Run 可导出" }); return; }
			// 产物在实例隔离目录（doc-writer/<invocationKey>/attempt-1/...）——按文件名定位
			const artifacts = await client.listArtifacts(runId);
			const gdd = artifacts.find((a) => a.path.endsWith("GDD.md"));
			if (!gdd) { sendJson(res, 404, { error: "产物 GDD.md 不存在" }); return; }
			const artifact = await client.readArtifact(runId, gdd.path);
			const theme = String(detail.args?.theme ?? "未命名").slice(0, 30).replace(/[^\w\u4e00-\u9fa5-]+/g, "-");
			const fileName = `${theme}-${runId.slice(-6)}.md`;
			await mkdir(EXPORT_DIR, { recursive: true });
			const saved = join(EXPORT_DIR, fileName);
			await writeFile(saved, artifact.content, "utf8");
			sendJson(res, 201, { saved, size: artifact.content.length });
			return;
		}

		sendJson(res, 404, { error: "接口不存在" });
	} catch (error) {
		sdkError(res, error);
	}
});

server.listen(PORT, "127.0.0.1", () => {
	console.log(`GameStudio 工作流接入服务已启动：端口 ${PORT}，执行服务 ${EXEC_BASE_URL}`);
});

const PAGE = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>GameStudio 需求文档生成</title>
<style>
	body { font-family: system-ui, "Segoe UI", sans-serif; max-width: 860px; margin: 24px auto; padding: 0 16px; color: #222; }
	fieldset { border: 1px solid #ccc; border-radius: 8px; margin-bottom: 16px; }
	label { display: block; margin: 8px 0 4px; font-size: 14px; }
	input, textarea, select { width: 100%; box-sizing: border-box; padding: 6px 8px; border: 1px solid #bbb; border-radius: 4px; font-size: 14px; }
	button { padding: 6px 16px; border: 1px solid #2a6; background: #2a6; color: #fff; border-radius: 4px; cursor: pointer; margin-right: 8px; }
	button.secondary { background: #888; border-color: #888; }
	#status { font-weight: 600; margin: 8px 0; }
	#events { background: #f6f6f6; border-radius: 6px; padding: 8px 12px; max-height: 220px; overflow-y: auto; font-size: 13px; font-family: ui-monospace, monospace; }
	#events div { padding: 1px 0; }
	#doc { border: 1px solid #ddd; border-radius: 6px; padding: 12px 16px; white-space: pre-wrap; font-size: 14px; max-height: 420px; overflow-y: auto; }
	.hidden { display: none; }
	#err { color: #b00; }
</style>
</head>
<body>
<h2>游戏需求文档生成（统一执行底座）</h2>
<fieldset>
	<legend>立项输入</legend>
	<label>游戏类型 <input id="gameType" value="休闲解压"></label>
	<label>主题 <input id="theme" placeholder="如：海洋世界" required></label>
	<label>核心玩法 <textarea id="gameplay" rows="2" placeholder="一句话描述核心循环"></textarea></label>
	<label>目标平台 <select id="platform"><option>Web</option><option>移动端</option><option>PC</option></select></label>
</fieldset>
<button id="submit">生成需求文档</button>
<button id="cancel" class="secondary hidden">取消任务</button>
<button id="export" class="secondary hidden">导入文档资产库</button>
<p id="status">待发起（重复提交相同参数不会重复创建任务）</p>
<p id="err"></p>
<div id="events" class="hidden"></div>
<pre id="doc" class="hidden"></pre>
<script>
const $ = (id) => document.getElementById(id);
let runId = null;
let lastSeq = 0;
let timer = null;

$("submit").onclick = async () => {
	$("err").textContent = "";
	const body = {
		gameType: $("gameType").value, theme: $("theme").value,
		gameplay: $("gameplay").value, platform: $("platform").value,
	};
	const res = await fetch("/api/game-design/runs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
	const json = await res.json();
	if (!res.ok) { $("err").textContent = json.error || "发起失败"; return; }
	runId = json.runId;
	localStorage.setItem("gamestudio:lastRunId", runId);  // 刷新页面后凭原 runId 恢复
	$("status").textContent = (json.duplicate ? "已有相同参数的任务，复用 runId：" : "任务已启动 runId：") + runId;
	$("cancel").classList.remove("hidden");
	$("events").classList.remove("hidden");
	$("events").innerHTML = "";
	lastSeq = 0;
	startPolling();
};

$("cancel").onclick = async () => {
	if (!runId) return;
	const res = await fetch("/api/game-design/runs/" + runId + "/cancel", { method: "POST" });
	const json = await res.json();
	$("status").textContent = res.ok ? "已请求取消（phase=" + json.phase + "）" : "取消失败：" + json.error;
};

$("export").onclick = async () => {
	const res = await fetch("/api/game-design/runs/" + runId + "/export", { method: "POST" });
	const json = await res.json();
	$("status").textContent = res.ok ? "已导入文档资产库：" + json.saved : "导出失败：" + json.error;
};

function startPolling() {
	if (timer) clearInterval(timer);
	timer = setInterval(poll, 2000);
	poll();
}

async function poll() {
	if (!runId) return;
	const res = await fetch("/api/game-design/runs/" + runId);
	if (!res.ok) { $("err").textContent = "查询失败（服务重启后任务仍会自动恢复执行）"; return; }
	const { detail, events, terminal } = await res.json();
	$("status").textContent = "runId：" + runId + "　状态：" + detail.status + (detail.error ? "　" + detail.error : "");
	for (const e of events) {
		if (e.sequence <= lastSeq) continue;
		lastSeq = e.sequence;
		const line = document.createElement("div");
		line.textContent = "#" + e.sequence + " " + e.type + (e.nodeId ? " " + e.nodeId : "") + (e.attempt ? " attempt=" + e.attempt : "");
		$("events").appendChild(line);
		$("events").scrollTop = $("events").scrollHeight;
	}
	if (terminal) {
		clearInterval(timer); timer = null;
		$("cancel").classList.add("hidden");
		if (detail.status === "completed") { $("export").classList.remove("hidden"); await loadDoc(); }
	}
}

async function loadDoc() {
	// 产物在实例隔离目录内——先列出再按文件名定位
	const res = await fetch("/api/game-design/runs/" + runId + "/artifacts");
	if (!res.ok) return;
	const { artifacts } = await res.json();
	const gdd = (artifacts || []).find((a) => a.path.endsWith("GDD.md"));
	if (!gdd) return;
	const r2 = await fetch("/api/game-design/runs/" + runId + "/artifacts?path=" + encodeURIComponent(gdd.path));
	if (!r2.ok) return;
	const json = await r2.json();
	$("doc").classList.remove("hidden");
	$("doc").textContent = json.content;
}

// 页面刷新恢复：凭 localStorage 的原 runId 重新挂轮询
const saved = localStorage.getItem("gamestudio:lastRunId");
if (saved && /^run-[a-z0-9-]+$/.test(saved)) {
	runId = saved;
	$("status").textContent = "恢复查看 runId：" + runId;
	$("events").classList.remove("hidden");
	startPolling();
}
</script>
</body>
</html>`;
