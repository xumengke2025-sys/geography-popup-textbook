import { THREE as T } from './reference/engine.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BufferGeometry, Group, Material, Mesh } from 'three';

function makeDial() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 768;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(384, 384);
  ctx.fillStyle = '#e4d5b2';
  ctx.fillRect(-384, -384, 768, 768);
  ctx.strokeStyle = '#514936';
  for (const radius of [347, 335, 272, 265, 150, 143]) {
    ctx.lineWidth = radius === 335 ? 4 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let degree = 0; degree < 360; degree += 2) {
    ctx.save();
    ctx.rotate(degree * Math.PI / 180);
    ctx.lineWidth = degree % 10 === 0 ? 3.4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -334);
    ctx.lineTo(0, degree % 10 === 0 ? -306 : -321);
    ctx.stroke();
    if (degree % 30 === 0) {
      ctx.textAlign = 'center'; ctx.font = '22px Georgia, serif'; ctx.fillStyle = '#423b30';
      ctx.fillText(String(degree), 0, -280);
    }
    ctx.restore();
  }
  for (let ray = 0; ray < 16; ray++) {
    ctx.save(); ctx.rotate(ray * Math.PI / 8);
    const tip = ray % 4 === 0 ? 191 : ray % 2 === 0 ? 145 : 93;
    const root = ray % 2 === 0 ? 25 : 15;
    for (const side of [-1, 1]) {
      ctx.fillStyle = side < 0 ? '#5b594c' : '#baa579';
      ctx.beginPath(); ctx.moveTo(0,-tip); ctx.lineTo(side*root,-39); ctx.lineTo(0,0); ctx.fill();
    }
    ctx.restore();
  }
  ctx.font = 'bold 44px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ['N', 'E', 'S', 'W'].forEach((letter,i) => {
    const a = i * Math.PI / 2; ctx.fillStyle = i === 0 ? '#963b32' : '#3d423d';
    ctx.fillText(letter, 228*Math.sin(a), -228*Math.cos(a));
  });
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace; texture.anisotropy = 8;
  return texture;
}

