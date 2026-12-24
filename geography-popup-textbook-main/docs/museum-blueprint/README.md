# 人教版地理必修一 3D 立体教科书 · 全书 63 展品“18 世纪黄铜科学实验机械”完全重构蓝图

> **Codex 交付总纲**：本蓝图包面向 **Codex（工程实现）** 与项目维护者，完整规划了全书 **63 件图例展品**（既有 **18 件**馆藏级 Cycles GLB 展品的“灵动性与交互灵活度全面升级”，以及其余 **45 件**图例的从零改造与接入）的机械设计、Blender OptiX 烘焙流水线、Three.js 物理动力学/流体着色器/直接操纵架构、地理科学边界、E2E 防坑约束与分波次执行清单。

---

## 一、项目当前真实基线（Baseline Snapshot）

经对工作区代码与构建产物的实际核查（非估算）：

| 维度 | 当前状态 | 说明 |
| :--- | :--- | :--- |
| 教材全书目录总数 | **63 件** | 定义于 [textbook-catalog.ts](../../src/textbook-catalog.ts) 与 [textbook-catalog-additions.ts](../../src/textbook-catalog-additions.ts) |
| 已完成 Cycles OptiX GLB 展品 | **18 件** | 注册于 [textbook-museum-registry.ts](../../src/textbook-museum-registry.ts) 与 [textbook-book.ts](../../src/textbook-book.ts#L63-L154) |
| 剩余待重构为黄铜博物馆展品 | **45 件** | 当前仍走 [textbook-illustration.ts](../../src/textbook-illustration.ts) 传统程序化几何 + [field-instruments](../../src/assets/field-instruments) |
| 既有几何雕塑复用资产 | **15 个 JSON** | `solar.json` + `src/assets/field-instruments/*.json`（含 `external-spheres`, `heating`, `greenhouse`, `wind-forces`, `water-renewal`, `currents`, `desalination`, `karst-cave`, `river-valley`, `delta`, `coastal-arch`, `coastal-stack`, `karst-livelihood`, `urban-waterlogging`, `cold-wave`） |
| 核心美学痛点（本方案重点解决） | **偏僵硬、交互单一** | 见 [01-LIVELINESS-AND-FLEXIBILITY-ENGINE.md](./01-LIVELINESS-AND-FLEXIBILITY-ENGINE.md) |

---

## 二、视觉标杆与概念效果图（Concept Gallery）

### 2.1 三张黄金风格基准图（18 世纪黄铜物理实验仪标杆）

所有既有升级与其余 45 件新建展品，必须严格对齐以下 3 张设想图确立的材质、光影与桌面叙事语言：
- **材质四件套**：包浆陈化黄铜（Aged Brass，边缘磨损抛光 + 缝隙铜锈暗影）、紫铜（Burnished Copper）、瓶绿铸铁支架（Verdigris Cast Iron）、阶梯实木黑胡桃底座（Stepped Walnut Plinth，表面细密拉丝漆面 + 四角沉头铆钉铭牌）。
- **科学玻璃与流体**：光学硼硅玻璃槽（低反射清晰折射 seawater/soil）、手工吹制玻璃钟罩与滴管、微湿润浸润前缘与岸线浪花泡沫。
- **物理置书关系**：所有展台底层 `Floor` 严格对齐 `0.018 m` 书页基准并带 `paperContact` 曲面贴合与环境接触阴影（`paperContactShade`），宛如实体黄铜实验箱静置在摊开的《地理 必修 第一册》原页上。

| 潮汐潮差玻璃水槽（机械联动 + 折射海水 + 铭牌） | 太阳系黄铜行星仪（开放齿轮系 +  ivory 刻度盘 + 木柄手摇） | 土壤四组分渗滤实验箱（写实土壤切面 + 玻璃滴管 + 压力表 + 四联铜铭牌） |
| :---: | :---: | :---: |
| ![潮汐实验仪基准](./concepts/ref-01-tide-target.jpg) | ![太阳系行星仪基准](./concepts/ref-02-orrery-target.jpg) | ![土壤四组分实验仪基准](./concepts/ref-03-soil-target.jpg) |

---

### 2.2 AI 概念效果图与现有基础雕塑参考

> [!NOTE]
> 以下为第 1—2 章生成的 18 世纪黄铜仪器群 2×2 高清概念图，以及第 3—4 章基于仓库现存 Cycles 雕塑渲染组装的四宫格改造基准图；其余 `03`–`08` 号 AI 概念图因 `gemini-3.1-flash-image` 触发配额上限（预计于 UTC `2026-11-24T13:47:05Z` 重置）暂未生成，完整可复制提示词已附于本文件底部【附录 A】。

#### 第一章：天体系统、宜居条件、地质年表与火星基地概念图（`#01`–`#09`）
![第一章概念效果图](./concepts/01-astronomy-and-cosmos.png)
- **左上（`#01 cosmic-scale`）**：嵌套旋转黄铜浑仪与分级星系齿环（地月系 → 太阳系 → 银河系 → 可观测宇宙），黑胡桃阶梯底座带前铜铭牌与侧向木柄曲柄。
- **右上（`#03 solar-distribution` / `#02 habitable`）**：倾斜子午环黄铜地球仪配滑轨铜制准直酒精灯，及一侧迷你黄铜天平（温度/液态水/大气条件权重）。
- **左下（`#06 geo-time` / `#07 seismic-waves`）**：螺旋铸铜化石地质年代表盘，与双玻璃管 P/S 波纵横振子铜架并列。
- **右下（`#09 mars-base` / `#05 solar-activity`）**：吹制玻璃测地线生态穹顶舱群（紫铜维生管道互联）配日冕太阳活动光谱铜盘。

#### 第二章：大气受热、温室保温、大气组成与锋面风洞概念图（`#10`–`#15`）
![第二章概念效果图](./concepts/02-atmosphere-and-weather.png)
- **左上（`#11 heating` / `#12 greenhouse`）**：双玻璃钟罩热辐射对照台，左罩内含发光黄铜酒精灯，顶梁带可摆动云层遮挡铜闸片，两侧挂汞柱玻璃温度计。
- **右上（`#10 air-composition`）**：黄铜边框 10×10 光学玻璃气体体积方阵柜（78 蓝绿 / 21 琥珀 / 1 宝石红珐琅块）配独立紫铜支架水汽球泡仪。
- **左下（`#13 pressure-wind` / `#14 wind-forces`）**：带风箱与 ivory 风玫瑰罗盘的铜制等压线地转偏向角指针盘。
- **右下（`#15 haze` / `#37 cold-wave`）**：长条黄铜玻璃层流风洞箱，内含可滑移冷空气铜楔挡板、微缩冒烟烟囱与柔体布面风向袋。

#### 第三—四章：现有 Blender 基础雕塑几何基准（改造前雕塑参考）
> 下图为仓库 `work/*-studio.png` 现存的基础雕塑 Cycles 渲染拼合页；改造时**保留核心科学地貌/水槽几何原型，全面替换为阶梯黑胡桃底座 + `AntiqueWorkshop` 开放齿轮/连杆/钟表刻度盘 + `STSONG.TTF` 铜铭牌 + 灵动流线与光影引擎**：

| 第3章 流域与海洋（现存雕塑原型，待升级为黄铜机械） | 第4章 喀斯特、河流与海岸地貌（现存雕塑原型，待升级为黄铜机械） |
| :---: | :---: |
| ![第3章现存基础雕塑参考](./concepts/03-oceans-hydrology-base-sculptures.png) | ![第4章现存基础雕塑参考](./concepts/04-landforms-base-sculptures.png) |
| 左上 `currents` · 右上 `water-renewal` · 左下 `desalination` · 右下 `wind-forces` | 左上 `karst-cave` · 右上 `river-valley` · 左下 `delta` · 右下 `coastal-landform` |

---

## 三、蓝图文档导航（Blueprint Index）

| 文档 | 核心内容 | Codex 阅读优先级 |
| :--- | :--- | :--- |
| **[01-LIVELINESS-AND-FLEXIBILITY-ENGINE.md](./01-LIVELINESS-AND-FLEXIBILITY-ENGINE.md)** | **必读核心**：深度诊断当前模型偏“僵硬、不灵活”的 6 个代码根因；完整设计三大通用引擎模块（弹簧阻尼动力学、UV 流动飘带与体积水汽、多部件直接拖拽 + 360° 自由视角 + `#model-inspect` 部位联动 + 展品分段折展）；逐一列出**既有 18 套博物馆展品的活态化改造清单** | ★★★★★ |
| **[02-WORKSHOP-PIPELINE-AND-CODEX-RUNBOOK.md](./02-WORKSHOP-PIPELINE-AND-CODEX-RUNBOOK.md)** | `AntiqueWorkshop`（[fieldbook_workshop.py](../../scripts/art/fieldbook_workshop.py)）API 速查、Cycles OptiX 2K PBR 烘焙配置、8 MB/0.018 m 校验契约、10 条血泪避坑指南、TS 数学模型采样法、Playwright/Vitest 验收门禁 | ★★★★★ |
| **[03-REMAINING-CH1-CH2-COSMOS-AND-AIR.md](./03-REMAINING-CH1-CH2-COSMOS-AND-AIR.md)** | 第 1—2 章 **#01–#15**（天体系统、地球与火星基地、大气受热、温室保温、风场、雾霾）15 件展品逐件详细工程卡 | Wave 7 必读 |
| **[04-REMAINING-CH3-CH4-OCEAN-AND-LANDFORMS.md](./04-REMAINING-CH3-CH4-OCEAN-AND-LANDFORMS.md)** | 第 3—4 章 **#16–#27**（流域水沙、水体更新、深海垂向测温、洋流、海冰淡化、溶洞、河谷、三角洲、海岸、等高线、地貌观察、峰丛）12 件展品逐件详细工程卡 | Wave 8 必读 |
| **[05-REMAINING-CH5-CH6-BIOLOGY-SOIL-DISASTER-GEOTECH.md](./05-REMAINING-CH5-CH6-BIOLOGY-SOIL-DISASTER-GEOTECH.md)** | 第 5—6 章 **#28–#45**（植被、土壤质地/成土/水盐、城市内涝、洪涝/干旱/寒潮/滑坡/灾害链/救援、RS/GNSS/GIS/综合应急/储备库）18 件展品逐件详细工程卡，含 `remote` 与 `quake-response-system` 关键 E2E 守则 | Wave 9–11 必读 |

---

## 四、全书 63 件展品总览与分波次重构路线图（Execution Roadmap）

### 波次总表

| 波次 | 范围 | 目标产出 | 核心验证门禁 |
| :--- | :--- | :--- | :--- |
| **Wave U1（底座升级）** | 引擎公共层 | 新建 `textbook-museum-kinematics.ts`、`textbook-museum-vfx.ts`、`textbook-museum-interaction.ts`；升级 `textbook-book.ts`、`textbook-museum-mount.ts`、`textbook-museum-materials.ts`、`textbook-foley.ts`、`textbook-style.css` | `tsc`, `vite build`, `vitest (628)`, `playwright (12/12)` |
| **Wave U2（既有前 9）** | 既有 18 件第 1—9 号 | 为 `tides`, `solar`, `soil-composition`, `thermal`, `aeolian`, `earthquake`, `earth`, `density`, `karst` 接入弹簧动力学、飘带/烟雾 VFX、悬停高亮、部位聚焦与直操开关 | 逐件桌面/平板截图目检 + `vitest` + E2E |
| **Wave U3（既有后 9）** | 既有 18 件第 10—18 号 | 为 `atmosphere`, `waves`, `soil`, `river`, `typhoon`, `history`, `salinity`, `breeze`, `water` 接入弹簧动力学、GPU 位移/流线、分段折叠入座与直操控件（严守 `breeze` `.keep-process-note`） | 逐件截图目检 + `process.spec.ts` 全绿 |
| **Wave 7（Ch1–2，15 件）** | `#01`–`#15` | `cosmic-scale`, `habitable`, `solar-distribution`, `sun`, `solar-activity`, `geo-time`, `seismic-waves`, `external-spheres`, `mars-base`, `air-composition`, `heating`, `greenhouse`, `pressure-wind`, `wind-forces`, `haze` | `verify-museum-glbs.mjs`（33/33）+ 逐件 Playwright 图审 |
| **Wave 8（Ch3–4，12 件）** | `#16`–`#27` | `basin-system`, `water-renewal`, `temperature`, `currents`, `desalination`, `karst-cave`, `river-valley`, `delta`, `coastal-landform`, `slope`, `terrain-observation`, `karst-livelihood` | `verify-museum-glbs.mjs`（45/45）+ 逐件 Playwright 图审 |
| **Wave 9（Ch5，7 件）** | `#28`–`#34` | `forest`, `vegetation`, `soil-texture`, `soil-factors`, `soil-care`, `city-rain-system`, `urban-waterlogging` | `verify-museum-glbs.mjs`（52/52）+ 逐件 Playwright 图审 |
| **Wave 10（Ch6 灾害，6 件）** | `#35`–`#40` | `flood`, `drought`, `cold-wave`, `slide`, `disaster-chain`, `mitigation` | `verify-museum-glbs.mjs`（58/58）+ 逐件 Playwright 图审 |
| **Wave 11（Ch6 3S 与综合，5 件）** | `#41`–`#45` | `remote`, `gnss`, `gis`, `quake-response-system`, `warehouse` | **全书 63/63 GLB 通过 + 全量 Vitest + 12/12 Playwright E2E** |

---

## 五、不可妥协的工程红线（Hard Guardrails for Codex）

1. **100% 纯离线运行时**：最终应用运行阶段不得出现任何外网 HTTP 请求。所有 Poly Haven PBR 贴图均位于构建期目录 `work/open-assets/textures/`，运行时仅加载随包静态资产（`public/instruments/*.glb` 等）。
2. **严禁删除既有 `*-world.ts` 与二维 SVG 渲染器**：全套 628 个 Vitest 单元测试与 2D 移动端降级阅读依赖这些模块。博物馆 GLB 作为桌面 3D 展示层挂载在 [textbook-book.ts](../../src/textbook-book.ts) 的 `MUSEUM_EXHIBITS` 注册表上，绝不能破坏二维回退路径。
3. **三条高敏 E2E 测试契约不可破坏**：
   - **`remote`（#41）**：[process.spec.ts](../../tests/current-e2e/process.spec.ts#L73) 会在 **3D 教师演示模式** 下打开 `remote` 并以键盘操作 `#phase=900`；[accessibility-mobile.spec.ts](../../tests/current-e2e/accessibility-mobile.spec.ts#L50-L70) 会在 2D 移动端测试 `remote` 的 SVG。因此 `remote` 接入博物馆 GLB 时，必须保证 `#phase` 进度条、`telemetry` 与教师态书签隔离完全兼容。
   - **`quake-response-system`（#44）**：它的 `controls` 为 `[]`，底部按钮是通过 [textbook-main.ts](../../src/textbook-main.ts#L266-L267) 注入的 `quakeResponseActions` 位掩码证据开关（`data-evidence-action`）。控制器 `setState(phase, bitmaskSelection)` 必须按 `bitmaskSelection`（遥感/定位/路网比特位）逐项驱动对应仪器部件！
   - **`breeze`**：[textbook-main.ts](../../src/textbook-main.ts#L318) 保留了 `#process-note`（`.keep-process-note`）供 [process.spec.ts](../../tests/current-e2e/process.spec.ts#L4-L34) 断言海陆风旁注，切勿误删该特例。
4. **GLB 尺寸与物理 datum 刚性约束**：
   - 单件 GLB 体积必须 `<= 8.0 MB`（建议控制在 `4.5–7.5 MB`）。
   - 根节点 `userData.metresPerUnit === 1`、`userData.paperTopMetres === 0.018`。
   - `WalnutBase.userData.footprint = [W, D]` 严控 `W <= 0.170 m`、`D <= 0.220 m`；`Floor.userData.paperContact === true` 且世界坐标 `minY === 0.018`（误差 `< 1e-4`）。

---

## 六、Codex 分波次直接执行指令模板（Copy-Paste Prompt for Codex）

将下面这段提示词直接发给 Codex，每次指定一个波次（例如先跑 `Wave U1`，再 `Wave U2`，再 `Wave 7`），即可稳定落地、不跑偏：

```text
请先阅读 docs/museum-blueprint/README.md、docs/museum-blueprint/01-LIVELINESS-AND-FLEXIBILITY-ENGINE.md 以及 docs/museum-blueprint/02-WORKSHOP-PIPELINE-AND-CODEX-RUNBOOK.md。
本次只执行【Wave <X>】（严格按对应文档章节的规格实现）：
1. 所有 3D 建模均须使用 Blender 4.5.4 + scripts/art/fieldbook_workshop.py (AntiqueWorkshop) 以 Cycles OptiX 烘焙 2K/1.5K PBR 贴图至 public/instruments/<id>-instrument.glb，单件 <= 8.0 MB；
2. 汉字黄铜铭牌一律使用 AntiqueWorkshop.FONT_SERIF_CN (C:/Windows/Fonts/STSONG.TTF) 立体蚀刻/嵌铜雕刻；
3. 严禁删除任何 *-world.ts 或 2D SVG 代码；所有控制器必须接入 01 号文档设计的弹簧阻尼、悬停提示、部位聚焦(focusTargets)与直接拖拽交互；
4. 完成后运行并通过全部门禁：
   - node scripts/art/verify-museum-glbs.mjs
   - npx tsc --noEmit
   - npx vite build
   - npx vitest run --maxWorkers=4
   - 为本次新增/升级的每件展品执行无头 Playwright 截图脚本并用图像检查确认无穿透、无乱码、构图饱满，随后运行 npx playwright test。
```

---

## 附录 A：待补充 AI 概念图（`03`–`08`）生成提示词（配额恢复后可补生成）

当 `gemini-3.1-flash-image` 配额重置（UTC `2026-11-24T13:47:05Z` 之后），可用下列 6 段提示词补齐 `docs/museum-blueprint/concepts/03`–`08`：

- **`03-oceans-and-hydrology.png`（2×2）**：18 世纪黄铜海洋水文仪器四宫格——（左上）清澈蓝绿海流曲流黄铜槽与铜质洋流飘带及侧向齿轮；（右上）高挑玻璃深海测温水柱与黄铜手摇绞盘铜探头；（左下）双层流域水量平衡玻璃虹吸台与铜堰闸门；（右下）黄铜重力滴滤海冰架与玻璃防溅罩手摇离心淡化仪。置于摊开书页与深绿皮垫，无文字标签。
- **`04-geomorphology-landforms.png`（2×2）**：18 世纪黄铜地貌与测绘仪器四宫格——（左上）切面石灰岩溶洞框带内置发光微缩铜灯与钟乳石笋；（右上）核桃木峡谷冲积扇与齿条推动的三角洲河口；（左下）玻璃海岸波浪槽内含海蚀崖、海蚀拱桥、海蚀柱与湿润沙滩；（右下）齿条升降同心黄铜等高线地形台配迷你黄铜经纬仪。置于摊开书页与深绿皮垫，无文字标签。
- **`05-vegetation-and-soil.png`（2×2）**：18 世纪黄铜植物与土壤实验柜四宫格——（左上）三层森林成层玻璃植物标本柜带滑轨测光探头；（右上）七种植被带旋转黄铜标本转盘配铰链铜放大镜；（左下）砂土/壤土/黏土三联玻璃渗滤筒对照架；（右下）暖光加热灯下的土壤毛细返盐结晶实验槽与麦秆覆盖铜盖。置于摊开书页与深绿皮垫，无文字标签。
- **`06-disasters-and-geotech.png`（2×2）**：18 世纪黄铜防灾与 3S 光学测绘台四宫格——（左上）带黄铜淋水排管的斜坡滑坡碎裂块与多米诺堰塞链机构；（右上）硬化/透水/雨水花园三联海绵城市降雨对比槽；（左下）弧形铜轨多星定位与遥感光学三角测量台；（右下）双铜立柱背光多层玻璃幻灯片地图叠加分析台配木质救灾沙盘。置于摊开书页与深绿皮垫，无文字标签。
- **`07-kinematics-liveliness-architecture.png`（单幅特写）**：微距展示一台落在摊开课本上的 18 世纪黄铜实验仪核心联动结构：外露咬合伞齿轮与蜗杆、弹簧阻尼离心调速飞球连杆、吹制玻璃酒精灯照亮半透明气流丝带、铰链翻开的黄铜剖视窗门与旋转放大目镜。
- **`08-existing-18-upgrade-showcase.png`（单幅特写）**：微距展示“活态化改造”后的海岸热力环流与潮汐实验槽：柔和迎风飘拂的微型丝绸风旗、透光玻璃海水中跳跃的岸线泡沫与水底焦散光斑、暖流上方升腾的薄雾微粒、以及带滚花纹理的手摇铜阀门与导轨滑块。
