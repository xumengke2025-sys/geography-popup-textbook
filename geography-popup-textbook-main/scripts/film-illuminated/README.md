# 地球现场 · 翻页之间

必修第一册宣传片，鎏金版。画面 1080 × 1920，60 帧每秒，全长 48 秒。音乐为 D 小调，每分钟 100 拍。此处保存的是拍摄和后期源文件。项目的交互页面保持原有行为。

## 成片分镜

| 起点（秒） | 页码 | 镜头 | 拍摄代号 |
| --- | --- | --- | --- |
| 0.0 | 3 | 开书、行星公转，5.4 秒进入齿轮近景，6.6 秒拉回行星轨道 | open / gears / orbits |
| 8.4 | 22 | 地球圈层 | earth |
| 13.2 | 31 | 大气分层 | air |
| 17.4 | 38 | 海陆风 | breeze |
| 22.2 | 47 | 水循环 | water |
| 26.4 | 59 | 潮汐涨落 | coast |
| 30.6 | 70 | 河曲与牛轭湖 | river |
| 35.4 | 103 | 台风眼 | eye |
| 39.6 | 107 | 地震波 | quake |
| 44.4 | 107 | 版画退回原页，合书 | close |

## 修改

- `cuts.mjs` 定义镜头、翻页、机械相位和书页上的固定位置。每个源时间单位采样 72 帧，输出每秒播放 60 帧。片头额外加入 36 帧。
- `engrave.mjs` 在同一机位拍摄课本和带仪器的课本，通过轮廓、排线与高光生成版画过渡。片尾反向播放这个变化。
- `lettering.mjs` 负责九个知识点的页码、标题、卷叶和徽记。`poster.mjs` 的第四个机位 v3 用于独立竖屏封面。
- `score.py` 根据同一时间线合成乐曲、翻页、机械和纸面摩擦声。原始分轨和混音在工作目录。
- `picture.ps1` 从原始帧编码视频。`finish.ps1` 合并音轨、检查解码并写出发布文件。

## 复现环境

在必修一项目内使用本地 dist 产物、已安装的 Playwright、Edge、Node.js、带有 NumPy 的 Python、FFmpeg 与 FFprobe。渲染使用 D 盘项目下 _render-temp 中的工作副本，不能直接在此源码目录生成。将本目录脚本复制到第一册 _render-temp 下的新一级文件夹内，给进程设置该文件夹为 TEMP、TMP、TMPDIR、NODE_COMPILE_CACHE 的根路径。先拍摄单张封面并确认实际路径与剩余空间，再批量录制。各次制作分开保留工作目录，正式交付路径在 finish.ps1 中设置。

本次工作副本位于 _render-temp/illuminated。运行次序为 lens.mjs cover、shoot.mjs fine、score.py、picture.ps1、finish.ps1。shoot.mjs fine 后加拍摄代号可以只重录对应镜头。使用 motion-check.py 检查全片各帧，参数依次为 FFmpeg 和成片的完整路径。使用 screen.mjs 加成片完整路径在 Edge 检查实时播放。
