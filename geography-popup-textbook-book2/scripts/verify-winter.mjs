import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const out=resolve('_render-temp/review');
if(!/^d:/i.test(out))throw Error(out);
mkdirSync(out,{recursive:true});
process.env.TEMP=process.env.TMP=process.env.TMPDIR=out;
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--ignore-gpu-blocklist','--disk-cache-dir='+out+'/cache-winter']});
const url=process.env.REVIEW_BASE_URL||'http://127.0.0.1:4178';
const errors=[];
try{
  for(const [mode,mobile,quiet] of [['3d',false,false],['3d',true,true],['2d',true,false]]){
    const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},
      isMobile:mobile,hasTouch:mobile,reducedMotion:quiet?'reduce':'no-preference'});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
    // Sample the actual rendered Web Audio graph, without changing its gain.
    await page.addInitScript(()=>{
      const connect=AudioNode.prototype.connect;
      window.signalPeak=0;
      AudioNode.prototype.connect=function(dst,...rest){
        if(dst===this.context.destination){
          const meter=this.context.createAnalyser();
          const a=new Float32Array(meter.fftSize);
          connect.call(this,meter);
          const interval=setInterval(()=>{
            meter.getFloatTimeDomainData(a);
            window.signalPeak=Math.max(window.signalPeak,Math.max(...a));
          },30);
          setTimeout(()=>clearInterval(interval),5000);
        }
        return connect.call(this,dst,...rest);
      };
    });
    await page.goto(url+'/?'+mode+'&inspect');
    await page.waitForFunction(()=>window.textbookDiagnostics?.ready);
    const key=page.locator('.winter-key');
    await key.waitFor({state:'visible'});
    if(mode==='2d')await page.locator('.binding-preview img').evaluate(el=>el.decode());
    const base=await key.boundingBox();
    const hit=await page.evaluate(()=>{const b=document.querySelector('.winter-key').getBoundingClientRect();return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2).closest('.winter-key')!==null});
    assert.ok(hit);
    assert.ok(base.width>=44 && base.height>=44);
    assert.equal(await page.evaluate(()=>window.signalPeak),0);
    if(mobile)await key.tap();else await key.click();
    await page.waitForFunction(()=>document.querySelector('.winter-key.wound'));
    await page.waitForTimeout(620);
    const peak=await page.evaluate(()=>window.signalPeak);
    assert.ok(peak>.001&&peak<.65,'no valid bell signal '+peak);
    if(mode==='3d'){
      const angle=await page.evaluate(()=>window.textbookDebug.scene.getObjectByName('珐琅云杉').rotation.y);
      assert.ok(quiet ? angle===0 : angle>0);
    }
    await page.screenshot({path:out+'/winter-'+mode+'-'+(mobile?'small':'wide')+'.png'});
    console.log(mode,mobile?'mobile':'desktop',quiet?'reduced':'motion','signal',peak,'key',base);
    if(mobile){
      await key.tap();
      assert.equal(await page.locator('.winter-key.wound').count(),0);
    }else{
      await page.waitForFunction(()=>!document.querySelector('.winter-key.wound'),null,{timeout:6000});
      await key.press('Enter');
      assert.equal(await page.locator('.winter-key.wound').count(),1);
    }
    await page.locator('.edition-read').click();
    await page.waitForFunction(()=>window.textbookDiagnostics.spread>0&&!window.textbookDiagnostics.turning,null,{timeout:20000});
    assert.equal(await page.locator('.winter-key.wound').count(),0);
    if(mode==='3d'){
      // In reduced motion the book position changes synchronously. Check the
      // resulting visible scene once the renderer has drawn the new spread.
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
      assert.equal(await page.evaluate(()=>window.textbookDebug.scene.getObjectByName('冬夜 · 子午圈八音盒').visible),false);
    }
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Cover, touch, keyboard, Web Audio, reduced motion, return to pages: OK');
}finally{await browser.close()}
