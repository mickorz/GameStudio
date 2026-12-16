import * as THREE from 'three';
import { SoftDeformer } from './SoftDeformer.ts';
import { ShellFracture } from './ShellFracture.ts';
import { FragmentPhysics } from './FragmentPhysics.ts';
import { FillingSystem } from './FillingSystem.ts';
import { SquishyConfig } from './SquishyConfig.ts';
import { ASMRAudioSystem } from '../audio/ASMRAudioSystem.ts';
import { GeometryFactory } from '../procedural/GeometryFactory.ts';
import { MaterialFactory } from '../procedural/MaterialFactory.ts';

/**
 * 捏捏物体（V0.2 程序化资产版）
 *
 * 组装与生命周期流程：
 *
 * new SquishyObject(config ctx)
 *   ├─> GeometryFactory  按 shape 生成 warp 函数 + 内芯几何 + 装饰（果柄 叶片 籽）
 *   ├─> MaterialFactory  蜡壳 / 断面 / 果肉材质（程序化纹理）
 *   ├─> SoftDeformer     内芯软体（rest 顶点为 warp 后位置）
 *   ├─> ShellFracture    Voronoi 实体脆壳（外壳与内芯共用 warp 保证贴合）
 *   └─> FillingSystem    可选爆浆
 * onPress(worldPoint dt)     按住每帧
 *   ├─> 世界坐标转局部 交 SoftDeformer
 *   ├─> 深度超过 breakThreshold 且冷却结束 → 碎一批
 *   └─> 壳破后深压 → 爆浆
 * onRelease() / update(dt)
 *   ├─> 弹簧回弹 写回内芯几何
 *   ├─> 外壳贴片跟随位移场（软体与外壳同步）
 *   └─> 脱落 90% 后装饰（果柄等）脱落飞走
 * destroyed()                脱落比例 >= 0.9 判定捏碎
 */
export class SquishyObject {
  readonly root = new THREE.Group();
  readonly config: SquishyConfig;
  private readonly core: THREE.Mesh;
  private readonly coreRest: Float32Array;
  private readonly deformer: SoftDeformer;
  private readonly shell: ShellFracture;
  private readonly filling: FillingSystem | null;
  private readonly fragmentPhysics: FragmentPhysics;
  private readonly audio: ASMRAudioSystem;
  private readonly onVibrate: (ms: number) => void;
  private decorations: THREE.Mesh[] = [];
  private readonly onSeamCrack = (brokenTotal: number, worldX: number): void => {
    if (brokenTotal <= 4) {
      this.audio.crack(worldX);
    } else {
      this.audio.crumble(0.4, worldX);
    }
    this.onVibrate(12);
  };
  private pressLocal = new THREE.Vector3();
  private pressing = false;
  private crackCooldown = 0;
  private shellBroken = false;
  private burstUsed = 0;
  private burstCooldown = 0;
  private disposed = false;

