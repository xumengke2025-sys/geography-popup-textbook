import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const out=resolve('_render-temp/review/whole-book'),base='http://127.0.0.1:4176/';
assert.match(out,/^d:/i);
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--ignore-gpu-blocklist','--disk-cache-dir='+out+'/dual-cache']});
try{
 const errors=[];
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 page.setDefaultTimeout(22000);
 const shot=async label=>{await page.evaluate(async()=>{await document.fonts.ready;for(let i=0;i<6;i++)await new Promise(requestAnimationFrame)});await page.screenshot({path:resolve(out,'dual-'+label+'.jpg'),type:'jpeg',quality:92})};
 const live=async id=>page.waitForFunction(id=>{const d=window.textbookDiagnostics;return d?.active===id&&!d.figureBusy&&!d.turning&&!d.twoD&&(!d.render?.modelState||d.render.modelState==='live')},id);
 await page.goto(base);
 await page.waitForSelector('#results a');
 assert.equal(await page.locator('#results a').count(),33);
 await shot('shelf');
 await page.locator('button[data-filter="3"]').click();
 assert.equal(await page.locator('#results a').count(),126);
 await page.fill('#query','海陆间');
 await page.locator('a[href*="figure=breeze"]').click();
 await live('breeze');await shot('breeze');
 await page.locator('.return-to-shelf').click();
 await page.fill('#query','短板');
 await page.locator('a[href*="figure=resource-staves"]').click();
 await live('resource-staves');
 await shot('staves');
 await page.goto(base+'vol-2/?3d&page=16&inspect');
 await page.locator('#hotspots [data-figure="land-feedback"]').click();
 await live('land-feedback');
 assert.equal(await page.evaluate(()=>window.textbookDiagnostics.spread),11);
 console.log('shelf / volume 1 / search / volume 2 / retained p.16 OK');
 const contents=async()=>{
   await page.locator('#cContents').click();
   await page.locator('#contents-models').click();
   await page.getByRole('button',{name:'全部演示 63'}).click();
 };
 const res=await (await fetch(base+'catalog.json')).json();
 const ids=res[1].filter(f=>!['land-feedback','migration-balance','land-rent-dial','urban-rate','rain-calendar','transport-hub','sustainability-gears','industrial-locater','service-hexagon'].includes(f.id));
 for(const {id,page:n} of ids){
   await contents();
   await page.locator('#model-contents [data-figure="'+id+'"]').click();
   await live(id);
   const update=async phase=>{
     await page.locator('#phase').evaluate((input,v)=>{input.value=String(v);input.dispatchEvent(new Event('input'))},phase);
     await page.waitForFunction(v=>Math.abs(window.textbookDiagnostics.render.geometry.phase-v/1000)<.005,phase);
     return await page.evaluate(()=>{const d=window.textbookDiagnostics;return [d.spread,d.render.geometry.study,d.render.geometry.values,d.render.geometry.apparatus]});
   };
   const a=await update(100),b=await update(850);
   assert.equal(a[0],Math.ceil((n+5)/2));assert.equal(a[1],id);assert.notDeepEqual(a[2],b[2]);
   if(['frozen-road','land-screen','maritime','turpan','factory-load','population-change'].includes(id))await shot(id);
   await page.locator('#cRead').click();
   const src=await page.locator('#reader-image').evaluate(async img=>{await img.decode();return img.src.split('/').pop()});
   assert.equal(src,'page-'+String(n+5).padStart(3,'0')+'.jpg');
   await page.locator('#reader-close').click();await live(id);
   console.log('OK',id,src,b[3]);
 }
 assert.equal(ids.length,54);
 console.log('errors',errors);assert.deepEqual(errors,[]);
}finally{await browser.close()}

