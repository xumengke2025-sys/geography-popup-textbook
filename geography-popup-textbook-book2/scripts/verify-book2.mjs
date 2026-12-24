/** Run against a local production preview. Wait for the instrument, not just the book. */
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = process.env.REVIEW_BASE_URL || 'http://127.0.0.1:4178';
const out = resolve(fileURLToPath(new URL('..',import.meta.url)), '_render-temp/review/verified');
if (!/^D:/i.test(out)) throw Error('Use the D: project folder');
mkdirSync(out,{recursive:true});
process.env.TEMP = process.env.TMP = process.env.TMPDIR = out;
const browser = await chromium.launch({channel:'msedge',headless:true,
  args:['--ignore-gpu-blocklist','--disk-cache-dir='+out+'/cache']});
const examples = [
  ['service-hexagon',3,'cell',3],
  ['urban-rate',null,'probes',1],
  ['rain-calendar',0,'summer',2],
  ['land-feedback',1,'grain',1],
  ['migration-balance',1,'push',1],
  ['land-rent-dial',2,'rails',2],
  ['industrial-locater',2,'pulleys',2],
  ['transport-hub',1,'rail',1],
  ['sustainability-gears',1,'ecology',2],
];
const errors = [], results = [];
const report = msg => { results.push(msg); console.log(msg); };
async function render(id, mobile, test) {
  const label = (mobile?'flat-':'scene-') + (id || 'cover');
  const page = await browser.newPage({
    viewport:mobile?{width:390,height:844}:{width:1440,height:900},
    hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',
  });
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push([label,e.message]));
  page.on('response',r=>{ if (r.status()>=400) errors.push([label,r.status(),r.url()]); });
  try {
    await page.goto(base+'/?'+(mobile?'2d':'3d')+'&inspect'+(id?'&figure='+id:''));
    await page.waitForFunction(({id,mobile})=>{
      const d=window.textbookDiagnostics;
      return d?.ready && d.twoD===mobile && !d.turning && !d.figureBusy &&
        (!id || (d.active===id && (mobile || d.render?.modelState==='live' && d.render?.geometry?.unfoldProgress===1)));
    },{id,mobile},{timeout:35000});
    await page.evaluate(async()=>{ await document.fonts.ready; for(let i=0;i<4;i++)await new Promise(requestAnimationFrame); });
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), true);
    await test(page,label);
  } catch (e) {
    errors.push([label,e.message]);
    console.error(label,e.message.slice(0,400));
    await page.screenshot({path:resolve(out,'error-'+label+'.png')}).catch(()=>{});
  } finally { await page.close(); }
}
const capture = async (page,label) => {
  await page.evaluate(async()=>{for(let i=0;i<4;i++)await new Promise(requestAnimationFrame)});
  await page.screenshot({path:resolve(out,label+'.png')});
};
const waitForSelection = (page,i) => page.waitForFunction(index=>
  document.querySelector('#selections [data-selection="'+index+'"]')?.getAttribute('aria-pressed')==='true' ||
  document.querySelector('#compact-selection:not([hidden]) select')?.value===String(index),i);
