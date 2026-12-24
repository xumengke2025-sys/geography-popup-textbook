from pathlib import Path
import json
from zipfile import ZipFile,ZIP_DEFLATED
import shutil

root=Path(__file__).resolve().parents[1]
if root.drive.lower()!='d:' or shutil.disk_usage(root).free<2*1024**3:
    raise RuntimeError("D: space unavailable")
edition=root/'地球现场_双册离线版'
books=json.loads((root/'_render-temp/review/catalog.json').read_text(encoding='utf8'))
lines=['# 地球现场 · 双册核查清单','',
'## 阅读与演示','',
'运行同目录的「打开地球现场.cmd」，选择课本，或在下方按图号和知识点搜索。进入演示后可点「原页」阅读，关闭后保留进度。要核对示例条件，请点「观察」。旧单册入口的浏览器记录仍留在原来的端口。','',
'| 册别 | 各章演示数 | 总数 | 精选 | 对应的不同主页面 |',
'| --- | --- | ---: | ---: | ---: |',
'| 必修一 | 12、9、10、10、9、13 | 63 | 8 | 56 |',
'| 必修二 | 10、13、15、12、13 | 63 | 25 | 61 |','',
'必修二的 54 个推理实验按 29 种器形组织，有 13 种操作部件，覆盖 14 节和 5 个问题研究。全册有 59 个实验在正文页显示入口。推拉力、工业主导因素、交通枢纽和可持续发展系统四项保留在「全部演示」。第 16、98 页共用一项实验，按一项计数。','',
'## 教材与模型的边界','',
'两册保留 PDF 第 2 至 133 页，每册 132 张原页。正文和附录的印刷页码等于 PDF 页序减 5。下表使用印刷页码。两册共 77 项标题带图号，已将这些图号与对应原页文本逐一匹配。图号说明教学切入点，关联演示可能改变条件、简化空间或增加人为设定。图号核验并不等同于对教材和全部解释进行独立学术审校。','',
'* 必修一第 22 页图 1.34 对应地震波速度与圈层结构。外核判断要结合横波消失和纵波减速的证据。模型厚度未按真实比例缩放。',
'* 必修二第 7 页使用自学窗引用的 1935 年研究比例，图 1.9 是 2010 年地图。东南与西北人口比约为 24∶1，密度比还要乘以面积反比 64∶36，约为 42.67∶1。',
'* 第 8 至 9 页区分净迁入率和总人口增长。机械增长率的分母取年平均人口。第 17 页的短板取各项独立上限的最小值，不能直接当成人口合理容量。',
'* 第 28 页图 2.7 只有最高报价改变时才换区。第 41 页图 2.29 区分两圆相切、部分重叠和三镇之间的空隙刚好消失。',
'* 第 57 页雨热历盘固定全年 1080 毫米，这是演示假设。第 84 页热棒只模拟理想重力热管中的相变循环。第 86 页吐鲁番的线路、公里数和高差仅用于比较。',
'* 第 117 页海域界限从同一基线量起。演示假定没有相邻或相向海岸划界，未处理大陆架外部界限。第 120 至 121 页的碳排放采用相同功能单位下的假设值。','',
'## 验证范围','',
'本次构建通过必修一 656 项、必修二 132 项单元测试。上次整体验证时，双册 126 个题目已在桌面三维和模拟手机二维中逐题打开，核对页序和实机画面。必修二的 54 个推理实验另外测试了三维拾取、拖动、读数和原页返回，原有九项也检查了操作、局部观察及二维触控。本轮另核对了双册 264 张原页、264 张页缩略图和 126 张目录预览与项目资源的一致性。','',
'## 试读建议','',
'1. 在必修一第 3 页启动太阳系结构，摇动木柄，选取水星与地球比较公转，再看底部传动轮系。',
'2. 海陆风可按日月珐琅键切换昼夜。河曲演变可按弯道、裁弯和牛轭湖三枚图案键对照。',
'3. 在必修二第 44 页转动分水闸。总水量固定为 100 份，先试试上田取 40 份，再看斜向下游的支渠。',
'4. 城镇服务范围先拖动分规，等六边形形成后再移开乙镇。吐鲁番选线可拖动车站，分别观察两项路程。',
'5. 金工和细密画为当代风格化设计。装饰画稿使用内置生图工具制作，纸雕有薄片结构。科学图示以教材及模型说明为准。实机验证覆盖页面、显示与交互，不构成工程级连续碰撞仿真或正式教材审校。','']
for i,book in enumerate(books,1):
    lines+=['## 必修'+('一' if i==1 else '二'),'']
    chapter=''
    for f in sorted(book,key=lambda f:f['page']):
        if chapter!=f['chapter']:
            chapter=f['chapter']
            lines+=['### '+chapter,'','| 主页面 | 主题 | 观察问题 | 入口 |','| ---: | --- | --- | --- |']
        label=f["title"]
        lines+=['| '+str(f['page'])+' | ['+label+'](http://127.0.0.1:4176/vol-'+str(i)+'/?figure='+f['id']+') | '+f['question']+' | '+('精选' if f['focus'] else '全部演示')+' |']
        if f==[x for x in sorted(book,key=lambda f:f['page']) if x['chapter']==chapter][-1]:lines.append('')
(edition/'核查清单.md').write_text('\n'.join(lines)+'\n',encoding='utf8')
archive=root/'地球现场_双册离线版.zip'
# Ship current build outputs only. Leave older content-addressed assets in the local preview undisturbed.
with ZipFile(archive,'w',ZIP_DEFLATED,compresslevel=4) as z:
    for path in sorted(edition.rglob('*')):
        rel=path.relative_to(edition)
        if not path.is_file() or '_render-temp' in rel.parts:continue
        if len(rel.parts)>=3 and rel.parts[1] in ['vol-1','vol-2']:
            vol='main' if rel.parts[1]=='vol-1' else 'book2'
            if not (root/('geography-popup-textbook-'+vol)/'dist'/Path(*rel.parts[2:])).exists():continue
        z.write(path,path.relative_to(root).as_posix())
with ZipFile(archive) as z:
    assert z.testzip() is None
    for f in ['打开地球现场.cmd','dist/index.html','dist/vol-1/index.html','dist/vol-2/index.html','runtime/node.exe','核查清单.md']:
        assert edition.name+'/'+f in z.namelist()
    print(len(z.namelist()),'files, checked',archive,archive.stat().st_size)
