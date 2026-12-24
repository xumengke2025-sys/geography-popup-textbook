# 自然标本与仪器材质的开源扫描来源

纹理随教材离线分发。除原始纸页扫描外，本工程使用的开放环境光、物理表面扫描及行星纹理来源如下：

## Poly Haven（CC0-1.0）
所有下列扫描素材与环境贴图均为 CC0 公有领域，经 `scripts/art/fetch-open-assets.mjs` 与 `scripts/art/prepare-open-assets.py` 下载、裁剪及 Blender Cycles OptiX 2K PBR 烘焙后随模型离线打包：

| 教材用途 | 来源 |
| --- | --- |
| 书房暖光窗侧环境反射（IBL） | [Reading Room HDRI](https://polyhaven.com/a/reading_room) |
| 书桌墨绿皮垫法线、粗糙度与 AO | [Brown Leather](https://polyhaven.com/a/brown_leather) |
| 仪器胡桃木座与木箱实木纹理 | [Black Walnut Veneer 01](https://polyhaven.com/a/black_walnut_veneer_01) · [European Walnut Veneer 04](https://polyhaven.com/a/european_walnut_veneer_04) · [Dark Wood](https://polyhaven.com/a/dark_wood) |
| 古董黄铜微表面拉丝与锤纹 | [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) |
| 古铜绿铸铁支架表面锈蚀 | [Green Metal Rust](https://polyhaven.com/a/green_metal_rust) |
| 潮汐仪潮间带细沙与湿沙岸 | [Damp Beach Sand](https://polyhaven.com/a/damp_beach_sand) · [Coast Sand 01](https://polyhaven.com/a/coast_sand_01) · [Sand 02](https://polyhaven.com/a/sand_02) |
| 土壤剖面表层腐殖质 | [Brown Mud 03](https://polyhaven.com/a/brown_mud_03) · [Forest Ground 04](https://polyhaven.com/a/forest_ground_04) |
| 土壤剖面竖向切面与干裂土层 | [Excavated Soil Wall](https://polyhaven.com/a/excavated_soil_wall) · [Brown Mud Dry](https://polyhaven.com/a/brown_mud_dry) |
| 土壤底层砾石与母质层 | [Bicolour Gravel](https://polyhaven.com/a/bicolour_gravel) · [Brown Mud Rocks 01](https://polyhaven.com/a/brown_mud_rocks_01) |
| 裸岩、风化母岩与河岸砂砾（传统程序化标本） | [Rock Face 03](https://polyhaven.com/a/rock_face_03) · [Sandy Gravel](https://polyhaven.com/a/sandy_gravel) |

## Solar System Scope（CC BY 4.0）
手摇八行星仪（`orrery-instrument.glb`）所用的水星、金星、地球、火星、木星、土星及土星环、天王星、海王星等距柱状投影贴图来自 [Solar System Scope Textures](https://www.solarsystemscope.com/textures/)，依据 Creative Commons Attribution 4.0 International（CC BY 4.0）许可使用，由脚本缩放至 `1024×512` 后离线嵌入模型。

## 公共领域地形与合成纹理
地球剖面仪的着色球瓣按 Natural Earth 1:110m 陆地轮廓绘制（[Natural Earth Terms of Use](https://www.naturalearthdata.com/about/terms-of-use/)）。海水表面微涟漪法线图（`public/instruments/water-normal.png`）与岸线白沫噪点图（`public/instruments/foam-noise.png`）由 `scripts/art/prepare-open-assets.py` 基于二维傅里叶海浪谱实时合成生成。

## 馆藏级实体铜器模型与离线程序化音效
全书共烘焙并离线内置 18 组 18 世纪黄铜实验仪器 GLB 模型（位于 `public/instruments/`），全部采用胡桃木台阶底座、铆接铜铭牌（中易宋体 `STSONG.TTF`）与 Cycles OptiX 光照烘焙贴图：
- `tide-instrument.glb`（潮汐与海浪表）、`orrery-instrument.glb`（天体运行仪）、`soil-instrument.glb`（土壤组成渗漏仪）、`thermal-instrument.glb`（热力环流箱）、`aeolian-instrument.glb`（风沙风洞）、`earthquake-instrument.glb`（地震仪与地震波传播台）
- `earth-instrument.glb`（地球圈层解剖仪）、`density-instrument.glb`（海水密度天平）、`karst-instrument.glb`（喀斯特溶蚀槽）、`atmosphere-instrument.glb`（大气垂直分层仪）、`waves-instrument.glb`（波浪要素水槽）、`soil-profile-instrument.glb`（森林土壤六层剖面架）
- `river-instrument.glb`（河曲演化实验槽）、`typhoon-instrument.glb`（台风环流示教仪）、`strata-instrument.glb`（地层化石对比架）、`salinity-instrument.glb`（海水盐度实验槽）
- `breeze-instrument.glb`（海陆风环流仪）、`water-cycle-instrument.glb`（水循环示教仪）

翻页沙沙声、黄铜键帽微响与齿轮棘轮声效均由 `src/textbook-foley.ts` 通过浏览器 Web Audio API 在本地实时程序化合成，无任何外部音频文件请求。
