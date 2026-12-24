import { chromium } from '@playwright/test';
import {resolve} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const out=resolve('../_render-temp/review/goldsmith');
assert.match(out,/^D:/i);
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--disk-cache-dir='+out+'/album-cache']});
try{
  const page=await browser.newPage({viewport:{width:1400,height:980}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(resolve('../双册实机图册.html')).href);
  for(const [tab,count] of [['sample',6],['scene',126],['compare',126],['phone',126]]){
    await page.locator('[data-mode='+tab+']').click();
    assert.equal(await page.locator('article').count(),count);
    const total=await page.evaluate(async()=>{
      const list=[...document.images];
      for(const i of list)i.loading='eager';
      await Promise.all(list.map(i=>i.decode()));
      return list.length;
    });
    console.log(tab,total);
    if(tab==='sample')await page.screenshot({path:resolve(out,'album.jpg'),type:'jpeg',quality:92});
  }
  await page.fill('input','吐鲁番');assert.equal(await page.locator('article').count(),1);
  const local='http://127.0.0.1:4176/';
  await page.route('**/*',r=>{
    if(r.request().url().startsWith(local))return r.continue();
    errors.push(r.request().url());return r.abort();
  });
  page.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.url())});
  await page.goto(local);
  await page.locator('[data-filter="3"]').click();
  assert.equal(await page.locator('#results a').count(),126);
  await page.evaluate(()=>Promise.all([...document.images].map(i=>{i.loading='eager';return i.decode()})));
  for(const id of ['solar','terrace-water']){
    await page.locator('a[href$="figure='+id+'"]').click();
    await page.waitForFunction(id=>window.textbookDiagnostics?.active===id&&!window.textbookDiagnostics.figureBusy,id);
    await page.locator('#cRead').click();
    await page.locator('#reader-image').evaluate(i=>i.decode());
    await page.locator('#reader-close').click();
    await page.locator('.return-to-shelf').click();
    await page.locator('[data-filter="3"]').click();
  }
  assert.deepEqual(errors,[]);
  const stats=[];
  for(const v of [1,2])for(const layout of ['desktop','touch']){
    const {results,errors}=JSON.parse(readFileSync(resolve(out,layout+'-'+v+'/checks.json'),'utf8'));
    assert.equal(new Set(results.map(o=>o.id)).size,63);
    assert.deepEqual(results.flatMap(o=>o.fault),[]);assert.deepEqual(errors,[]);
    stats.push({v,layout,scenes:results.length,labels:results.reduce((n,x)=>n+x.audit.labels,0)});
  }
  const drag=JSON.parse(readFileSync('_render-temp/review/whole-book/goldsmith/picked.json','utf8'));
  assert.equal(drag.checked.length,54);assert.deepEqual(drag.failed,[]);
  const summary={stats,handled:drag.checked.length,forms:new Set(drag.checked.map(o=>o.snapshots[0].form)).size,errors};
  console.log(summary);
  writeFileSync(resolve(out,'summary.json'),JSON.stringify(summary,null,2));
}finally{await browser.close()}
