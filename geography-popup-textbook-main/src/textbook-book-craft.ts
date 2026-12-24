import {illuminatedPanel} from './textbook-illumination';
import {sewingStations} from './reference/cartographic-tooling.js';
import { THREE as T } from './reference/engine.js';

/** Tactile physical-book upgrades: cotton rag pages + spine gutter AO + ink sheen,
 * stitched signature edges, half-leather/buckram spine & cover foil, antique brass
 * corner clasps with dome rivets, tipped-in plate hairline border, and burgundy silk ribbon.
 * Leaves `engine.js` page-turn deformation and hit-testing geometry untouched. */
export function dressBookCraft(book: any, renderer: any, environment: any) {
  let disposed = false;
  const createdGeoms: any[] = [];
  const createdMats: any[] = [];
  const createdTexs: any[] = [];
  const addedNodes: any[] = [];

  const maxAniso = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() ?? 4);

  // 1. Cotton-rag pages, gutter crease AO, marginal patina, and satin printed ink
  const nSpreads: number = book.nSpreads ?? 67;
  for (let k = 1; k <= nSpreads; k++) {
    for (const side of ['left', 'right'] as const) {
      const mat = book.pageMaterial(k, side);
      if (!mat) continue;
      const prevCompile = mat.onBeforeCompile;
      mat.normalScale?.set(.13, .13);
      mat.roughness = .91;
      const isLeftU = { value: side === 'left' ? 1.0 : 0.0 };
      mat.onBeforeCompile = (shader: any, r: any) => {
        prevCompile?.(shader, r);
        shader.uniforms.uBcIsLeft = isLeftU;
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uBcIsLeft;')
          .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
            float bcInkR = 1.0 - smoothstep(0.18, 0.72, dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)));
            vec2 bcMm = vEjUv * uPageSize;
            // Broad variations in sheet density and shorter fibres along the grain.
            vec2 bcCell = bcMm * vec2(0.28, 0.45);
            vec2 bcIndex = floor(bcCell);
            vec2 bcBlend = smoothstep(vec2(0.0), vec2(1.0), fract(bcCell));
            vec4 bcHashes = fract(sin(dot(bcIndex, vec2(12.9898, 78.233))
              + vec4(0.0, 12.9898, 78.233, 91.2228)) * 43758.5453);
            float bcDensity = mix(mix(bcHashes.x, bcHashes.y, bcBlend.x),
              mix(bcHashes.z, bcHashes.w, bcBlend.x), bcBlend.y) - 0.5;
            float bcThread = bcMm.y * 8.0 + bcDensity * 3.0 + sin(bcMm.x * 0.7);
            float bcRagGrain = bcDensity * 0.08 + sin(bcThread) * 0.035
              * (1.0 - smoothstep(0.8, 3.0, fwidth(bcThread)));
            roughnessFactor = clamp(mix(roughnessFactor + bcRagGrain, 0.64, bcInkR * 0.72), 0.45, 0.99);`)
          .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
            reflectedLight.directDiffuse += uTrans * uKeyColor * vec3(0.14, 0.06, -0.02) * max(0.0, dot(-normal, uKeyDir)) * diffuseColor.rgb;`)
          .replace('#include <opaque_fragment>', `
            float bcSpineMm = mix(vEjUv.x, 1.0 - vEjUv.x, uBcIsLeft) * uPageSize.x;
            float bcGutterShade = 1.0 - 0.16 * exp(-bcSpineMm / 16.0) - 0.25 * exp(-bcSpineMm / 3.5);
            float bcOuterMm = min(min(uPageSize.x - bcSpineMm, vEjUv.y * uPageSize.y), (1.0 - vEjUv.y) * uPageSize.y);
            float bcEdgeWarm = exp(-bcOuterMm / 18.0);
            float bcInkMask = 1.0 - smoothstep(0.18, 0.72, dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)));
            vec3 bcPaperTint = mix(vec3(0.985, 0.961, 0.898), vec3(0.90, 0.838, 0.728), bcEdgeWarm * 0.55);
            bcPaperTint *= 1.0 + bcDensity * 0.048 * (1.0 - bcInkMask);
            float bcChroma = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b) - min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b);
            float bcPaper = (1.0 - bcInkMask) * (1.0 - smoothstep(0.05, 0.24, bcChroma));
            vec3 bcWarmLit = outgoingLight * mix(vec3(1.0), bcPaperTint, bcPaper) * bcGutterShade;
            // Bring neutral printed strokes forward while retaining the colour of thematic maps.
            float bcPrint = bcInkMask * (1.0 - smoothstep(0.04, 0.22, bcChroma));
            outgoingLight = mix(bcWarmLit, diffuseColor.rgb * 0.74 * bcGutterShade, 0.22 * bcInkMask + 0.22 * bcPrint);
            float printTone = dot(diffuseColor.rgb, vec3(.299,.587,.114));
            float antialiasInk = (1.0-smoothstep(.45,.92,printTone))*(1.0-smoothstep(.09,.26,bcChroma));
            outgoingLight *= (1.0-.36*antialiasInk);
            #include <opaque_fragment>`);
      };
      mat.customProgramCacheKey = () => `museum-book-rag-page-v6-${side}`;
      mat.needsUpdate = true;
    }
  }

  // 2. Signature-stitched book block edges (`edgeMat`)
  const edgeMat = book.materials?.edgeMat;
  if (edgeMat) {
    const prevEdgeCompile = edgeMat.onBeforeCompile;
    edgeMat.color.set('#e2c18a');
    edgeMat.roughness = .88;
    edgeMat.envMap = environment;
    edgeMat.envMapIntensity = .24;
    edgeMat.onBeforeCompile = (shader: any, r: any) => {
      prevEdgeCompile?.(shader, r);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
          {
            float bcSig = vEdge.y;
            float bcIn = step(uLeafFrom, bcSig) * step(bcSig, uLeafTo);
            float bcFold = ejLines((bcSig - uLeafFrom) / max(1e-4, uLeaf * 8.0) + 0.5, 0.09) * bcIn;
            float bcBoardPinch = 1.0 - 0.14 * exp(-abs(bcSig - uLeafFrom) / 0.9) - 0.14 * exp(-abs(bcSig - uLeafTo) / 0.9);
            diffuseColor.rgb *= (1.0 - 0.16 * bcFold) * bcBoardPinch;
          }`);
    };
    edgeMat.customProgramCacheKey = () => 'museum-book-edge-v2';
    edgeMat.needsUpdate = true;
  }

  // 3. Hardcover ink-blue buckram, half-leather spine, burnished gold foil & headbands
  const clothNames = ['clothFront', 'clothSpine', 'clothBack'] as const;
  for (const name of clothNames) {
    const m = book.materials?.[name];
    if (!m) continue;
    m.color.set(name === 'clothSpine' ? '#192837' : '#243f54');
    m.sheen = name === 'clothSpine' ? .21 : .39;
    m.sheenColor?.set('#8597aa');
    m.sheenRoughness = name === 'clothSpine' ? .62 : .76;
    m.normalScale?.set(name === 'clothSpine' ? .55 : .44, name === 'clothSpine' ? .55 : .44);
    m.envMap = environment;
    m.envMapIntensity = name === 'clothSpine' ? .92 : .78;
    const u = m.userData?.uniforms;
    if (u?.uFoil?.value?.setRGB) u.uFoil.value.setRGB(.94, .65, .25);
    if (u?.uFoilRough) u.uFoilRough.value = .36;
    if (u?.uFoilEnv) u.uFoilEnv.value = 1.48;
    m.needsUpdate = true;
  }

  const plateMat = book.materials?.plateMat;
  if (plateMat) {
    plateMat.roughness = .58;
    plateMat.normalScale?.set(.18, .18);
    plateMat.envMap = environment;
    plateMat.envMapIntensity = .35;
    const prevPlate = plateMat.onBeforeCompile;
    plateMat.onBeforeCompile = (shader: any, r: any) => {
      prevPlate?.(shader, r);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
          float bcEdge = min(min(vMapUv.x, 1.0 - vMapUv.x), min(vMapUv.y, 1.0 - vMapUv.y));
          float bcGildRule = smoothstep(0.018, 0.023, bcEdge) * (1.0 - smoothstep(0.028, 0.034, bcEdge));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.76, 0.58, 0.25), bcGildRule * 0.85);`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          float bcEdgeR = min(min(vMapUv.x, 1.0 - vMapUv.x), min(vMapUv.y, 1.0 - vMapUv.y));
          float bcGildR = smoothstep(0.018, 0.023, bcEdgeR) * (1.0 - smoothstep(0.028, 0.034, bcEdgeR));
          roughnessFactor = mix(roughnessFactor, 0.22, bcGildR);`);
    };
    plateMat.customProgramCacheKey = () => 'museum-book-plate-v2';
    plateMat.needsUpdate = true;
  }

  const bandMat = book.materials?.bandMat;
  if (bandMat) {
    bandMat.color.set('#b88968');
    bandMat.sheen = .85;
    bandMat.sheenColor?.set('#e5c47c');
    bandMat.roughness = .54;
    bandMat.envMap = environment;
    bandMat.envMapIntensity = .35;
    bandMat.needsUpdate = true;
  }

  // Upgrade spine cloth with offline CC0 pebbled Morocco leather normal map asynchronously
  let ready: Promise<void> = Promise.resolve();
  if (typeof document !== 'undefined' && book.materials?.clothSpine) {
    ready = new T.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}desk/leather_nor_gl_1k.jpg`)
      .then((tex: any) => {
        if (disposed || !tex) { tex?.dispose?.(); return; }
        tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.repeat.set(1 / 28, 1 / 28);
        tex.colorSpace = T.NoColorSpace;
        tex.anisotropy = maxAniso;
        createdTexs.push(tex);
        book.materials.clothSpine.normalMap = tex;
        book.materials.clothSpine.needsUpdate = true;
      })
      .catch(() => { /* Retain woven cloth normal fallback. */ });
  }

  // 4. Four sculptural 3D aged-brass book corner clasps on frontBoard & backBoard
  const dims = book.dims ?? { BW: 190, BD: 258, BOARD: 3 };
  const cornerBrassMat = new T.MeshStandardMaterial({
    color: '#9c7d44',
    metalness: 0.90,
    roughness: 0.34,
    envMap: environment,
    envMapIntensity: 1.05,
  });
  createdMats.push(cornerBrassMat);

  function buildBrassCornerClasp(zSign: -1 | 1) {
    const leg = 11.5;
    const lip = 0.14;
    const bev = 0.08;
    const thick = dims.BOARD + lip * 2;
    const edge = -bev; // bevel expands out to exact 0.0 flush with cover board rim
    const r = 2.55;
    const grp = new T.Group();
    grp.name = `BookBrassCorner_${zSign > 0 ? 'Bot' : 'Top'}`;

    // Chamfered corner cap strictly hugging the rounded 2.5 mm book board corner
    const shape = new T.Shape();
    shape.moveTo(-leg, edge);
    shape.lineTo(edge - r, edge);
    shape.quadraticCurveTo(edge, edge, edge, edge - r);
    shape.lineTo(edge, -leg);
    shape.lineTo(-1.2, -leg);
    shape.lineTo(-leg, -1.2);
    shape.closePath();

    const extrudeG = new T.ExtrudeGeometry(shape, {
      depth: thick - bev * 2,
      bevelEnabled: true,
      bevelThickness: bev,
      bevelSize: bev,
      bevelSegments: 2,
      curveSegments: 6,
    });
    extrudeG.rotateX(Math.PI / 2);
    extrudeG.translate(0, dims.BOARD + lip - bev, 0);
    createdGeoms.push(extrudeG);
    const claspMesh = new T.Mesh(extrudeG, cornerBrassMat);
    claspMesh.scale.z = zSign;
    claspMesh.castShadow = true;
    claspMesh.receiveShadow = true;
    grp.add(claspMesh);

    // Subtle raised antique brass rivet on outer corner face
    const rivetG = new T.CylinderGeometry(0.75, 0.90, 0.24, 14);
    createdGeoms.push(rivetG);
    const rivet = new T.Mesh(rivetG, cornerBrassMat);
    rivet.position.set(-4.0, dims.BOARD + lip + 0.08, -4.0 * zSign);
    rivet.castShadow = false;
    grp.add(rivet);

    grp.position.set(dims.BW, 0, zSign * (dims.BD / 2));
    return grp;
  }

  for (const board of [book.parts?.frontBoard, book.parts?.backBoard]) {
    if (!board) continue;
    for (const zSign of [-1, 1] as const) {
      const clasp = buildBrassCornerClasp(zSign);
      board.add(clasp);
      addedNodes.push(clasp);
    }
  }

  // Raised sewing supports are swept along the engine's deforming spine.
  // A band and its gilt piping share the same cross section even mid-turn.
  const binding=book.parts?.spine;
  let flexBands=()=>{};
  if(binding?.mesh&&binding.pos&&binding.lay){
    const leather=new T.MeshStandardMaterial({color:'#55281d',roughness:.53,metalness:.09,side:T.DoubleSide});
    const bindingGold=new T.MeshStandardMaterial({color:'#ddaf58',roughness:.32,metalness:.78,envMap:environment,side:T.DoubleSide});
    const rows=[[-3.4,-.06],[-2.96,.44],[-2.46,.74],[-2.17,.69],[0,1.23],[2.17,.69],[2.46,.74],[2.96,.44],[3.4,-.06]];
    const geo=new T.BufferGeometry(),samples=binding.M+1;
    const vertices=new T.BufferAttribute(new Float32Array(sewingStations.length*rows.length*samples*3),3);
    const plain:number[]=[],gilded:number[]=[];
    sewingStations.forEach((_,k)=>{
      for(let j=0;j<rows.length-1;j++)for(let i=0;i<samples-1;i++){
        const a=(k*rows.length+j)*samples+i,b=a+samples;
        (j===1||j===6?gilded:plain).push(a,b,a+1,b,b+1,a+1);
      }
    });
    geo.setAttribute('position',vertices);geo.setIndex([...plain,...gilded]);
    geo.addGroup(0,plain.length,0);geo.addGroup(plain.length,gilded.length,1);
    const mesh=new T.Mesh(geo,[leather,bindingGold]);
    mesh.name='Sewn spine · five gilt cords';mesh.frustumCulled=false;
    binding.mesh.add(mesh);addedNodes.push(mesh);
    createdGeoms.push(geo);createdMats.push(leather,bindingGold);
    const p=new T.Vector3(),n=new T.Vector3();
    let last=-1;
    flexBands=()=>{
      // Once flat the spine rests against the desk.
      mesh.visible=book.position<.999;
      if(!mesh.visible||last===book.position)return;
      last=book.position;
      for(let i=0;i<samples;i++){
        const ix=i*2, u=binding.lay.getX(ix);
        p.fromBufferAttribute(binding.pos,ix);
        n.fromBufferAttribute(binding.geometry.attributes.normal,ix);
        const taper=Math.max(0,Math.min(1,Math.min(u,1-u)*8, (1-book.position)*3));
        sewingStations.forEach((station,k)=>rows.forEach(([offset,rise],j)=>{
          const radius=rise*taper;
          vertices.setXYZ((k*rows.length+j)*samples+i,p.x+n.x*radius,p.y+n.y*radius,(station-.5)*dims.BD+offset);
        }));
      }
      vertices.needsUpdate=true;geo.computeVertexNormals();
    };
  }

  const front=book.parts?.frontBoard;
  if(front&&typeof document!=='undefined'&&typeof Path2D!=='undefined'){
    const decoration=illuminatedPanel(front,'sprig',33,16,dims.BW/2,dims.BOARD+.06,32-dims.BD/2);
    decoration.material.transparent=true;decoration.material.depthWrite=false;
    addedNodes.push(decoration);createdGeoms.push(decoration.geometry);
    createdTexs.push(decoration.material.map);createdMats.push(decoration.material);
    const jewel=new T.MeshStandardMaterial({color:'#a92024',metalness:.28,roughness:.22,envMap:environment});
    const cabochon=new T.SphereGeometry(1.36,18,10);
    createdMats.push(jewel);createdGeoms.push(cabochon);
    for(const [dx,dz] of [[-2.05,1.94],[2,1.67],[0,4.66]]){
      const stone=new T.Mesh(cabochon,jewel);stone.scale.y=.53;
      stone.position.set(dims.BW/2+dx,dims.BOARD+.06,32+dz-dims.BD/2);
      front.add(stone);addedNodes.push(stone);
    }
  }

  // 5. Burgundy silk bookmark ribbon (`visible` cleanly only during pure reading spread)
  const ribbonMat = book.materials?.ribbonMat;
  if (ribbonMat) {
    ribbonMat.color.set('#7a241d');
    ribbonMat.sheen = .95;
    ribbonMat.sheenColor?.set('#d99a74');
    ribbonMat.sheenRoughness = .35;
    ribbonMat.roughness = .52;
    ribbonMat.envMap = environment;
    ribbonMat.envMapIntensity = .45;
    ribbonMat.needsUpdate = true;
  }
  const ribbonMesh = book.parts?.ribbon?.mesh;
  if (ribbonMesh) ribbonMesh.visible = false;

  return {
    ready,
    setExhibitOpen(open: boolean) {
      flexBands();
      if (ribbonMesh) {
        ribbonMesh.visible = !open && (book.position ?? 0) > 0.55;
      }
    },
    setEnvironment(env: any) {
      cornerBrassMat.envMap = env;
      cornerBrassMat.needsUpdate = true;
      for (const name of [...clothNames, 'edgeMat', 'plateMat', 'bandMat', 'ribbonMat']) {
        const m = book.materials?.[name];
        if (m) {
          m.envMap = env;
          m.needsUpdate = true;
        }
      }
    },
    dispose() {
      disposed = true;
      for (const n of addedNodes) n.removeFromParent?.();
      for (const g of createdGeoms) g.dispose?.();
      for (const m of createdMats) m.dispose?.();
      for (const t of createdTexs) t.dispose?.();
    },
  };
}
