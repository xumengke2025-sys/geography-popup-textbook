import assert from 'node:assert/strict';
import {mkdir,writeFile,stat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright';

const url=process.argv[2]||'http://127.0.0.1:4782';
const dir=resolve('_render-temp/tide-instrument');
await mkdir(join(dir,'tmp'),{recursive:true});
for(const key of ['TEMP','TMP','TMPDIR'])process.env[key]=join(dir,'tmp');
const browser=await chromium.launch({channel:'msedge'});
try{
  const page=await browser.newPage({viewport:{width:1600,height:1000},reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}});
  await page.goto(url+'/?3d&inspect&figure=tides',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.textbookDebug?.tide&&!window.textbookDiagnostics.figureBusy,null,{timeout:90000});
  const frames=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
  const shot=async name=>{await frames();await page.screenshot({path:join(dir,name+'.png')});assert((await stat(join(dir,name+'.png'))).size>20_000)};
  await page.keyboard.press('Enter');await shot('book');
  await page.keyboard.press('m');
  for(let i=0;i<4;i++)await page.keyboard.press('ArrowRight');
  await shot('mechanism');
  await page.keyboard.press('Enter');await page.keyboard.press('Enter');
  const states=[],details=new Map();
  for(const [turns,name] of [[.75,'low'],[0,'mid'],[.25,'high']]){
    await page.locator('#phase').evaluate((input,value)=>{
      input.value=String(value);input.dispatchEvent(new Event('input',{bubbles:true}));
    },turns*500);
    await shot(name);
    details.set(name,await page.screenshot({clip:{x:288,y:201,width:812,height:450}}));
    states.push(await page.evaluate(()=>{
      const b=window.textbookDebug,t=b.tide,m=b.museum;
      const part=name=>m.scene.getObjectByName('TIDE_'+name);
      const sand=part('SandBeach');
      const wetLevel=b.renderer.properties.get(sand.material).uniforms.uWaterLevel.value;
      const boat=part('Boat'), floor=m.scene.getObjectByName('Floor');
      let front=0;
      for(let i=0;i<floor.geometry.attributes.position.count;i++){
        const p=b.camera.position.clone().fromBufferAttribute(floor.geometry.attributes.position,i);
        front=Math.max(front,b.book.worldToPage(floor.localToWorld(p)).v);
      }
      return {turns:t.turns,wetLevel,water:part('WaterSurface').position.y,boat:boat.position.y,support:boat.userData.sandMinY,
        crank:part('Crank').rotation.x,pointer:part('Pointer').rotation.z,cam:part('Cam').rotation.x,
        rod:part('Rod').position.y,roll:boat.rotation.x,front,unitsPerMetre:m.unitsPerMetre,
        camera:b.camera.position.toArray(),pages:window.textbookDiagnostics.pages};
    }));
  }
  const [low,mid,high]=states;
  const near=(a,b)=>assert(Math.abs(a-b)<1e-7,[a,b].join(' / '));
  for(const s of states){near(s.wetLevel,s.water);near(s.cam,s.turns*2*Math.PI);near(s.crank,s.cam);near(s.pointer,-s.cam/2);assert(s.front<.6083*250);assert.deepEqual(s.pages,[63,64])}
  near(low.boat,low.support);near(low.roll,0);near(mid.boat,mid.water-.00215);near(high.boat,high.water-.00215);
  near(low.water,.018);near(mid.water,.026);near(high.water,.034);near(high.rod-low.rod,.016);
  assert.deepEqual(low.camera,high.camera);assert.deepEqual(mid.camera,high.camera);
  // Project an actual arc of the wooden grip and send real pointer events.
  const arc=await page.evaluate(()=>{
    const b=window.textbookDebug,c=b.tide.crank,g=c.getObjectByName('TIDE_Grip');
    return Array.from({length:13},(_,i)=>{
      const p=g.position.clone();p.applyAxisAngle(p.clone().set(1,0,0),c.rotation.x+i*Math.PI/36).add(c.position);
      c.parent.localToWorld(p).project(b.camera);return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2];
    });
  });
  await page.mouse.move(...arc[0]);await page.mouse.down();
  for(const p of arc.slice(1))await page.mouse.move(...p);
  const forward=await page.evaluate(()=>window.textbookDebug.tide.turns);
  for(const p of [...arc].reverse())await page.mouse.move(...p);
  await page.mouse.up();
  const backward=await page.evaluate(()=>window.textbookDebug.tide.turns);
  assert(forward>.39&&forward<.44);assert(Math.abs(backward-.25)<.01);
  await page.locator('#phase').evaluate(input=>{
    input.value='1000';input.dispatchEvent(new Event('input',{bubbles:true}));
  });
  const end=await page.evaluate(()=>({turns:window.textbookDebug.tide.turns,pointer:window.textbookDebug.museum.scene.getObjectByName('TIDE_Pointer').rotation.z}));
  near(end.turns,2);near(end.pointer,-2*Math.PI);
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!window.textbookDiagnostics.active&&!window.textbookDebug.hasMuseumExhibit);
  const board=await browser.newPage({viewport:{width:2100,height:480},deviceScaleFactor:1});
  const panels=[];
  for(const [file,title,subtitle] of [['low','最低潮 · 搁浅','0.75 圈'],['mid','中潮 · 浮起','0.0 圈'],['high','最高潮','0.25 圈']]){
    const img=details.get(file).toString('base64');
    panels.push('<article><img src="data:image/png;base64,'+img+'"><footer><b>'+title+'</b><span>'+subtitle+'</span></footer></article>');
  }
  await board.setContent('<meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;padding:14px;display:flex;gap:12px;background:#eeece6;color:#302c26;font:22px Microsoft YaHei}article{flex:1;min-width:0;background:white}img{width:100%;display:block}footer{padding:20px 22px;display:flex;justify-content:space-between;align-items:baseline}span{font-size:20px}</style>'+panels.join(''));
  await board.screenshot({path:join(dir,'three-states.png'),clip:{x:0,y:0,width:2100,height:470}});
  assert.deepEqual(errors,[]);
  await writeFile(join(dir,'browser-report.json'),JSON.stringify({states,forward,backward,end,stationClearancePageUnits:.6083*250-low.front,errors},null,2));
  console.log(JSON.stringify({states,forward,backward}));
}finally{await browser.close()}
