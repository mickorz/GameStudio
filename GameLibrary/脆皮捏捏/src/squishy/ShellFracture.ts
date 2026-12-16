import * as THREE from 'three';

/**
 * 外壳碎裂系统（P2）
 *
 * Voronoi 球面贴片生成与局部受力脱落的流程：
 *
 * build(seedCount)
 *   ├─> 斐波那契分布在球面撒种子
 *   ├─> 高细分球面三角面按最近种子分组
 *   ├─> 跨组三角面丢弃（缝隙即天然裂纹）
 *   └─> 每组生成独立贴片 Mesh（非索引 双面材质）
 * followDisplacement(sampleFn)   未脱落贴片中心查询软体位移场 跟随变形
 * breakAt(localPoint count)      命中点附近 N 片脱离 回调 onBreak
 * detachedRatio()                脱落比例（90% 判定捏碎完成）
 */
export class ShellFracture {
  readonly group = new THREE.Group();
  private readonly fragments: Fragment[] = [];
  private readonly radius: number;
  private readonly material: THREE.MeshStandardMaterial;
  private readonly localToWorld: (p: THREE.Vector3) => THREE.Vector3;
  onBreak?: (worldPos: THREE.Vector3, isFirst: boolean) => void;
  onDetachRatio?: (ratio: number) => void;

  constructor(radius: number, material: THREE.MeshStandardMaterial, localToWorld: (p: THREE.Vector3) => THREE.Vector3) {
    this.radius = radius;
    this.material = material;
    this.localToWorld = localToWorld;
  }

  /** 生成 Voronoi 球面贴片外壳 */
  build(seedCount: number, rainbow: boolean): void {
    // 斐波那契撒点：球面上近似均匀且不规则的种子分布
    const seeds: THREE.Vector3[] = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < seedCount; i++) {
      const y = 1 - (i / (seedCount - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = golden * i;
      seeds.push(new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r).multiplyScalar(this.radius));
    }

    // 高细分球面：顶点间距远小于种子间距，跨组丢弃只留下窄缝当裂纹
    // 预计算每个顶点的种子归属，避免逐三角形重复扫描
    const geo = new THREE.SphereGeometry(this.radius, 96, 192);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const idx = geo.getIndex()!.array as ArrayLike<number>;
    const v = new THREE.Vector3();
    const vertexSeed = new Int32Array(pos.count);
    const seedsArr = seeds;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      let best = 0, bestD = Infinity;
      for (let s = 0; s < seedsArr.length; s++) {
        const d = v.distanceToSquared(seedsArr[s]);
        if (d < bestD) { bestD = d; best = s; }
      }
      vertexSeed[i] = best;
    }
    const groups: number[][][] = seeds.map(() => []);
    // 三角形全部归属：三顶点中有众数取众数，全不同归第一个顶点的种子
    // 不丢弃任何三角形，外壳无缝；碎片边界自然呈不规则锯齿
    for (let t = 0; t < idx.length; t += 3) {
      const a = vertexSeed[idx[t]], b = vertexSeed[idx[t + 1]], c = vertexSeed[idx[t + 2]];
      const owner = (b === c && b !== a) ? b : a;
      groups[owner].push([idx[t], idx[t + 1], idx[t + 2]]);
    }
    geo.dispose();

