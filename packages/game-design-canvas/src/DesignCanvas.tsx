'use client';

// GameStudio 统一设计工作台画布：OP Studio Portable Editor 无 iframe 原生挂载封装。
//
// 生命周期采用方案 A：编辑器实例随浏览器 Document 存活（每 Document 仅一个，上游强制），
// 模块级 Promise 单例 + 完整页面导航；切换文档走 open(json)，不做实例销毁重建。
// 挂载与文档交换细节见 dev-docs/progress-result/POC-执行报告.md。
import { useEffect, useRef, useState } from 'react';

type PortableCanvas = {
  open(json: string): void;
  snapshot(): string;
  apply_shared(json: string): void;
  set_theme(dark: boolean): void;
  status(): string;
  fit(): void;
};

type Glue = {
  default(init: { module_or_path: ArrayBuffer }): Promise<void>;
  mount_portable(canvasId: string, assets: Record<string, Uint8Array>): Promise<PortableCanvas>;
};

export type DesignCanvasProps = {
  /** 游戏 ID，决定持久化接口路径 /api/games/{gameId}/design */
  gameId: string;
  /** 覆盖初始文档来源（测试夹具等场景）；缺省走持久化接口，404 时打开空白文档 */
  docUrl?: string;
  /** 静态资源根路径，默认 /op-canvas（由 build-wasm.sh 部署到 public 目录） */
  assetsBase?: string;
};

let editorSingleton: Promise<PortableCanvas> | null = null;
let singletonBase = '/op-canvas';

const ASSET_FILES = [
  'fonts/Inter-VF.ttf',
  'fonts/Roboto-Regular.ttf',
  'fonts/NotoSansSC-VF.ttf',
  'iconify-catalog-core.json',
];

async function mountEditor(assetsBase: string): Promise<PortableCanvas> {
  if (editorSingleton && singletonBase === assetsBase) return editorSingleton;
  singletonBase = assetsBase;
  editorSingleton = (async () => {
    // 变量传参避免 TS 静态解析路径报类型错误；webpackIgnore 使其保留为运行时原生 import（产物在 public 目录）
    const glueUrl = `${assetsBase}/op_host_web.js`;
    const glue = (await import(/* webpackIgnore: true */ glueUrl)) as unknown as Glue;
    const wasmBytes = await (await fetch(`${assetsBase}/op_host_web_bg.wasm`)).arrayBuffer();
    await glue.default({ module_or_path: wasmBytes });
    const assets: Record<string, Uint8Array> = {};
    for (const name of ASSET_FILES) {
      assets[name] = new Uint8Array(await (await fetch(`${assetsBase}/assets/${name}`)).arrayBuffer());
    }
    return glue.mount_portable('op', assets);
  })();
  return editorSingleton;
}

export default function DesignCanvas({ gameId, docUrl, assetsBase = '/op-canvas' }: DesignCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const editorRef = useRef<PortableCanvas | null>(null);
  const [phase, setPhase] = useState('初始化中');
  const [error, setError] = useState<string | null>(null);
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
        // POC 便捷通道保留：自动化验证与 Pi Agent 演练需要从页面上下文直取编辑器实例
        (window as unknown as { __opEditor?: PortableCanvas }).__opEditor = editor;

        let json: string | null = null;
        if (docUrl) {
          json = await (await fetch(docUrl)).text();
        } else {
          const resp = await fetch(`/api/games/${gameId}/design`);
          if (resp.ok) json = (await resp.json()).doc ?? null;
        }
        if (disposed) return;
        if (json) {
          editor.open(json);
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
  }, [gameId, docUrl, assetsBase]);

  useEffect(() => {
    const onResize = () => editorRef.current?.fit();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const save = async () => {
    const editor = editorRef.current;
    if (!editor) return;
    setSaveState('保存中');
    try {
      const resp = await fetch(`/api/games/${gameId}/design`, {
        method: 'PUT',
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        body: editor.snapshot(),
      });
      setSaveState(resp.ok ? `已保存 ${new Date().toLocaleTimeString()}` : `保存失败 ${resp.status}`);
    } catch (e) {
      setSaveState(`保存失败 ${String(e).slice(0, 80)}`);
    }
  };

  if (error) {
    return (
      <div style={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center', background: '#f5f6f8', zIndex: 1000 }}>
        <div style={{ maxWidth: 640, padding: 24 }}>
          <p>编辑器初始化失败（每页仅允许一个 portable 实例，同文档内重复挂载会被上游拒绝）</p>
          <p style={{ color: '#b00', wordBreak: 'break-all' }}>{error}</p>
          <button onClick={() => location.reload()}>整页刷新恢复（方案 A 恢复路径）</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', background: '#f5f6f8', zIndex: 1000 }}>
      <header style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '8px 16px', borderBottom: '1px solid #ddd' }}>
        <strong>设计工作台</strong>
        <span>阶段: {phase}</span>
        <button onClick={save}>保存</button>
        <span style={{ fontSize: 12 }}>{saveState}</span>
        <button
          onClick={() => {
            const e = editorRef.current;
            if (e) setInfo(`status: ${e.status()} | snapshot: ${e.snapshot().length} bytes`);
          }}
        >
          读取 snapshot/status
        </button>
        <span style={{ fontSize: 12, color: '#666', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{info}</span>
      </header>
      <canvas id="op" ref={canvasRef} style={{ width: '100%', flex: 1, minHeight: 0 }} />
    </div>
  );
}
