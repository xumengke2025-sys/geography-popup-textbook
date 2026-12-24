import {THREE as T} from './reference/engine.js';
import {type Bed,tab,sheet,pivot,raisedStream,track} from './book2-goldsmith';
import {group} from './book2-instruments';
import {addBox,addCyl,addMesh,addRod} from './book2-mechanical-kit';
import type {Study} from './book2-studies';
import type {Vec3} from './textbook-geometry';

/** Where an ordering, a bottleneck or a spatial intersection determines the
 * answer, make the constraint directly visible in addition to numeric readings. */
export function landLayers(b:Bed){
  const {root,pal,plate}=b,bed=group(root,0,8,-9);
  // 10 by 10 equal cells, numbered by columns. The offset advances one cell at a time.
  const cells=Array.from({length:100},(_,j)=>{
    const x=(Math.floor(j/10)-4.5)*5,z=(j%10-4.5)*5;
    return addBox(4.72,1,4.72,pal.ivory,[x,.55,z],bed);
  });
  plate('甲',10,6,[-36,1,0],1.45,bed);
  plate('乙',10,6,[36,1,0],1.45,bed);
  for(const i of [0,1]){
    const x=i?29:-29;
    addBox(2,.7,50,i?pal.enamelCrimson:pal.enamelSlate,[x,.42,0],bed);
  }
  const sheet=group(root);
  addBox(30,.67,2,pal.brass,[0,0,0],sheet);
  for(const sign of [-1,1])addBox(.63,.58,48,pal.gold,[sign*15,0,-24],sheet);
  pivot(b,sheet,0,.66,0,3.15,pal.enamelCrimson);
  const slide=track(sheet,[-10,11,17],[10,11,17],'叠合水资源图层');
  return (p:number)=>{
    const start=Math.round(p*40);slide(start/40);
    cells.forEach((o,j)=>{
      const a=j<60,w=j>=start&&j<start+60;
      o.material=a&&w?pal.enamelEmerald:a?pal.enamelSlate:w?pal.enamelCrimson:pal.ivory;
      o.scale.y=a&&w?1.85:1;
    });
  };
}

