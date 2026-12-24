import {readFileSync,writeFileSync,statSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url));
if(!/^d:/i.test(root))throw Error('D only');
const load=p=>JSON.parse(readFileSync(resolve(root,p),'utf8'));
const dest='_render-temp/review/goldsmith';
const books=load('地球现场_双册离线版/dist/catalog.json');
const focus=['solar','breeze','river','terrace-water','service-hexagon','turpan'];
const rows=[];
for(const [i,book] of books.entries()){
 const v=i+1,project='geography-popup-textbook-'+(i?'book2':'main');
 const folder=project+'/_render-temp/review/whole-book/before-goldsmith/';
 for(const mode of ['desktop','touch']){
   const log=load(dest+'/'+mode+'-'+v+'/checks.json');
   assert.deepEqual(log.errors,[]);assert.equal(log.results.length,63);
   assert.ok(log.results.every(o=>!o.fault.length));
 }
 for(const f of book){
   const scene=dest+'/desktop-'+v+'/'+f.id+'.jpg',phone=dest+'/touch-'+v+'/'+f.id+'.jpg';
   const after='地球现场_双册离线版/dist/'+f.art,before=folder+f.art.split('/').slice(-2).join('/');
   for(const path of [scene,phone,after])assert.ok(statSync(resolve(root,path)).size>1024);
   const old=existsSync(resolve(root,before))?before:null;
   if(focus.includes(f.id))assert.ok(old);
   rows.push({...f,scene,phone,before:old,after,v,link:'http://127.0.0.1:4176/vol-'+v+'/?3d&figure='+f.id});
 }
}
const head=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>地球现场 · 双册实机图册</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#13292c;color:#f8edce;font:16px/1.6 SimSun,serif}
main{width:min(1540px,95%);margin:auto;padding:30px 0}
header{text-align:center;border:1px solid #a18352;outline:1px solid #795f39;outline-offset:-6px;padding:18px}
h1{font-size:clamp(28px,3.1vw,46px);margin:0;letter-spacing:.13em;font-weight:500}
em,small,a,button,input,select{font:inherit;color:#e7c88d}
a{text-underline-offset:4px}
nav{display:flex;gap:9px;margin:18px auto;align-items:center;flex-wrap:wrap}
nav input{width:min(280px,95vw);margin-left:auto}
input,select,button{border:1px solid #967846;background:#172f32;padding:7px 12px;cursor:pointer}
button[aria-pressed=true],button:hover{background:#efd9ac;color:#452f16}
section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}
article{min-width:0;border-top:1px solid #c8a26d;padding-top:12px}
article h2{font-size:21px;font-weight:400;margin:0 0 6px}
p{font-family:system-ui,sans-serif;color:#d9d7c7;font-size:15px;margin:6px 0}
figure{margin:9px 0;display:flex;gap:2%;align-items:center}
figure a{width:49%;text-decoration:none;display:block}
img{width:100%;display:block;cursor:zoom-in;height:auto;object-fit:contain;background:#eadabe}
figure img{aspect-ratio:1.55}article>a{display:block}article>a img{aspect-ratio:1.6}
.touch{grid-template-columns:repeat(auto-fill,minmax(277px,1fr))}.touch article>a img{aspect-ratio:390/844}
footer{margin-top:10px;display:flex;justify-content:space-between}
@media(max-width:880px){section{grid-template-columns:1fr}nav input{margin:0}article h2{font-size:18px}}
</style><main><header><em>普通高中地理　·　必修一　与　必修二</em><h1>地球现场　实机图册</h1>
<p>11 章　·　126 个问题　·　桌面三维与手机二维</p>
<p>点图片可放大。打开交互课本前，请先在 D 盘双册离线版中启动「打开地球现场.cmd」。</p></header>
<nav><button data-mode="sample" aria-pressed="true">六件代表作</button><button data-mode="scene">全册三维</button><button data-mode="phone">手机二维</button><button data-mode="compare">改造前后</button>
<select aria-label="册别"><option value="">两册</option><option value="1">必修一</option><option value="2">必修二</option></select>
<input type="search" placeholder="搜索知识点、图号或章名" aria-label="搜索实机图"><output></output></nav><section></section></main>
<script>
const rows=${JSON.stringify(rows).replaceAll('<','\\u003c')},focus=${JSON.stringify(focus)};
const el=s=>document.querySelector(s),grid=el('section'),search=el('input'),volume=el('select');
let mode='sample';
function render(){
 const sample=mode==='sample';
 const items=(sample?focus.map(id=>rows.find(o=>o.id===id)):rows).filter(o=>(!volume.value||Number(volume.value)===o.v)&&(!search.value||[o.title,o.chapter,o.question,o.section,o.id].join('').includes(search.value)));
 el('output').textContent=items.length+' 项';
 grid.className=mode==='phone'?'touch':'';
 document.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(mode===b.dataset.mode)));
 grid.replaceChildren(...items.map(o=>{
   const card=document.createElement('article');
   const add=(tag,t,parent=card)=>{const e=document.createElement(tag);e.textContent=t;parent.append(e);return e};
   const picture=(src,label,parent=card)=>{const a=add('a','',parent);a.href=src;a.target='_blank';const img=add('img','',a);img.loading='lazy';img.src=src;img.alt=o.title+label;if(label)add('small',label,a)};
   add('small',(o.v===1?'必修一':'必修二')+'　·　'+o.chapter+'　·　教材第 '+o.page+' 页');
   add('h2',o.title);add('p',o.question);
   if(mode!=='compare')picture(mode==='phone'?o.phone:o.scene,'');
   if((mode==='compare'||sample)&&o.before){const pair=add('figure','');picture(o.before,'原版',pair);picture(o.after,'本次改造',pair)}
   const footer=add('footer','');add('a','三维实机 ↗',footer).href=o.scene;add('a','手机二维 ↗',footer).href=o.phone;add('a','打开交互课本 ↗',footer).href=o.link;
   return card;
 }));
}
document.querySelectorAll('button').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;render()});
volume.onchange=render;search.oninput=()=>{if(search.value&&mode==='sample')mode='scene';render()};render();
</script></html>`;
writeFileSync(resolve(root,'双册实机图册.html'),head);
console.log('Desktop / touch',rows.length,'pairs. Before / after',rows.filter(o=>o.before).length);

