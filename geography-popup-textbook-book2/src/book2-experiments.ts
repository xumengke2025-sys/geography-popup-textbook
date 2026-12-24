import {ground,tab,planchet,pivot} from './book2-goldsmith';
import { THREE as T } from './reference/engine.js';
import type { ModelMotion,TextbookGeometry,Vec3 } from './textbook-geometry';
import { layout, change, level, seasons, harvest } from './textbook-lessons';
import { bench, group, bind, select, focus } from './book2-instruments';
import { addBox, addCyl, addMesh, addRod, buildIvoryDial, addScrew } from './book2-mechanical-kit';
import { illuminatedPanel } from './textbook-illumination';

type Bed=ReturnType<typeof bench>;
const tau=Math.PI*2, half=Math.PI/2;
const unit=(v:number)=>Math.min(1,Math.max(0,v));

/** A seed counter, a calendar leaf, and a pair of calliper feet use the
 * same phase projection. Each piece can be picked across its entire face. */
function rule(b:Bed,z:number,stops:number[],label:string,type:'grain'|'calendar'|'probes',x0=-47,x1=47){
  const {root,pal}=b,w=x1-x0;
  const carriage=group(root,0,10,z);
  addRod([x0-2,9,z],[x1+2,9,z],.64,pal.gold,root);
  for(const t of stops){
    addBox(.29,.55,5.5,pal.brass,[x0+w*t,8,z],root);
    addCyl(.95,.52,pal.brass,[x0+w*t,8,z+3.2],root);
  }
  if(type==='grain'){
    addCyl(3.65,2,pal.enamelEmerald,[0,0,0],carriage);
    pivot(b,carriage,0,1,0,3.18,pal.enamelOchre);
    tab(carriage,'rice',0,1.2,0,12,11);
  }else if(type==='calendar'){
    addBox(9.9,.9,7,pal.ivory,[0,0,0],carriage);
    for(const x of [-4.8,4.8])addRod([x,0,-3.6],[x,0,3.6],.48,pal.gold,carriage);
    illuminatedPanel(carriage,'sun',6.9,6.9,0,.48,0,true,true);
  }else{
    addBox(21,1.38,3.4,pal.brass,[0,0,0],carriage);
    for(const x of [-9.6,9.6])addBox(1.23,1.65,8.6,pal.gold,[x,.4,0],carriage);
    pivot(b,carriage,0,1.2,0,2.95,pal.enamelSlate);
  }
  bind(carriage,{kind:'phase-track',track:{start:[x0,11,z],end:[x1,11,z]},label});
  return (p:number)=>{carriage.position.x=x0+w*p};
}

// Endpoints move independently. Keep the rods circular, changing only their length.
export function link(o:any,a:Vec3,b:Vec3){
  const u=new T.Vector3(...a),v=new T.Vector3(...b).sub(u);
  o.position.copy(u).addScaledVector(v,.5);
  o.scale.y=Math.max(.001,v.length());
  if(v.lengthSq()>.000001)o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
}

export function belfry(b:Bed,home:boolean,moving:boolean) {
  const {root,pal,rim}=b, tower=group(root);
  const roof=home?pal.enamelCrimson:moving?pal.enamelOchre:pal.enamelTeal;
  addCyl(5.1,1.1,pal.brass,[0,.55,0],tower,4.65,24);
  rim(4.58,.22,[0,1.15,0],tower);
  const h=home?8:6;
  addCyl(2.85,h,pal.ivory,[0,h/2+1,0],tower,2.5,8);
  for(let k=0;k<8;k++){
    const wall=group(tower);wall.rotation.y=k*tau/8;
    addBox(.8,2,.16,pal.darkIron,[0,h-.68,2.46],wall);
    addCyl(.4,.24,pal.darkIron,[0,h+.31,2.45],wall,.4,12).rotation.x=half;
  }
  addCyl(3.1,.72,pal.gold,[0,h+1.1,0],tower,3.3,8);
  addCyl(3.73,5.27,roof,[0,h+4,0],tower,.2,8);
  addCyl(.18,2,pal.edge,[0,h+7,0],tower);
  addMesh(new T.SphereGeometry(.63,10,8),pal.gold,[0,h+7.75,0],tower);
  for(const side of [-1,1]){
    addBox(2.65,2.8,2.66,pal.ivory,[side*3,2.5,1.36],tower);
    addCyl(2.29,2.2,roof,[side*3,5,1.36],tower,0,4).rotation.y=Math.PI/4;
    addBox(.83,1.72,.2,pal.walnut,[side*3,2.01,2.73],tower);
  }
  return tower;
}

