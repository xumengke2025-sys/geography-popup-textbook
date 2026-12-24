import {createServer} from '../geography-popup-textbook-main/node_modules/vite/dist/node/index.js';
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const home=fileURLToPath(new URL('..',import.meta.url));
if(!/^d:/i.test(home))throw Error('D: project required');
const report=resolve(home,'_render-temp/review');
mkdirSync(report,{recursive:true});
const books=[], unmatched=[];
for(const vol of [1,2]){
 const root=resolve(home,'geography-popup-textbook-'+(vol===1?'main':'book2'));
 const server=await createServer({root,configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom',optimizeDeps:{noDiscovery:true},cacheDir:resolve(report,'vite-'+vol)});
 try{
  const {figures,focusTopics,contents}=await server.ssrLoadModule('/src/textbook-catalog.ts');
  const {observationQuestion}=await server.ssrLoadModule('/src/textbook-observations.ts');
  const source=vol===1?Object.fromEntries(JSON.parse(readFileSync(resolve(root,'public/textbook/pages.json'),'utf8')).map(r=>[r.pdf-5,r.text.replace(/\s+/g,'')])):JSON.parse(readFileSync(resolve(root,'_render-temp/review/whole-book/source.json'),'utf8'));
  const catalog=figures.map(f=>{
    const page=f.pdf-5,ref=f.title.match(/^图([\d.]+(?:[—–][\d.]+)?)/)?.[1];
    const chapter=contents.filter(ch=>ch.page<=page).at(-1);
    const section=chapter.sections.filter(c=>c.page<=page).at(-1)?.title||chapter.title;
    if(ref)for(const code of ref.split(/[—–]/))if(!new RegExp('图'+code.replace('.','\\.')+'(?![0-9])').test(source[page]))unmatched.push([vol,page,code,f.id]);
    return {id:f.id,title:f.title,chapter:chapter.title,section,page,ref,focus:focusTopics.has(f.id),question:observationQuestion(f.id)||f.title,note:f.note};
  });
  assert.equal(new Set(catalog.map(f=>f.id)).size,63);
  const counts=contents.map(c=>catalog.filter(f=>f.chapter===c.title).length);
  console.log({vol,items:catalog.length,focus:focusTopics.size,counts});
  for(let n=2;n<=133;n++)for(const prefix of ['page','thumb'])assert.ok(existsSync(resolve(root,'dist/textbook/'+prefix+'-'+String(n).padStart(3,'0')+(vol===1?'.webp':'.jpg'))));
  books.push(catalog);
 }finally{await server.close()}
}
writeFileSync(resolve(report,'catalog.json'),JSON.stringify(books,null,2));
console.log('unmatched',unmatched);
assert.deepEqual(unmatched,[]);

