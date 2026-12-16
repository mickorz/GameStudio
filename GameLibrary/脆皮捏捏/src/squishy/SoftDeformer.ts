import * as THREE from 'three';

/**
 * 软体形变器（P1）
 *
 * 局部按压变形与慢回弹的流程：
 *
 * press(localPoint dt)      按住时每帧调用
 *   ├─> pressPos 平滑跟随手指
 *   ├─> holdTarget 随按住时长增长（越按越深）
 *   └─> pressDepth 朝 holdTarget 推进
 * release()                 松开
 *   └─> holdTarget 置零 进入回弹阶段
 * update(dt)                每帧调用
 *   ├─> 阻尼弹簧 pressVel += (-k*depth - c*vel)*dt
 *   ├─> pressDepth 积分（松开后慢慢弹回 0）
 *   └─> 返回 true 表示场有变化 需要写回几何
 * applyTo(geometry)         把位移场写入内芯顶点
 * sampleDisplacement(p out) 纯函数查询任意点位移（外壳贴片跟随用）
 *
 * 核心设计：位移场是 pressDepth 的纯函数，内芯顶点与外壳贴片
 * 查询同一个场，保证软体变形与外壳碎裂天然同步。
 */
export class SoftDeformer {
  private readonly sigma: number;      // 权重衰减半径（局部单位球空间）
  private maxDepth: number;            // 最大按压深度
  private holdRate: number;            // 按住时深度增长速率
  private stiffness: number;           // 回弹弹簧刚度 k
  private damping: number;             // 回弹阻尼 c（越大回弹越慢软）

  private pressDepth = 0;
  private pressVel = 0;
  private holdTarget = 0;
  private pressPos = new THREE.Vector3();
  private hasPress = false;

  constructor(options: {
    softness: number;      // 0~1 越软变形越大
    reboundSpeed: number;  // 0~1 越小回弹越慢
    maxDeformation: number;
  }) {
    this.sigma = 0.55;
    this.maxDepth = options.maxDeformation;
    this.holdRate = 1.5 + (1 - options.softness) * 1.6;   // 软的按得快
    this.stiffness = 14 + options.reboundSpeed * 90;
    this.damping = 5.5 + options.reboundSpeed * 4;
  }

  /** 按住：每帧传入当前按压点（局部空间）与帧间隔 */
  press(localPoint: THREE.Vector3, dt: number): void {
    if (!this.hasPress) {
      this.pressPos.copy(localPoint);
      this.hasPress = true;
    } else {
      // 平滑跟随手指，避免拖动时变形区域瞬移
      this.pressPos.lerp(localPoint, Math.min(1, dt * 18));
    }
    this.holdTarget = Math.min(this.maxDepth, this.holdTarget + this.holdRate * this.maxDepth * dt);
  }

  /** 松开：进入回弹阶段 */
  release(): void {
    this.hasPress = false;
    this.holdTarget = 0;
  }

  /** 每帧推进弹簧，返回场是否仍在变化 */
  update(dt: number): boolean {
    // 简化积分：半隐式欧拉，dt 截断防穿透
    dt = Math.min(dt, 1 / 30);
    // 按住时弹簧追 holdTarget，松开后目标归零自然回弹
    const target = this.hasPress ? this.holdTarget : 0;
    const accel = -this.stiffness * (this.pressDepth - target) - this.damping * this.pressVel;
    this.pressVel += accel * dt;
    this.pressDepth += this.pressVel * dt;
    if (!this.hasPress && Math.abs(this.pressDepth) < 1e-4 && Math.abs(this.pressVel) < 1e-4) {
      this.pressDepth = 0;
      this.pressVel = 0;
      return false;
    }
    return this.pressDepth !== 0 || this.pressVel !== 0 || this.holdTarget > 0;
  }

  /** 当前按压深度 0~1（供碎裂阈值判定） */
  get depthRatio(): number {
    return this.maxDepth > 0 ? Math.max(0, this.pressDepth) / this.maxDepth : 0;
  }

  /** 位移场纯函数：距按压点越近压得越深，稍远处向外膨胀近似保体积 */
  sampleDisplacement(localPoint: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    out.copy(localPoint);
    if (this.pressDepth === 0) return out.set(0, 0, 0);
    const dist = out.distanceTo(this.pressPos);
    const wIn = Math.exp(-(dist * dist) / (this.sigma * this.sigma));           // 凹陷权重
    const wOut = 0.4 * Math.exp(-(dist * dist) / (4 * this.sigma * this.sigma)); // 膨胀权重
    return out.multiplyScalar((wOut - wIn) * this.pressDepth);
  }

  /** 把位移场写入内芯几何顶点（geometry 顶点在单位球局部空间）
   *  距离基准与 sampleDisplacement 一致：都用原始位置，保证内外壳共用同一份位移场 */
  applyTo(geometry: THREE.BufferGeometry, restPositions: Float32Array): boolean {
    if (this.pressDepth === 0) return false;
    const pos = geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const tmp = new THREE.Vector3();
    for (let i = 0; i < arr.length; i += 3) {
      tmp.set(restPositions[i], restPositions[i + 1], restPositions[i + 2]);
      this.sampleDisplacement(tmp, tmp);
      arr[i] = restPositions[i] + tmp.x;
      arr[i + 1] = restPositions[i + 1] + tmp.y;
      arr[i + 2] = restPositions[i + 2] + tmp.z;
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
    return true;
  }

  /** 运行时调参（Debug Studio 用）：软度/回弹/最大变形 */
  setParams(options: { softness?: number; reboundSpeed?: number; maxDeformation?: number }): void {
    if (options.softness !== undefined) this.holdRate = 1.5 + (1 - options.softness) * 1.6;
    if (options.reboundSpeed !== undefined) {
      this.stiffness = 14 + options.reboundSpeed * 90;
      this.damping = 5.5 + options.reboundSpeed * 4;
    }
    if (options.maxDeformation !== undefined) this.maxDepth = options.maxDeformation;
  }

  /** 按住状态查询（供压力累计判定） */
  get pressing(): boolean {
    return this.hasPress;
  }

  /** 位移场有效半径（3σ 外位移 < 5%，远端贴片可跳过顶点级更新） */
  get activeRadius(): number {
    return this.sigma * 3;
  }

  /** 当前按压点（局部空间，供外壳距离剪枝） */
  get pressPoint(): THREE.Vector3 {
    return this.pressPos;
  }
}