export function bay(b:Bed){
 const {root,pal,plate}=b;
 const sea=group(root,-8,8,-8);
 const shape=[[-38,-6],[-32,-18],[-15,-22],[0,-15],[19,-19],[38,-15],[43,-4],[36,11],[18,17],[1,8],[-13,19],[-33,15]];
 sheet(sea,shape,0,2,pal.enamelTeal,pal.gold);
 for(const s of [-1,1]){
   const lip=[[-10,20*s],[-4,5*s],[0,3*s],[5,6*s],[8,16*s],[1,19*s]];
   sheet(sea,lip,0,4,pal.enamelOchre,pal.edge);
 }
 tab(sea,'sail',20,2,-7,18,15);tab(sea,'egret',-30,2,8,12,12);
 plate('湾口',15,5.6,[-1,5,16],1.08,sea);
 const gate=group(sea,0,5,0);
 addBox(1,3,8,pal.gold,[0,0,0],gate);
 const dots=Array.from({length:100},(_,j)=>{
   const a=2.4*j,r=12*Math.sqrt(j/100);
   const bead=addMesh(new T.SphereGeometry(.83,10,7),pal.enamelCrimson,[0,2.6,0],sea);
   return {bead,x:r*Math.cos(a),z:r*Math.sin(a)};
 });
 return (p:number,_:number[],v:number[])=>{
   gate.rotation.y=p*1.43;
   dots.forEach(({bead,x,z},j)=>{
     const exchanged=j>=Math.round(v[0]);
     bead.position.set((exchanged?22:-19)+x,2.63,z);
     bead.material=exchanged?pal.ivory:pal.enamelCrimson;
   });
 };
}
export function viaduct(b:Bed){
 const {root,pal,plate}=b;
 const land=group(root,0,8,-11);
 sheet(land,[[-31,-26],[-24,-22],[-15,-15],[-13,-6],[-8,3],[-19,12],[-22,18],[-37,20],[-24,12],[-16,3],[-20,-6],[-21,-12],[-29,-20]],-.3,.53,pal.enamelTeal,pal.brass);
 tab(land,'willow',-32,.2,10,11,10,.4);
 const spans=Array.from({length:10},(_,i)=>{
   const x=8*i-36;
   const plain=addBox(7.98,11,8,pal.enamelOchre,[x,5.5,0],land);
   addBox(8,.84,8.7,pal.walnut,[x,11.4,0],land);
   const pier=group(land,x,0,0);
   for(const s of [-1,1]){
     addBox(1.17,10.58,4.78,pal.ivory,[s*3.49,5.31,0],pier);
     const a=addMesh(new T.TorusGeometry(3.41,.68,8,28,Math.PI),pal.gold,[0,7.58,2.11*s],pier);
     a.scale.y=.84;
   }
   return {plain,pier};
 });
 for(const s of [-1,1])addRod([-40,12.07,2*s],[40,12.07,2*s],.4,pal.steel,land);
 const slider=group(root);
 addBox(2,1.45,11,pal.gold,[0,0,0],slider);pivot(b,slider,0,1,0,2.9);
 const move=track(slider,[-40,21,-11],[40,21,-11],'沿线路移动桥隧分界');
 plate('里程',15,5.4,[-49,10,-10],1.1);
 // One scale above for distance and a second one below for the two costs.
 const costs=[pal.enamelSlate,pal.enamelCrimson].map((m,i)=>addBox(1,.94,4.8,m,[0,8.7,14],root));
 addBox(.51,2,7,pal.gold,[-8,9,14],root);
 plate('160',12,5,[-8,9,8],1.32);
 return (p:number,f:number[])=>{
   move(p);
   spans.forEach(({plain,pier},j)=>{pier.visible=j<Math.round(10*p);plain.visible=!pier.visible});
   let x=-40;costs.forEach((o,i)=>{const l=80*f[i];o.visible=l>.001;o.scale.x=Math.max(.001,l);o.position.x=x+l/2;x+=l});
 };
}
export function pairedPaths(b:Bed,s:Study){
 const {root,pal,plate}=b,bed=group(root,-7,8,-12);
 const shipping=s.id==='port-links'||s.id==='steel-port';
 const delivery=s.id==='delivery';
 const points:Vec3[][]=shipping?
  [[[-39,2,0],[-15,2,-18],[12,2,-17],[39,2,0]],[[-39,2,0],[-10,2,9],[21,2,15],[39,2,0]]]:
  [[[-39,2,-4],[0,2,-10],[39,2,-4]],[[-39,2,-4],[-19,2,13],[15,2,14],[39,2,-4]]];
 if(shipping){
   sheet(bed,[[-36,4],[-15,4],[13,7],[33,0],[32,12],[19,19],[-11,18]],0,1,pal.enamelTeal,pal.gold);
   tab(bed,'port',-22,1,-12,18,16);
 }else tab(bed,delivery?'hall':'town',0,.1,-18,19,16);
 const riders=points.map((path,i)=>{
   const curve=new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v)));
   raisedStream(bed,path,.85,pal.brass);
   const dots=Array.from({length:25},(_,j)=>{
     const pos=curve.getPointAt(j/24);
     return addCyl(.68,.62,pal.ivory,[pos.x,3.08,pos.z],bed);
   });
   const token=group(bed);
   if(shipping&&i===1)tab(token,'sail',0,0,0,12,10);
   else if(s.id==='flowers'){
     for(let j=0;j<6;j++)addMesh(new T.SphereGeometry(1.5,9,7),i?pal.enamelCrimson:pal.ivory,[1.8*Math.cos(j*1.047),1,1.8*Math.sin(j*1.047)],token);
   }else{
     addBox(6.8,2.5,3.6,i?pal.enamelCrimson:pal.enamelSlate,[0,2,0],token);
     addBox(4.6,1.51,3.4,pal.ivory,[0,4,0],token);
     for(const k of [-1,1])addCyl(1.1,4.18,pal.walnut,[k*2,1,0],token).rotation.x=Math.PI/2;
   }
   pivot(b,token,0,.58,0,1.87,i?pal.enamelCrimson:pal.enamelSlate);
   return {curve,dots,token};
 });
 for(const x of [-39,39])pivot(b,bed,x,2.7,0,2.7,pal.enamelEmerald);
 plate('满程 '+s.max+' '+s.unit,31,5.4,[-9,9,-11],1.35);
 return (_:number,f:number[])=>riders.forEach(({curve,dots,token},i)=>{
   const n=Math.min(1,f[i]);token.position.copy(curve.getPointAt(n));token.position.y+=1.61;
   const dir=curve.getTangentAt(n);token.rotation.y=-Math.atan2(dir.z,dir.x);
   dots.forEach((o,j)=>o.material=j<=24*n?(i?pal.enamelCrimson:pal.enamelSlate):pal.ivory);
 });
}
