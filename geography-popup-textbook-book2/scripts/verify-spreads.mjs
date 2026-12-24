/** Both volumes use production navigation and the actual textbook camera. */
import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const out=resolve('../_render-temp/review/goldsmith');
if(!/^d:/i.test(out))throw Error('D only');
const v=+process.argv[2],mobile=process.argv.includes('--mobile'),selected=process.argv.filter(s=>s.startsWith('@')).map(s=>s.slice(1));
const dest=resolve(out,(mobile?'touch':'desktop')+'-'+v);
mkdirSync(dest,{recursive:true});
const all=JSON.parse(readFileSync('../_render-temp/review/catalog.json','utf8'))[v-1];
const list=selected.length?all.filter(o=>selected.includes(o.id)):all;
const base=process.env.REVIEW_BASE_URL||'http://127.0.0.1:4176/vol-'+v;
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--ignore-gpu-blocklist','--disk-cache-dir='+dest+'/cache']});
const errors=[],results=[];
try{
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},reducedMotion:'reduce',hasTouch:mobile,isMobile:mobile});
 page.setDefaultTimeout(25000);
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 await page.goto(base+'/?'+(mobile?'2d':'3d')+'&inspect');
 await page.waitForFunction(()=>window.textbookDiagnostics?.ready);
 for(const f of list){
   await page.locator('#cContents').click();await page.locator('#contents-models').click();
   const allButton=page.getByRole('button',{name:'全部演示 63'});
   if(await allButton.count())await allButton.click();
   await page.locator('#model-contents [data-figure="'+f.id+'"]').evaluate(o=>o.click());
   await page.waitForFunction(id=>{
     const d=window.textbookDiagnostics;
     return d.active===id&&!d.turning&&!d.figureBusy&&(d.twoD||!d.render?.modelState||d.render.modelState==='live')
   },f.id);
   const phase=page.locator('#phase');
   const phaseOn=await phase.isVisible();
   const state=async n=>page.evaluate(async({n,phaseOn})=>{
     const input=document.querySelector('#phase');
     if(phaseOn){input.value=n;input.dispatchEvent(new Event('input'))}
     for(let i=0;i<4;i++)await new Promise(requestAnimationFrame);
     const d=window.textbookDiagnostics;
     const svg=document.querySelector('.flat-concept svg');
     const content=document.querySelector('#process-note')?.innerText||'';
     const surfaces=[],audit={bad:0,labels:0,toolbar:0,offstage:0,overlap:0};
     const stepper=document.querySelector('#figure-controls')?.getBoundingClientRect();
     const spots=[];

     if(!d.twoD){
       const b=window.textbookDebug;
       const group=b.museum?.group??b.entry?.pop.group;
       group?.updateWorldMatrix(true,true);
       group?.traverseVisible(o=>{
         if(!o.isMesh)return;
         if(o.userData.ornament)surfaces.push(o.name);
         if(!o.matrixWorld.elements.every(Number.isFinite))audit.bad++;
         if(o.userData.kind!=='text-label'&&!/Plaque.*_text$/i.test(o.name))return;
         o.geometry.computeBoundingBox();
         const box=o.geometry.boundingBox;
         if(!box||box.isEmpty())return;
         const v=o.localToWorld(box.getCenter(o.position.clone())).project(b.camera);
         const u=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2;
         if(!Number.isFinite(u+y))audit.bad++;
         if(u<0||u>innerWidth||y<0||y>innerHeight)audit.offstage++;
         if(stepper&&u>stepper.left&&u<stepper.right&&y>stepper.top&&y<stepper.bottom)audit.toolbar++;
         if(spots.some(([x,z])=>Math.hypot(x-u,z-y)<5))audit.overlap++;
         spots.push([u,y]);audit.labels++;
       });
     }
     return {audit,pages:d.pages,id:d.active,flat:d.twoD,fit:document.documentElement.scrollWidth<=innerWidth,
      syntax:!/NaN|Infinity|undefined/.test(content+(svg?.outerHTML||'')),surfaces:surfaces.length,
      svg:!!svg,phase:+input.value,note:content.slice(-65),triangles:d.render?.triangles};
   },{n,phaseOn});
   const first=await state(0),end=await state(1000);
   const shot=await state(({solar:211,breeze:503,river:970,'service-hexagon':800,turpan:727,'terrace-water':500,'frozen-road':170,'hu-line':1000})[f.id]??380);
   const fault=[];
   shot.phases=[first.audit,shot.audit,end.audit];
   if(shot.phases.some(a=>a.bad||a.offstage||a.toolbar||a.overlap))fault.push('label/transform');
   if(!first.syntax||!shot.syntax||!end.syntax||shot.flat!==mobile||!shot.fit||!(mobile?shot.svg:shot.surfaces>0))fault.push('render');
   if(!shot.pages.includes(f.page+5))fault.push('page');
   if(phaseOn&&first.phase===end.phase)fault.push('stopped');
   if(mobile&&v===2&&f.id==='terrace-water'){
     const line=page.locator('[data-paper-rule]');
     const box=await line.boundingBox();
     if(box){
       await page.touchscreen.tap(box.x+.8*box.width,box.y+.45*box.height);
       if(+(await phase.inputValue())<710)fault.push('paper-input');
     }else fault.push('no ruler');
   }
   await page.screenshot({path:resolve(dest,f.id+'.jpg'),quality:91,type:'jpeg'});
   console.log(f.id,shot.phase,shot.surfaces,fault.join(',')||'OK');
   results.push({...shot,fault});
   writeFileSync(resolve(dest,selected.length?'sample.json':'checks.json'),JSON.stringify({results,errors},null,2));
 }
 const issues=results.filter(o=>o.fault.length);console.log('issues',issues.map(o=>o.id),errors);
 assert.equal(issues.length,0);assert.deepEqual(errors,[]);
}finally{await browser.close()}
