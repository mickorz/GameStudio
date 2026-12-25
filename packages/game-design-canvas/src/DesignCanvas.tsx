'use client';

// GameStudio 统一设计工作台画布：OP Studio Portable Editor 无 iframe 原生挂载封装。
//
// 生命周期采用方案 A：编辑器实例随浏览器 Document 存活（每 Document 仅一个，上游强制），
// 模块级 Promise 单例 + 完整页面导航；切换文档走 open(json)，不做实例销毁重建。
// 挂载与文档交换细节见 dev-docs/progress-result/POC-执行报告.md。
import { useEffect, useRef, useState } from 'react';
import { mountEditor, type PortableCanvas, type DesignCanvasProps } from './editor.ts';
import { agentRunDesignEdit } from './agentBridge.ts';

export default function DesignCanvas({ gameId, docUrl, assetsBase = '/op-canvas', screenId }: DesignCanvasProps & { screenId?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const editorRef = useRef<PortableCanvas | null>(null);
  // P10.4 服务端版本跟踪（ref 而非 state：Agent 闭包读取最新值）
  const serverRevRef = useRef<string | null>(null);
  const [phase, setPhase] = useState('初始化中');
  const [error, setError] = useState<string | null>(null);
  const [loadFatal, setLoadFatal] = useState(false);
  const [info, setInfo] = useState('');
  const [saveState, setSaveState] = useState('');

  useEffect(() => {
    let disposed = false;
    (async () => {
      try {
        const editor = await mountEditor(assetsBase);
        if (disposed) return;
        editorRef.current = editor;
        editor.set_theme(false);
        // P10.5 调试入口收敛：裸编辑器仅调试模式暴露；__opAgentEdit 为正式浏览器侧调用协议
        if (process.env.NEXT_PUBLIC_CANVAS_DEBUG === '1') {
          (window as unknown as Record<string, unknown>).__opEditor = editor;
        }
        (window as unknown as Record<string, unknown>).__opAgentEdit = async (mutate: (doc: Record<string, unknown>) => unknown | Promise<unknown>) => {
          const r = await agentRunDesignEdit(gameId, mutate, { serverRev: serverRevRef.current });
          // P10-Final F01：仅 committed 合并服务端版本；applied_unsaved 时客户端文档未基于
          // 服务端新版本重建，合并会使旧稿通过版本检查并覆盖他端修改
          if (r.status === 'committed' && typeof r.serverRev === 'string') serverRevRef.current = r.serverRev;
          return r;
        };

        let json: string | null = null;
        if (docUrl) {
          json = await (await fetch(docUrl)).text();
        } else {
          const resp = await fetch(`/api/games/${gameId}/design`);
          if (resp.status === 404) {
            json = null; // 空白文档
            serverRevRef.current = '0'; // 显式新建哨兵：两客户端竞态创建时后到者 409
          } else if (resp.ok) {
            const j = await resp.json();
            json = j.doc ?? null;
            serverRevRef.current = typeof j.rev === 'string' ? j.rev : null;
          } else {
            // 500 等服务器错误：禁用保存，避免空白覆盖原稿（P10.4 反向用例）
            setLoadFatal(true);
            throw new Error(`加载失败（HTTP ${resp.status}），已禁用保存以保护服务器数据`);
          }
        }
        if (disposed) return;
        if (json) {
          editor.open(json);
          // 定位到指定界面画板（截图文卡跳转场景；boardId 由迁移/文档构造规则保证）
          if (screenId) {
            try {
              editor.follow_selection(0, JSON.stringify([`board-${screenId.toLowerCase()}`]));
            } catch {}
          }
          setPhase('已加载文档');
        } else {
          setPhase('空白文档');
        }
        setInfo(`status: ${editor.status()} | snapshot: ${editor.snapshot().length} bytes`);
      } catch (e) {
        if (!disposed) {
          setError(String(e));
          setPhase('失败');
        }
      }
    })();
    return () => {
      disposed = true;
    };
  }, [gameId, docUrl, assetsBase, screenId]);

  useEffect(() => {
    const onResize = () => editorRef.current?.fit();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const save = async () => {
    const editor = editorRef.current;
    if (!editor) return;
    if (loadFatal) return; // 加载失败态禁止保存，防止空白覆盖服务器原稿（P10.4）
    setSaveState('保存中');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'text/plain; charset=utf-8' };
      if (serverRevRef.current !== null) headers['If-Match'] = String(serverRevRef.current);
      const resp = await fetch(`/api/games/${gameId}/design`, { method: 'PUT', headers, body: editor.snapshot() });
      if (resp.ok) {
        const j = await resp.json();
        serverRevRef.current = typeof j.rev === 'string' ? j.rev : serverRevRef.current;
        setSaveState(`已保存 ${new Date().toLocaleTimeString()}`);
      } else if (resp.status === 409) {
        setSaveState('版本冲突：他端已保存新版本，请刷新页面合并后再保存');
      } else {
        setSaveState(`保存失败 HTTP ${resp.status}`);
      }
    } catch (e) {
      setSaveState(`保存失败 ${String(e).slice(0, 80)}`);
    }
  };

  if (error) {
    return (
      <div style={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center', background: '#f5f6f8', zIndex: 1000 }}>
        <div style={{ maxWidth: 640, padding: 24 }}>
          <p>{loadFatal ? '加载失败：为保护服务器数据已禁用保存，请检查服务后刷新页面' : /missing field|deserialize|parse/i.test(error) ? '设计文档解析失败（结构不符合 .op schema），详见下方原因' : '编辑器初始化失败（每页仅允许一个 portable 实例，同文档内重复挂载会被上游拒绝）'}</p>
          <p style={{ color: '#b00', wordBreak: 'break-all' }}>{error}</p>
          <button onClick={() => location.reload()}>整页刷新恢复（方案 A 恢复路径）</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', background: '#f5f6f8', zIndex: 1000 }}>
      <header style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '8px 16px', borderBottom: '1px solid #ddd' }}>
        {/* P10-Final：返回产品页（真实页面导航，退出即销毁画布实例——方案 A） */}
        <a
          href={`/games/${gameId}`}
          style={{ color: '#666', textDecoration: 'none', fontSize: 13, border: '1px solid #ddd', borderRadius: 6, padding: '4px 10px' }}
        >
          ← 返回游戏页
        </a>
        <strong>设计工作台</strong>
        <span>阶段: {phase}</span>
        <span style={{ fontSize: 12 }}>{screenId ? `定位: ${screenId}` : ''}</span>
        <button onClick={save}>保存</button>
        <span style={{ fontSize: 12 }}>{saveState}</span>
        {process.env.NEXT_PUBLIC_CANVAS_DEBUG === '1' && (
          <>
            <button
              onClick={() => {
                const e = editorRef.current;
                if (e) setInfo(`status: ${e.status()} | snapshot: ${e.snapshot().length} bytes`);
              }}
            >
              读取 snapshot/status
            </button>
            <span style={{ fontSize: 12, color: '#666', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 480 }}>{info}</span>
          </>
        )}
      </header>
      <canvas id="op" ref={canvasRef} style={{ width: '100%', flex: 1, minHeight: 0 }} />
    </div>
  );
}
