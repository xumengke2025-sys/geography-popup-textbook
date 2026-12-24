# 03 · 剩余展品全案设计（第 1—2 章：#01–#15 宇宙地球与大气风场）

> 本卷覆盖 **Wave 7** 需重构的全部 **15 件**第 1、2 章展品（第 1 章 #01–#09；第 2 章 #10–#15）。每件均严格按照 [01-LIVELINESS-AND-FLEXIBILITY-ENGINE.md](./01-LIVELINESS-AND-FLEXIBILITY-ENGINE.md) 的灵动引擎标准与 [02-WORKSHOP-PIPELINE-AND-CODEX-RUNBOOK.md](./02-WORKSHOP-PIPELINE-AND-CODEX-RUNBOOK.md) 的 `AntiqueWorkshop` Cycles OptiX 工艺设计。

---

## 第一章 概念视觉基准（`#01`–`#09`）

![第1章天体与地球科学黄铜仪器群概念图](./concepts/01-astronomy-and-cosmos.png)
- 左上：`#01 cosmic-scale` 嵌套浑仪 · 右上：`#03 solar-distribution` & `#02 habitable` 纬度灯仪与宜居天平 · 左下：`#06 geo-time` & `#07 seismic-waves` 螺旋化石表盘与双管地震振子架 · 右下：`#09 mars-base` & `#05 solar-activity` 火星玻璃生态舱与太阳活动仪。

---

## 第 1 章：宇宙中的地球（#01–#09）

### `#01` `cosmic-scale` · 天体系统的层次

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `cosmic-scale` / `cosmic-scale` · PDF 第 8 页（右页，印页 3），推荐锚点 `[0.54, 0.45]` |
| **底座 Footprint / Root** | `[0.158, 0.142]` m · `CosmicScaleInstrument` |
| **Controls / Playback** | `["地月系","太阳系","银河系","可观测宇宙"]`（切换尺度视角，静态观测为主） |
| **既有源码与资产** | [textbook-cosmic-instrument-world.ts](../../src/textbook-cosmic-instrument-world.ts), [textbook-galaxy-specimen.ts](../../src/textbook-galaxy-specimen.ts), [textbook-models-foundation.ts](../../src/textbook-models-foundation.ts) · 无现成 field JSON |

- **18 世纪黄铜机械设计**：阶梯核桃木八角/矩形底座（带正面 `STSONG.TTF` 铭牌 `天体系统层次` + 四档黄铜尺度指针小牌）；顶部由**四个逐级展开的嵌套古铜浑仪环框**构成——最内“地月系”紫铜双星齿轮游标、中环“太阳系”缩微黄铜日心环、外环“银河系”旋臂银白镶嵌薄盘（蚀刻旋臂星云浮雕）、最外“可观测宇宙”镂空刻度子午大环。侧边配手摇曲柄和外露差速斜齿轮塔。
- **Blender 节点与烘焙计划**：`COSMIC_Ring_0..3`（逐级外倾嵌套环）、`COSMIC_MoonPivot`、`COSMIC_GalaxyDisc`、`COSMIC_Crank`、`COSMIC_DialPointer`。星云盘与铜环拆进 `dynamic_brass`（`ao='local'`, 1024）与 `static_metal`（1536），`static_wood`（1024）。GLB `<= 6.5 MB`。
- **灵动运动学与着色器**：
  - `tick(dt)`：按当前所选天体层级，内环以缓慢优雅的钟表差速自转；切换层级时用 `SpringAngle` 将其余外环倾斜/折叠让位，高亮度聚焦选中的圈层并使目标星团产生柔和放射光晕（`FlowRibbonMesh` 表示非真实比例的级联箭头指向）。
  - `setUnfold(u)`：展品入座时 4 个子午铜环从平叠态逐个如精密浑仪般依次掀立展开（间隔 `0.08 s`）。
- **直接交互与部位聚焦**：侧摇曲柄转动齿轮推动地月与旋臂演示运转；直接点击任意浑仪圈环切换层级；`focusTargets`：`全局浑仪`、`地月与太阳内环`、`银河系旋臂盘`、`齿轮底座`。
- **科学核验**：面板 note 明确提醒“大小、间距和速度不按真实比例；金属环只表示隶属概念层级，而非宇宙实体硬壳”。

---

### `#02` `habitable` · 地球存在生命的条件

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `habitable` / `habitable` · PDF 第 11 页（左页，印页 6），推荐锚点 `[0.48, 0.45]` |
| **底座 Footprint / Root** | `[0.164, 0.120]` m · `HabitableInstrument` |
| **Controls / Playback** | `["适宜温度","液态水","大气条件"]`（静止结构对比） |
| **既有源码与资产** | [textbook-habitable-world.ts](../../src/textbook-habitable-world.ts) (`evaluateHabitable`), [textbook-habitable-drawing.ts](../../src/textbook-habitable-drawing.ts) |

