# 01 · 灵动性与交互灵活性全面重构方案（引擎底座 + 既有 18 件升级）

> 本文档面向 **Codex 工程师**，针对“目前模型仍不够灵动、交互仍显生硬单一”的核心痛点，提供从物理运动学、流体/柔体/光影着色器、直接物理操控、分段折展入座、360° 自由检视到**既有 18 件博物馆 GLB 逐件活态化升级**的完整技术规范。
> **未来其余 45 件新建展品（Wave 7–11）也将自第一天起直接构建在这套新引擎之上。**

---

## 一、代码级根因诊断（为什么目前还不够“灵动、灵活”）

通过对仓库现行代码的逐行审计，当前“僵硬、刻板”的根本原因集中于以下 **6 个工程断点**（均已实测定位）：

| 编号 | 代码定位 | 现状问题 | 对手感和观感的影响 |
| :--- | :--- | :--- | :--- |
| **D1** | [textbook-book.ts](../../src/textbook-book.ts#L700-L702), [:760](../../src/textbook-book.ts#L760) | `museumOrbit` 被强行钳制在 `[-0.85, +0.85]`（约 ±48°），`museumElevation` 钳在 `[-0.42, +0.65]`，`zoom` 仅 `[0.65, 1.5]`；且 `:729` 在模型任意非控件表面轻击就直接切换 `book <-> detail` | 学生转不到仪器背面看齿轮箱与铭牌背板，也推不到真正微距去看齿轮啮合；点选局部容易误触跳回整本书视角 |
| **D2** | [textbook-book.ts](../../src/textbook-book.ts#L612), [textbook-main.ts](../../src/textbook-main.ts#L251), [:615-622](../../src/textbook-main.ts#L615-L622) | 底部“部位”面板（`#model-inspect`）点击后只调 `this.entry?.art.inspect(target)`，**完全忽略 `this.museumController`** | 在博物馆模式下（如 `solar` 的“轮系剖视”、`soil` 的“剖开半柱”），点击“部位”按钮毫无镜头推拉或剖面动作 |
| **D3** | [textbook-style.css](../../src/textbook-style.css#L135), [textbook-book.ts](../../src/textbook-book.ts#L712-L716) | CSS 一行 `.metric-exhibit .model-touch-cue { display:none!important; }` 把悬停提示彻底隐藏，且 `move()` 未做 `museumController` 射线悬停高亮 | 鼠标划过手轮、铜闸片、木柄、滑块时没有任何视觉高亮或指针意图反馈，学生不知道哪根零件能拨动 |
| **D4** | 既有 18 个控制器源码统计 | **7 / 18 展品没有实现 `tick()`**（`atmosphere`, `orrery`, `salinity`, `strata`, `typhoon`, `water-cycle`, `waves`）；**6 / 18 没有 `onPointerDown` 拖拽**（`density`, `earth`, `earthquake`, `soil-composition`, `soil-profile`, `thermal`） | 停下拖动后画面彻底“冻住”，既无水流微澜、酒精灯微焰，也无漂浮缓震；部分展品只能点底座按钮，缺乏手感 |
| **D5** | 各 `setState()` 与 `tick()` 实现 | 全部采用 `phase -> position/rotation` 的**硬线性瞬间赋值**，例如 [textbook-breeze-museum.ts](../../src/textbook-breeze-museum.ts#L140-L142) 风旗在过零点时在 `0` 与 `Math.PI` 间 **1 帧瞬移 180°** | 缺少二阶弹簧惯性、指针微回弹阻尼、松手后曲柄滑行感与连杆追随韵律，看起来像机械滑块而非精密黄铜仪表 |
| **D6** | [textbook-book.ts](../../src/textbook-book.ts#L464-L469) 与各粒子集合 | 展开动画仅是整台底座从 `+7.5 mm` 刚性垂直落到 `0`；气流/洋流/水流多用离散 `SphereGeometry` / `ConeGeometry` 硬粒子球 | 缺乏 18 世纪仪器“展开门扇/立起天平臂/指针归零校表”的仪式感；离散圆锥/圆球不如流动飘带与半透明水汽灵动 |

---

## 二、总体升级架构（Liveliness & Flexibility Architecture）

```mermaid
flowchart LR
  Input["输入源: #phase / 直接拖拽 3D 部件 / 鼠标悬停 / #model-inspect"] --> Interact["textbook-museum-interaction.ts\n(RotaryCrank / LinearSlider / HingedShutter / Loupe)"]
  Interact -->|"目标状态 & 惯性速度"| Kin["textbook-museum-kinematics.ts\n(SpringScalar / SpringAngle / CrankInertia / StagedUnfold)"]
  Kin -->|"每帧 dt 阻尼求解"| Ctrl["各展品 MuseumController"]
  Ctrl -->|"更新骨骼位姿 / 着色器 Uniform"| VFX["textbook-museum-vfx.ts\n(FlowRibbon / VapourPlume / ClothFlutter / FlameLight)"]
  Ctrl -->|"齿距跨格 / 门闩闭合 / 水滴落响"| Foley["textbook-foley.ts\n(齿棘声 / 木座落页 / 铜栓 / 气阀)"]
  Ctrl -->|"onPointerHover / focusTargets / isSettled"| Book["textbook-book.ts\n(360° 轨道 / 部位特写镜头 / 智能阴影降频)"]
```

### 新增 / 修改文件矩阵（Wave U1 范围）

| 文件 | 操作 | 职责 |
| :--- | :--- | :--- |
| `src/textbook-museum-kinematics.ts` | **新建** | 二阶弹簧阻尼器（标量/角度）、曲柄旋转惯性与齿距步进音效钩子、偏心轮/滑块曲柄连杆求解器、微生命环境扰动、4 阶段机械折展编排 `StagedUnfold` |
| `src/textbook-museum-vfx.ts` | **新建** | `FlowRibbonMesh`（CatmullRom 曲线 UV 滚动渐隐飘带）、`VapourPlume`（柔和噪声公告牌蒸汽/云雾/粉尘）、`attachClothFlutter` / `attachFoliageSway`、`SpiritLampFlame`、`CutawayClipPlane` |
| `src/textbook-museum-interaction.ts` | **新建** | 标准化 5 类直操物理组件：`RotaryCrankControl`、`LinearSliderControl`、`HingedShutterControl`、`BrassKeyBank`、`SpecimenLoupeControl` + 悬停高亮管理器 `HoverHighlighter` |
| `src/textbook-tide-instrument.ts` | **向后兼容扩展** | 扩展 `MuseumController` 接口，新增可选成员 `onPointerHover`、`focusTargets`、`setUnfold`、`isSettled` |
| `src/textbook-museum-mount.ts` | **增强** | 泛化 `userData.museumWettable = 'sand' \| 'soil' \| 'rock'`、`userData.museumCloth`、`userData.museumFoliage`、`userData.museumFlame` 自动挂载；返回 `setMoistureFront` 等统一句柄 |
| `src/textbook-book.ts` | **增强** | 解锁 360° `museumOrbit`、放大 `zoom` 至 `[0.38, 1.65]`、支持 Shift/右键平移、接入 `onPointerHover` 悬停提示、将 `#model-inspect`（`inspect(target)`）接入 `focusTargets` 平滑推镜、分段展开 `unfoldProgress`、按 `isSettled()` 智能控制 `shadowMap.needsUpdate` |
| `src/textbook-main.ts` | **增强** | 博物馆模式按 `museumController.focusTargets` 动态填充 `#model-inspect`（"部位"）按钮列表；同步悬停铜牌微提示 |
| `src/textbook-foley.ts` | **增强** | 新增纯离线 Web Audio 程序化拟音：`playWoodSeatThud`、`playShutterLatch`、`playWaterDrop`、`playValveHiss` |
| `src/textbook-style.css` | **增强** | 取消 `.metric-exhibit` 下对 `.model-touch-cue` 的粗暴隐藏，改为古典黄铜细圈 + 羊皮纸标签悬停提示样式（仅当 `museumController.onPointerHover` 命中可控零件时显示） |

---

## 三、模块 A：`src/textbook-museum-kinematics.ts` 核心设计

### 3.1 二阶临界阻尼弹簧求解器（`SpringScalar` & `SpringAngle`）

所有指针摆动、风向标转向、天平梁倾斜、活塞升降、铜门开关、活塞阀位，**一律禁止在 `setState` 中直接硬赋值位置/角度**，改为写入 `spring.target`，在 `tick(dt, reduced)` 中用半隐式欧拉法积分：

$$\ddot{x} = \omega_n^2 (x_{\text{target}} - x) - 2 \zeta \omega_n \dot{x}$$

```ts
export interface SpringConfig {
  omega?: number;    // 自然角频率 rad/s：指针 18–26，风旗/门板 10–14，天平/水面 7–11
  zeta?: number;     // 阻尼比：0.72（微回弹灵动感，推荐指针/风旗），0.95（厚重稳重，推荐岩石/门板）
  epsilon?: number;  // 静止判定阈值，默认 1e-4
}

export class SpringScalar {
  value: number;
  target: number;
  velocity = 0;
  readonly omega: number;
  readonly zeta: number;
  readonly eps: number;

  constructor(initial = 0, cfg: SpringConfig = {}) {
    this.value = initial;
    this.target = initial;
    this.omega = cfg.omega ?? 16;
    this.zeta = cfg.zeta ?? 0.76;
    this.eps = cfg.epsilon ?? 1e-4;
  }

  /** 允许传入子步防大 dt 发散；reduced 时 0 延迟直达目标 */
  step(dt: number, reduced: boolean): boolean {
    if (reduced || dt <= 0) {
      const changed = Math.abs(this.value - this.target) > this.eps || Math.abs(this.velocity) > this.eps;
      this.value = this.target;
      this.velocity = 0;
      return changed;
    }
    const clamped = Math.min(0.05, dt);
    const subSteps = clamped > 0.018 ? 2 : 1;
    const h = clamped / subSteps;
    for (let i = 0; i < subSteps; i++) {
      const acc = this.omega * this.omega * (this.target - this.value) - 2 * this.zeta * this.omega * this.velocity;
      this.velocity += acc * h;
      this.value += this.velocity * h;
    }
    if (Math.abs(this.target - this.value) < this.eps && Math.abs(this.velocity) < this.eps * 10) {
      this.value = this.target;
      this.velocity = 0;
      return false;
    }
    return true;
  }

  snap(v: number) {
    this.value = v;
    this.target = v;
    this.velocity = 0;
  }

  get settled() {
    return this.value === this.target && this.velocity === 0;
  }
}
```

对于角度量（如风旗旋转 `flag.rotation.y`、罗盘指针），实现 `SpringAngle`，在算差值前用 `Math.atan2(Math.sin(target - value), Math.cos(target - value))` 取最短弧长——彻底根治 `breeze` 等展品过零点瞬跳 180° 的毛病！

### 3.2 曲柄惰性滑行与齿距棘轮音效（`CrankInertia`）

- 当学生快速甩动手摇木柄后松手（`onPointerUp`），`CrankInertia` 记录松手瞬间的角速度 `omegaPhase`，以指数阻尼 `decay = Math.exp(-5.5 * dt)` 继续滑行约 `0.25–0.45 s` 并回传 `{ phase }` 给 `TextbookBook`，给予真实黄铜飞轮的重量感。
- 内置齿距计数器：每累计转过 $\frac{1}{\text{teethPerTurn}}$ 圈触发回调 `onToothTick()` -> 调用 `playGearTick(reduced)`，让声音与齿轮齿数物理严丝合缝，而非仅绑定 DOM 滑块阈值。

### 3.3 连杆与偏心凸轮辅助（`solveSliderCrank` / `solveCamLift`）

用于 `tides`、`waves`、`seismic-waves`、`coastal-landform`、`slide` 等机构，确保活塞推杆、连杆销轴在动画中**绝不脱节错位**：
- 给定曲柄半径 $r$、连杆长 $L$、曲柄角 $\theta$：
  - 滑块位置 $s = r\cos\theta + \sqrt{L^2 - (r\sin\theta)^2}$
  - 连杆倾角 $\phi = -\arcsin\left(\frac{r\sin\theta}{L}\right)$

### 3.4 微生命环境律动（`AmbientLife`）

`tick(dt, reduced)` 在 `reduced === false` 时即使玩家未操作滑块，也为仪器注入低幅值、高质感、严格不歪曲科学数据的微动：
- `buoyancy(t, freq = 1.6, amp = 0.015)`：双谐波叠加，用于漂浮小舟、比重浮子、冰山、漂流瓶的轻微纵摇与横摇；
- `windFlutter(t, strength)`：用于旗帜底座轻微摆角、植被枝梢慢摇；
- `lampFlicker(t)`：极轻微的正弦+低频噪声亮度调制（±6%），只作用于酒精灯/热源火焰，绝不造成刺眼闪烁；
- `pendulumSway(t, amp)`：用于地震检波器重锤或经纬仪铅垂线入场后 2 秒内缓慢归稳的余振（`amp * exp(-1.2 * age) * sin(omega * age)`）。

### 3.5 四段式机械展开编排（`StagedUnfold`）

在 `textbook-book.ts:attachMuseum` 与 `update` 中，将原本单调的 `0.38s` 整机平移，扩展为 **`0.68s` 四段式物理亮相序列**（`reduced === true` 时跳过，直接 `1.0`）：

```mermaid
sequenceDiagram
  participant Page as 纸面接触阴影 uContactAlpha
  participant Plinth as 黑胡桃底座 WalnutBase
  participant Arms as 铰链臂 / 钟罩 / 望远镜目镜
  participant Dials as 表盘指针 & 流线 / 光焰

  Note over Plinth: t = 0.00 -> 0.36 (CubicOut + 微回弹 0.4mm)
  Plinth->>Page: 底座沉稳落定，uContactAlpha 0 -> 1，触发 playWoodSeatThud()
  Note over Arms: t = 0.18 -> 0.72 (BackOut)
  Arms->>Arms: 太阳灯臂/水轮支架/放大镜从收纳折叠角展开至工作角
  Note over Dials: t = 0.45 -> 0.95 (SpringScalar)
  Dials->>Dials: 指针做一次自检轻扫归位；FlowRibbon 与水汽渐显 alpha 0 -> 1
```

控制器侧只需实现可选方法 `setUnfold(u: number)`（若展品带有折叠臂/放大镜/可开合剖面罩），引擎自动驱动。

---

## 四、模块 B：`src/textbook-museum-vfx.ts` 活态流体与光学着色器库

### 4.1 曲线流线飘带（`FlowRibbonMesh`）——取代生硬圆锥体

针对气流、洋流、径流、水循环、太阳辐射能量流，封装基于 `T.CatmullRomCurve3` 的双侧渐变宽带网格 + 自定义透明 UV 滚动着色器：
- **几何构建**：沿样条曲线采样 $N=48\text{–}80$ 段，每段生成垂直于镜头视角基准方向（或曲面法线）的左右顶点 $(u \in [0, 1], v \in [-1, 1])$，两端收尖渐细（`width * sin(Math.PI * u)^0.5`）。
- **核心 Fragment GLSL 逻辑**：
  - 支持沿流向的渐变脉冲波纹：`float dash = smoothstep(0.15, 0.85, fract(vUv.x * uRepeat - uTime * uSpeed));`
  - 边缘羽毛柔化与头尾渐隐：`float edgeFade = smoothstep(0.0, 0.25, 1.0 - abs(vUv.y * 2.0 - 1.0));`
  - 随过程进度的截断显影：`float progressMask = 1.0 - smoothstep(uReveal - 0.08, uReveal, vUv.x);`（可用于演示水流从起点“缓缓延伸至终点”，比瞬现圆球有灵性 10 倍！）
  - 双色温渐变：`mix(uColorStart, uColorEnd, clamp(vUv.x, 0.0, 1.0))`（例如上升热流从橙铜渐变至高空青蓝）。
- **严格守则**：`depthWrite: false`，`transparent: true`，`side: DoubleSide`，`renderOrder = 1`（位于硼硅玻璃 `renderOrder = 2` 之内！）。

### 4.2 柔和公告牌蒸汽/云雾/粉尘系统（`VapourPlume`）

使用 `T.InstancedMesh`（四边形 `PlaneGeometry(1, 1)`，每展品 18–36 片），自定义 ShaderMaterial 在顶点着色器实现 **Billboard 朝向相机 + 缓慢漂浮上升与湍流扩散**，片元着色器用**程序化径向软高斯 + 多倍频值噪声**生成柔润水汽、积云、烟囱雾气或沙尘薄雾：
- 零外部纹理依赖，完全离线运算；
- 由 `setIntensity(0..1)` 与 `setEmitOrigin(...)` 平滑控制密度与颜色（洁白水汽 vs 灰褐雾霾 vs 暖橙沙尘）。

### 4.3 柔体风旗与植被风摆着色器（`attachClothFlutter` / `attachFoliageSway`）

用于 `breeze`、`cold-wave`、`typhoon`、`haze`、`forest`、`vegetation`、`aeolian`：
- 在 Blender 中为旗帜或树冠叶片附加自定义属性 `node['museumCloth'] = True` 或 `node['museumFoliage'] = True`（或由控制器对指定 `Mesh` 调用 `attachClothFlutter(mesh, anchorAxis)`）。
- 通过 `material.onBeforeCompile` 注入极简顶点正弦行波：
  ```glsl
  // 根据离旗杆根部或树干根部的归一化距离 pinMask 递增振幅
  float wave = sin(pos.x * 42.0 - uTime * (4.0 + 8.0 * uWindStrength) + pos.z * 18.0);
  transformed.z += wave * pinMask * pinMask * 0.0022 * uWindStrength;
  transformed.y += cos(pos.x * 35.0 - uTime * 3.5) * pinMask * 0.0007 * uWindStrength;
  ```
- 旗杆根部纹丝不动，旗梢随风力强弱自然鼓动，**彻底告别纸板硬旋转**！

### 4.4 酒精灯 / 地热灯焰与局域暖光源（`SpiritLampFlame`）

用于 `thermal`、`heating`、`greenhouse`、`soil-care`、`karst-cave` 溶洞提灯、`sun` 准直太阳灯：
- 吹制玻璃灯罩内放置水滴形微焰网格，应用基于高度的橘黄到亮白核渐变自发光着丝，并挂接 1 盏极近距离衰减 `T.PointLight('#ff9b42', intensity, 0.14 * unitsPerMetre, 2)`；
- 光源仅开启 `light.layers.set(INSTRUMENT_LIGHT_LAYER)`，绝不污染旁边教材纸张色彩！

### 4.5 通用动态湿润与毛细着色器（`userData.museumWettable`）

修改 [textbook-museum-mount.ts](../../src/textbook-museum-mount.ts#L165-L197)：目前硬编码了 `['TIDE_WaterSurface', 'TIDE_SandBeach', 'SOIL_Block']`。升级为：
- 识别节点属性 `node.userData.museumWettable === 'sand' | 'soil' | 'rock'`，统一绑定 `wetSurface`（或毛细返盐版 `applyCapillaryMoisture`，支持盐霜结晶渐白与土壤变深湿润光泽）；
- 控制器只需调用 `model.setMoistureFront(...)` / `model.setWaterLevel(...)` / `model.setWaterTime(...)` 即可生效。

---

## 五、模块 C：`src/textbook-museum-interaction.ts` 与自由视角重塑

### 5.1 扩展 `MuseumController` 契约（100% 向后兼容）

在 [src/textbook-tide-instrument.ts](../../src/textbook-tide-instrument.ts#L7-L17) 中保留全部已有成员，增加以下**全部为可选**的新能力：

```ts
export interface MuseumHoverHit {
  partId: string;
  label: string;                // 如 "手摇曲柄 · 拖动旋转", "可开合剖面罩 · 点击翻开"
  cursor: 'grab' | 'grabbing' | 'pointer' | 'zoom-in';
  worldPoint: InstanceType<typeof T.Vector3>;
}

export interface MuseumFocusTarget {
  target: string;               // 唯一 id，用于 #model-inspect 按钮
  label: string;                // 中文按钮文字，如 "齿轮箱", "溶洞横剖", "盐度表盘"
  bounds: InstanceType<typeof T.Box3>; // 基于 model.group 世界坐标或按需现算
  direction?: InstanceType<typeof T.Vector3>; // 最佳观察方向
  onEnter?: () => void;         // 可选：推镜到该部位时自动掀开观察罩或切换剖面！
  onLeave?: () => void;
}

export interface MuseumController {
  readonly exhibitBounds: any;
  readonly mechanismBounds?: any;
  readonly focusTargets?: readonly MuseumFocusTarget[];
  setState(phase: number, selection: number): void;
  setUnfold?(unfoldProgress: number): void;
  tick?(dt: number, reduced: boolean): void;
  isSettled?(): boolean;        // 返回 false 时提示 TextbookBook 继续轻量刷新
  onPointerHover?(raycaster: any): MuseumHoverHit | null;
  onPointerDown?(raycaster: any): boolean;
  onPointerMove?(raycaster: any): { phase?: number; selection?: number } | null;
  onPointerUp?(raycaster: any, moved: boolean): { phase?: number; selection?: number; toggleMechanism?: boolean; focusTarget?: string } | null;
  defaultDirection?(view: 'book' | 'detail', mechanism: boolean): any;
  dispose?(): void;
}
```

### 5.2 标准化 5 大直操物理交互原语（`src/textbook-museum-interaction.ts`）

消除每个展品文件里重复复制粘贴 40 行 `phaseFromCrankRay` 的现象，同时提供丰富手感：

1. **`RotaryCrankControl`**：支持任意轴向（`x`/`y`/`z`）曲柄/旋钮/手轮旋转拖拽，内置 `CrankInertia` 与齿轮棘轮音效。
2. **`LinearSliderControl`**：沿着 3D 机械导轨轴向（例如水文游标、冷锋铜楔、深海绞盘钢索、等高线齿条滑块）在视平面正交投影上丝滑拖移，输出 `[0..1]` 映射至 `phase`。
3. **`HingedShutterControl`**：可点击/拖拽翻开的**铰链黄铜观察门 / 玻璃钟罩 / 半剖土柱外壳**！点击或拖动开启至 `105°`，自动触发 `playShutterLatch()` 与弹簧微回弹，解决“内部结构看不清”的僵硬问题。
4. **`BrassKeyBank`**：按压带回弹阻尼的琴键组，支持悬停高亮提示与 `playBrassClick()`。
5. **`SpecimenLoupeControl`**：安装在某些精致模型旁侧的可摆动黄铜放大目镜（如岩石矿物颗粒、植被叶片、土壤孔隙），点击它可一键平顺推镜到微距放大焦点（同时切换 `focusTarget`）。

### 5.3 改造 `src/textbook-book.ts`、`src/textbook-main.ts`、`src/textbook-style.css`

1. **解锁真·360° 自由检视与微距变焦**（`textbook-book.ts`）：
   - `museumOrbit`：**移除 `[-0.85, +0.85]` 钳制**（`line 700`），改为无限制连续环绕角度（`this.museumOrbit -= (dx) * 0.006`），让学生能绕到仪器背后完整观察齿轮箱、管道与铭牌。
   - `museumElevation`：放宽至 `[-0.38, +1.28]`，既能俯瞰全貌又能低角度平视海浪/钟乳石洞口。
   - `zoom`：放宽至 `[0.42, 1.65]`，滚轮可平滑推进微距检视铜钉与指针。
   - **禁止轻点空白处就闪回全书**（`line 729`）：轻点无功能背景保持当前视图；改由双击背景或点底部 `#scene-view`（"整本"/"近看"）切换全局视野；若单点某个属于 `focusTargets` 的组件且非拖拽操作，则平滑聚焦该部件！
2. **打通 `#model-inspect`（“部位”栏）与 `MuseumController.focusTargets`**：
   - `textbook-main.ts:251`：`const museumTargets = book?.museumInspectionTargets;` 若存在且非空，优先渲染 `museumController.focusTargets`（固定首项“整体视角” + 各部位按钮）。
   - `textbook-book.ts:612`：`inspect(target)` 检查 `this.museumController?.focusTargets`，平滑切入对应 `bounds` + `direction`，并在进入时调用 `onEnter?.()`（例如自动掀开黄铜观察窗或展开地层！）。
3. **优雅悬停交互指示**（`textbook-book.ts` + `textbook-style.css`）：
   - 当 `move()` 在非拖拽状态下调用 `this.museumController?.onPointerHover?.(ray)` 命中零件时：
     - 将光标设为 `'grab'` / `'pointer'` / `'zoom-in'`；
     - `HoverHighlighter` 给该部件材质加上微弱暖金色边缘呼吸自发光（`#8c6220`, `emissiveIntensity = 0.25`）；
     - 保留古典铜边羊皮纸 `.model-touch-cue` 小巧跟随提示（修改 `textbook-style.css:135`：不再全局屏蔽 `.model-touch-cue`，而是在 `.metric-exhibit` 下将其渲染为古铜边框极简微标签，仅当有有效 `MuseumHoverHit` 时显现，不遮挡场景，1.5 秒静止自动淡隐）。

---

## 六、既有 18 套博物馆展品“活态化”逐件改造方案（Wave U2–U3 清单）

> 以下 18 套均已在 `src/textbook-*-museum.ts` 与 `public/instruments/*.glb` 就位，经核查其真实节点名如下，请 Codex 按表实施物理弹簧化、流体化、可微距交互化改造（不破坏现有 GLB 的基座 datum 与 `controls` 对话契约）。

### 6.1 Wave U2：既有第 1—9 号展品

| # | `id` | 现有核心文件与已核实节点 | 当前僵硬点 | 活态化与灵活性改造规格 |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `tides` | [textbook-tide-instrument.ts](../../src/textbook-tide-instrument.ts)<br>`Crank, Cam, Rod, WaterSurface, Boat, Pointer, DialFace, Grip, Bevel_H, Bevel_V, SpurInput, SpurOutput` | 曲柄硬映射无惯性；无悬停反馈；无“齿轮箱/小舟潮尺”部位切换；潮汐涨落无水滴/拍岸细音 | 1. 接入 `CrankInertia`（松手余韵滑转 + 齿距棘轮音效）；<br>2. `Boat` 叠加 `AmbientLife.buoyancy` 在离滩涂后持续柔波纵横摇（`reduced` 置零）；<br>3. `Pointer` 用 `SpringAngle` 微回弹跟随；<br>4. 新增 `focusTargets`: `整体`, `齿轮与凸轮箱`, `潮尺与小舟`, `潮间滩涂前缘`；<br>5. 悬停高亮 `Crank` / `DialFace`。 |
| 2 | `solar` | [textbook-orrery-instrument.ts](../../src/textbook-orrery-instrument.ts)<br>`ORRERY_Crank, DriverStack, Sun, Carrier_0..7, Planet_0..7, DrivenGear_0..7, OrbitRing_0..7, SelectorDial, SelectorPointer` | **完全缺少 `tick()`**，画面静止；公转无微动惯性；`#model-inspect` 的“轮系剖视”对 GLB 无效 | 1. 新增 `tick()`：支持曲柄惯性滑行 + 当未手动拖动时，太阳光球微弱日冕脉动与行星自转角慢悠叠加；<br>2. `SelectorPointer` 用 `SpringAngle` 阻尼指针切换；<br>3. 打通 `focusTargets`: `整座行星仪`, `底部差速轮系`（低俯角侧面推进至 `mechanismBounds`！）, `内太阳系`（水金地火特写）; <br>4. 点击任意 `Planet_0..7` 同时触发轨道光环脉冲与视角轻柔偏转聚焦。 |
| 3 | `soil-composition` | [textbook-soil-instrument.ts](../../src/textbook-soil-instrument.ts)<br>`SOIL_Block, SOIL_Gauge, SOIL_GaugePointer, SOIL_Droplet, SOIL_Plaque_0..3` | **无 `onPointerDown` 直接手操**；仅有单颗僵硬圆锥水滴；点四铭牌无聚焦推镜 | 1. 将上方移液玻璃滴管/活塞设为 `LinearSliderControl`（或点击滴管可手动“挤出一滴水”推高含水率！）；<br>2. `SOIL_GaugePointer` 改为 `SpringAngle` 阻尼；<br>3. `tick` 加入孔隙表层微光泽波动，水滴触土面瞬时激发微小扩水环 + `playWaterDrop()`；<br>4. `focusTargets`: `完整剖箱`, `孔隙渗流特写`, `顶置玻璃滴管`, `指针压力表`。 |
| 4 | `thermal` | [textbook-thermal-instrument.ts](../../src/textbook-thermal-instrument.ts)<br>`THERMAL_Lamp, THERMAL_Flame, THERMAL_HotCore, LowPointer_A..C, HighPointer_A..C` | **无手动拖拽交互**；火焰仅缩放无光影脉动；对流环用离散小颗粒而非平滑气流带 | 1. 加装底部滑轨推杆或点击酒精灯调焰环（直接控制受热强弱与进度 `phase`）；<br>2. 对流环改用 **2 条闭环 `FlowRibbonMesh`（地面暖红→高空冷青渐变飘带）** + 轻微升腾 `VapourPlume` 暖气雾；<br>3. `THERMAL_Flame` 挂接 `SpiritLampFlame` 局部暖色 `PointLight`（限定 `INSTRUMENT_LIGHT_LAYER`）；<br>4. 六只上下气压表指针全部走 `SpringAngle`（先热底→后传高层，形成生动时间差！）；`focusTargets`: `热力环流全箱`, `热源酒精灯`, `高空高压表盘`。 |
| 5 | `aeolian` | [textbook-aeolian-instrument.ts](../../src/textbook-aeolian-instrument.ts)<br>`AEOLIAN_Crank, Impeller, AnemoDial, AnemoPointer, AEOLIAN_MushroomRock` | 四件标本切换突兀；风沙粒子呈刚性圆球队列 | 1. 风沙气流改由 **多束金色半透明流线飘带（`FlowRibbonMesh`）** 携带 40 粒细微石英沙尘公告牌冲刷岩壁/沙丘；<br>2. 为可置换标本台增加 `SpringScalar` 滑台抽换阻尼动效 + 底座旋转风轮 `Impeller` 带松手减速惯性；<br>3. 植被固沙工况中灌木丛注入 `attachFoliageSway` 随风摇曳；<br>4. `AnemoPointer` 风速指针加轻微风振颤动。 |
| 6 | `earthquake` | [textbook-earthquake-instrument.ts](../../src/textbook-earthquake-instrument.ts)<br>`QUAKE_Hypocenter, PlumbRod, Epicenter, Station, Seismograph, Drum, Stylus` | **无拖拽交互**；P/S 波圈目前是单像素硬线段（`LineBasicMaterial` 极细不明显）；地震仪笔针无真实高频减幅摆动 | 1. 在地面断层处加可拖拽**震源深度滑标（拖上下改变关注视角/进度）**与“敲击发震/重放”铜铃键；<br>2. 将 `PWaveFront` / `SWaveFront` 升级为 **半透明带晕染发光壳弧带**（Shader 边缘柔化，清晰区分体波纵波与横波速率差）；<br>3. `QUAKE_Stylus` 地震记录笔改用高频率阻尼弹簧 `SpringScalar` 模拟真实 P 波先微震、S 波大振幅随后衰变的地震图波形摆动！<br>4. `focusTargets`: `地壳震源全剖`, `维多利亚滚筒地震仪`, `观测台与预警城镇电报弧`。 |
| 7 | `earth` | [textbook-earth-museum.ts](../../src/textbook-earth-museum.ts)<br>`EARTH_Crust, Mantle, OuterCore, InnerCore, Carriage, Handwheel, SelectorDial, SelectorPointer` | **无手摇/鼠标拖拽操作**；壳幔核各层切换机械生硬 | 1. 为 `EARTH_Handwheel` 绑定 `RotaryCrankControl`，手动旋转手轮沿地震波速深度曲线滑动导架 `EARTH_Carriage`；<br>2. 点击地壳/地幔/外核/内核任何实心切块，触发该壳层向斜前**轻柔外移滑出（SpringScalar `0 -> 8 mm` 分解爆炸视图）** + 自亮微光，像真正在拆开一件机械地球宝匣！<br>3. 导架顶部古登堡面/莫霍面游标过界面时触发 `playBrassClick()` 与指针微震；<br>4. `focusTargets`: `全层剖面`, `莫霍面与软流圈`, `内核与外核液态阻断区`, `侧置波速手轮表盘`。 |
| 8 | `density` | [textbook-density-museum.ts](../../src/textbook-density-museum.ts)<br>`DENSITY_Beam, PanLeft, PanRight, WaterLeft, WaterRight, ColdProbe, SaltIndicator` | **无鼠标直接点击/拖拽交互**；天平偏转缺乏真实物理杠杆晃动惯性；冷探针与盐指示器切换生硬 | 1. 接入低阻尼天平弹簧 `SpringScalar(omega=8, zeta=0.45)`，每次加盐/降温后天平横梁左右悠荡 2–3 下才优雅归稳，左右秤盘保持重力水平摆动！<br>2. 点击左侧/右侧 `ColdProbe`（冷却铜管）或 `SaltIndicator`（盐勺阀）即可直接在 3D 中切换试验条件；<br>3. 为冷水烧杯增添微妙冷雾沉降 `VapourPlume`（温度下降时浮现），加盐时盐标微粒缓沉入水并渐隐；<br>4. `focusTargets`: `双臂天平支点`, `左杯对比水体`, `加盐与冷却附件`。 |
| 9 | `karst` | [textbook-karst-museum.ts](../../src/textbook-karst-museum.ts)<br>`KARST_Valve, Dial, DialPointer, CisternWater, Specimen_0..5, Rock_0..5, Key_0..5` | 流线是 `THREE.Line` 细折线；溶蚀地貌演变滑块拖动时水阀反应较生硬 | 1. 将 `KARST_StreamLine` 从单像素 `Line` 升级为贴合地表径流沟谷的半透明 `FlowRibbonMesh`（随溶蚀沟槽变深同步下切与泛蓝）；<br>2. `KARST_Valve` 改为平滑 `RotaryCrankControl` 转轮手感（带水流声 `playValveHiss()`）；<br>3. 点击任意 `KARST_Key_0..5` 或直接点击喀斯特标本石台，触发标本顶面溶蚀顶点与底座钢琴键 `SpringScalar` 同步起伏，蓄水池 `CisternWater` 水面叠加波纹涟漪；<br>4. `focusTargets`: `石灰岩峰丛台面`, `雨水喷淋阀与蓄水池`, `裂隙下渗沟槽`。 |

### 6.2 Wave U3：既有第 10—18 号展品

| # | `id` | 现有核心文件与已核实节点 | 当前僵硬点 | 活态化与灵活性改造规格 |
| :-: | :--- | :--- | :--- | :--- |
| 10 | `atmosphere` | [textbook-atmosphere-museum.ts](../../src/textbook-atmosphere-museum.ts)<br>`ATMOS_Handwheel, ProbeCarriage, TempBead, TempDial, TempPointer, Key_0..2` | **完全缺少 `tick()`**；拖手轮升降探针时曲线光珠与温度指针刚性卡顿；未表现对流层对流 vs 平流层平流气团差异 | 1. 新增 `tick()`：根据探针所在层位呈现层次特征动画（对流层有柔和垂直翻滚 `VapourPlume` 对流云，平流层有优雅水平丝滑流线，高层大气现微弱极光光丝）；<br>2. `ProbeCarriage` 升降、温度水银珠横移及 `TempPointer` 全部改用 `SpringScalar` 平滑追随，过层界线（12 km / 50 km）触发轻脆金属棘轮声；<br>3. 新增对垂直玻璃框手轮和滑块的悬停提示，`focusTargets`: `全层垂直大气柱`, `对流层与气温曲线`, `平流层臭氧区`, `温度表与手轮`。 |
| 11 | `waves` | [textbook-waves-museum.ts](../../src/textbook-waves-museum.ts)<br>`WAVES_Crank, Grip, Gear, Paddle, Dial, DialPointer, WaterSurface, ParticleOrb, DeepOrb` | **完全缺少 `tick()`**（不拖进度条时海浪完全静止！）；单个轨道粒子球偏孤立 | 1. 新增 `tick()`：当进度激活或波形展开时，造波推板 `WAVES_Paddle` 与水面保持细腻轻柔的行进波推进感，**同时把“深水处质点圆周衰减”与“表层椭圆运动”以发光轨迹尾迹（Trail Ribbon）画出闭合轨迹圈**，学生一眼看懂水质点“原地回旋而不前移”！<br>2. `CrankInertia` 驱动侧向大齿轮与推浪曲柄连杆；<br>3. 增加海岸浅水带微弱破碎白沫渐变（`wetSurface` 湿砂湿润岸线）；`focusTargets`: `波谷波峰全貌`, `水质点圆周轨迹特写`, `造波偏心推板机构`。 |
| 12 | `soil` | [textbook-soil-profile-museum.ts](../../src/textbook-soil-profile-museum.ts)<br>`SOIL6_Dial, DialPointer` (+6层森林土壤体与根系/石砾) | **无直接交互**（不能像传统模型那样直接点击 3D 土层、也无剖开抽屉手感） | 1. 允许直接点击 3D 森林土壤 6 个分层（有机/腐殖质/淋溶/淀积/母质/母岩）选中对应层位，并用 `SpringScalar` 将该层切片沿 +Z 平顺微抽突出 `5 mm` 供微距细看！<br>2. 增加淋溶层微细水分渗滤粒子流向淀积层留存的柔和视觉指示，表层草叶/苗木绑定 `attachFoliageSway`；<br>3. `focusTargets`: `森林土壤全柱`, `表层有机质与根系`, `淋溶—淀积对照带`, `底座表盘`。 |
| 13 | `river` | [textbook-river-museum.ts](../../src/textbook-river-museum.ts)<br>`RIVER_Crank, Grip, Gear, Dial, DialPointer, Cursor, NeckPin, LakeRing, Terrain, WaterSurface, Key_0..2` | CPU 重写顶点稍重且颗粒是冷硬球；岸线没有水流冲刷湿润反光差；颈口裁弯过程缺少视觉焦点导引 | 1. 将 `RIVER_FlowTokens` 改为主流线 **宽窄动态变化的水流丝带（`FlowRibbonMesh`）**，清晰展示凹岸冲刷加速（线宽亮蓝）与凸岸缓流淤积（浅金弱流）；<br>2. `RIVER_NeckPin` 裁弯插销接入 `SpringScalar` 震动与插入瞬间的水花微环特效；<br>3. 增加 `RIVER_Cursor` 横轨游标可直接水平拖拽 `LinearSliderControl`（与侧手摇曲柄双控同步）；<br>4. `focusTargets`: `曲流全景`, `凹岸侵蚀与河曲颈`, `裁弯形成牛轭湖`。 |
| 14 | `typhoon` | [textbook-typhoon-museum.ts](../../src/textbook-typhoon-museum.ts)<br>`TYPHOON_Crank, Grip, Gear, Dial, DialPointer, Cursor, EyeMarker, EyeWall, Crown` | **完全缺少 `tick()`**，台风眼墙不会旋转！静态切片风羽感偏硬 | 1. 新增 `tick()` 驱动台风眼墙环流、低空辐合螺旋与高空辐散螺旋持续平稳慢速旋转（眼内中心下沉气流保持平缓清晰对比）；<br>2. 接入 **双层螺旋 `FlowRibbonMesh`（底部海洋暖湿青橙螺旋入眼 + 顶部高空冷白辐散旋出）** + 环眼墙柔和积雨云团 `VapourPlume`；<br>3. 加入台风眼墙四段剖面半罩开关，点击或选中不同阶段时外罩可透明褪隐或翻转展开，露出台风眼核心通道！ |
| 15 | `history` | [textbook-strata-museum.ts](../../src/textbook-strata-museum.ts)<br>`STRATA_Crank, Grip, Gear, Handle, Dial, DialPointer, Layer_0..5, Key_0..1` | **缺少 `tick()`**；两地地层沿丝杠上下分离时呈硬切同步偏移，连线为细直金属棒 | 1. 六块地层采用错峰相位 `SpringScalar`（从下至上如手风琴般错开 `0.06s` 顺序升展/合拢，极具机械仪式感）；<br>2. 将 A/B 两地化石对比连线换成可渐亮流动虚线光学丝带，并在鼠标点击任意某层 `Layer_0..5` 时，直接把该层向观察者滑出高亮并显示该层的标准化石特写视角（同步底部 `selection = 2..7` 契约！）；<br>3. `focusTargets`: `A/B 两地对照全貌`, `化石相关性连线带`, `侧边丝杠升降齿轮机构`。 |
| 16 | `salinity` | [textbook-salinity-museum.ts](../../src/textbook-salinity-museum.ts)<br>`SAL_Crank, Grip, Gear, Cursor, Dial, DialPointer, Float, Plug, WaterSurface` | **完全缺少 `tick()`**；蒸发水汽、降水、河水注入动画偏静态 | 1. 新增 `tick()`：比重计铜浮子 `SAL_Float` 随计算盐度实时调整吃水深度，并叠加微小的 `AmbientLife.buoyancy` 浮荡（高盐浮高、低盐沉低直观可见！）；<br>2. “蒸发增强”时水面升起持续柔和 `VapourPlume` 水汽、盐粒保持不动；“降水增多”/“河流注入”时开启真实雨滴与铜管阀门流水飘带注入；<br>3. 将 `SAL_Plug`（河水木塞/阀栓）与 `SAL_Cursor`（比重游标）全部接入点击与滑动直操，`SpringScalar` 平滑联动盐度指针！ |
| 17 | `breeze` | [textbook-breeze-museum.ts](../../src/textbook-breeze-museum.ts)<br>`BREEZE_Crank, Grip, Gear, Dial, DialPointer, SolarArm, Flag, MercuryLand, MercurySea, Key_0..1` | 风旗 180° 瞬移（`:140-142`）；水银柱硬缩放；圆锥粒子方阵运行过于呆板 | 1. 风旗接入 `SpringAngle` 旋转摆头 + `attachClothFlutter` 着色器柔体迎风微颤（昼夜过渡零风区旗帜自然微垂下摆）；<br>2. 将 18 只小圆锥更换为沿热力环流闭环跑道的 **渐变热力环流光带 `FlowRibbonMesh`（陆升/海升暖红渐变高空冷青）**，白天顺时针海风→夜晚平顺反向切换；<br>3. 日月悬臂 `SolarArm` 入座时带缓慢展臂动画，`MercuryLand`/`MercurySea` 用 `SpringScalar` 平滑升降；<br>4. 保留 `.keep-process-note` 与 `Night`/`Afternoon` E2E 严格行为完全不变！ |
| 18 | `water` | [textbook-water-cycle-museum.ts](../../src/textbook-water-cycle-museum.ts)<br>`WATER_Crank, Grip, Gear, Dial, DialPointer, Cursor, LandCloud, SeaCloud` | **完全缺少 `tick()`**；云团硬缩放，海陆间/陆内/海上三种水循环路径视觉张力不足 | 1. 新增 `tick()` 驱动 3 组闭合水循环能量-水汽高速丝滑流带（海面蒸发上升 `VapourPlume` + 流动飘带，高空水汽输送飘带，山地降水雨幕丝与地表+地下双向回归径流飘带）；<br>2. `LandCloud`/`SeaCloud` 内部融合柔和云团噪声呼吸起伏，选定某种水循环类型时其余两路柔暗淡出、高亮当前闭合链路并触发云层微降雨粒子；<br>3. 新增顶部导轨手滑游标 `WATER_Cursor` 与点击云团切换循环类型的直操绑定；`focusTargets`: `海陆间全流域`, `海洋蒸发水汽输送端`, `陆地下渗与径流归海口`。 |

---

## 七、性能与验证红线（Wave U1–U3 执行自检清单）

1. **阴影更新降频门控**：在 [textbook-book.ts](../../src/textbook-book.ts#L543-L547) 中，当弹簧已收敛（`controller.isSettled?.() !== false`）且无人机操控、`playing === false`、无连续流体投射实体阴影变动时，`shadowMap.needsUpdate` 立即恢复按需休眠，防止集成显卡笔记本长时 60fps 重绘阴影。
2. **WebGL 资源严格回收**：每个控制器通过 `VfxDisposables` 统一托管新建的 `ShaderMaterial`、`BufferGeometry`、`InstancedMesh`、`PointLight` 并在 `dispose()` 时全部清理，翻页或切换模型时零内存泄漏。
3. **`prefers-reduced-motion: reduce` 严守**：当 `reduced === true` 时，`SpringScalar`/`SpringAngle` 在当帧 `.snap(target)`，所有 `AmbientLife`、柔体风摇与自由漂浮立即冻结于严谨科学平衡位，`accessibility-mobile.spec.ts` 全项必须零误差通过。
