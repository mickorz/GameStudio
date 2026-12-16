import * as THREE from 'three';
import { thicken } from './ShellThickness.ts';

/** 外壳生成参数：warp 纯函数 + Voronoi 碎裂配置 + 增厚厚度 */
export interface ShellBuildOptions {
  /** 单位球面点变形到目标形状（与内芯共用，保证贴合） */
  warp: (p: THREE.Vector3) => THREE.Vector3;
  fragmentCount: number;
  /** 壳层厚度（局部单位），0 为单面薄壳 */
  thickness: number;
  /** 随机种子（碎片分布可复现） */
  seed: number;
  /** 外表面蜡壳材质 */
  shellMaterial: THREE.MeshStandardMaterial;
  /** 内表面与断面材质 */
  sectionMaterial: THREE.MeshStandardMaterial;
  /** 外壳半径系数 */
  radius: number;
  /** 彩虹模式：每片随机色相 */
  rainbow?: boolean;
}

/**
 * 外壳碎裂系统（P2）
 *
 * Voronoi 球面贴片生成与局部受力脱落的流程：
 *
 * build(opts)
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
  private readonly localToWorld: (p: THREE.Vector3) => THREE.Vector3;
  onBreak?: (worldPos: THREE.Vector3, isFirst: boolean) => void;
  onDetachRatio?: (ratio: number) => void;

  constructor(localToWorld: (p: THREE.Vector3) => THREE.Vector3) {
    this.localToWorld = localToWorld;
  }

  /** 生成 Voronoi 贴片外壳（单位球面分组，warp 到目标形状后增厚） */
  build(opts: ShellBuildOptions): void {
    const { warp } = opts;
    const radius = opts.radius;

    // 斐波那契撒点：球面上近似均匀且不规则的种子分布（在单位球上分组保证均匀）
    const seeds: THREE.Vector3[] = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < opts.fragmentCount; i++) {
      const y = 1 - (i / (opts.fragmentCount - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = golden * i;
      seeds.push(new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r));
    }

    // 高细分球面：顶点间距远小于种子间距，跨组丢弃只留下窄缝当裂纹
    // 预计算每个顶点的种子归属，避免逐三角形重复扫描
    // 单位球面分组（保证 Voronoi 均匀），顶点 warp 后再乘外壳半径
    const geo = new THREE.SphereGeometry(1, 96, 192);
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

    // 每组生成非索引贴片：单位球面顶点 → warp 到形状 → 增厚
    // 法线用解析微分（非索引几何的 computeVertexNormals 是逐面片的 flat 法线，
    // 会产生块状着色；解析法线连续且跨贴片天然一致）
    const hDiff = 0.002;
    const tmpP = new THREE.Vector3();
    const sphAt = (phi: number, theta: number, out: THREE.Vector3): THREE.Vector3 => {
      const s = Math.sin(phi);
      return out.set(s * Math.cos(theta), Math.cos(phi), s * Math.sin(theta));
    };
    groups.forEach((tris) => {
      if (tris.length === 0) return;
      const flatGeo = new THREE.BufferGeometry();
      const arr = new Float32Array(tris.length * 9);
      const nrmArr = new Float32Array(tris.length * 9);
      const uvs = new Float32Array(tris.length * 6);
      let o = 0;
      let no = 0;
      let uo = 0;
      for (const tri of tris) {
        for (const vi of tri) {
          v.fromBufferAttribute(pos, vi);
          // 球面 UV（以 warp 前的单位球位置参数化，保证纹理均匀不随变形拉伸）
          uvs[uo++] = Math.atan2(v.z, v.x) / (Math.PI * 2) + 0.5;
          uvs[uo++] = Math.asin(Math.max(-1, Math.min(1, v.y))) / Math.PI + 0.5;
          // 解析法线：对参数化 (phi, theta) 做中心差分
          const phi = Math.acos(Math.max(-1, Math.min(1, v.y)));
          const theta = Math.atan2(v.z, v.x);
          sphAt(phi + hDiff, theta, tmpP);
          const pPhiP = warp(tmpP).clone();
          sphAt(phi - hDiff, theta, tmpP);
          const pPhiM = warp(tmpP).clone();
          sphAt(phi, theta + hDiff, tmpP);
          const pThetaP = warp(tmpP).clone();
          sphAt(phi, theta - hDiff, tmpP);
          const pThetaM = warp(tmpP).clone();
          const dTheta = pThetaP.sub(pThetaM).multiplyScalar(1 / (2 * hDiff));
          const dPhi = pPhiP.sub(pPhiM).multiplyScalar(1 / (2 * hDiff));
          // dTheta x dPhi = 径向朝外（球面已验证）
          const n = dTheta.cross(dPhi).normalize();
          nrmArr[no++] = n.x; nrmArr[no++] = n.y; nrmArr[no++] = n.z;
          const w = warp(v).multiplyScalar(radius);
          arr[o++] = w.x; arr[o++] = w.y; arr[o++] = w.z;
        }
      }
      flatGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      flatGeo.setAttribute('normal', new THREE.BufferAttribute(nrmArr, 3));
      flatGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      // 增厚为实体脆壳，0 厚度保持单面薄壳（法线由 thicken 从输入继承）
      const fragGeo = opts.thickness > 0
        ? thicken(flatGeo, opts.thickness)
        : flatGeo;
      if (opts.thickness > 0) flatGeo.dispose();
      // 外表面材质每片独立（彩虹随机色相），断面共享
      const shellMat = opts.shellMaterial.clone();
      if (opts.rainbow) {
        shellMat.color.setHSL(Math.random(), 0.85, 0.6);
      }
      const mesh = new THREE.Mesh(fragGeo, opts.thickness > 0 ? [shellMat, opts.sectionMaterial] : shellMat);
      // 完整壳的贴片不投也不收阴影：
      // 投影——贴片间自阴影 z-fighting；接收——内芯（间隙仅 0.035）的影子漏到壳背面形成块状 acne。
      // 壳背光面靠光照衰减表现；碎片脱落进入物理后由 FragmentPhysics 恢复阴影标记。
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      // 碎片中心取变形后外表面顶点均值（增厚内表面不影响几何中心量级）
      const center = new THREE.Vector3();
      const outerVerts = arr.length / 3;
      for (let i = 0; i < outerVerts; i++) {
        center.x += arr[i * 3]; center.y += arr[i * 3 + 1]; center.z += arr[i * 3 + 2];
      }
      center.multiplyScalar(1 / outerVerts);
      const frag: Fragment = { mesh, center, detached: false, restPositions: null, deformed: false, outerVerts };
      this.fragments.push(frag);
      this.group.add(mesh);
      // 完整壳状态下只渲染外表面：相邻贴片的断面侧壁互相重叠（同边界同厚度），
      // 双面相反法线叠加会产生沿贴片边界的明暗冲突网格。碎片脱离时再恢复完整实体。
      this.setFragmentGroups(frag, false);
    });
  }

  /** 切换贴片材质组：完整壳只画外表面，脱离后画完整实体（断面+内表面） */
  private setFragmentGroups(f: Fragment, solid: boolean): void {
    const geo = f.mesh.geometry;
    geo.clearGroups();
    geo.addGroup(0, f.outerVerts, 0);
    if (solid) {
      geo.addGroup(f.outerVerts, geo.getAttribute('position').count - f.outerVerts, 1);
    }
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
      // 关键：不重算法线！非索引贴片的 computeVertexNormals 是逐面片的，
      // 会覆盖 build 时的全局平滑法线，产生沿贴片边界的块状明暗伪影。
      // 位移场是小变形，原始平滑法线误差可忽略。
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
      // 脱离后恢复完整实体渲染（断面可见）
      this.setFragmentGroups(f, true);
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
      const mats = Array.isArray(f.mesh.material) ? f.mesh.material : [f.mesh.material];
      for (const m of mats) m.dispose();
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
  /** 外表面顶点数（材质组切换用） */
  outerVerts: number;
}