- **18 世纪黄铜机械设计**：左半为滑轨上的日地距调距标尺（发光黄铜太阳灯 + 宜居带绿色珐琅扇区 + 可移动地球仪）；右半为带蓝宝石玻璃水滴池与薄玻璃大气层护罩的**三柱条件联动杠杆天平**（三砝码：适宜温度、液态水、大气厚度）。铭牌 `地球生命条件`（`STSONG.TTF`）。
- **Blender 节点与烘焙计划**：`HAB_EarthCarriage`、`HAB_SunLamp`、`HAB_AtmosShell`（半透薄玻璃壳 `glassOpacity: 0.22`）、`HAB_WaterPool`（`museumWater = True`）、`HAB_Key_0..2`、`HAB_BalanceArm`、`HAB_GaugePointer`。
- **灵动运动学与着色器**：
  - 选中“适宜温度”时日地滑车自动沿铜导轨以 `SpringScalar` 停驻在绿色宜居带，太阳灯散发温润光辉；选中“液态水”时蓝海面浮现 `wetSurface` 焦散微动与微妙水汽升腾；选中“大气条件”时包裹地球的玻璃大气层呈现柔和蓝晕散射边缘，并有三颗流星碎块在大气罩外闪现掠过阻挡示意“大气防护与温度调节”。
- **直接交互与部位聚焦**：可直接拖滑日地滑车观察偏离宜居带过冷（结霜泛白）/过热（赤红干涸）的变化；点击天平铜砝码切换条件；`focusTargets`：`整体对比台`、`日地距与宜居带`、`大气护罩与海洋地球`。
- **科学核验**：体现三大自身条件与安全宇宙环境的协同效应，单个条件开启时其余两件保持可见但不夸大唯一充分性。

---

### `#03` `solar-distribution` · 太阳辐射的纬度差异

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `solar-distribution` / `solar-distribution` · PDF 第 14 页（右页，印页 9），推荐锚点 `[0.535, 0.46]` |
| **底座 Footprint / Root** | `[0.156, 0.140]` m · `SolarDistributionInstrument` |
| **Controls / Playback** | `["低纬度","中纬度","高纬度"]` · `controlPhases = [0, 0.7092376551108082, 1]` · `playback: 'once'` |
| **既有源码与资产** | [textbook-insolation-model.ts](../../src/textbook-insolation-model.ts) (`evaluateInsolation`, `insolationHit`), [textbook-insolation-world.ts](../../src/textbook-insolation-world.ts) |

- **18 世纪黄铜机械设计**：半剖高精地形经纬铜球仪（赤道直射区与极圈铜刻度嵌线）置于弯月黄铜子午架上；旁侧一条弧形铜齿轨载有一台**平行光准直黄铜太阳油灯箱（带双凸玻璃聚光透镜与金属平行遮光栅）**。底部弧形刻度盘显示太阳入射角与“单位面积光强计”指针。铭牌 `纬度太阳辐射`。
- **Blender 节点与烘焙计划**：`INSOL_BeamCarriage`（沿弧齿轨或竖直滑轨等宽移动）、`INSOL_LightBeam`（半透明琥珀光柱网格 + 贴球面投影椭圆光斑网格 `INSOL_Patch`）、`INSOL_PinionGear`（啮合弧齿轨旋转）、`INSOL_GaugePointer`、`INSOL_Key_0..2`。
- **灵动运动学与着色器**：
  - 按 `evaluateInsolation(phase)` 驱动光束高度，严格保持**平行太阳光线截面直径绝对不变、太阳位置正对赤道平面**；
  - 沿准直光束注入平行流动光子纤丝 `FlowRibbonMesh`；随纬度升高，球面光斑椭圆沿经向剧烈拉长变淡，光斑边缘随地表真实斜照角呈现暖金到淡橙衰减着色；单位面积能量表针用 `SpringAngle` 摆动下降！
- **直接交互与部位聚焦**：直接上下拖动黄铜准直灯箱或摇动手轮沿竖轨滑动光束；点击低/中/高纬度铜标停靠（精确命中 `controlPhases`）；`focusTargets`：`全仪照度对比`、`球面椭圆形光斑投影区`、`入射角量角规与能量表`。
- **科学核验**：严格确保“斜照时相同宽度光束分散在更大球面积上”，光束绝对不发散也不倾斜角度，只沿纬度上下平行平移。

---

### `#04` `sun` · 图 1.14 家庭太阳能供热系统

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `sun` / `radiation` · PDF 第 14 页（右页，印页 9），推荐锚点 `[0.535, 0.45]` |
| **底座 Footprint / Root** | `[0.165, 0.125]` m · `SolarHeatingInstrument` |
| **Controls / Playback** | `["短波到达","吸收受热","水路循环","室内供热"]` · `controlPhases = [0.22, 0.44, 0.72, 1]` · `playback: 'once'` |
| **既有源码与资产** | [textbook-solar-heating-model.ts](../../src/textbook-solar-heating-model.ts) (`evaluateSolarHeating`), [textbook-solar-heating-cutaway.ts](../../src/textbook-solar-heating-cutaway.ts), [textbook-solar-heating-world.ts](../../src/textbook-solar-heating-world.ts) |

- **18 世纪黄铜机械设计**：一座精巧的剖面维多利亚玻璃屋/中式暖阁模型置于胡桃木底座上——斜屋面架设带铜管蛇形盘管的**深蓝黑珐琅平板集热器**；地下及墙角装有半透玻璃储水箱与手工吹制紫铜冷热水管；前墙可翻开铰链黄铜观察窗露出室内铜片散热器；右上角悬臂挂一盏微型太阳灯罩。铭牌 `太阳辐射供热`。
- **Blender 节点与烘焙计划**：`HEATING_HouseCutaway`（带铰链铜框前窗 `HEATING_Shutter`）、`HEATING_Collector`（可随太阳微热泛铜红微光）、`HEATING_WaterPumpCrank`（水循环微型叶轮齿轮泵）、`HEATING_TankWater`、`HEATING_Radiator`、`HEATING_ThermometerNeedle`。
- **灵动运动学与着色器**：
  - 严格区分**光能量标记**（空中橙金 `FlowRibbonMesh` 短波束直抵集热器）与**冷水/热水循环管路标记**（铜管外嵌半透明玻璃管套内，蓝冷流从水箱抽向集热器→受热渐变炽红铜色→经室内散热器放热后变蓝回流，完全不混为一谈！）；
  - 当热水抵达室内散热器时，房间内产生柔和上升暖对流 `VapourPlume` 气流，墙上双指针温度表用 `SpringAngle` 缓缓升格；
  - 前壁铜窗支持 `HingedShutterControl` 开关查看房间内部！
