import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync,writeFileSync} from 'node:fs';
const out=resolve('_render-temp/review/whole-book');
if(!/^d:/i.test(out))throw Error('D only');
const books=JSON.parse(readFileSync('../_render-temp/review/catalog.json','utf8'));
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disk-cache-dir='+out+'/contact-cache']});
try{
const page=await browser.newPage({viewport:{width:1480,height:940}});
for(const v of [1,2]){
 const book=resolve('..','geography-popup-textbook-'+(v===1?'main':'book2'));
 const tiles=books[v-1].map(({id})=>'<figure><img src="'+pathToFileURL(resolve(book,'_render-temp/review/catalog/'+id+(v===1?'.webp':'.jpg'))).href+'"><figcaption>'+id+'</figcaption></figure>');
 for(let i=0;i<3;i++){
  const file=resolve(out,'board-'+v+'-'+i);
  writeFileSync(file+'.html','<style>body{display:grid;grid-template-columns:repeat(5,1fr);background:#e3d6bc;gap:4px}figure{margin:0;text-align:center}img{display:block;margin:auto;width:100%;height:169px;object-fit:contain}</style>'+tiles.slice(i*21,i*21+21).join(''));
  await page.goto(pathToFileURL(file+'.html').href);
  await page.evaluate(()=>Promise.all([...document.images].map(o=>o.decode())));
  await page.screenshot({path:file+'.jpg',type:'jpeg',quality:93,fullPage:true});
 }
}
}finally{await browser.close()}
