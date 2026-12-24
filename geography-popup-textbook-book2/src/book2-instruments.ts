import {tab,planchet} from './book2-goldsmith';
import {rentStops} from './textbook-lessons';
import { THREE as T } from './reference/engine.js';
import type { ModelMotion, TextbookGeometry, Vec3 } from './textbook-geometry';
import { illuminatedPanel } from './textbook-illumination';
import type { ModelInput } from './textbook-model-input';
import {
  evaluateMigrationBalance, evaluateLandRentDial, evaluateIndustrialLocater, evaluateTransportHub,
  evaluateSustainabilityGears, migrationRail, rentBreaks, rentLines, centreTeeth, planetTeeth,
} from './book2-models';
import { createInstrumentPalette, buildWalnutPlinth, buildSpokedGear, buildNameplate, buildIvoryDial,
  addBox, addCyl, addRod, addScrew, addMesh } from './book2-mechanical-kit';

const tau=2*Math.PI;
function group(parent:any, x=0, y=0, z=0) {
  const o=new T.Group();
  parent.add(o);o.position.set(x,y,z);
  return o;
}
function bind(o:any,input:ModelInput){
  o.traverse((child:any)=>{
    if(!child.isMesh) return;
    child.userData.modelInput=input;
    child.userData.interactionFeedback=false;
  });
  return o;
}
function select(o:any,selection:number,label:string){
  return bind(o,{kind:'select',selection,label});
}
function focus(o:any,target:string,label:string){
  return bind(o,{kind:'inspect',target,toggleTo:'overview',label});
}
function bench(g:TextbookGeometry,w:number,d:number,h:number,base=true) {
  const pal=createInstrumentPalette(), root=group(g.root);
  if(base){
    buildWalnutPlinth(w,d,7.5,pal,root);
    illuminatedPanel(root,w===122 || w===126 ? 'town' : 'night',w-6.75,d-6.75,0,7.6,0);
    illuminatedPanel(root,'border',w-7,3.92,0,5.43,d/2-1.02,false);
    for(const sign of [-1,1]){
      const ornament=illuminatedPanel(root,'border',d-7,3.75,sign*(w/2-1),5.4,0,false);
      ornament.rotation.y=sign*Math.PI/2;
    }
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const x=sx*(w/2-5),z=sz*(d/2-5);
      addCyl(2.12,.37,pal.gold,[x,8.08,z],root,1.94,10);
      addCyl(1.38,.48,pal.enamelCrimson,[x,8.48,z],root,1.05,8);
      addCyl(.5,.2,pal.edge,[x,8.8,z],root,.45,8);
    }
  }
  const bounds=()=>({min:[-w/2,-2,-d/2] as Vec3,max:[w/2,h,d/2+2] as Vec3});
  const plate=(text:string,width:number,height:number,position:Vec3,tilt:number,parent=root,dark=false)=>{
    const o=buildNameplate(text,width,height,pal,parent,dark?'dark':'ivory');
    o.position.set(...position);o.rotation.x=-tilt;
    return o;
  };
  const rim=(radius:number,thickness:number,position:Vec3,parent=root,material=pal.edge)=>{
    const o=addMesh(new T.TorusGeometry(radius,thickness,8,72),material,position,parent);
    o.rotation.x=Math.PI/2;
    return o;
  };
  const finish=(update:ModelMotion['update']):ModelMotion=>({update,focusBounds:bounds,overviewBounds:bounds,dispose(){root.traverse((o:any)=>{if(o.userData.ornament)o.material.map?.dispose()});pal.dispose()}});
  return {root,pal,plate,rim,finish};
}

