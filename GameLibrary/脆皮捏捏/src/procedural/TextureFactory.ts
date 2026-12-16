import * as THREE from 'three';
import { SeededRandom } from './SeededRandom';

/**
 * 程序化纹理工厂（Batch 2）：CanvasTexture 生成，不依赖任何图片文件。
 *
 * 苹果表皮：底色渐变 + 随机斑点 + 细噪声颗粒
 * 通用噪声：灰度噪声（roughnessMap / bumpMap 复用）
 */
export class TextureFactory {
  /** 每次生成独立 canvas：共享 canvas 会让先创建的 CanvasTexture 内容被后画的覆盖 */
  private makeCanvas(w = 256, h = 256): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return { canvas, ctx: canvas.getContext('2d')! };
  }

  /** 水果表皮：径向渐变底色 + 斑点 + 噪声，sRGB 输出 */
  fruitSkin(baseColor: string, spotColor: string, seed = 7): THREE.CanvasTexture {
    const rnd = new SeededRandom(seed);
    const { ctx, canvas } = this.makeCanvas();
    // 底色径向渐变：中心亮、边缘深，模拟球面着色差异
    const grad = ctx.createRadialGradient(128, 100, 20, 128, 128, 150);
    grad.addColorStop(0, this.shift(baseColor, 18));
    grad.addColorStop(1, this.shift(baseColor, -26));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // 随机斑点（浅色小圆点，苹果皮孔典型特征：小半径低透明度多层叠加）
    ctx.fillStyle = spotColor;
    for (let i = 0; i < 90; i++) {
      const x = rnd.next() * 256;
      const y = rnd.next() * 256;
      const r = 0.5 + rnd.next() * 1.1;
      ctx.globalAlpha = 0.15 + rnd.next() * 0.2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 细噪声颗粒（低强度，仅轻微明度扰动）
    ctx.globalAlpha = 1;
    const noise = ctx.getImageData(0, 0, 256, 256);
    for (let i = 0; i < noise.data.length; i += 4) {
      const d = (rnd.next() - 0.5) * 8;
      noise.data[i] = Math.max(0, Math.min(255, noise.data[i] + d));
      noise.data[i + 1] = Math.max(0, Math.min(255, noise.data[i + 1] + d));
      noise.data[i + 2] = Math.max(0, Math.min(255, noise.data[i + 2] + d));
    }
    ctx.putImageData(noise, 0, 0);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  /** 灰度噪声（供 roughnessMap / bumpMap），线性输出 */
  grayNoise(seed = 3, strength = 40): THREE.CanvasTexture {
    const rnd = new SeededRandom(seed);
    const { ctx, canvas } = this.makeCanvas();
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    const img = ctx.getImageData(0, 0, 256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const d = (rnd.next() - 0.5) * strength * 2;
      const v = Math.max(0, Math.min(255, 128 + d));
      img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v;
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  /** 颜色明度偏移工具（#rrggbb，偏移量 -255~255） */
  private shift(hex: string, delta: number): string {
    const n = parseInt(hex.slice(1), 16);
    const clamp = (v: number): number => Math.max(0, Math.min(255, v + delta));
    const r = clamp((n >> 16) & 255), g = clamp((n >> 8) & 255), b = clamp(n & 255);
    return `rgb(${r},${g},${b})`;
  }
}