- **直接交互与部位聚焦**：点击热工四阶段铜键切换 `phase`；拖动侧边循环泵曲柄体验水流循流过程；翻开屋前铰链小窗；`focusTargets`：`房屋总剖视`、`屋顶蛇形集热板`、`储水箱与散热器回路`。
- **科学核验**：遵守 `processTimeline` 的叙事约束——明确光路与水路彻底分离，进度只表讲解顺序，不标定虚构摄氏水温。

---

### `#05` `solar-activity` · 太阳活动与地球

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `solar-activity` / `solar-activity` · PDF 第 16 页（右页，印页 11），推荐锚点 `[0.538, 0.45]` |
| **底座 Footprint / Root** | `[0.166, 0.128]` m · `SolarActivityInstrument` |
| **Controls / Playback** | `["较平静","活动增强"]` · `playback: 'once'` · `restartOnSelection: true` |
| **既有源码与资产** | [textbook-solar-instrument.ts](../../src/textbook-solar-instrument.ts), [textbook-sky-causality-model.ts](../../src/textbook-sky-causality-model.ts) (`evaluateSolarDisturbance`), [solar.json](../../src/assets/field-instruments/solar.json) |

- **18 世纪黄铜机械设计**：左端一座可揭开的太阳光球-色球-日冕剖面黄铜半球（带机械齿轮驱动的活动光圈黑子盘与凸起耀斑红铜舌）；右端是悬于细铜叉架内的蓝绿色微缩地球仪（附双极铜磁感线拱弧笼与可偏转微小罗盘针）；底座中央设空间电报扰动警告钟指针。铭牌 `太阳活动与地球`。
- **Blender 节点与烘焙计划**：复用/重烘焙 [solar.json](../../src/assets/field-instruments/solar.json) 与太阳球面几何；核心运动节点 `SOLACT_SunspotRing`、`SOLACT_FlareTongue`、`SOLACT_EarthCompassNeedle`、`SOLACT_MagnetoCage`、`SOLACT_Crank`、`SOLACT_Key_0..1`。
- **灵动运动学与着色器**：
  - `tick(dt)`：平静状态下太阳慢速自转，指南针稳定指北；
  - 切换到“活动增强”并推进 `phase`：太阳表面黑子暗斑放大并随太阳耀斑红铜舌猛烈外伸，放射出 **粒子流 `FlowRibbonMesh`（高能带电粒子风）** 向地球吹拂；抵近地球磁层铜丝笼时触发迎日侧磁感线被轻微压扁的光学辉光，两极上方浮现灵动摇曳的翠绿—青紫极光幕（`VapourPlume` + 发光极光波浪带着色器），同时地球旁微缩磁针发生“磁暴偏摆抖动（高频 `SpringAngle` 紊乱震荡）”与无线电信号灯微闪烁！
- **直接交互与部位聚焦**：点击太阳黑子盘直接切换“活动增强”；手摇右侧地球极区连杆曲柄观察粒子抵达磁极时刻；`focusTargets`：`日地磁层全联`、`太阳黑子与耀斑表面`、`极光与颤动罗盘`。
- **科学核验**：遵守 note 边界——磁场线、粒子路径与极光均为机理示意，极光只发生在高纬极区磁极附近，不发生在赤道。

---

### `#06` `geo-time` · 地质年代与生命演化

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `geo-time` / `geo-time` · PDF 第 21 页（左页，印页 16），推荐锚点 `[0.48, 0.46]` |
| **底座 Footprint / Root** | `[0.160, 0.145]` m · `GeoTimeInstrument` |
| **Controls / Playback** | `["前寒武纪","古生代","中生代","新生代"]`（静态结构，无播放条） |
| **既有源码与资产** | [textbook-geological-specimen-world.ts](../../src/textbook-geological-specimen-world.ts), [textbook-geological-plate.ts](../../src/textbook-geological-plate.ts), [textbook-sky-causality-model.ts](../../src/textbook-sky-causality-model.ts) (`GEOLOGICAL_INTERVALS`) |

- **18 世纪黄铜机械设计**：一个充满自然历史博物馆气质的**螺旋阿基米德铸铜地质时钟大表盘 + 四只带黄铜放大目镜的扇形标本微缩龛室**：前寒武纪（蓝藻叠层石纹盘）、古生代（三叶虫微雕 + 古蕨）、中生代（菊石 + 爬行类骨骼雕像 + 裸子植物）、新生代（哺乳类足迹/象牙雕像 + 被子花叶）。一柄长铜主针悬于中央表轴，随按钮稳步转对对应地质年代扇格。铭牌 `地质年代演化`。
- **Blender 节点与烘焙计划**：`GEOTIME_SpiralDial`（静态浮雕）、`GEOTIME_MainHand`（中央长黄铜表针，带配重锤）、`GEOTIME_Showcase_0..3`（四只带黄铜边微凸玻盖的琥珀标本盒）、`GEOTIME_LoupeArm`（可绕中心随手针旋转的黄铜放大镜悬臂！）、`GEOTIME_Key_0..3`。
- **灵动运动学与着色器**：
  - 每次切换代际时，`GEOTIME_MainHand` 与 `GEOTIME_LoupeArm` 协同以 `SpringAngle` 旋转至该年代扇格中心并触发精密擒纵轮“咔哒”声（`playGearTick`）；同时该格下方微缩标本升起 `3 mm` 呈现在玻璃窗最前方，内部隐藏琥珀暖光亮起！
