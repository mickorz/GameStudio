import * as THREE from 'three';

/**
 * 碎片轻量物理（P2）
 *
 * 碎片与碎屑的抛落流程：
 *
 * spawn(mesh vel angVel)     碎片脱离外壳时加入
 * spawnCrumbs(pos count)     碎裂瞬间从 InstancedMesh 池撒细小碎屑
 * update(dt)
 *   ├─> 重力积分 速度更新
 *   ├─> 位置与旋转积分
 *   ├─> 落地弹跳（速度衰减 0.35）
 *   └─> 超时或多次弹跳后淡出回收
 */
export class FragmentPhysics {
  private readonly items: PhysicalFragment[] = [];
  private readonly crumbs: THREE.InstancedMesh;
  private readonly crumbStates: Crumb[] = [];
  private readonly dummy = new THREE.Object3D();

  private readonly groundY: number;
  /** 碎片落地轻响回调（立体声像） */
  onLand?: (strength: number, worldX: number) => void;
  private lastLandSound = 0;

  constructor(scene: THREE.Scene, groundY: number, onLand?: (strength: number, worldX: number) => void) {
    this.groundY = groundY;
    this.onLand = onLand;
    // 细小碎屑池：小四面体 InstancedMesh 批量渲染
    const geo = new THREE.TetrahedronGeometry(0.035);
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 });
    this.crumbs = new THREE.InstancedMesh(geo, mat, 80);
    this.crumbs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.crumbs.count = 80;
    this.crumbs.frustumCulled = false;
    // 初始全部藏到地面以下
    this.dummy.position.set(0, -10, 0);
    this.dummy.updateMatrix();
    for (let i = 0; i < 80; i++) this.crumbs.setMatrixAt(i, this.dummy.matrix);
    scene.add(this.crumbs);
  }

  /** 添加一片外壳碎片（脱离后恢复投影） */
  spawn(mesh: THREE.Mesh, vel: THREE.Vector3, angVel: THREE.Vector3, onDone?: (mesh: THREE.Mesh) => void): void {
    mesh.castShadow = true;
    this.items.push({ mesh, vel, angVel, life: 0, bounces: 0, onDone });
  }

  /** 碎裂瞬间撒细小碎屑，color 跟随外壳色 */
  spawnCrumbs(pos: THREE.Vector3, count: number, color?: THREE.Color): void {
    let spawned = 0;
    for (let i = 0; i < this.crumbStates.length && spawned < count; i++) {
      if (!this.crumbStates[i].alive) {
        const c = this.crumbStates[i];
        c.alive = true;
        c.life = 0;
        c.pos.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3));
        c.vel.set((Math.random() - 0.5) * 2.4, 1.2 + Math.random() * 1.6, (Math.random() - 0.5) * 2.4);
        c.scale = 0.6 + Math.random() * 0.9;
        if (color) this.crumbs.setColorAt(i, color);
        spawned++;
      }
    }
    for (let i = this.crumbStates.length; i < 80 && spawned < count; i++) {
      this.crumbStates.push({
        alive: true, life: 0,
        pos: pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3)),
        vel: new THREE.Vector3((Math.random() - 0.5) * 2.4, 1.2 + Math.random() * 1.6, (Math.random() - 0.5) * 2.4),
        scale: 0.6 + Math.random() * 0.9
      });
      spawned++;
    }
  }

  update(dt: number): void {
    dt = Math.min(dt, 1 / 30);
    // 外壳碎片
    for (let i = this.items.length - 1; i >= 0; i--) {
      const f = this.items[i];
      f.life += dt;
      f.vel.y -= 9.8 * dt;
      f.mesh.position.addScaledVector(f.vel, dt);
      f.mesh.rotation.x += f.angVel.x * dt;
      f.mesh.rotation.y += f.angVel.y * dt;
      f.mesh.rotation.z += f.angVel.z * dt;
      if (f.mesh.position.y < this.groundY && f.vel.y < 0) {
        f.mesh.position.y = this.groundY;
        f.vel.y *= -0.35;
        f.vel.x *= 0.7;
        f.vel.z *= 0.7;
        f.angVel.multiplyScalar(0.6);
        f.bounces++;
        // 首次落地播轻响（节流 80ms，避免碎片风暴时的节点堆积）
        if (f.bounces === 1 && this.onLand) {
          const now = performance.now();
          if (now - this.lastLandSound > 80) {
            this.lastLandSound = now;
            this.onLand(Math.min(1, Math.abs(f.vel.y) / 4), f.mesh.position.x);
          }
        }
      }
      if (f.bounces > 2 && f.vel.lengthSq() < 0.05) f.vel.set(0, 0, 0);
      // 静置 2.5 秒后淡出
      if (f.life > 2.5) {
        const mat = f.mesh.material as THREE.MeshStandardMaterial;
        mat.transparent = true;
        mat.opacity = Math.max(0, 1 - (f.life - 2.5) / 1.2);
        if (mat.opacity <= 0) {
          this.items.splice(i, 1);
          f.onDone?.(f.mesh);
        }
      }
    }
    // 细小碎屑
    for (let i = 0; i < this.crumbStates.length; i++) {
      const c = this.crumbStates[i];
      if (!c.alive) continue;
      c.life += dt;
      c.vel.y -= 9.8 * dt;
      c.pos.addScaledVector(c.vel, dt);
      if (c.pos.y < this.groundY + 0.02) {
        c.pos.y = this.groundY + 0.02;
        c.vel.y *= -0.3;
        c.vel.x *= 0.6;
        c.vel.z *= 0.6;
      }
      if (c.life > 2.2) c.alive = false;
      this.dummy.position.copy(c.pos);
      this.dummy.rotation.set(c.life * 9, c.life * 7, 0);
      this.dummy.scale.setScalar(c.scale);
      this.dummy.updateMatrix();
      this.crumbs.setMatrixAt(i, this.dummy.matrix);
    }
    this.crumbs.instanceMatrix.needsUpdate = true;
    if (this.crumbs.instanceColor) this.crumbs.instanceColor.needsUpdate = true;
  }

  dispose(scene: THREE.Scene): void {
    for (const f of this.items) f.onDone?.(f.mesh);
    this.items.length = 0;
    scene.remove(this.crumbs);
    this.crumbs.geometry.dispose();
    (this.crumbs.material as THREE.Material).dispose();
  }
}

interface PhysicalFragment {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
  life: number;
  bounces: number;
  onDone?: (mesh: THREE.Mesh) => void;
}

interface Crumb {
  alive: boolean;
  life: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
}
