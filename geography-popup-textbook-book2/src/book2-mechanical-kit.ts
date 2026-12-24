import { illuminatedPanel } from './textbook-illumination';
import { THREE as T } from './reference/engine.js';
import { INSTRUMENT_LIGHT_LAYER } from './textbook-solid-materials';

/** 18th-century scientific instrument material & geometry toolkit,
 * inspired by docs/reference/ai-mechanical/scene.js & BRIEF.txt. */

let seed = 19;
const rand = () => {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 4294967296;
};

function makeBrushBump(): any {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const cx = c.getContext('2d')!;
  cx.fillStyle = '#888888';
  cx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const n = Math.floor(100 + rand() * 55);
    cx.strokeStyle = `rgba(${n},${n},${n},${0.06 + rand() * 0.08})`;
    cx.lineWidth = 0.5;
    const y = rand() * 256;
    cx.beginPath();
    cx.moveTo(0, y);
    cx.lineTo(256, y + rand() * 0.6);
    cx.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function makeSurfaceTexture(kind: 'wood' | 'brass' | 'gold'): any {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  const im = ctx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4;
      const n = rand() - 0.5;
      let rgb: [number, number, number];
      if (kind === 'wood') {
        const warp = y * 2 + 9 * Math.sin(x * 0.032) + 2 * Math.sin(x * 0.1);
        const vein = Math.sin(warp * 0.34 + Math.sin(warp * 0.027) * 4);
        const fine = Math.sin(warp * 1.9 + x * 0.006);
        const v = 1 + 0.07 * vein + 0.03 * fine + 0.04 * n;
        rgb = [62 * v, 35 * v, 23 * v];
      } else {
        const cloud =
          (Math.sin(x * 0.055 + Math.sin(y * 0.04) * 1.8) +
            Math.sin(y * 0.08 + x * 0.016) +
            Math.sin(x * 0.22 - y * 0.14) * 0.22) /
          2.22;
        const v = 1 + cloud * 0.035 + n * 0.02;
        rgb = kind === 'brass' ? [184 * v, 140 * v, 76 * v] : [206 * v, 166 * v, 98 * v];
      }
      im.data[i] = Math.max(0, Math.min(255, rgb[0]));
      im.data[i + 1] = Math.max(0, Math.min(255, rgb[1]));
      im.data[i + 2] = Math.max(0, Math.min(255, rgb[2]));
      im.data[i + 3] = 255;
    }
  }
  ctx.putImageData(im, 0, 0);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}

export interface InstrumentPalette {
  walnut: any;
  brass: any;
  gold: any;
  edge: any;
  steel: any;
  satin: any;
  darkIron: any;
  ivory: any;
  enamelTeal: any;
  enamelCrimson: any;
  enamelOchre: any;
  enamelEmerald: any;
  enamelSlate: any;
  water: any;
  textures: any[];
  dispose: () => void;
}

export function createInstrumentPalette(): InstrumentPalette {
  seed = 19;
  const brush = makeBrushBump();
  const woodTex = makeSurfaceTexture('wood');
  const brassTex = makeSurfaceTexture('brass');
  const goldTex = makeSurfaceTexture('gold');
  const texs = [brush, woodTex, brassTex, goldTex];
  const mats: any[] = [];
  const mat = (color: string, metalness: number, roughness: number, extra: Record<string, any> = {}) => {
    const m = new T.MeshStandardMaterial({ color, metalness, roughness, ...extra });
    mats.push(m);
    return m;
  };
  return {
    textures: texs,
    walnut: mat('#ffffff', 0.04, 0.44, { map: woodTex }),
    brass: mat('#ffffff', 0.87, 0.275, { map: brassTex, bumpMap: brush, bumpScale: 0.02 }),
    gold: mat('#ffffff', 0.92, 0.235, { map: goldTex }),
    edge: mat('#d8bc7e', 0.84, 0.30),
    steel: mat('#a4a7a0', 0.90, 0.26),
    satin: mat('#726b58', 0.76, 0.36),
    darkIron: mat('#2b302b', 0.56, 0.38),
    ivory: mat('#ebe1c7', 0.06, 0.52),
    enamelTeal: mat('#2f6468', 0.22, 0.34),
    enamelCrimson: mat('#862f27', 0.20, 0.36),
    enamelOchre: mat('#c48a3a', 0.28, 0.36),
    enamelEmerald: mat('#287859', 0.18, 0.38),
    enamelSlate: mat('#396fa0', 0.24, 0.34),
    water: mat('#3e7788', 0.14, 0.22, { transparent: true, opacity: 0.84 }),
    dispose() {
      mats.forEach(m => m.dispose());
      texs.forEach(t => t.dispose());
    },
  };
}

export function addMesh(geo: any, mat: any, pos: [number, number, number], parent: any): any {
  const m = new T.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.userData.instrumentAssembly = true;
  m.castShadow = true;
  m.receiveShadow = true;
  m.layers.enable(INSTRUMENT_LIGHT_LAYER);
  parent.add(m);
  return m;
}