/** Two distinct questions. Which places are covered by a radius? Which centre is nearest?
 * The last experiment moves the gold town while all other pivots remain seated. */
export function buildServiceCompass(g:TextbookGeometry):ModelMotion{
  const bed=bench(g,130,111,40,false),{root,pal,rim,plate,finish}=bed;
  const x0=-4,z0=-4,k=.197;
  const x=(v:number)=>x0+(v-280)*k,z=(v:number)=>z0+(v-155)*k;
  ground(bed,'service-hexagon',123,107);
  planchet(root,'service-hexagon',0,9.35,-4,108,85);
  addBox(108,1.68,85,pal.ivory,[0,8.46,-4],root);
  // Hinged divider legs keep constant length while their spread controls the construction.
  const left=addCyl(.82,1,pal.gold,[0,0,0],root),right=addCyl(.82,1,pal.gold,[0,0,0],root);
  const hinge=group(root);
  pivot(bed,hinge,0,0,0,2.75,pal.enamelSlate);
  const shoe=group(root);
  pivot(bed,shoe,0,0,0,3.25);
  const drag=(p:number)=>{
    const distance=11+32*p,y=Math.sqrt(26**2-(distance/2)**2);
    const top:Vec3=[-23+distance*.5,8.3+y,44];
    link(left,[-23,8.3,44],top);link(right,top,[-23+distance,8.3,44]);
    hinge.position.set(...top);shoe.position.set(-23+distance,8.4,44);
  };
  for(const piece of [shoe,right])bind(piece,{kind:'phase-track',track:{start:[-12,8.4,44],end:[20,8.4,44]},label:'拖动分规右脚，比较覆盖与分界'});
  for(let j=0;j<=32;j++)addBox(.15,.36,j%8?1.6:3,pal.brass,[-12+j,7.8,48],root);
  addRod([x(420),9.35,z(155)],[x(474),9.35,z(178)],2,pal.darkIron,root);
  addRod([x(420),9.76,z(155)],[x(474),9.76,z(178)],.73,pal.gold,root);
  const pens=Array.from({length:7},(_,i)=>{
    const tower=belfry(bed,!i,i===1);
    const miniature=tab(tower,i%3===1?'hall':'town',0,1.08,4.1,10.8,i?8:10,(i%3-1)*.15);
    miniature.raycast=T.Mesh.prototype.raycast;
    tower.scale.setScalar(i===0?1.07:i%2?.95:.88);
    const base=group(root);
    const glass=addMesh(new T.CircleGeometry(1,96),pal.water,[0,0,0],base);
    glass.rotation.x=-half;glass.castShadow=false;glass.receiveShadow=false;
    const outline=rim(1,.018,[0,.06,0],base,i===0?pal.enamelCrimson:pal.enamelSlate);
    const arm=group(base,0,.62,0);
    arm.rotation.y=i?-(i-1)*tau/6-.38:.6;
    const rod=addBox(1,.47,.56,pal.edge,[0,0,0],arm);
    const point=addCyl(.78,1.18,pal.gold,[0,0,0],arm);
    if(i===1){
      bind(tower,{kind:'phase-track',track:{start:[x(420),14,z(155)],end:[x(474),14,z(178)],
        travel:{position:p=>unit((p-.8)/.2),phase:q=>.8+q*.2}},label:'沿槽拖动乙镇，观察分界线'});
    }else if(!i)focus(tower,'cell','近看甲镇的服务边界');
    else select(tower,3,'回到等距排列');
    return {base,tower,glass,outline,arm,rod,point};
  });
  pal.water.opacity=.38;pal.water.depthWrite=false;pal.water.color.set('#9bd7e8');
  for(const j of [0,1])plate(j?'乙':'甲',4.8,4.7,[0,1.2,7.4],half,pens[j].tower);
  const rule=group(root,x0,11.5,z0);
  const beam=addBox(1,.45,.85,pal.gold,[0,0,0],rule);
  const centre=addCyl(1.23,.66,pal.ivory,[0,.3,0],rule);
  const edges=Array.from({length:6},()=>{
    const foot=addCyl(.9,1,pal.edge,[0,0,0],root);
    const ink=addCyl(.62,1,pal.enamelCrimson,[0,0,0],root);
    const pin=addCyl(1.1,1.16,pal.gold,[0,12,0],root);
    return {foot,ink,pin};
  });
  const light=addMesh(new T.BufferGeometry(),pal.enamelTeal,[0,10.4,0],root);
  const verts=new T.BufferAttribute(new Float32Array(6*9),3);
  light.geometry.setAttribute('position',verts);light.frustumCulled=false;
  light.castShadow=false;
  plate('分规',13,5.2,[-37,8.2,44],half,root);
  const model=finish(p=>{
    const {towns,polygon,radius}=layout(p), r=k*radius;
    pens.forEach(({base,tower,glass,outline,arm,rod,point},i)=>{
      const [a,b]=towns[i],y=9.97+(i%3)*.09;
      base.position.set(x(a),y,z(b));tower.position.set(x(a),10.56,z(b));
      glass.scale.setScalar(r);outline.scale.setScalar(r);
      glass.visible=p<.59; outline.visible=p<.8;
      arm.visible=p<=.46;
      rod.position.x=r*.5;rod.scale.x=r;point.position.x=r;
    });
    const dx=x(towns[1][0])-x0,dz=z(towns[1][1])-z0;
    const length=Math.hypot(dx,dz);
    rule.visible=p>.46;rule.rotation.y=-Math.atan2(dz,dx);
    beam.position.x=centre.position.x=length*.5;beam.scale.x=length;
    // Match the edge to its own bisector, independent of the clipping vertex order.
    light.visible=p>=.8;
    polygon.forEach(([a,b],i)=>{
      const [c,d]=polygon[(i+1)%polygon.length];
      verts.setXYZ(i*3,x0,0,z0);verts.setXYZ(i*3+1,x(c),0,z(d));verts.setXYZ(i*3+2,x(a),0,z(b));
      const mx=(a+c)/2,my=(b+d)/2;
      const dir=towns.slice(1,7).findIndex(([u,v])=>Math.abs(Math.hypot(mx-u,my-v)-Math.hypot(mx-280,my-155))<.0001);
      const {foot,ink,pin}=edges[i];
      const t=dir===0?unit((p-.46)/.12):unit((p-.58)*5/.22-(dir-1));
      foot.visible=ink.visible=pin.visible=t>.001;
      const endX=x(a+t*(c-a)),endZ=z(b+t*(d-b));
      link(foot,[x(a),11.93,z(b)],[endX,11.93,endZ]);
      link(ink,[x(a),12.44,z(b)],[endX,12.44,endZ]);
      pin.position.set(x(a),12.42,z(b));
    });
    verts.needsUpdate=true;light.geometry.computeVertexNormals();
    drag(p);
  });
  return model;
}

