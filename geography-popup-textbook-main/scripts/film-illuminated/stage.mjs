import {createServer} from 'node:http';
import {createReadStream,statSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const folder=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../dist');
const types={js:'application/javascript',html:'text/html',json:'application/json',css:'text/css',webp:'image/webp',jpg:'image/jpeg',png:'image/png',svg:'image/svg+xml',woff2:'font/woff2',woff:'font/woff',glb:'model/gltf-binary',wasm:'application/wasm'};
const net=createServer((q,s)=>{
 try{
  const url=new URL(q.url,'http://127.0.0.1');
  const item=path.resolve(folder,decodeURIComponent(url.pathname.slice(1))||'index.html');
  if(!item.startsWith(folder+path.sep)) throw Error('path');
  const {size}=statSync(item);
  s.writeHead(200,{'Content-Type':types[item.split('.').pop()]||'application/octet-stream','Content-Length':size,'Cache-Control':'max-age=3600'});
  createReadStream(item).pipe(s);
 }catch{s.writeHead(404);s.end()}
});
await new Promise(resolve=>net.listen(0,'127.0.0.1',resolve));
net.unref();export const address='http://127.0.0.1:'+net.address().port;
