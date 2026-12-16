import * as THREE from 'three';
import { TextureFactory } from './TextureFactory.ts';

/**
 * 程序化材质工厂（Batch 2）。
 *
 * 蜡质脆皮：MeshPhysicalMaterial + clearcoat（蜡的反射层次）
 * 水果表皮：底色 + 程序化纹理
 * 断面蜡色：浅色高粗糙度（蜡片内部发白）
 * 内芯：果肉质感（低光泽 + 细微噪声凹凸）
 */
export class MaterialFactory {
  private readonly textures = new TextureFactory();

  /** 蜡质脆壳外表面（颜色由物体配置给出；有纹理时颜色交给纹理，避免双重叠加变暗）
   *  材质参数对齐 crispy-squishy-3d：强 clearcoat + sheen 柔光 + 平滑凹凸 */
  waxShell(color: string, withSkinTexture: boolean, seed = 7): THREE.MeshPhysicalMaterial {
    const mat = new THREE.MeshPhysicalMaterial({
      color: withSkinTexture ? '#ffffff' : color,
      roughness: 0.32,
      metalness: 0.02,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      sheen: 0.45,
      sheenColor: new THREE.Color('#ffffff'),
      sheenRoughness: 0.35
    });
    if (withSkinTexture) {
      const tex = this.textures.fruitSkin(color, '#f3f7d8', seed);
      tex.repeat.set(1, 1);
      mat.map = tex;
    }
    // 蜡面凹凸与光泽不均（径向渐变斑块画法，平滑无颗粒）
    const bump = this.textures.waxBump(seed + 11);
    mat.bumpMap = bump;
    mat.bumpScale = 0.9;
    const rough = this.textures.waxRoughness(seed + 23);
    mat.roughnessMap = rough;
    return mat;
  }

  /** 断面与内表面：浅色蜡芯，发白颗粒感 */
  waxCrossSection(baseColor: string): THREE.MeshStandardMaterial {
    return new THREE.MeshStandardMaterial({
      color: this.lighten(baseColor, 0.65),
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide
    });
  }

  /** 内芯（果肉/奶油/蛋液质感） */
  softCore(color: string, seed = 9): THREE.MeshPhysicalMaterial {
    const mat = new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.55,
      metalness: 0.0,
      clearcoat: 0.15,
      clearcoatRoughness: 0.8
    });
    const bump = this.textures.grayNoise(seed, 22);
    bump.repeat.set(4, 4);
    mat.bumpMap = bump;
    mat.bumpScale = 0.35;
    return mat;
  }

  /** 颜色向白色方向插值（断面发白效果） */
  private lighten(hex: string, t: number): THREE.Color {
    const c = new THREE.Color(hex);
    return c.lerp(new THREE.Color('#f2ede0'), t);
  }
}
