import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const out=resolve('_render-temp/review/whole-book/goldsmith');
assert.match(out,/^d:/i);mkdirSync(out,{recursive:true});
const url=process.env.REVIEW_BASE_URL||'http://127.0.0.1:4178';
const ids=Array.from(readFileSync('src/book2-studies.ts','utf8').matchAll(/study\('([\w-]+)'/g),m=>m[1]);
assert.equal(ids.length,54);
const requested=process.argv.slice(2);
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--ignore-gpu-blocklist','--disk-cache-dir='+out+'/cache']});
const errors=[],checked=[],failed=[];
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  await page.goto(url+'/?3d&inspect');
  await page.waitForFunction(()=>window.textbookDiagnostics?.ready);
  for(const id of requested.length?requested:ids){
    await page.locator('#cContents').click();await page.locator('#contents-models').click();
    await page.getByRole('button',{name:'全部演示 63'}).click();
    await page.locator('#model-contents [data-figure="'+id+'"]').evaluate(el=>el.click());
    await page.waitForFunction(id=>{const d=window.textbookDiagnostics;return d?.active===id&&!d.turning&&!d.figureBusy&&!d.twoD&&d.render.modelState==='live'},id);
    const slider=page.locator('#phase');
    const set=async v=>{await slider.evaluate((o,v)=>{o.value=String(v);o.dispatchEvent(new Event('input'))},v);await page.evaluate(async()=>{for(let k=0;k<5;k++)await new Promise(requestAnimationFrame)})};
    const snapshots=[];
    for(const tick of [0,500,1000,150]){
      await set(tick);
      const frame=await page.evaluate(()=>{
        const b=window.textbookDebug,g=b.entry.art.geometry,d=window.textbookDiagnostics.render.geometry;
        const count=g.meshes.filter(o=>o.userData.ornament).length;
        const rect=b.renderer.domElement.getBoundingClientRect(),proj=v=>{v.project(b.camera);return [rect.left+(v.x+1)*rect.width/2,rect.top+(1-v.y)*rect.height/2]};
        const v=(...coords)=>g.root.localToWorld(g.root.position.clone().set(...coords));
        const at=(input,t)=>{
          if(input.kind==='phase-track'){
            const {start,end,travel}=input.track;
            return proj(v(...start.map((a,i)=>a+(end[i]-a)*(travel?.position(t)??t))));
          }
          const {center,radiusX,radiusY,start,turns}=input.dial;
          const a=2*Math.PI*(start+turns*t);
          return proj(v(center[0]+radiusX*Math.cos(a),center[1],center[2]+radiusY*Math.sin(a)));
        };
        let best,range=Infinity,extent=[Infinity,Infinity,-Infinity,-Infinity];
        for(const mesh of g.meshes){
          if(!mesh.visible)continue;
          const input=mesh.userData.modelInput;
          mesh.geometry.computeBoundingBox();
          const {min,max}=mesh.geometry.boundingBox;
          for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
            const [u,w]=proj(mesh.localToWorld(min.clone().set(x,y,z)));
            extent=[Math.min(extent[0],u),Math.min(extent[1],w),Math.max(extent[2],u),Math.max(extent[3],w)];
          }
          if(!['phase-dial','phase-track'].includes(input?.kind))continue;
          const a=at(input,d.phase),end=at(input,Math.min(1,d.phase+.25));
          for(const p of [a,proj(mesh.localToWorld(min.clone().lerp(max,.5)))]){
            const [x,y]=p,picked=b.pickModel(x,y);
            if(picked?.input!==input||document.elementFromPoint(x,y)!==b.renderer.domElement)continue;
            const dist=Math.hypot(x-a[0],y-a[1]);
            if(dist<range){range=dist;best={x,y,u:x+end[0]-a[0],v:y+end[1]-a[1],kind:input.kind}}
          }
        }
        return {values:d.values,control:d.control,form:d.apparatus,count,extent,best};
      });
      snapshots.push(frame);
    }
    const {best,control,form}=snapshots[3];
    const faults=[];
    if(!best)faults.push('no handle');
    else{
      await page.mouse.move(best.x,best.y);await page.mouse.down();
      const held=await page.evaluate(()=>window.textbookDebug.drag?.model?.input?.kind);
      await page.mouse.move(best.u,best.v,{steps:5});await page.mouse.up();
      if(held!==best.kind||+(await slider.inputValue())<=195)faults.push('drag '+held+' '+await slider.inputValue());
    }
    if(JSON.stringify(snapshots[0].values)===JSON.stringify(snapshots[2].values))faults.push('static');
    if(snapshots.some(o=>!o.count||!o.values.every(Number.isFinite)||!o.extent.every(Number.isFinite)||o.extent[0]<0||o.extent[1]<0||o.extent[2]>1440||o.extent[3]>900))faults.push('extent/art');
    await page.locator('#selections [data-process-node="1"]').click();
    if(+(await slider.inputValue())<250)faults.push('keyboard step');
    if(faults.length)failed.push([id,faults]);
    console.log(id,form,control,faults.join(' ')||'OK');
    checked.push({id,snapshots,faults});
    writeFileSync(resolve(out,requested.length?'picked-retest.json':'picked.json'),JSON.stringify({checked,failed,errors},null,2));
  }
  console.log('controls',checked.length,'forms',new Set(checked.map(o=>o.snapshots[0].form)).size,'failures',failed,errors);
  assert.deepEqual(failed,[]);assert.deepEqual(errors,[]);
}finally{await browser.close()}