  constructor(
    config: SquishyConfig,
    scene: THREE.Scene,
    fragmentPhysics: FragmentPhysics,
    audio: ASMRAudioSystem,
    onVibrate: (ms: number) => void,
    onProgress?: (ratio: number) => void
  ) {
    this.config = config;
    this.fragmentPhysics = fragmentPhysics;
    this.audio = audio;
    this.onVibrate = onVibrate;

    this.root.scale.set(...config.scale);
    scene.add(this.root);

    // 程序化形状：内芯与外壳共用同一 warp，保证贴合
    const seed = this.idSeed(config.id);
    const geoFactory = new GeometryFactory();
    const matFactory = new MaterialFactory();
    const asset = geoFactory.create(config.shape, seed);
    this.decorations = asset.decorations as THREE.Mesh[];
    for (const d of this.decorations) {
      d.castShadow = true;
      this.root.add(d);
    }

    // 内芯：软体（变形后几何，顶点即 rest）
    this.coreRest = Float32Array.from((asset.coreGeometry.getAttribute('position') as THREE.BufferAttribute).array);
    const coreMat = matFactory.softCore(config.coreColor, seed);
    this.core = new THREE.Mesh(asset.coreGeometry, coreMat);
    this.core.castShadow = true;
    this.root.add(this.core);

    this.deformer = new SoftDeformer(config.core);

    // 外壳：Voronoi 实体脆壳（增厚 + 断面材质组）
    const thickness = config.shell.thickness ?? 0.025;
    const skinTextured = config.shape === 'apple' || config.shape === 'strawberry';
    const shellMat = matFactory.waxShell(config.color, skinTextured && !config.shell.rainbow, seed);
    const sectionMat = matFactory.waxCrossSection(config.color);
    this.shell = new ShellFracture((p) => this.root.localToWorld(p));
    this.shell.build({
      warp: asset.warp,
      fragmentCount: config.shell.fragmentCount,
      thickness,
      seed,
      shellMaterial: shellMat,
      sectionMaterial: sectionMat,
      radius: 1.02,
      rainbow: config.shell.rainbow
    });
    this.shell.onBreak = (localPos, isFirst) => {
      // 首裂音效与震动反馈（立体声像随碎片方位）
      if (isFirst) {
        const worldPos = this.root.localToWorld(localPos.clone());
        this.audio.crack(worldPos.x);
        this.onVibrate(60);
      }
    };
    // 批量脱离：一帧内多片脱离只播一次聚合音效（避免 Web Audio 节点风暴拖慢主线程）
    this.shell.onDetachBatch = (count, worldX) => {
      this.audio.crunch(Math.min(4, 1 + Math.floor(count / 4)), worldX);
      this.audio.crumble(Math.min(1, 0.3 + count / 20), worldX);
      this.audio.debris(worldX);
      this.fragmentPhysics.spawnCrumbs(
        this.root.localToWorld(this.pressLocal.clone()),
        Math.min(8, 2 + count),
        new THREE.Color(this.config.shell.rainbow ? '#e91e63' : this.config.color)
      );
      this.onVibrate(20);
    };
    // 渐进裂纹：接缝破裂时的轻响与碎屑（先裂后碎的可听反馈）
    this.shell.onSeamCrack = (brokenTotal, worldX) => {
      if (brokenTotal <= 4) {
        this.audio.crack(worldX);
      } else {
        this.audio.crumble(0.4, worldX);
      }
      this.onVibrate(12);
    };
    if (onProgress) {
      this.shell.onDetachRatio = (ratio) => onProgress(ratio);
    }
    this.root.add(this.shell.group);

    // 爆浆：配置启用时创建
    this.filling = config.filling.enabled
      ? new FillingSystem(scene, config.filling.color, config.filling.burstCount * 3)
      : null;
  }

