import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 共享契约包为 TS 源码直出，需要 Next 转译
  transpilePackages: ["@gamestudio/game-design-core", "@gamestudio/game-design-canvas"],
  // Docker 部署用 standalone 输出（自带精简 node_modules 与 server.js）
  output: "standalone",
};

export default nextConfig;
