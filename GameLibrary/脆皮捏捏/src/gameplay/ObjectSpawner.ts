import { SquishyConfig } from '../squishy/SquishyConfig.ts';
import { tuningOverrides } from '../dev/DebugStudio.ts';
import { SquishyObject } from '../squishy/SquishyObject.ts';
import { FragmentPhysics } from '../squishy/FragmentPhysics.ts';
import { ASMRAudioSystem } from '../audio/ASMRAudioSystem.ts';
import type * as THREE from 'three';

/**
 * 物体生成器（P5）
 *
 * 配置加载流程：
 *
 * load()
 *   ├─> fetch configs/squishies/index.json 获取顺序清单
 *   └─> 并行 fetch 各物体 JSON
 * create(id scene ctx)
 *   └─> 按配置组装 SquishyObject（几何 形变 碎裂 爆浆 音效 全部由配置驱动）
 *
 * 新增物体只需在 configs/squishies/ 加 JSON 并更新 index.json。
 */
export class ObjectSpawner {
  private readonly configs = new Map<string, SquishyConfig>();
  private readonly order: string[] = [];

  async load(): Promise<void> {
    const base = 'configs/squishies';
    const ids: string[] = await (await fetch(`${base}/index.json`)).json();
    const list = await Promise.all(ids.map((id) => fetch(`${base}/${id}.json`).then((r) => r.json() as Promise<SquishyConfig>)));
    for (const cfg of list) {
      this.configs.set(cfg.id, cfg);
      this.order.push(cfg.id);
    }
  }

  get count(): number {
    return this.order.length;
  }

  /** 按序号取配置 id（超出则循环） */
  idAt(index: number): string {
    return this.order[index % this.order.length];
  }

  /** 按配置组装捏捏物体（合并 Debug Studio 调参覆盖） */
  create(
    id: string,
    scene: THREE.Scene,
    fragmentPhysics: FragmentPhysics,
    audio: ASMRAudioSystem,
    onVibrate: (ms: number) => void,
    onProgress?: (ratio: number) => void
  ): SquishyObject {
    const base = this.configs.get(id);
    if (!base) throw new Error(`未找到捏捏物体配置: ${id}`);
    // 合并调试覆盖（?debug=1 的实时调参作用于后续生成的物体）
    const cfg: SquishyConfig = {
      ...base,
      shell: { ...base.shell, ...tuningOverrides.shell, rainbow: base.shell.rainbow },
      core: { ...base.core, ...tuningOverrides.core }
    };
    return new SquishyObject(cfg, scene, fragmentPhysics, audio, onVibrate, onProgress);
  }
}