/** A fixed-width travelling caliper. The slotted beam tilts but the interval
 * on the horizontal axis is mechanically constrained to 1/5 of the curve. */
export function buildRateCam(g:TextbookGeometry):ModelMotion{
  const b=bench(g,124,56,68,false),{root,pal,plate,finish}=b;
  ground(b,"urban-rate",120,53);
  const X=(t:number)=>-48+96*t,Y=(t:number)=>19+(level(t)-20)*.72;
  const push=rule(b,17,[0,.49,1],'移动双针，保持两针的时间间隔','probes',X(0)+9.6,X(.8)+9.6);
  addBox(110,50,2,pal.darkIron,[0,39,-14],root);
  illuminatedPanel(root,'firmament',108,48,0,39,-12.97,false);
  for(const x of [-55,55]){
    addCyl(1.9,55,pal.brass,[x,35,-14],root);
    addCyl(3.8,4,pal.gold,[x,9.5,-14],root,2.1);
    addMesh(new T.SphereGeometry(2.65,20,12),pal.gold,[x,64,-14],root);
  }
  addRod([-55,63,-13],[55,63,-13],1,pal.gold,root);
  for(let j=0;j<=5;j++){
    const y=19+j*7.2;
    addRod([-48,y,-12.45],[48,y,-12.45],.105,pal.satin,root);
    addBox(2,.38,.4,pal.edge,[-49,y,-12],root);
  }
  addRod([-48,19,-12],[-48,60,-12],.38,pal.ivory,root);
  addRod([-48,19,-12],[49,19,-12],.38,pal.ivory,root);
  const nodes=Array.from({length:81},(_,i)=>new T.Vector3(X(i/80),Y(i/80),-11.45));
  addMesh(new T.TubeGeometry(new T.CatmullRomCurve3(nodes),120,.81,10),pal.edge,[0,0,0],root);
  plate('城镇人口比重',29,5.2,[-28,55,-12],0);
  plate('时间',12,5,[41,23,-11.4],0);
  const carriage=group(root);
  addBox(25,3.7,5,pal.brass,[0,13,-9],carriage);
  addRod([0,12,-8],[0,11,17],1.16,pal.gold,carriage);
  const rollers=[-1,1].map(dir=>{
    const r=group(carriage,9.6*dir,0,-8);
    addCyl(2.5,2.7,pal.brass,[0,0,0],r).rotation.x=half;
    addCyl(1.85,1.4,dir>0?pal.enamelSlate:pal.ivory,[0,0,1.6],r).rotation.x=half;
    addCyl(.63,1,pal.gold,[0,0,2.2],r).rotation.x=half;
    const stem=addCyl(.53,1,dir>0?pal.enamelSlate:pal.ivory,[0,0,0],carriage);
    return {r,stem};
  });
  const span=addCyl(.53,1,pal.gold,[0,0,0],carriage);
  const diff=addCyl(.94,1,pal.enamelCrimson,[0,0,0],carriage);
  const datum=addCyl(.24,1,pal.ivory,[0,0,0],carriage);
  bind(carriage,{kind:'phase-track',track:{start:[-38.4,32,-8],end:[38.4,32,-8]},label:'平移双针'});
  plate('等时双针仪',32,5.4,[0,4.6,28.8],.23,root,true);
  return finish(p=>{
    const {start,end}=change(p),a=Y(start),d=Y(end);
    push(p);carriage.position.x=X(start)+9.6;
    rollers.forEach(({r,stem},i)=>{
      r.position.y=i?d:a;const x=r.position.x;
      link(stem,[x,13,-8],[x,r.position.y,-8]);
    });
    link(span,[-9.6,a,-6.9],[9.6,d,-6.9]);
    link(diff,[9.6,a,-6.7],[9.6,d,-6.7]);
    link(datum,[-9.6,a,-6.8],[9.6,a,-6.8]);
  });
}

