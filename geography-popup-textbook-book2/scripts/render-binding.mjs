import {chromium} from '@playwright/test';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {mkdirSync,statSync,existsSync,copyFileSync} from 'node:fs';
const root=fileURLToPath(new URL('..',import.meta.url));
const out=resolve(root,'_render-temp/review/binding');
if(!/^d:/i.test(out))throw Error('Use D: for all render output');
mkdirSync(out,{recursive:true});
process.env.TEMP=process.env.TMP=process.env.TMPDIR=out;
const browser=await chromium.launch({channel:'msedge',args:['--ignore-gpu-blocklist','--disk-cache-dir='+out+'/cache']});
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce',deviceScaleFactor:1.5});
  await page.goto((process.env.REVIEW_BASE_URL||'http://127.0.0.1:'+(root.includes('book2')?4178:4177))+'/?3d&inspect');
  await page.waitForFunction(()=>window.textbookDiagnostics?.ready&&!window.textbookDiagnostics.twoD);
  await page.addStyleTag({content:'#book-ui,#desk-header,#chapter-tabs,#flat-reader,.frontispiece,.directory-bookmark,#desk-settings,#desk-notes,#folio-toggle{visibility:hidden!important} body::before,body::after{display:none!important}'});
  await page.evaluate(async()=>{await document.fonts.ready;for(let i=0;i<6;i++)await new Promise(requestAnimationFrame)});
  const file=resolve(out,'winter-binding.jpg');
  await page.screenshot({path:file,type:'jpeg',quality:95,clip:{x:410,y:134,width:1030,height:718}});
  if(statSync(file).size<30000)throw Error('Invalid cover');
  console.log(file,statSync(file).size);
  if(process.argv.includes('--install')){
    const target=resolve(root,'public/textbook/museum/winter-binding.jpg');
    const prev=resolve(out,'before.jpg');
    if(!existsSync(prev))copyFileSync(target,prev);
    copyFileSync(file,target);
  }

  // Photograph the three finished parts of the cover, before assembling
  // them in the display case. Nothing is composited over a page or its scan.
  await page.evaluate(async()=>{
    const b=window.textbookDebug;
    b.setQuality('高');
    for(const n of [...b.scene.children])if(n.type==='Group'&&n!==b.book.group)n.removeFromParent();
    b.setGlass([]);
    b.stage.key.position.set(-370,530,180);
    b.renderer.shadowMap.autoUpdate=true;
    b.cameraMotion.step=()=>({focus:[12,1.4,0],position:[-302,76,0]});
    for(let i=0;i<6;i++)await new Promise(requestAnimationFrame);
  });
  const spine=resolve(out,'spine.jpg');
  await page.screenshot({path:spine,type:'jpeg',quality:97,clip:{x:24,y:157,width:1392,height:383}});
  if(statSync(spine).size<15000)throw Error('Invalid spine');
  await page.setViewportSize({width:1440,height:940});
  await page.evaluate(async()=>{
    const b=window.textbookDebug,{front,backBoard,spine}=b.book.parts;
    // The spine stays rounded. Turn its local -X normal towards the lens.
    // Both boards meet the ends of the arch at the closed book's half-thickness.
    const d=b.book.dims, half=d.T/2+d.BOARD-.06, y=b.stage.deskTop+.16;
    for(const n of b.book.group.children)n.visible=n===front||n===spine.mesh||n===backBoard;
    front.matrix.makeTranslation(half,y,0);
    backBoard.matrix.makeRotationY(Math.PI).setPosition(-half,y,0);
    front.matrixWorldNeedsUpdate=backBoard.matrixWorldNeedsUpdate=true;
    spine.mesh.rotation.z=-Math.PI/2;
    spine.mesh.position.y=y+d.CX+d.JOINT;
    b.stage.key.position.set(-300,590,300);
    b.cameraMotion.step=()=>({focus:[0,y,0],position:[0,y+505,.01]});
    for(let i=0;i<6;i++)await new Promise(requestAnimationFrame);
  });
  const binding=resolve(out,'case.jpg');
  await page.screenshot({path:binding,type:'jpeg',quality:97});
  if(statSync(binding).size<75000)throw Error('Invalid case');
  for(const [source,name] of [[spine,'spine.jpg'],[binding,'case.jpg']]){
    console.log(source,statSync(source).size);
    if(process.argv.includes('--install'))copyFileSync(source,resolve(root,'public/textbook/museum',name));
  }
}finally{await browser.close()}