- **直接交互与部位聚焦**：可直接拨转中央指针、点选四盒微缩化石玻璃盒、或点 `GEOTIME_LoupeArm` 放大镜直接拉近镜头至微距细观三叶虫/菊石雕刻纹理；`focusTargets`：`螺旋地质钟全貌`、`中生代菊石与爬行类`、`古生代三叶虫微雕`。
- **科学核验**：遵守“各展台及切换时长不代表时期长短”的纪律，螺旋尺度标尺清晰区分不同代际代表生物群而无等时错觉。

---

### `#07` `seismic-waves` · 地震波如何穿过不同介质

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `seismic-waves` / `seismic-waves` · PDF 第 26 页（右页，印页 21），推荐锚点 `[0.538, 0.45]` |
| **底座 Footprint / Root** | `[0.166, 0.118]` m · `SeismicWavesInstrument` |
| **Controls / Playback** | `["固体与液体","两侧都是固体"]` |
| **既有源码与资产** | [textbook-seismic-instrument-world.ts](../../src/textbook-seismic-instrument-world.ts), [textbook-seismic-eccentrics.ts](../../src/textbook-seismic-eccentrics.ts), [textbook-seismic-specimens.ts](../../src/textbook-seismic-specimens.ts), [textbook-ground-process-model.ts](../../src/textbook-ground-process-model.ts) (`evaluateSeismicParticles`) |

- **18 世纪黄铜机械设计**：极像欧洲物理讲堂演示波的传奇铜架——上下两根透明硼硅玻璃圆管并列横置：
  - **上管（P 波/纵波）**：串挂 20 枚通过紫铜螺圈互连的抛光钢珠质点，左侧配偏心凸轮往复推锤；
  - **下管（S 波/横波）**：18 枚垂挂或穿套在水平弹性丝上的实心铜摆球（左右端各连一套可换材质中框：**右侧可一键替换为琥珀液态水银/水介质玻璃匣**或实心金属固体匣！）；左侧装手摇木柄与两只差速凸轮组。铭牌 `纵波与横波介质`。
- **Blender 节点与烘焙计划**：`SEISMIC_Crank`、`SEISMIC_PBall_0..19`、`SEISMIC_SBall_0..17`、`SEISMIC_MediumBoxRight`（可滑换：液态玻璃水匣 vs 固体岩铜匣）、`SEISMIC_ValveSwitch`、`SEISMIC_Key_0..1`。
- **灵动运动学与着色器**：
  - `tick(dt)`：按 `evaluateSeismicParticles` 的真实行波相位差连续振动（而非静止摆设！）。上排 P 波呈现**疏密相间沿轴水平往复挤压传递，顺利穿过固体和液态右匣**；下排 S 波在“固体与液体”模式下，**竖向剪切波在进入右侧液体边界处迅速指数衰减为零，右侧铜球近乎纹丝不动**；切换“两侧都是固体”后，液体水匣丝滑滑退、固体框滑入（`SpringScalar`），S 波立刻穿透全管畅通摇摆（振幅小、速率明显慢于 P 波）！
- **直接交互与部位聚焦**：侧摇曲柄或拨动中央“更换右侧介质闸栓”；可直接点击任意颗粒质点聚焦并匹配既有 `inspectionTargets` 命名（`particle-6`, `particle-14`）；`focusTargets`：`双管波列全观`、`左侧固体输入端质点`、`右侧固体/液体分界处`。
- **科学核验**：清晰验证 P 波可在固/液中传播且较快（质点振动方向平行传播方向），S 波仅在固体中传播且较慢（振动方向垂直传播方向）。

---

### `#08` `external-spheres` · 地球外部圈层的联系

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `external-spheres` / `external-spheres` · PDF 第 28 页（右页，印页 23），推荐锚点 `[0.538, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.132]` m · `ExternalSpheresInstrument` |
| **Controls / Playback** | `["圈层联系","水的迁移","生物联系"]` · `playback: 'once'` · `restartOnSelection: true` |
| **既有源码与资产** | [textbook-foundation-process-world.ts](../../src/textbook-foundation-process-world.ts), [textbook-sky-causality-model.ts](../../src/textbook-sky-causality-model.ts) (`evaluateSphereExchange`), **[external-spheres.json](../../src/assets/field-instruments/external-spheres.json)（25 批雕塑已存在！）** |

