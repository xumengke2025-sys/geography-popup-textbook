import {readyArt} from '../../atlas/shared/atelier';
import {createBindingViewer} from './textbook-binding-viewer';
import {mountLeaf} from './textbook-leaf';
import { setPlanetPortrait } from './textbook-planet-portraits';
import { winterSprig } from './textbook-marginalia';
import { CoverChime } from './textbook-music-box';
import { bindFlatCranks } from './textbook-flat-crank';
import { bindDrawingTracks } from './textbook-drawing-track';
import { bindOrreryDrawing } from './textbook-orrery-controls';
import './textbook-style.css';
import { createCapsule, capsuleCSS } from './reference/engine.js';
import { TextbookBook } from './textbook-book';
import { TITLE, SPREADS, contents, pdfAt, spreadAt, printedPage, numberedPage, spreadPageLabel, LAST_PRINTED_PAGE, sectionAt, pageUrl, focusFiguresAt as figuresAt, figures, figureById, type Figure } from './textbook-catalog';
import { evaluateFigure } from './textbook-effects';
import { flatModelSvg } from './textbook-flat-model';
import { evaluateSeaBreeze, AFTERNOON, NIGHT } from './model';
import { createWorkbench } from './textbook-workbench';
import { processTimeline, seekProcessPhase, type ProcessTimeline } from './textbook-timeline';
import './textbook-timeline.css';
import { playbackPolicy, restartForSelection } from './textbook-playback-policy';
import { inspectionTargets } from './textbook-inspection';
import { observationQuestion, instrumentObservations } from './textbook-observations';
import { advancePresentationPhase } from './textbook-playback-rhythm';
import { quakeResponseActions } from './textbook-integrated-model';
import { playBrassClick, playGearTick, playPageFlip } from './textbook-foley';
import './textbook-edition.css';
import './textbook-folio.css';
import '../../atlas/shared/atelier.css';
import { createStudy } from './textbook-plotter';
import { plates } from './textbook-lessons';
import './textbook-study.css';

const KEY='pep-geography-first-original-v2';
const PLAYBACK_SPEEDS=[0.5,1,2,4] as const;
type PlaybackSpeed=typeof PLAYBACK_SPEEDS[number];
// A strata layer can be the active evidence while the two reading modes stay
// unchanged. Values 2–7 identify six physical layers, rather than extra tabs.
const selectionLimit=(f:Figure)=>f.selectionLimit??(f.effect==='strata'?7:f.effect==='orbit'?8:(f.controls?.length??1)-1);
interface Bookmark {version:2;tideDriveVersion:1;spread:number;figures:Record<string,{phase:number;selection:number}>;notes:Record<string,string>;quality:string;specimenLighting:boolean;reduced:boolean;playbackSpeed:PlaybackSpeed}
const fresh=():Bookmark=>({version:2,tideDriveVersion:1,spread:0,figures:{},notes:{},quality:'中',specimenLighting:true,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,playbackSpeed:2});
let student=fresh(),storage=true;
try{const p=JSON.parse(localStorage.getItem(KEY)??'null');if(p?.version===2){student.spread=Number.isInteger(p.spread)?Math.min(SPREADS,Math.max(0,p.spread)):0;student.quality=['高','中','低'].includes(p.quality)?p.quality:'中';student.reduced=typeof p.reduced==='boolean'?p.reduced:student.reduced;
  student.specimenLighting=p.specimenLighting!==false;
  if(PLAYBACK_SPEEDS.includes(p.playbackSpeed))student.playbackSpeed=p.playbackSpeed;
  for(const f of figures){const item=p.figures?.[f.id];if(item)student.figures[f.id]={phase:Number.isFinite(item.phase)?Math.min(1,Math.max(0,item.phase)):0,selection:Number.isInteger(item.selection)?Math.min(selectionLimit(f),Math.max(f.effect==='soil'?-1:0,item.selection)):f.effect==='soil'?-1:0}}
  if(student.figures.tides&&!p.tideDriveVersion)student.figures.tides.phase=((student.figures.tides.phase+.75)%1)/2;
  if(p.notes&&typeof p.notes==='object')for(const[k,v]of Object.entries(p.notes))if(typeof v==='string'&&v.length<=20000)student.notes[k]=v;
}}catch{storage=false}
const entryQuery=new URLSearchParams(location.search);
// A narrow desktop preview is still a 3-D book. Only phone-sized touch
// screens start in reading mode; the explicit URL switches take precedence.
const phoneReading=innerWidth<600&&matchMedia('(pointer: coarse) and (hover: none)').matches;
let data=student,teacher=false,twoD=entryQuery.has('3d')?false:entryQuery.has('2d')||phoneReading,opened=false,spread=0,target=0,turning=false,active:Figure|null=null,playing=false,book:TextbookBook|null=null,ready=false,figureBusy=false;
type ReadingReason='manual'|'phone'|'webgl'|'resource'|'context'|'initialization';
let readingReason:ReadingReason|null=twoD?(entryQuery.has('2d')?'manual':'phone'):null,renderFailure:string|null=null,retrying3D=false;
let previous=performance.now(),hidden=false,lastSave=0,notifyTimer=0;
let switchingTeacher=false,studentView:{spread:number;figure:string|null}|null=null;
 let figureRequest=0,modeRequest=0,navigationPromise:Promise<void>|null=null,foldingPromise:Promise<void>|null=null;
