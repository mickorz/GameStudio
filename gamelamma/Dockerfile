# GameLamma 生产镜像：多阶段构建（deps → build → runner）
# 基镜像用 node:22-slim（glibc，better-sqlite3 有 prebuilt；不用 alpine 规避 musl 源码编译）
# 构建上下文 = 仓库根（docker-compose.yml 指定），因为依赖 @gamestudio/game-design-core（file:../packages）

# ---------- deps：安装依赖 ----------
FROM node:22-slim AS deps
WORKDIR /app
COPY gamelamma/package.json gamelamma/package-lock.json ./
# file:../packages 依赖目标（npm 的 symlink 指向 /packages/*）
COPY packages/game-design-core /packages/game-design-core
COPY packages/game-design-canvas /packages/game-design-canvas
RUN npm install

# ---------- build：构建 Next.js standalone ----------
FROM node:22-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
# symlink 目标必须在 build 阶段存在（webpack 转译读取 TS 源码）
COPY packages/game-design-core /packages/game-design-core
COPY packages/game-design-canvas /packages/game-design-canvas
# symlink 目标处补装依赖树（webpack 从真实路径向上解析）
RUN cd /packages/game-design-core && npm install --no-save --omit=dev && \
    cd /packages/game-design-canvas && npm install --no-save --omit=dev
COPY gamelamma/ .
RUN npm run build
# P10-Final F04：WASM/字体预构建产物守卫——build-wasm.sh 未执行时明确失败，禁止静默出 404 镜像
RUN test -f public/op-canvas/op_host_web_bg.wasm || \
    (echo "ERROR: public/op-canvas 缺失。先在宿主机执行 dev-examples/op-studio-poc/build-wasm.sh（步骤 7 部署产物到 gamelamma/public）" && exit 1)

# ---------- runner：最小运行时 ----------
FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
# 默认路径：容器内挂载点（compose 会覆盖 GAME_RESEARCH_ROOT）
ENV GAME_RESEARCH_ROOT=/data/game-research
ENV GAMELAMMA_DB=/data/db/gamelamma.db
# P10.2 设计文档数据卷（design.op / sidecar / rev）
ENV GAME_DESIGNS_ROOT=/data/designs
ENV GAME_ANNOTATIONS_ROOT=/data/annotations

RUN groupadd --system --gid 1001 nodejs && useradd --system --uid 1001 --gid nodejs lamma

# standalone 产物 + 静态资源（public 含 /op-canvas WASM 与字体，P10.2 必须）
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public

# ingest 脚本与 schema（entrypoint 启动时导库）
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/schema.sql ./schema.sql
# ingest/media 依赖：better-sqlite3（原生）、@gamestudio 共享包（含 ajv）与其 symlink 目标
COPY --from=build /app/src/lib ./src/lib
COPY --from=deps /app/node_modules/better-sqlite3 ./node_modules/better-sqlite3
COPY --from=build /packages/game-design-core/node_modules/ ./node_modules/
COPY --from=deps /app/node_modules/@gamestudio ./node_modules/@gamestudio
COPY --from=build /packages/game-design-core/node_modules/ /packages/game-design-core/node_modules/
COPY --from=deps /packages /packages
# core 自身的 node_modules（ajv 及传递依赖）由 build 阶段放置
COPY --from=build /packages/game-design-core/node_modules /packages/game-design-core/node_modules
# ingest.mts 运行时解析 @gamestudio/game-design-core（transpile 包不在 standalone node_modules 中）
RUN mkdir -p node_modules/@gamestudio && ln -sf /packages/game-design-core node_modules/@gamestudio/game-design-core

# 数据目录（designs 为 P10.2 新增持久化卷挂载点）
RUN mkdir -p /data/db /data/annotations /data/designs && chown -R lamma:nodejs /data /app
USER lamma

COPY --chmod=755 gamelamma/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

EXPOSE 3000
ENTRYPOINT ["docker-entrypoint.sh"]
