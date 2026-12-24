# 地球现场 · 书页上的地理实验室

翻开地理课本，转动八行星仪的摇柄，观察各颗行星绕日运行。切到地理必修第二册，移动两座城镇之间的界线，看看六边形服务范围如何形成。

[观看《翻页之间》必修一宣传片](https://github.com/xumengke2025-sys/geography-popup-textbook/releases/download/dual-volume-v2.0.0/fieldbook-48s.mp4) · [竖屏封面](media/fieldbook-cover.jpg) · [早期一分钟短片](media/geography-fieldbook-tour.mp4)

| [必修一 · 自然地理](geography-popup-textbook-main/) | [必修二 · 人文地理](geography-popup-textbook-book2/) |
| --- | --- |
| ![必修一封面与书脊](geography-popup-textbook-main/public/textbook/museum/winter-binding.jpg) | ![必修二封面与书脊](geography-popup-textbook-book2/public/textbook/museum/winter-binding.jpg) |
| 行星运动、海陆风、水循环、河曲与牛轭湖、地震波 | 人口承载力、付租曲线、城镇服务范围、农业区位、交通布局 |

两册各含 63 个交互演示。打开双册书桌，在搜索框输入关键词或页码，点选缩略图即可翻到对应书页。点击「原页」可对照教材，点「换册」返回书桌。演示中的计算参数用于说明原理。

## 在本机运行

推荐 Node.js 24 和随附的 npm。在新克隆的仓库根目录执行以下命令。

```sh
git clone https://github.com/xumengke2025-sys/geography-popup-textbook.git
cd geography-popup-textbook
npm run setup
npm run build
npm start
```

打开 [双册书桌](http://127.0.0.1:4176/)。也可以直接查看 [太阳系](http://127.0.0.1:4176/vol-1/?3d&figure=solar) 或 [人文地理](http://127.0.0.1:4176/vol-2/)。服务仅监听本机地址。按 Ctrl+C 停止。

- `npm run setup` 按各册锁文件安装依赖，首次安装需要联网。
- `npm run build` 执行类型检查、构建两册并生成检索目录，产物在 `atlas/dist/`。不需要另行提供 PDF 或安装 Blender。
- `npm test` 执行两册单元测试。单独开发某册可进入对应目录执行 `npm run dev`。

## 项目结构

- [atlas](atlas/) 存放书桌入口、跨册搜索、共享装帧与纹饰。跨平台网页构建入口为 [site.mjs](atlas/site.mjs)。
- [第一册](geography-popup-textbook-main/) 和 [第二册](geography-popup-textbook-book2/) 分别存放源码、教学模型、书页、素材和测试。
- [宣传片工程](geography-popup-textbook-main/scripts/film-illuminated/) 包含分镜、拍摄、版画转场、标题和后期说明。部分离线打包和拍摄脚本使用作者本机的 Windows 路径，日常运行网页无需调用。
- [第一册教师说明](geography-popup-textbook-main/docs/教师说明.md) 和 [来源与实现说明](geography-popup-textbook-main/docs/来源与实现说明.md) 记录教学用法与早期制作过程。

## 素材来源与权利

教材内容来自人民教育出版社普通高中教科书《地理》必修第一册、第二册。书本渲染参考 [Every Joule](https://github.com/iamtechartist/every-joule-lesson1)。教材、参考代码和其他第三方素材的权利归各自权利人所有。仓库公开可见不代表取得了第三方内容的再分发或商用授权。详见[第三方说明](geography-popup-textbook-main/docs/THIRD_PARTY_NOTICES.txt)及各素材目录中的许可文件。