let processSeek:{from:number;to:number;elapsed:number;cyclic:boolean}|null=null;
let inspection='overview';
let processInfo:ProcessTimeline|null=null,processKey='',choiceKey='',processLayoutKey='',processNoteMeasureKey='',processBoundsReadyAt=0;
const $=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!;
const app=$('#app');
const playIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5.5 19 12 9 18.5Z" fill="currentColor"/></svg>';
const closeIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6" stroke="currentColor" stroke-width="1.5"/></svg>';
app.innerHTML=`<main id="book-stage" aria-label="${TITLE}"><div id="scene"></div><div id="hotspots"></div><section id="flat-reader" aria-label="教材原页" hidden></section><button id="open-book" class="sr-only">${student.spread?'继续阅读':'翻开课本'}</button></main>
<div id="book-ui"></div><div id="hover-title" aria-hidden="true"></div><aside id="process-note" aria-label="当前过程说明" hidden><div class="process-note-heading"><span id="process-stage"></span><span id="process-count" aria-hidden="true"></span></div><div id="process-note-copy" role="status" aria-live="polite" aria-atomic="true"><h2 id="process-title"></h2><p id="process-text"></p></div></aside><aside id="render-mode-notice" aria-label="阅读模式" hidden><span id="render-mode-label">二维阅读</span><span id="render-mode-reason" role="status" aria-live="polite"></span><button id="retry-3d" type="button">进入立体书</button></aside><div id="status" role="status" aria-live="polite"></div>
<aside id="contents" aria-label="教材目录" hidden><div class="panel-heading"><h1>${TITLE}</h1><button id="close-contents" class="icon" aria-label="关闭目录">${closeIcon}</button></div><div class="contents-scroll"><button data-spread="0" class="contents-row"><span>封面</span></button><button data-pdf="4" class="contents-row"><span>目录</span></button>
${contents.map(c=>`<section class="chapter"><button class="chapter-title" data-pdf="${c.page+5}">${c.title}</button>${c.sections.map(s=>`<button class="contents-row${s.type?' secondary':''}" data-pdf="${s.page+5}"><span>${s.title}</span><span>${s.page}</span></button>`).join('')}</section>`).join('')}
<details class="figure-index"><summary>立体演示</summary>${figures.map(f=>`<button class="contents-row" data-figure="${f.id}"><span>${f.title}</span><span>${f.pdf-5}</span></button>`).join('')}</details></div>
<form id="page-jump"><label for="page-number">页码</label><input id="page-number" type="number" min="1" max="${LAST_PRINTED_PAGE}" inputmode="numeric" required><button>前往</button></form><div class="menu-tools"><button id="read-left">放大左页</button><button id="read-right">放大右页</button><button id="read-whole">整本</button><button id="mode">二维阅读</button><button id="settings-button">设置</button><button id="notes-button">笔记</button><button id="sources-button">来源</button></div></aside>
<section id="figure-controls" aria-label="插图控制" hidden><div id="selections"></div><label id="compact-selection" hidden><span class="sr-only">实验条件或类型</span><select id="condition-choice" aria-label="实验条件或类型"></select><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></label><div id="process-stops" aria-label="形成过程快捷节点" hidden></div><div class="figure-timeline"><div class="process-range"><output id="phase-reading" for="phase" aria-hidden="true">0%</output><label class="sr-only" for="phase">演示进度</label><input id="phase" type="range" min="0" max="1000" value="0"><div id="process-ticks" aria-hidden="true"></div></div><button id="model-inspect" aria-controls="model-inspections" aria-expanded="false" hidden>部位</button><div id="model-inspections" role="group" aria-label="局部观察" hidden></div><button id="scene-view" aria-label="近看立体场景" aria-pressed="false">近看</button><button id="restart">重放</button><button id="fold">收回</button><button id="figure-note" class="icon" aria-label="模型说明"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M12 11v6m0-10v1" stroke="currentColor" stroke-width="1.6"/></svg></button></div></section>
<dialog id="settings-dialog"><div class="panel-heading"><h2>设置</h2><button class="icon" data-close aria-label="关闭设置">${closeIcon}</button></div><label class="setting">画质<select id="quality"><option>高</option><option>中</option><option>低</option></select></label><label class="setting">近看时启用展品补光<input type="checkbox" id="specimen-lighting"></label><label class="setting">减少动态效果<input type="checkbox" id="reduced"></label><button id="clear-bookmark">清除本书记录</button><p id="storage-state"></p></dialog>
<dialog id="notes-dialog"><div class="panel-heading"><h2 id="notes-title">笔记</h2><button class="icon" data-close aria-label="关闭笔记">${closeIcon}</button></div><label class="sr-only" for="notes-text">本页笔记</label><textarea id="notes-text" rows="10" maxlength="20000"></textarea><button id="print-pages">打印原页与笔记</button></dialog>
<dialog id="sources-dialog"><div class="panel-heading"><h2>来源</h2><button class="icon" data-close aria-label="关闭来源">${closeIcon}</button></div><p>人教版普通高中教科书《地理 必修 第一册》。内页直接使用本地核验 PDF 第2—133页，含印刷页1—124页、扉页、版权页、目录及4张书末留白；文字、插图和版式保持原页。</p><p>书本、纸张、翻页、笔触、立体展开和底栏改编自 <a href="https://github.com/iamtechartist/every-joule-lesson1/tree/48591ddc5f0a22e6eb2a5a41c424a426599061ca" target="_blank" rel="noreferrer">Every Joule · 48591dd</a>。</p><p><a href="https://github.com/TapXWorld/ChinaTextbook/blob/master/高中/地理/人教版-人民教育出版社/普通高中教科书·地理必修%20第一册.pdf" target="_blank" rel="noreferrer">教材 PDF 来源</a>。教材与原项目的权利归原权利人；本地改编记录见交付文档。</p><p>立体解释由独立三维几何构成，在原教材页上方展开。每个模型的条件可在展开后打开“模型说明”。</p></dialog>
<dialog id="figure-dialog" aria-labelledby="figure-dialog-title"><div class="panel-heading"><h2 id="figure-dialog-title"></h2><button class="icon" data-close aria-label="关闭说明">${closeIcon}</button></div><p id="figure-dialog-question"></p><div id="dialog-stops" class="observation-stops" role="group" aria-label="转到仪器部位" hidden></div><p id="figure-dialog-text"></p></dialog>
<dialog id="page-reader" aria-label="原页放大阅读"><header class="reader-toolbar"><button id="reader-prev" class="icon" aria-label="上一页"><svg viewBox="0 0 24 24"><path d="m14 5-7 7 7 7" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button><span id="reader-title"></span><button id="reader-next" class="icon" aria-label="下一页"><svg viewBox="0 0 24 24"><path d="m10 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button><span class="reader-space"></span><button id="reader-smaller" aria-label="缩小原页">−</button><output id="reader-scale">100%</output><button id="reader-larger" aria-label="放大原页">+</button><button id="reader-close" class="icon" aria-label="返回立体书">${closeIcon}</button></header><div id="reader-scroll"><img id="reader-image" alt=""></div></dialog><div id="print-area"></div>`;
const style=document.createElement('style');style.textContent=capsuleCSS;document.head.append(style);
const capsule=createCapsule($('#book-ui'),{
 onContents:()=>toggleContents(),onPrev:()=>navigate((turning?target:spread)-1),onNext:()=>opened?navigate((turning?target:spread)+1):navigate(data.spread||1),
 onWatch:()=>{const f=figuresAt(spread)[0];if(f)showFigure(f)},onPause:()=>togglePlay(),onStill:(value:boolean)=>{data.reduced=value;finishProcessSeek();if(book)book.reduced=value;playing=false;capsule.setStill(value);save();refreshControls()},
 onLeave:()=>toggleTeacher(),teachersHref:'#',hide:['cSound'],
});
const dock=$('.capsule');dock.setAttribute('aria-label','课本控制');
// LiquidGlass caches screen-space rectangles. Invalidate both its rectangle
// and resolution when responsive controls reflow or the viewport moves them.
const invalidateGlass=()=>{capsule.dirty=true;const rect=dock.getBoundingClientRect();document.documentElement.style.setProperty('--book-dock-height',`${Math.ceil(rect.height)}px`);if(book)book.controlInset=Math.max(96,innerHeight-rect.top+22)};
new ResizeObserver(invalidateGlass).observe(dock);
window.addEventListener('resize',invalidateGlass,{passive:true});
dock.insertBefore($('#figure-controls'),$('#cNext'));
$('#scene-view').insertAdjacentHTML('beforebegin','<button id="cSpeed" type="button" aria-label="演示速度：2 倍，点击切换">2×</button>');
$('#scene-view').insertAdjacentHTML('afterend','<button id="scene-orbit" type="button" aria-label="自动环看立体模型" aria-pressed="false" hidden>环看</button>');
$('#cStill').insertAdjacentHTML('beforebegin',`<button id="cRead" class="ic" aria-label="放大阅读原页" title="放大阅读原页"><svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m15.5 15.5 5 5M7.5 10.5h6m-3-3v6" stroke="currentColor" stroke-width="1.5"/></svg></button>`);
$('#cTeach').addEventListener('click',e=>e.preventDefault());
const names:Record<string,string>={cContents:'目录',cPrev:'上一跨页',cNext:'下一跨页',cWatch:'展开插图',cPause:'暂停演示',cStill:'减少动态效果',cTeach:'教师演示'};
for(const[id,name]of Object.entries(names)){$('#'+id).setAttribute('aria-label',name);$('#'+id).title=name}
$('#cPrev').title='上一跨页 · ← / Page Up';$('#cNext').title='下一跨页 · → / Page Down';
const workbench=createWorkbench({onNavigate:navigate});
const study=createStudy(plates,pageUrl,readPage,syncWorkbench,undefined,()=>data.reduced);
const guide=$('.observation-guide');
const guideStops=guide.querySelector<HTMLElement>('.observation-stops')!;
const dialogStops=$('#dialog-stops');
const heading=$('.instrument-heading');
function measureGuide(){
 if(book)book.observationInset=guide.offsetWidth ? heading.getBoundingClientRect().right+22 : 0;
}
new ResizeObserver(measureGuide).observe(heading);
window.addEventListener('resize',measureGuide,{passive:true});
$('#figure-note').insertAdjacentHTML('beforeend','<span class="observe-label">观察</span>');
$('#figure-note').setAttribute('aria-label','观察与模型说明');
function syncWorkbench(){workbench.update({spread,active:active?.id??null,playing,teacher,twoD,reduced:data.reduced,busy:turning||figureBusy});syncRenderingMode()}

function syncRenderingMode(){
 const notice=$('#render-mode-notice');notice.hidden=!twoD;
 notice.dataset.reason=readingReason??'manual';
 const labels:Record<ReadingReason,string>={manual:'可切换为立体书',phone:'适合触屏阅读',webgl:'立体渲染暂不可用',resource:'课本资源未载入',context:'立体视图已暂停',initialization:'立体视图未完成加载'};
 const reason=twoD?labels[readingReason??'manual']:'';
 if($('#render-mode-reason').textContent!==reason)$('#render-mode-reason').textContent=reason;
 const retry=$<HTMLButtonElement>('#retry-3d');retry.disabled=retrying3D||turning||figureBusy;
 retry.textContent=retrying3D?'正在打开…':readingReason&&['webgl','resource','context','initialization'].includes(readingReason)?'重试立体书':'进入立体书';
 $('#mode').textContent=twoD?'立体书':'二维阅读';
}

function readingFailure(error:unknown):ReadingReason{
 renderFailure=error instanceof Error?`${error.name}: ${error.message}`:String(error);
 if(/webgl|creating.*context|graphics context/i.test(renderFailure))return 'webgl';
 if(/decode|source image|image|encodingerror|load|fetch|network/i.test(renderFailure))return 'resource';
 return 'initialization';
}

function fallBackToReading(error:unknown){
 readingReason=readingFailure(error);book?.dispose();book=null;
 // The renderer constructor may append its canvas before throwing, so a
 // failed construction needs to remove children even without a book instance.
 $('#scene').replaceChildren();twoD=true;document.body.classList.add('two-d');$('#scene').hidden=true;
 renderFlat();syncRenderingMode();console.error(error);
}

function bindOriginalPageImages(){
 for(const liner of $('#flat-reader').querySelectorAll<HTMLElement>('.original-page[data-liner]'))mountLeaf(liner,0);
 for(const image of $('#flat-reader').querySelectorAll<HTMLImageElement>('.original-page>img')){
  const article=image.parentElement!,pdf=Number(article.dataset.originalPdf);
  mountLeaf(article,pdf);
  const failed=()=>{
   if(article.querySelector('.page-load-fallback'))return;
   image.hidden=true;
   const placeholder=document.createElement('div');placeholder.className='page-load-fallback';placeholder.setAttribute('role','status');
   const text=document.createElement('p');text.textContent=`教材第 ${printedPage(pdf)} 页暂未载入`;
   const retry=document.createElement('button');retry.type='button';retry.textContent='重新载入原页';
   retry.onclick=()=>{placeholder.remove();image.hidden=false;image.src=`${pageUrl(pdf)}?retry=${Date.now()}`};
   placeholder.append(text,retry);article.append(placeholder);
  };
  image.addEventListener('error',failed);
  image.addEventListener('load',()=>{image.hidden=false;article.querySelector('.page-load-fallback')?.remove()});
  if(image.complete&&!image.naturalWidth)failed();
 }
}

