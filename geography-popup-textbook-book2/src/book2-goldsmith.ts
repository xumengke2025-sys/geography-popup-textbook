import {THREE as T} from './reference/engine.js';
import {INSTRUMENT_LIGHT_LAYER} from './textbook-solid-materials';
import {arcade,cutPaper,divisions,paper,vignette,type Art} from '../../atlas/shared/atelier';
import {engrave,plates} from '../../atlas/shared/plates';
import {group,bind,type bench} from './book2-instruments';
import {addMesh,addRod,addCyl} from './book2-mechanical-kit';
import type {Vec3} from './textbook-geometry';

export type Bed=ReturnType<typeof bench>;
const half=Math.PI/2,tau=Math.PI*2;
export function tab(parent:any,id:Art,x:number,y:number,z:number,w:number,h:number,turn=0){
  const item=cutPaper(T,id,w,h);item.material.emissiveIntensity=.048;
  item.rotation.set(-.32,turn,0,'YXZ');item.position.set(x,y+h*.446,z-h*.144);
  item.layers.enable(INSTRUMENT_LIGHT_LAYER);parent.add(item);
  return item;
}
export function painted(paint:(c:CanvasRenderingContext2D,w:number,h:number)=>void,w=1024,h=1024){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  paint(canvas.getContext('2d')!,w,h);
  const map=new T.CanvasTexture(canvas);map.anisotropy=12;map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.77,metalness:.06});
}
export function planchet(root:any,id:string,x:number,y:number,z:number,w:number,d:number,dark=false,art=true){
  const m=painted((c,W,H)=>engrave(c,W,H,id,dark,art),1280,Math.round(1280*d/w));
  const paper=addMesh(new T.PlaneGeometry(w,d),m,[x,y,z],root);
  paper.rotation.x=-half;paper.name='版画 · '+id;paper.userData.ornament=true;
  paper.castShadow=false;paper.raycast=()=>{};
  return paper;
}
/** A die-cut sheet on rolled rims. UVs are projected from the actual outline. */
export function sheet(parent:any,points:number[][],base:number,h:number,mat:any,rim?:any){
  const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),true);
  const line=curve.getPoints(80);
  const shape=new T.Shape(line.map(v=>new T.Vector2(v.x,-v.z)));
  const geometry=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false});
  geometry.rotateX(-half);geometry.computeBoundingBox();
  const box=geometry.boundingBox!,uv=geometry.attributes.uv,p=geometry.attributes.position;
  for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)-box.min.x)/(box.max.x-box.min.x),(box.max.z-p.getZ(i))/(box.max.z-box.min.z));
  const mesh=addMesh(geometry,mat,[0,base,0],parent);
  if(rim)addMesh(new T.TubeGeometry(curve,100,.24,6,true),rim,[0,base+h,0],parent);
  return mesh;
}
export function ground(b:Bed,id:string,w=121,d=83){
  const {pal,root}=b,p=plates[id],special=['terrace-water','turpan','service-hexagon'].includes(id);
  const x=w/2,z=d/2;
  if(special||p.kind==='ridge'||p.kind==='channel'||p.kind==='swell'||p.kind==='harvest'||p.kind==='sprout'){
    const shape=[[-x,-.22*z],[-.93*x,-.92*z],[-.45*x,-z],[.22*x,-.98*z],[.88*x,-.93*z],[x,-.3*z],[x*.97,z*.62],[.76*x,z*.94],[0,z],[-.8*x,z*.97],[-x,z*.57]];
    sheet(root,shape,-2,6.35,pal.walnut,pal.brass);
    sheet(root,shape,4.35,3.16,pal.ivory,pal.gold);
    const art=painted((c,W,H)=>engrave(c,W,H,id,false,false),1280,880);
    const leaf=sheet(root,shape,7.51,.08,art);
    leaf.userData.ornament=true;leaf.name='裁纸浮雕 · '+id;
  }else{
    // Turned ends of a chart on narrow wooden rollers.
    planchet(root,id,0,7.59,0,w,d,false,false);
    for(const k of [-1,1]){
      addRod([k*(x-1),5.5,-z],[k*(x-1),5.5,z],2.23,pal.walnut,root);
      for(const j of [-1,1]){
        addRod([k*(x-1),5.5,j*(z-1)],[k*(x-1),5.5,j*(z+1)],2.7,pal.gold,root);
        addCyl(2.4,5.4,pal.brass,[k*(x-1),.7,j*(z-3)],root,1.8);
      }
    }
    addMesh(new T.BoxGeometry(w-4,1,d),pal.ivory,[0,7,0],root);
  }
  if(!special&&id!=='bay'){
    const left=p.seed%2===0;
    const art=left?p.left:p.right;
    const x=left?-46:46;
    tab(root,art,x,7.55,-28,22,19,left?.32:-.34);
  }
}
export function pivot(b:Bed,parent:any,x:number,y:number,z:number,r:number,stone?:any){
  const {pal,rim}=b;
  addCyl(r,.9,pal.brass,[x,y,z],parent,r*.95,32);
  rim(r*.88,.28,[x,y+.53,z],parent,pal.gold);
  const gem=addMesh(new T.SphereGeometry(.8*r,12,6),stone??pal.enamelCrimson,[x,y+.48,z],parent);
  gem.scale.y=.61;
  return gem;
}
/** Open tracery is fitted between two tapered rails and moves with the hand. */
export function hand(b:Bed,o:any,l:number){
  const {pal}=b;
  for(const s of [-1,1]){
    addRod([0,0,s*2.7],[l,0,s*.89],.5,pal.gold,o);
    addRod([0,-.38,s*2.7],[l,-.38,s*.89],.42,pal.brass,o);
  }
  for(let i=0;i<4;i++){
    const ring=b.rim(2.13-i*.29,.29,[l*(.18+i*.18),0,0],o,pal.gold);
    ring.scale.x=.083*l/(2.13-i*.29);
  }
  pivot(b,o,0,.15,0,3.1,pal.enamelSlate);
  pivot(b,o,l,.18,0,3.45);
}
export function dial(b:Bed,x:number,y:number,z:number,r:number,id:Art,caption:string,width=.66,first=-.33){
  const {root,pal}=b;
  const a=first*tau,l=width*tau;
  const node=group(root,x,y,z);
  const mat=painted((c,w,h)=>{
    paper(c,w,h);
    c.fillStyle='#14355c';c.beginPath();c.arc(512,512,506,0,tau);c.fill();
    arcade(c,512,512,507,20);
    divisions(c,512,512,433,60,66,'#f5d693',a,l);
    c.fillStyle='#f4cf73';c.beginPath();c.arc(512,512,352,0,tau);c.fill();
    c.fillStyle='#123050';c.beginPath();c.arc(512,512,341,0,tau);c.fill();
    vignette(c,id,512,512,620,600);
  });
  addCyl(r,1.32,pal.brass,[0,-.66,0],node,r,80);
  const paperDial=addMesh(new T.CircleGeometry(r,96),mat,[0,.04,0],node);
  paperDial.rotation.x=-half;paperDial.userData.ornament=true;
  b.rim(r,.34,[0,.09,0],node);
  const handle=group(node,0,1.22,0);
  hand(b,handle,r*.9);
  bind(handle,{kind:'phase-dial',dial:{plane:'xz',center:[x,y+2,z],radiusX:r*.9,radiusY:r*.9,turns:width,start:first},label:caption});
  // Allow a finger to catch the outer ring as well as the actual pierced hand.
  bind(paperDial,handle.children[0].userData.modelInput);
  return (p:number)=>{handle.rotation.y=-a-l*p};
}
export function track(o:any,start:Vec3,end:Vec3,label:string){
  bind(o,{kind:'phase-track',track:{start,end},label});
  return (p:number)=>o.position.lerpVectors(new T.Vector3(...start),new T.Vector3(...end),p);
}
export function raisedStream(parent:any,points:Vec3[],radius:number,mat:any){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  return addMesh(new T.TubeGeometry(path,40,radius,9,false),mat,[0,0,0],parent);
}
