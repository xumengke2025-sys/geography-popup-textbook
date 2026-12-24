import {chromium} from 'playwright';
import {pathToFileURL,fileURLToPath} from 'node:url';
import fs from 'node:fs';import path from 'node:path';
const dir=path.dirname(fileURLToPath(import.meta.url));
if(!dir.startsWith('D:'))throw Error('Disk');
process.env.TEMP=process.env.TMP=process.env.TMPDIR=dir;
const browser=await chromium.launch({channel:'msedge',args:['--disk-cache-dir='+path.join(dir,'preview-edge'),'--force-high-performance-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
try{
 const p=await browser.newPage({viewport:{width:540,height:960}});
 const target=pathToFileURL(process.argv[2]).href;
 const screen=path.join(dir,'screen.html');
 fs.writeFileSync(screen,'<!doctype html><body style="margin:0;background:#111"><video style="height:100vh;width:100%" muted playsinline preload="auto" src="'+target+'"></video></body>');
 await p.goto(pathToFileURL(screen).href);
 const stats=await p.evaluate(async()=>{
   const v=document.querySelector('video');
   await new Promise((resolve,reject)=>{if(v.readyState>=3)resolve();v.oncanplay=resolve;v.onerror=()=>reject(Error(v.error.message))});
   const start=performance.now();const hangs=[];
   v.onwaiting=()=>hangs.push(v.currentTime);
   await v.play();
   await new Promise((resolve,reject)=>{v.onended=resolve;v.onerror=()=>reject(Error(v.error.message));setTimeout(()=>reject(Error('Playback timeout')),55000)});
   const q=v.getVideoPlaybackQuality();
   return {time:v.currentTime,wall:(performance.now()-start)/1000,frames:q.totalVideoFrames,dropped:q.droppedVideoFrames,corrupt:q.corruptedVideoFrames,hangs,ended:v.ended}
 });
 console.log(stats);
 fs.writeFileSync(path.join(dir,'edge.json'),JSON.stringify(stats));
}finally{await browser.close()}
