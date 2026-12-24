import {engraver} from './engrave.mjs';
import {lettering} from './lettering.mjs';
import {browser,scene,save,dir} from './lens.mjs';
import {edits,install} from './cuts.mjs';
import fs from 'node:fs';
import path from 'node:path';
const [, ,mode,...wanted]=process.argv;
const draft=mode==='draft', test=mode==='test',fps=draft?10:test?16:72;
let p=null,last='';
try{
 for(const [key,id,from,end] of edits){
  if(wanted.length&&!wanted.includes(key))continue;
  const initial=Date.now(),duration=end-from,total=Math.round((duration+(key==='open'?.5:0))*fps);
  if(p)await p.close();
  p=await scene(id,draft?'test':'master');console.log(key,p.meta.gl,p.meta.size);
  await p.evaluate(engraver);await p.evaluate(install,{key,duration});await p.evaluate(lettering,{key,duration,from});
  await p.evaluate(async()=>{
   await take(0,0,true,0);
   for(let i=0;i<6;i++)await take(0,.025,false,0);
  });
  for(let i=0;i<total;i++){
    const t=i/fps;
    const turning=(key==='open'&&t>1.00&&t<2.21)||(key==='close'&&t>.75&&t<2.2)||(!['open','close','gears','orbits'].includes(key)&&t<.68);
    const samples=(draft||test)?1:turning?12:(key==='gears'||key==='earth'||t<1.73||key==='close'||key==='open'&&t>2.39&&t<3.84)?4:2;
    const [jpg,pos]=await p.evaluate(async ({i,fps,samples,key})=>{const clock=x=>key!=="open"?x:(x<1.03?x*(.53/1.03):x-.5);
     for(let j=0;j<samples;j++){
       const now=clock((i+.5+.5*((j+.5)/samples-.5))/fps);
       await take(now,now-(window.lastExposure??0),false,1/(j+1));window.lastExposure=now;
     }
     caption(clock((i+.5)/fps));
     return [jpeg(),b.book.position];
    },{i,fps,samples,key});
    const file=save(jpg,(draft||test)?mode+'/'+key+i:(mode==='fine'?'negative/':'frames/')+String(Math.round((from+(key==="open"?0:.5))*fps)+i).padStart(5,'0'));
    if(!i)console.log(fs.realpathSync(file),fs.statSync(file).size);if(!i&&fs.realpathSync(file).slice(0,3).toUpperCase()!=='D:\\')throw Error('Invalid destination');
    if((i===total-1)||(!draft&&i%90===89))console.log(key,i+1,'/',total,'page',pos.toFixed(3),Math.round((Date.now()-initial)/100)/10+'s');
  }
 }
}finally{await browser.close()}