/** Two factors can promote the same journey. The beam compares factors only. */
export function buildMigrationBalance(g:TextbookGeometry):ModelMotion {
  const {root,pal,plate,rim,finish}=bench(g,122,66,62);
  planchet(root,"migration-balance",0,7.68,0,114,58,true);
  const z=-6;
  for(const [r,h,y] of [[9,1.1,8.05],[7,1.8,9.5],[5,2.8,11.8],[2.6,39,32.7],[3.9,1.6,49],[3,4,51.5]]) {
    addCyl(r,h,pal.brass,[0,y,z],root,r*.91,36);
    rim(r*.92,.23,[0,y+h*.5,z]);
  }
  for(const x of [-1,1]){
    addRod([x*8,8,z],[0,22,z],.75,pal.gold,root);
    addRod([x*12,8,z],[0,11,z],.65,pal.edge,root);
  }
  const dial=buildIvoryDial(10.3,pal,root);
  dial.group.position.set(0,32.5,-2.7);dial.group.rotation.x=-.24;
  const beam=group(root,0,52,z);
  for(const side of [-1,1]){
    addRod([0,2,0],[side*37,0,0],.95,pal.brass,beam);
    addRod([0,-2,0],[side*37,0,0],.79,pal.gold,beam);
    for(let j=1;j<=5;j++){
      const x=side*j*5, y=2*(1-j*5/37);
      addRod([x,-y,0],[x,y,0],.38,pal.edge,beam);
    }
    addMesh(new T.SphereGeometry(1.6,20,12),pal.gold,[side*37,0,0],beam);
  }
  for(const [r,depth,offset] of [[3.9,6.5,0],[2.8,1,3.45],[1.5,1,4.2]]){
    addCyl(r,depth,offset===3.45?pal.darkIron:pal.gold,[0,0,offset],beam).rotation.x=Math.PI/2;
  }
  for(const side of [-1,1]){
    for(let j=0;j<4;j++){
      const ring=addMesh(new T.TorusGeometry(1.64-j*.29,.27,8,24),pal.edge,[side*(7+j*6),0,.31],beam);
      ring.scale.x=1.26;
    }
    addMesh(new T.OctahedronGeometry(1.4),pal.enamelCrimson,[side*7,0,.6],beam);
    addCyl(1.3,2.8,pal.gold,[side*37,2.2,0],beam,.18,8);
  }
  const cap=addMesh(new T.SphereGeometry(1.48,16,12),pal.enamelCrimson,[0,0,4.7],beam);
  cap.scale.z=.48;
  for(let j=0;j<12;j++){
    const angle=j*tau/12;
    addMesh(new T.SphereGeometry(.35,8,6),pal.edge,[2.2*Math.sin(angle),2.2*Math.cos(angle),4.06],beam);
  }
  const pans=[-1,1].map((sign,index)=>{
    const hanger=group(beam,sign*37,0,0);
    for(let j=0;j<3;j++){
      const angle=j*tau/3-Math.PI/2;
      const x=12.7*Math.cos(angle),z=12.7*Math.sin(angle);
      addRod([0,-1,0],[x,-22,z],.235,pal.satin,hanger);
      addMesh(new T.SphereGeometry(.68,12,8),pal.gold,[x,-22,z],hanger);
    }
    addCyl(10.5,2.1,pal.brass,[0,-23.4,0],hanger,13.4,56);
    addCyl(12.8,.42,pal.ivory,[0,-22.14,0],hanger,12.8,56);
    rim(13.2,.48,[0,-22,0],hanger);
    const weights=Array.from({length:4},(_,j)=>{
      const wg=group(hanger,(j%2?1:-1)*3.6,-21.9,j>1?3.75:-3.75);
      addCyl(3,5.7,index?pal.enamelCrimson:pal.enamelSlate,[0,2.85,0],wg,2.68,32);
      addCyl(1.2,1.7,pal.gold,[0,6.5,0],wg);
      for(const y of [.45,5.35,7.12])rim(y>6?1.15:3-y*.054,.19,[0,y,0],wg);
      return wg;
    });
    plate(index?'迁入地拉力':'迁出地推力',24,6.1,[0,-25.2,13.1],.34,hanger);
    addRod([0,-23,7],[0,-25,13],.9,pal.brass,hanger);
    select(hanger,index+1,index?'增加迁入地拉力':'增加迁出地推力');
    return {hanger,weights};
  });
  const trackZ=19;
  addBox(105,.65,12,pal.darkIron,[0,7.83,trackZ],root);
  for(const side of [-1,1]){
    const k=trackZ+side*1.6;
    addRod([-51,11.9,k],[51,11.9,k],.65,pal.steel,root);
    for(const x of [-50,-25,0,25,50])addCyl(1.12,4,pal.brass,[x,10,k],root);
    for(let j=1;j<25;j++)addBox(.19,.1,j%5===0?2.5:1.3,pal.edge,[j*4-50,8.19,trackZ+side*4.35],root);
  }
  const gate=group(root,0,0,trackZ);
  for(const k of [-4.1,4.1]){
    addCyl(.76,16,pal.brass,[0,16,k],gate);
    addCyl(1.23,1.1,pal.edge,[0,24,k],gate);
  }
  const bar=group(gate,0,22,0);
  addBox(1.9,3.6,8.4,pal.enamelCrimson,[0,0,0],bar);
  addBox(2.3,.55,9,pal.gold,[0,1.7,0],bar);
  select(gate,3,'比较迁移受阻');
  const beads=Array.from({length:8},(_,i)=>addMesh(new T.SphereGeometry(2.34,24,16),i%2?pal.gold:pal.enamelTeal,[0,14.42,trackZ],root));
  plate('人口迁移',29,6.2,[0,4.3,33.8],.22,root,true);
  return finish((phase,selection)=>{
    const s=evaluateMigrationBalance(phase,selection);
    beam.rotation.z=-s.beamAngle;
    dial.needle.rotation.z=-s.beamAngle*4.8;
    pans.forEach(({hanger,weights},i)=>{
      hanger.rotation.z=s.beamAngle;
      weights.forEach((o,j)=>{
        const amount=j<2?1:j<(i?s.pullWeights:s.pushWeights)?s.change:0;
        o.visible=amount>.001;
        o.scale.setScalar(Math.max(.001,amount));
      });
    });
    bar.position.y=21.8-7.2*s.friction;
    beads.forEach((b,i)=>{
      b.position.x=-48+s.beadPositions[i]*96;
      const span=(s.netDrive<0 ? -.54 : s.friction ? .036 : .54*s.netDrive)*96;
      const x=-48+(s.netDrive<0?1-.036-i*.055:.036+i*.055)*96;
      b.userData.modelInput={kind:'phase-track',track:{travel:migrationRail,start:[x,14.42,trackZ],end:[x+span,14.42,trackZ]},label:'拖动示踪珠回看迁移'};
      b.userData.interactionFeedback=false;
    });
  });
}

