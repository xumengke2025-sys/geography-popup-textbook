import { THREE as T } from './reference/engine.js';
import { addDeskInstruments } from './textbook-desk-instruments';

/** Study desk & oxblood leather pad dressed with offline CC0 scans.
 * Original book and page deformation stay intact. */
export function dressDesk(stage: any, book: any, renderer: any) {
  const instruments = addDeskInstruments(stage.scene, stage.deskTop);
  let disposed = false;
  const loaded = new Set<any>();
  const loader = new T.TextureLoader();
  const maxAniso = Math.min(8, renderer.capabilities?.getMaxAnisotropy?.() ?? 4);
  const load = async (file: string, color = false, repeat: [number, number] = [1.6, 1.35]) => {
    const texture = await loader.loadAsync(`${import.meta.env.BASE_URL}desk/${file}`);
    if (disposed) { texture.dispose(); return null; }
    texture.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace;
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
    texture.anisotropy = maxAniso;
    loaded.add(texture);
    return texture;
  };

  const deskReady = Promise.all([
    load('dark_wood_diff_1k.jpg', true),
    load('dark_wood_nor_gl_1k.jpg', false),
    load('dark_wood_rough_1k.jpg', false),
  ]).then(([map, normalMap, roughnessMap]) => {
    if (disposed || !map || !normalMap || !roughnessMap) return;
    const material = stage.desk.material;
    material.map = map;
    material.normalMap = normalMap;
    material.roughnessMap = roughnessMap;
    material.normalScale.set(.075, .075);
    material.roughness = .92;
    material.envMapIntensity = .26;
    material.onBeforeCompile = (shader: any) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float walnutLuma = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
        vec3 walnut = mix(vec3(walnutLuma), diffuseColor.rgb, .30);
        diffuseColor.rgb = mix(vec3(.032, .028, .025), walnut, .20);`);
    };
    material.customProgramCacheKey = () => 'fieldbook-walnut-v6';
    material.needsUpdate = true;
    renderer.shadowMap.needsUpdate = true;
  }).catch(() => { /* Keep source oak fallback if texture missing. */ });

  const pad = stage.pad.material[0];
  pad.map = null;
  pad.normalMap = null;
  pad.roughnessMap = null;
  pad.aoMap = null;
  pad.color.set('#503436');
  pad.roughness = .84;
  pad.metalness = 0;
  pad.envMapIntensity = .42;
  pad.onBeforeCompile = (shader: any) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPadMm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPadMm = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPadMm;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float padEdgeDist = min(320.0 - abs(vPadMm.x), 215.0 - abs(vPadMm.y));
        float padBurnish = smoothstep(0.0, 9.0, padEdgeDist);
        diffuseColor.rgb *= mix(0.68, 1.0, padBurnish);
        float padBlindCrease = exp(-pow((padEdgeDist - 12.5) / 0.85, 2.0));
        diffuseColor.rgb *= (1.0 - 0.30 * padBlindCrease);
        float padGoldFillet = max(
          exp(-pow((padEdgeDist - 17.5) / 0.48, 2.0)),
          0.72 * exp(-pow((padEdgeDist - 20.5) / 0.32, 2.0))
        );
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.265, 0.145), padGoldFillet * 0.65);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.28, padGoldFillet);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.58, padGoldFillet);`);
  };
  pad.customProgramCacheKey = () => 'museum-leather-pad-gold-tooled-v3';
  pad.needsUpdate = true;

  // Tile leather grain across the 640x430 mm desk mat using the UV coordinates
  // authored in engine.js (world-space millimetres -> ~180 mm per repeat).
  const leatherReady = Promise.all([
    load('leather_nor_gl_1k.jpg', false, [1 / 180, 1 / 180]),
    load('leather_rough_1k.jpg', false, [1 / 180, 1 / 180]),
    load('leather_ao_1k.jpg', false, [1 / 180, 1 / 180]),
  ]).then(([normalMap, roughnessMap, aoMap]) => {
    if (disposed || !normalMap || !roughnessMap || !aoMap) return;
    pad.normalMap = normalMap;
    pad.normalScale.set(.42, .42);
    pad.roughnessMap = roughnessMap;
    pad.roughness = .92;
    pad.aoMap = aoMap;
    pad.aoMapIntensity = .48;
    const geom = stage.pad.geometry;
    if (geom && !geom.attributes.uv2 && geom.attributes.uv) {
      geom.setAttribute('uv2', geom.attributes.uv);
    }
    pad.needsUpdate = true;
    renderer.shadowMap.needsUpdate = true;
  }).catch(() => { /* Keep matte oxblood base if leather maps absent. */ });

  stage.pad.material[1].color.set('#302126');
  stage.hemi.color.set('#f3e7d3');
  stage.hemi.groundColor.set('#2a3b2e');
  stage.hemi.intensity = .38;
  stage.key.shadow.radius = 3.2;
  stage.scene.background.set('#241e19');

  return {
    ready: Promise.all([deskReady, leatherReady]).then(() => undefined),
    setExhibitOpen: instruments.setExhibitOpen,
    dispose() {
      disposed = true;
      instruments.dispose();
      loaded.forEach(texture => texture.dispose());
      loaded.clear();
    },
  };
}
