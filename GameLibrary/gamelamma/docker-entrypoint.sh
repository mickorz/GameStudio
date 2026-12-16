#!/bin/sh
# 容器启动：先 ingest 导库（幂等，先删后插），再启动 Next.js standalone 服务
set -e

echo "[entrypoint] 数据库: ${GAMELAMMA_DB}"
echo "[entrypoint] 资料包根: ${GAME_RESEARCH_ROOT}"

if [ ! -d "${GAME_RESEARCH_ROOT}" ]; then
  echo "[entrypoint][WARN] 资料包目录不存在: ${GAME_RESEARCH_ROOT}，站点将显示空库提示"
fi

node --experimental-strip-types scripts/ingest.mts --root "${GAME_RESEARCH_ROOT}"

echo "[entrypoint] 启动 GameLamma（端口 ${PORT}）"
exec node server.js