/** The frame and the stylus use the same equations as the sectional diagram. */
export function buildLandRentDial(g:TextbookGeometry):ModelMotion {
  const {pal,root,plate,rim,finish}=bench(g,126,94,72);
  planchet(root,"land-rent-dial",0,7.68,0,118,86,true);
  const X=(t:number)=>94*t-47,Y=(t:number)=>23+t*40,z=-32;
  addBox(109,52,2,pal.darkIron,[0,42,z-2],root);
  illuminatedPanel(root,'firmament',106,48,0,42,z-.94,false);
  illuminatedPanel(root,'border',105,3.2,0,65.5,z-.72,false);
  for(const x of [-54,54]){
    for(const y of [13,16,61,64])addCyl(2.15,.86,pal.edge,[x,y,z],root,2);
    addCyl(1.8,3.3,pal.enamelCrimson,[x,71,z],root,.1,8);
  }
  for(const x of [-54,54]){
    addCyl(1.6,61,pal.brass,[x,38,z],root);
    addCyl(3.5,3,pal.gold,[x,9,z],root,2.5);
    addMesh(new T.SphereGeometry(2.3,24,12),pal.edge,[x,69,z],root);
  }
  addRod([-54,67,z],[54,67,z],1,pal.edge,root);
  addRod([-47,23,z],[-47,64,z],.37,pal.edge,root);
  addRod([-49,23,z],[49,23,z],.37,pal.edge,root);
  for(let j=0;j<=40;j++){
    const x=X(j/40);
    addBox(.16,j%5?1.2:2,.25,pal.edge,[x,22,z],root);
  }
  // The cursor passes behind the letter rail, leaving the four stations legible.
  addRod([-52,18,z+3.7],[52,18,z+3.7],.35,pal.brass,root);
  for (const x of [-52,52])addRod([x,18,z],[x,18,z+3.7],.4,pal.brass,root);
  for(let j=0;j<4;j++){
    const x=X(rentBreaks[j]);
    plate('OABC'[j],5.7,4.5,[x,18,z+4.1],0);
    if(j===1||j===2){
      const l=rentLines[j],y=Y(l.base-l.slope*rentBreaks[j]);
      for(let k=24;k<y;k+=2)addBox(.23,1,.3,pal.ivory,[x,k,z],root);
    }
  }
  const colors=[pal.enamelCrimson,pal.enamelEmerald,pal.enamelSlate];
  rentLines.forEach((l,i)=>{
    const x=X(l.base/l.slope);
    const rail=addRod([X(0),Y(l.base),z+.45],[x,Y(0),z+.45],.91,colors[i],root);
    select(rail,i*2,'比较'+l.label+'付租能力');
    const tag=plate(l.label+' '+l.span,20,5.6,[32,59-8*i,z+.8],0);
    addBox(2.2,5.25,.85,colors[i],[20,59-8*i,z+1.1],root);
    select(tag,i*2,'移至'+l.span+'段');
  });
  const spindle=group(root,0,13,z+5);
  addRod([-54,0,0],[54,0,0],.86,pal.steel,spindle);
  const points=Array.from({length:241},(_,j)=>new T.Vector3(X(j/240),Math.cos(j*tau/30),-Math.sin(j*tau/30)));
  addMesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),240,.26,6,false),pal.edge,[0,0,0],spindle);
  for(const x of [-49,49])addBox(3.2,7.5,4,pal.brass,[x,11.2,z+5],root);
  const wheel=buildSpokedGear(5.1,16,1.2,pal.brass,pal,spindle);wheel.rotation.y=Math.PI/2;wheel.position.x=54;
  // A crank at the unsupported end of the lead screw. One turn moves
  // the carriage by one pitch, in either direction.
  const crank=group(spindle,59,0,0);
  addRod([-6,0,0],[1,0,0],1.21,pal.brass,crank);
  addRod([0,0,0],[0,4.55,0],.82,pal.gold,crank);
  const grip=addCyl(1.16,4.2,pal.enamelCrimson,[2.45,4.55,0],crank,.97,16);
  grip.rotation.z=-Math.PI/2;
  for(const x of [.57,4.55]) addCyl(1.29,.45,pal.edge,[x,4.55,0],crank).rotation.z=Math.PI/2;
  bind(spindle,{kind:'phase-dial',dial:{center:[59,13,z+5],radiusX:4.55,radiusY:4.55,turns:8,plane:'yz'},label:'转动丝杠手柄'});
  for(const i of [1,2]){
    const h=rentLines[i], at=rentBreaks[i];
    addMesh(new T.SphereGeometry(1.15,16,10),pal.edge,[X(at),Y(h.base-h.slope*at),z+1.04],root);
  }
  const mid=rentStops[1];
  const crossed=addMesh(new T.TorusGeometry(1.58,.37,8,24),pal.ivory,
    [X(mid),Y(rentLines[2].base*(1-mid)),z+1.55],root);
  select(crossed,2,'商工相交，谁出价最高？');
  const caliper=group(root,0,0,z+2.3);
  const contacts=colors.map(color=>{
    const roller=group(caliper);
    addCyl(1.26,.9,pal.edge,[0,0,.35],roller).rotation.x=Math.PI/2;
    addCyl(.91,.48,color,[0,0,1],roller).rotation.x=Math.PI/2;
    return roller;
  });
  addBox(4.2,4,5,pal.brass,[0,13,1.7],caliper);
  addRod([0,13,0],[0,65,0],.38,pal.gold,caliper);
  const head=group(caliper);
  addMesh(new T.TorusGeometry(2.5,.57,10,32),pal.gold,[0,0,0],head);
  head.position.z=1.4;
  for(const sign of [-1,1])addRod([sign*2.6,0,0],[sign*4.3,0,0],.33,pal.edge,head);
  bind(caliper,{kind:'phase-track',track:{start:[-47,13,z+2.3],end:[47,13,z+2.3]},label:'拖动游标比较地租'});
  const city=group(root,0,7.5,12);
  const rings=[0,1,2].map(i=>group(city));
  addCyl(30,1.1,pal.brass,[0,.5,0],city,30,80);
  for(let i=0;i<3;i++){
    const inner=[0,9.7,19.3][i], outer=[9.3,18.9,28.6][i];
    const shape=new T.Shape();shape.absarc(0,0,outer,0,tau,false);
    if(inner){const hole=new T.Path();hole.absarc(0,0,inner,0,tau,true);shape.holes.push(hole)}
    const geo=new T.ExtrudeGeometry(shape,{depth:6,bevelEnabled:false,curveSegments:48});
    geo.rotateX(-Math.PI/2);
    addMesh(geo,colors[i],[0,-6,0],rings[i]);
    rim(outer-.25,.23,[0,.06,0],rings[i]);
    const count=[5,12,14][i];
    for(let j=0;j<count;j++){
      const angle=j*tau/count,r=[5,14.3,24][i];
      const block=group(rings[i],r*Math.sin(angle),0,r*Math.cos(angle));
      block.rotation.y=angle;
      const h=[8,5,3][i]+(j%3)*1.1;
      addBox(4,h,3.8,i===0?pal.brass:pal.ivory,[0,h/2,0],block);
      addBox(4.45,.5,4.18,i===1?pal.enamelTeal:pal.edge,[0,h+.2,0],block);
      for(let k=1.5;k<h;k+=2.35)addBox(3,.58,.14,pal.darkIron,[0,k,1.93],block);
      if(i===2&&j%2===0)addCyl(.68,6,pal.satin,[1,4,-1],block,.46);
    }
    select(rings[i],i*2,'查看'+rentLines[i].label+'区');
  }
  plate('城市功能分区',36,6.3,[0,4.3,47.8],.23,root,true);
  return finish(phase=>{
    const s=evaluateLandRentDial(phase);
    spindle.rotation.x=s.leadScrewAngle;
    contacts.forEach((roller,i)=>{
      roller.visible=s.rents[i]>0;
      roller.position.y=Y(s.rents[i]);
    });
    caliper.position.x=X(s.distance);head.position.y=Y(Math.max(...s.rents));
    rings.forEach((o,i)=>o.position.y=2+s.lift[i]*4.75);
  });
}