/** The twelve rain columns rotate together. The summer aperture and dial
 * belong to the fixed bed, so no rain is lost as a year is shifted. */
export function buildRainCalendar(g:TextbookGeometry):ModelMotion{
  const b=bench(g,128,99,43,false),{root,pal,plate,rim,finish}=b;
  ground(b,"rain-calendar",124,96);
  const cx=-19,cz=-4,hub=group(root,cx,8,cz);
  addCyl(38,2,pal.brass,[0,1,0],hub,37.5,96);
  addCyl(37,1,pal.darkIron,[0,2,0],hub,37,96);
  rim(37.17,.47,[0,2.42,0],hub);
  const drum=group(hub,0,2.68,0);
  addCyl(28,.74,pal.ivory,[0,.37,0],drum,28,96);
  rim(27.6,.47,[0,.81,0],drum,pal.gold);
  rim(15,.32,[0,.86,0],drum,pal.brass);
  const arc=addMesh(new T.TorusGeometry(29.6,1.38,10,72,half),pal.enamelCrimson,[0,3,0],hub);
  arc.rotation.x=half;arc.rotation.z=Math.PI/4;
  seasons(0).rain.forEach((v,i)=>{
    const a=i*tau/12,s=Math.sin(a),c=-Math.cos(a);
    const tag=plate(String(i+1),5.5,4.7,[s*33,3.9,c*33],half,hub,i<5||i>7);
    if(i>=5&&i<=7)select(tag,0,'对准六至八月');
    const h=2+v*.093;
    addCyl(3.63,h,pal.enamelSlate,[s*21.5,.8+h/2,c*21.5],drum,3.55,24);
    for(const y of [1.4,h+.74])rim(3.58,.28,[s*21.5,y,c*21.5],drum,pal.edge);
    addCyl(3.27,.52,pal.enamelTeal,[s*21.5,h+1,c*21.5],drum);
  });
  addCyl(13,3,pal.gold,[0,3,0],hub);
  illuminatedPanel(hub,'sun',25,25,0,4.57,0,true,true);
  const meter=buildIvoryDial(16,pal,root);
  meter.group.position.set(37,21,-10);meter.group.rotation.x=-.83;
  addCyl(8,10,pal.brass,[37,13,-10],root,5);
  focus(meter.group,'rainDial','读高温期降水量');
  plate('6—8 月降水',32,6.3,[37,11,9],1,root);
  plate('全年 1080 mm',32,6.3,[37,11,19],1,root,true);
  const push=rule(b,39,Array.from({length:7},(_,j)=>j/6),'移动雨季，保持全年降水量','calendar',-41,43);
  bind(drum,{kind:'phase-dial',label:'转动历盘，保持全年降水量',dial:{center:[cx,13,cz],plane:'xz',turns:.5,radiusX:22,radiusY:22}});
  plate('雨热历盘',28,6.1,[0,4.35,50.23],.22,root,true);
  return finish(p=>{
    const {offset,summer}=seasons(p);
    drum.rotation.y=-offset*tau/12;
    meter.needle.rotation.z=1.24-2.48*summer/640;
    push(p);
  });
}