- **18 世纪黄铜机械设计**：利用既有 [external-spheres.json](../../src/assets/field-instruments/external-spheres.json) 雕刻好的“山地—河谷—河口海湾—林木与地下根系微剖面”地形核，将其改制嵌装于深胡桃木与铆接玻璃四框水陆生态系统标本箱内；顶部架设可升降大气云框支架；侧边装配“物质交换联动曲柄 + 水分/氧碳表盘指针”。铭牌 `地球外部圈层`。
- **Blender 节点与烘焙计划**：解包复刻 `external-spheres.json` 中的 `landform, cutwall, estuary, tree, woodland, roots, cloud`（用高写实 `nature` 岩石+土壤+苔草 PBR 材质重烘焙，水体替换真透明 `museumWater = True`）；树叶与根冠加 `museumFoliage` 标签；机构节点 `SPHERE_Crank, SPHERE_CloudRack, SPHERE_DialPointer, SPHERE_Key_0..2`。
- **灵动运动学与着色器**：
  - 全程 `tick(dt)`：按三种选择（整体联系 / 水的迁移 / 生物联系）激发**四条穿行于岩石圈-水圈-生物圈-大气圈相互交织处的 `FlowRibbonMesh` 光滑曲线飘带**——海气水汽蒸腾上升→随风降水润土→植物根系吸水蒸腾回归大气，清晰凸显“四大圈层并非上下隔绝的叠饼，而是**彼此渗透、相互交织**”；
  - 树木冠层与表草轻微随风摇曳，土壤截面按湿润度变暗反光。
- **直接交互与部位聚焦**：拖曳手摇曲柄推动物质交换进程；点选三枚铜键切换焦点链；点击可翻折的前玻璃剖视面板细看地下根系穿透岩石风化层；`focusTargets`：`四圈层全剖`、`河口水—岩渗透带`、`林木根系与大气冠层`。
- **科学核验**：严格展示各圈层间互渗联系而非封闭等额质量守恒；保留箭头只表迁移方向的概念提醒。

---

### `#09` `mars-base` · 问题研究 · 火星基地

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `mars-base` / `mars-base` · PDF 第 31 页（左页，印页 26），推荐锚点 `[0.48, 0.46]` |
| **底座 Footprint / Root** | `[0.168, 0.145]` m · `MarsBaseInstrument` |
| **Controls / Playback** | `["基地整体","水的再生","植物与乘员","能源供给"]` · `playback: 'once'` · `restartOnSelection: true` |
| **既有源码与资产** | [textbook-mars-base-world.ts](../../src/textbook-mars-base-world.ts), [textbook-mars-cabin.ts](../../src/textbook-mars-cabin.ts), [textbook-mars-sequencer.ts](../../src/textbook-mars-sequencer.ts) |

- **18 世纪黄铜机械设计**：以“儒勒·凡尔纳 / 18 世纪天文黄铜蒸汽朋克微缩实验室”演绎现代“绿航星际”四舱基地：赤褐火星玄武岩砾石沙盘上坐落**四座吹制透明硼硅玻璃八角铜框生态穹顶（乘员舱、植物舱、生保舱、能源与资源舱）**；舱体之间由粗细有序、带透明玻璃视镜的**抛光紫铜维生管道**互联，能源舱顶部竖立双叶可旋太阳集能铜板。铭牌 `火星生存模拟`（`STSONG.TTF`）。
- **Blender 节点与烘焙计划**：`MARS_Cabin_0..3`（四舱玻璃顶罩可按视角或点击透明/掀开！）、`MARS_SolarPanels`、`MARS_GearDistributor`（紫铜中心分配阀轮）、`MARS_Key_0..3`、`MARS_PipeNetwork`。底座采用暗氧化铁红砂岩纹理（`nature` 1536）。
- **灵动运动学与着色器**：
  - 在紫铜玻璃视镜管道内部署 **3 组色温分离的 `FlowRibbonMesh` 循环脉冲**（青蓝废水/再生水回路、翠绿 O₂/CO₂ 气体呼吸光合回路、金橙直流电线能量回路），切换功能模块时对应管道脉冲高流加速，其余半隐退居次位；
  - 植物舱内微缩植物开启微微向光呼吸微摆；太阳能收集翼片朝斜侧太阳微光方向缓慢俯仰调角；
  - 对应 `inspectionTargets()` 既有的 `mars-shell-0..3`，点选任一舱室时镜头推进特写并将顶盖玻璃平滑透明渐隐以便观测内部床铺/栽培架细节！
- **直接交互与部位聚焦**：直接点击四座火星玻璃穹顶的任意一座即可聚焦该舱（同步底部或局部选项）；点击中央铜配流阀手轮驱动全系统运行；`focusTargets`：`火星沙盘全貌`、`乘员舱`、`植物舱`、`生保水处理舱`、`能源与资源舱`。
- **科学核验**：遵守课本科学提示——“水气局部再生并非 100% 绝对闭合，仍需外部补给/能源支持，不构造成真实工程蓝图”。

---

## 第二章 概念视觉基准（`#10`–`#15`）

![第2章大气受热、保温、组成与风场黄铜仪器群概念图](./concepts/02-atmosphere-and-weather.png)
- 左上：`#11 heating` & `#12 greenhouse` 双钟罩大气受热与保温仪 · 右上：`#10 air-composition` 10×10 体积格栅计数箱 · 左下：`#13 pressure-wind` & `#14 wind-forces` 铜制地转偏向力罗盘与风箱 · 右下：`#15 haze` & `#37 cold-wave` 玻璃层流风洞。

---

## 第 2 章：地球上的大气（#10–#15）

### `#10` `air-composition` · 大气的组成

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `air-composition` / `air-composition` · PDF 第 33 页（左页，印页 28），推荐锚点 `[0.48, 0.45]` |
| **底座 Footprint / Root** | `[0.160, 0.125]` m · `AirCompositionInstrument` |
| **Controls / Playback** | `["干洁空气","水汽与杂质"]`（结构定量模型，无进度播放条） |
| **既有源码与资产** | [textbook-air-composition-model.ts](../../src/textbook-air-composition-model.ts) (`evaluateAirComposition`), [textbook-air-counting-world.ts](../../src/textbook-air-counting-world.ts), [textbook-air-instrument-rig.ts](../../src/textbook-air-instrument-rig.ts) |