// Project actual visible mesh centres for real pointer input. Do not dispatch a model update.
async function point(page,kind,index){
  return page.evaluate(({kind,index})=>{
    const book=window.textbookDebug, rect=book.renderer.domElement.getBoundingClientRect();
    for(const m of book.entry.art.geometry.meshes){
      const input=m.userData.modelInput;
      if(input?.kind!==kind || input.selection!==index||input.label.startsWith('沿槽'))continue;
      m.geometry.computeBoundingSphere();
      const v=m.localToWorld(m.geometry.boundingSphere.center.clone()).project(book.camera);
      const x=rect.left+rect.width*(v.x+1)/2, y=rect.top+rect.height*(1-v.y)/2;
      const hit=book.pickModel(x,y)?.input;
      if(hit?.kind===kind && hit.selection===index && document.elementFromPoint(x,y)===book.renderer.domElement)
        return {x,y,label:hit.label};
    }
    throw Error('Cannot reach '+kind+' '+index);
  },{kind,index});
}
try{
  for(const mobile of [false,true]) await render('',mobile,async(page,label)=>{
    if(mobile) await page.locator('.binding-preview img').evaluate(img=>img.decode());
    await capture(page,label);
    await page.locator('#cContents').click();
    await page.locator('#contents-models').click();
    const imgs=page.locator('#model-contents img');
    assert.equal(await imgs.count(),63);
    assert.equal(await page.locator('#model-contents .contents-row:visible').count(),25);
    await page.getByRole('button',{name:'全部演示 63'}).click();
    for(const img of await imgs.all()){
      await img.scrollIntoViewIfNeeded();
      await img.evaluate(el=>el.decode());
    }
    await imgs.first().scrollIntoViewIfNeeded();
    await capture(page,label+'-catalog');
    await page.locator('#model-contents [data-figure="migration-balance"]').click();
    await page.waitForFunction(()=>window.textbookDiagnostics.active==='migration-balance'&&!window.textbookDiagnostics.figureBusy,null,{timeout:30000});
    report(label+' / gallery and navigation');
  });
  for(const [id,choice,part,flatChoice] of examples){
    await render(id,false,async(page,label)=>{
      assert.ok(await page.evaluate(()=>window.textbookDiagnostics.render.triangles>10000));
      const phase=page.locator('#phase');
      const p=choice===null ? {label:'等时双针'}:await point(page,'select',choice);
      if(choice!==null){
        await page.mouse.click(p.x,p.y);
        await waitForSelection(page,choice);
      }
      await page.mouse.move(800,90);
      await capture(page,label);
      if(!['industrial-locater','transport-hub','sustainability-gears'].includes(id)){
        await phase.focus();
        await phase.press('Home');
        await page.evaluate(async()=>{for(let i=0;i<4;i++)await new Promise(requestAnimationFrame)});
        const q=await point(page,'phase-track');
        await page.mouse.move(q.x,q.y);
        await page.mouse.down();
        assert.equal(await page.evaluate(()=>window.textbookDebug.drag?.model?.input?.kind),'phase-track');
        await page.mouse.move(q.x+130,q.y,{steps:8});
        await page.mouse.up();
        assert.ok(Number(await phase.inputValue())>60,'dragging did not change progress');
      }
      if(id==='land-rent-dial'){
        await phase.press('Home');
        await page.evaluate(async()=>{for(let i=0;i<4;i++)await new Promise(requestAnimationFrame)});
        const arc=await page.evaluate(()=>{
          const b=window.textbookDebug, g=b.entry.art.geometry, rect=b.renderer.domElement.getBoundingClientRect();
          const dial=g.meshes.find(m=>m.userData.modelInput?.kind==='phase-dial').userData.modelInput.dial;
          return Array.from({length:17},(_,i)=>{
            const a=i*Math.PI/16;
            const v=g.root.localToWorld(g.v([dial.center[0],dial.center[1]+dial.radiusY*Math.cos(a),
              dial.center[2]+dial.radiusX*Math.sin(a)])).project(b.camera);
            return [rect.left+(v.x+1)*rect.width*.5,rect.top+(1-v.y)*rect.height*.5];
          });
        });
        await page.mouse.move(...arc[0]);
        await page.mouse.down();
        assert.equal(await page.evaluate(()=>window.textbookDebug.drag?.model?.input?.kind),'phase-dial');
        for(const pt of arc.slice(1))await page.mouse.move(...pt);
        await page.mouse.up();
        const halfTurn=Number(await phase.inputValue());
        assert.ok(halfTurn>=45 && halfTurn<=82,'half-turn should advance the slider 1/16 of its travel, received '+halfTurn);
      }
      const button=page.locator('.observation-guide [data-observe="'+part+'"]');
      await button.click();
      await page.waitForFunction(part=>window.textbookDebug.entry.art.inspection===part,part);
      await capture(page,label+'-detail');
      await phase.focus();
      await phase.press('Home');
      await page.locator('#cPause').click();
      await page.waitForFunction(()=>window.textbookDiagnostics.playing&&Number(document.querySelector('#phase').value)>5);
      await page.locator('#cPause').click();
      assert.ok(!await page.evaluate(()=>window.textbookDiagnostics.playing));
      if(id==='transport-hub')assert.equal(await page.evaluate(()=>window.textbookDebug.entry.art.inspection),'overview');
      await page.locator('#scene-view').click();
      await page.waitForFunction(()=>!window.textbookDebug.viewingDetail);
      await page.locator('#fold').click();
      await page.waitForFunction(()=>!window.textbookDiagnostics.active&&!window.textbookDiagnostics.figureBusy);
      report(label+' / '+p.label+' / detail, playback and return');
    });
    await render(id,true,async(page,label)=>{
      const svg=page.locator('.flat-concept svg');
      assert.ok(await svg.isVisible());
      if(['service-hexagon','rain-calendar','urban-rate','land-feedback'].includes(id)){
        await page.locator('#phase').evaluate(n=>{n.value='930';n.dispatchEvent(new Event('input'))});
        assert.ok((await svg.innerHTML()).length>90);
      }else{
      await svg.locator('[data-model-selection="'+flatChoice+'"] text').first().tap();
      await waitForSelection(page,flatChoice);
      }
      assert.ok(await page.locator('#process-title').isVisible());
      assert.ok(!/00 \/ 00|NaN|undefined/.test(await page.locator('#process-note').innerText()));
      await capture(page,label);
      await page.locator('#fold').tap();
      await page.waitForFunction(()=>!window.textbookDiagnostics.active);
      report(label+' / diagram touch and return');
    });
  }
}finally{
  await browser.close();
  writeFileSync(resolve(out,'report.json'),JSON.stringify({results,errors},null,2));
}
if(errors.length) {console.error(errors);process.exitCode=1}
