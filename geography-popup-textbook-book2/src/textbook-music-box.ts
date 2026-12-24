import { THREE as T } from './reference/engine.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BufferGeometry, Group, Mesh, MeshStandardMaterial, Camera } from 'three';
import { windChimes } from './textbook-foley';

const turn=2*Math.PI, duration=4360;
const startLabel='给圣诞树八音盒上弦，播放《铃儿响叮当》';
const endLabel='停止八音盒';

export class CoverChime {
  key?:HTMLButtonElement;
  private started=0;
  private timer=0;
  private quiet?:()=>void;
  get phase(){return this.started?Math.min(1,(performance.now()-this.started)/duration):0}
  stop(){
    window.clearTimeout(this.timer);
    this.quiet?.();
    this.quiet=undefined;
    this.started=0;
    if(this.key){
      this.key.setAttribute('aria-label',startLabel);
      this.key.title=startLabel;
      this.key.classList.remove('wound');
    }
  }
  attach(host:HTMLElement){
    this.stop();
    const key=document.createElement('button');
    key.className='winter-key';key.type='button';
    key.setAttribute('aria-label',startLabel);key.title=startLabel;
    key.innerHTML='<span aria-hidden="true"></span>';
    key.onclick=()=>{
      if(this.started){this.stop();return}
      this.started=performance.now();
      key.setAttribute('aria-label',endLabel);key.title=endLabel;
      key.classList.add('wound');
      this.timer=window.setTimeout(()=>this.stop(),duration);
      this.quiet=windChimes();
    };
    this.key=key;
    host.append(key);
  }
}

