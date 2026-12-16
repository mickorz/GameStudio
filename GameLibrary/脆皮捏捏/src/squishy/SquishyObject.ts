import * as THREE from 'three';
import { SoftDeformer } from './SoftDeformer';
import { ShellFracture } from './ShellFracture';
import { FragmentPhysics } from './FragmentPhysics';
import { FillingSystem } from './FillingSystem';
import { SquishyConfig } from './SquishyConfig';
import { ASMRAudioSystem } from '../audio/ASMRAudioSystem';

/**
 * 捏捏物体（P1~P4 组合体）
 *
 * 组装与生命周期流程：
 *
 * new SquishyObject(config ctx)
 *   ├─> root Group（scale 造形）挂入场景
 *   ├─> SoftDeformer   内芯软体（单位球 几何顶点）
 *   ├─> ShellFracture  Voronoi 脆皮外壳（半径略大于内芯）
 *   ├─> FillingSystem  可选爆浆
 *   └─> 共享 FragmentPhysics 承接脱落碎片与碎屑
 * onPress(worldPoint dt)     按住每帧
 *   ├─> 世界坐标转局部 交 SoftDeformer
 *   ├─> 深度超过 breakThreshold 且冷却结束 → 碎一批（首碎 crack 之后 crunch）
 *   ├─> 碎裂比例达标且深压 → 爆浆一次
 *   └─> 轻按未碎 → tap 音
 * onRelease() / update(dt)
 *   ├─> 弹簧回弹 写回内芯几何
 *   ├─> 外壳贴片跟随位移场（软体与外壳同步）
 *   └─> 碎片物理与爆浆粒子推进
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
  private pressLocal = new THREE.Vector3();
  private pressing = false;
  private crackCooldown = 0;
  private shellBroken = false;
  private burstUsed = 0;
  private burstCooldown = 0;
  private tapped = false;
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

    // 内芯：软体单位球（半径略小于外壳）
    const coreGeo = new THREE.SphereGeometry(0.985, 48, 48);
    this.coreRest = Float32Array.from((coreGeo.getAttribute('position') as THREE.BufferAttribute).array);
    const coreMat = new THREE.MeshStandardMaterial({ color: config.coreColor, roughness: 0.55 });
    this.core = new THREE.Mesh(coreGeo, coreMat);
    this.core.castShadow = true;
    this.root.add(this.core);

    this.deformer = new SoftDeformer(config.core);

    // 外壳：Voronoi 球面贴片
    const shellMat = new THREE.MeshStandardMaterial({
      color: config.color, roughness: 0.35,
      side: THREE.DoubleSide
    });
    this.shell = new ShellFracture(1.02, shellMat, (p) => this.root.localToWorld(p));
    this.shell.build(config.shell.fragmentCount, config.shell.rainbow ?? false);
    this.shell.onBreak = (_localPos, isFirst) => {
      // 碎裂音效与震动反馈
      if (isFirst) {
        this.audio.crack();
        this.onVibrate(60);
      } else {
        this.audio.crunch(2 + Math.floor(Math.random() * 3));
        this.onVibrate(25);
      }
      this.fragmentPhysics.spawnCrumbs(this.root.localToWorld(_localPos), 6, new THREE.Color(this.config.shell.rainbow ? '#e91e63' : this.config.color));
      this.audio.debris();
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

  /** 指针按在物体上（世界坐标），每帧调用 */
  onPress(worldPoint: THREE.Vector3, dt: number): void {
    if (this.disposed) return;
    if (!this.pressing) {
      this.pressing = true;
      this.tapped = false;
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
      if (this.deformer.applyTo(this.core.geometry, this.coreRest)) {
        // 已写回
      } else {
        this.restoreCore();
      }
    }
    // 按住期间的轻 tap 音（只播一次）
    if (this.pressing && !this.tapped && this.deformer.depthRatio > 0.05) {
      this.tapped = true;
    }

    // 外壳贴片跟随软体位移场（同步的关键）
    this.shell.followDisplacement((p, out) => this.deformer.sampleDisplacement(p, out));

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

    // 碎片物理由 GameSession 统一推进（共享实例，避免双重积分）
    this.filling?.update(dt);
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
    (this.core.material as THREE.Material).dispose();
    // 液滴与物体生命周期解耦：延迟 5 秒再清理，避免捏碎瞬间爆浆被一并清掉
    const filling = this.filling;
    if (filling) setTimeout(() => filling.dispose(scene), 5000);
    scene.remove(this.root);
  }
}
