# 大仓库通过代理克隆失败 early EOF 与残留进程锁定文件

## 问题现象

给 GameStudio 仓库添加 `SethRobinson/Patchy`（约 672MB 的 C++ 图像编辑器，历史含大量 PSD/JPG/字体二进制测试素材）为 Git Submodule 时，连续遇到三类问题：

1. `gh repo clone` 直连克隆长时间无进展（卡在 `Cloning into...`，工作树始终为空）。
2. 改走代理 `127.0.0.1:7897` + `--depth 50` 后，下载到约 114MB pack 时报 `fatal: early EOF` / `fetch-pack: invalid index-pack output`，git 自动删除了残留目录。
3. 强行终止卡死的克隆进程后，`rm -rf thirdparties/Patchy` 报 `Device or resource busy`，`tmp_pack_*` 与 `shallow.lock` 无法删除。

## 排查过程

1. 用 `ps aux` 查看 MSYS 进程表，注意其列含义为 `PID PPID PGID WINPID TTY UID STIME COMMAND`，第 4 列才是 Windows PID，直接拿第 1 列喂 `taskkill //F //PID` 会报"没有找到进程"。
2. 用 PowerShell `Get-CimInstance Win32_Process` 精确列出各 git 进程命令行，确认哪些是本次克隆的孤儿进程（`git clone`、`git remote-https`、`git-remote-https`、持有 `shallow.lock` 的 `index-pack --fix-thin`），哪些是 IDE/TortoiseGit 的正常进程（`git status`、`mergetool`、`check-ignore` 等），避免误杀。
3. 通过 `gh api repos/<owner>/<repo> --jq .size` 得知仓库 672MB，再用 `git/trees?recursive=1` API 排查工作树最大文件（最大仅 10MB 字体），确认体积大头在 git 历史对象而非当前文件，进而决定降低克隆深度。

## 根因

- 仓库过大（672MB）+ 代理链路速度不稳（约 100KB/s~2.5MB/s 波动），大 pack 单次下载中途断流即触发 early EOF；depth 50 的 pack 仍达数百 MB，失败概率高。
- Windows 下 MSYS `ps` 的 PID 与 Windows PID 不一致，且克隆进程树是多级（gh → git clone → git-remote-https / index-pack），杀父进程后子进程仍持有文件句柄，导致目录无法删除。

## 解决方案

1. 终止克隆链的全部相关进程（按 PowerShell 查到的 Windows PID 精准 `taskkill //F //PID`），等句柄释放后 `rm -rf` 清理残留目录。
2. 改用 `--depth 1` + 代理 + HTTP/1.1 重新克隆：
   ```bash
   git -c http.proxy=http://127.0.0.1:7897 -c http.version=HTTP/1.1 clone --depth 1 -b main <url> thirdparties/<repo>
   ```
   depth 1 的 pack 明显更小，且实测此时代理速度回升（约 45 秒完成 144MB），一次成功。
3. 克隆成功后用 `git submodule add -b main <url> thirdparties/<repo>` 直接注册已有仓库（git 检测到目录已是仓库，只登记不重复下载）。

## 预防/注意事项

- 对超大仓库（先用 `gh api repos/<owner>/<repo> --jq .size` 探测，超过 ~100MB 即算大）默认直接用 `--depth 1` 起步，submodule 只需记录 HEAD commit；需要历史时再在子模块内 `git fetch --unshallow`。
- MSYS `ps` 的第 4 列（WINPID）才是 `taskkill` 需要的 Windows PID；杀克隆进程时先确认命令行归属（PowerShell `Get-CimInstance Win32_Process`），不要误杀 IDE/TortoiseGit 的 git 进程。
- 删除报 `Device or resource busy` 时，先用 PowerShell 找出真正持有句柄的子进程（常见为 `index-pack`、`git-remote-https`），全部终止后再删。
- `--depth 1` 克隆出的 submodule 是浅仓库，主仓库功能不受影响；后续如需子模块历史，进入子模块执行 `git fetch --unshallow`。
