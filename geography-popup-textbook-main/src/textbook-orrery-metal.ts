import * as T from 'three';
import spec from './assets/orrery-museum.json';

const tau = 2*Math.PI;
const pressure = 20*Math.PI/180;
const involute = (a:number) => Math.tan(a)-a;
const driverColour = '#43617b', brass = '#d29446', edge = '#ffe4a0';
type Point = [number,number,number];

// The two axes and eight heights come from the GLB. Subdivide each tooth
// twice, on both wheels, preserving each pitch circle and velocity ratio.
export function pitchPair(i:number, distance:number) {
  const [a,b]=spec.gearTeeth[i];
  return {driver:a*2, driven:b*2, module:distance/(a+b)};
}

export function piercedWheel(n:number,mod:number,start:number,driver:boolean,tier:number) {
  // Work in mm to keep the tiny fillets and the addendum easy to inspect.
  const m=mod*1000, pitch=m*n/2, base=pitch*Math.cos(pressure);
  const tip=pitch+.94*m, root=pitch-1.24*m, web=root-Math.min(1.55,pitch*.19);
  const boss=driver?2.12:3.04+.12*tier;
  const rim=driver?driverColour:(tier%2?'#dcaa62':'#bd8242');
  const bright=driver?'#b9d7df':edge;
  const half=(r:number)=>1.49/n+involute(pressure)-involute(Math.acos(Math.min(1,base/r)));
  const v:number[]=[],col:number[]=[],ix:number[]=[];
  const point=(a:number,r:number,h:number):Point=>[r*Math.cos(a),h,r*Math.sin(a)];
  const colors=new Map<string,T.Color>();
  const band=(one:Point[],two:Point[],ink:string)=>{
    const c=colors.get(ink)??new T.Color(ink);colors.set(ink,c);
    const first=v.length/3;
    for(let k=0;k<one.length;k++){
      v.push(...one[k],...two[k]);col.push(c.r,c.g,c.b,c.r,c.g,c.b);
      const a=first+2*k,b=first+2*((k+1)%one.length);
      ix.push(a,a+1,b, b,a+1,b+1);
    }
  };
  const circle=(r:number,h:number,count=80)=>Array.from({length:count},(_,k)=>point(tau*k/count,r,h));
  const lathe=(path:[number,number,string][])=>{
    let prev=circle(path[0][0],path[0][1]);
    for(const [r,y,color] of path.slice(1)){
      const next=circle(r,y);band(prev,next,color);prev=next;
    }
  };
  const contour:[number,number][]=[];
  for(let k=0;k<n;k++){
    const a=start+k*tau/n;
    contour.push([a-Math.PI/n,root]);
    for(const side of [-1,1]){
      const flank:[number,number][]=[[a+side*(half(root)+.18*m/pitch),root]];
      for(const f of [0,.33,.65,1]){
        const r=Math.max(root+.08,base)+(tip-Math.max(root+.08,base))*f;
        flank.push([a+side*half(r),r]);
      }
      contour.push(...(side<0?flank:flank.reverse()));
    }
  }
  const edgeLoop=(y:number,shrink=0)=>contour.map(([a,r])=>point(a,r-shrink,y));
  const rimLoop=(y:number)=>contour.map(([a])=>point(a,web,y));
  const top=edgeLoop(.47,.087),low=edgeLoop(-.47,.087);
  const topEdge=edgeLoop(.355),lowEdge=edgeLoop(-.355);
  band(lowEdge,topEdge,rim);
  band(topEdge,top,bright);band(top,rimLoop(.47),rim);
  band(rimLoop(.47),rimLoop(-.47),driver?'#324354':'#965824');
  band(rimLoop(-.47),low,rim);band(low,lowEdge,bright);
  // Two stepped beads on the rim and a turned collar around each axle.
  for(const y of [-1,1]){
    const ring=(r:number,w:number)=>lathe([[r+w,.47*y,''],[r,.531*y,edge],[r-w,.47*y,brass]]);
    ring(web+.16,.084);ring(root-.19,.05);
  }
  const bore=driver?1.61:2.41;
  lathe([[bore,-.88,''],[boss-.11,-.88,brass],[boss,-.76,edge],[boss,.62,rim],
    [boss-.07,.73,edge],[boss-.24,.73,brass],[boss-.24,.87,bright],[bore,.87,edge],[bore,-.88,rim]]);
  const count=n>=60?8:6;
  for(let k=0;k<count;k++){
    const a=start+tau*k/count;
    const ring=(t:number)=>{
      const r=boss-.075+(web-boss+.11)*t;
      const mid=a+(driver?1:-1)*.16*Math.sin(Math.PI*t);
      const halfWidth=Math.min(.68,.15*boss)*(.65+.85*(2*t-1)**2);
      return [[-1,-.21],[-1,.21],[-.67,.35],[.67,.35],[1,.21],[1,-.21],[.67,-.35],[-.67,-.35]]
        .map(([w,h])=>point(mid+w*halfWidth/r,r,h));
    };
    let previous=ring(0);
    for(let j=1;j<=10;j++){
      const next=ring(j/10);band(previous,next,driver?'#dfb071':'#edba63');previous=next;
    }
    // Blued rivet heads are inset inside the root, clear of the mating flank.
    const x=(web+.49)*Math.cos(a),z=(web+.49)*Math.sin(a);
    const head=(r:number,y:number)=>circle(r,y,14).map(([u,h,v]):Point=>[x+u,h,z+v]);
    band(head(.20,.47),head(.155,.559),edge);
    band(head(.155,.559),head(.012,.566),driver?brass:'#27415c');
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.setIndex(ix);g.scale(.001,.001,.001);g.computeVertexNormals();
  return g;
}

export function refitOrrery(scene:T.Object3D,materials:Set<T.Material>,geometries:Set<T.BufferGeometry>){
  const input=scene.getObjectByName('ORRERY_DriverStack')!;
  const output=scene.getObjectByName('ORRERY_DrivenGear_0')!;
  const x=input.position.x-output.position.x,z=input.position.z-output.position.z;
  const distance=Math.hypot(x,z),line=Math.atan2(z,x);
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:.72,roughness:.31});
  materials.add(mat);
  spec.gearTeeth.forEach((_,i)=>{
    const {driver,driven,module}=pitchPair(i,distance);
    for(const isInput of [true,false]){
      const obj=scene.getObjectByName((isInput?'DriverWheel_':'ORRERY_DrivenGear_')+i)!;
      const teeth=isInput?driver:driven;
      const phase=isInput?line+Math.PI+input.rotation.y:line+Math.PI/driven+obj.rotation.y;
      const geo=piercedWheel(teeth,module,phase,isInput,i);
      geometries.add(geo);
      const gear=new T.Mesh(geo,mat);
      gear.name=(isInput?'主动轮':'从动轮')+' · '+teeth+' 齿';
      gear.layers.mask=obj.children[0].layers.mask;
      gear.castShadow=gear.receiveShadow=true;
      obj.clear();obj.add(gear);
    }
  });
}
