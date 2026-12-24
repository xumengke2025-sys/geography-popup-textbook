import {landLayers,bay,viaduct,pairedPaths} from './book2-landscapes';
import {ground,pivot,tab,planchet} from './book2-goldsmith';
import {design} from './book2-apparatus';
import {counter,control} from './book2-counters';
import {terraces,piedmont} from './book2-waterworks';
import {bind} from './book2-instruments';
import {THREE as T} from './reference/engine.js';
import {type ModelMotion,type TextbookGeometry,type Vec3} from './textbook-geometry';
import {bench,group} from './book2-instruments';
import {addBox,addCyl,addMesh,addRod,buildIvoryDial,addScrew} from './book2-mechanical-kit';
import {belfry,link} from './book2-experiments';
import {illuminatedPanel} from './textbook-illumination';
import {type Study} from './book2-studies';

const half=Math.PI/2,tau=4*half;
type Move=(t:number,f:number[],v:number[])=>void;

/** Local units are millimetres. Input and reading are independent on non-monotone curves. */
export function buildStudy(g:TextbookGeometry,s:Study):ModelMotion{
  const [form,op,hint]=design(s.id);
  const tall=['balance','barrel','thermosiphon'].includes(form);
  const b=bench(g,126,88,tall?65:49,false),{root,pal,rim,plate}=b;
  ground(b,s.id);
  const metal=[pal.enamelSlate,pal.enamelCrimson,pal.enamelEmerald];
  const drag=control(b,s);
  const stage=group(root,0,8,-11);
  const post=(x:number,z:number,h:number,r=1.3)=>{
    addCyl(r,h,pal.brass,[x,h/2,z],stage);
    for(const y of [1,h-1])addCyl(1.5*r,1.9,pal.gold,[x,y,z],stage);
    addCyl(2*r,.75,pal.edge,[x,.34,z],stage);
  };
  function badge(x:number,z:number,r:number,kind:'sun'|'compass'|'grove'|'port'){
    addCyl(r+.42,.91,pal.brass,[x,.15,z],stage,r+.3,48);
    illuminatedPanel(stage,kind,r*2,r*2,x,.64,z,true,true);
    rim(r,.25,[x,.68,z],stage);
  }
  const rig=group(stage);
  const bearing=(o:any,x:number,y:number,z:number,r=2)=>{
    addCyl(r,1.7,pal.gold,[x,y,z],o,r,24).rotation.x=half;
    addCyl(r*.58,1.2,pal.enamelCrimson,[x,y,z+.64],o,r*.42,12).rotation.x=half;
  };
  // A live, colour-keyed inscription sits on each reading rail.
  const keys=s.labels.map((name,i)=>{
    const x=(i-(s.labels.length-1)/2)*(s.labels.length===3?37:49),z=33;
    const o=plate(name,34,7.5,[x,11.4,z],1.08);
    addBox(33,2.8,5.1,pal.brass,[x,9,z-1.55],root);
    const map=o.children[1].material.map,c=map.image as HTMLCanvasElement,ctx=c.getContext('2d')!;
    let previous='';
    return (n:number)=>{
      const label=name+' '+String(+n.toFixed(2))+' '+s.unit;
      if(previous===label)return;
      previous=label;o.children[1].userData.text=label;
      ctx.fillStyle='#ffefca';ctx.fillRect(0,0,c.width,c.height);
      ctx.strokeStyle='#a17336';ctx.lineWidth=4;ctx.strokeRect(7,7,c.width-14,c.height-14);
      ctx.fillStyle=['#14375c','#832c20','#164636'][i];ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='bold 90px FieldSerif, SimSun, serif';ctx.fillText(label,c.width/2,87,c.width-46);
      map.needsUpdate=true;
    };
  });
  let move:Move;
  switch(form){
    case 'balance':{
      // The suspension points turn with the beam. Both pans hang vertically.
      post(0,-5,44,2.2);
      for(const x of [-13,13])addRod([x,.1,-5],[0,22,-5],1.05,pal.edge,stage);
      const dial=buildIvoryDial(10,pal,stage);
      dial.group.position.set(0,19,-1);dial.group.rotation.x=-.22;
      const beam=group(rig,0,44,0);
      bearing(rig,0,44,2,4);
      addCyl(2.5,9,pal.brass,[0,44,-2],stage).rotation.x=half;
      const pans=[-1,1].map((sign,i)=>{
        for(const h of [-3,3])addRod([0,h,0],[sign*36,0,0],1,pal.gold,beam);
        for(let j=1;j<6;j++)addRod([sign*j*6,3-j*.5,0],[sign*j*6,j*.5-3,0],.47,pal.edge,beam);
        const tray=group(beam,sign*36,0,0);
        bearing(tray,0,0,1,2.1);
        for(let j=0;j<3;j++){
          const a=tau*j/3+.5;
          addRod([0,0,0],[14*Math.cos(a),-29,14*Math.sin(a)],.29,pal.edge,tray);
        }
        addCyl(10,2.1,pal.brass,[0,-30,0],tray,14.7,48);
        rim(14.2,.52,[0,-28.91,0],tray);
        const stack=group(tray,0,-28.89,0);
        addCyl(8.4,16,metal[i],[0,8,0],stack,8,32);
        for(let j=0;j<=4;j++)rim(8.4-.1*j,.34,[0,4*j,0],stack);
        addCyl(4,2,pal.gold,[0,17,0],stack,3);
        return {tray,stack};
      });
      move=(_,f)=>{
        const a=(f[0]-f[1])*.28;
        beam.rotation.z=a;dial.needle.rotation.z=a*4;
        pans.forEach(({tray,stack},i)=>{
          tray.rotation.z=-a;stack.visible=f[i]>0;stack.scale.y=Math.max(.001,f[i]);
        });
      };break;
    }
    case 'barrel':{
      // Each coloured third of the vessel stands for one constraint.
      const staves=Array.from({length:24},(_,j)=>{
        const a=(j+.5)*tau/24-Math.PI*.83,k=Math.floor(j/8);
        const slat=group(rig,18*Math.sin(a),1,18*Math.cos(a));slat.rotation.y=a;
        addBox(4.54,39,2.1,metal[k],[0,19.5,0],slat);
        addBox(4.54,1,2.3,pal.edge,[0,39,0],slat);
        return slat;
      });
      addCyl(20,1.3,pal.brass,[0,.52,0],stage);
      for(const y of [2,5,8])rim(19.24,.63,[0,y,0],stage,pal.gold);
      const water=addCyl(16.8,1,pal.water,[0,1,0],rig,16.8,48);
      const level=group(rig);
      rim(19.57,.64,[0,0,0],level,pal.ivory);
      for(const sign of [-1,1]){
        post(sign*35,0,43);
        addRod([sign*19.57,0,0],[sign*35,0,0],.48,pal.edge,level);
        addCyl(2.05,3,pal.enamelCrimson,[sign*35,0,0],level);
        for(let j=1;j<=10;j++)addBox(j%5?2:4,.35,.75,pal.ivory,[sign*35,1+j*3.9,1.4],stage);
      }
      badge(-45,-14,7,'grove');badge(45,-14,7,'sun');
      move=(_,f)=>{
        staves.forEach((o,j)=>o.scale.y=f[Math.floor(j/8)]);
        const h=39*Math.min(...f);
        water.scale.y=h;water.position.y=1+h/2;level.position.y=1+h;
      };break;
    }
    case 'valve':move=landLayers(b);break;
    case 'lagoon':move=bay(b);break;
    case 'bridge':move=viaduct(b);break;
    case 'routes':move=pairedPaths(b,s);break;
    case 'road': case 'piedmont': case 'coast':{
      if(form==='piedmont'){
        // A qualitative section through a piedmont. Independent rods are pivoted at
        // the same mountain-side endpoints. Distances are read from the plaques.
        const bed=group(rig);
        piedmont(b,bed);
        const guide=addCyl(.52,1,pal.enamelCrimson,[0,0,0],bed);
        const station=group(bed);
        addBox(15.2,1.45,5.4,pal.gold,[0,0,0],station);
        addBox(9,2.9,3.5,pal.ivory,[0,2,0],station);
        addCyl(3,10,pal.enamelCrimson,[0,4.1,0],station,3,4).rotation.z=half;
        pivot(b,station,0,6.44,0,2.54,pal.enamelSlate);
        bind(station,{kind:'phase-track',track:{start:[0,30,-20],end:[0,23.6,4]},label:hint});
        const rails=[-1,1].map(sign=>{
          const fixed:Vec3=[sign*49,16,-9];
          addCyl(1.8,3.3,pal.edge,[fixed[0],15,-9],bed);
          addRod(fixed,[sign*8,16,-9],.38,pal.ivory,bed);
          const axle=addCyl(1.2,1,pal.enamelSlate,[0,0,0],bed);
          const top=addCyl(.36,1,pal.gold,[0,0,0],bed);
          const hub=addCyl(1.75,2.6,pal.brass,[0,0,0],bed);
          const piers=Array.from({length:6},()=>addCyl(.65,1,pal.edge,[0,0,0],bed));
          return (y:number,z:number)=>{
            const end:Vec3=[sign*7,y,z];
            link(axle,fixed,end);
            link(top,[fixed[0],17.16,-9],[end[0],y+1.16,z]);
            hub.position.set(...end);
            piers.forEach((pier,i)=>{
              const a=(i+1)/7;
              link(pier,[sign*(49-42*a),2,-9+(z+9)*a],[sign*(49-42*a),16+(y-16)*a,-9+(z+9)*a]);
            });
          };
        });
        move=t=>{
          const z=-9+24*t,y=16-6.4*t;
          station.position.set(0,y,z);
          rails.forEach(set=>set(y,z));link(guide,[0,y,z],[0,5,20]);
        };
        break;
      }
      const coast=form==='coast',road=form==='road';
      const board=group(rig,0,1,0);board.rotation.x=.16;
      // Offset the entire lectern so the front rim is seated on the wood.
      board.position.y=4.6;
      addBox(106,1.75,44,pal.brass,[0,0,0],board);
      planchet(board,s.id,0,.91,0,104,42,coast||s.id==='intake');
      for(const sign of [-1,1])post(sign*47,-19,7);
      if(coast){
        const x=(n:number)=>-45+90*n/220;
        addBox(9,1.2,38,pal.enamelEmerald,[-49,1.6,0],board);
        for(const d of [0,12,24,200]){
          addBox(.54,1.7,38,pal.edge,[x(d),1.9,0],board);
          plate(String(d),d===200?12:7,4,[x(d),2.8,d===12?-16:16],half,board);
        }
        const mast=group(board);
        addBox(1.05,1.2,30,pal.enamelCrimson,[0,3.1,0],mast);
        addCyl(2.8,2,pal.brass,[0,4,0],mast,4,8);
        addRod([0,4,0],[0,15,0],.45,pal.edge,mast);
        addBox(4.1,3,.39,pal.ivory,[2,13,0],mast);
        const tick=[0,12,24,200,220];
        tab(mast,'sail',0,.6,2,18,15);
        mast.traverse((o:any)=>{if(o.isMesh)o.raycast=T.Mesh.prototype.raycast});
        bind(mast,{kind:'phase-track',label:hint,track:{start:[-45,20,-11],end:[45,20,-11],travel:{
          position:p=>s.evaluate(p).values[0]/220,phase:q=>{
            const d=q*220,j=d<=12?0:d<=24?1:d<=200?2:3;
            return (j+(d-tick[j])/(tick[j+1]-tick[j]))/4;
          }
        }}});
        move=(_,f)=>{mast.position.x=90*f[0]-45};
      }else{
        const rails=Array.from({length:2},(_,i)=>{
          const z=i?10:-10;
          for(const k of [-1,1])addRod([-46,2.1,z+3*k],[46,2.1,z+3*k],.48,pal.gold,board);
          for(let j=0;j<21;j++)addBox(.46,.34,7,pal.edge,[-45+j*4.5,1.36,z],board);
          const filling=addBox(1,1.8,5.4,metal[i],[0,2.15,z],board);
          const cart=group(board,0,3.45,z);
          addBox(6.4,2,6.2,pal.brass,[0,.8,0],cart);
          addCyl(2.6,2.1,metal[i],[0,2.45,0],cart,2.2,10);
          addScrew(0,3.55,0,pal,cart);
          return {filling,cart};
        });
        const slider=group(board);
        if(road){
          addBox(.92,1,33,pal.gold,[0,9,0],slider);
          for(const z of [-16,16]){
            addRod([0,2,z],[0,9,z],.85,pal.gold,slider);
            addRod([-46,3,z],[46,3,z],.64,pal.steel,board);
          }
          const town=belfry(b,true,false);slider.add(town);town.position.set(0,9.45,0);town.scale.setScalar(.72);
          if(s.id==='intake'){
            plate('取水口',17,5,[0,4,-18],half,board);
            for(const x of [-35,-18,18,35])for(const sign of [-1,1])addRod([x-2,2.6,sign*1.42],[x+1,2.6,0],.3,pal.ivory,board);
          }
        }
        if(road)bind(slider,{kind:'phase-track',track:{start:[-45,22,-11],end:[45,22,-11]},label:hint});
        move=(p,f)=>{
          slider.position.x=-45+90*p;
          rails.forEach(({filling,cart},i)=>{
            const l=90*f[i],reverse=road&&i===1,start=reverse?45:-45;
            filling.scale.x=Math.max(.01,l);filling.position.x=start+(reverse?-l:l)/2;
            cart.position.x=start+(reverse?-l:l);
          });
        };
      }
      break;
    }
    case 'terrace':move=terraces(b);break;
    case 'slope':{
      const hill=s.id==='hill-fields';
      const pieces=[0,1].map(i=>{
        const node=group(rig,i?28:-37,0,0),w=18;
        const bed=addBox(w,1,32,pal.walnut,[0,0,0],node);
        const cap=group(node);
        addBox(w+.7,1.4,33,pal.edge,[0,0,0],cap);
        addBox(w,.85,32,pal.enamelEmerald,[0,.77,0],cap);
        const basin=addBox(w-1,1,30,metal[i],[0,1,0],cap);
        const lip=group(cap);
        for(const side of [-1,1]){
          addBox(w+.5,.62,.68,pal.edge,[0,0,15*side],lip);
          addBox(.68,.62,30,pal.edge,[side*(w-.45)/2,0,0],lip);
        }
        tab(cap,hill?'rice':i?'willow':'mill',0,1.25,-7,16,12);
        if(i)bind(node,{kind:'phase-track',label:hint,track:hill?{start:[-13,14,-11],end:[35,14,-11]}:{start:[15,18,-11],end:[15,38,-11]}});
        return {node,bed,cap,basin,lip};
      });
      const line=addCyl(1.14,1,pal.gold,[0,0,0],rig);
      const downstream=addCyl(.89,1,pal.edge,[0,0,0],rig);
      downstream.visible=!hill;
      if(downstream.visible)post(49,5,4);
      move=(t,f)=>{
        const p:Vec3[]=[];
        pieces.forEach(({node,bed,cap,basin,lip},i)=>{
          const h=hill?(i?6:24):f[i]*30;
          node.position.x=i?(hill?-13+48*t:15):-37;
          bed.scale.y=h;bed.position.y=h/2;cap.position.y=h;
          const depth=.18;
          basin.scale.y=depth;basin.position.y=1.2+depth/2;
          lip.position.y=1.22+depth;
          p.push([node.position.x+(i?-1:1)*8,h+depth+2.48,5]);
        });
        link(line,p[0],p[1]);
        if(downstream.visible)link(downstream,[p[1][0]+16,p[1][1],5],[49,5,5]);
      };break;
    }
    case 'thermosiphon':{
      addBox(87,17,29,pal.enamelTeal,[0,9,0],stage);
      addBox(89,1.8,31,pal.ivory,[0,18,0],stage);
      illuminatedPanel(stage,'atlas',86,16,0,9,14.56,false);
      // Railway sleepers and continuous steel rails above the frozen layer.
      for(let k=-9;k<=9;k++)addBox(2,.84,13,pal.walnut,[4.5*k,19.38,-4],stage);
      for(const z of [-8,0]){
        addBox(87,1.2,.72,pal.steel,[0,20.25,z],stage);
        addBox(87,.38,1.5,pal.edge,[0,21,z],stage);
      }
      const tube=group(rig,0,0,15.5);
      for(const sign of [-1,1])addRod([sign*4,4,0],[sign*4,52,0],1.12,pal.gold,tube);
      for(const y of [4,52])addRod([-4,y,0],[4,y,0],1.12,pal.brass,tube);
      for(let k=0;k<6;k++)addBox(14,.75,5.4,pal.steel,[0,39+k*2.35,-2.5],tube);
      const beads=Array.from({length:12},(_,i)=>addMesh(new T.SphereGeometry(1.6,12,12),i%2?pal.ivory:pal.enamelCrimson,[0,0,0],tube));
      const gauge=buildIvoryDial(11,pal,rig);gauge.group.position.set(29,33,0);post(29,-1,33);
      plate('冷凝段',22,6,[-24,43,13],.15,rig);
      plate('蒸发段',22,6,[-24,10,15],.15,rig);
      addRod([-13,43,13],[-4,43,15],.52,pal.edge,rig);
      move=(t,_,v)=>{
        gauge.needle.rotation.z=-v[1]*.064;
        beads.forEach((ball,i)=>{
          const n=(i%6+Math.min(t,.5)*10)%6;
          ball.visible=v[1]<v[0];ball.position.set(i%2?4:-4,4+(i%2?6-n:n)*8,1);
        });
      };break;
    }
    default:move=counter(b,s,root);
  }
  // Preserve the first-class controls nested inside the same assembly.
  root.traverse((o:any)=>{
    if(o.isMesh&&!o.userData.modelInput&&!o.userData.ornament)
      o.userData.modelInput={kind:'inspect',target:'reading',toggleTo:'overview',label:'近看读数机构'};
  });
  let last=-1;
  const motion=b.finish((p)=>{
    if(p===last)return;
    last=p;
    const v=s.evaluate(p).values;
    move(p,v.map(n=>n/s.max),v);drag(p);keys.forEach((update,i)=>update(v[i]));
  });
  motion.describe=()=>({study:s.id,apparatus:form,control:op,values:s.evaluate(Math.max(0,last)).values,unit:s.unit});
  return motion;
}

