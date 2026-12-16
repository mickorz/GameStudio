import * as THREE from 'three';
import { SeededRandom } from '../SeededRandom.ts';

/**
 * 其余四种物体的参数化变形（Batch 1 统一 warp 机制）。
 * 全部是纯函数：内芯与外壳共用同一 warp，缩放系数不同即可贴合。
 */

/** 非对称椭球（流心鸡蛋）：上尖下圆 */
export function eggWarp(p: THREE.Vector3, seed = 3): THREE.Vector3 {
  const rnd = new SeededRandom(seed);
  const asym = 1 + rnd.gaussian() * 0.02;
  // y>0 半边收窄成尖头，y<0 保持圆润
  const taper = p.y > 0 ? 1 - 0.16 * p.y * p.y : 1 + 0.04 * p.y * p.y;
  return new THREE.Vector3(
    p.x * 0.82 * taper,
    p.y * 1.18 * asym,
    p.z * 0.82 * taper
  );
}

/** 巧克力雪糕：竖直胶囊轮廓（中段直壁 + 圆头） */
export function iceCreamWarp(p: THREE.Vector3, seed = 11): THREE.Vector3 {
  const rnd = new SeededRandom(seed);
  const wob = 1 + rnd.gaussian() * 0.015;
  // 竖向拉伸 + 轻微宽度抖动（近似胶囊轮廓）
  const stretch = 1.38 - 0.18 * Math.abs(p.y);
  return new THREE.Vector3(
    p.x * 0.78 * wob,
    p.y * stretch,
    p.z * 0.78 * wob
  );
}

/** 草莓：心形椭球（顶部宽、底部收尖） */
export function strawberryWarp(p: THREE.Vector3, seed = 21): THREE.Vector3 {
  const rnd = new SeededRandom(seed);
  const lean = rnd.gaussian() * 0.03;
  // y<0 向下收窄成尖底
  const taper = p.y < 0 ? 1 + 0.55 * p.y * p.y : 1;
  return new THREE.Vector3(
    p.x * 0.98 * taper + lean * p.y,
    p.y * 1.12,
    p.z * 0.98 * taper
  );
}

/** 彩虹脆皮球：单位球恒等变形（轻微不规则起伏） */
export function rainbowWarp(p: THREE.Vector3, seed = 31): THREE.Vector3 {
  const rnd = new SeededRandom(seed);
  const a = rnd.range(0, Math.PI), b = rnd.range(0, Math.PI);
  const bump = 1 + 0.02 * Math.sin(6 * Math.atan2(p.z, p.x) + a) * Math.cos(5 * Math.asin(p.y) + b);
  return p.clone().multiplyScalar(bump);
}

/** 草莓装饰：表面籽（InstancedMesh）+ 顶部冠叶 */
export function createStrawberryDecorations(warp: (p: THREE.Vector3) => THREE.Vector3, seed = 21): THREE.Object3D[] {
  const rnd = new SeededRandom(seed + 1);
  const parts: THREE.Object3D[] = [];

  // 表面籽：斐波那契撒点落在变形后的表面上
  const count = 60;
  const seedGeo = new THREE.SphereGeometry(0.022, 6, 4);
  seedGeo.scale(1, 1.5, 1);
  const seedMat = new THREE.MeshStandardMaterial({ color: '#fff3c4', roughness: 0.4 });
  const inst = new THREE.InstancedMesh(seedGeo, seedMat, count);
  const dummy = new THREE.Object3D();
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 0.92 - (i / (count - 1)) * 1.75;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i + rnd.gaussian() * 0.25;
    const onSphere = new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);
    const pos = warp(onSphere).multiplyScalar(1.01);
    dummy.position.copy(pos);
    // 籽沿法线方向微倾（近似：指向原点反向）
    dummy.lookAt(0, 0, 0);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.castShadow = true;
  parts.push(inst);

  // 顶部冠叶：5 片小叶环绕
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.07, 0.08, 0.16, 0);
  leafShape.quadraticCurveTo(0.07, -0.08, 0, 0);
  const leafMat = new THREE.MeshStandardMaterial({ color: '#3d8b37', roughness: 0.55, side: THREE.DoubleSide });
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.ShapeGeometry(leafShape, 6), leafMat);
    const angle = (i / 5) * Math.PI * 2;
    leaf.position.set(Math.cos(angle) * 0.12, warp(new THREE.Vector3(0, 1, 0)).y * 0.96, Math.sin(angle) * 0.12);
    leaf.rotation.set(-Math.PI / 2 + 0.5, -angle, 0);
    leaf.castShadow = true;
    parts.push(leaf);
  }
  return parts;
}