/** A planimeter-style sliding frame. Width times height maps directly onto the
 * gold output needle, with the initial hundred-tonne position marked in red. */
export function buildHarvestScale(g:TextbookGeometry):ModelMotion{
  const b=bench(g,125,64,66,false),{root,pal,plate,finish}=b;
  ground(b,"land-feedback",121,61);
  const push=rule(b,22,[0,1/3,2/3,1],'对照开垦初期与长期结果','grain');
  addBox(113,47,2,pal.darkIron,[0,37,-17],root);
  illuminatedPanel(root,'firmament',111,45,-.1,37,-15.92,false);
  for(const x of [-56,22,56]){
    addCyl(1.4,52,pal.brass,[x,34,-15.5],root);
    addCyl(3.5,4,pal.edge,[x,10,-15.5],root,1.9);
    addMesh(new T.SphereGeometry(2.67,16,12),pal.edge,[x,61,-15.5],root);
  }
  addRod([-56,60,-15],[56,60,-15],.93,pal.gold,root);
  const origin=-50,bottom=20;
  const field=addBox(1,1,.63,pal.enamelEmerald,[0,0,-14.75],root);
  const baseline=addBox(66,.42,1,pal.ivory,[-17,bottom,-13.7],root);
  const vert=addCyl(.78,1,pal.gold,[0,0,0],root),top=addCyl(.78,1,pal.gold,[0,0,0],root);
  addRod([origin,bottom,-14],[origin,55,-14],.64,pal.ivory,root);
  for(let j=0;j<17;j++)addBox(.26,j%5?1.2:2.7,.35,pal.edge,[origin+4*j,bottom-1.5,-13],root);
  for(let i=1;i<=5;i++)addBox(1.8,.29,.5,pal.edge,[origin-1,20+6.4*i,-13],root);
  for(let j=0;j<10;j++)addBox(.33,1.2,.52,pal.ivory,[-10,21+j*3.2,-13],root);
  for(let j=0;j<10;j++)addBox(2,.23,.52,pal.ivory,[-49+4*j,52,-13],root);
  const pivot=addCyl(1.81,1.4,pal.enamelCrimson,[0,0,-12],root);pivot.rotation.x=half;
  for(const part of [vert,top,pivot,field,baseline])focus(part,'area','比较面积和单产');
  plate('单产',13,4.7,[-42,56,-13],0);
  plate('耕地面积',24,5.6,[-17,14,-10],.25);
  const gauge=buildIvoryDial(12.6,pal,root);
  gauge.group.position.set(39,40,-10);gauge.needle.children[0].material=pal.gold;
  addRod([39,11,-12],[39,36,-12],1.66,pal.gold,root);
  plate('总产量',18,5.4,[39,20,-10],.18);
  focus(gauge.group,'grain','观察总产量');
  const lever=group(root,2,11,3);
  addCyl(4,5,pal.brass,[0,0,0],lever);
  const handle=group(lever,0,2,0);
  addRod([0,0,0],[0,11,0],.8,pal.gold,handle);
  addMesh(new T.SphereGeometry(2.4,16,12),pal.enamelCrimson,[0,11,0],handle);
  bind(handle,{kind:'select',selection:1,toggleTo:0,keepPhase:true,label:'切换垦殖与保土情景'});
  select(plate('开垦',14,5.6,[-12,9,5],1.1),0,'继续开垦');
  select(plate('保土',14,5.6,[16,9,5],1.1),1,'保土');
  plate('垦殖与收成',31,6.1,[0,4.4,32.88],.21,root,true);
  return finish((p,sel)=>{
    const {area,yieldPerArea,total}=harvest(p,sel===1);
    const w=area*.4,h=yieldPerArea*32;
    field.scale.set(w,h,1);field.position.set(origin+w/2,bottom+h/2,-14.75);
    link(vert,[origin+w,bottom,-12.8],[origin+w,bottom+h,-12.8]);
    link(top,[origin,bottom+h,-12.8],[origin+w,bottom+h,-12.8]);
    pivot.position.set(origin+w,bottom+h,-12);
    handle.rotation.z=sel===1?-.69:.69;
    gauge.needle.rotation.z=(100-total)*.05;
    push(p);
  });
}

