import type { Game } from '../core/Game';
import type { SquishyConfig } from '../squishy/SquishyConfig';

/**
 * Squishy Debug Studio（V0.2.1 P2）
 *
 * ?debug=1 启用的实时调参工作台（lil-gui）。
 * 调参无需重新构建：软体/裂纹/材质/音频参数即时生效，
 * 配置类参数（碎片数、壳厚）作用于后续生成的物体。
 * 导出 JSON 用于固化优质预设到 configs/squishies/。
 */

/** 全局调参覆盖：ObjectSpawner 创建物体时合并进配置 */
export const tuningOverrides: {
  shell: Partial<SquishyConfig['shell']> & { crackPropagation?: number; stressRate?: number };
  core: Partial<SquishyConfig['core']>;
  material: { roughness?: number; clearcoat?: number };
  audioVolume?: number;
} = {
  shell: {},
  core: {},
  material: {}
};

/** 当前物体引用获取器类型（避免循环依赖，用结构类型） */
interface GameLike {
  session: {
    current: {
      config: SquishyConfig;
      root: { scale: { set: (...args: number[]) => void } };
    } | null;
    totalDuration: number;
    fragmentPhysics: { onLand?: (s: number, x: number) => void };
  } | null;
  audio: {
    setMasterVolume: (v: number) => void;
    muted: boolean;
  };
}

/** 应用调参到当前物体（存在则实时生效） */
function applyToObject(game: GameLike, section: string): void {
  const obj = game.session?.current;
  if (!obj) return;
  const shell = (obj as unknown as { shell: Record<string, unknown> }).shell;
  const deformer = (obj as unknown as { deformer: { setParams: (o: Record<string, number>) => void } }).deformer;
  if (section === 'soft' || section === 'all') {
    deformer.setParams(tuningOverrides.core);
  }
  if (section === 'crack' || section === 'all') {
    if (tuningOverrides.shell.breakThreshold !== undefined) {
      obj.config.shell.breakThreshold = tuningOverrides.shell.breakThreshold;
    }
    if (tuningOverrides.shell.brittleness !== undefined) {
      obj.config.shell.brittleness = tuningOverrides.shell.brittleness;
    }
    if (tuningOverrides.shell.crackPropagation !== undefined) {
      shell.crackPropagation = tuningOverrides.shell.crackPropagation;
    }
    if (tuningOverrides.shell.stressRate !== undefined) {
      shell.stressRate = tuningOverrides.shell.stressRate;
    }
  }
  if (section === 'material' || section === 'all') {
    applyMaterialParams(game);
  }
}

/** 材质参数应用到场景内所有 MeshPhysicalMaterial */
function applyMaterialParams(game: GameLike): void {
  const scene = (game as unknown as { scene: { scene: { traverse: (cb: (o: { material?: unknown }) => void) => void } } }).scene.scene;
  scene.traverse((o) => {
    const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    for (const m of mats) {
      const mat = m as { roughness?: number; clearcoat?: number };
      if (mat.roughness !== undefined && tuningOverrides.material.roughness !== undefined) {
        mat.roughness = tuningOverrides.material.roughness;
      }
      if (mat.clearcoat !== undefined && tuningOverrides.material.clearcoat !== undefined) {
        mat.clearcoat = tuningOverrides.material.clearcoat;
      }
    }
  });
}

