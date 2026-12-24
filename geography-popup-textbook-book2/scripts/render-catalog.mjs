/** Rebuild the in-app photographs from real WebGL geometry with the controls out of frame. */
import { chromium } from '@playwright/test';
import { mkdirSync,copyFileSync,statSync,readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url));
if(!/^d:/i.test(root))throw Error('Render to the D: project only');
const out=resolve(root,'_render-temp','review','catalog');
const dest=resolve(root,'public/textbook/museum');
mkdirSync(out,{recursive:true}); mkdirSync(dest,{recursive:true});
process.env.TEMP=process.env.TMP=process.env.TMPDIR=out;
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--ignore-gpu-blocklist','--disk-cache-dir='+out+'/cache']});
try{
  const list = [...readFileSync(resolve(root,'src/book2-studies.ts'),'utf8').matchAll(/study\('([\w-]+)'/g)].map(([,id])=>[id,({'resource-staves':.89,'frozen-road':.13,'turpan':.73,'maritime':.65,'hu-line':1})[id]??.35]);
  const selected=process.argv.slice(2);
  for(const [id,t] of [...list,['service-hexagon',.8],['urban-rate',.49],['rain-calendar',0],['land-feedback',.9],['migration-balance',.3],['land-rent-dial',.228],['industrial-locater',.85],['transport-hub',.5],['sustainability-gears',.72]]){
    if(selected.length&&!selected.includes(id))continue;
    const cover=id==='binding';
    const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
    const url=process.env.REVIEW_BASE_URL||'http://127.0.0.1:4178';
    await page.goto(url+'/?3d'+(cover?'':'&figure='+id));
    await page.waitForFunction(id=>{
      const d=window.textbookDiagnostics;
      return d?.ready&&!d.twoD&&!d.turning&&!d.figureBusy&&(id==='binding'||d.active===id&&d.render?.modelState==='live');
    },id);
    if(!cover)await page.locator('#phase').evaluate((input,v)=>{input.value=v*1000;input.dispatchEvent(new Event('input'))},t);
    await page.addStyleTag({content:'#book-ui,.instrument-heading,#flat-reader,#process-note,#desk-header,#chapter-tabs,.observation-guide,.directory-bookmark{visibility:hidden!important}'});
    await page.evaluate(async()=>{await document.fonts.ready;for(let i=0;i<6;i++)await new Promise(r=>requestAnimationFrame(r))});
    const clip=cover?{x:465,y:119,width:942,height:644}:{x:410,y:141,width:912,height:600};
    const file=resolve(out,id+'.jpg');
    await page.screenshot({path:file,clip,type:'jpeg',quality:93});
    if(statSync(file).size<15000)throw Error('Unexpectedly small '+file);
    if(!/^d:/i.test(file)||statSync(file).size<15000)throw Error('Check output on D:');
    copyFileSync(file,resolve(dest,id+'.jpg'));
    console.log(id,statSync(file).size);
    await page.close();
  }
}finally{await browser.close()}