- **18 世纪黄铜机械设计**：一座精工镶铜窗棂的**10×10 光学玻璃干洁空气格栅展示柜**（100 颗可机械推挤的珐琅方格活塞：78 颗深孔雀青蓝“氮”、21 颗琥珀金“氧”、1 颗红铜珐琅“二氧化碳等其他气体”）；旁侧绿铜三脚架立着一只精致的**吹制玻璃双球水汽—杂质凝结核气泡仪**。前排四枚小型黄铜标牌清晰标注 `氮78%` `氧21%` `其他1%` `水汽杂质`。
- **Blender 节点与烘焙计划**：`AIRCOMP_Blocks_Nitrogen` / `AIRCOMP_Blocks_Oxygen` / `AIRCOMP_Blocks_Other`（可做三组微前后错落推拉实体组！）、`AIRCOMP_ShutterDoor`（可开合玻璃铜框门）、`AIRCOMP_VaporBulb`、`AIRCOMP_Key_0..1`。
- **灵动运动学与着色器**：
  - 切换“干洁空气”与“水汽与杂质”时：选用 `SpringScalar` 把 78 / 21 / 1 格方阵分三片如老式活字印刷抽屉般波浪式错落推前亮出；而切换至“水汽与杂质”时，玻璃球泡内浮现细微漂浮悬浮杂质微粒与时而凝结下落的 `VapourPlume` 薄雾，一旁附加一根手控微调滑竿示意“水汽杂质含量因时因地而显著波动（不像干洁空气恒定）”。
- **直接交互与部位聚焦**：点击三类气体方块区自动将其前滑微出并显示比例说明；翻转前门 `HingedShutterControl`；兼容既有 `counting-face` 视角：`全局对比台`、`100 格干洁空气方阵面`、`水汽与凝结核玻璃球`。
- **科学核验**：遵守 note 提示——100 格代表干洁空气体积分数占比，不是微观分子数；水汽杂质随时间地点变化。

---

### `#11` `heating` · 图 2.9 大气的受热过程

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `heating` / `heat` · PDF 第 39 页（左页，印页 34），推荐锚点 `[0.48, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.130]` m · `HeatingInstrument` |
| **Controls / Playback** | `["太阳短波","地面增温","地面长波","大气吸收"]` · `controlPhases = [0.28, 0.52, 0.82, 1]` · `playback: 'once'` |
| **既有源码与资产** | [textbook-air-process-model.ts](../../src/textbook-air-process-model.ts) (`evaluateAirProcess`), [textbook-air-process-world.ts](../../src/textbook-air-process-world.ts), **[heating.json](../../src/assets/field-instruments/heating.json)（32 批已存在！）** |

- **18 世纪黄铜机械设计**：复用并精装升级 [heating.json](../../src/assets/field-instruments/heating.json) 的太阳灯头、接收表面、高空大气吸收板与地基槽：在胡桃木底座上打造敞口无顶双柱玻璃大气实验框——上方斜挂黄铜太阳辐射弧灯与 1 枚“大气削弱薄云片”、底部为深色粗糙岩石地面受热盘（内嵌赤铜暗热丝盘与水银温度计）、中空半高处悬吊一片**透明含水汽/CO₂ 吸收玻璃板（象征低层大气）**。侧设铜拉杆游标与四联停靠键。铭牌 `大气受热过程`。
- **Blender 节点与烘焙计划**：复用核心岩石与集热表面，重构铜架 `HEAT_Crank`、`HEAT_Slider`、`HEAT_SunLamp`、`HEAT_GroundTempPointer`、`HEAT_AtmosTempPointer`、`HEAT_Key_0..3`。
- **灵动运动学与着色器**：
  - 利用 `FlowRibbonMesh` 严格采用**两套截然不同的视觉波型**展示能量接力（这是本章教学核心）：
    1. **太阳短波**（细直高速明金光带）：大部分穿透中空大气直接击中地面；地面受热后岩石顶点渐泛温暖红棕自发光、地表汞表快速上升；
    2. **地面长波**（较粗大波浪橘红色慢波纹上涌）：从增温地面向上辐射，绝大部分被中层“大气水汽 CO₂ 玻璃板”拦阻吸收，中层大气玻璃板随即微亮并发出双向辐射箭头、高空大气温度指针迟滞攀升！
- **直接交互与部位聚焦**：滑动前方游标丝滑回放四段因果链；点击地面盘或中层大气玻璃板可重点聚焦观察温差变化；`focusTargets`：`受热全景台`、`太阳短波与地面吸热盘`、`地面长波拦截吸收层`。
- **科学核验**：严守热力因果时序——近地面大气主要**直接热源是地面长波辐射，而非太阳短波辐射**；绝不能让太阳短波直接剧烈加热大气板。

---

### `#12` `greenhouse` · 大气的保温作用

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `greenhouse` / `greenhouse` · PDF 第 40 页（右页，印页 35），推荐锚点 `[0.538, 0.44]` |
| **底座 Footprint / Root** | `[0.168, 0.128]` m · `GreenhouseInstrument` |
| **Controls / Playback** | `["无大气对照","有大气","有低云"]` · `playback: 'once'` · `restartOnSelection: true` |
| **既有源码与资产** | [textbook-sky-causality-model.ts](../../src/textbook-sky-causality-model.ts), [textbook-sky-causality-world.ts](../../src/textbook-sky-causality-world.ts), **[greenhouse.json](../../src/assets/field-instruments/greenhouse.json)（16 批已存在！）** |

