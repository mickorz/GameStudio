import * as THREE from 'three';
import { SquishyObject } from '../squishy/SquishyObject.ts';
import { ObjectSpawner } from './ObjectSpawner.ts';
import { FragmentPhysics } from '../squishy/FragmentPhysics.ts';
import { ASMRAudioSystem } from '../audio/ASMRAudioSystem.ts';

/**
 * 游戏局管理（P6）
 *
 * 30 秒游戏闭环流程：
 *
 * start()
 *   ├─> 重置分数与计时器（30 秒）
 *   ├─> spawnNext()   从队列取出第一个物体
 *         └─> ObjectSpawner.create → 场景中央弹出（缩放入场动画）
 * update(dt)          每帧
 *   ├─> 当前物体推进（形变 碎裂 爆浆）
 *   ├─> destroyed() 判定（90% 脱落）→ score+1 → jingle → 延迟后 spawnNext
 *   └─> timeLeft 递减 归零 → finish()
 * finish()
 *   ├─> 清理当前物体与碎片
 *   └─> 回调 onFinish(score) 展示结算
 * restart()
 *   └─> 清场后重新 start()
 */
export class GameSession {
  readonly spawner = new ObjectSpawner();
  fragmentPhysics: FragmentPhysics;
  private readonly audio: ASMRAudioSystem;
  private readonly scene: THREE.Scene;
  current: SquishyObject | null = null;
  private queueIndex = 0;
  private spawnDelay = 0;
  private spawnScaleT = 1;  // 入场缩放动画进度

  running = false;
  score = 0;
  timeLeft = 0;
  totalDuration = 30;
  /** 捏碎进度（当前物体脱落比例，供 UI 展示） */
  progress = 0;
  /** 最近一个物体的捏碎耗时（秒）与平均值（体验验收指标） */
  lastCrushDuration = 0;
  avgCrushDuration = 0;
  private crushCount = 0;
  private spawnTime = 0;
  /** 当前物体名称（供 UI 展示） */
  currentName = '';

  onScore?: (score: number) => void;
  onFinish?: (score: number) => void;
  onSpawn?: (name: string, index: number) => void;

  constructor(scene: THREE.Scene, audio: ASMRAudioSystem) {
    this.scene = scene;
    this.audio = audio;
    this.fragmentPhysics = new FragmentPhysics(scene, 0, (strength, x) => audio.flakeTap(strength, x));
  }

  async prepare(): Promise<void> {
    await this.spawner.load();
  }

  start(): void {
    this.clearField();
    this.score = 0;
    this.timeLeft = this.totalDuration;
    this.queueIndex = 0;
    this.running = true;
    this.spawnNext();
  }

  /** 生成下一个物体到场景中央 */
  private spawnNext(): void {
    const id = this.spawner.idAt(this.queueIndex);
    const obj = this.spawner.create(id, this.scene, this.fragmentPhysics, this.audio,
      this.vibrate.bind(this),
      (ratio) => { this.progress = ratio; });
    obj.root.position.set(0, 1.15, 0);
    this.current = obj;
    this.currentName = obj.config.name;
    this.progress = 0;
    this.spawnScaleT = 0;
    this.queueIndex++;
    this.spawnTime = performance.now() / 1000;
    this.onSpawn?.(this.currentName, this.queueIndex);
  }

  /** 输入接入：按住物体，保存首次命中点，按住不动时保持该点 */
  pressAt(worldPoint: THREE.Vector3 | null): void {
    if (!this.running || !this.current) return;
    if (worldPoint) {
      this._pressPoint = worldPoint.clone();
      this.current.onPress(worldPoint, 1 / 60);
    }
    this._pressing = worldPoint != null;
  }
  private _pressing = false;
  private _pressPoint: THREE.Vector3 | null = null;

  /** 拖动更新按压点：射线离开物体时保持最后有效命中点，不回退到物体中心 */
  movePress(worldPoint: THREE.Vector3 | null): void {
    if (this._pressing && worldPoint && this._pressPoint) this._pressPoint.copy(worldPoint);
  }

  /** 抬起：清空按压点 */
  release(): void {
    this._pressing = false;
    this._pressPoint = null;
    this.current?.onRelease();
  }

  private readonly vibrate = (ms: number): void => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(ms);
    }
  };

  update(dt: number): void {
    if (!this.running) return;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.finish();
      return;
    }

    // 按住时持续施压（_pressPoint 由 pressAt 保证非空，空则不施压）
    if (this._pressing && this._pressPoint && this.current) {
      this.current.onPress(this._pressPoint, dt);
    }

    // 入场缩放动画
    if (this.spawnScaleT < 1 && this.current) {
      this.spawnScaleT = Math.min(1, this.spawnScaleT + dt * 3.2);
      const e = 1 - Math.pow(1 - this.spawnScaleT, 3); // easeOutCubic
      this.current.root.scale.set(...this.current.config.scale).multiplyScalar(0.2 + 0.8 * e);
    }

    this.current?.update(dt);
    this.fragmentPhysics.update(dt);

    // 捏碎完成 → 加分 → 延迟切换下一个
    if (this.spawnDelay > 0) {
      this.spawnDelay -= dt;
      if (this.spawnDelay <= 0 && this.running) this.spawnNext();
    } else if (this.current?.destroyed()) {
      // 体验验收指标：单物体捏碎耗时（目标 3~5 秒）
      const duration = performance.now() / 1000 - this.spawnTime;
      this.lastCrushDuration = duration;
      this.crushCount++;
      this.avgCrushDuration = (this.avgCrushDuration * (this.crushCount - 1) + duration) / this.crushCount;
      console.log(`[指标] 单物体捏碎耗时: ${duration.toFixed(1)}s（平均 ${this.avgCrushDuration.toFixed(1)}s）`);
      this.score++;
      this.onScore?.(this.score);
      this.audio.jingle();
      this.current.dispose(this.scene);
      this.current = null;
      this.spawnDelay = 0.7;
    }
  }

  /** 结算 */
  private finish(): void {
    this.running = false;
    this.release();
    this.progress = 0;
    this.currentName = '';
    this.clearField();
    this.onFinish?.(this.score);
  }

  /** 清空场上物体与碎片 */
  private clearField(): void {
    this.current?.dispose(this.scene);
    this.current = null;
    this.fragmentPhysics.dispose(this.scene);
    // 重建碎片池（dispose 已清理）
    this.fragmentPhysics = new FragmentPhysics(this.scene, 0, (strength, x) => this.audio.flakeTap(strength, x));
  }
}
