@echo off
rem P10-Final：生产 standalone 启动脚本（Windows）。
rem Next standalone 产物会把 cwd 切到自身目录，导致默认数据目录落在
rem .prod-standalone\.data 与 dev 环境分裂——本脚本显式固定数据目录。
rem Linux/macOS 用 docker-compose.yml 或等价 env。

cd /d "%~dp0..\.."
if not exist ".prod-standalone\server.js" (
  echo [ERROR] 缺少 .prod-standalone\server.js：先执行 npx next build 并同步 standalone 产物
  exit /b 1
)
set "GAME_DESIGNS_ROOT=%cd%\gamelamma\.data\designs"
set "GAME_ANNOTATIONS_ROOT=%cd%\gamelamma\.data\annotations"
set "GAMELAMMA_DB=%cd%\gamelamma\data\gamelamma.db"
set "PORT=3200"
set "HOSTNAME=127.0.0.1"
echo [start-prod] 数据目录: %GAME_DESIGNS_ROOT%
node "%cd%\gamelamma\.prod-standalone\server.js"
