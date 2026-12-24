# 04 · 剩余展品全案设计（第 3—4 章：#16–#27 流域海洋与塑造地表地貌）

> 本卷覆盖 **Wave 8** 需重构的全部 **12 件**第 3、4 章展品（第 3 章 #16–#20；第 4 章 #21–#27）。其中 **8 件**已经拥有可复用核心几何雕塑（位于 [src/assets/field-instruments/](../../src/assets/field-instruments)），本方案指导 Codex 将其升华改造为带有阶梯黑胡桃底座、真实折射水体、黄铜齿轮与可开合观测结构的 18 世纪博物实验仪。

---

## 第 3 章：地球上的水（#16–#20）

### 既有雕塑几何参考（改造前原貌，用于提取水体与水文槽本体）
![第3章海洋水文改造基准](./concepts/03-oceans-hydrology-base-sculptures.png)
- 左上：`#19 currents` 大洋洋流表 · 右上：`#17 water-renewal` 水体更新双槽虹吸仪 · 左下：`#20 desalination` 海冰离心与重力淡化仪 · 右下：`#14 wind-forces` 罗盘风向仪。

---

### `#16` `basin-system` · 综合观察 流域里的水与沙

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `basin-system` / `basin-system` · PDF 第 52 页（右页，印页 47），推荐锚点 `[0.538, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.145]` m · `BasinSystemInstrument` |
| **Controls / Playback** | `["本次水路","长期累积","强降水对照"]` · `playback: 'once'` · `restartOnSelection: true` |
| **既有源码与资产** | [textbook-integrated-model.ts](../../src/textbook-integrated-model.ts) (`INTEGRATED_INSPECTIONS['basin-system']`, `basinRiverPoint`, `basinGround`, `basinFloodTriangles`), [textbook-basin-specimen.ts](../../src/textbook-basin-specimen.ts), [textbook-basin-detail.ts](../../src/textbook-basin-detail.ts) |

- **18 世纪黄铜机械设计**：一座精巧的三段式全息流域物理砂水台——左侧崇山峻岭上游源区（顶部悬置带铜质雨丝喷嘴的积云支架）、中游冲积曲流平原、右侧河口海岸入海口（透明 `clearSeawater` 三角洲浅滩）；**前侧半块山地岩石切面制作成可水平滑抽拉或铰链翻开的前坡地下标本盒（`BASIN_SpecimenDrawer`）**，拉出即暴露渗透含水层与潜水回海地下路径！铭牌 `流域水沙综合观察`。
- **Blender 节点与烘焙计划**：用 `node` 采样 `basinGround(x,z)` 与 `basinRiverPoint(t)` 生成连续细腻流域山谷体素曲面，纹理复用 `brown_mud_03` + `coast_sand_01` + `excavated_soil_wall`（`nature` 1536）；海湾与河道水面设 `museumWater = True`；机械节点 `BASIN_SpecimenDrawer`、`BASIN_Crank`、`BASIN_FloodGate`、`BASIN_CloudRack`、`BASIN_Key_0..2`。
- **灵动运动学与着色器**：
  - 使用 2 套 `FlowRibbonMesh`：**浅天蓝水体丝带**（从山麓汇流经曲流到达河口）与**赭黄色泥沙载荷流带**（在上游悬移冲刷，在下游河曲凸岸与河口缓慢沉积，配合泥沙颗粒微沉着底！），地下水位暗蓝路径穿过前侧抽拉标本盒流向海湾；
  - 切换 `强降水对照` 时洪水水位面（复用 `basinFloodTriangles` 高程数学）沿下游平滑涨起并触发 `wetSurface` 漫滩湿润光泽；
  - 兼容原 `INTEGRATED_INSPECTIONS['basin-system']` 全部 9 个局部观察开关：`specimen-open` / `specimen-closed` 用 `SpringScalar` 丝滑推拉前坡地下切片！
- **直接交互与部位聚焦**：可直接拖拉前侧铜环抽手拉开/推回地下水切片盒；拨动上游雨云铜阀门或摇动手柄回溯水沙过程；`focusTargets` 严格沿用 `[overview, water, upper, bend, mouth, groundwater, sediment, specimen-open, specimen-closed]`。
- **科学核验**：遵守 `INTEGRATED_REFERENCES['basin-system']`——明确“本次水路”与“长期累积”是两种**不可混同的时空尺度**，前坡切片开合只为便于观测，不表真实岩层位移。

---

### `#17` `water-renewal` · 水体更新与水资源短缺

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `water-renewal` / `water-renewal` · PDF 第 53 页（左页，印页 48），推荐锚点 `[0.48, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.125]` m · `WaterRenewalInstrument` |
| **Controls / Playback** | `["取用与补给相当","取用超过补给","水体污染"]` · `playback: 'once'` · `restartOnSelection: true` |
| **既有源码与资产** | [textbook-water-renewal-model.ts](../../src/textbook-water-renewal-model.ts) (`evaluateWaterRenewal`), [textbook-water-renewal-world.ts](../../src/textbook-water-renewal-world.ts), **[water-renewal.json](../../src/assets/field-instruments/water-renewal.json)（39 批雕塑已存在！）** |