/** 导出当前调参 JSON（下载文件 + 控制台输出） */
function exportJson(game: GameLike): void {
  const obj = game.session?.current;
  const payload = {
    exportedAt: new Date().toISOString(),
    shell: {
      ...obj?.config.shell,
      crackPropagation: tuningOverrides.shell.crackPropagation,
      stressRate: tuningOverrides.shell.stressRate
    },
    core: { ...obj?.config.core, ...tuningOverrides.core },
    material: { ...tuningOverrides.material },
    audioVolume: 0.9
  };
  const json = JSON.stringify(payload, null, 2);
  console.log('[DebugStudio] 当前调参 JSON（可直接写入 configs/squishies/*.json）：\n' + json);
  const blob = new Blob([json], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `squishy-tuning-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** 初始化 Debug Studio（?debug=1 时调用） */
export async function initDebugStudio(game: Game): Promise<void> {
  const { GUI } = await import('lil-gui');
  const gui = new GUI({ title: 'Squishy Debug Studio' });

  // --- 软体参数 ---
  const softFolder = gui.addFolder('软体参数');
  const softProxy = {
    softness: 0.8,
    reboundSpeed: 0.3,
    maxDeformation: 0.5
  };
  softProxy.softness = tuningOverrides.core.softness ?? softProxy.softness;
  softFolder.add(softProxy, 'softness', 0, 1, 0.05).name('柔软度').onChange((v: number) => {
    tuningOverrides.core.softness = v;
    applyToObject(game, 'soft');
  });
  softFolder.add(softProxy, 'reboundSpeed', 0, 1, 0.05).name('回弹速度').onChange((v: number) => {
    tuningOverrides.core.reboundSpeed = v;
    applyToObject(game, 'soft');
  });
  softFolder.add(softProxy, 'maxDeformation', 0.2, 0.9, 0.05).name('最大变形').onChange((v: number) => {
    tuningOverrides.core.maxDeformation = v;
    applyToObject(game, 'soft');
  });
  softFolder.close();

  // --- 破坏参数 ---
  const crackFolder = gui.addFolder('破坏参数');
  const crackProxy = {
    breakThreshold: 0.45,
    brittleness: 0.85,
    crackPropagation: 1.32,
    stressRate: 1.0
  };
  crackProxy.breakThreshold = tuningOverrides.shell.breakThreshold ?? crackProxy.breakThreshold;
  crackProxy.brittleness = tuningOverrides.shell.brittleness ?? crackProxy.brittleness;
  crackFolder.add(crackProxy, 'breakThreshold', 0.2, 0.8, 0.05).name('碎裂阈值').onChange((v: number) => {
    tuningOverrides.shell.breakThreshold = v;
    applyToObject(game, 'crack');
  });
  crackFolder.add(crackProxy, 'brittleness', 0.3, 1, 0.05).name('脆度').onChange((v: number) => {
    tuningOverrides.shell.brittleness = v;
    applyToObject(game, 'crack');
  });
  crackFolder.add(crackProxy, 'crackPropagation', 1, 2.5, 0.05).name('裂纹传播倍率').onChange((v: number) => {
    tuningOverrides.shell.crackPropagation = v;
    applyToObject(game, 'crack');
  });
  crackFolder.add(crackProxy, 'stressRate', 0.2, 3, 0.1).name('应力速率倍率').onChange((v: number) => {
    tuningOverrides.shell.stressRate = v;
    applyToObject(game, 'crack');
  });
  crackFolder.close();

  // --- 材质参数 ---
  const matFolder = gui.addFolder('材质参数');
  const matProxy = {
    roughness: 0.32,
    clearcoat: 0.85
  };
  matFolder.add(matProxy, 'roughness', 0.05, 1, 0.05).name('粗糙度').onChange((v: number) => {
    tuningOverrides.material.roughness = v;
    applyMaterialParams(game);
  });
  matFolder.add(matProxy, 'clearcoat', 0, 1, 0.05).name('清漆层').onChange((v: number) => {
    tuningOverrides.material.clearcoat = v;
    applyMaterialParams(game);
  });
  matFolder.close();

  // --- 音频参数 ---
  const audioFolder = gui.addFolder('音频参数');
  const audioProxy = { masterVolume: 0.9, muted: false };
  audioFolder.add(audioProxy, 'masterVolume', 0, 1, 0.05).name('主音量').onChange((v: number) => {
    game.audio.setMasterVolume(v);
  });
  audioFolder.add(audioProxy, 'muted').name('静音').onChange((v: boolean) => {
    game.audio.muted = v;
    game.audio.setMasterVolume(v ? 0 : audioProxy.masterVolume);
  });
  audioFolder.close();

  // --- 调试显示 ---
  const dbgFolder = gui.addFolder('调试显示');
  const dbgProxy = { crackLines: true, shadows: true, gameDuration: 30 };
  dbgFolder.add(dbgProxy, 'crackLines').name('显示裂纹线').onChange((v: boolean) => {
    const obj = game.session?.current;
    const shell = obj ? (obj as unknown as { shell: { crackLineMesh: { visible: boolean } | null } }).shell : null;
    if (shell?.crackLineMesh) shell.crackLineMesh.visible = v;
  });
  dbgFolder.add(dbgProxy, 'shadows').name('阴影').onChange((v: boolean) => {
    (game as unknown as { renderer: { shadowMap: { enabled: boolean } } }).renderer.shadowMap.enabled = v;
  });
  dbgFolder.add(dbgProxy, 'gameDuration', 10, 120, 5).name('局时长(秒)').onChange((v: number) => {
    if (game.session) game.session.totalDuration = v;
  });
  dbgFolder.close();

  // --- 操作 ---
  gui.add({ reset: () => location.reload() }, 'reset').name('重置参数');
  gui.add({ export: () => exportJson(game) }, 'export').name('导出 JSON 参数');

  console.log('[DebugStudio] 已启用 ?debug=1 调参工作台');
}