function message(text:string){$('#status').textContent=text;clearTimeout(notifyTimer);notifyTimer=window.setTimeout(()=>$('#status').textContent='',4500)}
function save(){if(teacher)return;data.spread=spread||data.spread;try{localStorage.setItem(KEY,JSON.stringify(data));storage=true}catch{storage=false}$('#storage-state').textContent=storage?'书签和笔记保存在当前浏览器。':'临时会话：关闭后不会保留本次记录。'}
function item(f=active){if(!f)return{phase:0,selection:0};return data.figures[f.id]??(data.figures[f.id]={phase:f.effect==='breeze'?AFTERNOON:f.id==='wind-forces'&&!entryQuery.has('play') ? .6 : 0,selection:f.effect==='soil'?-1:f.id==='wind-forces'?2:0})}
function closeContents(){const panel=$('#contents');if(!panel.hidden&&panel.contains(document.activeElement))$('#cContents').focus({preventScroll:true});panel.hidden=true;workbench.syncContents(false)}
function toggleContents(value=!$('#contents').hidden){$('#contents').hidden=value;workbench.syncContents(!value);if(value)$('#cContents').focus({preventScroll:true})}
function refreshCapsule(){
 const l=pdfAt(spread,'left'),r=pdfAt(spread,'right'),n=spreadPageLabel(spread);
 capsule.setWhere(opened?n:'',opened?sectionAt(r??l??2):TITLE,{canWatch:opened&&figuresAt(spread).length>0,first:spread===0,last:spread===SPREADS});
 capsule.setStill(data.reduced);capsule.caption(active?active.title:null,0,0,!playing);$('#cPause').setAttribute('aria-label',playing?'暂停演示':'继续演示');
 const speedButton=$('#cSpeed'),nextSpeed=PLAYBACK_SPEEDS[(PLAYBACK_SPEEDS.indexOf(data.playbackSpeed)+1)%PLAYBACK_SPEEDS.length];
 speedButton.textContent=`${data.playbackSpeed}×`;speedButton.title=`演示速度：${data.playbackSpeed} 倍 · 点击切换为 ${nextSpeed} 倍`;speedButton.setAttribute('aria-label',speedButton.title);
 document.title=TITLE;document.body.classList.toggle('teacher-mode',teacher);$('#cTeach').setAttribute('aria-pressed',String(teacher));
 $('#cRead').hidden=!opened;$('#cWatch').hidden=!!active||!opened||!figuresAt(spread).length;
 $('#cPause').hidden=!active||!playbackPolicy(active,item().selection,!twoD&&!!book?.hasMuseumExhibit).enabled;capsule.dirty=true;
 $<HTMLInputElement>('#specimen-lighting').checked=data.specimenLighting;
 $<HTMLSelectElement>('#quality').value=data.quality;$<HTMLInputElement>('#reduced').checked=data.reduced;
 $<HTMLButtonElement>('#clear-bookmark').disabled=teacher;$('#clear-bookmark').textContent=teacher?'个人记录在授课中受保护':'清除本书记录';
 syncWorkbench();
}
const coverChime=new CoverChime();
const bindingViewer=createBindingViewer(n=>navigate(n));
function renderFrontispiece(host:HTMLElement){
 const readId=twoD?'flat-open':'cover-read';
 host.innerHTML=`<section class="frontispiece" aria-label="地球现场封面">
   <div class="edition-intro">
     <div class="edition-series"><span class="volume-number">I</span>自然地理${winterSprig}立体教科书</div>
     <h1 class="edition-name" aria-label="${TITLE}">地球现场</h1>
     <p class="edition-subtitle">人教版地理 · 必修第一册</p>
     <p class="edition-description">风本该从高压吹向低压，<br>为什么它有时沿着等压线吹？</p>
     <div class="edition-actions">
       <button class="edition-read" id="${readId}">${data.spread?'继续阅读':'翻开课本'}<span aria-hidden="true"><svg width="31" height="14" viewBox="0 0 31 14" fill="none" stroke="currentColor"><path d="M0 7h29m-6-6 6 6-6 6"/></svg></span></button>
       <button class="edition-plate" aria-label="用三力连杆推演风向">
         <span class="edition-plate-title"><small>第 39 页</small>三力与风向 <b aria-hidden="true">↗</b></span>
       </button>
     </div>
   </div>
   ${twoD?`<div class="winter-plate"><button class="binding-preview" aria-label="翻开桌上的课本">
     <img src="${import.meta.env.BASE_URL}textbook/museum/winter-binding.jpg?v=bound" width="1030" height="718" alt="墨蓝布面精装地理书，旁有黄铜罗盘、分规与圣诞树八音盒">
   </button></div>`:''}
   <button type="button" class="binding-open" aria-haspopup="dialog" aria-controls="binding-viewer">
     <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
       <circle cx="10" cy="10" r="7.5"/><path d="M15.5 15.5L22 22 M6 10H14 M10 6V14"/>
     </svg>装帧细览
   </button>
 </section>`;
 host.querySelector<HTMLButtonElement>('.binding-open')!.onclick=()=>bindingViewer.show();
 const read=()=>navigate(data.spread||1);
 $('#'+readId).onclick=read;
 const preview=host.querySelector<HTMLButtonElement>('.binding-preview');
 if(preview)preview.onclick=read;
 coverChime.attach(host.querySelector<HTMLElement>(twoD?'.winter-plate':'.frontispiece')!);
 host.querySelector<HTMLButtonElement>('.edition-plate')!.onclick=()=>showFigure(figureById('wind-forces')!);
}
function renderFlat(){
 const flat=$('#flat-reader');flat.hidden=opened&&!twoD;
 if(!opened){renderFrontispiece(flat);return}
 if(!twoD){flat.replaceChildren();return}
 const demo=active?`<section class="flat-demonstration" aria-label="${active.title}二维演示"><div class="flat-concept">${flatModelSvg(active,item().phase,item().selection,inspection)}</div></section>`:'';
 flat.innerHTML=demo+`<div class="original-spread">`+(['left','right']as const).map(side=>{const pdf=pdfAt(spread,side);if(!pdf)return '<div aria-hidden="true" class="original-page" data-liner="'+side+'"></div>';const fs=figuresAt(spread).filter(f=>f.pdf===pdf);return`<article class="original-page" data-original-pdf="${pdf}"><img src="${pageUrl(pdf)}" alt="教材原页 ${printedPage(pdf)}" decoding="async" draggable="false">${active?'':fs.map(f=>`<button class="figure-play" data-figure="${f.id}" style="left:${(f.marker?.[0]??f.rect[0]+f.rect[2]) *100}%;top:${(f.marker?.[1]??f.rect[1]+f.rect[3]) *100}%" aria-label="展开${f.title}">${playIcon}</button>`).join('')}</article>`}).join('')+`</div>`;
 bindOriginalPageImages();
 flat.querySelectorAll<HTMLElement>('[data-figure]').forEach(b=>b.onclick=()=>{const f=figuresAt(spread).find(item=>item.id===b.dataset.figure);if(f)showFigure(f)});
}
const flatControlSelector='[data-model-crank],[data-model-selection],[data-model-replay],[data-model-inspection],[data-orrery-control],[data-phase-track]';
function restoreFlatFocus(previous:SVGElement|null,index:number){
 if(!previous)return;
 const controls=[...document.querySelectorAll<SVGElement>('.flat-concept '+flatControlSelector.split(',').join(',.flat-concept '))];
 // Selection alone is not an object identity: a soil layer's rear half and
 // its label intentionally activate the same selection. Keep the operated
 // part after renderFlat replaces the SVG, before the legacy fallback.
 const identity=previous.hasAttribute('data-model-crank')?'data-model-crank':previous.dataset.phaseTrack?'data-phase-track':previous.dataset.orreryControl?'data-orrery-control':previous.dataset.modelInspection!==undefined?'data-model-inspection':previous.dataset.modelSelection!==undefined?'data-model-selection':previous.dataset.modelReplay!==undefined?'data-model-replay':null;
 const sameIdentity=identity?controls.filter(control=>control.getAttribute(identity)===previous.getAttribute(identity)):[];
 const partAttributes=[...previous.attributes].filter(attribute=>/^data-.+-part$/.test(attribute.name));
 const samePart=partAttributes.length?sameIdentity.filter(control=>partAttributes.every(attribute=>control.getAttribute(attribute.name)===attribute.value)):[];
 const same=samePart.includes(controls[index])?controls[index]:samePart[0]??sameIdentity[0];
 (same??controls[index])?.focus({preventScroll:true});
}
function navigate(n:number,request?:number):Promise<void>{
 study.close();
 coverChime.stop();
 if(request===undefined)figureRequest++;else if(request!==figureRequest)return Promise.resolve();
 target=Math.min(SPREADS,Math.max(0,Math.round(n)));closeContents();workbench.closeFolio();
 if(turning)return navigationPromise!;turning=true;playing=false;processSeek=null;hideProcessNote();syncWorkbench();
 navigationPromise=(async()=>{
  try{
   await closeCurrentFigure();
   do{const to=target;if(to!==spread)playPageFlip(data.reduced);if(book&&!twoD)await book.goTo(to);spread=to;opened=spread>0;renderFlat();refreshCapsule();save()}while(spread!==target);
  }catch(e){message('原页暂未加载成功，请再翻一次。');console.error(e)}
  finally{turning=false;navigationPromise=null;updateHotspots();syncWorkbench()}
 })();
 return navigationPromise;
}
async function showFigure(f:Figure){
 if(figureBusy)return;
 if(active?.id===f.id){closeContents();return;}
 const request=++figureRequest,destination=spreadAt(f.pdf);
 const current=()=>request===figureRequest&&spread===destination&&!turning;
 figureBusy=true;closeContents();workbench.closeFolio();syncWorkbench();
 try{
  if(spread!==destination||turning)await navigate(destination,request);
  if(!current())return;
  await closeCurrentFigure();if(!current())return;
  // Seat the instrument at its saved reading until the first hand movement or explicit playback.
  active=f;playing=false;const s=item();
  if(book&&!twoD)await book.openFigure(f,s.phase,s.selection,current);
  if(!current())return;
  syncSceneView(true);
  closeContents();renderFlat();refreshControls();refreshCapsule();updateHotspots();
  if(twoD){positionProcessNote(true);window.scrollTo({top:0,behavior:'instant'})}
 }catch(e){active=null;playing=false;message('这幅图暂时未能展开，原页仍可阅读。');console.error(e)}finally{figureBusy=false;syncWorkbench()}
}
function closeCurrentFigure():Promise<void>{
 if(foldingPromise)return foldingPromise;
 playing=false;processSeek=null;book?.setAutoOrbit(false);syncOrbitControl();hideProcessNote();
 foldingPromise=(async()=>{
  if(book)await book.closeFigure();active=null;inspection='overview';closeInspections();$('#figure-controls').hidden=true;$('#hover-title').textContent='';renderFlat();refreshCapsule();
 })().finally(()=>{foldingPromise=null});
 return foldingPromise;
}
function fold(){figureRequest++;return closeCurrentFigure()}
function refreshSelectionPressed(){
 if(!active)return;
 const s=item(),timeline=processTimeline(active,s.phase,s.selection);
 const condition=$<HTMLSelectElement>('#condition-choice'),selected=String(active.effect==='strata'?Math.min(1,s.selection):s.selection);
 if(condition.value!==selected)condition.value=selected;
 $('#selections').querySelectorAll<HTMLElement>('[data-selection]').forEach(button=>{
  if(button.dataset.processNode!==undefined)return;
  const index=Number(button.dataset.selection);
  const pressed=String((active?.effect==='strata'?Math.min(1,s.selection):s.selection)===index);
  if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
 });
 $('#selections').querySelectorAll<HTMLButtonElement>('[data-evidence-action]').forEach(button=>{
  const action=quakeResponseActions(s.selection,s.phase).find(action=>action.id===button.dataset.evidenceAction);
  if(!action)return;
  button.setAttribute('aria-pressed',String(action.pressed));button.disabled=!action.enabled;
  if(button.textContent!==action.label)button.textContent=action.label;
 });
 $('#figure-controls').querySelectorAll<HTMLElement>('[data-process-node]').forEach(button=>{
  const pressed=String(Number(button.dataset.processNode)===timeline?.activeStop);
  if(button.getAttribute('aria-pressed')!==pressed){
   button.setAttribute('aria-pressed',pressed);
   const rail=button.parentElement;
   if(pressed==='true'&&rail&&['process-stops','selections'].includes(rail.id)&&rail.scrollWidth>rail.clientWidth){
    const start=button.offsetLeft,end=start+button.offsetWidth;
    if(start<rail.scrollLeft||end>rail.scrollLeft+rail.clientWidth)
     rail.scrollTo({left:start-(rail.clientWidth-button.offsetWidth)/2,behavior:data.reduced?'instant':'smooth'});
   }
  }
 });
}
function currentInspectionTargets(){
 if(!active)return [];
 const museumTargets=twoD?undefined:book?.museumInspectionTargets;
 if(museumTargets?.length)return [
  museumTargets.find(part=>part.target==='overview')??{target:'overview',label:'整体视角'},
  ...museumTargets.filter(part=>part.target!=='overview'&&part.showInMenu!==false),
 ];
 return inspectionTargets(active.effect,item().selection);
}
function refreshInspectionButtons(){
 const targets=currentInspectionTargets(),panel=$('#model-inspections');
 const selected=!twoD&&book?.museumInspectionTargets.length?book.museumInspectionTarget:inspection;
 $('#model-inspect').hidden=!targets.length;
 if(!targets.length)closeInspections();
 const buttons=Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-inspection]'));
 if(buttons.length!==targets.length||targets.some(({target,label},i)=>buttons[i]?.dataset.inspection!==target||buttons[i].textContent!==label)){
  panel.replaceChildren(...targets.map(({target,label})=>{
   const button=document.createElement('button');
   button.type='button';button.dataset.inspection=target;button.textContent=label;
   return button;
  }));
 }
 for(const button of panel.querySelectorAll<HTMLButtonElement>('[data-inspection]')){
  const pressed=String(button.dataset.inspection===selected);
  if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
 }
 refreshObservation(selected,targets);
}
function refreshObservation(selected:string,targets:readonly {target:string}[]){
 const lesson=active&&!twoD&&book?.hasMuseumExhibit?instrumentObservations[active.id]:undefined;
 const id=active&&!twoD?active.id:'';
 const field=!!id&&!lesson;
 if(guide.dataset.figure!==id){
  guide.dataset.figure=id;
  guide.hidden=!id;
  guide.querySelector<HTMLElement>('.observation-cue')!.hidden=field;
  if(field)guide.querySelector('.observation-cue')!.textContent='';
  guide.querySelector('.observation-question')!.textContent=lesson?.question??(field?observationQuestion(id):'');
  const stops=lesson?.stops.filter(stop=>targets.some(part=>part.target===stop.target))??[];
  for(const host of [guideStops,dialogStops]){
   host.replaceChildren();
   if(stops.length){
    for(const stop of [{target:'overview',label:'全貌',cue:''},...stops]){
     const button=document.createElement('button');
     button.type='button';button.dataset.observe=stop.target;button.textContent=stop.label;
     if(host===dialogStops&&stop.cue){
      const hint=document.createElement('small');
      hint.textContent=stop.cue;
      button.append(hint);
     }
     host.append(button);
    }
   }
   host.hidden=!stops.length;
  }
 }
 const showPlanet=id==='solar'&&(selected==='overview'||selected.startsWith('planet-'));
 setPlanetPortrait(guide,showPlanet?item().selection:0);
 if(id==='wind-forces')windReading();
 if(!lesson)return;
 const cue=lesson.stops.find(stop=>stop.target===selected)?.cue??lesson.start;
 const text=guide.querySelector('.observation-cue')!;
 if(text.textContent!==cue)text.textContent=cue;
 for(const host of [guideStops,dialogStops]){
  for(const button of host.querySelectorAll<HTMLButtonElement>('[data-observe]')){
   const pressed=String(button.dataset.observe===selected);
   if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
  }
 }
}
for(const host of [guideStops,dialogStops])host.onclick=event=>{
 const button=(event.target as Element).closest<HTMLButtonElement>('[data-observe]');
 if(!button||!active||twoD||!book?.hasMuseumExhibit||turning||figureBusy)return;
 if(host===dialogStops)$<HTMLDialogElement>('#figure-dialog').close();
 const target=button.dataset.observe!;
 if(target==='overview')book.setSceneView('detail');
 const stop=instrumentObservations[active.id]?.stops.find(stop=>stop.target===target);
 interactWithModel({inspection:target,selection:stop?.selection,commit:true});
};
function refreshControls(){
 $('#figure-controls').hidden=!active;
 $('#scene-view').hidden=twoD;
 if(twoD||data.reduced||!active)book?.setAutoOrbit(false);
 syncOrbitControl();
 refreshInspectionButtons();
 if(!active)return;
 const timeline=processTimeline(active,item().phase,item().selection);
 const policy=playbackPolicy(active,item().selection,!twoD&&!!book?.hasMuseumExhibit);
 if(!policy.enabled)playing=false;
 $('#figure-controls').classList.toggle('structure-view',!policy.enabled);
 $('#phase').closest<HTMLElement>('.process-range')!.hidden=!policy.enabled;
 $('#restart').hidden=!policy.enabled;$('#cSpeed').hidden=!policy.enabled;
 const key=`${active.id}-${timeline?.replacesChoices??false}-${timeline?.stops.map(stop=>`${stop.label}:${stop.phase}:${stop.selection??''}`).join('|')??''}`;
 if(choiceKey!==key){
  choiceKey=key;
  const nodes=timeline?.stops.map((stop,i)=>`<button data-process-node="${i}"${stop.selection===undefined?'':` data-selection="${stop.selection}"`} aria-pressed="false" title="定位到${stop.label}">${stop.label}</button>`).join('')??'';
  $('#selections').innerHTML=active.effect==='quake-response-system'
   ?quakeResponseActions(item().selection,item().phase).map(action=>`<button data-evidence-action="${action.id}" aria-pressed="false">${action.label}</button>`).join('')
   :timeline?.replacesChoices?nodes:(active.controls??[]).map((label,i)=>`<button data-selection="${i}" aria-pressed="false">${label}</button>`).join('');
  const compactChoices=!timeline?.replacesChoices&&(active.controls?.length??0)>1;
  $('#figure-controls').classList.toggle('compact-choices',compactChoices);
  $('#compact-selection').hidden=!compactChoices;
  $<HTMLSelectElement>('#condition-choice').innerHTML=compactChoices?(active.effect==='soil'?'<option value="-1">完整土柱</option>':'')+(active.controls??[]).map((label,i)=>`<option value="${i}">${label}</option>`).join(''):'';
  $('#process-stops').innerHTML=timeline&&!timeline.replacesChoices?nodes:'';
  $('#process-stops').hidden=!timeline||timeline.replacesChoices;
  $('#figure-controls').classList.toggle('has-process-stops',!!timeline?.stops.length&&!timeline.replacesChoices);
  $('#process-ticks').innerHTML=timeline?.stops.map(stop=>`<i style="left:${stop.phase*100}%"></i>`).join('')??'';
 }
 refreshSelectionPressed();
 updateProcessInfo();refreshCapsule();
}
function chooseSelection(next:number,keepPhase=false){
 if(!active)return;
 book?.focusSelectedSpecimen();
 const state=item(),selected=Math.max(active.effect==='soil'?-1:0,Math.min(selectionLimit(active),Math.round(next))),previous=state.selection;
 state.selection=selected;
 if(active.id==='solar'&&!twoD&&book?.hasMuseumExhibit&&inspection!=='train'){
  // The name rail and direct clicks on a specimen use the same close-up.
  inspection=selected?'planet-'+(selected-1):'overview';
  book.inspect(inspection);closeInspections();
 }else if(previous!==selected && !(active.effect==='orbit' && inspection==='train')){inspection='overview';book?.inspect(inspection);closeInspections();}
 const stop=active.controlPhases?.[selected];
 if(stop!==undefined){state.phase=stop;playing=false}
 else if(!keepPhase&&restartForSelection(active,previous,selected)){
  state.phase=0;
  playing=playing&&!data.reduced&&playbackPolicy(active,selected,!twoD&&!!book?.hasMuseumExhibit).autoplay;
 }
 if(active.effect==='breeze'){state.phase=selected===0?AFTERNOON:NIGHT;playing=false}
 if(!playbackPolicy(active,selected,!twoD&&!!book?.hasMuseumExhibit).enabled)playing=false;
}
function windReading(){
 const {phase,selection}=item();
 const cue=guide.querySelector<HTMLElement>('.observation-cue')!;
 const angle=(Math.atan(.95*phase)*180/Math.PI).toFixed(1);
 cue.hidden=false;
 cue.textContent=selection===0?'红箭头垂直于等压线，从高压指向低压。气团从静止开始，沿这个方向加速。':
   selection===1?'高空忽略摩擦。红、蓝两力等大反向，合力为零，风沿等压线匀速吹。':
   (selection===2?'北半球向右偏。':'南半球向左偏。')+'推红柄增大摩擦，风速减小，偏向力随之减弱。风与等压线的夹角为 '+angle+'°（示意）。';
}
function updateModel(){if(active){
 if(active.id==='wind-forces'&&!twoD)windReading();
 const s=item(),timeline=processTimeline(active,s.phase,s.selection);
 if(active.effect==='breeze')s.selection=evaluateSeaBreeze({phase:s.phase,contrast:1}).direction<0?1:0;
 else if(timeline?.replacesChoices)s.selection=timeline.stops[timeline.activeStop].selection??s.selection;
 book?.setFigure(s.phase,s.selection);refreshSelectionPressed();updateProcessInfo();
 if(twoD){const holder=document.querySelector('.flat-concept');if(holder){
  const controls=flatControlSelector;
  const focused=holder.contains(document.activeElement)?(document.activeElement as Element).closest<SVGElement>(controls):null;
  const focusIndex=focused?[...holder.querySelectorAll<SVGElement>(controls)].indexOf(focused):-1;
  holder.innerHTML=flatModelSvg(active,s.phase,s.selection,inspection);
  if(focusIndex>=0)restoreFlatFocus(focused,focusIndex);
 }}}}
