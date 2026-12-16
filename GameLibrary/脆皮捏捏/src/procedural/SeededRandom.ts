/**
 * 种子随机（mulberry32）：程序化生成可复现的关键。
 * 同一 seed 生成同一形状、同一碎片分布、同一纹理，便于调参与回归对比。
 */
export class SeededRandom {
  private state: number;

  constructor(seed: number) {
    // 避免种子 0 退化
    this.state = (seed | 0) || 1;
  }

  /** 返回 [0, 1) 均匀分布 */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** [min, max) 均匀分布 */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** 高斯近似（两均匀均值），用于柔和噪声 */
  gaussian(): number {
    return (this.next() + this.next() + this.next()) / 1.5 - 0.5;
  }
}
