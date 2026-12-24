import {sunWoodcut} from './textbook-celestial';
/** Shared painted fragments. Rectangles are in source pixels and never include a textbook scan. */
const files=[new URL('./gilding/luminaries.png',import.meta.url).href,new URL('./gilding/miniatures.png',import.meta.url).href];
const sources:HTMLImageElement[]=[];
const areas={
  sol:[0,0,0,626,612],luna:[0,640,0,1230,598],
  wind:[0,0,653,623,1179],rose:[0,627,604,1245,1237],
  wood:[1,0,0,381,322],hani:[1,393,0,768,323],egret:[1,784,0,1149,333],rice:[1,1155,0,1536,333],
  town:[1,0,325,381,683],hall:[1,389,340,757,681],port:[1,769,339,1151,683],sail:[1,1153,338,1536,682],
  willow:[1,0,688,382,1024],peak:[1,384,687,768,1024],mill:[1,771,688,1151,1024],holly:[1,1153,688,1536,1024],
} as const;
export type Art=keyof typeof areas;
type C=CanvasRenderingContext2D;
export const readyArt=typeof Image==='undefined'?Promise.resolve():Promise.all(files.map(async(url,i)=>{
  const image=new Image();image.src=url;
  try{await image.decode();sources[i]=image}catch{console.warn('画稿未能解码，保留线刻底图',url)}
}));
export function vignette(c:C,id:Art,x:number,y:number,w:number,h?:number,mirror=false){
  if(id==='sol'){sunWoodcut(c,x,y,w,h);return true}
  const [n,l,t,r,b]=areas[id],source=sources[n];
  if(!source)return false;
  const height=h??w*(b-t)/(r-l);
  c.save();c.translate(x,y);if(mirror)c.scale(-1,1);
  c.drawImage(source,l,t,r-l,b-t,-w/2,-height/2,w,height);c.restore();return true;
}
const tau=Math.PI*2;
function ring(c:C,r:number,color:string,l:number){
  c.beginPath();c.arc(0,0,r,0,tau);c.lineWidth=l;c.strokeStyle=color;c.stroke();
}
export function paper(c:C,w:number,h:number,seed=14){
  const shade=c.createLinearGradient(0,0,w*.6,h);
  for(const [stop,k] of [[0,'#d3a76c'],[.18,'#fff0ca'],[.73,'#f2d8a6'],[1,'#cca468']] as const)shade.addColorStop(stop,k);
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  const rand=()=>{seed=16807*seed%2147483647;return seed/2147483647};
  c.fillStyle='#5a341721';
  for(let j=0;j<3400;j++)c.fillRect(rand()*w,rand()*h,.002*w,.001*h);
}
export function arcade(c:C,x:number,y:number,r:number,count=24,thin=false){
  c.save();c.translate(x,y);c.scale(r/100,r/100);
  const a=tau/count, inner=thin?93.6:88;
  for(let i=0;i<count;i++){
    c.rotate(a);
    c.fillStyle=i%3===1?'#872e23':i%3?'#153353':'#1c4381';
    c.beginPath();c.arc(0,0,99,-a/2,a/2);c.arc(0,0,inner,a/2,-a/2,true);c.fill();
    c.save();c.translate(inner,0);c.scale((99-inner)/11,inner*Math.tan(a/2)/11);
    const arch=new Path2D('M0 -11 Q7 -10 6 -5 C11 -4 11 4 6 5 Q7 10 0 11 M5 -5 Q4 -3.7 6 -4 M5 5 Q4 3.7 6 4');
    for(const [k,l] of [['#6e361c',1.65],['#deb15e',1.14],['#fff0ad',.36]] as const){c.strokeStyle=k;c.lineWidth=l;c.stroke(arch)}
    c.fillStyle='#ffdd88';c.fill(new Path2D('M1 0L4 -.55L3 -2L4.6 -.7L5 -3.6L5.45 -.65L7 -2L6 -.4L8 0L6 .4L7 2L5.45 .65L5 3.6L4.6 .7L3 2L4 .55Z'));c.restore();
  }
  for(const v of [inner,99]){
    ring(c,v,'#6a3d20',1.7);ring(c,v,'#e3b55b',1.23);ring(c,v-.34,'#fff5be',.28);
  }
  c.restore();
}
export function divisions(c:C,x:number,y:number,r:number,n:number,size:number,color='#603f29',a=0,length=tau){
  c.save();c.translate(x,y);c.rotate(a);c.fillStyle=color;
  for(let i=0;i<n;i++){
    const u=i%10?i%5?.43:.7:1;
    c.fillRect(r-size*u,-size*.046,size*u,size*(.04+u*.077));c.rotate(length/n);
  }
  c.restore();
}
/** The front panel measures 106 by 120 mm. Its lettering belongs to the surrounding leather. */
export function frontPanel(c:C,port:boolean){
  if(!sources[0]||!sources[1])return false;
  c.save();paper(c,106,120);
  c.translate(53,60);
  const blue=port?'#16483f':'#112c54';
  c.fillStyle=blue;c.fillRect(-53,-60,106,120);
  for(let i=-6;i<=6;i++)for(let j=-7;j<=7;j++){
    const x=i*8+4*(j%2),y=j*8;
    if(Math.hypot(x,y)<48)continue;
    c.fillStyle='#e1b866';c.fillRect(x-.14,y-1,.28,2);c.fillRect(x-.8,y-.14,1.6,.28);
  }
  for(let i=0;i<4;i++){c.strokeStyle=i%2?'#b58031':'#f4d487';c.lineWidth=i%2?.47:.22;c.strokeRect(-52+i*.64,-59+i*.64,104-i*1.28,118-i*1.28)}
  c.save();c.beginPath();c.arc(0,0,47,0,tau);c.clip();c.translate(-47,-47);paper(c,94,94);c.translate(47,47);
  if(!port){
    for(let i=0;i<8;i++){const r=18+i*3.12;ring(c,r,'#674124',.19);divisions(c,0,0,r+.34,80+i*12,.89)}
    c.fillStyle=blue;c.beginPath();c.arc(0,0,16.7,0,tau);c.fill();ring(c,16.8,'#c48934',1);
    vignette(c,'sol',0,0,32);
    for(let i=0;i<8;i++){
      c.save();c.rotate(i*2.41+.9);c.translate(18+i*3.12,0);
      const r=[1.05,1.6,1.96,1.36,3.65,3,2.18,2][i];
      const g=c.createRadialGradient(-.3*r,-.45*r,.12*r,0,0,r);
      g.addColorStop(0,'#fff0c9');g.addColorStop(.4,['#9e8e7c','#b77841','#307e96','#af4625','#ce894e','#c89353','#58878a','#1f5893'][i]);g.addColorStop(1,'#38261f');
      c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,tau);c.fill();ring(c,r,'#ab6d20',.34);
      if(i===5){c.beginPath();c.ellipse(0,0,5.7,1,.48,0,tau);c.lineWidth=.7;c.strokeStyle='#ac7435';c.stroke()}
      c.restore();
    }
  }else{
    for(let j=0;j<32;j++){c.rotate(tau/32);c.fillStyle='#93522a6e';c.fillRect(0,0,48,.13)}
    vignette(c,'luna',-13,-26,14);
    vignette(c,'peak',10,-14,50,30);vignette(c,'town',-16,-6,40);vignette(c,'port',17,-5,36);
    c.fillStyle='#225a62';c.fillRect(-46,11,92,36);
    for(let i=0;i<9;i++)for(let j=-5;j<=4;j++){
      c.strokeStyle=i%2?'#90bba7':'#e3c887';c.lineWidth=.3;c.beginPath();c.moveTo(10*j,13+3.3*i);c.bezierCurveTo(10*j+5,11+3.3*i,10*j+5,16+3.3*i,10*j+10,13+3.3*i);c.stroke()
    }
    vignette(c,'sail',-8,14,33);vignette(c,'rose',20,19,13);
  }
  c.restore();
  if(!port)divisions(c,0,0,43,240,2.25);
  arcade(c,0,0,49.3,24);
  for(const s of [-1,1]){
    vignette(c,'holly',s*39,47,17,14,s<0);
    vignette(c,port?'egret':'wind',s*38,-48,19,16,s>0);
  }
  c.restore();return true;
}
const chapters:Art[][]=[
  ['sol','luna','peak'],['wind','luna','sol'],['sail','egret','mill'],['peak','willow','egret'],['wood','rice','willow'],['wind','peak','wood'],
  ['town','hall','wood'],['hall','town','hani'],['rice','mill','port'],['sail','port','peak'],['egret','wood','willow']
];
export function marginArt(c:C,volume:number,ch:number,page:number,x:number,opening:boolean){
  const list=chapters[ch<0||ch>=(volume===1?6:5)?-1:ch+(volume===2?6:0)]??['rose','luna','holly'];
  const width=Math.min(x*1.53,14);
  vignette(c,list[page%3],x,opening?92:91,width);
  vignette(c,page%13===0?'holly':list[(page+1)%3],x,159,width,undefined,true);
}
export function cutPaper(T:any,id:Art,width:number,height:number){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  vignette(canvas.getContext('2d')!,id,256,256,512,512);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const mat=new T.MeshStandardMaterial({map,alphaTest:.38,roughness:.88,side:T.DoubleSide,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.16});
  const obj=new T.Mesh(new T.PlaneGeometry(width,height),mat);
  obj.name='细密画 · '+id;obj.userData.instrumentAssembly=true;obj.userData.ornament=true;
  obj.raycast=()=>{};obj.castShadow=true;obj.receiveShadow=true;return obj;
}