function hideProcessNote(){ $('#book-stage').classList.remove('keep-process-note'); document.body.classList.remove('has-process-note');$('#process-note').hidden=true;processInfo=null;processKey='';processLayoutKey='';processNoteMeasureKey='';$('#process-note').style.removeProperty('min-height');if(book){book.processNoteInset=0;book.processNoteLeftInset=0}
 const demo=document.querySelector<HTMLElement>('.flat-demonstration');if(demo)for(const property of ['margin-top','scroll-margin-top','--process-svg-max-height'])demo.style.removeProperty(property);
}
function updateProcessInfo(){
 if(!active){hideProcessNote();return}
 const s=item();processInfo=processTimeline(active,s.phase,s.selection);
 const range=$<HTMLInputElement>('#phase');range.value=String(Math.round(s.phase*1000));
 const reading=$('#phase-reading'),percent=Math.round(s.phase*100)+'%';
 if(reading.textContent!==percent)reading.textContent=percent;
 range.style.setProperty('--process-progress',`${s.phase*100}%`);
 range.style.setProperty('--index-angle',`${-120+s.phase*240}deg`);
 const progressLabel=processInfo?.progressLabel??playbackPolicy(active,s.selection,!twoD&&!!book?.hasMuseumExhibit).label;
 if($('label[for="phase"]').textContent!==progressLabel)$('label[for="phase"]').textContent=progressLabel;
 range.setAttribute('aria-label',`拖动${progressLabel}，暂停并回看`);
 const keepNote = active.id === 'breeze';
 $('#book-stage').classList.toggle('keep-process-note', keepNote);
 if(!processInfo||(!twoD&&book?.hasMuseumExhibit&&!keepNote)){hideProcessNote();range.removeAttribute('aria-valuetext');return}
 document.body.classList.add('has-process-note');
 range.setAttribute('aria-valuetext',`${processInfo.stage}，${processInfo.title}，${processInfo.progressLabel??'演示进度'}${Math.round(s.phase*100)}%`);
 if(processKey!==processInfo.key){
  const narrativeChanged=$('#process-stage').textContent!==processInfo.stage||$('#process-text').textContent!==processInfo.text;
  processKey=processInfo.key;$('#process-stage').textContent=processInfo.stage;
  $('#process-count').textContent=processInfo.stops.length ? [processInfo.activeStop+1,processInfo.stops.length].map(n=>String(n).padStart(2,'0')).join(' / ') : '';
  $('#process-title').textContent=processInfo.title;$('#process-text').textContent=processInfo.text;
  // Continuous readouts stay crisp while dragging or playing. Only a new
  // explanation fades in; changing a depth number must not restart the fade.
  if(narrativeChanged&&!data.reduced){const copy=$('#process-note-copy');copy.getAnimations().forEach(animation=>animation.cancel());copy.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:320,easing:'cubic-bezier(.16,1,.3,1)'})}
 }
}
function reserveProcessNoteSpace(){
 if(!active||!processInfo)return;
 const note=$('#process-note'),copy=$('#process-note-copy'),s=item();
 const key=`${processLayoutKey}-${note.dataset.position}-${note.clientWidth}-${processInfo.replacesChoices?'process':s.selection}`;
 if(key===processNoteMeasureKey)return;
 processNoteMeasureKey=key;note.style.removeProperty('min-height');
 // Measure the captions for this process once, in an inert off-screen copy.
 // The reserved space stays constant as the playhead moves. A shorter caption
 // must never reframe the model beneath a student's pointer during a drag.
 const measure=copy.cloneNode(true) as HTMLElement;
 const sources=[copy,...copy.querySelectorAll<HTMLElement>('*')];
 const targets=[measure,...measure.querySelectorAll<HTMLElement>('*')];
 const properties=['font-family','font-size','font-weight','font-style','line-height','letter-spacing','text-wrap','margin','padding','display','box-sizing'];
 sources.forEach((source,i)=>{const style=getComputedStyle(source),target=targets[i];
  target.removeAttribute('id');target.removeAttribute('role');target.removeAttribute('aria-live');
  for(const property of properties)target.style.setProperty(property,style.getPropertyValue(property));
 });
 const width=copy.getBoundingClientRect().width,extra=note.offsetHeight-copy.offsetHeight;
 Object.assign(measure.style,{position:'fixed',left:'-10000px',top:'0',width:`${width}px`,visibility:'hidden',pointerEvents:'none'});
 measure.setAttribute('aria-hidden','true');measure.inert=true;document.body.append(measure);
 try{
  const title=measure.querySelector('h2')!,text=measure.querySelector('p')!;
  const phases=[s.phase,...processInfo.stops.map(stop=>stop.phase),...Array.from({length:65},(_,i)=>i/64)];
  const captions=new Map<string,{title:string;text:string}>();
  for(const phase of phases){const info=processTimeline(active,phase,s.selection);if(info)captions.set(info.key,info)}
  let height=copy.offsetHeight;
  for(const caption of captions.values()){title.textContent=caption.title;text.textContent=caption.text;height=Math.max(height,measure.offsetHeight)}
  note.style.minHeight=`${Math.ceil(extra+height)}px`;
 }finally{measure.remove()}
}
function positionProcessNote(allowOpening=false){
 const note=$('#process-note');
 const keepNote = active?.id === 'breeze';
 if(!active||!processInfo||turning||(figureBusy&&!allowOpening)||!$('#contents').hidden||!$('#folio').hidden||(!twoD&&book?.hasMuseumExhibit&&!keepNote)){note.hidden=true;return}
 const topNote=()=>{note.hidden=false;note.dataset.position='top';note.style.removeProperty('left');note.style.removeProperty('top');reserveProcessNoteSpace();
  const clearance=note.offsetTop+note.offsetHeight+20;
  if(book){book.processNoteInset=twoD?0:Math.max(0,clearance-innerHeight*.06);book.processNoteLeftInset=0}
  if(twoD){const demo=document.querySelector<HTMLElement>('.flat-demonstration');if(demo){
   // The reading-mode note scrolls with the document. Its reserved space
   // belongs to normal page flow; changing a caption never scrolls the book.
   demo.style.marginTop=`${note.offsetHeight+24}px`;
   demo.style.scrollMarginTop=`${clearance}px`;
   demo.style.setProperty('--process-svg-max-height',`${Math.max(180,Math.min(500,dock.getBoundingClientRect().top-clearance-44))}px`);
  }}
 };
 const layoutKey=`${active.id}-${innerWidth}-${innerHeight}-${$('#scene-view').getAttribute('aria-pressed')}`;
 if(layoutKey!==processLayoutKey){note.classList.remove('scrollable-caption');note.style.maxHeight='';processLayoutKey=layoutKey;processBoundsReadyAt=0;if(book)book.processNoteLeftInset=0;note.removeAttribute('data-position')}
 if(twoD||innerWidth<680||note.dataset.position==='top'){topNote();return}
 if((keepNote||!book?.hasMuseumExhibit)&&book?.observationInset){
  const rect=heading.getBoundingClientRect(),y=rect.bottom+12;
  note.hidden=false;note.dataset.position='side';reserveProcessNoteSpace();
  if(y+note.offsetHeight<dock.getBoundingClientRect().top-12){
   note.style.left=`${Math.round(rect.left)}px`;note.style.top=`${Math.round(y)}px`;
   book.processNoteInset=0;book.processNoteLeftInset=0;return;
  }
  // A short desktop keeps the caption in the same column. The reader can scroll
  // a particularly long explanation without covering the specimen or the controls.
  const height=dock.getBoundingClientRect().top-y-12;
  if(height>=100){
   note.style.left=Math.round(rect.left)+'px';note.style.top=Math.round(y)+'px';
   note.style.minHeight='';note.style.maxHeight=height+'px';note.classList.add('scrollable-caption');
   book.processNoteInset=0;book.processNoteLeftInset=0;return;
  }
 }
 const box=book?.processBounds;
 if(!box){note.hidden=true;return}
 if(!processBoundsReadyAt)processBoundsReadyAt=performance.now();
 if(performance.now()-processBoundsReadyAt<550){note.hidden=true;if(book)book.processNoteInset=0;return}
 const width=innerWidth<900?152:innerWidth<1100?184:220,gap=innerWidth<1100?16:24,left=box.left-width-gap,right=box.right+gap;
 const canLeft=left>=12,canRight=right+width<=innerWidth-(innerWidth<900?12:110);
 // A wide model can share a tablet spread with its caption if the
 // observation camera centres it in the remaining column.
 const needsColumn=book?.viewingDetail&&innerWidth>=900&&(book.processNoteLeftInset>0||(!canLeft&&!canRight));
 if(!canLeft&&!canRight&&!needsColumn){topNote();return}
 note.dataset.position='side';note.hidden=false;reserveProcessNoteSpace();
 const x=needsColumn?12:canLeft?Math.min(left,innerWidth*.21):right;
 const bookmark=$('#cContents').getBoundingClientRect();
 const belowBookmark=x<bookmark.right+8&&x+width>bookmark.left-8;
 const minY=Math.max(innerWidth<900?198:112,belowBookmark?bookmark.bottom+12:0);
 const maxY=dock.getBoundingClientRect().top-note.offsetHeight-18;
 if(maxY<minY){topNote();return}
 if(book){book.processNoteInset=0;book.processNoteLeftInset=needsColumn?x+width+gap:0}
 const y=Math.max(minY,Math.min(box.top+box.height*.32,maxY));
 note.style.left=`${Math.round(x)}px`;note.style.top=`${Math.round(y)}px`;
}
function seekProcess(stop:number){
 if(!active)return;
 const s=item(),timeline=processTimeline(active,s.phase,s.selection),node=timeline?.stops[stop];if(!node||!timeline)return;
 playing=false;processSeek=data.reduced?null:{from:s.phase,to:node.phase,elapsed:0,cyclic:timeline.cyclic};
 if(data.reduced){s.phase=node.phase;updateModel();save()}
 refreshCapsule();
}
function finishProcessSeek(){if(processSeek&&active){item().phase=processSeek.to;processSeek=null;updateModel()}}
function interactWithModel(change:import('./textbook-model-input').ModelInputChange){
 if(!active||turning||figureBusy)return;
 const state=item();if(!change.preservePlayback)playing=false;processSeek=null;
 if(change.phase!==undefined){
  const prevPhase=state.phase;
  state.phase=Math.max(0,Math.min(1,change.phase));
  if(!change.foleyHandled&&Math.abs(state.phase-prevPhase)>=0.015)playGearTick(data.reduced);
  if(active.effect==='breeze')state.selection=evaluateSeaBreeze({phase:state.phase,contrast:1}).direction<0?1:0;
 }
 if(change.selection!==undefined){
  if(!change.foleyHandled)playBrassClick(data.reduced);
  const timeline=processTimeline(active,state.phase,state.selection);
  const node=timeline?.replacesChoices?timeline.stops.findIndex(stop=>stop.selection===change.selection):-1;
  // Picking a physical object seeks this same playhead just like its DOM
  // shortcut. Independent conditions and layer selections keep their meaning.
  if(node!==undefined&&node>=0&&change.phase===undefined&&!change.replay&&change.inspection===undefined){seekProcess(node);return}
  chooseSelection(change.selection,change.keepPhase);
 }
 if(change.replay)restartPlayback();
 if(change.inspection!==undefined){
  inspection=change.inspection;book?.inspect(inspection);
 }
 updateModel();refreshControls();refreshCapsule();
 if(change.commit)save();
}
function closeInspections(){
 $('#model-inspections').hidden=true;$('#model-inspect').setAttribute('aria-expanded','false');
}
function togglePlay(){if(!active||figureBusy||!playbackPolicy(active,item().selection,!twoD&&!!book?.hasMuseumExhibit).enabled)return;processSeek=null;if(!playing&&playbackPolicy(active,item().selection,!twoD&&!!book?.hasMuseumExhibit).once&&item().phase>=1){item().phase=0;updateModel()}playing=!playing;refreshCapsule()}
function restartPlayback(){
 if(!active||!playbackPolicy(active,item().selection,!twoD&&!!book?.hasMuseumExhibit).enabled)return;
 processSeek=null;
 item().phase=active.effect==='breeze'?AFTERNOON:0;
 if(active.effect==='breeze'||active.effect==='tide')item().selection=0;
 playing=!data.reduced;
}
function updateHotspots(){
 const host=$('#hotspots');if(!book||book.hasMuseumExhibit||twoD||active||turning){host.replaceChildren();return}
 const regions=book.regions;
 if(host.children.length!==regions.length||regions.some((r,i)=>(host.children[i] as HTMLElement)?.dataset.figure!==r.id)){
  host.innerHTML=regions.map(r=>`<button class="figure-play" data-figure="${r.id}" aria-label="展开${figureById(r.id)!.title}">${playIcon}</button>`).join('');
  host.querySelectorAll<HTMLElement>('button').forEach(b=>b.onclick=()=>{const f=figuresAt(spread).find(item=>item.id===b.dataset.figure);if(f)showFigure(f)});
 }
 for(const r of regions){const el=host.querySelector<HTMLElement>(`[data-figure="${r.id}"]`);if(el){el.style.left=`${r.screenX}px`;el.style.top=`${r.screenY}px`}}
}
async function setMode(value:boolean){
 const mode=++modeRequest;
 const f=active;playing=false;const folding=fold(),request=figureRequest;await folding;
 if(mode!==modeRequest)return;
 if(!value&&book&&!book.contextAvailable){book.dispose();book=null;$('#scene').replaceChildren()}
 twoD=value;if(value)readingReason='manual';document.body.classList.toggle('two-d',twoD);$('#scene').hidden=twoD;syncRenderingMode();
 if(!twoD){
  if(!book)await initBook();if(mode!==modeRequest)return;
  if(navigationPromise)await navigationPromise;if(mode!==modeRequest)return;
  if(book&&!twoD)try{await book.goTo(spread)}catch(error){fallBackToReading(error)}
  if(!twoD){readingReason=null;renderFailure=null}
 }
 if(mode!==modeRequest)return;
 renderFlat();
 // A later page or model request owns the destination. A mode switch may
 // reopen its captured observation only while that request is still current.
 if(f&&request===figureRequest){await showFigure(f);if(mode===modeRequest&&active?.id===f.id)playing=false}
 if(mode!==modeRequest)return;
 closeContents();refreshControls();refreshCapsule();
}
async function toggleTeacher(){
 if(switchingTeacher||figureBusy||turning)return;
 processSeek=null;
 switchingTeacher=true;
 try{
  if(!teacher){save();studentView={spread,figure:active?.id??null};data=structuredClone(student);teacher=true}
  else{
   const restore=studentView;await fold();data=student;teacher=false;if(book)book.reduced=data.reduced;
   await navigate(restore?.spread??student.spread);
   const figure=restore?.figure?figureById(restore.figure):null;if(figure)await showFigure(figure);
   studentView=null;
  }
  playing=false;if(book){book.setAutoOrbit(false);book.reduced=data.reduced;book.setQuality(data.quality);book.specimenLighting=data.specimenLighting}refreshControls();refreshCapsule();updateModel();message(teacher?'教师演示':'已返回个人书签');
 }finally{switchingTeacher=false}
}
let readingPdf=2,readScale=1,readFit:'width'|'page'|'custom'='width';
$('#reader-close').insertAdjacentHTML('beforebegin','<button id="reader-fit" title="适宽 / 整页" aria-label="适宽或整页阅读">适宽</button><button id="reader-locate" title="定位当前立体图对应的原图" aria-label="定位当前立体图对应的教材位置">⌖</button>');
const readerPaper=document.createElement('div');readerPaper.id='reader-paper';
$('#reader-image').before(readerPaper);readerPaper.append($('#reader-image'));
readerPaper.insertAdjacentHTML('beforeend','<div id="reader-anchor" hidden aria-hidden="true"></div>');
function scaleReader(value:number,fit:typeof readFit='custom',anchor?:{x:number;y:number}){
 const scroll=$('#reader-scroll'),img=$<HTMLImageElement>('#reader-image'),before=img.getBoundingClientRect(),view=scroll.getBoundingClientRect();
 const x=anchor?.x??view.left+scroll.clientWidth/2,y=anchor?.y??view.top+scroll.clientHeight/2;
 const u=(x-before.left)/before.width,v=(y-before.top)/before.height;
 readScale=Math.max(.25,Math.min(3,value));readFit=fit;img.style.width=`${960*readScale}px`;
 $('#reader-scale').textContent=`${Math.round(readScale*100)}%`;$('#reader-fit').textContent=fit==='page'?'整页':'适宽';
 $('#reader-fit').setAttribute('aria-label',fit==='width'?'当前适宽，点击显示整页':'适合窗口宽度');
 const after=img.getBoundingClientRect();scroll.scrollLeft+=after.left+u*after.width-x;scroll.scrollTop+=after.top+v*after.height-y;
}
function fitReader(mode:'width'|'page'='width'){
 const scroll=$('#reader-scroll'),img=$<HTMLImageElement>('#reader-image'),style=getComputedStyle(scroll);
 const w=scroll.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
 const h=scroll.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
 const ratio=img.naturalHeight&&img.naturalWidth?img.naturalHeight/img.naturalWidth:858.89801/612.28302;
 scaleReader(Math.min(w/960,mode==='page'?h/(960*ratio):3),mode);scroll.scrollTo(0,0);
}
async function readPage(pdf:number){
 playing=false;processSeek=null;refreshCapsule();readingPdf=Math.min(133,Math.max(2,pdf));
 $('#reader-close').setAttribute('aria-label',study.current?'返回难点图解':'返回立体书');
 const dialog=$<HTMLDialogElement>('#page-reader'),img=$<HTMLImageElement>('#reader-image');
 img.src=pageUrl(readingPdf);img.alt=`教材原页 ${printedPage(readingPdf)}`;
 $('#reader-title').textContent=numberedPage(readingPdf)!==null?`第 ${printedPage(readingPdf)} 页`:printedPage(readingPdf);
 $<HTMLButtonElement>('#reader-prev').disabled=readingPdf===2;$<HTMLButtonElement>('#reader-next').disabled=readingPdf===133;
 $('#reader-anchor').hidden=true;$('#reader-locate').hidden=!active;
 if(!dialog.open)dialog.showModal();await img.decode().catch(()=>message('原页加载失败，请重试。'));
 if(readingPdf!==pdf)return;
 if(readFit!=='custom')fitReader(readFit);else scaleReader(readScale);$('#reader-scroll').scrollTo(0,0);
}
async function initBook(){
  try{book=new TextbookBook($('#scene'));book.coverChime=coverChime;book.reduced=data.reduced;book.setQuality(data.quality);book.specimenLighting=data.specimenLighting;book.onFigure=showFigure;book.onNavigate=navigate;book.onOpen=()=>navigate(data.spread||1);book.onRead=readPage;book.onHover=f=>{$('#hover-title').textContent=active?'':f?.title??''};book.onModelInput=interactWithModel;book.onLost=()=>{modeRequest++;playing=false;processSeek=null;twoD=true;readingReason='context';document.body.classList.add('two-d');$('#scene').hidden=true;renderFlat();refreshControls();refreshCapsule();updateHotspots();save()};
  book.onSceneViewChange=detail=>{syncSceneView(detail);refreshInspectionButtons()};
  invalidateGlass();await book.prepare(data.spread||1);readingReason=null;renderFailure=null;syncRenderingMode();
 }catch(e){fallBackToReading(e)}
}

