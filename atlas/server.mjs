import {createServer} from 'node:http';
import {statSync,createReadStream,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,sep,extname} from 'node:path';
import {spawn} from 'node:child_process';
const home=fileURLToPath(new URL('.',import.meta.url)),root=resolve(home,'dist');
const host='127.0.0.1',port=4176,url='http://'+host+':'+port+'/';
const version=()=>readFileSync(resolve(root,'edition.txt'),'utf8').trim();
const open=()=>{
  if(!process.argv.includes('--no-open')&&process.platform==='win32')
    spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{detached:true,stdio:'ignore',windowsHide:true}).unref();
};
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json; charset=utf-8','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.txt':'text/plain; charset=utf-8','.woff':'font/woff','.woff2':'font/woff2','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
const server=createServer((req,res)=>{
  if(req.headers.host!==host+':'+port||!['GET','HEAD'].includes(req.method)){res.writeHead(403);res.end();return}
  try{
    const path=decodeURIComponent(new URL(req.url,url).pathname);
    const file=resolve(root,'.'+path+(path.endsWith('/')?'index.html':''));
    if(!file.startsWith(root+sep)||path.includes('\\')||path.includes(':'))throw Error();
    const st=statSync(file);
    if(!st.isFile())throw Error();
    res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream');
    res.setHeader('Cache-Control','no-cache');res.setHeader('Content-Length',st.size);
    res.setHeader('X-Content-Type-Options','nosniff');
    if(req.method==='HEAD'){res.end();return}
    const stream=createReadStream(file);stream.on('error',()=>res.destroy());stream.pipe(res);
  }catch{res.writeHead(404);res.end('Not found')}
});
server.on('error',async e=>{
  if(e.code==='EADDRINUSE'){
    try{
      const got=await fetch(url+'edition.txt',{signal:AbortSignal.timeout(2000)});
      if(got.ok&&(await got.text()).trim()===version()){open();return}
    }catch{}
  }
  console.error('无法启动本机双册入口。',e.message);process.exitCode=1;
});
server.listen(port,host,()=>{console.log('地球现场 · 双册离线版 '+url);open()});
