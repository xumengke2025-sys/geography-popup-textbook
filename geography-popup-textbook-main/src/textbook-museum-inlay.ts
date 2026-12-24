import {engrave} from '../../atlas/shared/plates';
import {cutPaper,divisions,paper,vignette,type Art} from '../../atlas/shared/atelier';
import { refitOrrery } from './textbook-orrery-metal';
import { mountLuminary,solarGlobe } from './textbook-luminary-mount';
import { THREE as T } from './reference/engine.js';
import { illuminatedPanel, type Miniature } from './textbook-illumination';

/** All dimensions are in metres, in the unscaled book mount. Read each rail
 * from the original model so the inlays never span the paths of moving parts. */
export function inlayMuseum(url:string, group:any, scene:any, materials:Set<any>, textures:Set<any>, geometries:Set<any>){
  const inverse=group.matrixWorld.clone().invert();
  const bounds=(name:string)=>{
    const object=scene.getObjectByName(name);
    if(!object)return;
    const box=new T.Box3();
    object.traverse((mesh:any)=>{
      if(!mesh.isMesh)return;
      mesh.geometry.computeBoundingBox();
      box.union(mesh.geometry.boundingBox.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld)));
    });
    if(box.isEmpty())return;
    return {size:box.getSize(new T.Vector3()),p:box.getCenter(new T.Vector3()),y:box.max.y+.000075};
  };
  function panel(...args:Parameters<typeof illuminatedPanel>){
    const mesh=illuminatedPanel(...args);
    materials.add(mesh.material);geometries.add(mesh.geometry);textures.add(mesh.material.map);
    return mesh;
  }
  // Baked highlights previously turned the thin strokes on the raised
  // characters black at reading distance. Keep the original Chinese meshes.
  const letters=new T.MeshBasicMaterial({color:'#ffebb1',toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const enamel=new T.MeshStandardMaterial({color:'#0a213e',roughness:.56,metalness:.12});
  materials.add(letters);materials.add(enamel);
  scene.traverse((mesh:any)=>{
    if(!mesh.isMesh || !/(Plaque|Plate)/i.test(mesh.name))return;
    if(/_text$/.test(mesh.name)){
      mesh.material=letters;
      mesh.castShadow=false;
      const field=mesh.parent.getObjectByName(mesh.name.replace(/_text$/,'_field'));
      if(field?.geometry){
        field.material=enamel;
        field.geometry.computeBoundingBox();mesh.geometry.computeBoundingBox();
        const fieldSize=field.geometry.boundingBox.getSize(new T.Vector3());
        const inkSize=mesh.geometry.boundingBox.getSize(new T.Vector3());
        const growth=Math.min(1.34,.92*fieldSize.x/inkSize.x,.81*fieldSize.z/inkSize.z);
        if(growth>1){mesh.scale.x*=growth;mesh.scale.z*=growth}
      }
    }
  });
  for(const name of ['CrossRailA','CrossRailB','SideRailA','SideRailB']){
    const face=bounds(name);
    if(!face)continue;
    const {size,p,y}=face, long=size.x>size.z;
    const w=Math.max(size.x,size.z)-.0015, h=Math.min(size.x,size.z)-.0017;
    const fillet=panel(group,'border',w,h,p.x,y,p.z);
    if(!long)fillet.rotateZ(Math.PI/2);
  }
  const deck=bounds('InsetDeck');
  if(deck){
    const {p,size,y}=deck;
    const subject:Miniature=/orrery|earth-|atmosphere|breeze|thermal/.test(url)?'night'
      : /river|water|tide|waves|salinity|density|typhoon/.test(url)?'tide':'grove';
    const surface=panel(group,subject,size.x-.002,size.z-.002,p.x,y,p.z);
    const key=url.split('/').pop()!.split('-instrument')[0];
    const id=({orrery:'solar',tide:'tides',soil:'soil-composition','soil-profile':'soil',strata:'history','water-cycle':'water'} as Record<string,string>)[key]??key;
    const canvas=surface.material.map!.image as HTMLCanvasElement;
    const ink=canvas.getContext('2d')!;ink.resetTransform();
    engrave(ink,canvas.width,canvas.height,id,['solar','earth','tides','typhoon','atmosphere','density','salinity'].includes(id));
    surface.material.color.set('#eddfcb');
    surface.name='刻绘 · '+id;
    // Etch the actual moving key caps. A miniature of each reach is a visual
    // legend for the three stages, while the day and night keys carry Sol and Luna.
    const buttons:any[]=[];
    scene.traverse((o:any)=>{if(o.isMesh&&/^KeyCap_\d+$/.test(o.name))buttons.push(o)});
    for(const cap of buttons){
      cap.geometry.computeBoundingBox();
      const b=cap.geometry.boundingBox,d=b.getSize(new T.Vector3()),n=Number(cap.name.split('_')[1]);
      const pad=document.createElement('canvas');pad.width=384;pad.height=240;
      const pen=pad.getContext('2d')!;
      pen.fillStyle='#102e4d';pen.fillRect(0,0,384,240);
      pen.lineWidth=12;pen.strokeStyle='#f2c778';pen.strokeRect(8,8,368,224);
      if(id==='breeze')vignette(pen,n?'luna':'sol',192,120,216,213);
      else if(id==='river'){
        const bend='M40 178 C290 182 40 51 195 51 S100 178 344 178';
        pen.lineCap='round';pen.lineWidth=22;pen.strokeStyle='#a5e3db';
        pen.stroke(new Path2D(n===2?'M40 178H344 M169 121C31 9 356 13 213 121 Q190 135 169 121Z':bend));
        if(n===1){pen.strokeStyle='#fbc26a';pen.stroke(new Path2D('M132 170H248'))}
      }else{
        for(let j=0;j<=n;j++){
          const x=192+(j-n*.5)*58;
          pen.fillStyle='#f1cb76';pen.fill(new Path2D('M'+x+' 58l23 62 -23 62 -23 -62Z'));
        }
      }
      const map=new T.CanvasTexture(pad);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
      const paint=new T.MeshStandardMaterial({map,roughness:.46,metalness:.18});
      const geo=new T.PlaneGeometry(d.x*.91,d.z*.89);
      const enamelButton=new T.Mesh(geo,paint);enamelButton.rotation.x=-Math.PI/2;
      enamelButton.position.copy(b.getCenter(new T.Vector3()));enamelButton.position.y=b.max.y+.00004;
      enamelButton.name='珐琅按键 · '+(n+1);enamelButton.raycast=()=>{};enamelButton.userData.ornament=true;
      cap.add(enamelButton);materials.add(paint);textures.add(map);geometries.add(geo);
    }
    const onBank=(name:string,id:Art,x:number,z:number,w:number,h:number,angle=0)=>{
      const land=scene.getObjectByName(name);
      if(!land)return;
      // Sample a real bank at the foot of the tab, in local coordinates.
      const ray=new T.Raycaster(new T.Vector3(x,.16,z).applyMatrix4(land.matrixWorld),
        new T.Vector3(0,-1,0).transformDirection(land.matrixWorld));
      const hits=ray.intersectObject(land,false);
      if(!hits.length)return;
      const point=land.worldToLocal(hits[0].point.clone());
      const tab=cutPaper(T,id,w,h);
      tab.rotation.set(-.27,angle,0,'YXZ');
      tab.position.copy(point);tab.position.y+=h*.444;tab.position.z-=h*.126;
      land.add(tab);materials.add(tab.material);textures.add(tab.material.map);geometries.add(tab.geometry);
    };
    if(id==='river'){
      onBank('RIVER_Terrain','willow',-.026,-.012,.019,.018,.31);
      onBank('RIVER_Terrain','wood',.056,-.016,.021,.015,-.26);
      onBank('RIVER_Terrain','egret',.057,.013,.009,.009,-.4);
    }
    if(id==='breeze'){
      onBank('BREEZE_Land','wood',-.035,.006,.017,.013,.12);
      onBank('BREEZE_WaterSurface','sail',.042,.008,.014,.013,-.26);
    }
  }
  for(const [name,r,tilt] of [['BREEZE_Sun',.0046,.28],['BREEZE_Moon',.0034,.28]] as const){
    const sphere=scene.getObjectByName(name);
    if(!sphere)continue;
    const mount=mountLuminary(sphere,r,tilt,name==='BREEZE_Moon');
    mount.traverse((m:any)=>{
      if(!m.isMesh)return;
      geometries.add(m.geometry);materials.add(m.material);
      if(m.material.map)textures.add(m.material.map);
    });
  }
  const crown=bounds('EclipticMainRing');
  if(crown){
    const d=crown.size.x-.002;
    const ring=panel(group,'ecliptic',d,d,crown.p.x,crown.y+.00017,crown.p.z,true,true);
    ring.material.metalness=.39;
    // The 8 annular slots admit the stalks throughout a revolution.
    // The front cutaway leaves the inner drive and selector visible.
    const chart=document.createElement('canvas');chart.width=chart.height=2048;
    const ctx=chart.getContext('2d')!;paper(ctx,2048,2048);
    const radii=Array.from({length:8},(_,i)=>bounds('ORRERY_OrbitRing_'+i)!.size.x/2-.0004);
    const spider=bounds('OrbitSpiderArm_0')!;
    const gap=.00105,scale=1024/.064;
    ctx.fillStyle='#143365';ctx.beginPath();ctx.arc(1024,1024,14.4*scale/1000,0,Math.PI*2);ctx.fill();
    divisions(ctx,1024,1024,.0135*scale,32,13,'#e6bb62');
    const vellum=new T.CanvasTexture(chart);vellum.colorSpace=T.SRGBColorSpace;vellum.anisotropy=12;
    const ivory=new T.MeshStandardMaterial({map:vellum,roughness:.72,metalness:.08,side:T.DoubleSide});
    materials.add(ivory);textures.add(vellum);
    for(let i=0;i<radii.length;i++){
      const r=radii[i],inner=(i?radii[i-1]+gap:.0084),outer=r-gap;
      divisions(ctx,1024,1024,(outer-.00015)*scale,80+20*i,25,i?'#5b361e':'#f3d899');
      for(const a of [inner+.00019,outer-.00015]){
        ctx.beginPath();ctx.arc(1024,1024,a*scale,0,2*Math.PI);ctx.strokeStyle='#703d17';ctx.lineWidth=3;ctx.stroke();
      }
      const geo=new T.RingGeometry(inner,outer,192,1,-Math.PI/2+.38,Math.PI*2-.76);
      const uv=geo.attributes.uv,p=geo.attributes.position;
      for(let j=0;j<p.count;j++)uv.setXY(j,.5+p.getX(j)/.128,.5+p.getY(j)/.128);
      const scaleRing=new T.Mesh(geo,ivory);scaleRing.rotation.x=-Math.PI/2;
      scaleRing.position.set(crown.p.x,spider.y,crown.p.z);
      scaleRing.name='轨道象牙刻度 · '+(i+1);scaleRing.userData.ornament=true;
      scaleRing.raycast=()=>{};scaleRing.receiveShadow=true;
      geometries.add(geo);group.add(scaleRing);
    }
    solarGlobe(scene.getObjectByName('SunSphereMesh'),materials,geometries);
    refitOrrery(scene,materials,geometries);
    const well=bounds('GearDeckPlate');
    if(well)panel(group,'astrolabe',.083,.083,well.p.x,well.y,well.p.z,true,true);
    const dial=scene.getObjectByName('ORRERY_SelectorDial');
    if(dial){
      // The old face intersected the top rail. Keep casing, needle and dial
      // together, and put its scale just below the physical needle.
      dial.position.z+=.0068;
      dial.traverse((node:any)=>{if(/^(SelNum_|SelectorTick_)/.test(node.name))node.visible=false});
      panel(dial,'selector',.031,.031,0,.00179,0,true,true);
    }
  }
  group.updateMatrixWorld(true);
}
