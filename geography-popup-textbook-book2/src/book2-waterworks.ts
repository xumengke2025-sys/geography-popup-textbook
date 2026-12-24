import {THREE as T} from './reference/engine.js';
import {addCyl,addRod,addMesh,addBox} from './book2-mechanical-kit';
import {group,bind} from './book2-instruments';
import {sheet,tab,hand,pivot,raisedStream,painted,type Bed} from './book2-goldsmith';
import type {Vec3} from './textbook-geometry';
import {divisions} from '../../atlas/shared/atelier';

/** Water shares are encoded by the width of each branch and the water depth
 * in its field. The raised golden verges and the seedlings do not move. */
export function terraces(b:Bed){
  const {root,pal,plate}=b;
  const pools:any[][]=[[],[]];
  const ground=sheet(root,[[-52,-33],[-23,-39],[9,-40],[44,-36],[53,-23],[32,-16],[9,-22],[-28,-20],[-46,-19]],7.6,10,pal.enamelEmerald,pal.brass);
  ground.name='林地与寨子';
  for(const x of [-41,-25,-12,43])tab(root,'wood',x,17.45,-28,23,18+Math.cos(x)*3,.09);
  for(const [x,z,w] of [[35,-30,15],[22,-30,18],[44,-23,13]]){
    addCyl(w*.32,w*.35,pal.ivory,[x,17.6+w*.175,z],root,w*.32,10);
    addCyl(w*.405,w*.245,pal.enamelOchre,[x,17.6+w*.452,z-w*.025],root,w*.07,10);
    tab(root,'hani',x,17.42,z+w*.42,w*1.04,w*.84,-.03);
  }
  const lagoon=painted((c,w,h)=>{
    const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#549494');g.addColorStop(.4,'#d0e4cb');g.addColorStop(1,'#55a4ad');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<190;i++){
      c.strokeStyle=i%2?'#fff9e399':'#486b7080';c.lineWidth=2;c.beginPath();
      const x=i*127%w,y=i*59%h;c.moveTo(x,y);c.lineTo(x+15+i%43,y+2);c.stroke();
    }
  },512,256);
  for(const i of [0,1]){
    const x=i?36:-36,side=i?1:-1;
    for(let j=0;j<4;j++){
      const z=(i?-9:-14)+8*j,top=(i?14.6:19.8)-j*1.68;
      const edge=([u,v]:number[])=>[x+side*(u+2*Math.sin(j+u)),z+v+(1.1+.22*j)*Math.cos(.19*u+.24*j+i)];
      const points=[[-16,-4],[-4,-5],[11,-5],[18,-2],[16,3],[6,5],[-7,3.5],[-15,4]].map(edge);
      const bed=sheet(root,points,7.6,top-7.6,pal.enamelEmerald,pal.gold);
      bed.name=(i?'下田':'上田')+(j+1);
      const inner=points.map(([a,b])=>[x+(a-x)*.94,z+(b-z)*.81]);
      const basin=sheet(root,inner,top,.5,lagoon);
      basin.userData.ornament=true;pools[i].push(basin);
      for(let k=0;k<6;k++){
        const u=x-11+k*4.6,v=z+Math.cos(j+k)*1.54;
        addRod([u,top,v],[u+.35,top+2.13,v],.15,pal.enamelEmerald,root);
        addRod([u,top+.27,v],[u-.68,top+1.72,v+.17],.13,pal.enamelEmerald,root);
      }
    }
  }
  tab(root,'egret',50,7.64,19,11,12,-.37);
  tab(root,'rice',-48,7.6,18,12,10,.28);
  const aqueduct=(path:Vec3[])=>{
    raisedStream(root,path,3.25,pal.gold);
    const inner=raisedStream(root,path.map(([x,y,z])=>[x,y+.42,z]),3.04,pal.enamelTeal);
    inner.scale.y=1;
    const foam=raisedStream(root,path.map(([x,y,z])=>[x,y+3.23,z]),1.16,lagoon);
    foam.userData.ornament=true;
    return foam;
  };
  aqueduct([[0,20,-38],[0,20,-27],[-3,19,-18],[-4,18,-7]]);
  const arms=[aqueduct([[-4,18,-7],[-11,18,-6],[-16,18,-9],[-24,17.46,-13]]),
    aqueduct([[-4,18,-7],[-3,16,8],[10,13,15],[20,10.4,15],[26,7.91,15]])];
  // Pivot in the throat, with the scale on its dry bank.
  const cx=-5,cz=-7,cy=23.1,base=-.63,span=1.56;
  const face=painted((c,w,h)=>{
    c.fillStyle='#162f59';c.fillRect(0,0,w,h);
    divisions(c,512,512,503,60,107,'#f6db90',base,span);
    c.strokeStyle='#e6b954';c.lineWidth=12;
    for(const r of [379,504]){c.beginPath();c.arc(512,512,r,0,2*Math.PI);c.stroke()}
  });
  for(const z of [-11,-1])addCyl(.62,15.5,pal.brass,[8,15.35,z],root);
  const sector=addMesh(new T.RingGeometry(4,20,96,1,-base-span,span),face,[cx,cy,cz],root);
  sector.rotation.x=-Math.PI/2;sector.userData.ornament=true;
  addCyl(2.16,7,pal.brass,[cx,cy-2.48,cz],root);
  const blade=group(root,cx,cy+1.16,cz);
  hand(b,blade,23);
  for(const side of [-1,1])addRod([0,0,side*2.73],[23,0,side*.96],.22,pal.edge,blade);
  addBox(7,4,.54,pal.brass,[-3.5,-2,0],blade);
  bind(blade,{kind:'phase-dial',dial:{plane:'xz',center:[cx,cy+1.6,cz],radiusX:23,radiusY:23,start:base/(2*Math.PI),turns:span/(2*Math.PI)},label:'扳动分水闸，观察上田和下田'});
  bind(sector,blade.children[0].userData.modelInput);
  plate('分水闸',15,5,[0,9,20],1.29);
  // Keep a fixed centreline and rebuild the tube cross section from its initial normals.
  const streams=arms.map(o=>({o,p:o.geometry.attributes.position,n:o.geometry.attributes.normal,rest:o.geometry.attributes.position.array.slice()}));
  return (t:number,f:number[])=>{
    blade.rotation.y=-base-span*t;
    pools.forEach((part,i)=>part.forEach(mesh=>mesh.scale.y=2*f[i]));
    streams.forEach(({p,n,rest},i)=>{
      for(let j=0;j<p.count;j++){
        const d=2.15*f[i]-1.16;
        p.setXYZ(j,rest[3*j]+d*n.getX(j),rest[3*j+1]+d*n.getY(j),rest[3*j+2]+d*n.getZ(j));
      }
      p.needsUpdate=true;
    });
  };
}
export function piedmont(b:Bed,bed:any){
  const {pal}=b;
  const strata=[pal.enamelEmerald,pal.enamelTeal,pal.enamelOchre,pal.brass,pal.walnut];
  for(let j=0;j<5;j++){
    const d=22-j*8;
    const edge=Array.from({length:13},(_,i)=>[51-i*8.5,d+Math.sin(i*.8+j*.9)*1.35]);
    sheet(bed,[[-53,-21],[-33,-25],[0,-26],[36,-25],[52,-22],...edge],0,4.3+j*2.22,strata[j],pal.edge);
  }
  for(const [x,w,h] of [[-32,46,22],[0,51,28],[34,41,21]]){
    tab(bed,'peak',x,11.65,-16+Math.sin(x),w,h,.085*Math.sin(x));
  }
  addRod([-8,16,-9],[8,16,-9],.38,pal.ivory,bed);
  for(const x of [-32,-26,28,33])tab(bed,'wood',x,4.3,18,10,6);
  for(const x of [-6,0,6]){
    addBox(5,3.2,4,pal.ivory,[x,5.9,19],bed);
    addBox(5.4,.55,4.4,pal.enamelOchre,[x,7.62,19],bed);
    for(const dx of [-1.38,1.38])addBox(.85,1.68,.25,pal.walnut,[x+dx,5.36,21],bed);
  }
  b.plate('山麓',14,5,[-33,18,-13],.54,bed);
  b.plate('市区',16,5,[19,6,20],1,bed);
}
