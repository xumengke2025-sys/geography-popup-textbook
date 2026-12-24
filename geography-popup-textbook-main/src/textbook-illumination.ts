import {frontPanel,arcade,vignette} from '../../atlas/shared/atelier';
import { paintLuminary } from './textbook-celestial';
import { THREE as T } from './reference/engine.js';
import { INSTRUMENT_LIGHT_LAYER } from './textbook-solid-materials';

// Small painted panels on the actual surfaces of the instruments. All dimensions
// below use a local drawing scale, including the line work inside each leaf.
export type Miniature='port'|'atlas'|'sprig'|'zephyr'|'town'|'night'|'grove'|'chart'|'border'|'compass'|'sun'|'tracery'|'tide'|'firmament'|'ecliptic'|'selector'|'arabesque'|'astrolabe'|'windrose'|'witness';
const TAU=2*Math.PI, blue='#102f53', lapis='#23518a', gold='#ebbb55', pale='#fff0b0', ink='#221921', red='#ad3027', teal='#137067', vellum='#f5deb0';
function limning(ctx:CanvasRenderingContext2D,W:number,H:number,kind:Miniature){
  let seed=83;
  const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  const c=ctx;
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  function circle(x:number,y:number,r:number,color:string,stroke='',width=.55){
    c.beginPath();c.arc(x,y,r,0,TAU);if(color){c.fillStyle=color;c.fill()}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
  }
  function path(commands:string,fill:string,stroke=ink,w=.55){
    const p=new Path2D(commands);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke(p)}
  }
  function line(x:number,y:number,u:number,v:number,color:string,w=.6){
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
  }
  function at(x:number,y:number,scale:number,angle:number,paint:()=>void){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);paint();c.restore()
  }
  function star(x:number,y:number,r:number,fill=gold){
    at(x,y,r,0,()=>path('M0 -1 L.17 -.29 .66 -.66 .3 -.14 1 0 .3 .14 .66 .66 .16 .29 0 1 -.16 .29 -.66 .66 -.3 .14 -1 0 -.3 -.14 -.66 -.66 -.17 -.29Z',fill,''))
  }
  function rose(x:number,y:number,r:number,col=red){
    for(let j=0;j<5;j++)circle(x+Math.sin(j*TAU/5)*r*.53,y+Math.cos(j*TAU/5)*r*.53,r*.48,col,gold,.1*r);
    circle(x,y,r*.42,gold,ink,.09*r);circle(x-r*.07,y-r*.07,r*.2,pale)
  }
  function acanthus(col:string){
    path('M0 0C3 -5 5 -6 6 -10 Q8 -9 8 -7 Q11 -10 12 -14 Q15 -11 14 -9 Q19 -10 21 -15 C24 -8 21 -3 15 -3 Q17 -1 16 1 Q13 -1 10 -1 Q12 2 10 3 C6 -1 4 -1 0 0Z',col,gold,.85);
    path('M0 0Q12 -3 20 -12 M7 -2L8 -7 M10 -4L14 -4 M13 -6L13 -10 M16 -8L20 -8','',pale,.62);
  }
  function border(length:number,width:number){
    rect(0,0,length,width,blue);
    for(const k of [.028,.95])rect(0,k*width,length,.048*width,gold);
    const count=Math.max(1,Math.round(length/(width*1.94))),step=length/count;
    for(let j=0;j<count;j++){
      c.save();c.translate(j*step,.5*width);c.scale(step/60,width/32);
      if(j%2)c.scale(1,-1);
      path('M0 0 C11 -18 24 -12 30 0 S49 16 60 0 M11 -9 C24 -15 27 8 14 9 C3 10 4 -3 12 -2 M49 9 C36 15 33 -8 46 -9 C57 -10 56 3 48 2','',gold,2.05);
      if(j%4===1)holly(14,3,5.45);else rose(14,2,5.4,j%3?red:teal);rose(46,-2,5.5,j%3?teal:red);
      at(29,-1,.92,.06,()=>acanthus(j%2?lapis:teal));
      at(31,1,.92,Math.PI+.06,()=>acanthus(j%2?teal:lapis));
      star(30,0,5,pale);circle(1,0,2,gold);c.restore();
    }
  }
  function frame(b:number){
    for(let j=0;j<4;j++){
      const len=j%2?H:W;
      at([0,W,W,0][j],[0,0,H,H][j],1,j*TAU/4,()=>border(len,b));
    }
    for(const x of [b*.53,W-b*.53])for(const y of [b*.53,H-b*.53]){
      circle(x,y,b*.53,red,gold,.8);star(x,y,b*.45,pale);circle(x,y,b*.14,teal,gold,.5)
    }
  }
  function sun(x:number,y:number,r:number){
    at(x,y,r/18,0,()=>{
      for(let j=0;j<24;j++)at(0,0,1,j*TAU/24,()=>{
        path(j%2?'M-1.7 -10 Q-4 -14 1 -17Q0 -13 1.7 -10Z':'M-1.7 -10L0 -18L1.7 -10Z',j%2?'#df8432':gold,'#582510',.40);
        if(!(j%2))path('M0 -10L0 -17L1.5 -10Z',pale,'')
      });
      paintLuminary(c,0,0,11.5)
    })
  }
  function holly(x:number,y:number,r:number){
    at(x,y,r,0,()=>{
      for(const sign of [-1,1]){
        c.save();c.scale(sign,1);
        path('M0 0Q.16 -.69 .06 -1.11Q.67 -1.02 .89 -1.53Q1.22 -1.17 2.32 -1.74Q1.79 -.94 2.26 -.66Q1.57 -.53 1.48 -.06Q.86 -.46 0 0Z','#0b6244',gold,.102);
        path('M.18 -.09Q1.3 -.76 2 -1.44M.79 -.46L.73 -.96M1.12 -.76L1.67 -.63','',pale,.066);c.restore();
      }
      for(const [a,b] of [[-.44,0],[.39,-.08],[.02,.51]]){
        circle(a,b,.453,'#b32126',gold,.1);circle(a-.095,b-.135,.16,'#ffd2a1');
      }
    })
  }
  function fir(x:number,y:number,s:number){
    at(x,y,s,0,()=>{
      line(0,0,0,-25,'#c88242',2.2);
      for(const [w,v] of [[8,-2],[6.5,-8],[4.7,-14]]){
        at(0,v,w/8,0,()=>{
          path('M0 -16Q-2 -8 -8 0Q-4 1 0 -.6Q4 1 8 0Q3 -5 0 -16Z','#064b3c',gold,.76);
          path('M-6 -2Q-1 -1 4 -6M-2 -10L0 -12L2 -10','',pale,.86);
          circle(-2,-4,1.34,'#dd3824',gold,.43);circle(3,-2,1.1,gold);
        })
      }
      star(0,-25.5,4.3,pale);
    });
  }
  function city(x:number,y:number,s:number){
    at(x,y,s,0,()=>{
      for(let j=-3;j<4;j++){
        const a=7*j,h=11+rand()*7+(j===0?14:j%2?8:0),roof=j%2?red:lapis;
        rect(a-4,-h,8,h,ink);rect(a-3.35,1-h,6.7,h-1,'#e7bd72');rect(a+1,-h,2.2,h,'#9e512c');
        path(`M${a-5} ${1-h} l5 -10 5 10Z`,roof);
        line(a-4,-h,a,-h-8,pale,.52);
        for(let k=0;k<3;k++)rect(a-2.8+2*k,3-h,1.12,3,(k+j)%2?ink:'#ffffcd');
        path(`M${a-5} ${1-h} l5 -10 4 8 -4 -5Z`,'#fff8e7','');
        for(let k=8;k<h;k+=2)line(a-3,k-h,a+1,k-h,'#895532',.44);
        if(j===0){line(a,-h-10,a,-h-17,gold,1);path(`M${a} ${-h-17}l9 2 -9 2Z`,red,gold)}
      }
      path('M-27 0v-9 h4v2h3v-2h4v2h3v-2h4v2h3v-2h4v2h3v-2h4v2h3v-2h4v2h3v-2h4v2h3v-2h4V0Z','#d49a4b');
      path('M-4 0V-4Q0 -12 4 -4V0Z',ink,pale);
      for(const sign of [-1,1])for(let j=0;j<2;j++){
        const x=sign*(7+9*j);
        for(let k=0;k<3;k++)line(x-2+k,-1,x+1+k,-5,'#673b25',.42);
        rect(x-3,-6,1,3,ink);
      }
      line(-28,0,28,0,gold,1.8);
    })
  }
  function hills(x:number,y:number,s:number){
    at(x,y,s,0,()=>{
      path('M-35 0L-23 -16L-20 -13L-12 -27L-6 -21L0 -32L8 -18L12 -23L20 -11L23 -13L35 0Z',teal,gold,1);
      path('M-23 -16L-17 -5L-26 -11ZM-12 -27L-3 -7L-14 -19L-18 -14ZM0 -32L7 -12L0 -21L-5 -18ZM12 -23L22 -6L11 -17L7 -15Z',vellum,ink,.35);
      // Fine parallel cuts follow the shaded slopes of the peaks.
      if(kind==='atlas'||kind==='port'){
        for(const [u,v,w] of [[-23,-16,8],[-12,-27,12],[0,-32,14],[12,-23,10]]){
          for(let i=1;i<w;i++){
            line(u+i*.48,v+i*1.57+1,u+i*.48-1.4,v+i*1.57+3,'#9c744d',.26);
            line(u-i*.44,v+i*1.42+4,u-i*.44-3,v+i*1.42+9,'#0b4145',.34);
          }
        }
      }
      for(let j=0;j<37;j++){
        const x=-25+j*1.37;
        line(x,-2,x+4,-5-(j%10)*1.16,'#082e3a',.48);
        if(j%2)line(x,-7,x+3,-3,'#092d32',.44);
      }
      path('M-34 0Q-21 -7 -8 -3T17 -3T34 0Z','#6e933e',gold);
    })
  }
  function wave(x:number,y:number,s:number){
    at(x,y,s,0,()=>path('M-17 0C-6 0 -10 -9 2 -9 Q11 -9 10 -3 Q7 -7 4 -4Q1 0 18 0M-14 3Q-6 3 -1 -3Q-6 6 14 4','',vellum,.8))
  }
  function chartRose(x:number,y:number,r:number,dark:boolean){
    const borderColor=dark?gold:'#98502b';
    for(const factor of [.38,.46,.67,.8,.92,.98])circle(x,y,r*factor,'',borderColor,.65);
    for(let j=0;j<16;j++)at(x,y,r/50,j*TAU/16,()=>{
      const len=j%2?24:j%4?35:45;
      path(`M-4 0L0 -${len} 4 0`,j%2?gold:red,borderColor,.62);
      path(`M0 0L0 -${len} 4 0`,j%2?teal:lapis,borderColor,.5);
      if(j%2)star(0,-36,3,dark?pale:red);
    });
    circle(x,y,r*.18,blue,gold,1);rose(x,y,r*.135);
  }
  function sky(){
    const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0a1d3a');g.addColorStop(.6,'#19456b');g.addColorStop(1,'#143534');
    c.fillStyle=g;c.fillRect(0,0,W,H);
    for(let j=0;j<115;j++){const x=rand()*W,y=rand()*H; if(j%3)circle(x,y,.26+rand()*.48,gold);else star(x,y,1+rand()*2.5,pale)}
  }
  if(kind==='atlas'||kind==='port'){
    // A winter miniature cut into the board. The two volumes share an arch
    // and horizon, one following the river upstream, the other into harbour.
    const human=kind==='port';
    c.save();c.scale(W/106,H/120);sky();
    const arch='M7 111V48C7 22 34 21 53 6C72 21 99 22 99 48V111Z';
    path(arch,'#12344f',gold,2.05);
    c.save();c.clip(new Path2D(arch));
    for(let i=0;i<57;i++)star(rand()*106,rand()*57,.55+rand()*1.2,pale);
    for(const r of [31,33,38,45])circle(53,41,r,'','#97743b',.43);
    for(let j=0;j<48;j++)at(53,41,1,j*TAU/48,()=>line(0,-33,0,-31.3,gold,.41));
    if(human){
      paintLuminary(c,36,32,12,true);star(70,30,6.2,pale);
      line(51,33,60,27,gold,.48);line(60,27,70,30,gold,.48);
    }else sun(53,31.6,21.8);
    for(const side of [-1,1]){
      at(53+side*34,44,side===1?.95:.8,0,()=>{
        path('M-25 4Q-17 2 -15 -1Q-12 -6 -7 -4Q-3 -12 3 -8Q7 -7 8 -5Q19 -8 21 1L30 4Z','#d1dfd3',ink,.6);
        path('M-17 2H21M-11 -.3H15M-2 -2H8M-4 -6Q1 -11 6 -6','',blue,.6)
      });
    }
    for(const x of [17,89])hills(x,74,1.1);
    if(!human)hills(50,85,1.02);
    path('M0 66Q13 56 34 74T92 65L107 61V117H0Z','#215b51',gold,1.25);
    path('M0 74Q24 74 40 84T88 80L107 72V117H0Z','#123939',gold,.76);
    for(let j=0;j<27;j++){
      const x=rand()*100,y=87+rand()*21;
      line(x,y,x+3,y-1,'#9ca775',.48);
    }
    if(human){
      city(56,80,1.29);
      path('M0 84Q38 79 57 83T106 82V114H0Z','#174766',gold,.85);
      for(let j=0;j<5;j++)wave(14+j*21,96+(j%2)*8,.61);
      at(53,99,1.08,0,()=>{
        path('M-16 -4L17 -6L10 1H-8Z',red,gold,1.1);
        line(0,-3,0,-23,gold,1.05);
        path('M-1 -21Q-7 -21 -14 -6L-1 -7ZM1 -19L12 -8H1Z',vellum,ink,.76);
        path('M0 -23L10 -21L0 -19Z',red,gold,.44);
      });
    }else{
      path('M50 78Q76 81 58 87Q28 96 69 98Q84 99 85 112H37Q61 106 51 102Q10 95 51 86Q70 82 50 78Z','#76acae',gold,.95);
      path('M51 88Q22 95 61 100Q74 102 72 111M40 94Q44 96 54 96','',pale,.82);
      fir(16,106,1.57);fir(30,108,.88);fir(95,98,1.34);fir(80,92,.72);
    }
    c.restore();
    for(const side of [-1,1]){
      const x=53+side*44;
      for(let k=0;k<4;k++)at(x,34+k*18,.75,side<0?-1.22:1.88,()=>acanthus(k%2?teal:lapis));
      star(x,13,4.35);rose(x,109,5);
    }
    line(10,111,96,111,gold,1);line(8,114,98,114,gold,.64);
    holly(53,111,5.64);
    c.restore();
    return;
  }
  if(kind==='sprig'){
    c.clearRect(0,0,W,H);holly(W/2,H*.63,H*.32);return;
  }
  if(kind==='border'){border(W,H);return}
  if(kind==='astrolabe'){
    const r=H*.5;
    sky();
    for(let j=0;j<5;j++)circle(r,r,r*[.30,.58,.79,.86,.97][j],'','#c39b54',.65);
    for(let j=0;j<24;j++)at(r,r,1,j*TAU/24,()=>{
      if(j%3===0)rose(0,-r*.91,3.4);
      else star(0,-r*.91,2.8,pale);
      line(0,-r*.79,0,-r*(j%3===0 ? .26 : .61),'#9b7d49',.44);
      if(j%3===0)at(0,-r*.61,.78,.65,()=>acanthus(teal));
    });
    sun(r,r,r*.3);
    return;
  }
  if(kind==='arabesque'){
    // A less reflective centre for instruments that already have a map or key bed.
    const g=c.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#142d40');g.addColorStop(.55,'#163b43');g.addColorStop(1,'#0c2433');
    c.fillStyle=g;c.fillRect(0,0,W,H);
    const b=Math.min(H*.103,W*.10);
    c.save();c.globalAlpha=.22;
    for(let j=-1;j<W/21+1;j++)for(let k=0;k<=H/21;k++){
      const x=j*21+(k%2)*10.5,y=k*21;
      path(`M${x} ${y}q0 6 10.5 10.5q-10.5 4.5 -10.5 10.5q0 -6 -10.5 -10.5q10.5 -4.5 10.5 -10.5Z`,'','#c09a56',.43);
      star(x,y+10.5,2.4);
    }
    c.restore();
    frame(b);
    const size=Math.min(W,H)/120;
    for(const x of [0,W])for(const y of [0,H]){
      c.save();c.translate(x,y);c.scale(x?-size:size,y?-size:size);
      at(14,16,1,.59,()=>acanthus(teal));
      at(16,14,1,1.88,()=>acanthus(red));
      rose(16,16,4.7);c.restore();
    }
    return;
  }
  if(kind==='selector'){
    // Nine detents, aligned to bindOrreryInstrument's actual pointer angles.
    const r=W/2;
    circle(r,r,r,vellum);circle(r,r,r*.96,blue,gold,.95);
    circle(r,r,r*.86,'#fff0ca',gold,1.25);
    for(let k=0;k<33;k++) {
      const a=-.78*PI+1.56*PI*k/32;
      at(r,r,1,a,()=>{
        line(0,-r*.83,0,-r*(k%4===0 ? .70 : .78),ink,k%4===0 ? 1.4 : .72);
        if(k%4===0)star(0,-r*.91,3,pale);
      });
      if(k%4===0){
        c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink;
        c.font='bold 15px Georgia,serif';c.fillText(String(k/4),r+r*.583*Math.sin(a),r-r*.583*Math.cos(a));
      }
    }
    sun(r,r,r*.37);rose(r,r*1.655,5);
    for(const sign of [1,-1]){c.save();c.translate(r,r*1.66);c.scale(sign,1);at(3,2,.79,.36,()=>acanthus(teal));c.restore()}
    return;
  }
  if(kind==='witness'){
    const r=W*.5;
    circle(r,r,r,blue,gold,1.5);
    circle(r,r,.91*r,'',gold,1);
    for(let j=0;j<20;j++)at(r,r,1,j*TAU/20,()=>{
      if(j===0)rose(0,-r*.952,2.54,red);
      else if(j%4===0)star(0,-r*.952,2.2,pale);
      else circle(0,-r*.952,.97,gold);
    });
    return;
  }
  if(kind==='zephyr'){
    // Marginal wind head as on a portolan chart. The blowing lips face the dial.
    circle(60,60,60,ink);circle(60,60,57,blue,gold,3);
    for(let i=0;i<32;i++)at(60,60,1,i*TAU/32,()=>line(0,-51,0,-55,i%2?pale:red,2));
    circle(60,60,49,lapis,gold,1.5);
    for(let i=0;i<12;i++)at(60,60,1,i*TAU/12,()=>path('M-5 -47 L0 -21 L5 -47Z','#1a3960',''));
    path('M30 94Q51 78 43 66L39 31Q69 12 76 40L82 49L91 56Q94 60 82 61L85 66L81 74Q87 82 73 83L66 82L66 98Q48 103 30 94Z','#c78347',ink,2);
    path('M45 31Q69 16 75 43L78 50L90 57L80 59Q72 65 79 72L80 79Q75 84 62 77Q60 95 38 93Q56 83 48 65Z',vellum,'');
    circle(60,63,15,'#e29b64');circle(61,61,11,'#efb880');
    path('M49 64Q55 40 72 58 M53 72Q60 80 72 73M59 41Q67 36 75 41 M67 53L75 53 M78 58Q77 55 75 58','',ink,1.55);
    path('M61 47Q66 41 75 45Q69 52 61 47Z',pale,ink,1.55);circle(70,46,2.75,ink);
    path('M72 66Q80 63 89 65L85 68L89 71Q79 73 72 66Z',red,ink,1.6);
    for(const y of [59,67,75])path('M89 67Q97 '+y+' 104 '+y,'',pale,1.7);
    for(const [x,y,r] of [[31,76,10],[27,63,11],[30,45,12],[39,32,13],[55,26,11],[68,28,8],[43,48,9],[41,60,7]]){
      circle(x,y,r,gold,ink,1.7);
      at(x,y,r/10,0,()=>path('M-8 1C-8 -8 5 -9 6 -2S-2 6 -3 1Q-3 -3 1 -2','',ink,1.5));
    }
    for(let i=0;i<7;i++)line(49+i*1.85,90-i*.68,53+i*1.6,84-i*.5,'#894327',.85);
    path('M22 89Q36 79 52 89T91 90Q61 118 22 89Z',teal,gold,1.6);
    for(const x of [40,60,80])star(x,x===60?98:92,4.5);
    return;
  }
  if(kind==='windrose'){
    const r=W/2;
    circle(r,r,r,blue);
    for(const k of [.885,.989])circle(r,r,k*r,'',gold,.92);
    for(let j=0;j<72;j++)at(r,r,1,j*TAU/72,()=>{
      if(j%6===0)rose(0,-r*.938,2.46,j%12?teal:red);
      else{
        line(0,-r*.982,0,-r*(j%3 ? .942 : .899),pale,.55);
        if(j%3)circle(0,-r*.915,.62,gold);
      }
    });
    return;
  }
  if(kind==='ecliptic'){
    // Polar engraving only on the upper face of the brass annulus.
    const r=W/2;
    circle(r,r,r,blue);circle(r,r,r-.32,'',gold,.52);circle(r,r,r*.931,'',gold,.46);
    for(let k=0;k<72;k++)at(r,r,1,k*TAU/72,()=>{
      if(k%6===3)rose(0,-r*.965,1.6);
      else if(k%2)star(0,-r*.965,1.4,pale);
      else line(0,-r*.982,0,-r*(k%6 ? .954 : .938),pale,k%6 ? .38 : .68);
      if(k%2===0)for(const s of [-1,1])circle(s*2.28,-r*.966,.33,gold);
    });
    return;
  }
  if(kind==='tracery'){
    rect(0,0,W,H,blue);
    for(let j=0;j<2;j++)at(W/2,H/2,1,PI*j,()=>{
      path(`M0 0L${W*.5} ${-H*.41}L${W*.5} ${H*.41}Z`,red,gold,.9);
      const count=Math.floor(W*.38/H);
      for(let k=1;k<=count;k++)star(k*H*1.12,0,k/count*H*.32,pale);
    });
    return;
  }
  if(kind==='sun'||kind==='compass'){
    rect(0,0,W,H,vellum);
    const r=H/2;
    if(kind==='sun'){
      circle(r,r,.97*r,blue,gold,1);circle(r,r,.84*r,vellum,gold,1.3);
      for(let j=0;j<32;j++)star(r+.91*r*Math.cos(j*TAU/32),r+.91*r*Math.sin(j*TAU/32),r*.049,j%2?pale:gold);
      sun(r,r*1.37,r*.394);
      for(const side of [-1,1]){c.save();c.translate(r,r);c.scale(side,1);at(r*.42, r*.43,.76,.22,()=>acanthus(teal));c.restore()}
    }else{
      circle(r,r,r,blue);circle(r,r,r*.84,vellum,gold,1.1);
      for(let j=0;j<20;j++)at(r,r,1,j*TAU/20,()=>{
        at(0,-.875*r,r/86,0,()=>acanthus(j%2?red:teal));
        if(j%2)rose(0,-.72*r,r*.055,red);
      });
      c.globalAlpha=.6;chartRose(r,r,.68*r,false);c.globalAlpha=1;
    }
    return;
  }
  if(kind==='chart'){
    rect(0,0,W,H,'#e8d2a1');
    for(let j=0;j<13;j++){
      line(.14*W,.74*H,W,j*H/12,'#c09662',.31);line(.83*W,.31*H,0,j*H/12,'#bd9358',.31);
    }
    for(let j=0;j<70;j++){
      const x=rand()*W,y=rand()*H;
      path(`M${x} ${y}l2 -3 2 3M${x+2} ${y}l2 -2 2 2`,'','#968052',.4);
    }
    chartRose(W*.494,H*.21,14,false);chartRose(W*.245,H*.69,9,false);chartRose(W*.79,H*.65,9,false);
    c.strokeStyle='#8f4929';c.lineWidth=.75;c.strokeRect(1,1,W-2,H-2);return;
  }
  if(kind==='firmament'){
    // Keep the graph and the cross-hair on an unbroken, matte background.
    const g=c.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#152442'); g.addColorStop(1,'#091a26');
    c.fillStyle=g;c.fillRect(0,0,W,H);
    for(const side of [1,-1]){
      c.save();c.translate(side>0?0:W,0);c.scale(side,1);
      line(2,2,2,H-3,gold,1.2);line(4,2,4,H-3,'#926644',.55);
      line(0,H-3,W/2,H-3,gold,1);
      for(let i=0;i<6;i++)star(8,16+i*17,2.5);
      at(5,10,.43,-.25,()=>acanthus(teal));
      rose(7,H-9,4);
      c.restore();
    }
    return;
  }
  sky();
  if(kind==='night'){
    for(let j=0;j<8;j++)circle(W/2,H/2,H*(.12+j*.041),'','#b48845',.42);
    for(let j=0;j<24;j++)at(W/2,H/2,1,j*TAU/24,()=>{
      line(0,H*.27,0,H*.45,gold,j%3 ? .3 :.68);
      if(j%3===0)star(0,H*.405,2.3);
    });
    sun(W*.166,H*.24,H*.133);paintLuminary(c,W*.837,H*.23,12,true);
  }else{
    const maritime=kind==='tide';
    for(const side of [-1,1]){
      const x=side===-1?W*.231:W*.769;
      hills(x,H*.49,Math.min(W/175,H/68));
      if(kind==='town'){
        const scale=Math.min(W/198,1.1);
        city(x,H*.66,scale);
        fir(x+side*28*scale,H*.685,scale*1.12);
      }
      if(kind==='grove')for(let k=0;k<8;k++){
        const v=H*.65+rand()*12,u=x-26+rand()*54;
        line(u,v,u,v-11,gold,1);circle(u,v-11,4,teal,gold,.5);
      }
      for(let k=0;k<3;k++)wave(x-6+k*5,H*(.69+.047*k),maritime ? .8 :.48);
    }
    if(maritime){
      at(W*.5,H*.41,.94,0,()=>{
        path('M-19 0L22 -3L11 6H-12Z',red,gold,1.5);line(0,0,0,-31,gold,1.5);
        path('M2 -27L16 -8H2Z M-2 -25Q-20 -19 -15 -6L-2 -5Z',vellum,gold);
        wave(0,11,1.3)
      });
    }
  }
  frame(Math.min(H*.103,10.5));
}
const PI=Math.PI;
export function illuminationMaterial(kind:Miniature,w:number,h:number,round=false){
  const canvas=document.createElement('canvas');
  const aspect=w/h;
  canvas.width=kind==='ecliptic'||kind==='windrose'?2048:round?768:Math.min(1536,Math.max(512,Math.round(1800*aspect)));
  canvas.height=Math.min(2048,Math.max(72,Math.round(canvas.width/aspect)));
  const ctx=canvas.getContext('2d')!,height=kind==='border'?32:120;
  ctx.scale(canvas.width/(height*aspect),canvas.height/height);
  ctx.lineCap='round';ctx.lineJoin='round';limning(ctx,height*aspect,height,kind);
  if(kind==='sun'||kind==='compass'||String(kind)==='zephyr'){
    const d=Math.min(height,height*aspect);
    ctx.save();ctx.beginPath();ctx.arc(height*aspect/2,height/2,d*.477,0,TAU);ctx.clip();
    ctx.fillStyle='#15335b';ctx.fillRect(0,0,height*aspect,height);
    vignette(ctx,kind==='sun'?'sol':kind==='compass'?'rose':'wind',height*aspect/2,height/2,d*.94);
    ctx.restore();
  }
  if(String(kind)==='ecliptic')arcade(ctx,height/2,height/2,height/2,36,true);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=12;
  const mat=new T.MeshStandardMaterial({map:tex,metalness:.21,roughness:.51,envMapIntensity:.56});
  return mat;
}
export function illuminatedPanel(parent:any,kind:Miniature,w:number,h:number,x:number,y:number,z:number,flat=true,round=false){
  const mat=illuminationMaterial(kind,w,h,round);
  const bore=kind==='windrose' ? .441 : kind==='witness' ? .45 : kind==='ecliptic' ? .465 : 0;
  const geom=bore ? new T.RingGeometry(w*bore,w/2,192)
    : round ? new T.CircleGeometry(w/2,96) : new T.PlaneGeometry(w,h);
  const mesh=new T.Mesh(geom,mat);
  if(flat)mesh.rotation.x=-PI/2;
  mesh.position.set(x,y,z);mesh.layers.enable(INSTRUMENT_LIGHT_LAYER);
  mesh.receiveShadow=true;mesh.name='Painted inlay · '+kind;mesh.userData.instrumentAssembly=true;mesh.userData.ornament=true;
  mesh.raycast=()=>{};parent.add(mesh);
  return mesh;
}

export function frontispieceMap(kind:'atlas'|'port'){
  const canvas=document.createElement('canvas');
  canvas.width=1350;canvas.height=1530;
  const c=canvas.getContext('2d')!;c.scale(1350/106,1530/120);
  c.lineCap='round';c.lineJoin='round';if(!frontPanel(c,kind==='port'))limning(c,106,120,kind);
  const texture=new T.CanvasTexture(canvas);texture.flipY=false;
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=12;
  return texture;
}