  /** 配置 id 转稳定随机种子（同一物体每局形状一致） */
  private idSeed(id: string): number {
    let h = 2166136261;
    for (let i = 0; i < id.length; i++) {
      h ^= id.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /** 指针按在物体上（世界坐标），每帧调用 */
  onPress(worldPoint: THREE.Vector3, dt: number): void {
    if (this.disposed) return;
    if (!this.pressing) {
      this.pressing = true;
      this.audio.tap(0.6);
    }
    this.pressLocal.copy(this.root.worldToLocal(worldPoint.clone()));
    this.deformer.press(this.pressLocal, dt);

    // 脆壳碎裂：深度超过阈值且冷却结束
    this.crackCooldown -= dt;
    if (this.deformer.depthRatio >= this.config.shell.breakThreshold && this.crackCooldown <= 0) {
      const brittleness = this.config.shell.brittleness;
      const count = 3 + Math.floor(brittleness * 7 + Math.random() * 3);
      this.shell.breakAt(this.pressLocal, count, (mesh, vel, angVel) => {
        this.fragmentPhysics.spawn(mesh, vel, angVel, (m) => {
          m.removeFromParent();
        });
      });
      this.shellBroken = true;
      // 越碎冷却越短，连碎越密集
      this.crackCooldown = 0.25 - brittleness * 0.18;
      this.audio.squish();
    }
  }

  /** 指针抬起 */
  onRelease(): void {
    if (!this.pressing) return;
    this.pressing = false;
    this.deformer.release();
    this.audio.tap(0.3);
  }

  /** 每帧推进 */
  update(dt: number): void {
    if (this.disposed) return;
    // 软体弹簧回弹
    if (this.deformer.update(dt) || this.deformer.depthRatio > 0) {
      if (!this.deformer.applyTo(this.core.geometry, this.coreRest)) {
        this.restoreCore();
      }
    }

    // 外壳贴片跟随软体位移场（同步的关键）；带距离剪枝，只更新按压点附近贴片
    this.shell.followDisplacement(
      (p, out) => this.deformer.sampleDisplacement(p, out),
      this.deformer.pressing ? this.deformer.pressPoint : null,
      this.deformer.activeRadius
    );

    // 渐进裂纹：接缝应力累积（按压越深越久 裂纹越多 裂透的贴片才可脱落）
    this.shell.updateSeams(
      dt,
      this.deformer.depthRatio,
      this.config.shell.brittleness,
      this.onSeamCrack
    );

    // 爆浆触发：外壳已破 且 持续深压（壳破即流心），节流 1.2 秒
    this.burstCooldown -= dt;
    if (this.filling && this.shellBroken && this.burstUsed < 2
        && this.pressing && this.deformer.depthRatio > 0.45 && this.burstCooldown <= 0) {
      this.burstUsed++;
      this.burstCooldown = 1.2;
      const burstPos = this.root.localToWorld(this.pressLocal.clone().multiplyScalar(0.4));
      this.filling.burst(burstPos, this.config.filling.burstCount);
      this.audio.pop();
      this.onVibrate(80);
    }

    // 壳碎得差不多时，装饰（果柄 叶片 籽冠）脱落飞走
    if (this.decorations.length > 0 && this.shell.detachedRatio() >= 0.9) {
      this.detachDecorations();
    }

    // 碎片物理由 GameSession 统一推进（共享实例，避免双重积分）
    this.filling?.update(dt);
  }

  /** 装饰脱离 root，转世界坐标后交给碎片物理抛飞 */
  private detachDecorations(): void {
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    for (const d of this.decorations) {
      d.getWorldPosition(pos);
      d.getWorldQuaternion(quat);
      d.removeFromParent();
      this.root.parent?.add(d);
      d.position.copy(pos);
      d.quaternion.copy(quat);
      const vel = new THREE.Vector3((Math.random() - 0.5) * 1.6, 1.6 + Math.random() * 0.8, (Math.random() - 0.5) * 1.6);
      const angVel = new THREE.Vector3((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
      this.fragmentPhysics.spawn(d, vel, angVel, (m) => m.removeFromParent());
    }
    this.decorations = [];
  }

  /** 回弹结束恢复原始几何 */
  private restoreCore(): void {
    const pos = this.core.geometry.getAttribute('position') as THREE.BufferAttribute;
    (pos.array as Float32Array).set(this.coreRest);
    pos.needsUpdate = true;
    this.core.geometry.computeVertexNormals();
  }

  /** 是否捏碎完成（90% 碎片脱落） */
  destroyed(): boolean {
    return this.shell.detachedRatio() >= 0.9;
  }

  /** 当前脱落比例 */
  get detachRatio(): number {
    return this.shell.detachedRatio();
  }

  dispose(scene: THREE.Scene): void {
    if (this.disposed) return;
    this.disposed = true;
    this.shell.dispose();
    this.core.geometry.dispose();
    const coreMats = Array.isArray(this.core.material) ? this.core.material : [this.core.material];
    for (const m of coreMats) m.dispose();
    for (const d of this.decorations) {
      d.geometry.dispose();
      const mats = Array.isArray(d.material) ? d.material : [d.material];
      for (const m of mats) m.dispose();
    }
    this.decorations = [];
    // 液滴与物体生命周期解耦：延迟 5 秒再清理，避免捏碎瞬间爆浆被一并清掉
    const filling = this.filling;
    if (filling) setTimeout(() => filling.dispose(scene), 5000);
    scene.remove(this.root);
  }
}