/** Five pulley stations, each with a return cord and hanging counterweight. */
export function buildIndustrialLocater(g:TextbookGeometry):ModelMotion {
  const {pal,root,plate,rim,finish}=bench(g,117,110,37,false);
  tab(root,'port',-33,3,-26,19,17,.28);
  addCyl(47,6,pal.walnut,[0,3,0],root,46,96);
  for(const sign of [-1,1])for(const x of [-28,28])addCyl(3,1.8,pal.brass,[x,-.9,sign*26],root,2);
  rim(46.8,.52,[0,1.2,0]);rim(46,1.12,[0,6,0],root,pal.brass);
  addCyl(40,.8,pal.ivory,[0,6.35,0],root,40,96);
  illuminatedPanel(root,'compass',79,79,0,6.78,0,true,true);
  for(const r of [8,20,31,39.6])rim(r,.17,[0,6.84,0],root,pal.brass);
  for(let j=0;j<100;j++){
    const angle=j*tau/100;
    const t=addBox(j%5 ? .17 :.3,.13,j%5?1.4:3.2,pal.edge,[Math.sin(angle)*37.6,6.82,Math.cos(angle)*37.6],root);
    t.rotation.y=angle;
  }
  const factory=group(root,0,6.85,0);
  addCyl(8.2,1.8,pal.brass,[0,.9,0],factory,8,40);
  rim(8,.25,[0,1.75,0],factory);
  addBox(10,5.7,7,pal.enamelSlate,[-1,4.6,0],factory);
  for(let j=0;j<3;j++){
    addBox(3.45,.72,7.3,pal.gold,[-4.25+j*3.3,7.98,0],factory).rotation.z=.29;
    addBox(1.7,2.35,.25,pal.ivory,[-4+j*3,4.75,3.51],factory);
  }
  for(const k of [-1,1]){
    addCyl(1.12,11+k,pal.satin,[4.6,7+k*.5,k*1.6],factory,.82);
    addCyl(.99,.6,pal.edge,[4.6,12.3+k,k*1.6],factory);
  }
  focus(factory,'carriage','近看厂房');
  const stations=evaluateIndustrialLocater(0,0).nodes.map((n,i)=>{
    const base=group(root,n.x*43,6,n.z*43);
    base.rotation.y=-n.angle;
    addCyl(2.8,2,pal.brass,[0,1,0],base,2.5);
    addCyl(1.65,16,pal.brass,[0,9,0],base,1.3);
    for(const y of [2,4,13.6,15.2])rim(1.78,.25,[0,y,0],base);
    const pulley=group(base,0,17,0);
    for(const k of [-1,1]){
      addBox(1.2,4,.68,pal.gold,[0,15,k*1.8],base);
      addCyl(3.2,.4,pal.brass,[0,0,k],pulley,3.2,32).rotation.x=Math.PI/2;
      addCyl(.9,.67,pal.edge,[0,0,k*2.11],pulley).rotation.x=Math.PI/2;
    }
    addCyl(2.88,1.7,pal.darkIron,[0,0,0],pulley,2.88,32).rotation.x=Math.PI/2;
    const weight=group(base,4,9,0);
    const colors=[pal.enamelOchre,pal.enamelCrimson,pal.enamelSlate,pal.enamelTeal,pal.enamelEmerald];
    addCyl(2.6,5.75,colors[i],[0,0,0],weight,2.6,28);
    for(const y of [2.75,-2.75])rim(2.53,.32,[0,y,0],weight);
    addCyl(.82,1.55,pal.brass,[0,3.2,0],weight);
    const drop=addCyl(.22,1,pal.darkIron,[4,0,0],base,.22,8);
    addRod([2.65,18.25,0],[4,17,0],.23,pal.darkIron,base);
    const cord=addCyl(.3,1,pal.satin,[0,0,0],root,.3,10);
    addRod([0,17,1.9],[0,24,1.9],.38,pal.satin,base);
    // The two labels nearest the reader sit outboard of their pulleys.
    const reach = n.z > 0 ? 49 : 43;
    if(reach>43)addRod([0,24,1.9],[reach-43,25,1.9],.45,pal.brass,base);
    const tag=plate(n.label,16,6.1,[reach*n.x+1.9*Math.sin(-n.angle),32,reach*n.z+1.9*Math.cos(n.angle)],.74);
    for(const part of [base,tag,cord])select(part,i,'以'+n.label+'为主导因素');
    return {weight,drop,pulley,cord};
  });
  addBox(11,3,4,pal.brass,[0,4,47],root);
  plate('工业区位',28,6.4,[0,5,49.5],.48,root,true);
  const axis=new T.Vector3(0,1,0),start=new T.Vector3(),v=new T.Vector3();
  return finish((phase,selection)=>{
    const s=evaluateIndustrialLocater(phase,selection);
    const x=s.carriageX*40,z=s.carriageZ*40;
    factory.position.set(x,6.85,z);
    s.nodes.forEach((n,i)=>{
      const {weight,drop,pulley,cord}=stations[i];
      const active=i===selection;
      const offset=(n.weight-.24)*7;
      const y=10.1-offset;
      weight.position.y=y;
      const length=17-y-3.8;
      drop.position.y=17-length*.5;drop.scale.y=length;
      pulley.rotation.z=-offset/2.88;
      start.set(n.x*42,25.65,n.z*42);
      v.set(x-start.x,0,z-start.z).normalize().multiplyScalar(-7.8);
      v.set(x+v.x,8.3,z+v.z).sub(start);
      cord.position.copy(start).addScaledVector(v,.5);
      cord.scale.set(active?2.05:1.03,v.length(),active?2.05:1.03);
      cord.material=active?pal.enamelCrimson:pal.satin;
      cord.quaternion.setFromUnitVectors(axis,v.normalize());
    });
  });
}

