/** 捏捏物体配置（configs/squishies/*.json 的结构定义） */
export interface SquishyConfig {
  id: string;
  name: string;
  /** 外形：单位球经 scale 变形，egg 为蛋形缩放 */
  shape: 'sphere' | 'egg';
  /** 外壳颜色（rainbow 时忽略） */
  color: string;
  /** 内芯颜色 */
  coreColor: string;
  /** 外形缩放，非均匀时近似对应形状 */
  scale: [number, number, number];
  shell: {
    fragmentCount: number;
    /** 触发碎裂的按压深度比例 0~1 */
    breakThreshold: number;
    /** 脆度 0~1：越脆单次碎裂片数越多 */
    brittleness: number;
    /** 彩虹模式：每片随机色相 */
    rainbow?: boolean;
  };
  core: {
    softness: number;
    reboundSpeed: number;
    maxDeformation: number;
  };
  filling: {
    enabled: boolean;
    /** 流心颜色 */
    color: string;
    /** 单次喷出液滴数 */
    burstCount: number;
  };
}
