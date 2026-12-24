import {vignette,marginArt} from '../../atlas/shared/atelier';
import { contents, LAST_PRINTED_PAGE, PAGE_H, PAGE_W, TITLE } from './textbook-catalog';
import { paintLuminary } from './textbook-celestial';

/** The facsimile, its interactive regions and the turning leaf share one frame
 * in millimetres. Nothing is painted across the image or cropped from its edges. */
export const pageHeight=236, pageTop=7, pageWidth=pageHeight*PAGE_W/PAGE_H;
export const pageLeft=(pdf:number)=>pdf%2?184-pageWidth:6;
const tau=Math.PI*2, blue='#132f54', jade='#145448', red='#982e28', foil='#daab51', ink='#674021', silk='#ffeba3';
const roman=['I','II','III','IV','V','VI','VII'];
type Context=CanvasRenderingContext2D;

export function illuminateLeaf(c:Context,pdf:number,left:boolean,image?:HTMLImageElement){
  const number=pdf-5;
  const ch=contents.reduce((n,item,i)=>number>=item.page?i:n,-1);
  const opening=contents[ch]?.page===number;
  const volume=TITLE.endsWith('一')?1:2;
  const accent=(volume===1?[blue,'#215066','#155163','#733323',jade,'#762528']:[jade,'#263e62','#7a3624','#185064',jade])[ch]??blue;
  const x=left?184-pageWidth:6, border=184-pageWidth;
  c.save();c.lineJoin='round';c.lineCap='round';
  function line(d:string,color:string,w=.27,fill=''){
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(w){c.strokeStyle=color;c.lineWidth=w;c.stroke(p)}
  }
  function dot(u:number,v:number,r:number,col:string){
    c.fillStyle=col;c.beginPath();c.arc(u,v,r,0,tau);c.fill();
  }
  function at(u:number,v:number,s:number,a:number,fn:()=>void){
    c.save();c.translate(u,v);c.rotate(a);c.scale(s,s);fn();c.restore();
  }
  function star(u:number,v:number,r:number,color=foil){
    at(u,v,r,0,()=>line('M0 -1.45L.18 -.39 .64 -.66 .4 -.14 1 0 .4 .14 .64 .66 .18 .39 0 1.45 -.18 .39 -.64 .66 -.4 .14 -1 0 -.4 -.14 -.64 -.66 -.18 -.39Z',ink,.075,color));
  }
  function leaf(color:string,holly=false){
    line(holly?'M0 0Q4 -1 4 -4Q6 -2 9 -4Q10 -2 14 0Q10 1 9 4Q5 2 4 4Q4 1 0 0Z':
      'M0 0C6 -1 3 -4 8 -4L7 -2Q11 -2 14 0Q13 2 9 3L10 4Q6 5 5 3Q2 0 0 0Z',ink,.24,color);
    line('M1 0Q6 .5 12 0 M4.5 .1L6 -2 M6 0L8 2M8 0L10 -1.1',silk,.23);
  }
  function berries(){
    for(const [u,v] of [[0,0],[1.45,-.87],[1.36,1.04]]){
      dot(u,v,1.08,foil);dot(u,v,.92,red);dot(u-.24,v-.36,.24,silk);
    }
  }
  // The ivy follows a pen-drawn double S. Its edge is gilded, the veins are left pale.
  function flourish(n:number){
    for(let j=0;j<n;j++){
      c.save();c.translate(0,j*17);if(j%2)c.scale(-1,1);
      line('M0 0C-12 3 6 15 0 17M-3.2 4Q3 2 3 6C3 9 -1 9 -.7 6Q-.5 5 1 6',ink,.68);
      line('M0 0C-12 3 6 15 0 17M-3.2 4Q3 2 3 6C3 9 -1 9 -.7 6Q-.5 5 1 6',foil,.39);
      at(-3,6,.64,1.5,()=>leaf(j%2?jade:accent));
      at(.45,11,.47,-.77,()=>leaf(j%2?accent:jade));
      dot(.9,6,.96,foil);dot(.9,6,.68,j%2?red:blue);star(3.65,13,1.07);
      c.restore();
    }
  }
  // The marks are cut for the narrow fore-edge. Keep the outlines legible
  // at spread scale and reserve a separate space under them for the numeral.
  function chapterMark(){
    const label=contents[ch].title;
    const fine=(d:string)=>line(d,silk,.43);
    const water=()=>fine('M-3 1.7Q-2 .9 -1 1.7T1 1.7T3 1.7 M-2.5 2.8Q-1.5 2 -.5 2.8T1.5 2.8');
    if(label==='附录'){
      fine('M-3 -2Q-2 -3 0 -1.8Q2 -3 3 -2V2.5Q1 2 0 3Q-1 2 -3 2.5Z M0 -1.8V3');
    }else if(volume===1&&ch===0){
      dot(0,0,2.74,silk);dot(0,0,2.34,accent);star(0,0,1.5);
      fine('M-3 2L3 -2');dot(2.3,-1.54,.63,silk);
    }else if(volume===1&&ch===1){
      fine('M-3 -1.6H.7C4 -1.6 2 -4 .9 -3 M-3 -.25H2.2C4 -.25 3 1.7 2 .8 M-2 1.2H-.2C2 1.2 1 3.9 -.3 2.7');
    }else if(volume===1&&ch===2){
      line('M0 -3.2Q-2.2 -2 -2.4 -.2H0ZM.55 -2.7L2.55 -.2H.55Z M-3 .2H3L1.7 1.1H-1.7Z',foil,.16,silk);water();
    }else if(volume===1&&ch===3){
      line('M-3.2 2.3L-1.8 -1.4L-1 -.4L.45 -3.2L3.3 2.3Z',silk,.42,jade);
      fine('M-1 -.4L.24 -1.2L1 -.45 M.45 -3.2L1.5 1');
    }else if((volume===1&&ch===4)||(volume===2&&ch===4)){
      line('M0 -3.5L-2.3 -.9H-1.1L-3 1.1H3L1.1 -.9H2.3Z',silk,.35,jade);
      if(volume===2)water();else fine('M0 0V2.5 M-2 2.5H2');
    }else if(volume===1){
      line('M.2 -3H2L.3 -.5H2L-1.7 3.2L-.6 .4H-2.4Z',silk,.24,foil);
    }else if(ch===0){
      for(const s of [-1,1]){dot(1.7*s,-.7,.83,foil);dot(1.7*s,1.5,1.24,foil)}
      dot(0,-1.8,1.2,accent);dot(0,-1.8,.96,silk);
      line('M-1.36 2.8V.9Q0 -2 1.36 .9V2.8Z',accent,.28,silk);
    }else if(ch===1){
      line('M-3 2.7V-1H-1.2V-1.7L0 -3.5L1.2 -1.7V-1H3V2.7Z',foil,.22,silk);
      line('M0 2.7V.95 M0 -.2V-1.2 M-2 .1V1M2 .1V1',accent,.73);
    }else if(ch===2){
      fine('M-2.8 3L2.4 -2.7');
      for(let j=-1;j<=1;j++)at(j*1.2,-j*1.2,.95,-.89,()=>line('M0 0Q-2 -.5 -1.6 -2Q.1 -1.6 0 0 M0 .3Q-2 1 -1.6 2.4Q.1 1.9 0 .3',silk,.18,foil));
    }else{
      for(let j=0;j<4;j++)at(0,0,1,tau*j/4,()=>line('M0 -3.5L-.86 0H.86Z',silk,.22,j%2?red:foil));
      dot(0,0,.63,silk);
    }
  }
  function winter(){
    at(0,0,.99,-1.95,()=>leaf(jade,true));
    at(0,.2,.67,-.97,()=>leaf('#286749',true));
    at(.4,0,.8,-.12,()=>leaf(jade,true));
    berries();
  }

  // A warm ground beneath the page, lighter under the printed text and maps.
  const ground=c.createLinearGradient(0,0,190,215);
  ground.addColorStop(0,'#efdbb0');ground.addColorStop(.31,'#fffaed');
  ground.addColorStop(.71,'#fdf5de');ground.addColorStop(1,'#efdcb9');
  c.fillStyle=ground;c.fillRect(0,0,190,250);
  let seed=313+pdf;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  // Tiny fibres are restricted to the border. The original ink stays sharp.
  for(let i=0;i<930;i++){
    const u=rand()*190,v=rand()*250;
    if(u<x||u>x+pageWidth||v<7||v>243){
      c.fillStyle=i%2?'#9350233d':'#ffffe9a8';c.fillRect(u,v,rand()*.55,.15);
    }
  }
  c.fillStyle='#fffaed90';c.fillRect(x,7,pageWidth,236);
  if(image){
    c.save();c.globalCompositeOperation='multiply';c.imageSmoothingQuality='high';
    c.drawImage(image,x,pageTop,pageWidth,pageHeight);c.restore();
  }
  // On the unprinted board liners only, add a bookplate. This never
  // replaces a numbered page, a title leaf or an intentionally blank scan.
  if(!pdf){
    const cx=left?99:91, cy=left?111:123;
    at(cx,cy,left?1:.72,0,()=>{
      const ring=(r:number,width:number,color:string)=>{
        c.beginPath();c.arc(0,0,r,0,tau);c.lineWidth=width;c.strokeStyle=color;c.stroke();
      };
      const ray=(end:number)=>line('M-2 -17 L0 -'+end+' L2 -17 Z',ink,.35,foil);
      const rim=volume===1?blue:jade;
      dot(0,0,51,rim);dot(0,0,43.5,'#fbebcb');
      for(const r of [18,20,24,36,42,44,50])ring(r,r<40 ? .27 : .63, r>=42?foil:ink);
      for(let j=0;j<48;j++)at(0,0,1,tau*j/48,()=>{
        line('M0 -41v'+(j%3?2:4),ink,.47);
        if(j%4===0)star(0,-47,1.95,silk);
        else dot(0,-47,j%2 ? .42 : .72,foil);
        if(j%3===0){
          ray(j%6?28:35);
          line('M0 -17V-'+(j%6?28:35)+'L2 -17Z',ink,.25,j%6?rim:red);
        }
      });
      for(let j=0;j<8;j++)at(0,0,1,tau*j/8+tau/16,()=>{
        star(0,-56,j%2?1.48:2.42,rim);
        line('M-9 -55Q0 -52 9 -55',ink,.29);
      });
      for(let j=0;j<4;j++)at(0,0,1,tau*j/4,()=>{
        line('M-8 -53Q0 -54 0 -67Q0 -54 8 -53',ink,.4,foil);
        dot(0,-67,.91,red);
      });
      dot(0,0,17.7,rim);const moon=left?volume===2:volume===1;
      if(!vignette(c,moon?'luna':'sol',0,0,33))paintLuminary(c,0,0,15.9,moon);
    });
    if(left){
      at(cx,196,1,0,()=>{
        c.textAlign='center';c.fillStyle=volume===1?blue:jade;
        c.font='600 9px FieldSerif,SimSun,serif';
        c.fillText(volume===1?'自 然 地 理':'人 文 地 理',0,0);
        line('M-49 -3H-29M29 -3H49',ink,.43);
        for(const x of [-29,29])star(x,-3,1.9,foil);
        at(0,12,.87,.22,winter);
      });
    }
  }
  // Mirror the outer margin, keeping all folio numbers upright.
  if(!left){c.translate(190,0);c.scale(-1,1)}
  const band=border*.5;
  const wash=c.createLinearGradient(0,0,190,0);
  for(const [stop,color] of [[0,'#96572754'],[.019,'#b2895010'],[.051,'#f5cd8100'],[.948,'#7c462300'],[1,'#73381148']] as const)wash.addColorStop(stop,color);
  c.fillStyle=wash;c.fillRect(0,0,190,250);
  // Neither gold nor the sprig may cross into a full-bleed map or scan.
  c.beginPath();c.rect(0,0,190,250);c.rect(border,pageTop,pageWidth,pageHeight);c.clip('evenodd');
  c.strokeStyle='#a97132';c.lineWidth=.28;c.strokeRect(border-.85,6.15,pageWidth+1.7,237.7);
  c.strokeStyle=accent;c.lineWidth=opening ? .65 : .32;c.strokeRect(border-1.62,5.38,pageWidth+3.24,239.24);
  for(const flip of [false,true]){
    c.save();if(flip){c.translate(0,250);c.scale(1,-1)}
    line('M3.4 78V3.6H185.5',ink,.51);
    line('M3.4 78V3.6H185.5',foil,.32);
    line('M3.5 46V3.5H73L66 4.6H4.6V36Z',ink,.17,accent);
    for(let i=0;i<4;i++)at(20+i*12.1,3.45,.67,i%2 ? .12 : -.1,()=>leaf(i%2?jade:accent));
    for(const u of [79,96,113,177])star(u,3.62,u===96?1.65:1.13,accent);
    for(const u of [83,109,172])dot(u,3.6,.65,red);
    at(band,flip?21:18,.97,0,()=>flourish(opening?4:3));
    if(!opening)star(band,74,1.65);
    if(flip)at(band-2.35,6,.81,.04,()=>{c.scale(1,-1);winter()});
    c.restore();
  }
  line('M3.4 74V113 M4.3 88V112 M3.4 137V176 M4.3 138V162',ink,.23);
  for(const v of [86,164])star(3.8,v,1.27,red);
  if(!opening)for(const v of [107,143])star(band,v,1.6);
  marginArt(c,volume,ch,pdf,band,opening);
  // The same heraldic sign follows the chapter on both sides of the binding.
  if(ch>=0&&number<=LAST_PRINTED_PAGE){
    at(band,125,1,0,()=>{
      if(!left)c.scale(-1,1);
      line('M0 -13Q1 -10 5.25 -8.25V7Q5 10 0 13Q-5 10 -5.25 7V-8.25Q-1 -10 0 -13Z',ink,.38,accent);
      line('M0 -11.5Q1.6 -9 4.5 -7.8V7Q4.2 9.4 0 12Q-4.2 9.4 -4.5 7V-7.8Q-1.6 -9 0 -11.5Z M-3.3 1.5H3.3',foil,.38);
      at(0,-3.35,1,0,chapterMark);
      c.fillStyle=silk;c.font='bold 4.2px Georgia,serif';c.textAlign='center';c.textBaseline='middle';
      c.fillText(contents[ch].title==='附录'?'附':roman[ch],0,6,6.7);
    });
  }
  at(band,11,1,0,()=>{
    dot(0,0,6.92,ink);dot(0,0,6.65,foil);dot(0,0,6.21,accent);
    for(let i=0;i<20;i++)at(0,0,1,tau*i/20,()=>{dot(0,5.75,.22,silk);if(i%2===0)star(0,4.9,.5)});
    if(!left)c.scale(-1,1);
    if(left||volume===1){if(!vignette(c,left?'luna':'sol',0,0,9.6))paintLuminary(c,0,0,4.45,left)} // moon and sun
    else{
      line('M-4 3V-1L-3 -3L-2 -1V0H-1V-2L0 -4L1 -2V0H2V-1L3 -3L4 -1V3Z',silk,.32,foil);
      line('M-.81 3V1Q0 -.37 .81 1V3 M-3 0V1M3 0V1',ink,.59,accent);
    }
  });
  c.restore();
}

