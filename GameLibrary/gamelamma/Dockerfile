# GameLamma 生产镜像：多阶段构建（deps → build → runner）
# 基镜像用 node:22-slim（glibc，better-sqlite3 有 prebuilt；不用 alpine 规避 musl 源码编译）

# ---------- deps：安装依赖 ----------
FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---------- build：构建 Next.js standalone ----------
FROM node:22-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# 构建期不需要数据库，媒体路由/页面都是运行时读库
RUN npm run build

# ---------- runner：最小运行时 ----------
FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
# 默认路径：容器内挂载点（compose 会覆盖 GAME_RESEARCH_ROOT）
ENV GAME_RESEARCH_ROOT=/data/game-research
ENV GAMELAMMA_DB=/data/db/gamelamma.db

RUN groupadd --system --gid 1001 nodejs && useradd --system --uid 1001 --gid nodejs lamma

# standalone 产物 + 静态资源
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static

# ingest 脚本与 schema（entrypoint 启动时导库）
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/schema.sql ./schema.sql
# ingest 依赖 better-sqlite3 与 src/lib/db.ts、types.ts
COPY --from=build /app/src/lib ./src/lib
# better-sqlite3 原生模块（standalone 的 node_modules 可能不含原生模块，从 deps 复制）
COPY --from=deps /app/node_modules/better-sqlite3 ./node_modules/better-sqlite3

# 数据目录
RUN mkdir -p /data/db && chown -R lamma:nodejs /data /app
USER lamma

COPY --chmod=755 docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

EXPOSE 3000
ENTRYPOINT ["docker-entrypoint.sh"]
