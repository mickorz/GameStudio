import * as THREE from 'three';

/**
 * 网格增厚（Batch 3）：把单面 Voronoi 贴片变成有厚度的脆壳碎片。
 *
 * 流程：
 *
 * thicken(outerGeometry thickness)
 *   ├─> 输入必须带平滑法线（ShellFracture 用解析微分生成）
 *   ├─> 内表面顶点 = 外顶点沿法线向内偏移 thickness
 *   ├─> 有向边统计：反向边不存在的边即碎片开边界（断面）
 *   ├─> 断面：每条边界边生成两个侧面三角形（绕序已推导验证 法线取 flat 面法线）
 *   └─> groups: [外表面 -> 材质0 蜡壳] [内表面+断面 -> 材质1 断面蜡色]
 *
 * 注意：全程不调用 computeVertexNormals —— 非索引几何的顶点不共享，
 * 该方法产出的是逐面片 flat 法线，会造成块状着色。所有法线显式组装。
 *
 * 输入必须是非索引几何（碎片生成已保证）。
 */
export function thicken(outerGeometry: THREE.BufferGeometry, thickness: number): THREE.BufferGeometry {
  const pos = outerGeometry.getAttribute('position') as THREE.BufferAttribute;
  const nrm = outerGeometry.getAttribute('normal') as THREE.BufferAttribute;
  if (!nrm) throw new Error('thicken: 输入几何必须带平滑法线');
  const arr = pos.array as Float32Array;
  const nrmArr = nrm.array as Float32Array;
  const triCount = arr.length / 9;

  // 内表面顶点：沿（解析）法线向内偏移
  const inner = new Float32Array(arr.length);
  const innerNrm = new Float32Array(nrmArr.length);
  for (let i = 0; i < pos.count; i++) {
    inner[i * 3] = arr[i * 3] - nrmArr[i * 3] * thickness;
    inner[i * 3 + 1] = arr[i * 3 + 1] - nrmArr[i * 3 + 1] * thickness;
    inner[i * 3 + 2] = arr[i * 3 + 2] - nrmArr[i * 3 + 2] * thickness;
    innerNrm[i * 3] = nrmArr[i * 3];
    innerNrm[i * 3 + 1] = nrmArr[i * 3 + 1];
    innerNrm[i * 3 + 2] = nrmArr[i * 3 + 2];
  }

  // 有向边统计：碎片内出现而反向未出现的边 = 开边界（断面）
  const q = (v: number): string => v.toFixed(4);
  const dirKeys = new Set<string>();
  const firstDir = new Map<string, [number, number]>();
  const edgeKey = (a: number, b: number): string =>
    `${q(arr[a * 3])},${q(arr[a * 3 + 1])},${q(arr[a * 3 + 2])}|${q(arr[b * 3])},${q(arr[b * 3 + 1])},${q(arr[b * 3 + 2])}`;
  for (let t = 0; t < triCount; t++) {
    const i = t * 3;
    const pairs: [number, number][] = [[i, i + 1], [i + 1, i + 2], [i + 2, i]];
    for (const [a, b] of pairs) {
      const key = edgeKey(a, b);
      dirKeys.add(key);
      if (!firstDir.has(key)) firstDir.set(key, [a, b]);
    }
  }
  const boundary: [number, number][] = [];
  for (const pair of firstDir.values()) {
    const [a, b] = pair;
    if (!dirKeys.has(edgeKey(b, a))) boundary.push([a, b]);
  }

  // 组装：外表面（顶点+法线原样）+ 内表面（绕序反转）+ 断面（flat 面法线）
  const outerVerts = triCount * 3;
  const innerVerts = triCount * 3;
  const sideVerts = boundary.length * 6;
  const result = new Float32Array((outerVerts + innerVerts + sideVerts) * 3);
  const resultNrm = new Float32Array((outerVerts + innerVerts + sideVerts) * 3);
  result.set(arr, 0);
  resultNrm.set(nrmArr, 0);
  for (let t = 0; t < triCount; t++) {
    const s = t * 9;
    const d = outerVerts * 3 + t * 9;
    // 绕序反转 ABC -> ACB
    result[d] = inner[s];     result[d + 1] = inner[s + 1]; result[d + 2] = inner[s + 2];       // A'
    result[d + 3] = inner[s + 6]; result[d + 4] = inner[s + 7]; result[d + 5] = inner[s + 8]; // C'
    result[d + 6] = inner[s + 3]; result[d + 7] = inner[s + 4]; result[d + 8] = inner[s + 5]; // B'
    // 内表面法线与外表面一致（法线方向与三角形绕序无关）
    resultNrm[d] = nrmArr[s];         resultNrm[d + 1] = nrmArr[s + 1]; resultNrm[d + 2] = nrmArr[s + 2];
    resultNrm[d + 3] = nrmArr[s + 6]; resultNrm[d + 4] = nrmArr[s + 7]; resultNrm[d + 5] = nrmArr[s + 8];
    resultNrm[d + 6] = nrmArr[s + 3]; resultNrm[d + 7] = nrmArr[s + 4]; resultNrm[d + 8] = nrmArr[s + 5];
  }
  let w = (outerVerts + innerVerts) * 3;
  let wn = (outerVerts + innerVerts) * 3;
  for (const [a, b] of boundary) {
    // 断面 quad 顶点（绕序已推导：法线朝裂纹开口），法线取该 quad 的 flat 面法线
    const pA = [arr[a * 3], arr[a * 3 + 1], arr[a * 3 + 2]];
    const pB = [arr[b * 3], arr[b * 3 + 1], arr[b * 3 + 2]];
    const pAin = [inner[a * 3], inner[a * 3 + 1], inner[a * 3 + 2]];
    const pBin = [inner[b * 3], inner[b * 3 + 1], inner[b * 3 + 2]];
    const tris: number[][][] = [[pB, pA, pAin], [pB, pAin, pBin]];
    for (const tri of tris) {
      const e1 = [tri[1][0] - tri[0][0], tri[1][1] - tri[0][1], tri[1][2] - tri[0][2]];
      const e2 = [tri[2][0] - tri[0][0], tri[2][1] - tri[0][1], tri[2][2] - tri[0][2]];
      const fn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const len = Math.sqrt(fn[0] * fn[0] + fn[1] * fn[1] + fn[2] * fn[2]) || 1;
      fn[0] /= len; fn[1] /= len; fn[2] /= len;
      for (const vert of tri) {
        result[w++] = vert[0]; result[w++] = vert[1]; result[w++] = vert[2];
        resultNrm[wn++] = fn[0]; resultNrm[wn++] = fn[1]; resultNrm[wn++] = fn[2];
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(result, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(resultNrm, 3));
  // UV 传递：外/内表面同索引同 UV，断面按顶点索引取原 UV
  const srcUv = outerGeometry.getAttribute('uv') as THREE.BufferAttribute | null;
  if (srcUv) {
    const uv = new Float32Array((outerVerts + innerVerts + sideVerts) * 2);
    for (let t = 0; t < triCount * 3; t++) {
      uv[t * 2] = srcUv.array[t * 2] as number;
      uv[t * 2 + 1] = srcUv.array[t * 2 + 1] as number;
    }
    for (let t = 0; t < triCount * 3; t++) {
      const d = (outerVerts + t) * 2;
      uv[d] = srcUv.array[t * 2] as number;
      uv[d + 1] = srcUv.array[t * 2 + 1] as number;
    }
    let uw = (outerVerts + innerVerts) * 2;
    for (const [a, b] of boundary) {
      for (const vi of [b, a, a, b]) {
        uv[uw++] = srcUv.array[vi * 2] as number;
        uv[uw++] = srcUv.array[vi * 2 + 1] as number;
      }
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  // 材质组：外表面用蜡壳材质，内表面与断面用断面材质
  geo.addGroup(0, outerVerts, 0);
  geo.addGroup(outerVerts, innerVerts + sideVerts, 1);
  return geo;
}
