import {chromium} from '@playwright/test';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {mkdirSync,statSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('..',import.meta.url));
const out=resolve(root,'_render-temp/review/whole-book');
if(!/^d:/i.test(out))throw Error('D: required');
mkdirSync(out,{recursive:true});
process.env.TEMP=process.env.TMP=process.env.TMPDIR=out;
const second=root.includes('book2'),url=process.env.REVIEW_BASE_URL||'http://127.0.0.1:'+(second?4178:4177);
const browser=await chromium.launch({channel:'msedge',args:['--ignore-gpu-blocklist','--disk-cache-dir='+out+'/cache-check']});
const errors=[];
try{
  for(const [mode,mobile] of [['3d',false],['2d',true],['2d',false]]){
    const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
    page.setDefaultTimeout(15000);
    await page.goto(url+'/?'+mode+'&inspect');
    await page.waitForFunction(()=>window.textbookDiagnostics?.ready);
    assert.equal(await page.evaluate(()=>window.textbookDiagnostics.twoD),mode==='2d');
    const shot=async name=>{
      await page.evaluate(async()=>{
        await document.fonts.ready;
        await Promise.all([...document.querySelectorAll('#flat-reader img,#binding-viewer img,#folio img')].map(im=>im.decode()));
        for(let i=0;i<4;i++)await new Promise(requestAnimationFrame);
      });
      const file=resolve(out,(mobile?'mobile':mode)+'-'+name+'.jpg');
      await page.screenshot({path:file,type:'jpeg',quality:95});
      if(statSync(file).size<12000)throw Error('Empty screen: '+name);
    };
    await shot('cover');
    await page.locator('.binding-open').click();
    const tabs=page.locator('#binding-viewer [role=group] button');
    for(const [j,label] of ['case','spine','title','pages'].entries()){
      await tabs.nth(j).click();
      await shot(label);
      const fills=await tabs.evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).backgroundColor));
      assert.notEqual(fills[j],fills[(j+1)%4],'current tab must be distinct');
      const info=await page.locator('.binding-window').evaluate(el=>[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
      assert.ok(info.every(d=>d<3),'Clipped plate '+JSON.stringify([mode,mobile,j,info]));
      await page.locator('.binding-scale').click();
      assert.ok(await page.locator('.binding-window').evaluate(el=>el.scrollWidth>el.clientWidth+100||el.scrollHeight>el.clientHeight+100));
      await page.locator('.binding-scale').click();
    }
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('#binding-viewer').isHidden());
    await page.locator('#folio-toggle').click();await shot('folio');
    await page.locator('[data-folio-spread="1"]').click();
    await page.waitForFunction(()=>window.textbookDiagnostics.spread===1&&!window.textbookDiagnostics.turning);
    await shot('fly');
    await page.locator('#cPrev').click();
    await page.waitForFunction(()=>window.textbookDiagnostics.spread===0&&!window.textbookDiagnostics.turning);
    await page.locator('.binding-open').click();await tabs.nth(3).click();await page.locator('.binding-read').click();
    await page.waitForFunction(n=>window.textbookDiagnostics.spread===n&&!window.textbookDiagnostics.turning,second?23:4);
    await shot('paper');
    if(mode==='2d'&&!mobile){
      for(const width of [760,790,920,1050,1440]){
        await page.setViewportSize({width,height:900});
        const overlap=await page.evaluate(()=>{
          const rect=s=>document.querySelector(s).getBoundingClientRect();
          const a=rect('#render-mode-notice');
          return Math.max(0,rect('.desk-title').right-a.left,a.right-rect('.desk-tools').left);
        });
        assert.equal(overlap,0,'toolbar overlap at '+width);
      }
      const stats=await page.evaluate(async()=>{
        const all=new Set(), thumbs=new Set();
        const tick=()=>new Promise(requestAnimationFrame);
        const button=document.querySelector('#folio-toggle');
        for(let i=1;i<=67;i++){
          button.click();
          const range=document.querySelector('#folio-range');range.value=String(i);range.dispatchEvent(new Event('input'));
          const preview=document.querySelector('[data-preview=true]');
          if(preview.querySelectorAll('.leaf-ground').length!==2)throw Error('Missing miniature '+i);
          for(const im of preview.querySelectorAll('img')){await im.decode();thumbs.add(im.src)}
          if(i!==window.textbookDiagnostics.spread){
            preview.click();await tick();
            if(window.textbookDiagnostics.spread!==i)throw Error('Bad spread '+i);
          }else button.click();
          const sheets=document.querySelectorAll('.original-spread .original-page');
          if(sheets.length!==2)throw Error('Missing paper '+i);
          for(const leaf of sheets){
            const canvas=leaf.querySelector('canvas.leaf-ground');
            if(canvas.width!==1140||canvas.height!==1500)throw Error('Bad canvas '+i);
            const im=leaf.querySelector('img');
            if(!im){if(!leaf.dataset.liner)throw Error('Missing original '+i);continue}
            await im.decode();
            const r=im.getBoundingClientRect(),b=leaf.getBoundingClientRect();
            if(!r.width||r.x<b.x||r.y<b.y||r.right>b.right+1||r.bottom>b.bottom+1)throw Error('Cut original '+i);
            if(!im.src.includes(String(leaf.dataset.originalPdf).padStart(3,'0')))throw Error('Wrong page '+i);
            all.add(im.src);
          }
        }
        return [all.size,thumbs.size];
      });
      console.log('Original pages and thumbnails',stats);assert.deepEqual(stats,[132,132]);await shot('back-liner');
    }
    if(mode==='3d'){
      const visit=async n=>{
        await page.locator('#folio-toggle').click();
        await page.locator('#folio-page').fill(String(n));await page.locator('#folio-jump button').click();
        await page.waitForFunction(i=>window.textbookDiagnostics.spread===i&&!window.textbookDiagnostics.turning,Math.ceil((n+5)/2));
      };
      for(const n of (second?[10,57,123]:[27,39,57,123])){
        await visit(n);await shot('page-'+n);
      }
      await visit(second?41:39);
      const exhibit=second?'service-hexagon':'wind-forces';
      await page.locator('#hotspots [data-figure="'+exhibit+'"]').click();
      await page.waitForFunction(()=>window.textbookDiagnostics.active&&!window.textbookDiagnostics.figureBusy);
      assert.equal(await page.evaluate(()=>window.textbookDiagnostics.active),exhibit);
      await shot('model');console.log('Exhibit',await page.evaluate(()=>window.textbookDiagnostics.active));
    }
    await page.close();console.log(mode,mobile?'mobile':'desktop','OK');
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}

