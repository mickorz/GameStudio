# PSD Asset MCP Server 容器镜像
# 构建: docker build -t psd-asset-mcp .
# 运行: docker compose up -d （assets/out 挂载在 /data 下）
FROM node:22-slim

# 国内镜像源加速
ARG NPM_REGISTRY=https://registry.npmmirror.com

# 预装 Kition CLI 与 photo kit（含 Linux 渲染引擎），运行时无需联网下载
RUN npm config set registry ${NPM_REGISTRY} \
 && npm install -g @kition/cli \
 && KITION_NPM_REGISTRY=${NPM_REGISTRY} kition kit install photo

WORKDIR /app
COPY server/package.json server/server.mjs ./
RUN npm config set registry ${NPM_REGISTRY} && npm install --omit=dev --no-audit --no-fund

# 素材与产物通过挂载提供: /data/assets(只读素材) /data/out(产物)
ENV PSD_ASSET_ROOT=/data
VOLUME /data
EXPOSE 8808
CMD ["node", "server.mjs"]