$('#open-book').onclick=()=>navigate(data.spread||1);$('#close-contents').onclick=()=>toggleContents(true);
$('#contents').querySelectorAll<HTMLElement>('[data-pdf]').forEach(b=>b.onclick=()=>navigate(spreadAt(Number(b.dataset.pdf))));
$('#contents').querySelectorAll<HTMLElement>('[data-spread]').forEach(b=>b.onclick=()=>navigate(Number(b.dataset.spread)));
$('#contents').querySelectorAll<HTMLElement>('[data-figure]').forEach(b=>b.onclick=()=>showFigure(figureById(b.dataset.figure!)!));
$('#page-jump').onsubmit=e=>{e.preventDefault();const page=Number($<HTMLInputElement>('#page-number').value);if(Number.isInteger(page)&&page>=1&&page<=LAST_PRINTED_PAGE)navigate(spreadAt(page+5))};
$('#read-left').onclick=()=>{const pdf=pdfAt(spread,'left');if(pdf)readPage(pdf);toggleContents(true)};$('#read-right').onclick=()=>{const pdf=pdfAt(spread,'right');if(pdf)readPage(pdf);toggleContents(true)};$('#read-whole').onclick=()=>{setSceneView(false);toggleContents(true)};
$('#cRead').onclick=()=>readPage(active?.pdf??pdfAt(spread,'left')??pdfAt(spread,'right')??2);
$('#reader-prev').onclick=()=>readPage(readingPdf-1);$('#reader-next').onclick=()=>readPage(readingPdf+1);
for(const[id,by]of [['reader-smaller',-.15],['reader-larger',.15]]as const)$('#'+id).onclick=()=>scaleReader(readScale+by);
$('#reader-fit').onclick=()=>fitReader(readFit==='width'?'page':'width');
$('#reader-locate').onclick=async()=>{if(!active)return;await readPage(active.pdf);scaleReader(Math.max(1,readScale));
 const img=$('#reader-image'),scroll=$('#reader-scroll'),anchor=$('#reader-anchor'),r=active.rect;
 anchor.hidden=false;anchor.style.cssText=`left:${r[0]*100}%;top:${r[1]*100}%;width:${r[2]*100}%;height:${r[3]*100}%`;
 const imageRect=img.getBoundingClientRect(),view=scroll.getBoundingClientRect();
 scroll.scrollTo({left:scroll.scrollLeft+imageRect.left+(r[0]+r[2]/2)*imageRect.width-view.left-scroll.clientWidth/2,top:scroll.scrollTop+imageRect.top+(r[1]+r[3]/2)*imageRect.height-view.top-scroll.clientHeight/2,behavior:data.reduced?'instant':'smooth'});
};
$('#reader-scroll').addEventListener('dblclick',e=>{e.preventDefault();if(readScale>1.4)fitReader();else scaleReader(Math.max(1.6,readScale*1.7),'custom',{x:e.clientX,y:e.clientY})});
$('#reader-scroll').addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();scaleReader(readScale*Math.exp(-e.deltaY*.002),'custom',{x:e.clientX,y:e.clientY})},{passive:false});
$('#page-reader').addEventListener('keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==='+'||e.key==='='){e.preventDefault();scaleReader(readScale+.15)}
 else if(e.key==='-'){e.preventDefault();scaleReader(readScale-.15)}
 else if(e.key==='0'){e.preventDefault();fitReader()}
 else if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&!(e.target as Element).closest('button')){e.preventDefault();readPage(readingPdf+(e.key==='ArrowRight'?1:-1))}
});
window.addEventListener('resize',()=>{if($<HTMLDialogElement>('#page-reader').open&&readFit!=='custom')fitReader(readFit)});
function closeReader(){ $<HTMLDialogElement>('#page-reader').close();if(!study.current&&spreadAt(readingPdf)!==spread)navigate(spreadAt(readingPdf));}
$('#reader-close').onclick=closeReader;
$('#page-reader').addEventListener('cancel',e=>{e.preventDefault();closeReader()});
$('#flat-reader').addEventListener('dblclick',e=>{const el=(e.target as HTMLElement).closest<HTMLElement>('[data-original-pdf]');if(el)readPage(Number(el.dataset.originalPdf))});
bindDrawingTracks($('#flat-reader'),()=>twoD&&active?item().phase:null,interactWithModel);
bindFlatCranks($('#flat-reader'),()=>twoD&&active?item().phase:null,interactWithModel);
bindOrreryDrawing($('#flat-reader'),()=>twoD&&active?.effect==='orbit'?{...item(),inspection}:null,interactWithModel);
const flatModelAction=(event:Event)=>{
 const controls=flatControlSelector;
 const target=(event.target as Element).closest<SVGElement>(controls);
 if(!target||target.hasAttribute('data-model-crank')||target.dataset.orreryControl||target.dataset.phaseTrack||!twoD||!active)return;
 event.preventDefault();event.stopPropagation();
 const focusIndex=[...document.querySelectorAll<SVGElement>('.flat-concept '+controls.split(',').join(',.flat-concept '))].indexOf(target);
 const nextInspection=target.dataset.modelInspection;
 if(nextInspection!==undefined){
  const rainPacket = ['urban-waterlogging','city-rain-system'].includes(active.effect) && /^packet-(?:[0-9]|1[01])$/.test(nextInspection);
  if(!rainPacket&&!inspectionTargets(active.effect,item().selection).some(option=>option.target===nextInspection))return;
  interactWithModel({inspection:inspection===nextInspection?(target.dataset.modelInspectionToggle??'overview'):nextInspection,commit:true});
  if(event instanceof KeyboardEvent)restoreFlatFocus(target,focusIndex);
  return;
 }
 const selection=target.dataset.modelSelection===undefined?undefined:Number(target.dataset.modelSelection),toggle=Number(target.dataset.modelToggle??selection);
 const replay=target.hasAttribute('data-model-replay');
 const focus=event instanceof KeyboardEvent;
 interactWithModel({selection:selection===undefined?undefined:!replay&&item().selection===selection?toggle:selection,replay,keepPhase:target.hasAttribute('data-keep-phase'),commit:true});
 // The SVG is regenerated from model state. Keep a keyboard reader on the
 // same physical control instead of losing focus to the page after one tap.
 if(focus)restoreFlatFocus(target,focusIndex);
};
// On a touch display the browser may suppress a compatibility click just after
// a drag. Positive-action specimen keys operate on release inside the same key.
let heldSpecimenKey:{id:number;key:Element}|null=null;
let releasedSpecimenKey:{x:number;y:number;at:number}|null=null;
$('#flat-reader').addEventListener('pointerdown',event=>{
 releasedSpecimenKey=null;
 const key=(event.target as Element).closest('[data-specimen-key]');
 if(event.pointerType!=='touch'||!key||heldSpecimenKey)return;
 heldSpecimenKey={id:event.pointerId,key};event.preventDefault();
});
$('#flat-reader').addEventListener('pointerup',event=>{
 const held=heldSpecimenKey;if(held?.id!==event.pointerId)return;
 heldSpecimenKey=null;
 if(document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-specimen-key]')===held.key){
  releasedSpecimenKey={x:event.clientX,y:event.clientY,at:performance.now()};
  flatModelAction(event);
 }
});
$('#flat-reader').addEventListener('pointercancel',event=>{if(heldSpecimenKey?.id===event.pointerId)heldSpecimenKey=null;});
$('#flat-reader').addEventListener('click',event=>{
 // A touch release already operated this control. The compatibility click
 // can hit the opposite face after the SVG rerenders, undoing a toggle.
 const done=releasedSpecimenKey;
 releasedSpecimenKey=null;
 if(done&&event.detail>0&&performance.now()-done.at<800&&Math.hypot(event.clientX-done.x,event.clientY-done.y)<12){
  event.preventDefault();event.stopPropagation();return;
 }
 flatModelAction(event);
});
$('#flat-reader').addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' ')flatModelAction(event)});
$('#mode').onclick=()=>setMode(!twoD);
$('#retry-3d').onclick=async()=>{if(retrying3D||turning||figureBusy)return;retrying3D=true;syncRenderingMode();try{await setMode(false)}finally{retrying3D=false;syncRenderingMode()}};
$('#model-inspect').onclick=()=>{const panel=$('#model-inspections');panel.hidden=!panel.hidden;$('#model-inspect').setAttribute('aria-expanded',String(!panel.hidden))};
$('#model-inspections').onclick=event=>{
 const button=(event.target as Element).closest<HTMLElement>('[data-inspection]');
 if(!button||!active)return;
 const selected=button.dataset.inspection!;
 if(!currentInspectionTargets().some(option=>option.target===selected))return;
 interactWithModel({inspection:selected,commit:true});
 button.focus({preventScroll:true});
};
$('#condition-choice').onchange=()=>{
 if(!active||turning||figureBusy)return;
 processSeek=null;chooseSelection(Number($<HTMLSelectElement>('#condition-choice').value));updateModel();refreshControls();save();
};
$('#figure-controls').addEventListener('click',event=>{
 const button=(event.target as HTMLElement).closest<HTMLElement>('[data-process-node],[data-selection],[data-evidence-action]');if(!button||!active||turning||figureBusy)return;
 playBrassClick(data.reduced);
 if(button.dataset.evidenceAction!==undefined){
  const action=quakeResponseActions(item().selection,item().phase).find(action=>action.id===button.dataset.evidenceAction);
  if(!action?.enabled)return;
  playing=false;processSeek=null;chooseSelection(action.selection);updateModel();refreshControls();save();return;
 }
 if(button.dataset.processNode!==undefined)seekProcess(Number(button.dataset.processNode));
 else{processSeek=null;chooseSelection(Number(button.dataset.selection));updateModel();refreshControls();save()}
});
$('#phase').oninput=()=>{playing=false;processSeek=null;item().phase=Number($<HTMLInputElement>('#phase').value)/1000;playGearTick(data.reduced);updateModel();refreshCapsule()};$('#phase').onchange=save;
$('#cSpeed').onclick=()=>{data.playbackSpeed=PLAYBACK_SPEEDS[(PLAYBACK_SPEEDS.indexOf(data.playbackSpeed)+1)%PLAYBACK_SPEEDS.length];refreshCapsule();save()};
$('#restart').onclick=()=>{restartPlayback();updateModel();refreshControls();refreshCapsule();save()};$('#fold').onclick=fold;
function syncSceneView(detail:boolean){$('#scene-view').setAttribute('aria-pressed',String(detail));$('#scene-view').setAttribute('aria-label',detail?'回到立体书全景':'近看立体场景');$('#scene-view').textContent=detail?'整本':'近看'}
function setSceneView(detail:boolean){if(book)book.setSceneView(detail?'detail':'book');else syncSceneView(detail)}
$('#scene-view').onclick=()=>setSceneView($('#scene-view').getAttribute('aria-pressed')!=='true');
function syncOrbitControl(){
 const control=$<HTMLButtonElement>('#scene-orbit'),pressed=String(!!book?.autoOrbit);
 control.hidden=twoD||data.reduced||!active;
 const disabled=turning||figureBusy||!book?.playbackReady;
 if(control.disabled!==disabled)control.disabled=disabled;
 if(control.getAttribute('aria-pressed')!==pressed)control.setAttribute('aria-pressed',pressed);
}
$('#scene-orbit').onclick=()=>{if(!book||twoD||data.reduced||!active)return;book.setAutoOrbit(!book.autoOrbit);syncOrbitControl()};
const comparePlate=document.createElement('button');
comparePlate.textContent='对照教材图推演';
$('#figure-dialog-text').after(comparePlate);
comparePlate.onclick=()=>{
 if(!active||!plates[active.id])return;
 playing=false;finishProcessSeek();refreshCapsule();
 $<HTMLDialogElement>('#figure-dialog').close();
 study.open(active.id);
};
$('#figure-note').onclick=()=>{
 if(!active)return;
 comparePlate.hidden=!plates[active.id];
 $('#figure-dialog-title').textContent=active.title;
 $('#figure-dialog-question').textContent=observationQuestion(active.id);
 const reasoning=instrumentObservations[active.id]?.start;
 $('#figure-dialog-text').textContent=(reasoning?reasoning+'\n\n':'')+active.note;
 setPlanetPortrait($('#figure-dialog'),active.id==='solar'?item().selection:0);
 $<HTMLDialogElement>('#figure-dialog').showModal();
};
for(const [button,dialog]of [['settings-button','settings-dialog'],['sources-button','sources-dialog']])$('#'+button).onclick=()=>{closeContents();workbench.closeFolio();$<HTMLDialogElement>('#'+dialog).showModal()};
document.querySelectorAll<HTMLElement>('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog')?.close());
$('#notes-button').onclick=()=>{const label=spreadPageLabel(spread);$('#notes-title').textContent=`${label} · ${teacher?'临时笔记':'笔记'}`;$<HTMLTextAreaElement>('#notes-text').value=data.notes[String(spread)]??'';closeContents();workbench.closeFolio();$<HTMLDialogElement>('#notes-dialog').showModal()};
$('#notes-text').oninput=()=>{data.notes[String(spread)]=$<HTMLTextAreaElement>('#notes-text').value;save()};
$('#print-pages').onclick=()=>{
 const area=$('#print-area');area.replaceChildren();for(const side of ['left','right']as const){const pdf=pdfAt(spread,side);if(pdf){const image=document.createElement('img');image.src=pageUrl(pdf);image.alt=`教材原页 ${printedPage(pdf)}`;area.append(image)}}
 const note=document.createElement('p');note.textContent=data.notes[String(spread)]??'';area.append(note);Promise.all([...area.querySelectorAll('img')].map(i=>i.decode())).then(()=>window.print());
};
$<HTMLSelectElement>('#quality').value=data.quality;$('#quality').onchange=()=>{data.quality=$<HTMLSelectElement>('#quality').value;book?.setQuality(data.quality);invalidateGlass();save()};
$<HTMLInputElement>('#reduced').checked=data.reduced;$('#reduced').onchange=()=>{data.reduced=$<HTMLInputElement>('#reduced').checked;finishProcessSeek();if(book)book.reduced=data.reduced;playing=false;refreshControls();refreshCapsule();save()};
$('#specimen-lighting').onchange=()=>{
 data.specimenLighting=$<HTMLInputElement>('#specimen-lighting').checked;
 if(book) book.specimenLighting=data.specimenLighting;
 save();
};
$('#clear-bookmark').onclick=()=>{if(teacher||!confirm('清除这本书的书签、插图进度和笔记？'))return;student=fresh();data=student;try{localStorage.removeItem(KEY)}catch{}navigate(0);message('本书记录已清除。')};
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||document.querySelector('dialog[open]'))return;
 if(e.key==='Escape'&&!$('#contents').hidden){e.preventDefault();toggleContents(true);return}
 if(e.key==='Escape'&&!$('#model-inspections').hidden){e.preventDefault();closeInspections();$('#model-inspect').focus({preventScroll:true});return}
 if(book?.hasMuseumExhibit&&active?.id==='tides'){
   if(e.key.toLowerCase()==='m'){book.toggleMechanism();e.preventDefault();return}
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
     interactWithModel({phase:item().phase+(e.key==='ArrowRight'?1:-1)/48,commit:true});e.preventDefault();return;
   }
 }
 if(book?.hasMuseumExhibit && (e.key==='Escape'||e.key==='Enter')){
   if(e.key==='Enter'&&(e.target as Element).closest('button,input,select,textarea,a,[role="button"]'))return;
   e.preventDefault();
   if(e.key==='Escape'){if(active)void fold();else void book.closeFigure();capsule.dirty=true}
   else setSceneView(!book.viewingDetail);
   return;
 }
 if(e.key==='Escape'){e.preventDefault();if(active)fold();else book?.setZoom(null);return}
 if((e.target as Element).closest('input,textarea,select,button,a,[role="button"],[role="tab"],[contenteditable="true"]'))return;
 if(e.key==='ArrowRight'||e.key==='PageDown'){e.preventDefault();navigate((turning?target:spread)+1)}else if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();navigate((turning?target:spread)-1)}else if(e.key==='Escape'){if(!$('#contents').hidden)toggleContents(true);else if(active)fold();else book?.setZoom(null)}else if(e.key===' '&&active){e.preventDefault();togglePlay()}
});
document.addEventListener('visibilitychange',()=>{hidden=document.hidden;if(hidden){coverChime.stop();playing=false;processSeek=null;save();refreshCapsule()}previous=performance.now()});
document.addEventListener('pointerdown',e=>{if(!$('#contents').hidden&&!(e.target as HTMLElement).closest('#contents,#cContents'))closeContents()});
document.addEventListener('pointerdown',e=>{if(!$('#model-inspections').hidden&&!(e.target as Element).closest('#model-inspections,#model-inspect'))closeInspections()});
window.addEventListener('beforeunload',save);
document.body.classList.toggle('two-d',twoD);$('#scene').hidden=twoD;$('#mode').textContent=twoD?'立体书':'二维阅读';
$('#storage-state').textContent=storage?'书签和笔记保存在当前浏览器。':'临时会话：关闭后不会保留本次记录。';
refreshCapsule();renderFlat();

