import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const out=resolve('_render-temp/review/whole-book'),base='http://127.0.0.1:4176/';
assert.match(out,/^d:/i);
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--ignore-gpu-blocklist','--disk-cache-dir='+out+'/dual-cache']});
try{
 const errors=[];
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
 page.setDefaultTimeout(14000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
 const snap=async label=>page.screenshot({path:resolve(out,'touch-'+label+'.jpg'),type:'jpeg',quality:93});
 await page.goto(base);await page.waitForSelector('#results a');await snap('shelf');
 await page.locator('.volume').last().tap();
 await page.waitForFunction(()=>window.textbookDiagnostics?.ready);
 assert.ok(await page.evaluate(()=>window.textbookDiagnostics.twoD));
 await snap('cover');
 await page.goto(base+'vol-2/?2d&page=84');
 await page.waitForSelector('[data-original-pdf="89"]');
 const marks=page.locator('.original-page[data-original-pdf="89"] [data-figure]');
 assert.equal(await marks.count(),2);await page.locator('.original-page img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));await snap('p84');
 await marks.first().tap();
 await page.waitForFunction(()=>window.textbookDiagnostics.active==='frozen-road');
 const list=await (await fetch(base+'catalog.json')).json();
 for(const f of list[1]){
    await page.locator('#cContents').tap();
    await page.locator('#contents-models').tap();
    await page.getByRole('button',{name:'全部演示 63'}).tap();
    await page.locator('#model-contents [data-figure="'+f.id+'"]').tap();
    await page.waitForFunction(id=>window.textbookDiagnostics.active===id&&!window.textbookDiagnostics.figureBusy,f.id);
    const svg=page.locator('.flat-concept svg').first();
    assert.ok(await svg.isVisible(),f.id);
    await page.locator('#phase').evaluate(el=>{el.value='730';el.dispatchEvent(new Event('input'))});
    const state=await page.evaluate(()=>[document.documentElement.scrollWidth<=innerWidth,document.querySelector('#process-note').innerText,document.querySelector('.flat-concept svg').outerHTML]);
    assert.ok(state[0],f.id);assert.doesNotMatch(state[1]+state[2],/NaN|undefined|Infinity/);
    if(['cold-chain','resource-staves','food-life','frozen-road','hu-line','maritime','queue'].includes(f.id))await snap(f.id);
    console.log('OK',f.id);
 }
 await page.locator('#fold').tap();
 await page.waitForFunction(()=>!window.textbookDiagnostics.active);
 assert.deepEqual(errors,[]);console.log('mobile OK');
}finally{await browser.close()}
