import {engrave} from '../../atlas/shared/plates';
import { THREE as T } from './reference/engine.js';
import { illuminatedPanel, illuminationMaterial, type Miniature } from './textbook-illumination';
import { INSTRUMENT_LIGHT_LAYER } from './textbook-solid-materials';
import type { TextbookGeometry } from './textbook-geometry';

type Seat = { mesh:any; y:number; area:number; box:any; triangles:number[]; priority:number };

/** Blender batches rails, fittings and bed by material. Identify broad
 * horizontal faces, not the bounding box of the combined parts. Preserve
 * the actual cut profile including bore holes and the rounded corners. */
function seats(g:TextbookGeometry,id:string){
  const candidates:Seat[]=[];
  const scale=g.width/100;
  for(const mesh of g.meshes){
    const role=mesh.userData.materialRole;
    if(!['enamel','wood','steel','brass'].includes(role) || mesh.userData.instrumentAssembly)continue;
    const geo=mesh.geometry;
    geo.computeBoundingBox();
    const size=geo.boundingBox.getSize(new T.Vector3());
    const minWidth=id==='basin-system'?23:id==='solar-distribution'?15:37;
    if(size.x<minWidth*scale || size.z<3*scale)continue;
    const p=geo.getAttribute('position'), index=geo.index;
    const count=index ? index.count : p.count;
    const faces=new Map<number,Seat>();
    for(let i=0;i<count;i+=3){
      const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;
      const y=p.getY(a);
      if(Math.abs(y-p.getY(b))+Math.abs(y-p.getY(c))>.012*scale)continue;
      const x=p.getX(a),z=p.getZ(a);
      const area=((p.getZ(b)-z)*(p.getX(c)-x)-(p.getX(b)-x)*(p.getZ(c)-z))*.5;
      if(area<=0)continue;
      const key=Math.round(y*50/scale);
      let face=faces.get(key);
      if(!face){
        face={mesh,y,area:0,box:new T.Box3(),triangles:[],priority:0};
        faces.set(key,face);
      }
      face.area+=area;face.triangles.push(a,b,c);
      for(const j of [a,b,c])face.box.expandByPoint(new T.Vector3().fromBufferAttribute(p,j));
    }
    for(const f of faces.values()){
      const d=f.box.getSize(new T.Vector3());
      if(f.area<180*scale*scale || f.area<d.x*d.z*.77 || d.x<minWidth*scale)continue;
      f.priority=f.area*(role==='enamel'?1.55:role==='brass' ? .83 : 1);
      candidates.push(f);
    }
  }
  return candidates.sort((a,b)=>b.priority-a.priority);
}



/** A second, non-pickable skin, parented to the moving part itself. */
export function inlayField(g:TextbookGeometry,id:string){
  const panels:any[]=[];
  const scale=g.width/100;
  const available=seats(g,id);
  function add(face:Seat,kind:Miniature){
    const {mesh,box,triangles}=face;
    const source=mesh.geometry.attributes.position;
    const d=box.getSize(new T.Vector3());
    const points:number[]=[], uv:number[]=[];
    for(const i of triangles){
      const x=source.getX(i), z=source.getZ(i);
      points.push(x,source.getY(i)+scale*.025,z);
      uv.push((x-box.min.x)/d.x,(box.max.z-z)/d.z);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.computeVertexNormals();
    const mat=illuminationMaterial(kind,d.x,d.z,kind==='astrolabe');
    const sheet=mat.map!.image as HTMLCanvasElement;
    engrave(sheet.getContext('2d')!,sheet.width,sheet.height,id,kind==='night'||kind==='border'||kind==='tide');
    const panel=new T.Mesh(geo,mat);
    panel.name='Inlaid '+kind+' · '+id;
    panel.userData.ornament=true;
    panel.userData.instrumentAssembly=true;
    panel.layers.enable(INSTRUMENT_LIGHT_LAYER);
    panel.raycast=()=>{};
    panel.receiveShadow=true;
    mesh.add(panel);
    panels.push(panel);
  }
  // Do not paint the specimen, the numeric graduations or the operating keys.
  const highest=new Set(['slope','terrain-observation','soil-factors','flood','drought','slide','quake-response-system','geo-time']);
  if(id==='habitable'){
    const foot=available.find(f=>f.mesh.name==='habitable:turned-walnut-plinth');
    if(foot)add(foot,'astrolabe');
    const ring=g.meshes.find(m=>m.name==='habitable:horizon-stock');
    if(ring){
      const box=ring.geometry.boundingBox;
      const p=box.getCenter(new T.Vector3());
      const diameter=56.8*scale;
      const band=illuminatedPanel(ring,'ecliptic',diameter,diameter,p.x,box.max.y+.018*scale,p.z,true,true);
      panels.push(band);
    }
  }else if(id==='wind-forces' && available.length){
    const head=g.meshes.find(m=>m.name==='wind-head');
    if(head)panels.push(illuminatedPanel(head,'zephyr',21.7*scale,21.7*scale,0,1.04*scale,0,true,true));
    // The bronze rim is an annulus, while the centre carries the isobars.
    const seat=available[0], center=seat.box.getCenter(new T.Vector3());
    const d=69.6*scale;
    const band=illuminatedPanel(seat.mesh,'windrose',d,d,center.x,seat.y+.81*scale,center.z,true,true);
    panels.push(band);
  }else if(id==='basin-system'){
    for(const face of available.filter(f=>f.mesh.name==='machined-plate'&&f.mesh.userData.materialRole==='brass'))add(face,'arabesque');
  }else if(id==='coastal-landform'||id==='seismic-waves'){
    for(const face of available.slice(0,id==='seismic-waves'?2:3))add(face,id==='seismic-waves'?'border':'arabesque');
  }else if(available.length){
    const main=available[0];
    const seat=highest.has(id)?available.filter(f=>f.area>=main.area*.8).sort((a,b)=>b.y-a.y)[0]??main:main;
    const d=seat.box.getSize(new T.Vector3());
    const subject:Miniature=d.x>d.z*8?'border'
      :['cosmic-scale','solar-activity','heating','sun'].includes(id)?'night'
      :['forest','vegetation'].includes(id)?'grove'
      :['water-renewal','desalination'].includes(id)?'tide':'arabesque';
    add(seat,subject);
  }
  for(const panel of panels){
    panel.material.transparent=true;
    panel.material.depthWrite=false;
    // Popout draws its solids at 2 and lettering at 3.
    panel.renderOrder=2.5;
  }
  return {
    count:panels.length,
    update(lift:number){
      const a=Math.min(1,Math.max(0,(lift-.64)/.33));
      for(const panel of panels){
        panel.visible=a>0;
        panel.material.opacity=a*a*(3-2*a);
      }
    },
    dispose(){
      for(const panel of panels){
        panel.removeFromParent();
        panel.material.map.dispose();
        panel.material.dispose();
        panel.geometry.dispose();
      }
    }
  };
}