- **18 世纪黄铜机械设计**：完整解包优化 [water-renewal.json](../../src/assets/field-instruments/water-renewal.json) 的三联黄铜高脚玻璃储水装置——右上高位“自然降水补给小铜槽”经带调节阀紫铜导流管向中心玻璃“主含水层/水库大圆筒”注水（壁面刻镶黄铜水位尺度尺 + 内浮青铜水位参照环）；左下设带手拧齿轮调节阀的“取用与污水排入玻璃缸”以及中心前端一枚带玻璃取样管的水质色度对照瓶！铭牌 `水体更新与短缺`。
- **Blender 节点与烘焙计划**：复用重构 `water-renewal.json` 圆柱桶、紫铜进出管壁与高脚支座；替换中间透明硼硅玻璃缸壁（`renderOrder=2`）与内部折射水体（`clearSeawater`, `aboveWaterFitting = True` 给悬浮铜浮标 `RENEW_DatumFloat`）；运动件 `RENEW_SupplyValve`、`RENEW_OutletValve`、`RENEW_DatumFloat`、`RENEW_SampleVial`、`RENEW_DialPointer`、`RENEW_Key_0..2`。
- **灵动运动学与着色器**：
  - 按 `evaluateWaterRenewal(phase, selection)` 动态驱动：中心水面高度与浮子随补给/取用差平顺升降（加入 `AmbientLife.buoyancy` 微颤），并从上方进水管吐出脉冲细水柱（`FlowRibbonMesh` + 溅落微水滴触发轻微 `playWaterDrop()`）；
  - 处于 **“取用超过补给”** 时，出水阀自动多拧开 60°、右侧储水缸液面迅速低于铜参照虚线环、水位警报指针对准赤红色缺水刻区；
  - 处于 **“水体污染”** 时，一条深褐污浊流丝从污口注下并经着色器颜色混合在玻璃缸体内弥漫染浑（`diffuseColor` 由清亮蓝绿渐混为混浊土黄），旁侧前端“水质样本瓶”随之浑浊，直观说明“总量看似够，可可用洁净淡水照样短缺！”