- **18 世纪黄铜机械设计**：参照“第 2 章概念图左上”——底座上并列或可互换的一对**吹制玻璃大气钟罩 + 顶梁机械摆动铜云层遮挡闸**：底部是持续散热的余温大地铜盘（带精密双金属温度指针表）。三种工况分别对应：玻璃罩抬起揭开（无大气对照，长波热量散失太快）、透明薄大气玻璃罩落下（有大气逆辐射补偿）、顶梁机械铜臂将蓬松云层模型推入钟罩顶内（有低云，剧烈增强向下大气逆辐射！）。铭牌 `大气保温作用`。
- **Blender 节点与烘焙计划**：复用/重塑 [greenhouse.json](../../src/assets/field-instruments/greenhouse.json) 地盘，增设 `GREEN_BellJar`（沿双铜立柱平滑升降，用 `SpringScalar` 带玻璃轻落气密声）、`GREEN_CloudShutter`（铰链云挡片水平旋入钟罩顶）、`GREEN_SurfTempNeedle`、`GREEN_Crank`、`GREEN_Key_0..2`。
- **灵动运动学与着色器**：
  - 地表升起的橘红长波流带撞击大气罩与低云内表面后，激发出鲜明温暖的向下弧形“**大气逆辐射**”飘带反扑回地面；
  - “无大气对照”时玻璃罩完全升开，橘红长波毫无阻拦笔直消散在宇宙顶部黑背景方向，地面温度表针迅速左偏降冷；“有低云”时逆辐射流线明显加倍折返，温度表指针回稳！
- **直接交互与部位聚焦**：可直接手动下拉/上提顶部的钟罩铜提环，或拨转云层摆臂闸门；`focusTargets`：`辐射平衡全仪`、`钟罩内大气逆辐射环`、`地面温度指针与热量表`。
- **科学核验**：遵守课本 note——“逆辐射只是**补偿**地面散失的热量（减缓降温），并不自己无中生有创造额外能量”。

---

### `#13` `pressure-wind` · 大气的水平运动——风

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `pressure` / `pressure` · PDF 第 43 页（左页，印页 38），推荐锚点 `[0.48, 0.45]` |
| **底座 Footprint / Root** | `[0.166, 0.118]` m · `PressureWindInstrument` |
| **Controls / Playback** | `["存在气压差","气压相同"]`（条件对照，`pressure && selection === 1` 无播放条） |
| **既有源码与资产** | [textbook-pressure-world.ts](../../src/textbook-pressure-world.ts) (`buildPressureWind`), [textbook-pneumatic-workshop.ts](../../src/textbook-pneumatic-workshop.ts) |

- **18 世纪黄铜机械设计**：经典的波义耳—拉瓦锡风格气动连箱实验台——**左右两只带皮囊压锤/铅砝码柱塞的玻璃储压气缸**（左“高压”配多枚铜砝码柱塞下压、双盘水银 U 型微压计显著高差；右“低压”仅 1 枚小砝码）；两缸之间由一根透明宽矩形玻璃风道连通，风道正中垂吊一枚**超灵敏赤铜羽叶风标与丝绸柔体微风旗**。右端配黄铜平衡减压阀旋钮（切“气压相同”时两侧砝码自动配平）。铭牌 `水平气压梯度与风`。
- **Blender 节点与烘焙计划**：`PWIN_WeightLeft`、`PWIN_WeightRight`、`PWIN_BellowsLeft`、`PWIN_UManometerLeft` / `Right`、`PWIN_Vane`（灵敏垂挂风向片）、`PWIN_SilkFlag`（`museumCloth = True`）、`PWIN_EqualizeValve`、`PWIN_Key_0..1`。
- **灵动运动学与着色器**：
  - 处于“存在气压差”时：左压重锤下沉、皮革风箱缓慢呼气吐风（`SpringScalar` 呼吸感）、U 型管压差明显，玻璃通道内涌现从高压（左）高速水平吹向低压（右）的 `FlowRibbonMesh` 平行气流与微尘，中间风旗激烈横飘；
  - 旋开“平衡减压阀”（或切到“气压相同”）瞬间触发 `playValveHiss()`，两侧砝码平齐、水银面平齐、通道流线迅速停滞消散，柔体风旗随重力阻尼缓缓垂落静止！
- **直接交互与部位聚焦**：在 3D 中点击/拖动“铜砝码”增减左右压力差、旋拧中央“均压铜阀”；`focusTargets`：`气动全箱`、`中段风旗观测玻璃道`、`双臂 U 形水银微压计`。
- **科学核验**：直观证明“水平气压梯度力是形成风的直接原动力，无气压差则无空气水平净流动（风速归零）”。

---

### `#14` `wind-forces` · 等压线与风向

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `wind-forces` / `wind-forces` · PDF 第 44 页（右页，印页 39），推荐锚点 `[0.538, 0.45]` |
| **底座 Footprint / Root** | `[0.160, 0.148]` m · `WindForcesInstrument` |
| **Controls / Playback** | `["只受气压梯度力","北半球高空","北半球近地面","南半球近地面"]` |
| **既有源码与资产** | [textbook-models-sky-extra.ts](../../src/textbook-models-sky-extra.ts), [wind-forces.json](../../src/assets/field-instruments/wind-forces.json)（11 批矢量盘雕塑已存在！） |

