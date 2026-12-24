import {address} from './stage.mjs';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
export const dir=path.dirname(fileURLToPath(import.meta.url));
assert.ok(/^D:\\/i.test(dir)&&dir.includes('_render-temp'));
process.env.TEMP=process.env.TMP=process.env.TMPDIR=dir;
export const browser=await chromium.launch({channel:'msedge',args:['--ignore-gpu-blocklist','--force-high-performance-gpu','--use-angle=d3d11','--force_high_performance_gpu','--disk-cache-dir='+path.join(dir,'cache-'+process.pid),'--disable-background-timer-throttling','--disable-renderer-backgrounding']});
export function save(s,name){
 const f=path.resolve(dir,name+'.jpg');assert.ok(f.startsWith(dir+path.sep));
 fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,Buffer.from(s,'base64'));assert.ok(fs.statSync(f).size>5800);return f;
}
export async function scene(id,quality='test'){
 const p=await browser.newPage({viewport:{width:quality==='test'?432:990,height:quality==='test'?768:1760},reducedMotion:'reduce'});
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-1200))});
 p.on('pageerror',e=>console.error(id,e.message));
 p.setDefaultTimeout(30000);
 await p.goto(address+'/?3d&inspect'+(id==='cover'?'':'&figure='+id));
 await p.waitForFunction(id=>window.textbookDiagnostics?.ready&&(id==='cover'||(window.textbookDiagnostics.active===id&&!window.textbookDiagnostics.figureBusy&&window.textbookDebug.hasMuseumExhibit)),id);
 const data=await p.evaluate(async ({id,quality})=>{
  const b=window.b=window.textbookDebug;
  const draw=b.update.bind(b);b.update=()=>{};b.reduced=false;b.running=false;
  b.setGlass([]);b.glass.setRects=()=>{};
  b.sceneView='detail';b.controlInset=b.processNoteInset=b.processNoteLeftInset=b.observationInset=0;
  if(quality!=='test'){b.setQuality('高');b.post.ao.configuration.halfRes=true}
  const c=document.createElement('canvas');c.width=quality==='test'?432:1080;c.height=c.width/9*16;
  const g=c.getContext('2d',{alpha:false});g.imageSmoothingQuality='high';window.g=g;
  const v=()=>b.camera.position.clone().set(0,0,0);
  window.nums=arr=>Array.from(arr,x=>+x.toFixed(2));
  window.box=a=>{if(typeof a==='function')a=a();return a&&[nums(a.getCenter(v()).toArray()),nums(a.getSize(v()).toArray())]};
  window.xyz=([x,y,z],width,elev,yaw)=>{const d=width/(2*b.camera.aspect*Math.tan(b.camera.fov*Math.PI/360)),a=elev*Math.PI/180,r=yaw*Math.PI/180;return {focus:[x,y,z],position:[x+d*Math.cos(a)*Math.sin(r),y+d*Math.sin(a),z+d*Math.cos(a)*Math.cos(r)]}};
  b.cameraMotion.step=()=>window.pose;
  b.renderer.shadowMap.autoUpdate=true;
  // Use the scene depth buffer for a shallow, adjustable plane of focus.
  const comp=b.post.composer,mat=comp.passes.at(-1).fullscreenMaterial;
  const film={dusk:{value:0},focal:{value:300},iris:{value:35},shade:{value:1},filmDepth:{value:comp.depthTexture}};
  Object.assign(mat.uniforms,film);
  const irisShader=`
    uniform float dusk,focal,iris,shade;
    uniform highp sampler2D filmDepth;
    float viewDist(vec2 xy) {
      float d=texture2D(filmDepth,xy).r;
      return 180000.0 / (9000.0-d*8980.0);
    }
    vec3 lensAt(vec2 xy, vec3 base) {
      float z=viewDist(xy);
      float ratio=abs(1.0-focal/z);
      float coc=min(12.,iris*max(0.,ratio-.027));
      float rscale=resolution.x/1080.;
      vec3 sum=base; float denom=1.;
      vec2 d=vec2(1.,0.);
      mat2 rotate=mat2(-.73736888,.67549029,-.67549029,-.73736888);
      if(coc>.32) {
        for(int j=0;j<42;j++){
          d=rotate*d;
          vec2 uv1=xy+d*sqrt((float(j)+.5)/42.)*(coc*rscale)*texelSize;
          vec3 col=texture2D(inputBuffer,uv1).rgb;
          float dep=viewDist(uv1);
          float w=(1.+min(1.,dot(col,vec3(.23,.67,.1))*.48));
          w*=smoothstep(-.045,.0,(dep-z)/focal)+.025;
          sum+=col*w;denom+=w;
        }
      }
      vec3 focused=mix(base,sum/denom,smoothstep(.32,1.45,coc));
      vec3 flare=vec3(0.);
      for(int i=0;i<16;i++){
        d=rotate*d;
        vec3 pix=texture2D(inputBuffer,xy+d*(float(i)+1.)*1.3*rscale*texelSize).rgb;
        flare+=min(vec3(3.),max(pix-vec3(.9),vec3(.0)));
      }
      vec2 p=xy-.5;
      float edge=1.-.88*dot(p,p);
      return (focused+flare*vec3(.008,.006,.003))*edge*shade;
    }
  `;
  mat.fragmentShader=mat.fragmentShader.replace('void main(){ vec4 color0',irisShader+'void main(){ vec4 color0')
    .replace('e1MainImage(color0, UV, color1);','color0.rgb=lensAt(UV,color0.rgb); e1MainImage(color0, UV, color1);')
    .replace('gl_FragColor=color0;',`
       vec3 co=clamp(color0.rgb,0.,1.);
       co=co+(.18*co*(1.-co)*(2.*co-1.));
       float lum=dot(co,vec3(.23,.65,.12));
       co=mix(vec3(lum),co,1.09);
       co+=vec3(-.002,.002,.009)*pow(1.-lum,4.);
       vec3 duskCol=co*vec3(.29,.47,.83)+vec3(.003,.009,.022);
       float gilt=smoothstep(.035,.19,co.r-co.b);
       duskCol=mix(duskCol,co*vec3(1.,.81,.63),.74*gilt);
       co=mix(co,duskCol,dusk)+sin(3.14159*dusk)*vec3(.10,.00,-.05)*co;
       gl_FragColor=vec4(co,1.);
    `);
  if(!mat.fragmentShader.includes('color0.rgb=lensAt'))throw Error('no post hook');
  mat.needsUpdate=true;
  const focusLens=cam=>{
    film.dusk.value=window.twilight||0;film.focal.value=cam[3]/(2*b.camera.aspect*Math.tan(b.camera.fov*Math.PI/360))+(cam[7]??0);
    film.iris.value=cam[6]??38;film.shade.value=cam[8]??1.05;
    film.filmDepth.value=comp.depthTexture;
  };
  window.shot=(cam,phase=0,choice=0,dt=0,snap=false,alpha=1)=>{
    focusLens(cam);window.pose=xyz(cam.slice(0,3),...cam.slice(3));
    b.reduced=snap;if(b.museum)b.setFigure(phase,choice);
    draw(dt);b.reduced=false;
    if(!b.contextAvailable)throw Error('lost GL');
    if(alpha){g.globalAlpha=alpha;g.drawImage(b.renderer.domElement,0,0,c.width,c.height)}
  };
  window.jpeg=()=>c.toDataURL('image/jpeg',quality==='test'?.95:.972).split(',')[1];
  const gl=b.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  const info={id,gl:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'',size:[gl.drawingBufferWidth,gl.drawingBufferHeight],spread:b.book.position};
  if(b.museum){const base=b.museumDirection();Object.assign(info,{origin:nums(b.museumSeatOrigin.toArray()),angles:nums([Math.atan2(base.y,Math.hypot(base.x,base.z))*180/Math.PI,Math.atan2(base.x,base.z)*180/Math.PI]),all:box(b.museumController.exhibitBounds),subjects:Object.fromEntries(b.museumInspectionTargets.map(t=>[t.target,box(t.bounds)]))})}
  else info.dims=b.book.dims;
  return info;
 },{id,quality});p.meta=data;return p;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 try{
 for(const id of process.argv.slice(2)){
  const p=await scene(id,id==='cover'?'high':'test');const meta=p.meta;
  console.log(JSON.stringify(meta));
  const cam=id==='cover'?[98,14,0,239,62,-17]:[...meta.all[0],meta.all[1][0]*.96,...meta.angles];
  const f=save(await p.evaluate(cam=>{shot(cam,.4,0,.03,true);return jpeg()},cam),'scout/'+id);
  if(id==='cover'){console.log(fs.realpathSync(f),fs.statSync(f).size);assert.equal(path.parse(fs.realpathSync(f)).root.toUpperCase(),'D:\\')}
  await p.close();
 }
 }finally{await browser.close()}
}

