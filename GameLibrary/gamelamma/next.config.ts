import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker 部署用 standalone 输出（自带精简 node_modules 与 server.js）
  output: "standalone",
};

export default nextConfig;
