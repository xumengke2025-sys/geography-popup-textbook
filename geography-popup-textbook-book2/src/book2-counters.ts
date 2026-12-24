import {THREE as T} from './reference/engine.js';
import type {Study} from './book2-studies';
import {group,bind} from './book2-instruments';
import {addCyl,addMesh,addRod,addBox} from './book2-mechanical-kit';
import {type Bed,dial,track,tab,pivot,hand,planchet,painted} from './book2-goldsmith';
import {design} from './book2-apparatus';
import {plates} from '../../atlas/shared/plates';
import {arcade,paper,vignette,divisions} from '../../atlas/shared/atelier';
import {link} from './book2-experiments';
import type {Vec3} from './textbook-geometry';

const half=Math.PI/2,tau=4*half;
export function control(b:Bed,s:Study){
  const {root,pal}=b,[form,op,label]=design(s.id);
  const phen=plates[s.id];
  const none=()=>{};
  if(['station','ship','layer','sluice'].includes(op)||form==='road'||form==='bridge'||form==='volvelle'||s.id==='parks'||s.id==='hill-fields'||s.id==='village-stream')return none;
  if(op==='clock'||op==='leaf'||op==='well'){
    const x=form==='balance'||form==='barrel'?0:42;
    const r=x?13.2:12.5;
    const z=x?13:14;
    return dial(b,x,9,z,r,op==='clock'?'luna':op==='well'?'rose':phen.right,label,.69,-.595);
  }
  if(op==='gate'){
    const x=form==='thermosiphon'?-49:49;
    const z=11,y=12;
    for(const side of [-1,1])addRod([x+side*3.3,8,z],[x+side*3.3,y+32,z],.67,pal.brass,root);
    addBox(8.7,1.2,3,pal.gold,[x,41,z],root);
    for(let j=0;j<=20;j++)addBox(j%5?1.2:2.8,.31,.84,pal.edge,[x-3.7,y+1.4*j,z+.6],root);
    const lift=group(root);
    addBox(8.2,4.9,3.1,pal.enamelSlate,[0,0,0],lift);
    addCyl(2.12,1.3,pal.gold,[0,0,2],lift).rotation.x=half;
    addMesh(new T.OctahedronGeometry(1.57),pal.enamelCrimson,[0,0,3.1],lift);
    return track(lift,[x,y,z],[x,y+28,z],label);
  }
  const z=17;
  const shuttle=group(root);
  if(op==='boat'){
    addBox(96,.48,6.8,pal.enamelTeal,[0,7.89,z],root);
    addCyl(2.32,2,pal.walnut,[0,1,0],shuttle,3.34,8).scale.x=2.7;
    tab(shuttle,'sail',0,1,0,15,14);
  }else if(op==='coach'){
    for(const side of [-1,1])addRod([-49,8.35,z+side*2.3],[49,8.35,z+side*2.3],.44,pal.steel,root);
    addBox(13,4.2,5,pal.enamelSlate,[0,3.67,0],shuttle);
    addBox(13.2,.51,5.24,pal.gold,[0,5.91,0],shuttle);
    for(const x of [-4,0,4])addBox(2.4,1.82,.45,pal.ivory,[x,4.07,2.51],shuttle);
    for(const x of [-4,4])for(const k of [-1,1])addCyl(1.48,.88,pal.walnut,[x,1.54,k*2.37],shuttle).rotation.x=half;
  }else{
    addRod([-47,8.4,z],[47,8.4,z],.65,pal.brass,root);
    for(let j=0;j<=40;j++)addBox(.21,.38,j%5?1.5:3,pal.satin,[-45+2.25*j,7.88,z+2.62],root);
    if(op==='house')tab(shuttle,'hall',0,1.5,1,14,12);
    addBox(3.5,1.24,8,pal.gold,[0,.81,0],shuttle);
    pivot(b,shuttle,0,2,0,3.24,pal.enamelTeal);
  }
  shuttle.traverse((o:any)=>{if(o.isMesh)o.raycast=T.Mesh.prototype.raycast});
  return track(shuttle,[-45,8.45,z],[45,8.45,z],label);
}

