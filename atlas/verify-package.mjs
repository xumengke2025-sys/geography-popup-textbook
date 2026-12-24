import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const home=fileURLToPath(new URL('..',import.meta.url));
const base='http://127.0.0.1:4176/';
const web=resolve(home,'地球现场_双册离线版/dist');
const catalog=JSON.parse(readFileSync(resolve(web,'catalog.json'),'utf8'));
const check=async (path,src)=>{
  const data=await fetch(base+path);
  assert.equal(data.status,200,path);
  const live=Buffer.from(await data.arrayBuffer());
  assert.ok(live.equals(readFileSync(src)),path);
};
await check('edition.txt',resolve(web,'edition.txt'));
for(const i of [1,2]){
  const folder=resolve(home,'geography-popup-textbook-'+(i===1?'main':'book2'));
  await check('vol-'+i+'/',resolve(folder,'dist/index.html'));
  const jobs=[];
  for(const item of catalog[i-1]){
    const candidates=['museum','specimens'].flatMap(group=>['jpg','webp'].map(ext=>group+'/'+item.id+'.'+ext));
    const preview=candidates.find(path=>existsSync(resolve(folder,'public/textbook',path)));
    assert.ok(preview,item.id);
    jobs.push(preview);
  }
  for(let n=2;n<=133;n++)for(const type of ['page','thumb'])jobs.push(type+'-'+String(n).padStart(3,'0')+(i===1?'.webp':'.jpg'));
  for(let k=0;k<jobs.length;k+=8)await Promise.all(jobs.slice(k,k+8).map(path=>check('vol-'+i+'/textbook/'+path,resolve(folder,'public/textbook',path))));
  console.log('OK vol-',i,'132 pages, 132 thumbnails, 63 scene previews, production HTML');
}