// The desk is in millimetres. The little brass armillary sits outside the
// sweep of the front board. Each rotating assembly has its own shaft.
export function makeMusicBox(scene:Group,deskTop:number){
  const base=new T.Group(), rotor=new T.Group(), key=new T.Group(), arc=new T.Group();
  base.name='冬夜 · 子午圈八音盒';rotor.name='珐琅云杉';key.name='双耳发条';
  base.position.set(58,deskTop,190);base.rotation.y=-.94;
  base.add(rotor,key,arc);scene.add(base);
  const finish=(color:number,metalness:number,roughness:number)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const gold=finish(0xffce75,.88,.25), brass=finish(0xba6c24,.77,.32);
  const lapis=finish(0x112742,.44,.28), pine=finish(0x006045,.37,.3), fir=finish(0x0a473b,.29,.31);
  const ruby=finish(0xb71924,.42,.22), ivory=finish(0xffd480,.35,.22);
  ivory.emissive.set(0xff941c);ruby.emissive.set(0xca1005);
  const finishes=[gold,brass,lapis,pine,fir,ruby,ivory];
  function piece(parent:Group,g:BufferGeometry,m:MeshStandardMaterial,x=0,y=0,z=0){
    const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);parent.add(mesh);
    return mesh;
  }
  function lathe(parent:Group,p:number[][],m:MeshStandardMaterial){
    piece(parent,new T.LatheGeometry(p.map(([r,y])=>new T.Vector2(r,y)),80),m);
  }
  function wire(parent:Group,m:MeshStandardMaterial,r:number,thick:number,y:number){
    piece(parent,new T.TorusGeometry(r,thick,8,88),m,0,y).rotation.x=Math.PI/2;
  }
  const ball=(p:Group,m:MeshStandardMaterial,r:number,x:number,y:number,z:number)=>
    piece(p,new T.SphereGeometry(r,12,8),m,x,y,z);

  lathe(base,[[.1,0],[24,0],[25,.7],[25,1.7],[24,2.7],[23,3.1],[22,9],[24,10],[23.8,11],[20,11.9],[.1,11.9]],brass);
  lathe(base,[[23,2.8],[23.4,3.9],[23.4,8.2],[23,9.7]],lapis);
  for(const [r,y] of [[24.6,1.85],[23.5,3.65],[23.5,8.7],[23.85,10.55],[19.6,12.1]])wire(base,gold,r,.42,y);
  for(let i=0;i<48;i++){
    const a=i*turn/48;
    piece(base,new T.BoxGeometry(i%4?.38:2.4,i%4?1.8:2.4,.45),i%4?gold:ruby,
      Math.sin(a)*23.5,6.25,Math.cos(a)*23.5).rotation.set(0,a,i%4?0:.785,'YXZ');
  }
  // Pierced bow, its stem and the two rings rotate about the same line.
  key.position.set(-23.1,6,0);
  piece(key,new T.CylinderGeometry(1.18,1.18,10,16),brass,-4,0,0).rotation.z=Math.PI/2;
  for(const sign of [-1,1])piece(key,new T.TorusGeometry(3.35,.9,8,32),gold,-11,sign*3.26,0);
  ball(key,gold,1.9,-8.6,0,0);
  arc.position.set(0,40,-3);arc.rotation.x=-.36;
  for(const [r,w,m] of [[31.2,1.24,brass],[32.24,.53,gold],[29.6,.52,gold]] as const)
    piece(arc,new T.TorusGeometry(r,w,10,112),m);
  for(let i=0;i<72;i++){
    const a=i*turn/72;
    const r=30.95;
    ball(arc,i%6?gold:ruby,i%6?.45:1.13,r*Math.sin(a),r*Math.cos(a),1.14);
  }
  // Meridians run behind the tree. Their common pole is the star.
  for(const a of [-.98,.98]){
    const brassWire=new T.TorusGeometry(30.24,.44,6,80,Math.PI);
    brassWire.rotateZ(a>0?-Math.PI/2:Math.PI/2);
    brassWire.rotateY(a);
    piece(arc,brassWire,gold);
  }
  for(const side of [-1,1]){
    const curve=new T.CatmullRomCurve3([[18,11,1],[22,14,2],[20,19,1],[23.4,21.2,4]].map(([x,y,z])=>new T.Vector3(side*x,y,z)));
    piece(base,new T.TubeGeometry(curve,18,.91,7),gold);
  }
  lathe(rotor,[[.1,12.2],[17,12.2],[17.9,13.2],[17.4,14.2],[6,14.2],[4,15],[2.5,16],[1.8,58],[.1,58]],gold);
  wire(rotor,lapis,16,.72,14.1);
  for(let i=0;i<36;i++){
    const a=i*turn/36;
    ball(rotor,i%3?gold:ruby,.83,16*Math.sin(a),14.5,16*Math.cos(a));
  }

  // Rolled enamel tiers, with scalloped hems, an applied gold wire and
  // separate pearls. The pearls stay on each tier as the drum turns.
  for(let level=0;level<4;level++){
    const r=17.6-3.31*level, y=19+9.35*level, h=17.5-level*1.35;
    const branch=(a:number,t:number)=>{
      const fold=Math.cos(a*9+level*1.55);
      const radius=r*Math.pow(1-t,.91)*(1+.062*fold)+.8;
      return new T.Vector3(radius*Math.sin(a),y+h*t-.91*fold*(1-t),radius*Math.cos(a));
    };
    const geo=new T.PlaneGeometry(1,1,90,10);
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const p=branch((i%91)*turn/90,1-Math.floor(i/91)/10);
      pos.setXYZ(i,p.x,p.y,p.z);
    }
    geo.computeVertexNormals();piece(rotor,geo,level%2?pine:fir);
    const rim=Array.from({length:90},(_,i)=>branch(i*turn/90,.008));
    piece(rotor,new T.TubeGeometry(new T.CatmullRomCurve3(rim,true),108,.41,6,true),gold);
    const strand=(a:number)=>branch(a,.304+.105*Math.cos(4*a+level));
    piece(rotor,new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:90},(_,i)=>strand(i*turn/90)),true),100,.24,5,true),gold);
    for(let i=0;i<14-level*2;i++){
      const p=strand(i*turn/(14-level*2)+level*.64);
      ball(rotor,i%2?ruby:ivory,(i%2?1.64:1.16)-level*.118,p.x,p.y+.12,p.z);
    }
  }
  const star=new T.Shape();
  for(let i=0;i<10;i++){
    const a=i*turn/10,r=i%2?2.54:6.25;
    if(i)star.lineTo(Math.sin(a)*r,Math.cos(a)*r);else star.moveTo(0,r);
  }
  star.closePath();
  const finial=piece(base,new T.ExtrudeGeometry(star,{depth:1,bevelSize:.46,bevelThickness:.64,bevelSegments:2}),ivory,0,63,0);
  finial.rotation.x=-.63;
  ball(base,gold,1.45,0,63.9,1.53);

  // Batch by finish in each local frame (body, turntable, spring).
  const buffers:BufferGeometry[]=[];
  for(const assembly of [arc,rotor,key,base]){
    const groups=new Map<MeshStandardMaterial,BufferGeometry[]>();
    for(const child of [...assembly.children]){
      const part=child as Mesh<BufferGeometry,MeshStandardMaterial>;
      if(!part.isMesh)continue;
      part.updateMatrix();
      const g=part.geometry.index?part.geometry.toNonIndexed():part.geometry;
      g.applyMatrix4(part.matrix);
      if(g!==part.geometry)part.geometry.dispose();
      const list=groups.get(part.material)??[];
      list.push(g);groups.set(part.material,list);
      assembly.remove(part);
    }
    for(const [m,parts] of groups){
      const g=mergeGeometries(parts);
      if(!g)throw Error('Incompatible music box parts');
      buffers.push(g);
      const mesh=piece(assembly,g,m);mesh.castShadow=true;mesh.receiveShadow=true;
      mesh.raycast=()=>{};
      parts.forEach(p=>p.dispose());
    }
  }
  const center=base.position.clone(),point=center.clone();
  center.y+=34;
  base.updateMatrixWorld();
  const starTip=finial.localToWorld(new T.Vector3(0,0,2));
  let last='',moving=false;
  return {
    update(camera:Camera,open:number,button:HTMLButtonElement|undefined,t:number,still:boolean){
      const visible=open<1;
      const changed=visible!==base.visible;
      base.visible=visible;
      if(!visible)return changed;
      const rotating=t>0&&t<1&&!still;
      const angle=rotating?t*t*(3-2*t)*turn:0;
      rotor.rotation.y=angle;
      key.rotation.x=-.85-angle*2;
      ivory.emissiveIntensity=t>0?(still ? .68:.64+.42*Math.cos((t*duration-70)*turn/253)):.14;
      ruby.emissiveIntensity=t>0 ? .38:.046;
      if(button&&button.isConnected&&open===0){
        point.copy(center).project(camera);
        const left=((point.x+1)*50).toFixed(3)+'%',top=((1-point.y)*50).toFixed(3)+'%';
        const middleY=point.y,middleX=point.x;
        const span=1.17*Math.abs(middleY-point.copy(center).setY(center.y+37).project(camera).y);
        const width=(100*span).toFixed(3)+'vh';
        if(last!==left+top+width||!button.style.left){
          last=left+top+width;
          Object.assign(button.style,{left,top,width});
          // Keep the foil glint on the star while the cover camera eases in.
          point.copy(starTip).project(camera);
          button.style.setProperty('--star-x', (50+50*(point.x-middleX)*innerWidth/(span*innerHeight))+'%');
          button.style.setProperty('--star-y', (50+50*(middleY-point.y)/span)+'%');
        }
      }
      const dirty=moving||rotating||changed;
      moving=rotating;
      return dirty;
    },
    dispose(){base.removeFromParent();buffers.forEach(g=>g.dispose());finishes.forEach(m=>m.dispose())},
  }
}