/** Independent cases, with clear rail and water routes outside the built areas. */
export function buildTransportHub(g:TextbookGeometry):ModelMotion {
  const {pal,root,plate,finish}=bench(g,132,85,35);
  planchet(root,"transport-hub",0,7.68,0,124,77,true);
  addBox(122,.98,72,pal.ivory,[0,8,0],root);
  illuminatedPanel(root,'chart',121.6,71.8,0,8.505,0);
  for(const x of [-20,20])addBox(.65,.4,72,pal.brass,[x,8.55,0],root);
  const city=(x:number,mat:any,style:number)=>{
    const site=group(root,x,8.52,-10);
    const plots=[[0,-3,14],[-6.4,1,9],[6.4,-1,10],[-5.8,-9,7],[5.8,-9,6],[0,5,6]];
    plots.forEach(([a,b,h],i)=>{
      const layer=group(site,a,0,b);
      const height=h*(style===0 ? .62 :style===2?1.38:1);
      addBox(4.85,height,5.3,mat,[0,height*.5,0],layer);
      if(style===0){
        const roof=addCyl(4.45,2.65,pal.enamelTeal,[0,height+1.3,0],layer,1.5,4);
        roof.rotation.y=Math.PI/4;
        if(i===0)for(let j=1;j<3;j++){
          addCyl(2.55,3.5,pal.enamelCrimson,[0,height+2.8*j,0],layer,2.38,8);
          addCyl(3.58,1.55,pal.enamelTeal,[0,height+2.8*j+1.65,0],layer,.9,8);
        }
      } else addBox(5.3,.64,5.7,pal.edge,[0,height+.32,0],layer);
      for(let j=1.75;j<height;j+=2.7){
        addBox(3.8,.66,.15,pal.ivory,[0,j,2.67],layer);
        addBox(.15,.66,4,pal.edge,[2.44,j,0],layer);
      }
    });
    return site;
  };
  const cities=[city(-32,pal.enamelOchre,0),city(-6,pal.enamelCrimson,1),city(31,pal.enamelTeal,2)];
  const places=['扬州','石家庄','新加坡'];
  for(let i=0;i<3;i++){
    const x=(i-1)*40;
    const tag=plate(places[i],24,6.6,[x,11.35,31],.86);
    addBox(18,2.3,2,pal.brass,[x,9.65,29.5],root);
    select(tag,i,'观察'+places[i]);select(cities[i],i,'观察'+places[i]);
  }
  // Towpaths, mooring posts and a separate quay for the two waterways.
  for(const x of [-51,50]){
    const width=x<0?12:18;
    addBox(width,.58,59,pal.water,[x,8.61,-5],root);
    for(const side of [-1,1]){
      addBox(.85,1,59,pal.brass,[x+side*width/2,9,-5],root);
      for(let k=-31;k<=20;k+=8)addCyl(.51,1.46,pal.satin,[x+side*width/2,9.8,k],root);
    }
  }
  for(let j=0;j<3;j++)addBox(7,1.3,3.5,pal.walnut,[42,9,-16+j*12],root);
  for(let j=0;j<3;j++){
    const gantry=group(root,38,9,-16+j*12);
    addBox(1.4,8,1.45,pal.satin,[0,4,0],gantry);
    addBox(9,.97,1.4,pal.gold,[2.6,8,0],gantry);
    addRod([0,4,0],[5,8,0],.26,pal.brass,gantry);
    addRod([6.6,8,0],[6.6,5,0],.14,pal.satin,gantry);
  }
  for(let z=-33;z<23;z+=3.2)addBox(6,.35,.8,pal.walnut,[10,8.65,z],root);
  for(let x=-17;x<=16;x+=3.25)addBox(.84,.34,6,pal.walnut,[x,8.67,9],root);
  for(const side of [-1,1]){
    addBox(.49,.64,58,pal.steel,[10+side*1.7,9,-5],root);
    addBox(37,.62,.49,pal.steel,[0,9,9+side*1.7],root);
  }
  const train=group(root,10,9.38,0);
  for(let j=-1;j<=1;j++){
    const car=group(train,0,0,j*6.6);
    addBox(4,3.1,6,pal.enamelCrimson,[0,2.25,0],car);
    addBox(4.4,.58,6.2,pal.edge,[0,3.85,0],car);
    for(const sign of [-1,1]){
      addBox(.11,1,5.25,pal.ivory,[sign*2.02,2.52,0],car);
      for(const k of [-2,2])addCyl(.77,.51,pal.darkIron,[sign*1.7,.76,k],car).rotation.z=Math.PI/2;
    }
  }
  const vessel=(x:number,freight:boolean)=>{
    const boat=group(root,x,9,0);
    const hull=new T.Shape();
    hull.moveTo(-2.9,-6);hull.lineTo(2.9,-6);hull.lineTo(2.9,4);
    hull.quadraticCurveTo(2.5,6,0,8);hull.quadraticCurveTo(-2.5,6,-2.9,4);hull.closePath();
    const geo=new T.ExtrudeGeometry(hull,{depth:1.8,bevelSize:.25,bevelThickness:.2,bevelSegments:2});
    geo.rotateX(-Math.PI/2);
    addMesh(geo,freight?pal.enamelSlate:pal.walnut,[0,0,0],boat);
    addBox(4.6,2.8,3.2,pal.ivory,[0,3.3,3.6],boat);
    addBox(5.2,.5,3.6,pal.brass,[0,4.95,3.6],boat);
    for(let j=0;j<3;j++)addBox(4.65,1.5,2,[pal.enamelCrimson,pal.enamelOchre,pal.enamelTeal][j],[0,2.68,-4+j*2.18],boat);
    addRod([0,2,1],[0,7,1],.16,pal.gold,boat);
    return boat;
  };
  const barge=vessel(-51,false),ship=vessel(51,true);
  barge.rotation.y=Math.PI;
  [barge,train,ship].forEach((o,i)=>select(o,i,'观察'+places[i]));
  plate('交通枢纽与聚落',38,6.2,[0,4.3,43.2],.35,root,true);
  return finish(phase=>{
    const s=evaluateTransportHub(phase);
    [s.canalCityScale,s.railCityScale,s.portCityScale].forEach((v,i)=>cities[i].scale.y=v);
    barge.position.z=-26+41*s.bargeT;
    train.position.z=-23+36*s.trainT;
    ship.position.z=16-41*s.shipT;
  });
}

