// OP Studio Portable Editor 挂载与实例管理（模块级单例，方案 A：实例随 Document 存活）
export type PortableCanvas = {
  open(json: string): void;
  snapshot(): string;
  apply_shared(json: string): void;
  set_theme(dark: boolean): void;
  status(): string;
  fit(): void;
  /** 选中指定节点（画板定位用，best-effort） */
  follow_selection(page: number, ids: string): void;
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
let resolvedEditor: PortableCanvas | null = null;
let singletonBase = '/op-canvas';

const ASSET_FILES = [
  'fonts/Inter-VF.ttf',
  'fonts/Roboto-Regular.ttf',
  'fonts/NotoSansSC-VF.ttf',
  'iconify-catalog-core.json',
];

export async function mountEditor(assetsBase: string): Promise<PortableCanvas> {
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
    const editor = await glue.mount_portable('op', assets);
    resolvedEditor = editor;
    return editor;
  })();
  return editorSingleton;
}

/** 已挂载的编辑器实例（未完成挂载返回 null）；agentBridge 与页面自动化共用此入口 */
export function getMountedEditor(): PortableCanvas | null {
  return resolvedEditor;
}
