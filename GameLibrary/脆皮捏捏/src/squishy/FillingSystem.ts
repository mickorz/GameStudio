import * as THREE from 'three';

/**
 * 爆浆系统（P4）
 *
 * MVP 不做流体模拟：可变色的流心液滴 + 落地摊平动画。
 *
 * 流程：
 *
 * burst(worldPos)          内芯深压超过阈值时喷出液滴
 *   └─> 从 InstancedMesh 池激活 N 滴 初速度朝抛洒方向
 * update(dt)
 *   ├─> 重力积分 抛物线飞行
 *   ├─> 落地进入摊平状态（scaleY 收缩 scaleXZ 扩张）
 *   └─> 静置超时后回收进池
 */
export class FillingSystem {
  private readonly mesh: THREE.InstancedMesh;
  private readonly drops: Drop[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly capacity: number;

  private readonly groundY: number;

  constructor(scene: THREE.Scene, color: string, capacity = 40, groundY = 0) {
    this.groundY = groundY;
    this.capacity = capacity;
    const geo = new THREE.SphereGeometry(0.075, 10, 8);
    const mat = new THREE.MeshStandardMaterial({
      color, roughness: 0.15, metalness: 0,
      transparent: true, opacity: 0.92
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    // 初始化全部藏在地面下
    this.dummy.position.set(0, -10, 0);
    this.dummy.scale.setScalar(0.001);
    this.dummy.updateMatrix();
    for (let i = 0; i < capacity; i++) {
      this.drops.push({ alive: false, state: 'hidden', life: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(), squash: 0 });
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    scene.add(this.mesh);
  }

  /** 从爆口喷出 count 滴流心 */
  burst(worldPos: THREE.Vector3, count: number): void {
    let spawned = 0;
    for (let i = 0; i < this.capacity && spawned < count; i++) {
      const d = this.drops[i];
      if (d.alive) continue;
      d.alive = true;
      d.state = 'fly';
      d.life = 0;
      d.squash = 0;
      d.pos.copy(worldPos);
      const a = Math.random() * Math.PI * 2;
      d.vel.set(Math.cos(a) * (0.8 + Math.random() * 1.6), 2.2 + Math.random() * 1.4, Math.sin(a) * (0.8 + Math.random() * 1.6));
      spawned++;
    }
  }

  update(dt: number): void {
    dt = Math.min(dt, 1 / 30);
    for (let i = 0; i < this.capacity; i++) {
      const d = this.drops[i];
      if (!d.alive) continue;
      d.life += dt;
      if (d.state === 'fly') {
        d.vel.y -= 9.8 * dt;
        d.pos.addScaledVector(d.vel, dt);
        if (d.pos.y <= this.groundY + 0.02) {
          d.pos.y = this.groundY + 0.02;
          d.state = 'puddle';
        }
      } else if (d.state === 'puddle') {
        // 摊平：垂直压扁 水平扩张
        d.squash = Math.min(1, d.squash + dt * 3.5);
        if (d.life > 4) {
          d.alive = false;
          d.state = 'hidden';
        }
      }
      const s = d.state === 'puddle' ? d.squash : 0;
      this.dummy.position.copy(d.pos);
      this.dummy.scale.set(1 + s * 1.8, 1 - s * 0.82, 1 + s * 1.8);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

interface Drop {
  alive: boolean;
  state: 'hidden' | 'fly' | 'puddle';
  life: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  squash: number;
}
