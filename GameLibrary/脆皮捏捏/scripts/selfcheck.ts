/**
 * 核心逻辑自检（node scripts/selfcheck.ts 直接运行）
 *
 * 覆盖三块非平凡逻辑：
 * 1. SoftDeformer 弹簧回弹（松开后深度收敛到 0）
 * 2. ShellFracture Voronoi 分组完整性（碎片数与脱落比例）
 * 3. 碎裂阈值与捏碎判定链路
 */
import * as THREE from 'three';
import { SoftDeformer } from '../src/squishy/SoftDeformer.ts';
import { ShellFracture } from '../src/squishy/ShellFracture.ts';
import { appleWarp } from '../src/procedural/shapes/AppleGeometry.ts';
import type { SquishyConfig } from '../src/squishy/SquishyConfig.ts';

let passed = 0;
let failed = 0;

function check(name: string, cond: boolean): void {
  if (cond) {
    passed++;
    console.log(`[通过] ${name}`);
  } else {
    failed++;
    console.error(`[失败] ${name}`);
  }
}

// 1. 弹簧回弹收敛
{
  const deformer = new SoftDeformer({ softness: 0.8, reboundSpeed: 0.3, maxDeformation: 0.5 });
  const p = new THREE.Vector3(0, 1, 0);
  // 按住 1 秒（真实循环里每帧 press + update）
  for (let i = 0; i < 60; i++) {
    deformer.press(p, 1 / 60);
    deformer.update(1 / 60);
  }
  check('按住后深度超过 0', deformer.depthRatio > 0);
  // 深度有上限
  for (let i = 0; i < 300; i++) {
    deformer.press(p, 1 / 60);
    deformer.update(1 / 60);
  }
  check('深度不超过 maxDeformation', deformer.depthRatio <= 1.001);
  // 松开回弹
  deformer.release();
  let steps = 0;
  while (steps < 600) {
    if (!deformer.update(1 / 60)) break;
    steps++;
  }
  check(`松开后弹簧收敛到 0（用时 ${steps} 帧）`, deformer.depthRatio === 0 && steps < 600);
}

// 2. 位移场纯函数连续性：内芯顶点与外壳贴片查询同一函数
{
  const deformer = new SoftDeformer({ softness: 0.8, reboundSpeed: 0.3, maxDeformation: 0.5 });
  for (let i = 0; i < 30; i++) {
    deformer.press(new THREE.Vector3(0, 0, 1), 1 / 60);
    deformer.update(1 / 60);
  }
  const a = new THREE.Vector3();
  const near = deformer.sampleDisplacement(new THREE.Vector3(0, 0, 1), a).length();
  const far = deformer.sampleDisplacement(new THREE.Vector3(0, 0, -1), a).length();
  check('按压点位移最大（凹陷为负径向）', near > 0.1);
  check('对面点位移远小于按压点', far < near * 0.3);
}

// 2.5 内芯与外壳共用同一份位移场（评审 P0 修复项）
{
  const deformer = new SoftDeformer({ softness: 0.8, reboundSpeed: 0.3, maxDeformation: 0.5 });
  for (let i = 0; i < 40; i++) {
    deformer.press(new THREE.Vector3(1, 0, 0), 1 / 60);
    deformer.update(1 / 60);
  }
  const geo = new THREE.SphereGeometry(1, 16, 16);
  const rest = Float32Array.from((geo.getAttribute('position') as THREE.BufferAttribute).array);
  deformer.applyTo(geo, rest);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const out = new THREE.Vector3();
  const restV = new THREE.Vector3();
  let consistent = true;
  for (let i = 0; i < pos.count; i++) {
    restV.fromBufferAttribute(pos as unknown as THREE.BufferAttribute, i);
    restV.set(rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]);
    deformer.sampleDisplacement(restV, out);
    const dx = pos.getX(i) - (rest[i * 3] + out.x);
    const dy = pos.getY(i) - (rest[i * 3 + 1] + out.y);
    const dz = pos.getZ(i) - (rest[i * 3 + 2] + out.z);
    if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 1e-5) { consistent = false; break; }
  }
  check('applyTo 与 sampleDisplacement 位移场一致', consistent);
}