// Draw each thumbnail no more than once while scrubbing the book.
const miniatureGrounds=new Map<number,HTMLCanvasElement>();
export function mountLeaf(article:HTMLElement,pdf:number,mini=false){
  const left=pdf?!!(pdf%2):article.dataset.liner==='left';
  const id=pdf||(left?-1:-2);
  const edge=document.createElement('canvas');
  const density=mini?1:6;
  edge.width=190*density;edge.height=250*density;
  edge.setAttribute('aria-hidden','true');edge.className='leaf-ground';
  const ctx=edge.getContext('2d')!;
  const cached=mini?miniatureGrounds.get(id):null;
  if(cached)ctx.drawImage(cached,0,0);
  else{
    ctx.scale(density,density);illuminateLeaf(ctx,pdf,left);
    if(mini){
      // Keep only the paint, never a removed button and its event listeners.
      const copy=edge.cloneNode(false) as HTMLCanvasElement;
      copy.getContext('2d')!.drawImage(edge,0,0);miniatureGrounds.set(id,copy);
    }
  }
  article.prepend(edge);
  const image=article.querySelector<HTMLImageElement>('img');
  if(!image)return;
  image.style.left=pageLeft(pdf)/190*100+'%';
  image.style.top=pageTop/250*100+'%';
  image.style.width=pageWidth/190*100+'%';
  for(const button of article.querySelectorAll<HTMLElement>('.figure-play')){
    button.style.left=(pageLeft(pdf)+Number.parseFloat(button.style.left)*.01*pageWidth)/190*100+'%';
    button.style.top=(pageTop+Number.parseFloat(button.style.top)*.01*pageHeight)/250*100+'%';
  }
}