/** Surveying tools in millimetres, resting outside the swept volume of the boards. */
export function addDeskInstruments(scene: Group, deskTop: number) {
  const bench = new T.Group();
  bench.name = 'Survey instruments';
  const dial = makeDial();
  const brass = new T.MeshStandardMaterial({color:0xb79659, metalness:.85, roughness:.33});
  const edge = new T.MeshStandardMaterial({color:0xd3b87c, metalness:.9, roughness:.25});
  const steel = new T.MeshStandardMaterial({color:0xa8b3b6, metalness:.85, roughness:.26});
  const blued = new T.MeshStandardMaterial({color:0x203b4b, metalness:.74, roughness:.31});
  const needleRed = new T.MeshStandardMaterial({color:0x913d35, metalness:.42, roughness:.28});
  const ivory = new T.MeshStandardMaterial({map:dial, roughness:.79});
  const glass = new T.MeshPhysicalMaterial({color:0xcbded8, transparent:true, opacity:.075,
    metalness:0, roughness:.12, clearcoat:1, depthWrite:false});
  const materials = [brass, edge, steel, blued, needleRed, ivory, glass];

  const compass = new T.Group();
  compass.position.set(146,deskTop,-176); compass.rotation.y=-1.24; bench.add(compass);
  const dividers = new T.Group();
  dividers.position.set(242,deskTop,-31); dividers.rotation.y=.32; bench.add(dividers);

  function part(parent:Group, shape:BufferGeometry, material:Material, x=0,y=0,z=0) {
    const mesh = new T.Mesh(shape, material);
    mesh.position.set(x,y,z); parent.add(mesh);
    return mesh;
  }
  function bezel(parent:Group, radius:number, wire:number, y:number, material:Material) {
    const mesh = part(parent, new T.TorusGeometry(radius,wire,8,112),material,0,y);
    mesh.rotation.x = -Math.PI/2;
    return mesh;
  }
  function turned(profile:number[][]) {
    return new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),112);
  }
  part(compass,turned([[.15,0],[22.5,0],[24.5,.8],[25.5,2],[25.3,3.1],[24.8,3.4],
    [24.8,7],[25.8,7.8],[26,8.7],[25.1,9.4],[23.3,9.45],[22.3,8],[22.2,6.8],[.15,6.8]]),brass);
  bezel(compass,25.1,.42,2.4,edge); bezel(compass,23.7,.47,9.15,edge);
  const face = part(compass,new T.CircleGeometry(22.5,112),ivory,0,6.91);face.rotation.x=-Math.PI/2;
  const lens = part(compass,new T.SphereGeometry(22.55,80,16,0,Math.PI*2,0,Math.PI/2),glass,0,8.66);
  lens.scale.y=.032;
  for (const [sign, material] of [[-1,needleRed],[1,steel]] as const) {
    const outline = new T.Shape(); outline.moveTo(-2.4,0);outline.lineTo(0,18.2*sign);outline.lineTo(2.4,0);outline.closePath();
    const needle = part(compass,new T.ExtrudeGeometry(outline,{depth:.28,bevelEnabled:true,bevelThickness:.1,bevelSize:.12,bevelSegments:2}),material,0,7.53);
    needle.rotation.x=-Math.PI/2; needle.rotateZ(2.80);
  }
  part(compass,turned([[.1,0],[2.3,0],[2.2,.55],[1.5,1],[.1,1.25]]),edge,0,7.66);
  const neck=part(compass,new T.CylinderGeometry(2.2,2.6,8,24),brass,0,4.5,-28.2);neck.rotation.x=Math.PI/2;
  const bow=part(compass,new T.TorusGeometry(6.1,1.25,10,56),edge,0,3.3,-35);bow.rotation.x=-Math.PI/2;

  for (const side of [-1,1]) {
    const leg=new T.Group();leg.position.set(side*1.4,0,0);leg.rotation.y=side*.16;dividers.add(leg);
    // A gently waisted rectangular forging, with a bevel that catches the side light.
    const s=new T.Shape();s.moveTo(-3.5,0);s.quadraticCurveTo(-4.7,9,-2.45,26);
    s.lineTo(-1.7,74);s.lineTo(1.7,74);s.quadraticCurveTo(1.5,39,3.15,27);s.quadraticCurveTo(5.2,9,3.5,0);s.closePath();
    const blade=part(leg,new T.ExtrudeGeometry(s,{depth:2.6,bevelEnabled:true,bevelThickness:.48,bevelSize:.48,bevelSegments:3,curveSegments:12}),brass,0,3.15);
    blade.rotation.x=Math.PI/2;
    const ferrule=part(leg,new T.CylinderGeometry(1.95,2.1,9,24),steel,0,1.98,75);ferrule.rotation.x=Math.PI/2;
    const point=part(leg,new T.ConeGeometry(1.8,16,32),steel,0,1.84,87);point.rotation.x=Math.PI/2;
  }
  // A captive adjustment screw passes through a trunnion on each leg.
  const screwY=3.35;
  for(const x of [-7.4,7.4]){
    part(dividers,new T.CylinderGeometry(2.25,2.3,3.5,32),edge,x,screwY,37);
    part(dividers,new T.CylinderGeometry(1.26,1.26,.32,24),blued,x,screwY+1.85,37);
  }
  const cross=part(dividers,new T.CylinderGeometry(.85,.85,24,24),steel,0,screwY,37);cross.rotation.z=Math.PI/2;
  const turns=24;
  const threadPoints=Array.from({length:turns*12+1},(_,i)=>{
    const fraction=i/(turns*12), angle=turns*2*Math.PI*fraction;
    return new T.Vector3(-11.85+fraction*23.7, screwY+.85*Math.cos(angle),37+.85*Math.sin(angle));
  });
  part(dividers,new T.TubeGeometry(new T.CatmullRomCurve3(threadPoints),turns*12,.19,5,false),steel);
  const wheel=part(dividers,new T.CylinderGeometry(3.05,3.05,3.6,48),brass,4.0,screwY,37);wheel.rotation.z=Math.PI/2;
  // Model the fluting on the thumb wheel as raised metal ribs.
  for(let i=0;i<24;i++) {
    const a=i*Math.PI/12;
    const rib=part(dividers,new T.CylinderGeometry(.22,.22,3.5,6),edge,4.0,screwY+3.02*Math.sin(a),37+3.02*Math.cos(a));
    rib.rotation.z=Math.PI/2;
  }
  part(dividers,turned([[.1,0],[6.3,0],[6.7,.7],[6.7,2.6],[5.8,3.6],[.1,3.6]]),edge,0,1.5);
  part(dividers,new T.CylinderGeometry(3.6,3.9,1.25,48),blued,0,5.55);
  const slot=part(dividers,new T.BoxGeometry(4.6,.12,.6),steel,0,6.21);slot.rotation.y=-.33;
  const stem=part(dividers,new T.CylinderGeometry(2.3,2.8,13,32),brass,0,3,-9.2);stem.rotation.x=Math.PI/2;
  const cap=part(dividers,new T.SphereGeometry(3.1,28,14),edge,0,3,-15.4);cap.scale.z=.72;

  // Both ornaments are stationary. Bake the local transforms into one draw per finish.
  bench.updateMatrixWorld(true);
  const pieces=new Map<Material,BufferGeometry[]>();
  bench.traverse(node=>{
    const object=node as Mesh;
    if(!object.isMesh)return;
    const source=object.geometry;
    const geometry=source.index?source.toNonIndexed():source;
    geometry.applyMatrix4(object.matrixWorld);
    const list=pieces.get(object.material as Material)??[];
    list.push(geometry);pieces.set(object.material as Material,list);
    if(source!==geometry)source.dispose();
  });
  bench.clear();
  for(const [material,list] of pieces){
    const geometry=mergeGeometries(list);
    if(!geometry)throw Error('Incompatible surveying-tool geometry');
    const mesh=new T.Mesh(geometry,material);mesh.castShadow=material!==glass;mesh.receiveShadow=true;
    mesh.raycast=()=>{};bench.add(mesh);list.forEach(piece=>piece.dispose());
  }
  scene.add(bench);
  const finishes=materials.map(material=>({
    material, color:material.color.clone(), roughness:material.roughness,
  }));
  let exhibitOpen=false;
  return {
    setExhibitOpen(open:boolean,detail:boolean) {
      // A second compass or dial behind the instrument can read as part of its mechanism.
      bench.visible=!(open&&detail);
      if(open===exhibitOpen)return;
      exhibitOpen=open;
      // Keep the small tools in softer reflected light beside the illuminated exhibit.
      for(const {material,color,roughness} of finishes){
        material.color.copy(color).multiplyScalar(open ? .62 : 1);
        material.roughness=roughness+(open ? .12 : 0);
      }
    },
    dispose() {
      bench.removeFromParent();
      bench.children.forEach(object=>(object as Mesh).geometry.dispose());
      materials.forEach(material=>material.dispose());
      dial.dispose();
    },
  };
}
