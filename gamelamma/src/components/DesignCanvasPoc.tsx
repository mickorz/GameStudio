'use client';

// T02 POC：OP Studio Portable Editor 无 iframe 原生挂载
// 生命周期策略采用方案 A：实例随浏览器 Document 存活，模块级单例 + 完整页面导航，
// 切换文档走 open(json)，不做实例销毁重建（上游无 destroy API，且每页仅允许一实例）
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

// 每个浏览器 Document 仅一个实例（上游强制约束），Promise 单例保证 StrictMode 双调用安全
let editorSingleton: Promise<PortableCanvas> | null = null;

const ASSET_FILES = [
  'fonts/Inter-VF.ttf',
  'fonts/Roboto-Regular.ttf',
  'fonts/NotoSansSC-VF.ttf',
  'iconify-catalog-core.json',
];

async function mountEditor(): Promise<PortableCanvas> {
  if (editorSingleton) return editorSingleton;
  editorSingleton = (async () => {
    // 变量传参避免 TS 静态解析路径报类型错误；webpackIgnore 使其保留为运行时原生 import（产物在 public 目录）
    const glueUrl = '/op-canvas/op_host_web.js';
    const glue = (await import(/* webpackIgnore: true */ glueUrl)) as unknown as Glue;
    const wasmBytes = await (await fetch('/op-canvas/op_host_web_bg.wasm')).arrayBuffer();
    await glue.default({ module_or_path: wasmBytes });
    const assets: Record<string, Uint8Array> = {};
    for (const name of ASSET_FILES) {
      assets[name] = new Uint8Array(await (await fetch(`/op-canvas/assets/${name}`)).arrayBuffer());
    }
    return glue.mount_portable('op', assets);
  })();
  return editorSingleton;
}

export default function DesignCanvasPoc({ docUrl }: { docUrl?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const editorRef = useRef<PortableCanvas | null>(null);
  const [phase, setPhase] = useState('初始化中');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState('');

  useEffect(() => {
    let disposed = false;
    (async () => {
      try {
        const editor = await mountEditor();
        if (disposed) return;
        editorRef.current = editor;
        // POC 便捷通道：T05 文档往返与 Pi Agent 演练需要从页面上下文直取编辑器实例
        (window as unknown as { __opEditor?: PortableCanvas }).__opEditor = editor;
        editor.set_theme(false);
        setPhase('就绪');
        if (docUrl) {
          const json = await (await fetch(docUrl)).text();
          editor.open(json);
          setPhase('已加载文档');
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
  }, [docUrl]);

  useEffect(() => {
    const onResize = () => editorRef.current?.fit();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (error) {
    return (
      <div style={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center', background: "#f5f6f8", zIndex: 1000 }}>
        <div style={{ maxWidth: 640, padding: 24 }}>
          <p>编辑器初始化失败（每页仅允许一个 portable 实例，同文档内重复挂载会被上游拒绝）</p>
          <p style={{ color: '#b00', wordBreak: 'break-all' }}>{error}</p>
          <button onClick={() => location.reload()}>整页刷新恢复（方案 A 恢复路径）</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', background: "#f5f6f8", zIndex: 1000 }}>
      <header style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '8px 16px', borderBottom: '1px solid #ddd' }}>
        <strong>设计工作台 POC</strong>
        <span>阶段: {phase}</span>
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
