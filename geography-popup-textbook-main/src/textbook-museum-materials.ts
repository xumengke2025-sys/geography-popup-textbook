import { THREE as T } from './reference/engine.js';
import { applyEarthScan } from './textbook-earth-scan';

export const museumReflection = 1.05;

const cachedTextures = new Map<string, any>();

function loadInstrumentTexture(file: string, color = false) {
  if (cachedTextures.has(file)) return cachedTextures.get(file);
  const fallback = new T.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  fallback.needsUpdate = true;
  const slot = { value: fallback };
  cachedTextures.set(file, slot);
  if (typeof document === 'undefined') return slot;
  new T.TextureLoader().load(`${import.meta.env.BASE_URL}instruments/${file}`, (tex: any) => {
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace;
    tex.anisotropy = 8;
    slot.value = tex;
    fallback.dispose();
  });
  return slot;
}

export function agedBrass(material: InstanceType<typeof T.MeshStandardMaterial>) {
  material.metalness = .92;
  material.vertexColors = true;
  material.envMapIntensity = 1.22;
  const low = new T.Color('#4A3A1E').r, high = new T.Color('#D8B768').r;
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
       float wear = clamp((vColor.r - ${low}) / ${high - low}, 0.0, 1.0);
       roughnessFactor = mix(.65, .18, wear);`);
  };
  material.customProgramCacheKey = () => 'museum-baked-brass-v2';
  material.needsUpdate = true;
}

/** Apply calibrated IBL intensity to baked PBR museum materials without stripping their maps. */
export function calibrateBakedMaterial(material: any, finish: string, environment: any) {
  if (!material) return;
  material.envMap = environment;
  if (material.aoMap) material.aoMapIntensity = 1.0;
  switch (finish) {
    case 'brass':
      if (material.map || material.normalMap || material.roughnessMap) {
        material.envMapIntensity = 1.24;
      } else {
        agedBrass(material);
      }
      break;
    case 'steel':
      material.envMapIntensity = 1.15;
      break;
    case 'castIron':
      material.envMapIntensity = .74;
      break;
    case 'walnut':
      material.envMapIntensity = .44;
      break;
    case 'enamel':
      material.envMapIntensity = .68;
      break;
    case 'planet':
      material.envMapIntensity = .46;
      break;
    case 'soil':
    case 'sand':
      material.envMapIntensity = .30;
      break;
    default:
      material.envMapIntensity = museumReflection;
  }
  material.needsUpdate = true;
}

/** Non-transmissive optical Fresnel glass so interior refractive seawater/soil remains crisp. */
export function museumGlass(environment: any, tint = '#b8e0da', opacity = .075) {
  const mat = new T.MeshPhysicalMaterial({
    color: tint,
    transparent: true,
    opacity,
    roughness: .03,
    metalness: .04,
    ior: 1.52,
    reflectivity: Math.min(.95, .35 + opacity * 6.0),
    clearcoat: Math.min(1.0, opacity * 10.0),
    clearcoatRoughness: .03,
    envMap: environment,
    envMapIntensity: Math.min(1.4, Math.max(.24, opacity * 12.0)),
    depthWrite: false,
    side: T.FrontSide,
  });
  return mat;
}

export type MuseumWettable = 'sand' | 'soil' | 'rock';

/** Height is expressed in the GLB assembly frame (metres), before book scaling.
 * Sand and rock wet below the water surface. Soil wets above an infiltration front. */
export function wetSurface(material: InstanceType<typeof T.MeshStandardMaterial>,
    mode: MuseumWettable, meshToAssembly: InstanceType<typeof T.Matrix4>) {
  // Only fall back to procedural sand scan when no baked PBR albedo exists.
  const hasBakedMap = !!(material.map && material.normalMap);
  if (mode === 'sand' && !hasBakedMap) applyEarthScan(material, 'sand', .014);
  const uniform = mode === 'soil' ? 'uMoistureFront' : 'uWaterLevel';
  const level = { value: 0 };
  const time = { value: 0 };
  const waterTex = mode === 'sand' ? loadInstrumentTexture('water-normal.png', false) : null;
  const previous = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    previous(shader, renderer);
    shader.uniforms[uniform] = level;
    shader.uniforms.uTime = time;
    shader.uniforms.uMeshToAssembly = { value: meshToAssembly };
    if (waterTex) shader.uniforms.uCausticNormal = waterTex;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uMeshToAssembly; varying vec3 vAssemblyPos; varying vec3 vAssemblyNorm;')
      .replace('#include <project_vertex>',
        'vAssemblyPos = (uMeshToAssembly * vec4(transformed,1.)).xyz;\nvAssemblyNorm = normalize(mat3(uMeshToAssembly) * objectNormal);\n#include <project_vertex>');
    const distance = mode === 'soil' ? 'uMoistureFront - vAssemblyPos.y' : 'vAssemblyPos.y - uWaterLevel';
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vAssemblyPos; varying vec3 vAssemblyNorm; uniform float ${uniform}; uniform float uTime;${waterTex ? ' uniform sampler2D uCausticNormal;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wetMask = 1.0 - smoothstep(-0.0018, 0.011, ${distance});
        diffuseColor.rgb *= mix(1.0, ${mode === 'rock' ? '0.63' : '0.45'}, wetMask);
        ${mode === 'sand' ? `
        float depth = max(0.0, uWaterLevel - vAssemblyPos.y);
        vec2 cUvA = vAssemblyPos.xz * 21.0 + vec2(uTime * 0.014, -uTime * 0.009);
        vec2 cUvB = vAssemblyPos.xz * 34.0 + vec2(-uTime * 0.011, uTime * 0.016);
        vec3 nA = texture2D(uCausticNormal, cUvA).xyz * 2.0 - 1.0;
        vec3 nB = texture2D(uCausticNormal, cUvB).xyz * 2.0 - 1.0;
        float focus = clamp(1.0 - length(nA.xy + nB.xy) * 1.15, 0.0, 1.0);
        float caustic = pow(focus, 4.5);
        float topFace = clamp(vAssemblyNorm.y, 0.0, 1.0);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(.38, .86, .88), topFace * smoothstep(.0003, .009, depth));
        diffuseColor.rgb += vec3(.075, .145, .125) * topFace * caustic * smoothstep(.0004, .0045, depth) * (1.0 - smoothstep(.010, .026, depth));` : ''}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.09, wetMask * 0.88);');
  };
  material.customProgramCacheKey = () => key + ':museum-wet-v2-' + mode + (hasBakedMap ? '-baked' : '');
  material.needsUpdate = true;
  return { level, time };
}

export function clearSeawater(thicknessMetres: number, unitsPerMetre: number) {
  return new T.MeshPhysicalMaterial({
    color: '#d9f1ee',
    transmission: .89,
    ior: 1.333,
    roughness: .04,
    metalness: 0,
    attenuationColor: '#1e6e72',
    attenuationDistance: .046 * unitsPerMetre,
    thickness: thicknessMetres,
    envMapIntensity: 1.55,
  });
}

export function getWaterTextures() {
  return {
    normal: loadInstrumentTexture('water-normal.png', false),
    foam: loadInstrumentTexture('foam-noise.png', false),
  };
}

/** Realistic crack-guided moisture infiltration shader for the baked 2K soil monolith. */
export function applySoilInfiltration(
  material: InstanceType<typeof T.MeshStandardMaterial>,
  meshToAssembly: InstanceType<typeof T.Matrix4>,
  bounds: { minY: number; maxY: number; dripX: number; dripZ: number },
  crackMaskUrl: string,
) {
  const moistureFront = { value: 0.16 };
  const time = { value: 0 };
  const focusBand = { value: 0 };
  const maskSlot = { value: new T.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1) };
  maskSlot.value.needsUpdate = true;
  let disposed = false;
  if (typeof document !== 'undefined') {
    new T.TextureLoader().load(crackMaskUrl, (tex: any) => {
      if (disposed) { tex.dispose(); return; }
      tex.flipY = false;
      tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
      tex.colorSpace = T.NoColorSpace;
      tex.anisotropy = 4;
      const old = maskSlot.value;
      maskSlot.value = tex;
      old.dispose();
    });
  }

  const prevCompile = material.onBeforeCompile.bind(material);
  const prevKey = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    prevCompile(shader, renderer);
    shader.uniforms.uMoistureFront = moistureFront;
    shader.uniforms.uTime = time;
    shader.uniforms.uFocusBand = focusBand;
    shader.uniforms.uCrackMask = maskSlot;
    shader.uniforms.uMeshToAssembly = { value: meshToAssembly };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uMeshToAssembly; varying vec3 vSoilPos;')
      .replace('#include <project_vertex>', 'vSoilPos = (uMeshToAssembly * vec4(transformed,1.)).xyz;\n#include <project_vertex>');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSoilPos;
        uniform float uMoistureFront, uTime, uFocusBand;
        uniform sampler2D uCrackMask;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float hNorm = clamp((${bounds.maxY.toFixed(5)} - vSoilPos.y) / ${Math.max(0.001, bounds.maxY - bounds.minY).toFixed(5)}, 0.0, 1.0);
        float dx = (vSoilPos.x - ${bounds.dripX.toFixed(5)}) / 0.055;
        float dz = (vSoilPos.z - ${bounds.dripZ.toFixed(5)}) / 0.025;
        float radial = length(vec2(dx, dz * 0.5));
        vec3 crackSample = vec3(0.5);
        #ifdef USE_MAP
          crackSample = texture2D(uCrackMask, vMapUv).rgb;
        #endif
        float crackChannel = crackSample.r;
        float reach = mix(0.14, 0.98, clamp(uMoistureFront, 0.0, 1.0));
        float plumeRadius = mix(0.28, 1.05, clamp(uMoistureFront, 0.0, 1.0)) + crackChannel * 0.28 - hNorm * 0.16;
        float vertMask = 1.0 - smoothstep(reach - 0.12, reach + 0.09, hNorm - crackChannel * 0.22);
        float radialMask = 1.0 - smoothstep(plumeRadius - 0.16, plumeRadius + 0.12, radial);
        float topPool = (1.0 - smoothstep(0.0, 0.10, hNorm)) * (1.0 - smoothstep(0.22, 0.56, radial)) * smoothstep(0.02, 0.25, uMoistureFront);
        float wetMask = clamp(max(topPool, vertMask * radialMask), 0.0, 1.0);
        diffuseColor.rgb *= mix(1.0, 0.28, wetMask);
        // Subtle water film specular sheen inside active seepage tracks
        float seepageGlint = pow(crackChannel, 1.6) * wetMask * (0.65 + 0.35 * sin(hNorm * 28.0 - uTime * 3.2));
        diffuseColor.rgb += vec3(0.032, 0.036, 0.038) * seepageGlint;
        // Gentle focus band illumination when inspecting one of the 4 soil components
        if (uFocusBand > 0.5) {
          float bandMask = 0.0;
          if (uFocusBand < 1.5) bandMask = smoothstep(0.45, 0.85, hNorm); // 矿物质（中下层砾石与矿粒）
          else if (uFocusBand < 2.5) bandMask = 1.0 - smoothstep(0.16, 0.36, hNorm); // 有机质（表层腐殖质）
          else if (uFocusBand < 3.5) bandMask = smoothstep(0.25, 0.75, wetMask); // 孔隙水（湿润渗流区）
          else bandMask = (1.0 - smoothstep(0.1, 0.55, wetMask)) * smoothstep(0.12, 0.35, crackChannel); // 孔隙空气（干燥裂隙与未填充孔隙）
          diffuseColor.rgb *= mix(0.58, 1.24, bandMask);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.07, wetMask * 0.90);');
  };
  material.customProgramCacheKey = () => prevKey + ':museum-soil-infiltration-v1';
  material.needsUpdate = true;

  return {
    setMoisture(v: number) { moistureFront.value = v; },
    setTime(t: number) { time.value = t; },
    setFocusBand(band: number) { focusBand.value = band; },
    dispose() { disposed = true; maskSlot.value.dispose(); },
  };
}
