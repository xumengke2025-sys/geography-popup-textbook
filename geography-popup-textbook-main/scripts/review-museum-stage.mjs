import assert from 'node:assert/strict';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { chromium } from 'playwright';
import { PNG } from '../node_modules/playwright-core/lib/utilsBundle.js';

const url=process.argv[2] || 'http://127.0.0.1:4782';
const out=resolve('_render-temp/museum-phase1');
await mkdir(join(out,'tmp'),{recursive:true});
for(const key of ['TEMP','TMP','TMPDIR'])process.env[key]=join(out,'tmp');
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'});
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1600))});
  const frames=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.goto(url+'/?3d&inspect&page=59&workshop=standard',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.textbookDebug?.hasMuseumExhibit,null,{timeout:60000});
  await frames();
  // Read the undeformed contact face from the GLB. Sorting mounted heights
  // mixes the rounded edge with the contact face on a curved sheet.
  const raw=await readFile('public/instruments/workshop-standard.glb');
  const end=20+raw.readUInt32LE(12);
  const gltf=JSON.parse(raw.toString('utf8',20,end));
  const floorNode=gltf.nodes.find(n=>n.name==='Floor');
  const attr=gltf.accessors[gltf.meshes[floorNode.mesh].primitives[0].attributes.POSITION];
  const view=gltf.bufferViews[attr.bufferView];
  const sole=[];
  for(let i=0;i<attr.count;i++){
    const y=raw.readFloatLE(end+8+(view.byteOffset??0)+(attr.byteOffset??0)+(view.byteStride??12)*i+4);
    if(Math.abs(y-attr.min[1])<1e-7)sole.push(i);
  }
  const report=await page.evaluate(sole=>{
    const b=window.textbookDebug, model=b.museum, floor=model.group.getObjectByName('Floor');
    const g=floor.geometry,pos=g.attributes.position;
    if(sole.length!==model.contactVertices)throw Error('Contact vertex count changed');
    const q=b.camera.position.clone();let maxError=0;
    const extents=[Infinity,-Infinity,Infinity,-Infinity];
    for(const i of sole) {
      q.fromBufferAttribute(pos,i);
      floor.localToWorld(q);
      const at=b.book.worldToPage(q);
      const page=b.book.pageToWorld(b.book.openSpread,'right',at.u,at.v);
      maxError=Math.max(maxError,q.distanceTo(page));
      extents[0]=Math.min(extents[0],at.u);extents[1]=Math.max(extents[1],at.u);
      extents[2]=Math.min(extents[2],at.v);extents[3]=Math.max(extents[3],at.v);
      if(at.side!=='right')throw Error('Sole left the right page');
    }
    // Sample blank paper on the original left leaf, well inside the page edge.
    const whitePoints=[];
    for(const v of [18,25,60,100,145,175]) {
      const p=b.book.pageToWorld(b.book.openSpread,'left',12,v).project(b.camera);
      whitePoints.push([Math.round((p.x+1)*innerWidth/2),Math.round((1-p.y)*innerHeight/2)]);
    }
    const key=b.stage.key,delta=key.position.clone().sub(key.target.position);
    return {pageUnits:[b.book.dims.W,b.book.dims.D],pages:window.textbookDiagnostics.pages,
      unitsPerMetre:model.unitsPerMetre,baseMetres:model.scene.getObjectByName('WalnutBase').userData.footprint,
      contactVertices:model.contactVertices,maxContactErrorMm:maxError/model.unitsPerMetre*1000,rightPageBounds:extents,
      fov:b.camera.fov,rendererTone:b.renderer.toneMapping,exposure:b.renderer.toneMappingExposure,
      outputColorSpace:b.renderer.outputColorSpace,environmentIntensity:b.scene.environmentIntensity,
      lightType:key.type,lightColor:key.color.getHexString(),lightElevationDegrees:Math.atan2(delta.y,Math.hypot(delta.x,delta.z))*180/Math.PI,
      shadowSize:key.shadow.mapSize.toArray(),softShadowType:b.renderer.shadowMap.type,shadowRendered:!!key.shadow.map,
      toneMode:b.post.tone.mode,effects:Array.from(b.post.build().effects).map(f=>f.name),whitePoints,
      visiblePaper:b.book.group.visible,visiblePad:b.stage.pad.visible,hotspots:document.querySelectorAll('#hotspots button').length};
  },sole);
  assert.deepEqual(report.pageUnits,[190,250]);assert(report.maxContactErrorMm<.01,'contact error (mm): '+report.maxContactErrorMm);
  assert(report.rightPageBounds[0]>0&&report.rightPageBounds[1]<190&&report.rightPageBounds[2]>0&&report.rightPageBounds[3]<250);
  assert(report.visiblePaper&&report.visiblePad&&report.hotspots===0);
  assert.equal(report.fov,32);assert.equal(report.rendererTone,4);assert.equal(report.exposure,1.05);
  assert.equal(report.outputColorSpace,'srgb');assert.equal(report.toneMode,6);
  assert.equal(report.effects.filter(n=>n.includes('Tone')).length,1);
  assert.equal(report.lightType,'DirectionalLight');assert.equal(report.lightColor,'fff1dc');
  assert(Math.abs(report.lightElevationDegrees-45)<.001);assert.deepEqual(report.shadowSize,[2048,2048]);
  assert.equal(report.softShadowType,2);assert(report.shadowRendered);
  const bookShot=join(out,'book.png');const bookImage=PNG.sync.read(await page.screenshot({path:bookShot}));
  assert((await stat(bookShot)).size>10000);
  report.blankPaperRGB=report.whitePoints.map(([x,y])=>Array.from(bookImage.data.slice((y*bookImage.width+x)*4,(y*bookImage.width+x)*4+3)));
  assert(report.blankPaperRGB.every(rgb=>rgb.every(c=>c>=221&&c<253)),JSON.stringify(report.blankPaperRGB));
  await page.keyboard.press('Enter');await frames();
  assert(await page.evaluate(()=>window.textbookDebug.viewingDetail && window.textbookDebug.book.group.visible));
  const detailImage=PNG.sync.read(await page.screenshot({path:join(out,'detail.png')}));
  // Verify a measurable cast shadow in the final WebGL output.
  await page.evaluate(()=>{const b=window.textbookDebug;b.stage.key.castShadow=false;b.prevShadow=''});
  await frames();
  const noShadow=PNG.sync.read(await page.screenshot());
  let affected=0;
  for(let i=0;i<noShadow.data.length;i+=4){
    if(noShadow.data[i]-detailImage.data[i]>5)affected++;
  }
  report.shadowAffectedPixels=affected;assert(affected>200,'Directional light cast shadow missing: '+affected);
  await page.evaluate(()=>{const b=window.textbookDebug;b.stage.key.castShadow=true;b.prevShadow=''});
  await page.keyboard.press('Escape');await frames();assert(!await page.evaluate(()=>window.textbookDebug.hasMuseumExhibit));
  await page.goto(url+'/?3d&inspect&figure=soil-composition',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.textbookDebug?.entry?.pop.state==='live',null,{timeout:90000});
  const soil=await page.evaluate(async()=>{
    const rows=[];
    for(const mesh of window.textbookDebug.entry.art.geometry.meshes){
      const role=mesh.userData.soilPoreRole;if(!['soil-matrix','organic','mineral'].includes(role))continue;
      const g=mesh.geometry,row={role,geometry:{}};
      for(const [name,a] of Object.entries({...g.attributes,index:g.index}))if(a){
        const v=a.array,hash=await crypto.subtle.digest('SHA-256',new Uint8Array(v.buffer,v.byteOffset,v.byteLength));
        row.geometry[name]=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
      }
      rows.push(row);
    }return rows;
  });
  assert.deepEqual(soil,JSON.parse(await readFile('tests/fixtures/soil-composition-phase0.json','utf8')));
  report.protectedMeshes=soil.length;
  report.errors=errors;assert.deepEqual(errors,[]);
  await writeFile(join(out,'browser-report.json'),JSON.stringify(report,null,2));
  console.log(report);
}finally{await browser.close()}