    // 每组生成非索引贴片几何
    groups.forEach((tris) => {
      if (tris.length === 0) return;
      const fragGeo = new THREE.BufferGeometry();
      const arr = new Float32Array(tris.length * 9);
      let o = 0;
      for (const tri of tris) {
        for (const vi of tri) {
          v.fromBufferAttribute(pos, vi);
          arr[o++] = v.x; arr[o++] = v.y; arr[o++] = v.z;
        }
      }
      fragGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      fragGeo.computeVertexNormals();
      const mat = this.material.clone();
      if (rainbow) {
        // 彩虹脆皮球：每片随机色相
        mat.color.setHSL(Math.random(), 0.85, 0.6);
      }
      const mesh = new THREE.Mesh(fragGeo, mat);
      mesh.castShadow = true;
      const center = new THREE.Vector3();
      for (const tri of tris) {
        for (const vi of tri) {
          v.fromBufferAttribute(pos, vi);
          center.add(v);
        }
      }
      center.multiplyScalar(1 / (tris.length * 3));
      this.fragments.push({ mesh, center, detached: false, restPositions: null, deformed: false });
      this.group.add(mesh);
    });
  }

  /**
   * 未脱落贴片跟随软体位移场。
   * 剪枝：中心位移为零且未变形过的贴片直接跳过；
   * 变形过的贴片逐顶点采样，使外壳随内芯表面弯曲而非浮动拼图；
   * 变形撤销后回退到整体平移模式。
   */
  followDisplacement(sample: (p: THREE.Vector3, out: THREE.Vector3) => THREE.Vector3): void {
    const tmp = new THREE.Vector3();
    for (const f of this.fragments) {
      if (f.detached) continue;
      sample(f.center, tmp);
      const active = tmp.lengthSq() > 1e-10 || f.deformed;
      if (!active) continue;
      const pos = f.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      // 首次变形时快照原始顶点位置
      if (!f.restPositions) f.restPositions = Float32Array.from(arr);
      const rest = f.restPositions;
      let maxDisp = 0;
      for (let i = 0; i < arr.length; i += 3) {
        tmp.set(rest[i], rest[i + 1], rest[i + 2]);
        sample(tmp, tmp);
        maxDisp = Math.max(maxDisp, tmp.lengthSq());
        arr[i] = rest[i] + tmp.x;
        arr[i + 1] = rest[i + 1] + tmp.y;
        arr[i + 2] = rest[i + 2] + tmp.z;
      }
      pos.needsUpdate = true;
      f.mesh.geometry.computeVertexNormals();
      f.mesh.position.set(0, 0, 0);
      // 位移场归零后退出顶点级模式，后续回到剪枝快速路径
      f.deformed = maxDisp > 1e-10;
    }
  }

  /** 命中点附近 count 片脱离，交给碎片物理 */
  breakAt(localPoint: THREE.Vector3, count: number, spawnFragment: (mesh: THREE.Mesh, vel: THREE.Vector3, angVel: THREE.Vector3) => void): void {
    const alive = this.fragments.filter((f) => !f.detached);
    if (alive.length === 0) return;
    const isFirst = this.fragments.every((f) => !f.detached);
    alive.sort((a, b) => a.center.distanceToSquared(localPoint) - b.center.distanceToSquared(localPoint));
    const worldPos = new THREE.Vector3();
    for (let i = 0; i < Math.min(count, alive.length); i++) {
      const f = alive[i];
      f.detached = true;
      // 冲击方向：沿碎片径向外飞，附带随机扰动与翻滚角速度
      const radial = f.center.clone().normalize();
      const vel = radial.multiplyScalar(1.6 + Math.random() * 1.2);
      vel.x += (Math.random() - 0.5) * 0.8;
      vel.y += 0.8 + Math.random() * 0.6;
      vel.z += (Math.random() - 0.5) * 0.8;
      const angVel = new THREE.Vector3(
        (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12
      );
      spawnFragment(f.mesh, vel, angVel);
    }
    worldPos.copy(localPoint);
    this.localToWorld(worldPos); // 语义：局部转世界，回调方拿世界坐标播声音
    this.onBreak?.(worldPos, isFirst);
    this.onDetachRatio?.(this.detachedRatio());
  }

  /** 脱落比例 0~1 */
  detachedRatio(): number {
    const detached = this.fragments.reduce((n, f) => n + (f.detached ? 1 : 0), 0);
    return this.fragments.length > 0 ? detached / this.fragments.length : 0;
  }

  dispose(): void {
    for (const f of this.fragments) {
      f.mesh.geometry.dispose();
      (f.mesh.material as THREE.Material).dispose();
    }
    this.fragments.length = 0;
    this.group.clear();
  }
}

/** 内部碎片记录 */
interface Fragment {
  mesh: THREE.Mesh;
  center: THREE.Vector3;
  detached: boolean;
  /** 顶点原始位置副本（顶点级跟随变形用，仅在贴片变形过时非 null） */
  restPositions: Float32Array | null;
  /** 顶点是否已变形（决定 position 是 rest+disp 还是整体平移） */
  deformed: boolean;
}
