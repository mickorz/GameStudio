/** 捏捏物体配置（configs/squishies/*.json 的结构定义） */
export interface SquishyConfig {
  id: string;
  name: string;
  /** 造型：由 GeometryFactory 按名称分发到对应 warp 函数 */
  shape: 'apple' | 'egg' | 'icecream' | 'strawberry' | 'sphere';
  /** 外壳颜色（rainbow 时忽略） */
  color: string;
  /** 内芯颜色 */
  coreColor: string;
  /** 额外缩放（形状由 warp 决定，默认 [1,1,1]） */
  scale: [number, number, number];
  shell: {
    fragmentCount: number;
    /** 触发碎裂的按压深度比例 0~1 */
    breakThreshold: number;
    /** 脆度 0~1：越脆单次碎裂片数越多 */
    brittleness: number;
    /** 壳层厚度（局部单位），缺省 0.025 */
    thickness?: number;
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