/** A common pitch, exact tooth ratio and fixed angular registration keep contact. */
export function buildSustainabilityGears(g:TextbookGeometry):ModelMotion {
  const {pal,root,plate,finish}=bench(g,124,104,34);
  planchet(root,"sustainability-gears",0,7.68,0,116,96,true);
  addBox(113,1.65,92,pal.darkIron,[0,8.3,0],root);
  illuminatedPanel(root,'night',112.9,91.9,0,9.18,0);
  const module=1.2, meshDist=(centreTeeth+planetTeeth)*module/2;
  const makeWheel=(x:number,z:number,teeth:number,mat:any)=>{
    addCyl(4.1,3.8,pal.brass,[x,11,z],root,3.3);
    addCyl(1.75,8.7,pal.steel,[x,14,z],root);
    const gear=buildSpokedGear((teeth+2)*module/2,teeth,2.5,mat,pal,root);
    gear.position.set(x,15,z);gear.rotation.x=Math.PI/2;
    addScrew(x,18.15,z,pal,root,2.2);
    const radius=(teeth+2)*module/2;
    for(let j=0;j<6;j++){
      const a=j*tau/6,b=a+tau/12;
      const fixed=[Math.cos(a)*radius*.5,Math.sin(a)*radius*.5,-1.49] as Vec3;
      addMesh(new T.TorusGeometry(.81,.17,6,16),pal.gold,fixed,gear);
      addMesh(new T.SphereGeometry(.55,8,6),pal.enamelCrimson,fixed,gear);
      addMesh(new T.SphereGeometry(.32,8,6),pal.edge,[Math.cos(b)*radius*.77,Math.sin(b)*radius*.77,-1.67],gear);
    }
    return gear;
  };
  const main=makeWheel(0,0,centreTeeth,pal.gold);
  focus(main,'governor','近看管理调控轮');
  const wheels=[-Math.PI/2,Math.PI*5/6,Math.PI/6].map((a,i)=>{
    const gear=makeWheel(Math.cos(a)*meshDist,Math.sin(a)*meshDist,planetTeeth,
      [pal.enamelSlate,pal.enamelOchre,pal.enamelEmerald][i]);
    const registration=(a*(centreTeeth+planetTeeth)+Math.PI*planetTeeth-.25*tau)/planetTeeth;
    if(i===2)focus(gear,'ecology','观察生态轮与红柱');
    return {gear,registration};
  });
  const points=[[-40,22],[-41,-12],[-17,-37],[0,-43],[17,-37],[41,-12],[40,22],[0,32]];
  const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,11.6,z)),true);
  addMesh(new T.TubeGeometry(curve,128,.62,8,true),pal.edge,[0,0,0],root);
  for(const [x,z] of points)addCyl(.84,2.5,pal.brass,[x,10.36,z],root);
  const beads=Array.from({length:12},(_,i)=>addMesh(new T.SphereGeometry(1.6,20,12),[pal.enamelEmerald,pal.gold,pal.ivory][i%3],[0,0,0],root));
  const waste=group(root,48,9,7);
  const column=addCyl(2.85,1,pal.enamelCrimson,[0,0,0],waste);
  for(const x of [-3.55,3.55])addCyl(.4,22,pal.gold,[x,11,0],waste);
  for(const y of [1,22])addCyl(4.35,1.75,pal.brass,[0,y,0],waste,4,36);
  for(let j=1;j<10;j++)addBox(j%5 ? .92 :1.7,.19,.45,pal.ivory,[3.1,1.5+j*2,1.2],waste);
  select(waste,1,'观察高耗高排');
  const dial=buildIvoryDial(7.9,pal,root);
  dial.group.position.set(-48,15,7);dial.group.rotation.x=-.88;
  addCyl(3,6,pal.brass,[-48,11,7],root);
  select(dial.group,2,'观察减量回收');
  const tags:[string,number,number][]=[['社会 · 目的',0,-26],['经济 · 条件',-24,39],['生态 · 基础',24,39]];
  tags.forEach(([text,x,z],i)=>{
    const k=i===0?21:12.4;
    if(i===0){
      // Index the upper wheel with its own bracket on the clear side of the frame.
      x=-35;z=-31;
    }
    addCyl(1.1,k-9.8,pal.brass,[x,(k+8.2)/2,z-1.2],root);
    const tag=plate(text,26,6.7,[x,k,z],.86);
    if(i===2)focus(tag,'ecology','近看生态轮');
  });
  plate('可持续发展',35,6.4,[0,4.15,52.85],.38,root,true);
  return finish((phase,selection)=>{
    const s=evaluateSustainabilityGears(phase,selection);
    main.rotation.z=s.governorAngle;
    wheels.forEach(({gear,registration},i)=>gear.rotation.z=registration+[s.socialAngle,s.econAngle,s.ecoAngle][i]);
    const h=s.wasteAccumulation*20;
    column.scale.y=h;column.position.y=1.7+h*.5;
    dial.needle.rotation.z=(.5-s.wasteAccumulation)*2.3;
    beads.forEach((b,i)=>curve.getPointAt((s.beadFlowT+i/12)%1,b.position));
  });
}

export {bench,group,bind,select,focus};
