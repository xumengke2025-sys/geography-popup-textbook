// Regenerate the flat reader's plate after a production build.
import { chromium } from '@playwright/test';
import { mkdirSync, copyFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('..',import.meta.url));
const out=resolve(root,'_render-temp/review');
if(!/^d:/i.test(out))throw Error('Render on D: only');
mkdirSync(out,{recursive:true});
process.env.TEMP=process.env.TMP=process.env.TMPDIR=out;
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--ignore-gpu-blocklist','--disk-cache-dir='+out+'/cache']});
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1.5,reducedMotion:'reduce'});
  await page.goto((process.env.REVIEW_BASE_URL||'http://127.0.0.1:4178')+'/?3d&inspect');
  await page.waitForFunction(()=>window.textbookDiagnostics?.ready&&!window.textbookDiagnostics.twoD);
  await page.evaluate(async()=>{await document.fonts.ready;for(let n=0;n<6;n++)await new Promise(requestAnimationFrame)});
  const key=await page.locator('.winter-key').boundingBox();
  const clip={x:411,y:128,width:1030,height:718};
  assert.ok(key);
  const x=(key.x+key.width/2-clip.x)/clip.width,y=(key.y+key.height/2-clip.y)/clip.height;
  console.log({key,x,y});
  assert.ok(Math.abs(x-.771)<.037&&Math.abs(y-.79)<.037);
  await page.addStyleTag({content:'#book-ui,#flat-reader,.instrument-heading,#process-note{visibility:hidden!important}'});
  const file=resolve(out,'winter-binding.jpg');
  await page.screenshot({path:file,clip,type:'jpeg',quality:94});
  if(statSync(file).size<30000)throw Error('Unexpectedly small cover');
  copyFileSync(file,resolve(root,'public/textbook/museum/winter-binding.jpg'));
  console.log(file,statSync(file).size);
}finally{await browser.close()}

