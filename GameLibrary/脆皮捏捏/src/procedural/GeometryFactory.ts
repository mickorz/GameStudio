import * as THREE from 'three';
import { appleWarp, createAppleDecorations } from './shapes/AppleGeometry.ts';
import { eggWarp, iceCreamWarp, strawberryWarp, rainbowWarp, createStrawberryDecorations } from './shapes/SimpleShapes.ts';

/** 形状资产：warp 纯函数 + 内芯几何 + 装饰部件 */
export interface ShapeAsset {
  /** 单位球面点变形到目标形状（内芯与外壳共用，保证贴合） */
  warp: (p: THREE.Vector3) => THREE.Vector3;
  /** 内芯几何（变形后、半径内缩 0.985） */
  coreGeometry: THREE.BufferGeometry;
  /** 装饰部件（果柄、叶片、籽等，挂到物体 root） */
  decorations: THREE.Object3D[];
}

/** 对单位球几何逐顶点应用 warp，生成变形后的几何 */
function buildWarpedGeometry(warp: (p: THREE.Vector3) => THREE.Vector3, radius: number, detail: number): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, detail, detail);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const w = warp(v).multiplyScalar(radius);
    pos.setXYZ(i, w.x, w.y, w.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * 程序化形状工厂：按配置 shape 生成内芯几何、warp 函数与装饰。
 * Batch 7 新增物体时在此注册新的 shape 函数即可。
 */
export class GeometryFactory {
  create(shape: string, seed = 7): ShapeAsset {
    switch (shape) {
      case 'apple': {
        const warp = (p: THREE.Vector3) => appleWarp(p, seed);
        return {
          warp,
          coreGeometry: buildWarpedGeometry(warp, 0.985, 48),
          decorations: createAppleDecorations(seed)
        };
      }
      case 'egg': {
        const warp = (p: THREE.Vector3) => eggWarp(p, seed);
        return {
          warp,
          coreGeometry: buildWarpedGeometry(warp, 0.985, 48),
          decorations: []
        };
      }
      case 'icecream': {
        const warp = (p: THREE.Vector3) => iceCreamWarp(p, seed);
        return {
          warp,
          coreGeometry: buildWarpedGeometry(warp, 0.985, 48),
          decorations: []
        };
      }
      case 'strawberry': {
        const warp = (p: THREE.Vector3) => strawberryWarp(p, seed);
        return {
          warp,
          coreGeometry: buildWarpedGeometry(warp, 0.985, 48),
          decorations: createStrawberryDecorations(warp, seed)
        };
      }
      case 'sphere':
      default: {
        const warp = (p: THREE.Vector3) => rainbowWarp(p, seed);
        return {
          warp,
          coreGeometry: buildWarpedGeometry(warp, 0.985, 48),
          decorations: []
        };
      }
    }
  }
}
