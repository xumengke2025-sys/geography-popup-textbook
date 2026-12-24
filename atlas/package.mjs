import './catalog.mjs';
import {mkdirSync,cpSync,copyFileSync,readFileSync,writeFileSync,existsSync,statfsSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const home=fileURLToPath(new URL('../',import.meta.url));
const dest=resolve(home,'地球现场_双册离线版'),web=resolve(dest,'dist'),main=resolve(home,'geography-popup-textbook-main');
const free=statfsSync(home);
if(!/^D:/i.test(dest)||free.bavail*free.bsize<2e9)throw Error('D: space unavailable');
const runtime=resolve(dest,'runtime');
mkdirSync(runtime,{recursive:true});
mkdirSync(web,{recursive:true});
const hash=createHash('sha256');
for(const i of [1,2]){
 const book=resolve(home,'geography-popup-textbook-'+(i===1?'main':'book2'),'dist');
 hash.update(readFileSync(resolve(book,'index.html')));
 cpSync(book,resolve(web,'vol-'+i),{recursive:true});
}
const runtimeSrc=resolve(main,'release/地球现场_离线版/runtime');
if(!existsSync(resolve(runtimeSrc,'LICENSE.txt')))throw Error('Portable Node license missing');
for(const name of ['node.exe','LICENSE.txt']){
 const src=resolve(runtimeSrc,name),dst=resolve(runtime,name);
 if(!existsSync(dst)||!readFileSync(src).equals(readFileSync(dst)))copyFileSync(src,dst);
}
copyFileSync(resolve(main,'docs/THREE-LICENSE.txt'),resolve(dest,'THREE-LICENSE.txt'));
const notices=readFileSync(resolve(main,'docs/THIRD_PARTY_NOTICES.txt'),'utf8').replaceAll('dist/','dist/vol-1/').replace(/Node\.js [\d.]+ /,'Node.js '+process.version+' ');
writeFileSync(resolve(dest,'THIRD_PARTY_NOTICES.txt'),notices+'\n本版同时收录人教版《地理 必修 第二册》原页（dist/vol-2/textbook）。教材版权归原权利人所有，仅供本地学习使用。\n');
copyFileSync(resolve(home,'atlas/server.mjs'),resolve(dest,'server.mjs'));
copyFileSync(resolve(home,'atlas/index.html'),resolve(web,'index.html'));
hash.update(readFileSync(resolve(web,'index.html')));
const catalog=JSON.parse(readFileSync(resolve(home,'_render-temp/review/catalog.json'),'utf8'));
for(const [i,book] of catalog.entries())for(const row of book){
 const volume='vol-'+(i+1);
 const path=['museum','specimens'].flatMap(group=>['webp','jpg'].map(ext=>volume+'/textbook/'+group+'/'+row.id+'.'+ext)).find(name=>existsSync(resolve(web,name)));
 if(!path)throw Error('Missing plate '+row.id);
 row.art=path;
}
writeFileSync(resolve(web,'catalog.json'),JSON.stringify(catalog.map(book=>book.map(({note,...rest})=>rest))));
writeFileSync(resolve(web,'edition.txt'),'fieldbook-dual-'+hash.digest('hex').slice(0,12));
const launcher=[
 '@echo off','setlocal','cd /d "%~dp0"','if /i not "%~d0"=="D:" (echo Please start this edition on D: & pause & exit /b 1)',
 'if not exist "_render-temp" mkdir "_render-temp"','if not exist "_render-temp" exit /b 1',
 'set "TEMP=%~dp0_render-temp"','set "TMP=%TEMP%"','set "TMPDIR=%TEMP%"','set "NODE_COMPILE_CACHE=%TEMP%\\node-cache"','set "XDG_CACHE_HOME=%TEMP%\\cache"',
 '"%~dp0runtime\\node.exe" "%~dp0server.mjs" %*','if errorlevel 1 pause'
].join('\r\n')+'\r\n';
writeFileSync(resolve(dest,'打开地球现场.cmd'),launcher);
writeFileSync(resolve(dest,'使用说明.txt'),'保留整个文件夹，在 D 盘双击「打开地球现场.cmd」。本地服务只监听 127.0.0.1:4176，关闭命令窗口即可停止。无需联网或安装运行库。\r\n双册共 126 个演示。可在书桌搜索图号、页码或问题，点缩略图进入课本。试读路线见核查清单。可用换册按钮回到双册书桌。两册记录独立，旧单册端口中的本地书签不会自动迁移。\r\n示例参数用于推理，具体条件见每题的模型说明。点击原页可对照教材。\r\n');
console.log('Ready',dest);

