/** Inspect the binary handoff independently of the bpy data that produced it. */
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { Matrix4, Vector3, Quaternion } from 'three';

const file=process.argv[2] || 'public/instruments/workshop-standard.glb';
const raw=await readFile(file);
assert.equal(raw.toString('ascii',0,4),'glTF');assert.equal(raw.readUInt32LE(4),2);
assert.equal(raw.readUInt32LE(8),raw.length);
const end=20+raw.readUInt32LE(12);
const doc=JSON.parse(raw.toString('utf8',20,end));
const bin=raw.subarray(end+8);
const nodes=new Map(), world=new Map();
function visit(id,parent) {
  const n=doc.nodes[id],matrix=new Matrix4().compose(new Vector3(...(n.translation??[0,0,0])),
    new Quaternion(...(n.rotation??[0,0,0,1])),new Vector3(...(n.scale??[1,1,1])));
  if(n.matrix)matrix.fromArray(n.matrix);
  assert(!nodes.has(n.name),'Ambiguous node '+n.name);nodes.set(n.name,n);
  world.set(n,parent.clone().multiply(matrix));for(const child of n.children??[])visit(child,world.get(n));
}
for(const root of doc.scenes[doc.scene].nodes)visit(root,new Matrix4());
function attr(id){
  const a=doc.accessors[id],v=doc.bufferViews[a.bufferView],size={VEC2:2,VEC3:3,VEC4:4}[a.type];
  const width={5121:1,5123:2,5126:4}[a.componentType];
  assert(size&&width);
  return Array.from({length:a.count},(_,i)=>Array.from({length:size},(_,j)=>{
    const off=(v.byteOffset??0)+(a.byteOffset??0)+i*(v.byteStride??(size*width))+j*width;
    if(width===4)return bin.readFloatLE(off);
    const n=width===2?bin.readUInt16LE(off):bin[off];return a.normalized?n/(width===2?65535:255):n;
  }));
}
const origin=n=>new Vector3().setFromMatrixPosition(world.get(n));
const axis=(n,v)=>new Vector3(...v).transformDirection(world.get(n));
const p=n=>doc.meshes[n.mesh].primitives[0];
const stats=values=>({min:Math.min(...values),max:Math.max(...values)});
const mm=m=>m*1000;
const base=nodes.get('WalnutBase'),floor=nodes.get('Floor');
assert.deepEqual(base.extras.footprint,[.149,.09]);assert.equal(base.children.length,5);
assert.equal(nodes.get('WorkshopStandard').extras.paperTopMetres,.018);
const bounds=n=>{
 const all=attr(p(n).attributes.POSITION).map(v=>new Vector3(...v).applyMatrix4(world.get(n)));
 return Object.fromEntries(['x','y','z'].map(k=>[k,stats(all.map(v=>v[k]))]));
};
const sole=bounds(floor);
assert(Math.abs(sole.y.min-.018)<1e-7 && floor.extras.paperContact);
const seam=mm(bounds(nodes.get('CrossRailA')).z.min-bounds(nodes.get('SideRailA')).z.max);
assert(Math.abs(seam-.5)<.002);
for(const id of base.children){
 const n=doc.nodes[id],prim=p(n),pts=attr(prim.attributes.POSITION),uv=attr(prim.attributes.TEXCOORD_0);
 const top=Math.max(...pts.map(v=>v[1]));
 const longitudinal=n.name.startsWith('SideRail')?2:0;
 const samples=pts.map((v,i)=>[v,uv[i]]).filter(([v])=>Math.abs(v[1]-top)<1e-7);
 // Long-face UVs have a constant offset from the signed longitudinal coordinate.
 const delta=samples.map(([v,t])=>t[0]-(longitudinal===2?-1:1)*v[longitudinal]/.115);
 const d=stats(delta);assert(d.max-d.min<.011,'grain mismatch '+n.name);
}
const spur1=nodes.get('SpurPinion'),spur2=nodes.get('SpurWheel');
const centre=origin(spur1).distanceTo(origin(spur2)),expected=spur1.extras.pitchRadius+spur2.extras.pitchRadius;
assert(Math.abs(centre-expected)<.0001);
for(const gear of [spur1,spur2])assert.equal(gear.extras.pitchRadius,gear.extras.module*gear.extras.teeth/2);
const bevelH=nodes.get('Bevel_H'),bevelV=nodes.get('Bevel_V');
const apexError=origin(bevelH).distanceTo(origin(bevelV));
assert(apexError<1e-7);assert(Math.abs(axis(bevelH,[0,1,0]).dot(axis(bevelV,[0,1,0])))<1e-6);
const shaft=nodes.get('Horizontal shaft'), shaftBounds=bounds(shaft);
const shaftRadius=(shaftBounds.y.max-shaftBounds.y.min)/2;
let bearingCount=0;
for(const n of nodes.values())if(n.extras?.boreRadius){
 const q=origin(n),c=origin(shaft);
 assert(q.x>shaftBounds.x.min && q.x<shaftBounds.x.max);
 assert(Math.hypot(q.y-c.y,q.z-c.z)<1e-7);
 assert(n.extras.boreRadius>shaftRadius);
 assert(n.children.map(i=>doc.nodes[i]).filter(v=>v.name.startsWith('Bearing hex bolt')).length===2);
 bearingCount++;
}
assert.equal(bearingCount,2);
const range={min:1,max:0};let brassParts=0,wearVertices=0;
for(const n of nodes.values()){
 if(n.mesh===undefined)continue;
 assert(!n.scale&&!n.rotation,'Unapplied mesh transform '+n.name);
 for(const primitive of doc.meshes[n.mesh].primitives){
  if(doc.materials[primitive.material].extras?.museumFinish!=='brass')continue;
  assert.equal(n.extras.bevelSegments,2);assert(n.extras.bevelMetres>=.0004&&n.extras.bevelMetres<=.0008);
  const c=attr(primitive.attributes.COLOR_0);
  assert.equal(c.length,doc.accessors[primitive.attributes.POSITION].count);
  const red=stats(c.map(v=>v[0]));range.min=Math.min(range.min,red.min);range.max=Math.max(range.max,red.max);
  brassParts++;wearVertices+=c.length;
 }
}
assert(range.max-range.min>.5);assert(!doc.animations?.length);
assert(doc.images.every(i=>i.bufferView!==undefined && !i.uri));
const report={file,sha256:createHash('sha256').update(raw).digest('hex'),meshCount:doc.meshes.length,brassParts,wearVertices,
 redLinear:range,walnutBoards:base.children.length,seamMm:seam,baseMetres:base.extras.footprint,soleHeightAboveDatumMm:mm(sole.y.min),
 spurCentreMm:mm(centre),centreErrorMm:mm(Math.abs(centre-expected)),ratio:-spur1.extras.teeth/spur2.extras.teeth,
 bevelApexErrorMm:mm(apexError),bearings:bearingCount,shaftRadiusMm:mm(shaftRadius),embeddedImages:doc.images.length};
if(process.argv[3])await writeFile(process.argv[3],JSON.stringify(report,null,2));
console.log(report);