- **18 世纪黄铜机械设计**：解包精铸 [wind-forces.json](../../src/assets/field-instruments/wind-forces.json) 的象牙等压线罗盘面，改置在全套开放差速锥齿轮驱动的**铜质水平等压线力合成仪**上：瓷面刻画平行等压线（上侧标记“低压”，下侧标记“高压”）；中心主轴叠装四枚可独立转动、颜色分明的精密铜质矢量指针（**红色**气压梯度力 $F_p$、**钴蓝**地转偏向力 $F_c$、**暗铁**摩擦力 $f$、**亮金长箭**合成实际风向 $V$）。侧置四档机械棘轮旋钮对应 4 个工况，外框嵌入可旋转南北半球刻字圈。铭牌 `等压线与风向受力`。
- **Blender 节点与烘焙计划**：复用重构 `wind-forces.json` 表盘与指针拓扑，升级为精确分离多轴套管：`WF_Arrow_Grad`、`WF_Arrow_Coriolis`、`WF_Arrow_Friction`、`WF_Arrow_Wind`、`WF_FrictionClutchRing`（表现近地面摩擦圈闭合/高空脱离）、`WF_IsobarPlate`、`WF_Key_0..3`。
- **灵动运动学与着色器**：
  - 每次切换状态，四根金属受力矢针不采用瞬跳，而是按力学逻辑呈现**连续推演旋转动画**（先出现红梯度力垂直指向低压→高空北偏/南偏 90°至与等压线平行→近地面摩擦介入导致风速略收紧并使偏向角回拉至斜穿等压线 30°–45°）；
  - 等压线瓷盘上方悬浮动态流体飘带粒子沿合成实际风向 $V$ 方向持续流过整块盘面！
- **直接交互与部位聚焦**：可直接拨转罗盘外缘半球刻度圈，或分别点选“高空滑块/地面摩擦离合器”改变是否带摩擦力；`focusTargets`：`完整受力矢量盘`、`中心受力平衡轴`、`南北半球机械切换键`。
- **科学核验**：精确体现教材核心结论：梯度力始终垂直等压线由高指向低；地转偏向力垂直风向（北右南左）；高空无摩擦终至平行等压线，近地面有摩擦终至斜穿等压线。

---

### `#15` `haze` · 问题研究 · 何时蓝天常在

| 字段 | 规范值 |
| :--- | :--- |
| **Catalog ID / Effect** | `haze` / `haze` · PDF 第 48 页（右页，印页 43），推荐锚点 `[0.538, 0.45]` |
| **底座 Footprint / Root** | `[0.168, 0.118]` m · `HazeInstrument` |
| **Controls / Playback** | `["排放积聚","通风扩散","减少排放"]` · `playback: 'once'` · `restartOnSelection: true` |
| **既有源码与资产** | [textbook-haze-model.ts](../../src/textbook-haze-model.ts) (`evaluateHaze`, `hazeSvg`), [textbook-haze-world.ts](../../src/textbook-haze-world.ts) |

- **18 世纪黄铜机械设计**：宛如“第 2 章概念图右下”的长条透明玻璃城市微缩风洞观测盒——盆地谷底坐落微缩铜瓦厂房、2 根紫铜工业烟囱与低矮民居；左侧装手摇风轮风扇 + **布料风向袋旗帜**（标示风速通风条件）；右侧山脊挡板阻挡或开闸疏风；玻璃盒前端刻有空气浑浊透光度标尺表盘。铭牌 `大气污染扩散实验`。
- **Blender 节点与烘焙计划**：`HAZE_WindRotor`、`HAZE_BaffleGate`（右侧谷口百叶通风铜闸门）、`HAZE_StackValve`（烟囱顶部调排节流铜盖帽）、`HAZE_WindSock`（`museumCloth = True`）、`HAZE_SkyDialPointer`、`HAZE_Key_0..2`。
- **灵动运动学与着色器**：
  - 烟囱排放与盆地滞留采用双层 `VapourPlume`（近源浓暗褐灰烟团 + 盆地弥漫灰白霾雾），**三组实验均从相同初始污染存量起演**：
    1. 排放积聚：通风风门关闭、风扇慢停、烟囱持续吞吐黑褐浓烟，灰雾在箱内越积越厚导致透视渐混浊；
    2. 通风扩散：铜风扇转动 + 百叶风闸开启，柔体风向袋激烈平举，`FlowRibbonMesh` 强风斜扫过盆地将灰霾吹散移出右侧排风口，重现清透蓝光背景；
    3. 减少排放：烟囱帽闭紧削弱新排，原有滞留雾霾仍需借助微风耗时渐渐移出观察箱（生动纠正“一减排污染就瞬间清空”的误区！）。
- **直接交互与部位聚焦**：遵守原模型设计——点击 3D **烟囱阀帽** 或 **风旗杆 / 百叶风门** 直接切换排放与通风对比试验并重播；手摇左侧铜风轮风扇加快流速；`focusTargets`：`城市盆地风洞全局`、`排污紫铜烟囱与节流阀`、`迎风百叶闸与透光度表`。
- **科学核验**：严格复刻 `evaluateHaze` 边界：“已有存量污染不会因减排而瞬间蒸发消失，需伴随大气稀释搬运逐步清除；示踪与速度非真实 AQI/天数。”
