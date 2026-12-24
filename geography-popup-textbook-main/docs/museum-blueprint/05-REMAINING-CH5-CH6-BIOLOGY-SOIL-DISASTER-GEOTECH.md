# 05 · 剩余展品全案设计（第 5—6 章：#28–#45 植被土壤、灾害推演与 3S 光学测绘）

> 本卷覆盖 **Wave 9（第 5 章 #28–#34）**、**Wave 10（第 6 章自然灾害 #35–#40）** 与 **Wave 11（第 6 章地理信息技术与综合系统 #41–#45）** 全部 **18 件**展品，包含 **`#41 remote`** 与 **`#44 quake-response-system`** 的严格 E2E 测试守则。

---

## 第 5 章：植被与土壤（#28–#34）

### 第 5 章土壤实验工艺基准
![土壤四组分黄铜实验仪基准](./concepts/ref-03-soil-target.jpg)
第 5 章全部植物分层展示柜、三联土壤渗滤筒与土壤毛细返盐槽，必须沿用本图的**黑胡桃边框 + 四联铜铭牌 + 光学滴管玻璃夹架 + 高精度表盘 + 真实岩石/壤土/腐殖层湿润渐变纹理**标准工艺。

---

### `#28` `forest` · 图 5.2 森林中的成层现象

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `forest` / `forest` · PDF 第 88 页（右页，印页 83），推荐锚点 `[0.538, 0.45]` |
| **底座 Footprint / Root** | `[0.162, 0.132]` m · `ForestInstrument` |
| **Controls / Playback** | `["乔木层","灌木层","草本层"]` · `controlPhases = [0, 0.5, 1]` · `playback: 'once'` |
| **既有源码与资产** | [textbook-forest-model.ts](../../src/textbook-forest-model.ts) (`FOREST_STOPS`, `evaluateForest`, `FOREST_PLANTS`), [textbook-forest-instrument.ts](../../src/textbook-forest-instrument.ts), [textbook-forest-world.ts](../../src/textbook-forest-world.ts) |

- **18 世纪黄铜机械设计**：一座高挑透亮的**三层森林标本植物玻璃陈列橱**——胡桃木座上方四根修长古铜角柱框起光学玻璃壁，内部生动布置多棵参天高大乔木树冠（附悬垂木质藤本与板根根系）、中层错落耐阴灌木丛、底层茂盛阴生草本与蕨类。顶部悬臂吊挂一盏太阳辐射钨丝模拟灯，立柱齿轨上装一台**竖向升降的黄铜光度照度计滑车与铜制表盘**！铭牌 `森林垂直成层`。
- **Blender 节点与烘焙计划**：复用重构 `forestPartMeshData` 生成流畅乔灌草枝叶网格，枝叶标签置 `museumFoliage = True`；机械件 `FOREST_LightCarriage`（沿垂柱齿轨滑行）、`FOREST_LuxDialPointer`、`FOREST_SolarLamp`、`FOREST_Key_0..2`、可前开铰链玻璃橱门 `FOREST_GlassDoor`。
- **灵动运动学与着色器**：
  - 全林冠开启微风轻摆 `attachFoliageSway`（上层乔木摆幅较显著，灌草随荫蔽减弱）；
  - 滑车自上（乔木层 `phase=0`）向下（灌木层 `0.5` → 草本层 `1.0`）下降时：顶灯穿过茂密冠层的光柱逐渐碎裂散射成斑驳光晕，右侧**黄铜照度计指针**按真实冠层遮光指数衰减规则以 `SpringAngle` 快速落入半阴暗刻度区，直观解释**植物垂直分层主要是争夺林内垂直光照梯度的必然适应**！
- **直接交互与部位聚焦**：上下拖动左侧照度传感器滑车感受林下照度骤跌；掀开前门玻璃橱查看根部竞争；`focusTargets`：`玻璃森林橱全局`、`顶冠喜光乔木层`、`林下阴生灌木草本与照度计`。
- **科学核验**：清晰紧扣“垂直成层现象与林内光照强度自上而下递减的因果关系”。

---