function animate(now:number){
 const dt=Math.min(.05,Math.max(0,(now-previous)/1000));previous=now;
 if(!hidden){
  if(active&&processSeek&&!figureBusy&&!turning){
   processSeek.elapsed+=dt;const q=processSeek.elapsed/.72;
   item().phase=seekProcessPhase(processSeek.from,processSeek.to,q,processSeek.cyclic);updateModel();
   if(q>=1){processSeek=null;save()}
  }
  if(active&&playing&&!figureBusy&&!turning&&(twoD||book?.playbackReady)){const s=item(),policy=playbackPolicy(active,s.selection,!twoD&&!!book?.hasMuseumExhibit);s.phase=advancePresentationPhase(active.effect,s.selection,s.phase,dt*data.playbackSpeed/(active.effect==='breeze'?120:18),policy.once);if(policy.once&&s.phase===1){playing=false;refreshCapsule();save()}updateModel();if(now-lastSave>5000){lastSave=now;save()}}
  if(book&&!study.current){const draw=!twoD&&!bindingViewer.dialog.open&&!$<HTMLDialogElement>('#page-reader').open;book.running=playing;book.update(dt,draw);syncOrbitControl();if(draw){updateHotspots();if(capsule.dirty){book.setGlass(capsule.rects());capsule.dirty=false}}}
  positionProcessNote();
 }
 requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
const boot=async()=>{
 await readyArt;
 if(!twoD)await initBook();ready=true;document.body.classList.add('ready');
 const figure=figureById(entryQuery.get('figure')??''),requested=entryQuery.get('page');
 if(figure){await navigate(spreadAt(figure.pdf));await showFigure(figure);playing=!study.current&&entryQuery.has('play')&&!data.reduced&&playbackPolicy(figure,item().selection).autoplay;refreshCapsule()}
 else if(requested==='title')await navigate(1);
 else if(entryQuery.has('binding'))bindingViewer.show(entryQuery.get('binding')==='spine'?1:0);
 else if(requested&&Number(requested)>=1&&Number(requested)<=LAST_PRINTED_PAGE){
   await navigate(spreadAt(Number(requested)+5));
   if(!twoD && book && entryQuery.get('workshop')==='standard'){
     try{await book.mountMuseumExhibit(`${import.meta.env.BASE_URL}instruments/workshop-standard.glb`,entryQuery.get('view')==='detail'?'detail':'book')}
     catch(error){message('公共标准件未能载入。');console.error(error)}
   }
 }
};boot();
Object.defineProperty(window,'textbookDiagnostics',{get:()=>({ready,twoD,readingReason,renderFailure,autoOrbit:book?.autoOrbit??false,spread,turning,figureBusy,active:study.current??active?.id??null,playing,playbackSpeed:data.playbackSpeed,teacher,stored:storage,state:active?evaluateFigure(active,item().phase,item().selection):null,process:processInfo?{key:processInfo.key,stage:processInfo.stage,title:processInfo.title,text:processInfo.text,activeStop:processInfo.activeStop,seeking:!!processSeek}:null,render:book?.stats??null,regions:book?.regions??[],pages:['left','right'].map(s=>pdfAt(spread,s as any)),notes:data.notes,originalPageCount:132,sectionCount:contents.flatMap(c=>c.sections).filter(s=>!s.type).length,studyCount:contents.flatMap(c=>c.sections).filter(s=>s.type==='study').length,figureCount:figures.length})});
// Explicit local inspection uses the very same production geometry and motion.
// No inspection object is attached during an ordinary student session.
if(import.meta.env.DEV||entryQuery.has('inspect'))Object.defineProperty(window,'textbookDebug',{get:()=>book,configurable:true});
