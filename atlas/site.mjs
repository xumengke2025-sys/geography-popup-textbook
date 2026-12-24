// Build the browser edition from the two checked-in application trees.
import {createServer} from '../geography-popup-textbook-main/node_modules/vite/dist/node/index.js';
import {spawnSync} from 'node:child_process';
import {copyFileSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const here=fileURLToPath(new URL('.',import.meta.url));
const dist=resolve(here,'dist');
const digest=createHash('sha256');
const volumes=[];
mkdirSync(dist,{recursive:true});
for (const [index,name] of ['main','book2'].entries()) {
  const root=resolve(here,'../geography-popup-textbook-'+name);
  const folder='vol-'+(index+1);
  const out=resolve(dist,folder);
  for (const [bin,...args] of [['typescript/bin/tsc','--pretty','false'],['vite/bin/vite.js','build','--outDir',out,'--emptyOutDir']]) {
    const run=spawnSync(process.execPath,[resolve(root,'node_modules',bin),...args],{cwd:root,stdio:'inherit'});
    if(run.error) throw run.error;
    if(run.status!==0)throw Error(name+' '+bin+' failed');
  }
  const srv=await createServer({root,configFile:false,server:{middlewareMode:true,watch:null,hmr:false},appType:'custom',optimizeDeps:{noDiscovery:true}});
  try {
    const {figures,focusTopics,contents}=await srv.ssrLoadModule('/src/textbook-catalog.ts');
    const {observationQuestion}=await srv.ssrLoadModule('/src/textbook-observations.ts');
    const rows=figures.map(f=>{
      const page=f.pdf-5;
      const chapter=contents.filter(c=>c.page<=page).at(-1);
      const section=chapter.sections.filter(c=>c.page<=page).at(-1)?.title??chapter.title;
      const ref=f.title.match(/^图([\d.]+(?:[—–][\d.]+)?)/)?.[1];
      const art=['museum','specimens'].flatMap(d=>['webp','jpg'].map(ext=>folder+'/textbook/'+d+'/'+f.id+'.'+ext)).find(p=>existsSync(resolve(dist,p)));
      assert.ok(art,'Missing plate '+f.id);
      return {id:f.id,title:f.title,chapter:chapter.title,section,page,ref,focus:focusTopics.has(f.id),question:observationQuestion(f.id)||f.title,art};
    });
    assert.equal(new Set(rows.map(r=>r.id)).size,63);
    for(let n=2;n<=133;n++)for(const prefix of ['page','thumb']){
      const asset=resolve(out,'textbook',prefix+'-'+String(n).padStart(3,'0')+(index?'.jpg':'.webp'));
      assert.ok(existsSync(asset),asset);
    }
    volumes.push(rows);
    digest.update(readFileSync(resolve(out,'index.html')));
    console.log(folder,rows.length,'topics');
  }finally{await srv.close()}
}
copyFileSync(resolve(here,'index.html'),resolve(dist,'index.html'));
writeFileSync(resolve(dist,'catalog.json'),JSON.stringify(volumes));
digest.update(readFileSync(resolve(dist,'index.html'))).update(JSON.stringify(volumes));
writeFileSync(resolve(dist,'edition.txt'),'dual-web-'+digest.digest('hex').slice(0,12));
console.log('Built',dist);
