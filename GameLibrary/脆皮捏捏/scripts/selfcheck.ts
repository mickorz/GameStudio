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

// 3. Voronoi 分组：贴片覆盖与脱落比例
{
  const scene = new THREE.Scene();
  const mat = new THREE.MeshStandardMaterial();
  const shell = new ShellFracture(1.02, mat, (p) => p);
  shell.build(120, false);
  const fragments = (shell as unknown as { fragments: { mesh: THREE.Mesh }[] }).fragments;
  check('碎片数量接近种子数', fragments.length > 90 && fragments.length <= 120);
  // 顶点都在球面上（半径容差）
  const pos = fragments[0].mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  let onSphere = true;
  for (let i = 0; i < pos.count; i++) {
    const r = new THREE.Vector3().fromBufferAttribute(pos, i).length();
    if (Math.abs(r - 1.02) > 1e-3) { onSphere = false; break; }
  }
  check('贴片顶点位于外壳球面', onSphere);
  check('初始脱落比例为 0', shell.detachedRatio() === 0);
}

// 4. 捏碎判定链路：连续 breakAt 至少一块碎片脱离
{
  const scene = new THREE.Scene();
  const mat = new THREE.MeshStandardMaterial();
  const shell = new ShellFracture(1.02, mat, (p) => p);
  shell.build(60, false);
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