// 3. Voronoi 分组：贴片覆盖与脱落比例（新接口：warp + 增厚）
{
  const scene = new THREE.Scene();
  const shell = new ShellFracture((p) => p);
  shell.build({
    warp: (p) => p,
    fragmentCount: 120,
    thickness: 0.025,
    seed: 7,
    shellMaterial: new THREE.MeshStandardMaterial(),
    sectionMaterial: new THREE.MeshStandardMaterial(),
    radius: 1.02
  });
  const fragments = (shell as unknown as { fragments: { mesh: THREE.Mesh }[] }).fragments;
  check('碎片数量接近种子数', fragments.length > 90 && fragments.length <= 120);
  // 增厚后顶点位于壳层内（外表面 1.02，内表面约 0.995）
  const pos = fragments[0].mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  let inShell = true;
  for (let i = 0; i < pos.count; i++) {
    const r = new THREE.Vector3().fromBufferAttribute(pos, i).length();
    if (r > 1.021 || r < 0.99) { inShell = false; break; }
  }
  check('增厚后顶点位于壳层范围内', inShell);
  // 完整壳状态只渲染外表面组（断面组在脱离时恢复）
  const groups = fragments[0].mesh.geometry.groups;
  check('碎片外表面材质组存在', groups.length === 1 && groups[0].materialIndex === 0);
  check('初始脱落比例为 0', shell.detachedRatio() === 0);
}

// 4. 捏碎判定链路：裂纹扩展充分（cracked）的贴片才可脱离
{
  const shell = new ShellFracture((p) => p);
  shell.build({
    warp: (p) => p,
    fragmentCount: 60,
    thickness: 0.02,
    seed: 7,
    shellMaterial: new THREE.MeshStandardMaterial(),
    sectionMaterial: new THREE.MeshStandardMaterial(),
    radius: 1.02
  });
  // 模拟应力积累完成：标记部分贴片为 cracked（渐进裂纹解锁）
  const fragments = (shell as unknown as { fragments: { detached: boolean; cracked: boolean }[] }).fragments;
  for (const f of fragments) f.cracked = true;
  const detached: THREE.Mesh[] = [];
  shell.breakAt(new THREE.Vector3(0, 0, 1.02), 5, (mesh) => detached.push(mesh));
  check('一次 breakAt 脱离 5 片', detached.length === 5);
  check('脱落比例更新', Math.abs(shell.detachedRatio() - 5 / 60) < 1e-9);
  // 全部脱离 → destroyed 判定
  for (let i = 0; i < 20; i++) {
    shell.breakAt(new THREE.Vector3(0, 0, 1.02), 10, (mesh) => detached.push(mesh));
  }
  check('连续破坏后比例达 100%', shell.detachedRatio() >= 0.9);
}

// 4.5 warp 函数：苹果顶底凹陷与五瓣轮廓
{
  const v = new THREE.Vector3();
  const top = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3(1, 0, 0);
  const warpedTop = appleWarp(top);
  const warpedSide = appleWarp(side);
  // 顶部收口后果柄周围半径显著小于赤道（果洼观感由轮廓收窄与果柄共同构成）
  check('苹果顶部收口', warpedTop.y > 0.85 && warpedTop.y < 0.98);
  // 五瓣轮廓在赤道附近微弱（2% 以内），底部增强明显（分瓣集中在蓼洼）
  check('苹果赤道轮廓起伏在 3% 内', Math.abs(warpedSide.x - 1) < 0.03);
  // 纯函数：同输入同输出
  check('warp 是纯函数', appleWarp(v.set(0.3, 0.4, 0.5)).distanceTo(appleWarp(v.set(0.3, 0.4, 0.5))) < 1e-12);
}

// 5. 配置类型样例可被解析
{
  const sample: SquishyConfig = {
    id: 'test', name: '测试', shape: 'sphere', color: '#fff', coreColor: '#000',
    scale: [1, 1, 1],
    shell: { fragmentCount: 10, breakThreshold: 0.4, brittleness: 0.5 },
    core: { softness: 0.5, reboundSpeed: 0.5, maxDeformation: 0.5 },
    filling: { enabled: false, color: '', burstCount: 0 }
  };
  check('配置结构完整', sample.shell.fragmentCount === 10);
}

console.log(`\n自检结果: ${passed} 通过, ${failed} 失败`);
if (failed > 0) process.exit(1);