### `#29` `vegetation` · 植被与环境的适应

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `vegetation` / `vegetation` · PDF 第 89 页（左页，印页 84），推荐锚点 `[0.48, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.148]` m · `VegetationInstrument` |
| **Controls / Playback** | `["热带雨林","常绿阔叶林","落叶阔叶林","亚寒带针叶林","热带草原","温带草原","荒漠植被"]` · 注：[playbackPolicy](../../src/textbook-playback-policy.ts#L11) 规定仅 **落叶阔叶林(2)、热带草原(4)、温带草原(5)** 启用季节演替进度条，其余 4 种为静态生态结构！ |
| **既有源码与资产** | [textbook-vegetation-world.ts](../../src/textbook-vegetation-world.ts), [textbook-vegetation-form.ts](../../src/textbook-vegetation-form.ts), [textbook-botanical-specimens.ts](../../src/textbook-botanical-specimens.ts), [textbook-inspection.ts](../../src/textbook-inspection.ts#L28-L31) (`vine, buttress, layers`) |

- **18 世纪黄铜机械设计**：一座宛若邱园（Kew Gardens）植物学馆的**七面转盘黄铜植物生境旋转台**——中央转盘分成七大扇区或七张精密快换标本皿（仅将当前激活植被旋至前端聚光放大区，其余扇区退居后环待命），前侧配置一枚带万向节的**可摆动黄铜植物放大镜（`SpecimenLoupeControl`）**以及一只标着“热量·水分指标”的双指针微气候罗盘。铭牌 `植被与环境适应`。
- **Blender 节点与烘焙计划**：7 套典型植被群落微雕置于可旋转铜座盘 `VEG_Turntable`；雨林扇面特意雕刻突出粗大板根（`VEG_Buttress`）、木质藤本（`VEG_Vine`）与多层次（`VEG_Layers`）；针叶林突出圆锥尖塔抗雪冠型；荒漠突出肉质茎仙人掌（退化为刺叶）与深广地表微根；全植物冠均加 `museumFoliage`。
- **灵动运动学与着色器**：
  - 转动主转盘采用慢阻尼齿轮带动（`SpringAngle` 旋转选区）；
  - 仅在 `selection` 为 `2 (落叶阔叶)` / `4 (热带草原)` / `5 (温带草原)` 时激活季节进度滑块：随着进度推进，**落叶林叶片着色器由青翠渐变金黄枯红并飘落微叶暴露光秃冬枝**；**热带/温带草原**植被随干湿季转换，地面由黑褐湿润枯黄过渡到枯萎暗棕与局部沙尘水汽飘动，生动展现植被对水热季风节律的适应！
- **直接交互与部位聚焦**：点击任意扇区直接转动旋转铜台；点击前部 `SpecimenLoupeControl` 放大镜看叶型（滴水叶尖 / 革质阔叶 / 针叶 / 肉质刺叶）微距对比；当 `selection === 0`（热带雨林）时完整支持 [textbook-inspection.ts](../../src/textbook-inspection.ts#L28-L31) 的 `overview`, `vine`, `buttress`, `layers`！
- **科学核验**：遵守 note——7 类分项对比生境适应形态，并非同一地点顺序演化关系。

---

### `#30` `soil-texture` · 砂土、壤土与黏土

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `soil-texture` / `soil-texture` · PDF 第 94 页（右页，印页 89），推荐锚点 `[0.538, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.125]` m · `SoilTextureInstrument` |
| **Controls / Playback** | `["砂土","壤土","黏土"]` · `playback: 'once'`（[playbackPolicy](../../src/textbook-playback-policy.ts#L24)：点选柱子高亮对比，不因点击柱子而重置降雨进程！） |
| **既有源码与资产** | [textbook-soil-texture-model.ts](../../src/textbook-soil-texture-model.ts) (`SOIL_TEXTURE_TYPES`, `SOIL_TEXTURE_GRAINS`, `SOIL_TEXTURE_RAIN_POOL`), [textbook-soil-texture-world.ts](../../src/textbook-soil-texture-world.ts) |

- **18 世纪黄铜机械设计**：如基准图风格般严谨的**三联透明玻璃渗滤圆柱对比实验架**——左“砂土”（粗大颗粒 `bicolour_gravel` 纹理、大孔隙清晰可见）、中“壤土”（大小颗粒搭配、团粒结构 `brown_mud_03`）、右“黏土”（极其致密细微红褐色 `brown_mud_dry` 质感）；三柱顶上方同架一条开有三等分针孔的**铜制均压人工降水横管**（绝对保证三柱接受等量同等暴雨），三柱下方铜滤网托住，正对应三只带刻度的**玻璃分液接水烧杯（`COLLECTOR`）**！铭牌 `土壤质地与透水保水`。
- **Blender 节点与烘焙计划**：三套高细度可显透颗粒截面柱体 `TEX_Column_0..2`、三个刻度接水烧杯水体 `TEX_WaterCup_0..2`（设 `museumWater`）、顶置铜降雨管 `TEX_RainBar`、三柱湿润前缘动态着丝、`TEX_PointerRing`（绕选定筒口亮起高亮铜环）、`TEX_DropSlider`。
- **灵动运动学与着色器**：
  - 按 `phase` 同步均匀洒下水滴至三柱表层，随后出现戏剧性流速分野（基于 `soil-texture-model.ts` 精确模型）：
    1. **砂土柱**：湿润锋迅速“哗哗”急坠到底，下面砂土杯水柱暴涨满杯，但土体很快漏干失墒（通气透水性极强、保水保肥最差）；
    2. **壤土柱**：下渗通畅适中、湿润面均匀饱满驻留在中上层且底部流出恰当清液（最宜耕种）；
    3. **黏土柱**：表层泥面长期积水难以下渗（柱顶形成浅水洼镜面反光 `wetSurface`），水锋步履蹒跚，底部杯内仅有极微量水滴渗出！
- **直接交互与部位聚焦**：点击任意一根玻璃土壤圆柱仅强调高亮观察（绝不改变三柱同步降水与当前 `phase` 进度！），点击顶置回水铜阀或滑动水滴游标回放降雨；`focusTargets`：`三质地对比全架`、`砂土大孔隙快滤柱`、`壤土与黏土积水保水对比`。
- **科学核验**：严格复刻“三柱同场等量降水对照”，点击柱子仅高亮细节而绝不动摇科学对照公允性。

---

### `#31` `soil-factors` · 土壤形成的因素

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `soil-factors` / `soil-factors` · PDF 第 96 页（右页，印页 91），推荐锚点 `[0.538, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.135]` m · `SoilFactorsInstrument` |
| **Controls / Playback** | `["成土母质","生物循环","气候作用","时间与土层","地貌与颗粒"]` · `playback: 'once'` · `restartOnSelection: true` |
| **既有源码与资产** | [textbook-soil-factors-world.ts](../../src/textbook-soil-factors-world.ts), [textbook-soil-sorting-model.ts](../../src/textbook-soil-sorting-model.ts) (`evaluateSoilSorting`), [textbook-ground-process-model.ts](../../src/textbook-ground-process-model.ts) (`evaluateSoilProvenance`) |

- **18 世纪黄铜机械设计**：一座集“风化碎裂、生物循环、温湿风化、时间发育与坡面水流分选”于一身的**五态合一地质成土精密试验匣**——主视野是一个前设可拆换岩块盒的坡麓—台地综合断面箱：
  - 工况 0（成土母质）：机械铜锤/胀裂器把完整花岗/页岩基岩块随进度裂解碎化成砾砂母质，表层出现初生矿粒色调继承；
  - 工况 1（生物循环）：枯枝落叶落入表土转化成有机暗黑腐殖质层（`FlowRibbonMesh` 养分微环循环）；
  - 工况 2（气候作用）：顶部冷热铜辐射环与雨雾装置开启，对比湿热深厚红壤发育 vs 干冷浅薄滞后；
  - 工况 3（时间与土层）：时间发条大表盘急速旋转，土层随年轮拨动从薄石砾逐步生长分化成清晰 `O-A-E-B-C-R` 层次；
  - 工况 4（地貌与颗粒）：调用 `evaluateSoilSorting`，模拟水流从陡山坡向冲积平原坡脚奔涌，**砾石粗粒先停于山前、中砂停于坡腰、细腻黏粉随流带到平缓远端**（清晰呈级配梯度！）。铭牌 `土壤形成五因素`。
- **Blender 节点与烘焙计划**：`FACT_BedrockBlock_0..5`（裂解风化碎块）、`FACT_HorizonStack`（随时间逐步膨厚的分层土框）、`FACT_SortGrains`（30 颗可滑动分选矿砂砾石团）、`FACT_TimeGearDial`、`FACT_Key_0..4`。
- **灵动运动学与着色器**：五项工况分别激活各专属机关部件动画（弹簧分选滚动粒子 + 土壤纹理渐变老化加深 + 雨雾 `VapourPlume`），切勿做成生硬隐藏替换——切换时机械换轨平滑呈现。
- **直接交互与部位聚焦**：拨动右侧“时间进程大齿轮旋钮”加速成土演化；点选山坡颗粒带近距离看机械搬运分选；`focusTargets`：`全要素土箱`、`基岩裂解风化带`、`时间演化土层剖面与分选带`。
- **科学核验**：遵守 note——颗粒分选仅为地貌坡度水流搬运示意，不表全部物理冲刷率，五大因素协同决定土质。

---

### `#32` `soil-care` · 土壤水盐运动与养护

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `soil-care` / `soil-care` · PDF 第 99 页（左页，印页 94），推荐锚点 `[0.48, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.130]` m · `SoilCareInstrument` |
| **Controls / Playback** | `["蒸发返盐","引淡淋盐","覆盖抑蒸发"]` · `playback: 'once'` · `restartOnSelection: true` |
| **既有源码与资产** | [textbook-soil-care-model.ts](../../src/textbook-soil-care-model.ts) (`evaluateSoilCare`, `SOIL_CARE_STOPS`), [textbook-soil-care-world.ts](../../src/textbook-soil-care-world.ts), [textbook-soil-care-section.ts](../../src/textbook-soil-care-section.ts) |

- **18 世纪黄铜机械设计**：紧扣“图 5.21 土壤水盐运动实验”——一座镶铜前玻剖面毛细土柱实验槽（底部铺浅地下微咸水潜水面，正上方悬吊一盏可开关微温**黄铜蒸发烤灯**，右侧连接一套带阀门开关的**淡水水壶淋洗与地下深沟排水暗管**，顶面另有一片可机械扣上的**金黄编制稻草麦秸覆盖铜边框盖片 `CARE_MulchCover`**！）。土层内以精致闪光微粒标识**等量可溶盐标记物**（严格对应 note：标示溶解盐离子总量，并非肉眼大块晶体！）。铭牌 `土壤盐碱治理`。
- **Blender 节点与烘焙计划**：`CARE_SoilMonolith`（接入动态“湿润变深 + 返盐表层析出惨白盐霜壳渐变”双层着色器！）、`CARE_HeatLamp`（局部 `PointLight`）、`CARE_FreshValve`、`CARE_DrainPipe`、`CARE_MulchCover`（可机械翻盖盖在土表！）、`CARE_Key_0..2`。
- **灵动运动学与着色器**：
  - 三项对照**必须严格从相同初始水分与相同数量盐标记起演**：
    1. `蒸发返盐`：麦秆盖掀开、太阳热灯烤炙地表，地面升起柔和蒸发 `VapourPlume` 蒸汽，毛细上升水流 `FlowRibbonMesh` 把底层溶解盐标记向上牵引并**聚积滞留在干化泛白的土壤表层**（盐分浓度飙升）；
    2. `引淡淋盐`：热灯熄灭、顶部开启淡水漫灌（水锋下拉）、下方深层铜制暗管排水阀同步拧开流出清流——清晰展示**溶解盐被水冲刷往下淋洗并随地下暗管排走（仅保留底端微少余盐）**，缺了暗管排水的淋洗是无效的！
    3. `覆盖抑蒸发`：顶盖 `CARE_MulchCover` 如古铜翻盖般轻巧翻转盖实（触发 `playShutterLatch()`），阻断烤灯直晒，蒸发水汽骤减九成，毛细向上返盐基本停滞，同时土中已有溶解盐仍留在原地（证明覆盖能防新返盐、但自身不能直接除盐！）。
- **直接交互与部位聚焦**：可以直接点击翻转顶部的**麦秸覆盖盖板**、拧开顶灌淡水铜嘴或暗管排水阀；`focusTargets`：`水盐运移全箱`、`地表返盐与麦秆覆盖盖面`、`地下深沟排水暗管口`。
- **科学核验**：100% 忠实于 `processTimeline` 教学文本——金色盐粒数守恒并直观可视化流向，破除“盖地膜就能直接去掉原本土壤盐分”的误区。

---

### `#33` `city-rain-system` & `#34` `urban-waterlogging` · 海绵城市降雨对比实验

> 注：Catalog 中 `#33 city-rain-system`（PDF 102 页，综合实验）与 `#34 urban-waterlogging`（PDF 102 页，问题研究）共享相通的城市地表材质—下渗—径流对比数学核心（[textbook-urban-water-model.ts](../../src/textbook-urban-water-model.ts)），建议共享或派生精密双版本高工艺资产，严格保持各自不同的 `controls`、`focusTargets` 与侧盖剖面契约！

| 字段 | `#33 city-rain-system` | `#34 urban-waterlogging` |
| :--- | :--- | :--- |
| **Catalog ID / Effect** | `city-rain-system` / `city-rain-system` · PDF 102 (right, p=97) | `urban-waterlogging` / `urban-waterlogging` · PDF 102 (right, p=97) |
| **Controls / Playback** | `["硬化地面","透水地面","雨水花园"]` · `once` · `restart: true` | `["硬化地面","透水地面","雨水花园"]` · `once` · `restart: true` |
| **既有源码与资产** | [textbook-integrated-model.ts](../../src/textbook-integrated-model.ts) (`INTEGRATED_INSPECTIONS['city-rain-system']`), [textbook-urban-specimen.ts](../../src/textbook-urban-specimen.ts) | [textbook-urban-water-model.ts](../../src/textbook-urban-water-model.ts), [urban-waterlogging.json](../../src/assets/field-instruments/urban-waterlogging.json)（33 批城市雕塑已存在！） |

- **18 世纪黄铜机械设计**：复用优化 [urban-waterlogging.json](../../src/assets/field-instruments/urban-waterlogging.json) 精致的城市联排铜屋建筑（`terrace-house`）、泵房、绿地鹅卵石雨水花园、透水砖人行道、街道路灯与雨水口井盖（`street-lids`）：
  - **顶置黄铜雨云喷淋架**：等量均匀雨丝洒下城市街区；
  - **前侧带铜合页的可开合“地下含水层—市政排水箱盖板”（`CITY_UndergroundFlap`）**：闭合时专心观览地表积水径流，打开后（尤其对于 `#33 city-rain-system` 的 `underground` 部位目标）彻底露出下方渗水砾石垫层、蓄水池及排涝泵站管道！
  - 右端附透明测量集水杯，显示出水量与延迟洪峰指针。铭牌 `海绵城市渗蓄对比`。
- **灵动运动学与着色器**：
  - 硬化路面：雨水快速汇流冲击下水井盖形成暴涨地表积水反光面，雨水收集杯迅速涌满且峰值冲击洪涝警示指针；
  - 透水地面：地表透水砖缝快速吸收水分并显露湿润深色渐变，地下砂石垫层渗流 `FlowRibbonMesh` 缓缓导流至集水池，径流洪峰明显平滑推迟；
  - 雨水花园：鹅卵石绿植低洼调蓄池首先容纳蓄滞暴雨，随微植物轻摇与缓释渗透，显著削减并延后排水口流量（但不夸大为任意百年暴雨绝对不积水）。
- **直接交互与部位聚焦**：可直接点击前墙黄铜把手翻开/合上 `CITY_UndergroundFlap` 地下剖面窗；点击街道路面或铜钥匙切换三类地面；严格实现各自 `inspectionTargets`：`#33`: `[overview, underground, packet-0, drain, collected]`、`#34`: `[overview, packet-0, drain, collected]`！

---

## 第 6 章：自然灾害与地理信息技术（#35–#45）

```mermaid
flowchart LR
  subgraph 灾害链路["第6章 自然灾害机械台 (#35-#40)"]
    F["#35 洪涝低地"] & D["#36 干旱干裂"] & C["#37 寒潮冷锋推进"]
    S["#38 滑坡泥石流斜槽"] & DC["#39 多米诺灾害链"] & M["#40 双案搜救与恢复"]
  end
  subgraph 3S技术台["3S 光学测绘与综合调度 (#41-#45)"]
    RS["#41 遥感波谱扫描台"] --> |"变化影像线索"| QR["#44 震后综合推演沙盘 (位掩码证据链)"]
    GNSS["#42 GNSS 星座与通联"] --> |"位置+独立回传"| QR
    GIS["#43 多层光学玻璃叠加台"] --> |"通路/库容空间分析"| QR
    W["#45 储备库防避与可达区"] --> QR
  end
```

---

### `#35` `flood` · 洪涝与低地积水

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `flood` / `flood` · PDF 第 105 页（左页，印页 100），推荐锚点 `[0.48, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.130]` m · `FloodInstrument` |
| **Controls / Playback** | `["正常水位","连续强降水"]` · `playback: 'once'` · `restartOnSelection: true` |
| **既有源码与资产** | [textbook-flood-basin.ts](../../src/textbook-flood-basin.ts), [textbook-flood-basin-world.ts](../../src/textbook-flood-basin-world.ts), [textbook-ground-process-model.ts](../../src/textbook-ground-process-model.ts) (`evaluateFloodSequence`) |

- **18 世纪黄铜机械设计**：一座四面镶玻璃边框的“微缩盆地低洼聚落水文槽”——高处支流山丘汇入中间宽缓低地河道，低地沿岸散落微小精致的木瓦民居、青绿农田与一条矮石堤；上游架设雨幕铜喷嘴排架，河岸边立着一根清晰标注警戒线的红白铜质**水文水位测尺**与预警响铃铜指针。铭牌 `强降水与低地洪涝`。
- **灵动运动学与着色器**：
  - `正常水位`：河水清透平静局限在主槽内部流动（`FlowRibbonMesh` 缓流），周边村落良田安然；
  - `连续强降水`：上游暴雨如银丝注下，山坡漫流汇集入低地河槽，高程透明水面（`clearSeawater` + `wetSurface`）迅速沿低洼等高线平顺漫溢扩张，先后浸没农田与部分低矮民居基座（岸边水位尺指针拉响高水位红区警报！）。
- **直接交互与部位聚焦**：可直接拖滑降水强度微调铜阀观察不同水量下的淹没线拓展边界；`focusTargets`：`流域低地全槽`、`暴雨汇流高地`、`漫堤淹没区与水位警戒尺`。

---

### `#36` `drought` · 干旱与水分不足

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `drought` / `drought` · PDF 第 107 页（左页，印页 102），推荐锚点 `[0.48, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.128]` m · `DroughtInstrument` |
| **Controls / Playback** | `["水分充足","持续少雨"]` · `playback: 'once'` · `restartOnSelection: true` |
| **既有源码与资产** | [textbook-drought-soil.ts](../../src/textbook-drought-soil.ts), [textbook-models-water-risk-extra.ts](../../src/textbook-models-water-risk-extra.ts) |

- **18 世纪黄铜机械设计**：一个与 `#35` 成镜像对照的农田生态干燥盒——左侧小水库槽与微缩木水井、右侧连片麦穗农田与前剖深厚土体（嵌入高精度干湿裂纹贴图通道）；顶上挂干燥热阳铜罩灯。铭牌 `干旱水分亏缺`。
- **灵动运动学与着色器**：
  - `水分充足`：水库水清满盈、土壤深褐湿润饱满、麦禾株群挺拔翠绿并伴微风摆动（`attachFoliageSway`）；
  - `持续少雨`：随着进度推进，水库水位面渐降露底淤泥、土体通过着色器裂隙通道（类似 `applySoilInfiltration` 逆向逻辑）迅速失水转浅灰干裂并浮起微尘、绿苗麦叶叶角从挺立渐萎蔫下垂并泛枯黄！
- **直接交互与部位聚焦**：左右手拉晴旱时长推杆直接对比饱满禾苗与干裂枯田；`focusTargets`：`旱情农田与水库全槽`、`缩水库盆与水位跌落`、`干裂土壤与萎蔫株苗特写`。

---

### `#37` `cold-wave` · 寒潮中的冷空气推进

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `cold-wave` / `cold-wave` · PDF 第 109 页（左页，印页 104），推荐锚点 `[0.48, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.125]` m · `ColdWaveInstrument` |
| **Controls / Playback** | `["到来前","接近观察点","到达观察点","推进后"]` · `controlPhases = [0, 0.35, 0.62, 1]` · `playback: 'once'` |
| **既有源码与资产** | [textbook-cold-wave-model.ts](../../src/textbook-cold-wave-model.ts) (`COLD_WAVE_STOPS`, `coldWaveBox`, `COLD_WAVE_PLANTS`), [textbook-cold-wave-world.ts](../../src/textbook-cold-wave-world.ts), **[cold-wave.json](../../src/assets/field-instruments/cold-wave.json)（40 批雕塑已存在！）** |

- **18 世纪黄铜机械设计**：基于 [cold-wave.json](../../src/assets/field-instruments/cold-wave.json) 的农田防风林栅栏、微气象百叶箱（`screen`）、高杆风向旗（`mast`）与大号机械玻璃温度计（`thermometer`）重构（见第 2 章概念图右下长条风洞构型）：
  - 在长条玻璃框左端加设一座可沿着前部齿条向观察站水平稳步平推前进的**蓝灰半透明高密度冷空气楔体模型（内部封装冷蓝雪雾气团 `VapourPlume` 与锋面涡旋流线）**；当冷锋楔扫过防风林带与测温百叶箱时，百叶箱旁巨型液柱温度表陡然下跌，顶杆风旗狂乱摆向并与冷风同步低伏！铭牌 `寒潮冷锋推进`。
- **Blender 节点与烘焙计划**：复用重构 `cold-wave.json` 农田篱笆百叶箱风杆；机械节节点 `CW_ColdWedge`（内部半透明寒霜玻璃着色 + 表面霜雾粒子）、`CW_MercuryColumn`、`CW_MastFlag`（`museumCloth = True`）、`CW_RackSlider`、`CW_Key_0..3`。
- **灵动运动学与着色器**：
  - 寒潮到来前（`phase=0`）：风平气静，百叶箱水银处于温和暖位；
  - 推进过境时（`0.35 -> 0.62`）：冷空气锋楔前缘掀起暖空气略升抬升云雾（`VapourPlume`），**强寒冷蓝气流丝带**横扫防风树篱使农作物全向伏倒（`FoliageSway` 剧烈压风），布料风旗激甩，温度计水银柱以物理高阻尼快速骤降、寒潮钟表指针跃向低温急降区！
- **直接交互与部位聚焦**：直接左右拖动底部齿条上的锋楔滑推柄或旋转曲柄推进冷锋穿过测站；`focusTargets`：`农田防风林风洞全局`、`冷锋前缘与剧伏农作物`、`微气象百叶箱与水银温度计`。
- **科学核验**：遵守 note——只体现强冷空气推进带来的显著大风与急剧降温因果联系，明确实际“寒潮”认定必须参照具体 24h/48h 降温幅度与最低温阈值标准，不以示意图替代真实气象预警。

---

### `#38` `slide` · 图 6.12—6.13 滑坡和泥石流

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `slide` / `landslide` · PDF 第 113 页（左页，印页 108），推荐锚点 `[0.48, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.132]` m · `LandslideInstrument` |
| **Controls / Playback** | `["滑坡","泥石流"]` · `playback: 'once'` · `restartOnSelection: true` |
| **既有源码与资产** | [textbook-landslide-model.ts](../../src/textbook-landslide-model.ts) (`evaluateLandslide`, `landslideScarp`, `debrisChannelZ`), [textbook-landslide-specimen.ts](../../src/textbook-landslide-specimen.ts), [textbook-slide-fractures.ts](../../src/textbook-slide-fractures.ts) |

- **18 世纪黄铜机械设计**：一座带可切换山体滑面/V 型山沟斜槽的**黄铜斜面地质力学实验台**——斜架侧面配一根精密**手摇调坡倾角铜弧尺**；山麓下方设铁轨微缩护路挡墙与村舍模型：
  - **滑坡**：倾斜岩层面上有一整块（分裂成几个有明显软弱节理滑动面的大片岩土块 `SLIDE_SlideMass_0..3`）在降雨/裂隙弱化触发门栓拔掉后，沿着光滑斜倾滑动面**整体协同下滑、露出裸露弧形滑坡后壁（滑坡壁）并在坡脚鼓胀停积**；
  - **泥石流**：切换成一条陡峭山区峡谷槽沟——强暴雨冲水开启，谷顶大量散碎砾石混合泥浆洪流（`FlowRibbonMesh` 深褐泥浆带 + 24 块旋转翻滚石块 `SLIDE_DebrisBoulders`）沿狭谷汹涌呼啸冲出谷口，堆成一把扇形泥石流堆积扇！铭牌 `滑坡与泥石流`。
- **Blender 节点与烘焙计划**：`SLIDE_SlopeBed`（含清晰岩层面软弱夹层贴图）、`SLIDE_MassGroup`、`SLIDE_GateLatch`（机械触发闸栓）、`SLIDE_DebrisChannel`、`SLIDE_Boulder_0..23`、`SLIDE_RainBar`、`SLIDE_Key_0..1`。
- **灵动运动学与着色器**：滑坡块体会经历“静止阻力克服微颤 -> 沿软弱层骤加速滑移 -> 坡脚压缩阻尼堆积震停”，泥石流散石随流体呈真实滚动角速度翻腾而出。
- **直接交互与部位聚焦**：拔起顶端的机械触发闸销放出滑坡/泥石流！点击岩层软弱面近距观测倾斜滑动结构面差异；`focusTargets`：`斜坡与沟谷全槽`、`滑坡后壁与软弱滑动面`、`泥石流谷口堆积扇`。

---

### `#39` `disaster-chain` · 自然灾害的关联（灾害链）

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `disaster-chain` / `disaster-chain` · PDF 第 114 页（右页，印页 109），推荐锚点 `[0.538, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.135]` m · `DisasterChainInstrument` |
| **Controls / Playback** | `["旱灾关联","地震关联"]` · `playback: 'once'` · `restartOnSelection: true` |
| **既有源码与资产** | [textbook-disaster-chain-model.ts](../../src/textbook-disaster-chain-model.ts) (`evaluateDisasterChain`, `chainFreshHead`, `chainSalineInterface`), [textbook-disaster-chain-world.ts](../../src/textbook-disaster-chain-world.ts) |

- **18 世纪黄铜机械设计**：精雕微缩力学中极具巧思的**双模多米诺因果连动地质台**（前部全透视截面剖窗）：
  - **模式 0（旱灾关联：滨海缺水→过量超采地下水→地面沉降/咸水入侵）**：右侧海平面恒稳（蓝色 `clearSeawater`）；左侧旱情加剧后，微缩黄铜**齿轮抽水井架**开始剧烈往复活塞抽水，地下淡水潜水位线大幅下拉（`chainFreshHead`）→ 引起软弱黏土层物理压密下陷使地面房舍微沉降倾斜、同时右侧暗青高盐咸水楔沿着含水层深处一步步内侵过淡水井（`chainSalineInterface` 渐变染色）！
  - **模式 1（地震关联：强震触发→陡坡滑移→堵断河谷→堰塞湖→溃决下游洪水）**：震动触发陡坡脆性松散体滑移垮入河谷形成临时土石坝；上游清蓝河水随即憋高涌涨成高悬**堰塞湖**；下游选定溃决情景触发后堰塞坝缺口冲开、洪水滚滚奔涌淹没下游村镇（触发一系列机械铜多米诺连杆连锁落牌提示连锁效应）！铭牌 `自然灾害关联链`。
- **Blender 节点与烘焙计划**：`CHAIN_PumpJack`（往复活塞抽水井机械连杆！）、`CHAIN_SalineWedge`（可动态推进的地下含水层盐水舌体着色面）、`CHAIN_SoftClayBed`（垂直压密变形层）、`CHAIN_QuakeLandslide`、`CHAIN_DammedLake`、`CHAIN_BurstGate`、`CHAIN_Key_0..1`。
- **直接交互与部位聚焦**：点击水井旁“重放抽水井”触发机械活塞抽采链路；点击滑坡体或拉拔堰塞坝溃决销闸观看下游洪峰释放；`focusTargets`：`双态全盘`、`地下水抽水井与咸水入侵舌`、`堰塞坝体与溃决洪水通道`。
- **科学核验**：遵守 note——明确海水海面保持稳定（入侵是因陆地地下水位过度低于海平面水压所致）；一次原始灾害并不必然引发全套链式后果，重放各情景用于理解次生灾害耦合机制。

---

### `#40` `mitigation` · 图 6.16—6.17 救援与灾后恢复

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `mitigation` / `rescue` · PDF 第 116 页（右页，印页 111），推荐锚点 `[0.538, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.130]` m · `MitigationInstrument` |
| **Controls / Playback** | `["玉树搜救","北川恢复"]` · `playback: 'once'` · `restartOnSelection: true` |
| **既有源码与资产** | [textbook-recovery-model.ts](../../src/textbook-recovery-model.ts) (`evaluateRecovery`, `RECOVERY_STOPS`, `RECOVERY_NODES`), [textbook-recovery-world.ts](../../src/textbook-recovery-world.ts), [textbook-recovery-cabinet.ts](../../src/textbook-recovery-cabinet.ts) |

- **18 世纪黄铜机械设计**：以博物珍宝陈列双联抽屉式展示盒重现两大历史减灾救灾实例：
  - **工况 0（玉树搜救）**：高原山谷破碎震损废墟上，带旋转指示探头和急救标识的铜质“生命探测定位仪架 + 救援通道吊车臂”随进度步进展开救援物资流带与生命探测点脉冲；
  - **工况 1（北川恢复）**：保留老县城纪念遗址公园侧坡，而在另一侧安全新址平地起造整齐崭新的黄铜胡桃木新城镇模块与通畅桥梁，表现异地避险重建与抗震设防恢复力升级！铭牌 `防灾救援与恢复`。
- **Blender 节点与烘焙计划**：`RESC_YushuStage` / `RESC_BeichuanStage`（通过翻转展示枢轴或滑动双展屉平稳切换）、`RESC_RescueCrane`、`RESC_DetectorPulse`、`RESC_NewTownBlocks`、`RESC_Key_0..1`。
- **灵动运动学与着色器**：救援点位微光扫描、搜救通道暖橙 `FlowRibbonMesh` 推进；新城镇模块随恢复阶段自地基用错峰 `SpringScalar` 优雅拔地升起展现恢复进程。
- **直接交互与部位聚焦**：转动主轴或点选场景双抽屉键直接切换案例对照；`focusTargets`：`两案总台`、`生命通道搜救区`、`避险重建新址与纪念遗址对比`。

---

### `#41` `remote` · 图 6.21 遥感技术示意 ⚠️ **高敏 E2E 守则展品**

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `remote` / `remote` · PDF 第 119 页（左页，印页 114），推荐锚点 `[0.48, 0.45]` |
| **底座 Footprint / Root** | `[0.165, 0.138]` m · `RemoteSensingInstrument` |
| **Controls / Playback** | `["获取信息","传输信息","处理分析","输出成果"]` · `controlPhases = [0.22, 0.45, 0.69, 1]` · `playback: 'once'` |
| **既有源码与资产** | [textbook-remote-model.ts](../../src/textbook-remote-model.ts) (`evaluateRemoteSensing`, `REMOTE_SAMPLES`), [textbook-remote-world.ts](../../src/textbook-remote-world.ts) |

> [!CAUTION]
> **E2E 高危兼容性要求（Codex 必读）**：
> 1. [tests/current-e2e/process.spec.ts](../../tests/current-e2e/process.spec.ts#L73-L88) 会在 **桌面 3D 教师演示模式（`teacher-mode`）** 下打开 `remote`，执行 `await pauseIfPlaying(page)` 并强制按键设置 `phase = 900`（`0.9`），随后检查退出教师模式后不破坏个人书签。
> 2. [tests/current-e2e/accessibility-mobile.spec.ts](../../tests/current-e2e/accessibility-mobile.spec.ts#L50-L70) 在 **2D 移动端** 对 `remote` 的 `.flat-concept svg` 四个角色按钮执行 `tap()` 并严格检查 `220` 与 `1000` 阶段文字与画面。
> 3. **硬规定**：绝对保留 2D SVG 完整逻辑不受影响；桌面 3D 博物馆模式下，`bindRemoteSensingInstrument` 必须在 `setState(phase)` 中精确反映 `[0.22, 0.45, 0.69, 1.0]` 四个工作步，保证 `reducedMotion: 'reduce'` 或非 reduce 时都能实时同步滑块与 `#phase=900` 读数，绝不能覆盖 `playbackPolicy` 或锁死 `#phase`！

- **18 世纪黄铜机械设计**：维多利亚天文光学感测仪与古典暗房显像机的美妙结合——左侧高耸双铜弧轨悬吊一台极精致的**带多片光学玻璃棱镜镜头的黄铜遥感卫星（`RS_Satellite`）**，对准地面带有森林、河水、农田、城镇裸地的彩色微缩地面板块扫测；右侧设**抛物面铜接收天线皿（`RS_GroundDish`）**连接至前端带三只可叠合透明红绿蓝波谱滤光片匣的**光学解译暗箱画板（`RS_ProcessSlide` -> 最终输出彩色遥感影像图版）**！铭牌 `遥感技术工作流`。
- **Blender 节点与烘焙计划**：`RS_Satellite`（附带微缩太阳能铜帆板与可动扫描反射镜 `RS_ScanMirror`）、`RS_ScanCone`（半透明琥珀电磁波扫描扇形面着色器）、`RS_GroundDish`、`RS_RadioArc`、`RS_FilterPlate_0..2`、`RS_OutputMap`、`RS_Crank`。
- **灵动运动学与着色器**：
  - `phase 0..0.22 (获取信息)`：卫星扫过地表，各种不同地物反射/辐射的**分色光谱光学流束**（森林翠绿光流、河流浅蓝波束、裸地暖红波束）射入地面扫描镜；
  - `phase 0.22..0.45 (传输信息)`：`RS_Satellite` 发出脉冲黄金无线电电报波弧（`FlowRibbonMesh`）传输给仰角同步追随的 `RS_GroundDish` 铜抛物面接收皿；
  - `phase 0.45..0.69 (处理分析)`：地面站三层红/绿/蓝玻璃波谱解译框在弹簧阻尼作用下逐层翻转对齐（`SpringScalar`）；
  - `phase 0.69..1.0 (输出成果)`：前端黄铜幻灯画板亮出清晰伪彩/真彩地理信息分布图卷（与地面实体色彩一模一样！）。
- **直接交互与部位聚焦**：可直接拖移弧轨上的光学卫星滑过地面扫描；点击铜接收天线或转动滤光片翻盖；`focusTargets`：`遥感全链路台`、`光学卫星与地物波谱扫描扇区`、`地面接收天线与影像输出台`。

---

### `#42` `gnss` · 全球卫星导航系统与救援

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `gnss` / `gnss` · PDF 第 121 页（左页，印页 116），推荐锚点 `[0.48, 0.45]` |
| **底座 Footprint / Root** | `[0.165, 0.145]` m · `GnssInstrument` |
| **Controls / Playback** | `["卫星与地面","接收定位","定位助救援"]` · `controlPhases = [0, 0.34, 0.68]` · `playback: 'once'` |
| **既有源码与资产** | [textbook-gnss-model.ts](../../src/textbook-gnss-model.ts) (`GNSS_STOPS`, `gnssSpacecraft`, `gnssVehiclePoint`), [textbook-gnss-world.ts](../../src/textbook-gnss-world.ts) |

- **18 世纪黄铜机械设计**：参照 18 世纪天文浑仪工艺，打造一套**三维交叉铜轨星座与山区救援沙盘一体台**：
  - 底部胡桃木山地公路地形沙盘上立有一座地面监控站碟形天线、一处山间迷途遇险标灯（用户段手持接收机）与一辆微缩应急铜质救援车（`GNSS_RescueVehicle`）；
  - 上空交错架设两道高精度斜交黄铜天球轨道环，环上滑动运行着 **4 颗发亮雕花黄铜导航卫星（`GNSS_Sat_0..3`）**。铭牌 `卫星导航与定位`。
- **Blender 节点与烘焙计划**：`GNSS_OrbitRing_0..1`、`GNSS_Sat_0..3`（四颗微型折叠太阳翼卫星）、`GNSS_MonitorDish`、`GNSS_HikerBeacon`、`GNSS_RescueVehicle`、`GNSS_DialPointer`、`GNSS_Key_0..2`。
- **灵动运动学与着色器**：
  - 全程 4 颗卫星在轨道环上沿轨道缓慢平滑运转（`tick(dt)` 微巡航）；
  - 阶段 0：空间星座—地面站间双向校时链 `FlowRibbonMesh` 稳定连线；
  - 阶段 1（接收定位）：其中四颗满足几何构型的卫星同时向山谷手台点射出四道细柔发亮测距弧，交汇瞬时在接收机处聚拢缩小定位环（交会定位光学圈），同时**独立强调一段单独色彩的“短报文/通信回传路径”**将定位送至搜救指挥部；
  - 阶段 2（定位助救援）：指挥台获知精准坐标，微缩铜救援车沿着 `gnssRoadPoint` 弯曲公路平滑驶近终点目标并亮起会合信标！
  - 兼容既有 [textbook-inspection.ts](../../src/textbook-inspection.ts#L25-L27)：`overview`, `sat-0`, `sat-1`, `sat-2`, `sat-3`。
- **直接交互与部位聚焦**：点击天穹上 4 颗卫星任意一颗即可聚焦它的测距链路并拉远拉近检查三边/四星交会角度；`focusTargets`：`星座与地形全仪`、`四颗卫星轨迹`、`遇险手台通信与救援车线`。
- **科学核验**：遵守 note 核心区分——普通单向 GNSS 接收机只管自身测算坐标，“卫星遇险求救送达救援队”必须依靠通信功能链路协同，绝不能混淆定位与通信。

---

### `#43` `gis` · 图 6.26 地理信息系统的空间叠合分析

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `gis` / `gis` · PDF 第 122 页（右页，印页 117），推荐锚点 `[0.538, 0.45]` |
| **底座 Footprint / Root** | `[0.164, 0.145]` m · `GisInstrument` |
| **Controls / Playback** | `["图层分离","叠合统计"]` · `controlPhases = [0, 1]` · `playback: 'once'` |
| **既有源码与资产** | [textbook-gis-model.ts](../../src/textbook-gis-model.ts) (`GIS_PHASES`, `GIS_REGIONS`, `GIS_STATIONS`), [textbook-gis-world.ts](../../src/textbook-gis-world.ts), [textbook-gis-comparator.ts](../../src/textbook-gis-comparator.ts) |

- **18 世纪黄铜机械设计**：极具光学审美与机关匠心的**维多利亚光学幻灯多层玻璃升降叠片机**——四角立着四根亮光不锈钢丝杠与紫铜螺母，垂向层层穿透并悬架起 **3 张嵌入清晰透明彩色印刷图层纹的黄铜框光学玻璃幻灯片**（底版地区边界 `1区 / 2区 / 3区`、中层服务站点网格、顶层待选址网点）；丝杠顶连手摇水平同步齿轮轴；下方黑胡桃座内部嵌一块暖白乳玉背光柔和扩散透视窗照亮上下所有玻璃层叠加阴影，右侧配一列微缩机械机械计数器指针显示 `GIS_COUNTS` 统计结果！铭牌 `GIS图层叠合分析`。
- **Blender 节点与烘焙计划**：`GIS_LayerPlate_0..2`（3 张超薄透光铜框玻璃滑板，各自携带高对比清晰的半透明边界/网格点位矢量着色面）、`GIS_LeadScrew_0..3`、`GIS_Crank`、`GIS_DialCounters_0..2`、`GIS_Key_0..1`。
- **灵动运动学与着色器**：
  - `phase = 0`（图层分离）：三层玻璃幻灯片在丝杠上大跨度垂直舒展开来，彼此间距清晰互不遮挡，从侧视能如解剖学切片一样逐张看清每层存储的空间要素；
  - 随着手柄或滑块移向 `phase = 1`（叠合统计）：四根角柱丝杠与齿轮同步精妙咬合转动（触发连续齿轮音），三枚玻璃滑框带着丝般阻尼平滑下降合拢贴紧到底部透光画板上，各区交集点透光重合显出精准的归属多边形高亮，右排三枚黄铜机械计数器“咔嗒”依次落位统计出 `1区 / 2区 / 3区` 所辖站点数目！
  - 兼容既有 `region-0`, `region-1`, `region-2` 局部聚焦！
- **直接交互与部位聚焦**：侧摇顶部驱动曲柄亲手升分、落合三层玻璃幻灯片；可直接点击下方 `1/2/3区` 高亮区块；`focusTargets`：`多层玻璃丝杠机全仪`、`1区/2区/3区空间叠合局部`、`右侧机械统计指针表`。

---

### `#44` `quake-response-system` · 综合推演 震后，先看清再抵达 ⚠️ **特异交互契约**

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `quake-response-system` / `quake-response-system` · PDF 第 125 页（左页，印页 120），推荐锚点 `[0.48, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.148]` m · `QuakeResponseInstrument` |
| **Controls / Actions** | **`controls: []`！使用 `quakeResponseActions` 位掩码证据开关按钮**（`send` / `verify` / `layers` / `warehouse-a` / `warehouse-b`） |
| **既有源码与资产** | [textbook-integrated-model.ts](../../src/textbook-integrated-model.ts) (`evaluateQuakeResponse`, `quakeResponseActions`, `INTEGRATED_INSPECTIONS['quake-response-system']`), [textbook-response-bench.ts](../../src/textbook-response-bench.ts), [textbook-response-landscape.ts](../../src/textbook-response-landscape.ts) |

> [!IMPORTANT]
> **特异接口守则（Codex 必读）**：
> [textbook-main.ts](../../src/textbook-main.ts#L266-L267) 与 [textbook-integrated-model.ts](../../src/textbook-integrated-model.ts#L53-L54) 明确规定：`quake-response-system` 的 `controls` 是空数组 `[]`，因为它的底部多维证据按钮不是互斥单选 `selection`，而是一个 **整数位掩码开关集合**（由 `quakeResponseActions(selection, phase)` 解析出 `selection & 1` 等各独立开关是否开启）。3D 博物馆控制器 `setState(phase, bitmask)` 与 `onPointerUp` 返还 `selection` 时必须 100% 透传位掩码逻辑！

- **18 世纪黄铜机械设计**：融合了第 6 章整章精髓的**维多利亚立体军事地理指挥调度台**——整座胡桃木框地形盘包含震中受灾村镇（`town`）、受损阻断旧桥梁（红断线）、待核验绕行山路（虚线金路）、甲库与乙库两大物资储备库，以及空中悬架的微缩光学遥感仪与 3 颗 GNSS 卫星弧梁、及可分离升起的透明 GIS 分析图层框！所有证据状态直接通过沙盘上的真实微缩铜开关旗、电报信标灯与活动路线发光槽来视觉反馈。铭牌 `震后应急综合推演`。
- **Blender 节点与烘焙计划**：`QRS_LandscapeDeck`、`QRS_SatelliteOrbit_0..2`、`QRS_GlassLayers_0..2`（可按 `layersSeparated` 位丝滑升降！）、`QRS_WarehouseA` / `QRS_WarehouseB`（带可按下底座铜标与选择发光框）、`QRS_DispatchCar`（铜质应急救援卡车）、`QRS_BridgeBlocked`（可翻断塌阻断警示牌）、`QRS_TelegraphLamp`。
- **灵动运动学与着色器**：
  - 彻底将 `evaluateQuakeResponse(phase, selection)` 中的三大技术证据链具象化为联动机械：
    1. **遥感线索（`phase >= 0.28`）**：高空扫测面显示断桥受损红斑（同时明确“看见图像变化不等于确定整条绕行路通行安全”）；
    2. **定位与独立通信（`selection & 1`）**：若只开定位不开通信，受灾村镇收到坐标却传不出调度端；一旦在 3D 沙盘按下通信开关或底部 `发送位置` 键，一束明黄电报信号从村镇直飞指挥站！
    3. **路网核验与储备库调配（`selection & 2` 与仓库位）**：唯有通断路网核验后，被核验安全的绕行线（蓝绿清晰 `FlowRibbonMesh` 光带）才彻底亮起并激活卡车沿安全路抵达灾区！分离 GIS 玻璃层可清晰分出“影像层 / 位置层 / 道路可通行层”三层叠加！
- **直接交互与部位聚焦**：在 3D 场景中**直接点击甲库 / 乙库模型、通信电报塔或绕行路牌路标**即可像点选证据按钮般反转对应的位掩码位！完整支持 `INTEGRATED_INSPECTIONS['quake-response-system']` 5 个部位视角：`overview`, `remote`, `position`, `roads`, `warehouses`。

---

### `#45` `warehouse` · 问题研究 · 救灾物资储备库

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `warehouse` / `warehouse` · PDF 第 126 页（右页，印页 121），推荐锚点 `[0.538, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.140]` m · `WarehouseInstrument` |
| **Controls / Playback** | `["近河低地","路网节点","偏远山地"]`（结构决策对比，[playbackPolicy](../../src/textbook-playback-policy.ts#L10) 停用播放条） |
| **既有源码与资产** | [textbook-warehouse-world.ts](../../src/textbook-warehouse-world.ts), [textbook-warehouse-cabinet.ts](../../src/textbook-warehouse-cabinet.ts), [textbook-warehouse-relief.ts](../../src/textbook-warehouse-relief.ts) |

- **18 世纪黄铜机械设计**：一座宛如古典测绘沙盘局的**地形—路网—风险范围综合比选台**：左侧高山崎岖险道（坡度陡、曲折易塌方），中间宽阔多路交汇干道枢纽（多条黄铜铁道/公路干线交点），右侧近河低洼冲积扇平原（紧邻透明 `clearSeawater` 季节涨水河湾）；三处备选位置各立一幢**带黄铜圆顶雷达框的微缩救灾储备库小建筑**，并在每个库区上方/下沿配有机械收缩展开的**服务可达等时环（亮金铜圈范围）与地质风险警报环（洪涝水淹蓝圈 / 滑坡红圈）**！铭牌 `救灾储备库选址`。
- **Blender 节点与烘焙计划**：`WH_Site_0..2`（近河低地库、路网节点库、偏远山地库，各自带可升降突出底座与屋顶信号灯）、`WH_FloodOverlay`（近河泛水透明高程垫片）、`WH_SlideRiskOverlay`（山地易发塌方警示条带）、`WH_CoverageRing`（用 `SpringScalar` 在三处库址之间平移扩缩展开服务等距可达圈！）、`WH_RoadFlows`、`WH_Key_0..2`。
- **灵动运动学与着色器**：
  - 选中任意库址时：一柄黄铜定位规指针如圆规般旋移停定到该处，底座三组权衡度量小表盘（**灾害暴露风险 / 交通通达度 / 人口与服务覆盖**）以 `SpringAngle` 摆至对应指针区间；
  - 选 `近河低地`：河槽水量微漫溢示警，风险红圈闪烁；选 `偏远山地`：陡坡孤道曲折，`FlowRibbonMesh` 服务脉冲延伸极大受阻、覆盖铜环缩至极小；选 `路网节点`：四通八达主要公路线（`FlowRibbonMesh` 金色物资流线）从中心节点流畅奔赴各受灾聚落，大范围金环稳稳舒展覆盖全图！
- **直接交互与部位聚焦**：直接在地形沙盘上点击三座备选储备库建筑立即比对评估并平移可达圆规环；`focusTargets`：`全地形与路网沙盘`、`近河低地泛洪隐患区`、`枢纽路网节点可达带`、`偏远山地阻隔段`。
- **科学核验**：遵守 note——明确该虚构教学沙盘只讨论“灾害暴露、可达性与覆盖均衡”，绝非真实行政区划选址结论，亦不空算“24 小时覆盖百分比”。
