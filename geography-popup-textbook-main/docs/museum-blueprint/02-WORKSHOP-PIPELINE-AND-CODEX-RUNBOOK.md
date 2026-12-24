# 02 · Blender OptiX + Three.js + Playwright 标准化流水线与 Codex 防坑手册

> 本文档提炼自本仓库前 **18 件博物馆级 GLB** 的实战研发与多次排坑经验，向 **Codex** 提供可直接复制执行的工具调用命令、`AntiqueWorkshop` API 速查、标准 8 文件接入清单与 **10 条高发坑点规避守则**。

---

## 一、标准工业级生产流水线（Build -> Bake -> Mount -> Verify）

```mermaid
flowchart TD
  S["Step 1: 科学数据采样 / 复用雕塑\n(node + ts.transpileModule 采样 TS 模型，或解包 field-instruments/*.json)"] --> B
  B["Step 2: Blender 4.5.4 无头建模与 OptiX 烘焙\n(scripts/art/build-<id>-instrument.py)"] --> V1
  V1["Step 3: 硬性 GLB 契约核验\n(scripts/art/verify-museum-glbs.mjs: <=8MB / 0.018m)"] --> TS
  TS["Step 4: Three.js 控制器与引擎对接\n(src/textbook-<id>-museum.ts + registry + book.ts)"] --> G1
  G1["Step 5: 静态与构建门禁\n(tsc --noEmit + vite build + vitest 628 tests)"] --> PW
  PW["Step 6: Playwright 无头实拍图审\n(scripts/review-<id>-instrument.mjs -> read_file 目检 + full E2E)"]
```

---

## 二、`AntiqueWorkshop`（Cycles OptiX 2K 烘焙工作台）权威 API 速查

