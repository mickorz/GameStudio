import * as THREE from 'three';
import { SeededRandom } from '../SeededRandom.ts';

/**
 * 苹果参数化造型（Batch 1 样板）
 *
 * 生成流程：
 *
 * appleWarp(unitPoint seed)        单位球面点变形到苹果曲面
 *   ├─> 纬度水平半径直接取原始球面纬度（不重映射）
 *   ├─> 轮廓半径函数：上宽下窄 + 顶部底部收口（lathe 风格）
 *   └─> 五瓣轮廓：全域微起伏 底部增强
 * createAppleDecorations(seed)     果柄（TubeGeometry）+ 叶片（ShapeGeometry）
 *
 * warp 是纯函数：内芯几何与外壳贴片共用，保证任意细分下贴合。
 *
 * 重要教训：凹陷绝不能用 y 向挤压或纬度重映射实现——极区纬度行
 * 天然密集，任何压缩都会让成千上万个三角形退化（面积趋零），
 * 与跨贴片深度冲突叠加成表面块状伪影。收口只作用于半径维度，
 * 纬度参数保持球面原始分布，数学上保证三角形不退化。
 */
export function appleWarp(p: THREE.Vector3, seed = 7): THREE.Vector3 {
  const rnd = new SeededRandom(seed);
  const phase = rnd.next() * Math.PI * 2;      // 五瓣相位
  const tilt = rnd.gaussian() * 0.04;          // 轻微不对称

  const y0 = p.y;
  const theta = Math.atan2(p.z, p.x);
  // 纬度水平半径直接用原始球面纬度
  const sinPhi = Math.sqrt(Math.max(0, 1 - y0 * y0));

  // 轮廓半径（lathe 风格，只做非零系数的乘法）：
  // 上宽下窄 + 五瓣。注意：顶部底部不加收口项——球面纬度的 sinPhi
  // 本身自然收口成圆顶，任何额外的收口系数都会与 sinPhi 叠加双重收缩，
  // 把极区三角形压成零面积退化，与跨贴片深度冲突叠加成块状伪影。
  let r = 1 + 0.15 * y0;
  const lobeAmp = 0.02 + 0.08 * Math.pow(Math.max(0, -y0), 1.5);  // 五瓣 底部增强
  r *= 1 + lobeAmp * Math.cos(theta * 5 + phase);

  return new THREE.Vector3(
    sinPhi * r * Math.cos(theta),
    y0 * 0.95 + tilt * sinPhi,
    sinPhi * r * Math.sin(theta)
  );
}

/** 果柄材质 */
function stemMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: '#5d4037', roughness: 0.85 });
}

/** 叶片材质（双面：叶片薄面片正反都要可见） */
function leafMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: '#4a7c2f', roughness: 0.6, side: THREE.DoubleSide });
}

/**
 * 生成苹果装饰：果柄 + 两片叶片。
 * 位置基于单位苹果顶部（y 约 0.82），由调用方整体挂到 root。
 */
export function createAppleDecorations(seed = 7): THREE.Object3D[] {
  const rnd = new SeededRandom(seed + 1);
  const parts: THREE.Object3D[] = [];
  const topY = 0.82;

  // 果柄：沿曲线的管体，顶端微微弯折
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, topY, 0),
    new THREE.Vector3(0.02, topY + 0.18, 0.01),
    new THREE.Vector3(0.07, topY + 0.34, 0.03)
  ]);
  const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.032, 8), stemMaterial());
  stem.castShadow = true;
  stem.rotation.z = rnd.gaussian() * 0.2;
  parts.push(stem);

  // 叶片：椭圆轮廓的薄面片，朝向固定（随机全转易侧对相机退化成一条线）
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.09, 0.05, 0.22, 0.01);
  leafShape.quadraticCurveTo(0.09, -0.05, 0, 0);
  for (let i = 0; i < 2; i++) {
    const leaf = new THREE.Mesh(
      new THREE.ShapeGeometry(leafShape, 8),
      leafMaterial()
    );
    leaf.position.set(0.04 + i * 0.06, topY + 0.16 + i * 0.1, 0.03);
    leaf.rotation.set(
      -Math.PI / 3,
      0.6 + i * 0.8,
      0.2
    );
    leaf.castShadow = true;
    leaf.scale.setScalar(1.4 + i * 0.35);
    parts.push(leaf);
  }
  return parts;
}
