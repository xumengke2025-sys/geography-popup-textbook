/** Photograph each active 3D exhibit using its real materials, lights and viewing angle.
 * Preview first. Use --install after inspection to replace only model thumbnails. */
import { chromium } from '@playwright/test';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';

const root=fileURLToPath(new URL('..',import.meta.url));
if(!/^d:/i.test(root))throw Error('Output belongs under the D: project');
const out=resolve(root,'_render-temp/review/catalog');
mkdirSync(out,{recursive:true});
process.env.TEMP=process.env.TMP=process.env.TMPDIR=out;
const install=process.argv.includes('--install');
const only=process.argv.slice(2).filter(s=>!s.startsWith('--'));
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--ignore-gpu-blocklist','--disk-cache-dir='+out+'/cache']});
try{
  const page=await browser.newPage({viewport:{width:1220,height:800},reducedMotion:'reduce'});
  const errors=[],results=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  await page.goto((process.env.REVIEW_BASE_URL||'http://127.0.0.1:4177')+'/?3d&inspect');
  await page.waitForFunction(()=>window.textbookDiagnostics?.ready);
  await page.locator('#cContents').click();
  await page.locator('#contents-models').click();
  const ids=await page.locator('#model-contents [data-figure]').evaluateAll(els=>els.map(el=>el.dataset.figure));
  if(new Set(ids).size!==63 || only.some(id=>!ids.includes(id)))throw Error('Unexpected book or model ID');
  for(const id of only.length?only:ids){
    await page.locator('#model-contents [data-figure="'+id+'"]').evaluate(el=>el.click());
    await page.waitForFunction(id=>{
      const d=window.textbookDiagnostics;
      return d?.active===id&&!d.turning&&!d.figureBusy&&!d.twoD&&(!d.render.modelState||d.render.modelState==='live');
    },id);
    const frame=await page.evaluate(async()=>{
      const b=window.textbookDebug;
      await document.fonts.ready;
      for(let i=0;i<5;i++)await new Promise(r=>requestAnimationFrame(r));
      const group=b.museum?.group??b.entry.pop.group;
      const {renderer,scene,camera}=b;
      const hidden=[],parts=new Set();
      let ornaments=0;
      group.traverseVisible(o=>{parts.add(o);if(o.userData.ornament)ornaments++});
      const target=b.post.composer.inputBuffer.clone();
      target.depthTexture=null;target.samples=4;target.depthBuffer=true;
      target.texture.type=1009;target.texture.format=1023;target.texture.colorSpace='srgb';
      const width=1708,height=1120;
      target.setSize(width,height);
      const old=renderer.getRenderTarget(),bg=scene.background,alpha=renderer.getClearAlpha(),color=renderer.getClearColor(scene.children.find(c=>c.isLight).color.clone());
      const pixels=new Uint8Array(width*height*4);
      try{
        scene.traverse(o=>{
          if(o.visible&&(o.isMesh||o.isLine||o.isSprite||o.isPoints)&&!parts.has(o)){
            hidden.push(o);o.visible=false;
          }
        });
        scene.background=null;renderer.setClearColor(0,0);
        renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);
        renderer.readRenderTargetPixels(target,0,0,width,height,pixels);
      }finally{
        for(const o of hidden)o.visible=true;
        scene.background=bg;renderer.setClearColor(color,alpha);renderer.setRenderTarget(old);target.dispose();
      }
      let left=width,bottom=height,right=0,top=0;
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      const ink=canvas.getContext('2d'),image=ink.createImageData(width,height);
      for(let y=0;y<height;y++){
        const start=y*width*4,end=start+width*4;
        image.data.set(pixels.subarray(start,end),(height-1-y)*width*4);
        for(let x=0;x<width;x++){
          if(pixels[start+4*x+3]<30)continue;
          left=Math.min(left,x);right=Math.max(right,x);bottom=Math.min(bottom,y);top=Math.max(top,y);
        }
      }
      ink.putImageData(image,0,0);
      const w=right-left+1,h=top-bottom+1;
      if(w<70||h<70)throw Error('Empty 3D view');
      const tile=document.createElement('canvas');tile.width=640;tile.height=400;
      const ctx=tile.getContext('2d'),s=Math.min(610/w,376/h);
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(canvas,left,height-1-top,w,h,(640-s*w)/2,(400-s*h)/2,s*w,s*h);
      return {collection:b.museum?'museum':'specimens',ornaments,extent:[left,bottom,right,top],
        url:tile.toDataURL('image/webp',.94)};
    });
    const {url,...info}=frame;
    if(!url.startsWith('data:image/webp;'))throw Error('Missing WebP');
    if(!frame.ornaments)throw Error('No visible inlay on '+id);
    const file=resolve(out,id+'.webp');
    writeFileSync(file,Buffer.from(url.split(',')[1],'base64'));
    results.push({id,...info});console.log(id,info.ornaments,info.extent.join(','));
    const report=only.length?'selection.json':'manifest.json';
    writeFileSync(resolve(out,report),JSON.stringify({results,errors},null,2));
    if(errors.length)throw Error(errors.join('\n'));
    if(install){
      const src=resolve(root,'public/textbook',info.collection,id+'.webp');
      const backup=resolve(out,'original');
      mkdirSync(backup,{recursive:true});
      if(existsSync(src)&&!existsSync(resolve(backup,id+'.webp')))copyFileSync(src,resolve(backup,id+'.webp'));
      copyFileSync(file,src);
    }
  }
}finally{await browser.close()}