export function addBox(w: number, h: number, d: number, mat: any, pos: [number, number, number], parent: any): any {
  return addMesh(new T.BoxGeometry(w, h, d), mat, pos, parent);
}

export function addCyl(
  rBot: number,
  h: number,
  mat: any,
  pos: [number, number, number],
  parent: any,
  rTop = rBot,
  seg = 24
): any {
  return addMesh(new T.CylinderGeometry(rTop, rBot, h, seg), mat, pos, parent);
}

export function addRod(
  a: [number, number, number],
  b: [number, number, number],
  radius: number,
  mat: any,
  parent: any
): any {
  const av = new T.Vector3(...a);
  const bv = new T.Vector3(...b);
  const dir = bv.clone().sub(av);
  const len = Math.max(0.01, dir.length());
  const mid = av.add(bv).multiplyScalar(0.5);
  const o = addCyl(radius, len, mat, [mid.x, mid.y, mid.z], parent, radius, 14);
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
  return o;
}

export function addScrew(x: number, y: number, z: number, pal: InstrumentPalette, parent: any, s = 1): void {
  addBox(.18*s,.13*s,1.12*s,pal.darkIron,[x,y+.43*s,z],parent).rotation.y=x+z;
  addCyl(0.85 * s, 0.28 * s, pal.darkIron, [x, y, z], parent, 0.85 * s, 12);
  addCyl(0.65 * s, 0.42 * s, pal.gold, [x, y + 0.22 * s, z], parent, 0.65 * s, 12);
}

/** Stepped walnut plinth with brass fillet inlay, turned feet, and perimeter screws. */
export function buildWalnutPlinth(w: number, d: number, h: number, pal: InstrumentPalette, parent: any): any {
  const g = new T.Group();
  parent.add(g);
  const tier = (inset:number, y:number, depth:number, material:any, bevel:number) => {
    const shape=new T.Shape(), a=w/2-inset, b=d/2-inset, r=2.1;
    shape.moveTo(-a+r,-b); shape.lineTo(a-r,-b); shape.quadraticCurveTo(a,-b,a,-b+r);
    shape.lineTo(a,b-r); shape.quadraticCurveTo(a,b,a-r,b); shape.lineTo(-a+r,b);
    shape.quadraticCurveTo(-a,b,-a,b-r); shape.lineTo(-a,-b+r); shape.quadraticCurveTo(-a,-b,-a+r,-b);
    const geo=new T.ExtrudeGeometry(shape,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,curveSegments:5});
    const uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/w+.5,uv.getY(i)/d+.5);
    geo.rotateX(-Math.PI/2);
    addMesh(geo,material,[0,y,0],g);
  };
  tier(.42,.38,1.9,pal.walnut,.38);
  tier(.95,2.8,.32,pal.gold,.14);
  tier(1.65,3.6,h-4.1,pal.walnut,.5);
  for(const sign of [-1,1]){
    addBox(w-7,.12,.24,pal.edge,[0,h,sign*(d/2-3.5)],g);
    addBox(.24,.12,d-7,pal.edge,[sign*(w/2-3.5),h,0],g);
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const fx = sx * (w * 0.5 - 5);
      const fz = sz * (d * 0.5 - 5);
      addCyl(2.2, 1.8, pal.brass, [fx, -0.9, fz], g, 1.5, 16);
      addScrew(fx, h + 0.05, fz, pal, g, 0.9);
    }
  }
  return g;
}

/** Spoked extruded brass gear (direct adaptation of docs/reference/ai-mechanical/scene.js). */
export function buildSpokedGear(
  radius: number,
  teeth: number,
  depth: number,
  mat: any,
  pal: InstrumentPalette,
  parent: any
): any {
  const g = new T.Group();
  parent.add(g);
  const shape = new T.Shape();
  for (let j = 0; j < teeth * 4; j++) {
    const a = (j / (teeth * 4)) * Math.PI * 2;
    const rr = j%4===1 || j%4===2 ? radius : radius * (teeth-2.4)/(teeth+2);
    const x = rr * Math.cos(a);
    const y = rr * Math.sin(a);
    if (j === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const centerHole = new T.Path();
  centerHole.absarc(0, 0, radius * 0.18, 0, Math.PI * 2, true);
  shape.holes.push(centerHole);

  for (let j = 0; j < 6; j++) {
    const a0 = (j * Math.PI) / 3 + 0.16;
    const a1 = ((j + 1) * Math.PI) / 3 - 0.16;
    const h = new T.Path();
    h.absarc(0, 0, radius * 0.68, a1, a0, true);
    h.lineTo(Math.cos(a0) * radius * 0.34, Math.sin(a0) * radius * 0.34);
    h.absarc(0, 0, radius * 0.34, a0, a1, false);
    h.closePath();
    shape.holes.push(h);
  }

  const extrude = new T.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: Math.min(.09, radius * .01),
    bevelThickness: Math.min(.09, radius * .01),
  });
  addMesh(extrude, mat, [0, 0, -depth * 0.5], g);

  const rim = new T.TorusGeometry(radius * 0.77, Math.max(0.22, radius * 0.018), 8, 36);
  addMesh(rim, pal.edge, [0, 0, depth * 0.54], g);

  const hub = addCyl(radius * 0.24, depth * 1.55, pal.gold, [0, 0, 0], g, radius * 0.24, 18);
  hub.rotation.x = Math.PI / 2;
  for (let j=0;j<6;j++) {
    const a=j*Math.PI/3;
    addCyl(.42,.25,pal.edge,[Math.sin(a)*radius*.5,Math.cos(a)*radius*.5,-depth*.54],g).rotation.x=Math.PI/2;
  }
  addMesh(rim,pal.edge,[0,0,-depth*.54],g);
  return g;
}