- **直接交互与部位聚焦**：旋拧进水铜阀 / 出水阀门开关或点击右侧“水质样本瓶”特写查验污染色泽；完整兼容 [textbook-inspection.ts](../../src/textbook-inspection.ts#L5) 5 个部位：`overview`, `supply`, `storage`, `receiver`, `sample`。
- **科学核验**：遵守 note 提示——储水变化仅表示局地可更新可用淡水量变化，并非全球水量凭空消灭。

---

### `#18` `temperature` · 图 3.8 海水温度随深度的变化

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `temperature` / `temperature` · PDF 第 55 页（左页，印页 50），推荐锚点 `[0.48, 0.48]` |
| **底座 Footprint / Root** | `[0.155, 0.130]` m · `SeaTemperatureInstrument` |
| **Controls / Playback** | `["表层","约1000米","深层"]` · `controlPhases = [0, 0.2, 1]` · `playback: 'once'` |
| **既有源码与资产** | [textbook-temperature-model.ts](../../src/textbook-temperature-model.ts) (`approximateTemperatureAtDepth`, `TEMPERATURE_STOPS`), [textbook-temperature-world.ts](../../src/textbook-temperature-world.ts), [textbook-hydrology-cutaway.ts](../../src/textbook-hydrology-cutaway.ts) |

- **18 世纪黄铜机械设计**：极具历史深度的**垂向深海温盐探空绞盘玻璃柱台**：垂直立起的硼硅玻璃深海剖面方柱（深度从 `0m` 刻度到 `5000m`，玻璃背面铜板蚀刻原图经典的三段折线型随深度水温变化金属浮点铜线曲线！）；柱顶架设一座敞开伞齿轮绞盘臂，一根细银钢丝垂下一枚**紫铜深海温感探头吊锤（`TEMP_Probe`）**；柱体右侧配一枚大口径瓷盘水银温度表针。铭牌 `海水温度垂直变化`。
- **Blender 节点与烘焙计划**：`TEMP_WinchCrank`、`TEMP_WinchSpool`、`TEMP_Cable`、`TEMP_Probe`（贴 `aboveWaterFitting = True`）、`TEMP_DialPointer`、`TEMP_CurveSlider`、`TEMP_Key_0..2`；玻璃水柱本体内部设置垂直渐变衰减海水材质（顶部阳光暖青蓝 → 1000 m 温跃层急剧变冷深海青 → 底层冰冷靛蓝）。
- **灵动运动学与着色器**：
  - 摇动顶部绞盘曲柄或滑块，钢索精准收放 `TEMP_Probe` 在海水中升降（配合 `AmbientLife.pendulumSway` 停下后的轻微水中悠荡）；
  - 水中金属温度曲线嵌条上有一枚发光游标珠同步沿弯折曲线追随移动：在 `0–1000 m` 温跃层（`phase 0 -> 0.2`）探头仅下沉上部五分之一，右侧大温度表针剧烈向左骤降；而 `1000 m` 以下继续下潜至底时，温度表针几乎纹丝不动维持低温！
- **直接交互与部位聚焦**：直接转动绞盘手摇柄或点击水柱上下拖拽深海铜探锤；完整继承 `textbook-inspection.ts#L19-L21` 的 `overview`（当前深度）与 `surface-compare`（表层对照）。
- **科学核验**：遵守 `processTimeline` 警告——曲线与水面始终静止恒温，移动的只是“测温观察深度探针”，绝不让学生误以为全球海洋正在骤然降温。

---

### `#19` `currents` · 图 3.26 海水运动（洋流）

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `currents` / `current` · PDF 第 66 页（右页，印页 61），推荐锚点 `[0.538, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.128]` m · `CurrentsInstrument` |
| **Controls / Playback** | `["起点","前移","末位置"]` · `controlPhases = [0, 0.5, 1]` · `playback: 'once'` |
| **既有源码与资产** | [textbook-current-model.ts](../../src/textbook-current-model.ts) (`currentPathPoint`, `currentPathTangent`, `CURRENT_STOPS`), [textbook-current-world.ts](../../src/textbook-current-world.ts), **[currents.json](../../src/assets/field-instruments/currents.json)（36 批已存在！）** |

- **18 世纪黄铜机械设计**：提取 [currents.json](../../src/assets/field-instruments/currents.json) 的海域浅滩、岸线岩石断面与水体流道框架，升格为黑胡桃镶铜海流实验槽：槽前加装螺旋黄铜滑轨游标与正交小表盘；清晰区分两类水中实验物——一团带金环浮标的**被跟踪海流包裹水团（随流真正整体长距离前移）**，旁边加设两组停于原地的**带铜锚链定点波浪小浮标（仅在原地小圈往复摇晃）**，以鲜明对比彻底区分“海水运动之海流（水平大范围迁移）”与“波浪（原地振动而不迁流）”。铭牌 `洋流稳定定向流动`。
- **Blender 节点与烘焙计划**：复用重构 `currents.json` 岸岩与流道，海面用 `clearSeawater` + `wetSurface` 沿岸焦散；动态件 `CURR_Crank`、`CURR_Cursor`、`CURR_DialPointer`、`CURR_ParcelFleet`（流团漂流舰队与示踪金环）、`CURR_WaveFloats`（原地摇曳定点锚标）、`CURR_Key_0..2`。
- **灵动运动学与着色器**：
  - 海流轨迹由多条宽润透明的 `FlowRibbonMesh` 编织成流态通道，随 `phase` 在海底沙波与岸岩之间缓缓流动（`currentPathPoint`）；起点墨色基准铜圈始终锚定不移动；
  - 被追踪的蓝色海水包裹随丝杠滑行长途奔赴末位置，而旁边那排黄铜细锚链波浪小浮子在流道外侧永远保持原地圆周颤振（叠加波面微晃 `AmbientLife.buoyancy`）。
- **直接交互与部位聚焦**：侧向曲柄、正面滑轨铜游标均支持手感顺滑拖拽；点选海域起点墨圈与末位置铜圈快速跳转对比；`focusTargets`：`海流槽全图`、`起点对照浮圈与原地波浪浮标`、`末位置聚散对比带`。
- **科学核验**：遵守课本科学限定——直观区别“海水大范围稳定流动（海流）”与“质点原地回旋（波浪）”，不以本窄槽代表真实海岸尺度。

---

### `#20` `desalination` · 问题研究 · 海冰淡化

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `desalination` / `desalination` · PDF 第 69 页（左页，印页 64），推荐锚点 `[0.48, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.130]` m · `DesalinationInstrument` |
| **Controls / Playback** | `["重力排盐","破碎离心"]` · `playback: 'once'` · `restartOnSelection: true` |
| **既有源码与资产** | [textbook-desalination-model.ts](../../src/textbook-desalination-model.ts) (`evaluateDesalination`, `desalinationPocketProjection`, `desalinationFragmentPose`), [textbook-desalination-instrument.ts](../../src/textbook-desalination-instrument.ts), **[desalination.json](../../src/assets/field-instruments/desalination.json)（43 批已存在！）** |

- **18 世纪黄铜机械设计**：基于 [desalination.json](../../src/assets/field-instruments/desalination.json) 已有精湛工业雕塑（见图 3 左下），全面换装古铜胡桃木材质并深化可透视细节：左/前侧为**铜网支撑海冰块恒温微融滴滤架**（透明晶莹冰块内部嵌套清晰可见的深 amber 高盐卤水囊包 `BRINE_POCKET`，下配玻璃量筒接浓盐水）；右侧为带圆弧玻璃防溅盖的**手摇齿轮驱动铜丝离心转篮仪**（一格手摇曲柄带大配重齿轮使冰碎块飞旋甩脱浓盐水）。铭牌 `海冰淡化两种方法`。
- **Blender 节点与烘焙计划**：复用重构 `desalination.json` 的网格篮、采集瓶、手摇转子及半透明冰块（玻璃折射材质加轻微冰霜纹理）；核心运动节点 `DESAL_Crank`、`DESAL_Rotor`、`DESAL_IceBlock_0..3`、`DESAL_BrineCup`、`DESAL_Key_0..1`。
- **灵动运动学与着色器**：
  - **工况 0（重力排盐）**：海冰块顶部在微温下表层泛起晶亮融水反光，冰内包裹的琥珀盐水囊随重力缓缓沿垂直细通道下滴渗出（`VapourPlume` 微冷雾 + 水滴坠落触发 `playWaterDrop()`），下部盐水杯液位微升，而**冰块上部始终科学保留少量残留包裹盐囊**（不彻底归零！）；
  - **工况 1（破碎离心）**：右侧铜离心手轮以 `CrankInertia` 高速旋起齿轮啸鸣感，玻璃防溅罩内碎片在离心力下高速抛甩甩出琥珀细微水滴飞溅至外环接水槽（`FlowRibbonMesh` 切向飞溅水线），甩干后的中心冰渣迅速变得晶莹透亮洁白！
- **直接交互与部位聚焦**：侧摇甩干铜曲柄越快离心转速越猛；点击玻璃防溅罩可“半翻开启盖”检查冰屑净度；`focusTargets`：`全仪对照台`、`重力滴滤微融冰晶囊`、`手摇齿轮离心转篮`。
- **科学核验**：遵守 note 科学严密性——淡化后仍保留极少量包裹盐水，模型仅比较分离机理，不能推断“处理后立即可生饮”，须统筹能耗、成本与生态综合讨论。

---

## 第 4 章：地貌与地貌观察（#21–#27）

### 既有雕塑几何参考（改造前原貌，用于提取地质岩石与地貌本体）
![第4章地貌雕塑改造基准](./concepts/04-landforms-base-sculptures.png)
- 左上：`#21 karst-cave` 地下溶洞与石钟乳 · 右上：`#22 river-valley` 山地/平原河谷铅锤测量架 · 左下：`#23 delta` 河口三角洲推进槽 · 右下：`#24 coastal-landform` 海蚀拱桥基岩原型。

---

### `#21` `karst-cave` · 地下喀斯特地貌

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `karst-cave` / `karst-cave` · PDF 第 73 页（左页，印页 68），推荐锚点 `[0.48, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.130]` m · `KarstCaveInstrument` |
| **Controls / Playback** | `["溶洞","石钟乳与石笋"]` · `playback: 'once'` · `restartOnSelection: true` |
| **既有源码与资产** | [textbook-karst-observer.ts](../../src/textbook-karst-observer.ts), [textbook-ground-process-model.ts](../../src/textbook-ground-process-model.ts) (`caveRoofHeight`, `evaluateCaveDeposition`), [textbook-models-land-extra.ts](../../src/textbook-models-land-extra.ts), **[karst-cave.json](../../src/assets/field-instruments/karst-cave.json)（38 批雕塑已存在！）** |

- **18 世纪黄铜机械设计**：复用 [karst-cave.json](../../src/assets/field-instruments/karst-cave.json) 的天然苍灰粗糙石灰岩溶洞拱壁剖面与钟乳石笋群（见图 4 左上），为其穿上全套博物展示仪礼服：岩块四周嵌上精工铆接黄铜边框与透明前部观察玻璃窗（可滑移），溶洞正前地轨加装一盏**能在导轨上左右滑动并透射洞壁纹理的黄铜手提地质探灯（`CAVE_LanternCarriage`）**！底板前设铜游标拨杆与双钢琴键。铭牌 `地下喀斯特地貌`。
- **Blender 节点与烘焙计划**：复用重构 `karst-cave.json` 岩体 `arch, back, floor` 贴以真实凹凸石灰岩理 PBR（`nature` 1536），而洞顶钟乳石、石笋及石柱用半透明温润方解石玉髓质感重烘焙并按生长层拆分为可渐长微件 `CAVE_Stalactite_*`、`CAVE_Stalagmite_*`；机械节点 `CAVE_LanternCarriage`（挂接真实暖光 `PointLight` 限制在 `INSTRUMENT_LIGHT_LAYER`！）、`CAVE_FrontGlass`、`CAVE_Key_0..1`。
- **灵动运动学与着色器**：
  - `tick(dt)`：按 `evaluateCaveDeposition` 随 `phase` 演示过程：
    1. “溶洞”阶段：洞内暗涌地下水流过岩缝扩溶，顶底岩腔微微润湿反光（`wetSurface` 碳酸钙水膜镜面 glint）；
    2. “石钟乳与石笋”阶段：洞顶渗出的滴水滴落（随机分布错峰坠落 `playWaterDrop()` 微声），水滴砸落洞底同时上方钟乳石缓缓垂长、下方石笋缓缓拔节，最终部分一对迎合对接成雄伟的**石灰岩洞心石柱**；
  - 前轨上的**手提铜探灯**随 `phase`（或直接鼠标拖动！）沿溶洞横穿巡检，真实暖光照亮钟乳石侧壁阴影，带来极其震撼的立体博物馆沉浸感！
- **直接交互与部位聚焦**：直接左右拖移轨道上的“地质铜提灯”贴近细观每一根钟乳石与石笋表面肌理；点选玻璃前窗开关镜；`focusTargets`：`溶洞全剖面`、`顶底钟乳与石笋对接柱`、`巡检暖光手提铜灯`。
- **科学核验**：遵守 note 提示——动画进度不等于真实百万年地质时标，仅阐释“溶蚀成腔→富含碳酸氢钙滴水沉积”物理过程。

---

### `#22` `river-valley` · 河流地貌与河谷

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `river-valley` / `river-valley` · PDF 第 74 页（右页，印页 69），推荐锚点 `[0.538, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.134]` m · `RiverValleyInstrument` |
| **Controls / Playback** | `["山地河谷","平原河谷"]` · `playback: 'once'`（[playbackPolicy](../../src/textbook-playback-policy.ts#L16) 标定为空间对比观察：`once: true`, `label: '观察位置'`） |
| **既有源码与资产** | [textbook-valley-world.ts](../../src/textbook-valley-world.ts), [textbook-valley-drawing.ts](../../src/textbook-valley-drawing.ts), **[river-valley.json](../../src/assets/field-instruments/river-valley.json)（45 批已存在！）** |

- **18 世纪黄铜机械设计**：完整发扬 [river-valley.json](../../src/assets/field-instruments/river-valley.json) 最具特色的维多利亚机械美学（见图 4 右上）——**从左端深切 V 形山地峡谷平滑过渡到右端开阔平坦槽形/宽谷的地质块**上方，悬伸一条刚性**黄铜测绘悬臂天车（`VALLEY_GantryBeam`）**，导轨上挂着三枚带铜线卷盘的三线垂钓式**黄金测量铅锤（左岸、谷底水深、右岸）**！当学生拖动滑块沿河流纵向巡检断面，三线滚筒自动放绳收绳，使三枚黄铜铅锤完美贴靠地形坡度并在前方铅直高度刻尺上比出 V 型与槽型断面几何！铭牌 `V形峡谷与宽谷`。
- **Blender 节点与烘焙计划**：复用 `river-valley.json` 地貌断面及分层地层侧壁，河水带换作半透流动性 `clearSeawater`；升级高精度天车部件 `VALLEY_Carriage`、`VALLEY_Reel_0..2`、`VALLEY_Cord_0..2`、`VALLEY_Bob_0..2`、`VALLEY_Key_0..1`、`VALLEY_Crank`。
- **灵动运动学与着色器**：
  - 滑车与铅锤垂绳接入 `SpringScalar(omega=14, zeta=0.65)`：车轮快移时三根垂线带着铅锤产生微妙真实**单摆拖尾晃动（`pendulumSway`）**，停稳后垂线悄然归静，活灵活现！
  - 水道表面铺设加速减缓变化 `FlowRibbonMesh`（V 谷急流窄亮湍急→平原宽谷水带平缓分叉慢流）。
- **直接交互与部位聚焦**：鼠标直接抓拉悬臂上的“铜制测绘滑车”，沿着全长峡谷到平原任意截面拉动测量；点“山地/平原”按键直接定位对比；`focusTargets`：`全流域纵贯谷地`、`三铅锤V谷横断面特写`、`平缓宽谷与悬臂绞盘`。
- **科学核验**：遵守对比教学规范——展示河谷从山地到平原横剖形态的典型对照关系，不把单一地貌曲解为处处必须相同截面。

---

### `#23` `delta` · 冲积平原与河口三角洲

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `delta` / `delta` · PDF 第 76 页（右页，印页 71），推荐锚点 `[0.538, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.140]` m · `DeltaInstrument` |
| **Controls / Playback** | `["冲积平原","河口沉积","三角洲推进"]` · `playback: 'once'` |
| **既有源码与资产** | [textbook-delta-model.ts](../../src/textbook-delta-model.ts) (`evaluateDeltaDeposition`, `deltaSurfaceHeight`, `deltaBranchPoint`), [textbook-delta-world.ts](../../src/textbook-delta-world.ts), **[delta.json](../../src/assets/field-instruments/delta.json)（37 批已存在！）** |

- **18 世纪黄铜机械设计**：将 [delta.json](../../src/assets/field-instruments/delta.json) 的河口冲积水槽（见图 4 左下）全面黄铜精雕化——上端立起一座紫铜漏斗式“携沙来水给水塔”，经干流向海口平滩倾泻水沙；前缘浅海为真折射 `clearSeawater`；右 front 置一根可拖动黄铜齿条游标（`DELTA_Rack`, `DELTA_Pinion`），随三角洲沉积体逐层向外推移海岸线；水草与湿地芦苇用精细微小叶片标出。铭牌 `河口三角洲发育`。
- **Blender 节点与烘焙计划**：利用 [sample-delta.mjs](../../scripts/art/sample-delta.mjs) 逻辑读取 `deltaSurfaceHeight(state, u, v)` 生成可多帧形态变形顶点数组/预采样高度缓存；保留核心 `delta.json` 水草与紫铜漏斗塔；运动节点 `DELTA_Rack`、`DELTA_Pinion`、`DELTA_ShoreGauge`（沿海进退标尺）、`DELTA_Key_0..2`、`DELTA_Terrain`（动态高程水体着色）。
- **灵动运动学与着色器**：
  - 按 `evaluateDeltaDeposition(phase)` 实时隆升海底泥沙高程，露出海平面的新成三角洲沙咀立刻呈现干湿分区效果（`wetSurface` + 潮湿沙岸暗色边缘）；
  - 分汊河网沿着当前发育分支 `deltaBranchPoint` 实时铺展多路动态变宽的 `FlowRibbonMesh`（携带闪光微沙颗粒流到分汊口并减速抛落停积！），顶部湿地细芦苇绑定 `attachFoliageSway` 微动。
- **直接交互与部位聚焦**：可直接拖曳前端黄铜齿条滑杆往复看“海水后退、陆地向海生长推进”瞬间；点选上游铜水斗开闸/闭闸；`focusTargets`：`河口三角洲全局`、`分汊流道沉积扇前缘`、`齿条岸线测绘机构`。
- **科学核验**：遵守 note 提示——河口推进速率和幅面只做流速下降泥沙沉积机理展示，不代表所有河口都能形成三角洲，亦非无限推进。

---

### `#24` `coastal-landform` · 海岸侵蚀与堆积

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `coastal-landform` / `coastal-landform` · PDF 第 79 页（左页，印页 74），推荐锚点 `[0.48, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.135]` m · `CoastalLandformInstrument` |
| **Controls / Playback** | `["海蚀崖与平台","海蚀拱桥","海蚀柱","海滩堆积"]` · `playback: 'once'` · `restartOnSelection: true` |
| **既有源码与资产** | [textbook-coastal-process-model.ts](../../src/textbook-coastal-process-model.ts) (`evaluateCoastalProcess`, `transformCoastalBlock`), [textbook-coastal-process-world.ts](../../src/textbook-coastal-process-world.ts), **[coastal-arch.json](../../src/assets/field-instruments/coastal-arch.json) & [coastal-stack.json](../../src/assets/field-instruments/coastal-stack.json)** |

- **18 世纪黄铜机械设计**：以高质感玻璃海浪槽为基础，配备一套**机械旋转四面标本切换转盘**或平滑滑换导轨架，一端装有黄铜偏心轮驱动的水中**拍浪推板**（与 `waves`/`tides` 同宗工艺）：
  - **工况 0（海蚀崖与平台）**：海浪长期拍击崖基淘出深邃“海蚀凹槽”，上部失稳裂块随 `phase` 按 `transformCoastalBlock` 沿裂缝倾斜、真物理坠落滚落于崖脚并残留为崩塌岩块碎砾堆，暴露出底部原生平缓海蚀平台！
  - **工况 1 / 2（海蚀拱桥 / 海蚀柱）**：解包复用 `coastal-arch.json`（见图 4 右下）与 `coastal-stack.json` 真实砂岩层面雕塑，展示岬角两侧洞穿成拱与拱顶垮塌残留孤立海蚀柱；
  - **工况 3（海滩堆积）**：平缓碎石沙砾随浅水波浪携带来回筛分铺平而成绵延沙滩！铭牌 `海岸侵蚀与堆积`。
- **Blender 节点与烘焙计划**：复用精雕层理砂岩 `coastal-arch` 与 `coastal-stack`，海面配 `clearSeawater` + 拍岸泡沫；可落体分块岩 `COAST_FallBlock_0..4`、平台 `COAST_Platform`、波浪推板 `COAST_WavePaddle`、`COAST_Crank`、`COAST_Key_0..3`。
- **灵动运动学与着色器**：
  - `tick(dt)`：水波推动崖脚不断激起**雪白破碎泡沫**（`foam-noise.png` 岸线卷浪）；工况 0 岩块坠落瞬间加入 `SpringScalar` 微弱弹跳静止并滞留在坡脚，触发岩石崩塌沉闷撞击拟音（低通噪声轻响）！
- **直接交互与部位聚焦**：侧向转动造波曲柄触发冲蚀节奏；可点击崖壁裂缝岩块快速回看“凹蚀 -> 失撑 -> 崩落 -> 平台显露”4 个阶段；`focusTargets`：`全浪槽对照`、`海蚀凹槽与崩塌崖脚`、`海蚀拱桥/孤柱特写`。
- **科学核验**：遵守 note 四项为独立对照观察之原理，禁止给用户误导“所有海岸拱桥海蚀柱与沙滩必经单一线性演替顺序”。

---

### `#25` `slope` · 图 4.22 黄土高原某地等高线地形

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `slope` / `slope` · PDF 第 82 页（右页，印页 77），推荐锚点 `[0.538, 0.45]` |
| **底座 Footprint / Root** | `[0.162, 0.145]` m · `SlopeInstrument` |
| **Controls / Playback** | `["平面","抬升","高差"]` · `controlPhases = [0, 0.65, 1]` · `playback: 'once'` |
| **既有源码与资产** | [textbook-slope-model.ts](../../src/textbook-slope-model.ts) (`evaluateSlopeRelief`, `slopeElevationAt`, `SLOPE_SPOTS`), [textbook-slope-comparator.ts](../../src/textbook-slope-comparator.ts), [textbook-loess-section.ts](../../src/textbook-loess-section.ts) |

- **18 世纪黄铜机械设计**：极具物理机关美感的**黄土高原同心等高线齿轮升降模型台**：初始 `phase = 0` 时，整台表面平齐如同一块绘制着原页等高线与“甲（879.0m）”、“乙（885.4m）”铜钉位标的扁平木纸测绘板；摇动前侧齿轮齿条手轮，整座嵌套成 8 级同心锯齿镶铜丝的黄土沟谷与两侧高地被下方可见黄铜升降丝杠**平顺立体拔升**出深沟险壑！旁侧同步升出一把可比对 `6.4 m` 高差的**放大倍尺黄铜游标卡尺 comparator**！铭牌 `等高线立体测绘`。
- **Blender 节点与烘焙计划**：用 `slopeElevationAt` 生成平滑带黄土质理的动态变形山脊地形（或 8 层等高线镶细铜丝阶梯叠片 `SLOPE_ContourRing_0..7` 共 8 组垂直升举柱塞，兼顾极强机械感与精确度！）；旁设 `SLOPE_ComparatorRod`、`SLOPE_PinA`（甲点 879.0m 细铜钉）、`SLOPE_PinB`（乙点 885.4m）、`SLOPE_Crank`、`SLOPE_JackGear_0..2`。
- **灵动运动学与着色器**：
  - **升降过程采用 `SpringScalar` 顺畅过渡**——8 层等高铜片如精密活字机械般渐进垂直错位拔高（绝非 1 帧卡死），底部黄铜千斤顶齿轮可见真实同步咬合转动！
  - `phase > 0.72` 进入高差对照阶段时，旁侧的游标高差比较尺滑移向甲乙两点对齐并亮起金线比尺提示 `乙高 6.4 米`！
- **直接交互与部位聚焦**：侧摇千斤顶手摇柄亲手将“二维地图缓慢拔起变为三维黄土地”；点击甲或乙标牌铜钉快速缩放比对；`focusTargets`：`整张等高线地形板`、`中央沟谷与等高线叠阶`、`甲乙两点游标高差比尺`。
- **科学核验**：遵守 `processTimeline` 警告——明确“这里改变的是二维到三维的观察维度”，绝不是模拟山地地质构造抬升。

---

### `#26` `terrain-observation` · 地貌观察：高度、坡度与坡向

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `terrain-observation` / `terrain-observation` · PDF 第 82 页（右页，印页 77），推荐锚点 `[0.538, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.135]` m · `TerrainObservationInstrument` |
| **Controls / Playback** | `["绝对高度","相对高度","坡度","坡向"]` · `playback: 'once'`（观测部位切变） |
| **既有源码与资产** | [textbook-terrain-survey.ts](../../src/textbook-terrain-survey.ts), [textbook-terrain-survey-world.ts](../../src/textbook-terrain-survey-world.ts), [textbook-survey-bench.ts](../../src/textbook-survey-bench.ts) |

- **18 世纪黄铜机械设计**：经典复古地理野外观测仪全集——一面立体双峰带谷地形盘坐落在胡桃木底盘上，四周各挂接一台真动作的测绘老仪器：
  1. 右端低基准面铺有一片透光薄冰蓝玻璃水平盘（象征“平均海平面 0m”）连一根竖高测量铜标尺（**绝对高度**）；
  2. 两座山峰之间架起一道带有可滑动水平副尺的**跨谷铜测差吊杆**（**相对高度**）；
  3. 陡坡与缓坡各立一面带摆锤的**扇形黄铜倾斜角度计 / 量角规**（**坡度**）；
  4. 上方悬绕一条弧形太阳轨迹轨，挂着暖光照明灯切换正午太阳直射阴阳坡照射（**坡向**，附着北半球中纬阴坡暗翠茂林与阳坡暖金日光差）！铭牌 `地貌观察四要素`。
- **Blender 节点与烘焙计划**：`TERRAIN_SeaGlassPlate`、`TERRAIN_AbsScaleRod`、`TERRAIN_RelDiffCaliper`、`TERRAIN_SlopeProtractor`（带真实摇摆重力铅垂指针 `TERRAIN_PlumbBob`）、`TERRAIN_SunArcArm`（可手动拖滑调日照方位角！）、`TERRAIN_Key_0..3`。
- **灵动运动学与着色器**：
  - 每次切换四要素，对应测绘仪表部件沿导轨用 `SpringScalar` 从休眠收起态炫酷弹出到位，同时太阳轨灯对山坡产生实时动态投影明暗反差（北半球阳坡南坡明亮暖黄、北坡凉青微阴）；量角规小铅垂线带阻尼摆动归垂直！
- **直接交互与部位聚焦**：可直接拖曳“太阳高度与坡向灯臂”改变光照方位观察阳坡/阴坡切换；可直接点击山体陡坡与缓坡移动“量角规测绘小车”；`focusTargets`：`完整地形测绘台`、`绝对与相对高程游标尺`、`陡缓坡度角度规`、`阳坡阴坡太阳弧照仪`。
- **科学核验**：遵守 note——原创教学地形不读取实测海拔，坡向日照明确以北半球中纬度为教学例子。

---

### `#27` `karst-livelihood` · 问题研究 · 喀斯特峰丛山地

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `karst-livelihood` / `karst-livelihood` · PDF 第 85 页（左页，印页 80），推荐锚点 `[0.48, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.138]` m · `KarstLivelihoodInstrument` |
| **Controls / Playback** | `["植被覆盖","破坏与侵蚀","雨涝晴旱","立体农业"]` · `playback: 'once'` · `restartOnSelection: true` |
| **既有源码与资产** | [textbook-karst-terrain.ts](../../src/textbook-karst-terrain.ts), [textbook-models-land-extra.ts](../../src/textbook-models-land-extra.ts), **[karst-livelihood.json](../../src/assets/field-instruments/karst-livelihood.json)（63 批精致立体农业阶梯山体已存在！）** |

- **18 世纪黄铜机械设计**：完整发扬并升华 [karst-livelihood.json](../../src/assets/field-instruments/karst-livelihood.json) 里雕塑好的峻秀喀斯特双峰丛、山间洼地梯田、微缩树林、溶洞地下暗河剖面：
  - 将前缘切割为透明玻璃水土渗漏地下窗（清楚显示**地表土层极薄、地下裂隙多**！）；
  - 山脚洼地安装极细紫铜“农田抽排引水管道与小铜水窖阀”；上方装双色条件指示灯牌（阴雨强涝蓝水线 vs 干旱枯黄警报）。铭牌 `喀斯特山地人地和谐`。
- **Blender 节点与烘焙计划**：复用重构 `karst-livelihood.json` 的峰丛岩体 `rock`、表土 `soil`、四套可切换林被植被组 `trees0..3`（贴合 `museumFoliage` 风摇标签）；新增机械游标 `KARSTLIV_Crank`、`KARSTLIV_RainBar`（顶置细孔降水铜管）、`KARSTLIV_SubwaterPlate`、`KARSTLIV_Key_0..3`。
- **灵动运动学与着色器**：
  - 4 个工况展示惊人地理因果张力：
    1. `植被覆盖`：峰顶冠林截留雨水、`FlowRibbonMesh` 清缓渗透补给溶洞暗河，洼地土壤湿润；
    2. `破坏与侵蚀`：植被撤除裸露出灰白岩石，冲刷雨丝携带浑黄褐色表土顺坡狂冲入地下漏斗（岩层土层变薄露白骨！）；
    3. `雨涝晴旱`：强降雨时洼地来不及下泄即迅速积水淹田（洼地透明蓄水涨升）；转为晴热后土层蓄水能力差且水迅速漏下深处地下河，表面农田瞬转干裂枯黄；
    4. `立体农业`：山顶用林（护坡涵水）、山腰种果/经果林带、山麓梯田耕作、洼地开渠修小水窖蓄滞引水（细细铜管注入梯田缓流润土！）。
- **直接交互与部位聚焦**：旋动前侧雨量与旱涝模拟铜手柄；点击洼地“地下水窖与梯田”焦点切换查看人地调适细节；`focusTargets`：`峰丛洼地全局`、`地下裂隙快漏剖面窗`、`顶林—腰果—麓田立体层带`。
- **科学核验**：遵守 note——模型辅助讨论人类“因地制宜”与生态治理的理性权衡，不保证绝对产业经济收益，不替代实地考察。