源码路径：[scripts/art/fieldbook_workshop.py](../../scripts/art/fieldbook_workshop.py#L657-L1603)

### 2.1 初始化与坐标约定

- **Blender CLI 调用**（Windows PowerShell）：
  ```powershell
  & "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" --background --python scripts/art/build-<id>-instrument.py
  ```
- **初始化**：
  ```python
  w = AntiqueWorkshop('<Pascal>Instrument')
  ```
  - `w.root` 自动建立在 `(0, 0, 0.018)`（Blender Z-up 米制），附带 `metresPerUnit = 1.0` 与 `paperTopMetres = 0.018`。
  - **Blender Z-up 到 Three.js/glTF Y-up 的坐标换算法则**：
    $$\text{Blender } (X, Y, Z) \xrightarrow{\text{glTF export\_yup=True}} \text{Three.js } (X, Z - 0.018\text{（若相对根节点）}, -Y)$$
    因此在 Three.js JSON 规格文件（`src/assets/<id>-instrument.json`）中保存位置参数时，请严格同步这层轴向映射（切忌把 Blender `Z` 与 Three.js `Z` 混用！）。

### 2.2 12 种开箱即用的博物馆级 PBR 材质（均带实拍扫描微纹理 + 局部 AO）

Open scans 目录已本地就绪于 `work/open-assets/textures/`（包含 `bicolour_gravel`, `black_walnut_veneer_01`, `brown_leather`, `brown_mud_03`, `brown_mud_dry`, `coast_sand_01`, `damp_beach_sand`, `excavated_soil_wall`, `green_metal_rust`, `metal_plate_02`）：

| 属性名 | `museumFinish` | 适用部位 |
| :--- | :--- | :--- |
| `w.brass` | `'brass'` | 主体黄铜框、立柱、齿轮、支架（边缘磨亮 + 凹角发暗） |
| `w.brass_bright` | `'brass'` | 抛光黄铜铭牌文字、指针、高光铆钉、瞄准环 |
| `w.copper` | `'brass'` | 紫铜导管、冷凝盘管、暖源灯体 |
| `w.cast_iron` | `'castIron'` | 18 世纪瓶绿铸铁支架、齿轮箱外壳、承重弯腿 |
| `w.steel` | `'steel'` | 螺杆丝杠、导轨滑杆、紧固六角螺母 |
| `w.blued_steel` | `'steel'` | 发蓝烤蓝游丝、高反差精密表针 |
| `w.wood` / `w.wood_y` | `'walnut'` | 黑胡桃底座（顺 X 或顺 Y 拼花木纹与切边倒角） |
| `w.ivory_enamel` | `'enamel'` | 奶白象牙瓷表盘、刻度盘底面、可压琴键帽 |
| `w.engraving` | `'enamel'` | 深黑褐蚀刻凹槽与阴文刻度底 |
| `w.ruby_enamel` / `w.teal_enamel` | `'enamel'` | 氧化红/孔雀绿珐琅琴键与标志镶块 |

> 自定义自然材质（岩石、石灰岩、雪冰、植被、壤土等）可调用 `w._box_tex(tree, 'coast_sand_01/...', scale)` 复刻同样框投影节点流，并设置 `mat['museumFinish'] = 'sand' | 'soil' | 'planet' | 'enamel'`。

### 2.3 核心高工艺几何构造原语

| 方法 | 作用与注意事项 |
| :--- | :--- |
| `w.stepped_walnut_plinth(width, depth, height, rail=0.0105)` | 一键生成三层古典黑胡桃实木底座（含 31 细分 `Floor['paperContact']=True`、镶铜腰线 `PlinthBrassReveal`、内凹胡桃木盘）。约束：`width <= 0.170`、`depth <= 0.220` |
| `w.ornate_cast_bracket(name, cx, cy, z0, z1, span_x, depth_y, mat=None, parent=None, atlas='static_metal')` | 18 世纪弧形铸铁承重脚架 + 铜脚垫与六角螺栓 |
| `w.turned_gourd_handle(name, start, end, max_radius, ..., atlas='dynamic_brass')` | 车削木质葫芦摇把手柄 + 铜箍与端帽 |
| `w.forged_crank_arm(name, hub_pt, pin_pt, r_hub, r_pin, thick, ..., atlas='dynamic_brass')` | 锻造收腰曲柄摇臂 |
| `w.knurled_thumbscrew(name, center, axis='Y', radius=0.0035, ..., atlas='static_metal')` | 48 齿滚花调平/调焦铜旋钮 |
| `w.revolved_annulus(name, profile_rz, mat, parent=None, segs=64, atlas=...)` | 绕 Z 轴旋转扫描无缝环形表框 / 玻璃罩边缘 |
| `w.antique_brass_plaque(text, center, width, height, font_path=None, parent=None, atlas='static_metal', node_name='EngravedPlate')` | **重要**：默认使用 `AntiqueWorkshop.FONT_SERIF_CN`（`C:/Windows/Fonts/STSONG.TTF` 华文宋体），带四角拱顶铜钉 + 深黑蚀刻底框 + 亮铜凸起 serif 汉字 |
| `w.gear(name, module, teeth, bore, thickness, cone_angle=0)` | 真实渐开线齿廓齿轮（外圈+轮毂+5辐条）。**切记挂载后必须调用 `w.tag_tree(gear, 'dynamic_brass')`！** |
| `w.bevel_pair(name, module, teeth_h, teeth_v, bore, thickness)` | 自动按齿数角配对 90° 伞齿轮，同样必须用 `w.tag_tree(..., 'dynamic_brass')` |
| `w.tag_atlas(obj, atlas)` / `w.tag_tree(obj, atlas)` | 标记该网格进入哪张 Cycles 烘焙图集（`'static_metal'`, `'static_wood'`, `'dynamic_brass'`, `'nature'`）。玻璃与动态替换材质星球留 `None` 不烘焙！ |
| `w.export_baked_glb(path, atlas_specs=..., samples=16)` | 自动 Smart UV、合并 Bake Proxy、OptiX 烘焙 BaseColor / Roughness / Metallic / AO / Normal、自动压缩打包 JPG 至 1 个 `.glb` |

---

## 三、标准图集分辨率与 8 MB 体积配额指南

默认 `atlas_specs` 建议（视部件多寡微调，严控成品 GLB `<= 8.0 MB`，理想区间 `4.5–7.5 MB`）：

```python
atlas_specs = {
    'static_metal':  {'res': 1536, 'ao': 'static'},  # 静态黄铜、铸铁、铭牌文字（需高锐度）
    'static_wood':   {'res': 1024, 'ao': 'static'},  # 胡桃木阶梯底座
    'dynamic_brass': {'res': 1024, 'ao': 'local'},   # 所有旋转齿轮、曲柄、表针、滑块、琴键
    'nature':        {'res': 1536, 'ao': 'static'},  # 地貌、岩石、土壤、植被标本
}
```

若模型包含高细度 3D 地貌或 4+ 个独立运动组件导致 GLB > 7.8 MB，可优先把 `static_wood` 降至 `768` 或适当降低地貌细分密度（或仅对最核心面保留高模）。

---

## 四、10 条血泪避坑指南（前 18 件实战总结，Codex 必读）

1. **齿轮必须用 `w.tag_tree(gear_pivot, 'dynamic_brass')`，绝不能用 `tag_atlas`**：
   - `w.gear()` 返回的是一个**空物体父节点**，真正网格是它的子级 `*_rim`、`*_boss`、`*_spoke*`。用 `tag_atlas` 只会给空物体打标记，子网格会漏烘变黑或丢 PBR 贴图！
2. **所有运动部件一律走 `ao='local'`**：
   - 如曲柄、表针、滑块、可抽拉地层放在 `'static'` 图集，静止位置会在相邻物体表面留下“鬼影假黑影”，转起来穿帮极其明显。
3. **玻璃壁厚与防 Z-fighting 退让（`>= 0.0008 m`）**：
   - 玻璃节点不要标 `bakeAtlas`；设置 `mat['museumFinish'] = 'glass'`、`mat['glassTint'] = '#d8eeea'`、`mat['glassOpacity'] = 0.16`。
   - 玻璃板边界与黄铜立柱槽或内部水体之间务必留 **`>= 0.0008 m`（0.8 mm）物理缩进**，否则正交透视角远距离会出现闪烁锯齿。
4. **折射海水与水中漂浮物排序规范**：
   - 海洋/水柱表面网格挂载父级或自身标记 `obj['museumWater'] = True` 与 `obj['waterDepthMetres'] = <真实水深米数>`，即在运行时自动绑定 `clearSeawater`（真实 IOR=1.333 折射与深度吸光）。
   - 所有**部分浸水、顶部露出的金属件/小舟/潮尺/探头/漂浮标**，父节点必须标记 `obj['aboveWaterFitting'] = True`，以便 [textbook-museum-mount.ts](../../src/textbook-museum-mount.ts#L198-L203) 置为 `renderOrder = -1` + `forceSinglePass = true`，彻底消除折射水体透视错乱。
5. **`exhibitBounds` 计算时机陷阱（`strata` 教训）**：
   - 在 `bind*Instrument` 中，如果某些零件在 GLB 导出时处于分离极限位或默认收起位，**务必先执行一次初始 `applyState(0, 0)`（或用各最大行程包络并集），再执行 `const exhibitBounds = new T.Box3().setFromObject(model.group)`**！否则相机 `fitView` 会按错位范围远景缩小，整台仪器变小蚂蚁。
6. **复用 15 个既有 `src/assets/field-instruments/*.json` 雕塑网格的方法**：
   - 以下 **15 件** 剩余展品已经拥有精细雕刻的多批网格 JSON：
     `solar.json` (`solar-activity`), `external-spheres.json`, `heating.json`, `greenhouse.json`, `wind-forces.json`, `water-renewal.json`, `currents.json`, `desalination.json`, `karst-cave.json`, `river-valley.json`, `delta.json`, `coastal-arch.json` + `coastal-stack.json` (`coastal-landform`), `karst-livelihood.json`, `urban-waterlogging.json`, `cold-wave.json`。
   - **强烈推荐解包复用核心标本几何**（丢弃旧 JSON 里扁平绿色底座/旧游标/旧按键，仅解码地形/溶洞/云团/海冰/河谷的 `p`/`n`/`i`/`c`），在 Blender 内平滑重算顶点色或换贴 PBR 纹理并统一缩放到 `<= [0.168, 0.215]` 米的 `stepped_walnut_plinth` 上重新 OptiX 烘焙，事半功倍且科学地形 100% 与原 2D/TS 模型同源！
7. **TS 数学模型采样法（保证几何与评分曲线 100% 对齐）**：
   - 仿照 [sample-delta.mjs](../../scripts/art/sample-delta.mjs)，可用 `node` 配合项目自带的 `typescript` 编译器临时转译运行 `evaluate*` 生成 `work/<id>-science.json`，再由 Blender Python 脚本读入点云与高度场造模。
8. **中文铭牌唯一指定衬线字体 `STSONG.TTF`**：
   - 切勿使用无衬线黑体。一律走 `w.antique_brass_plaque(...)`（自动加载 `C:/Windows/Fonts/STSONG.TTF`），长标题可拆分“主铭牌 + 下栏小标牌”（对齐 `ref-03-soil-target.jpg` 四联小铜铭牌工艺）。
9. **Pivot 空物体的变换规范**：
   - 所有需在 Three.js 中驱动旋转/平移的运动节点（`<PREFIX>_Crank`、`<PREFIX>_Pointer` 等），在 Blender 中其 Pivot Empty 的 `scale` 保持 `(1, 1, 1)`、`rotation_euler` 尽量归零（把静止斜角固化到子网格的 `transform_apply` 中），避免 Three.js 欧拉角万向锁！
10. **`prefers-reduced-motion: reduce` 瞬间到位**：
    - Playwright 大部分自动化评审脚本以 `reducedMotion: 'reduce'` 启动。任何接入 `SpringScalar` / `SpringAngle` 的控制器在 `reduced === true` 时必须立即 `.snap(target)`，不得保留滞后差值。

---

## 五、单件展品标准 8 处接入清单（Per-Exhibit Checklist）

每次完成 1 件新展品，必须核对以下 8 处：

1. **建模脚本**：`scripts/art/build-<id>-instrument.py`
2. **科学尺寸规格 JSON**：`src/assets/<id>-instrument.json`（含 `pageAnchor: [u, v]`、`footprint`、行程参数、齿轮齿数比等）
3. **OptiX 烘焙成品 GLB**：`public/instruments/<id>-instrument.glb`（`< 8.0 MB`）
4. **Three.js 馆藏控制器**：`src/textbook-<id>-museum.ts`（实现并导出 `bind<Pascal>Instrument(model)`，接入 `01` 号文档的弹簧、流线/粒子 VFX、悬停反馈与 `focusTargets`）
5. **注册表集合**：[src/textbook-museum-registry.ts](../../src/textbook-museum-registry.ts) 中 `MUSEUM_EXHIBIT_IDS` 加入 `'<id>'`
6. **主渲染装配表**：[src/textbook-book.ts](../../src/textbook-book.ts#L63-L154) 导入 Spec 与 `bind*`，向 `MUSEUM_EXHIBITS` 登记条目
7. **校验脚本名单**：[scripts/art/verify-museum-glbs.mjs](../../scripts/art/verify-museum-glbs.mjs) 的 `TARGETS` 数组加入 `{ file: 'public/instruments/<id>-instrument.glb', rootName: '<Pascal>Instrument', maxMb: 8.0 }`
8. **开源素材溯源文档**：[public/textbook/materials/SOURCES.md](../../public/textbook/materials/SOURCES.md) 追加一行新 GLB 资产及其 `pageAnchor`、底座尺寸与贴图来源。

---

## 六、标准全套验收与无头 Playwright 图审脚本模板

### 6.1 每波次后必跑全量检查命令

```powershell
# 1. GLB 体积、PBR 四通道贴图、0.018 m 纸面基准硬检验
node scripts/art/verify-museum-glbs.mjs

# 2. TypeScript 零报错 + 生产构建零报错
npx tsc --noEmit
npx vite build

# 3. 全部 87 个测试文件 / 628 条单元测试（严禁略过 --maxWorkers=4 避免内存抖动）
npx vitest run --maxWorkers=4

# 4. 启动测试服务并运行单件视觉评审脚本 + 全量 12 条 E2E（Edge）
npx playwright test
```

### 6.2 单件展品 Playwright 截图审查脚本模板（`scripts/review-<id>-instrument.mjs`）

> 请参照真实文件 [scripts/review-breeze-instrument.mjs](../../scripts/review-breeze-instrument.mjs)，为每件新建/升级展品编写校验脚本，同时验证 **桌面（1600×1000）** 的 `book`、`detail`、`focusTargets` 各部位与所有关键 `phase`（`0`, `0.5`, `1.0`）及条件按钮截图，再通过图像检查逐张目检确认**无穿透、无浮空、文字锐利、光影自然**：

```js
import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const ID = '<id>';
const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve(`_render-temp/${ID}-instrument`);
await mkdir(join(dir, 'tmp'), { recursive: true });
for (const k of ['TEMP', 'TMP', 'TMPDIR']) process.env[k] = join(dir, 'tmp');

const browser = await chromium.launch({ channel: 'msedge' });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, reducedMotion: 'reduce' });
  const errors = [], external = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { if (/^https?:/i.test(r.url()) && !r.url().startsWith(url)) external.push(r.url()); });

  await page.goto(`${url}/?3d&inspect&figure=${ID}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDebug?.museum && !window.textbookDiagnostics.figureBusy, null, { timeout: 90000 });

  const waitFrames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const shot = async (name) => {
    await waitFrames();
    const out = join(dir, `${name}.png`);
    await page.screenshot({ path: out });
    assert((await stat(out)).size > 20_000, `Blank screenshot: ${out}`);
  };

  await shot('01-detail-initial');
  await page.locator('#phase').evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, '500');
  await page.waitForTimeout(350);
  await shot('02-detail-mid');
  await page.locator('#phase').evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, '1000');
  await page.waitForTimeout(350);
  await shot('03-detail-end');

  // 验证 "整本" 全景视图与部位聚焦
  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);
  await shot('04-book-overview');

  assert.equal(external.length, 0, `External network calls forbidden: ${external.join(', ')}`);
  assert.equal(errors.length, 0, `Runtime errors: ${errors.join('; ')}`);
  console.log(`${ID.toUpperCase()} REVIEW PASSED`);
} finally {
  await browser.close();
}
```