/** Engraved Chinese brass/ivory nameplate mounted directly onto the instrument. */
export function buildNameplate(
  text: string,
  widthMm: number,
  heightMm: number,
  pal: InstrumentPalette,
  parent: any,
  style: 'ivory' | 'dark' = 'ivory'
): any {
  const g = new T.Group();
  parent.add(g);
  addBox(widthMm + 1.2, heightMm + 1.2, 0.9, pal.brass, [0, 0, -0.3], g);

  const c = document.createElement('canvas');
  c.height=160;
  c.width=Math.round(c.height*widthMm/heightMm);
  const ctx=c.getContext('2d')!, w=c.width, h=c.height;
  ctx.fillStyle=style==='ivory'?'#fff1cc':'#0c2035';
  ctx.fillRect(0,0,w,h);
  ctx.strokeStyle=style==='ivory'?'#94734a':'#deba77';
  ctx.lineWidth=3;ctx.strokeRect(6,6,w-12,h-12);
  if(w>h*2.9){
    for(const x of [25,w-25]){
      ctx.beginPath();ctx.moveTo(x,h*.31);ctx.lineTo(x+12,h*.5);ctx.lineTo(x,h*.69);ctx.lineTo(x-12,h*.5);ctx.closePath();
      ctx.fillStyle=style==='ivory'?'#922c21':'#e4b854';ctx.fill();ctx.stroke();
    }
  }
  ctx.fillStyle=style==='ivory'?'#24231b':'#f9e2ac';
  ctx.font=(style==='ivory'?'700 ':'500 ')+Math.floor(Math.min(96,(w-58)/text.length))+'px FieldSerif, SimSun, serif';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,w/2,h*.53,w-(w>h*2.9?94:40));
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;pal.textures.push(tex);
  const mesh=addMesh(new T.PlaneGeometry(widthMm,heightMm),new T.MeshBasicMaterial({map:tex,toneMapped:false}),[0,0,.29],g);
  mesh.userData.text=text;mesh.userData.fontRatio=.56;mesh.castShadow=false;mesh.userData.kind='text-label';mesh.userData.labelMount='surface';
  return g;
}

/** Ivory dial gauge with brass bezel, radial ticks, and pivotable pointer needle. */
export function buildIvoryDial(radius: number, pal: InstrumentPalette, parent: any): { group: any; needle: any } {
  const g = new T.Group();
  parent.add(g);
  const body = addCyl(radius * 1.08, 1.8, pal.brass, [0, 0, 0], g, radius * 1.08, 28);
  body.rotation.x = Math.PI / 2;
  const face = addCyl(radius * 0.96, 0.4, pal.ivory, [0, 0, 0.85], g, radius * 0.96, 28);
  face.rotation.x = Math.PI / 2;
  illuminatedPanel(g,'sun',radius*1.91,radius*1.91,0,0,1.073,false,true);
  const bezel = new T.TorusGeometry(radius * 1.02, radius * 0.07, 10, 32);
  addMesh(bezel, pal.gold, [0, 0, 1.0], g);

  for (let i = -16; i <= 16; i++) {
    const a = (i / 16) * 1.24;
    const tx = Math.sin(a) * radius * 0.76;
    const ty = Math.cos(a) * radius * 0.76;
    const tick = addBox(i%4===0 ? .27 : .115, radius*(i%4===0 ? .205 : .10), 0.2, pal.darkIron, [tx, ty, 1.12], g);
    tick.rotation.z = -a;
  }

  addMesh(new T.TorusGeometry(radius*.61,.075,6,56),pal.brass,[0,0,1.095],g);
  addMesh(new T.TorusGeometry(radius*.90,.065,6,56),pal.edge,[0,0,1.095],g);
  const needle = new T.Group();
  needle.position.set(0, 0, 1.24);
  g.add(needle);
  addBox(.58, radius * .86, .26, pal.enamelCrimson, [0, radius * .32, .05], needle);
  addCyl(.7,radius*.18,pal.enamelCrimson,[0,radius*.74,.05],needle,.04,4);
  addMesh(new T.SphereGeometry(radius*.062,12,8),pal.darkIron,[0,0,.54],needle);
  const cap = addCyl(radius * 0.14, 0.7, pal.gold, [0, 0, 0.1], needle, radius * 0.14, 14);
  cap.rotation.x = Math.PI / 2;
  return { group: g, needle };
}