type Move=(p:number,f:number[],v:number[])=>void;
export function counter(b:Bed,s:Study,parent:any):Move{
  const {root,pal,rim,plate}=b,[form,op,label]=design(s.id),art=plates[s.id];
  const enamel=[pal.enamelSlate,pal.enamelCrimson,pal.enamelEmerald];
  const at=(i:number)=>s.labels.length===3?26*(i-1):35*(i-.5);
  const stage=group(parent,0,8,-12);
  if(form==='volvelle'||form==='garden'||form==='circle'){
    const x=-7,z=-8,r=28;
    const wheel=group(root,x,9.4,z);
    addCyl(r,1.8,pal.brass,[0,-.9,0],wheel,r,96);
    const face=painted((c,w,h)=>{
      paper(c,w,h);arcade(c,512,512,512,30);
      divisions(c,512,512,446,100,32);
      if(form==='circle')vignette(c,art.left,512,512,366,340);
    });
    const disk=addMesh(new T.CircleGeometry(r,128),face,[0,.06,0],wheel);
    disk.rotation.x=-half;disk.userData.ornament=true;
    rim(r,.5,[0,0,0],wheel);
    if(form==='circle'){
      const circle=rim(21,.42,[0,.47,0],wheel,pal.enamelSlate);
      const arm=group(wheel,0,.94,0);
      const pin=group(wheel,0,1.2,0);
      addRod([0,0,0],[21,0,0],.51,pal.brass,arm);
      addRod([0,0,0],[0,1.5,0],1.1,pal.gold,pin);
      pivot(b,pin,0,1.72,0,2.48);
      tab(pin,s.id==='parks'?'town':'hall',0,2,0,10,9);
      if(s.id==='parks'){
        const distance=(p:number)=>21*s.evaluate(p).values[1]/s.max;
        pin.traverse((o:any)=>{if(o.isMesh)o.raycast=T.Mesh.prototype.raycast});
        bind(pin,{kind:'phase-track',track:{start:[x+distance(0),12,z],end:[x+distance(1),12,z]},label});
      }
      const first=addCyl(.56,1,pal.gold,[0,0,0],arm),second=addCyl(.56,1,pal.gold,[0,0,0],arm);
      const joint=group(arm);pivot(b,joint,0,0,0,2.1,pal.enamelSlate);
      return (_,f)=>{
        const d=21*f[0],h=Math.sqrt(Math.max(0,17**2-.25*d*d));
        circle.scale.setScalar(Math.max(.001,f[0]));pin.position.x=21*f[1];
        link(first,[0,0,0],[0,h,-d/2]);link(second,[0,h,-d/2],[0,0,-d]);joint.position.set(0,h,-d/2);
      };
    }
    const pieces=s.labels.map((_,i)=>{
      const geo=new T.RingGeometry(4.15,21.6,120);
      const piece=addMesh(geo,form==='garden'?(i?pal.enamelOchre:pal.enamelEmerald):enamel[i],[0,.26,0],wheel);
      piece.rotation.x=-half;return piece;
    });
    const pointer=group(wheel,0,1.42,0);hand(b,pointer,22.7);
    if(form==='volvelle'){
      const input={kind:'phase-dial' as const,dial:{plane:'xz' as const,center:[x,11,z] as Vec3,radiusX:23,radiusY:23,turns:.55,start:-.5},label};
      bind(pointer,input);bind(disk,input);pieces.forEach(o=>bind(o,input));
      const tabHandle=group(wheel,0,1,0);
      addBox(6,1.84,4,pal.gold,[27,0,0],tabHandle);pivot(b,tabHandle,28,1,0,3);
      bind(tabHandle,input);wheel.userData.tab=tabHandle;
    }
    for(const r of [5.2,20.8])rim(r,.19,[0,.56,0],wheel,pal.gold);
    for(let i=0;i<50;i++){
      const a=i*tau/50;
      addBox(.19,.24,i%5?.84:1.8,pal.edge,[19.5*Math.sin(a),.46,19.5*Math.cos(a)],wheel).rotation.y=a;
    }
    if(form==='garden')tab(root,'wood',-15,10,-27,16,12);
    return (p,_,v)=>{
      const total=v.reduce((a,n)=>a+n,0);
      let a=0;
      pieces.forEach((o,i)=>{
        const pos=o.geometry.attributes.position;
        for(let j=0;j<=120;j++){
          const theta=half-tau*(a+(1-j/120)*v[i])/total;
          for(const row of [0,1]){
            const r=row?21.6:4.15;
            pos.setXYZ(j+121*row,r*Math.cos(theta),r*Math.sin(theta),0);
          }
        }
        a+=v[i];pos.needsUpdate=true;
      });
      pointer.rotation.y=half-tau*v[0]/total;
      if(wheel.userData.tab)wheel.userData.tab.rotation.y=tau*(.5-.55*p);
    };
  }
  if(form==='clockwork'||form==='abacus'){
    const dials=s.labels.map((_,i)=>{
      const dial=group(stage,i?18:-18,8,0);dial.rotation.x=.35;
      addCyl(17,2,pal.brass,[0,0,0],dial,17,72);
      const face=painted((c,w,h)=>{
        paper(c,w,h);arcade(c,512,512,510,20);
        divisions(c,512,512,441,60,75,'#542b1a',.75*Math.PI,1.5*Math.PI);
        vignette(c,i?art.right:art.left,512,512,564,496);
      });
      const o=addMesh(new T.CircleGeometry(16.6,96),face,[0,1.08,0],dial);
      o.userData.ornament=true;o.rotation.x=-half;
      const pointer=group(dial,0,2.3,0);hand(b,pointer,13);
      addCyl(3,8,pal.brass,[i?18:-18,4,0],stage);
      return pointer;
    });
    return (_,f)=>dials.forEach((o,i)=>o.rotation.y=-Math.PI*(.75+1.5*f[i]));
  }
  if(['cistern','locks','ridges','timber','glasshouse','gatehouse'].includes(form)){
    const liquid=form==='cistern';
    const cells=s.labels.map((_,i)=>{
      const x=at(i),cell=group(stage,x,0,0);
      if(form==='gatehouse'||form==='locks'){
        addBox(23,2,16,pal.walnut,[0,0,0],cell);
        for(const side of [-1,1]){
          addBox(3.4,31,6,pal.ivory,[side*10,15.4,0],cell);
          addCyl(3.42,5,pal.enamelSlate,[side*10,33,0],cell,.09,6);
        }
        addBox(21,2.3,4.6,pal.gold,[0,30,0],cell);
      }else if(form==='glasshouse'){
        for(const k of [-1,1])for(const j of [-1,1]){
          addRod([10*k,0,7*j],[10*k,29,7*j],.51,pal.brass,cell);
          addRod([10*k,29,7*j],[0,36,7*j],.6,pal.gold,cell);
        }
        addRod([0,36,-7],[0,36,7],.55,pal.gold,cell);
      }else if(form==='ridges'||form==='timber'){
        tab(cell,i&&form==='ridges'?'peak':form==='timber'?'wood':'town',0,1,-6,27,21);
      }else{
        addCyl(12.7,1.6,pal.brass,[0,.8,0],cell,13,64);
        rim(12.2,.62,[0,1.8,0],cell);
        for(const j of [-1,1])addRod([j*11,1,0],[j*11,28,0],.55,pal.brass,cell);
        rim(11.1,.38,[0,28,0],cell);
      }
      for(let j=0;j<=10;j++)addBox(j%5?1.34:3,.34,.55,pal.brass,[-10,2+j*2.5,3.6],cell);
      const fill=liquid?addCyl(10,1,i?pal.enamelTeal:pal.water,[0,0,0],cell,10,48):addBox(16.8,1,6,enamel[i],[0,0,0],cell);
      const top=group(cell);
      if(liquid)rim(10,.44,[0,0,0],top,pal.gold);
      else addBox(18,.7,6.6,pal.gold,[0,0,0],top);
      if(form==='timber')tab(top,'wood',0,.4,0,13,9);
      if(form==='ridges')tab(top,'town',0,.3,0,11,10);
      return {fill,top};
    });
    return (_,f)=>cells.forEach(({fill,top},i)=>{
      const h=25*f[i];fill.scale.y=Math.max(.001,h);fill.position.y=2+h/2;fill.visible=h>0;top.position.y=2+h;
    });
  }
  // For time, distance and throughput the independent lengths share one origin.
  const opposing=form==='crossing';
  const total=form==='blocks'||form==='lifecycle'||form==='provinces';
  const page=group(stage,0,2,-1);page.rotation.x=.14;page.position.y=3.4;
  addBox(89,.69,42,pal.ivory,[0,-.37,0],page);
  planchet(page,s.id,0,0,0,89,42,form==='lanes',false);
  for(const k of [-1,1])addRod([k*41,0,-18],[k*41,6,-18],.78,pal.brass,stage);
  if(form==='provinces'){
    tab(page,'town',-24,0,-9,22,17);
    tab(page,'hall',24,0,-9,22,17);
  }
  if(form==='lifecycle'){
    for(const [j,id] of (['rice','sail','hall'] as const).entries())tab(page,id,(j-1)*24,0,-9,17,15);
    addBox(.57,7,15,pal.gold,[0,3.5,0],page);
    plate('外地 3',17,5.5,[0,2,14],1.2,page);
  }
  if(form==='lanes')for(let i=0;i<32;i++)addBox(1.2,.22,.7,pal.ivory,[-40+i*2.5,.22,0],page);
  if(opposing)tab(page,s.id==='canal-shift'?'port':'town',0,.06,0,14,11);
  const bars=s.labels.map((_,i)=>{
    const z=total?0:(i-(s.labels.length-1)*.5)*(s.labels.length===3?11:17);
    const y=total?5:1.8;
    for(let j=0;j<=30;j++)addBox(.2,.2,j%5?1.72:3.3,pal.gold,[-37+j*74/30,.29,z-4.6],page);
    const bar=addBox(1,1.45,total?11:4.63,enamel[i],[0,y,z],page);
    const token=group(page,0,y+1.1,z);
    if(form==='lanes'){
      addBox(7.2,2.4,4,pal.ivory,[0,1.2,0],token);
      addBox(7.4,.41,4.12,pal.gold,[0,2.57,0],token);
      for(const x of [-2,2])addCyl(.91,4.32,pal.walnut,[x,.55,0],token).rotation.x=half;
    }else if(form==='blocks'){
      addBox(5.1,4.7,5.1,pal.ivory,[0,2.1,0],token);
      addCyl(4.3,4,enamel[i],[0,6,0],token,.16,4).rotation.y=.785;
    }else if(opposing){
      addCyl(2.41,.75,pal.brass,[0,.25,0],token,2.3,12);
      addCyl(1.56,3.4,enamel[i],[0,2.34,0],token,.85);
      addMesh(new T.SphereGeometry(1.32,16,10),pal.ivory,[0,5,0],token);
    }else pivot(b,token,0,.42,0,2.36,enamel[i]);
    if(form==='tally')for(let j=0;j<12;j++)addCyl(.51,5.6,pal.brass,[-36+6*j,1.2,z],page).rotation.x=half;
    return {bar,token};
  });
  return (_,f)=>{
    let a=0;
    bars.forEach(({bar,token},i)=>{
      const sign=opposing&&i===1?-1:1;
      const w=74*f[i],origin=sign<0?37:-37+(total?a:0);
      bar.visible=w>.001;bar.scale.x=Math.max(.001,w);bar.position.x=origin+sign*w*.5;
      token.position.x=origin+sign*w;
      if(total){token.visible=w>4.8;token.position.x=origin+w*.5;a+=w}
    });
  };
}
