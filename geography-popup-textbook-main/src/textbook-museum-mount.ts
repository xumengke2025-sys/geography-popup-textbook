import { inlayMuseum } from './textbook-museum-inlay';
import { THREE as T } from './reference/engine.js';
import { calibrateBakedMaterial, clearSeawater, museumGlass, wetSurface, type MuseumWettable } from './textbook-museum-materials';
import { INSTRUMENT_LIGHT_LAYER } from './textbook-solid-materials';
import { attachClothFlutter, attachFoliageSway, bindSpiritLampLights, SpiritLampFlame, VfxDisposables } from './textbook-museum-vfx';
import type { Mesh, Object3D } from 'three';

const sheet = { width: .210, depth: .297, top: .018 };
export const museumBaseLimit = { width: .170, depth: .220 };

/** Fit uniformly inside the legacy sheet on either left or right page. */
export function pageMount(
  book: any,
  spread: number,
  side: 'left' | 'right' = 'right',
  anchor: readonly number[] = [.535, .5],
) {
  const { W, D } = book.dims;
  const unitsPerMetre = Math.min(W / sheet.width, D / sheet.depth);
  const sample = (u: number, v: number) => book.pageToWorld(spread, side, u, v);
  const u = W * anchor[0], v = D * anchor[1], centre = sample(u, v);
  const x = sample(u + 1, v).sub(sample(u - 1, v)).normalize();
  const z = sample(u, v + 1).sub(sample(u, v - 1)).normalize();
  const y = z.clone().cross(x).normalize();
  z.crossVectors(x, y).normalize();
  const group = new T.Group();
  group.name = `${side === 'left' ? 'Left' : 'Right'} page · metric exhibit`;
  group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
  group.scale.setScalar(unitsPerMetre);
  group.position.copy(centre).addScaledVector(y, -sheet.top * unitsPerMetre);
  group.userData.paperTopMetres = sheet.top;
  return { group, unitsPerMetre, side };
}

export function rightPageMount(book: any, spread: number, anchor: readonly number[] = [.535, .5]) {
  return pageMount(book, spread, 'right', anchor);
}

/** The wooden base occludes ambient desk light along the curved page. */
function paperContactShade(page: any, base: any) {
  const compile = page.onBeforeCompile, cacheKey = page.customProgramCacheKey;
  const originalKey = cacheKey.call(page);
  const worldToBase = base.matrixWorld.clone().invert();
  const half = new T.Vector2(...base.userData.footprint).multiplyScalar(.5);
  const contactAlpha = { value: 1.0 };
  page.onBeforeCompile = function (shader: any, renderer: any) {
    compile.call(this, shader, renderer);
    shader.uniforms.uWorldToWood = { value: worldToBase };
    shader.uniforms.uWoodHalf = { value: half };
    shader.uniforms.uContactAlpha = contactAlpha;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uWorldToWood; varying vec2 vWoodPlane;')
      .replace('#include <project_vertex>', 'vWoodPlane=(uWorldToWood*modelMatrix*vec4(transformed,1.)).xz;\n#include <project_vertex>');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWoodPlane; uniform vec2 uWoodHalf; uniform float uContactAlpha;')
      .replace('#include <opaque_fragment>', `vec2 edgeDistance=abs(vWoodPlane)-uWoodHalf;
        float gap=length(max(edgeDistance,vec2(0.)));
        // Ease the ivory stock toward a matte grey-beige around the instrument.
        // Keep dark ink legible and leave the far margin at its reading colour.
        float surround = uContactAlpha * (1.0 - smoothstep(0.0, .048, gap));
        float stock = smoothstep(.28, .84, dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)));
        outgoingLight *= mix(vec3(1.0), vec3(.77, .81, .83), surround * stock);
        // Tight contact at the foot, with a softer, warm reflected shadow beyond.
        float contact = uContactAlpha * (.48 * exp(-gap / .0016) + .17 * exp(-gap / .007));
        outgoingLight *= vec3(1.0) - contact * vec3(.94, .98, 1.0);
        #include <opaque_fragment>`);
  };
  page.customProgramCacheKey = () => originalKey + '-walnut-contact-v4';
  page.needsUpdate = true;
  return {
    setAlpha(alpha: number) {
      contactAlpha.value = Math.max(0, Math.min(1, alpha));
    },
    restore() {
      page.onBeforeCompile = compile;
      page.customProgramCacheKey = cacheKey;
      page.needsUpdate = true;
    },
  };
}

export interface LoadMuseumOptions {
  side?: 'left' | 'right';
  anchor?: readonly number[];
}

function nearestFeature(node: Object3D, test: (node: Object3D) => boolean) {
  for (let object: Object3D | null = node; object; object = object.parent) {
    if (test(object)) return object;
  }
  return undefined;
}

function isWettable(value: unknown): value is MuseumWettable {
  return value === 'sand' || value === 'soil' || value === 'rock';
}

function windAxis(value: unknown, fallback: 'x' | 'y') {
  return value === 'x' || value === 'y' || value === 'z' ? value : fallback;
}

export async function loadMuseumExhibit(
  url: string,
  book: any,
  spread: number,
  environment: any,
  anchorOrOptions?: readonly number[] | LoadMuseumOptions,
) {
  const opts: LoadMuseumOptions = Array.isArray(anchorOrOptions)
    ? { side: 'right', anchor: anchorOrOptions }
    : (anchorOrOptions as LoadMuseumOptions | undefined) ?? {};
  const targetSide = opts.side ?? 'right';
  const anchor = opts.anchor ?? (targetSide === 'left' ? [.47, .5] : [.535, .5]);
  const { group, unitsPerMetre } = pageMount(book, spread, targetSide, anchor);
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const { scene } = await new GLTFLoader().loadAsync(url);
  group.add(scene);
  group.updateMatrixWorld(true);
  const metricRoot = scene.children.find(n => n.userData.metresPerUnit === 1);
  const base = scene.getObjectByName('WalnutBase');
  const footprint = base?.userData.footprint;
  const textures = new Set<any>(), materials = new Set<any>(), geometries = new Set<any>();
  const effects = new VfxDisposables();
  const wind: ReturnType<typeof attachClothFlutter>[] = [];
  const flames: SpiritLampFlame[] = [];
  const flameAnchors: Object3D[] = [];
  const wetFrames: { mesh: Mesh; toAssembly: InstanceType<typeof T.Matrix4> }[] = [];
  const levels = {
    inundation: [] as ReturnType<typeof wetSurface>[],
    infiltration: [] as ReturnType<typeof wetSurface>[],
  };
  let contactHandle: ReturnType<typeof paperContactShade> | undefined;
  function dispose() {
    contactHandle?.restore(); contactHandle = undefined;
    group.removeFromParent();
    effects.dispose();
    textures.forEach(t => { t.dispose(); t.source?.data?.close?.(); });
    materials.forEach(m => m.dispose());
    geometries.forEach(g => g.dispose());
  }
  scene.traverse((node: any) => {
    if (node.userData.museumFlame) flameAnchors.push(node);
    if (!node.isMesh) return;
    node.layers.enable(INSTRUMENT_LIGHT_LAYER);
    geometries.add(node.geometry);
    for (const m of Array.isArray(node.material) ? node.material : [node.material]) {
      materials.add(m);
      for (const value of Object.values(m) as any[]) if (value?.isTexture) textures.add(value);
    }
  });
  try {
    if (!metricRoot || metricRoot.userData.paperTopMetres !== sheet.top)
      throw Error('Expected a metre-authored exhibit with an 18 mm paper datum');
    if (!footprint || footprint.length !== 2 || !footprint.every((x: number) => Number.isFinite(x) && x > 0) ||
       footprint[0] > museumBaseLimit.width || footprint[1] > museumBaseLimit.depth)
      throw Error('GLB lacks a valid metric walnut footprint');
    const box = new T.Box3();
    const toMetric = group.matrixWorld.clone().invert();
    base!.traverse((mesh: any) => {
      if (!mesh.isMesh) return;
      mesh.geometry.computeBoundingBox();
      box.union(mesh.geometry.boundingBox.clone().applyMatrix4(toMetric.clone().multiply(mesh.matrixWorld)));
    });
    const size = box.getSize(new T.Vector3());
    if (Math.abs(box.min.y - sheet.top) > .00001 || Math.abs(size.x - footprint[0]) > .00001 || Math.abs(size.z - footprint[1]) > .00001)
      throw Error('Measured walnut base differs from its GLB footprint or paper datum');

    for (const m of materials) {
      if (m.userData.museumFinish) calibrateBakedMaterial(m, m.userData.museumFinish, environment);
      else if (m.isMeshStandardMaterial) {
        m.envMap = environment;
        if (m.aoMap) m.aoMapIntensity = 1.0;
      }
    }

    const foreground = new Map();
    function aboveWater(source: any) {
      if (source.transparent) return source;
      if (foreground.has(source)) return foreground.get(source);
      const mat = source.clone();
      mat.onBeforeCompile = source.onBeforeCompile;
      mat.customProgramCacheKey = source.customProgramCacheKey;
      mat.transparent = true;
      mat.forceSinglePass = true;
      foreground.set(source, mat);
      materials.add(mat);
      return mat;
    }

    let contactVertices = 0;
    let sharedGlassMat: any = null;
    const worldToAssembly = metricRoot.matrixWorld.clone().invert();
    scene.traverse((node: any) => {
      if (!node.isMesh) return;
      node.receiveShadow = true;
      node.castShadow = !(node.material.transparent && node.material.opacity < .35);
      const feature = nearestFeature(node, object => object.userData.museumWater ||
        object.name === 'TIDE_WaterSurface' || object.name === 'TIDE_SandBeach' ||
        object.name === 'SOIL_Block' || isWettable(object.userData.museumWettable));
      const wettable: unknown = feature?.name === 'TIDE_SandBeach' ? 'sand' : feature?.userData.museumWettable;

      if (node.material?.userData?.museumFinish === 'glass' || /pane|glass|pipette/i.test(node.name) && node.material?.transparent) {
        const tint = node.material.userData?.glassTint ?? '#d8eeea';
        const op = node.material.userData?.glassOpacity ?? .16;
        if (tint === '#d8eeea' && op === .16) {
          sharedGlassMat ??= museumGlass(environment, tint, op);
          node.material = sharedGlassMat;
        } else {
          node.material = museumGlass(environment, tint, op);
        }
        materials.add(node.material);
        node.castShadow = false;
        node.receiveShadow = false;
        node.renderOrder = 2;
      } else if (feature?.userData?.museumWater || feature?.name === 'TIDE_WaterSurface') {
        const depth = feature.userData.waterDepthMetres;
        if (!(depth > 0)) throw Error('Water surface requires a measured waterDepthMetres');
        node.material = clearSeawater(depth, unitsPerMetre);
        if(url.includes('water-cycle')){
          node.material.color.set('#92d8e4');
          node.material.transmission=.76;
        }
        node.material.envMap = environment;
        materials.add(node.material);
        node.castShadow = false;
      } else if (isWettable(wettable) && feature?.name !== 'SOIL_Block') {
        // The existing soil monolith binds its own UV-exact fissure/infiltration shader.
        const toAssembly = worldToAssembly.clone().multiply(node.matrixWorld);
        if (feature?.name !== 'TIDE_SandBeach') wetFrames.push({ mesh: node, toAssembly });
        const bind = (source: any) => {
          if (!source.isMeshStandardMaterial) return source;
          const mat = source.clone(); materials.add(mat);
          mat.onBeforeCompile = source.onBeforeCompile;
          mat.customProgramCacheKey = source.customProgramCacheKey.bind(source);
          const uniforms = wetSurface(mat, wettable, toAssembly);
          if (feature?.name !== 'TIDE_SandBeach') uniforms.level.value = wettable === 'soil' ? 1 : -1;
          (wettable === 'soil' ? levels.infiltration : levels.inundation).push(uniforms);
          return mat;
        };
        node.material = Array.isArray(node.material) ? node.material.map(bind) : bind(node.material);
      }

      const fitting = nearestFeature(node, object => object.userData.aboveWaterFitting);
      if (fitting && !(node.material.opacity < 1)) {
        node.material = Array.isArray(node.material) ? node.material.map(aboveWater) : aboveWater(node.material);
        node.renderOrder = -1;
      }

      const soft = nearestFeature(node, object => object.userData.museumCloth || object.userData.museumFoliage);
      if (soft) {
        const { museumCloth, museumFoliage } = soft.userData;
        wind.push(effects.add(museumCloth ? attachClothFlutter(node, windAxis(museumCloth, 'x')) :
          attachFoliageSway(node, windAxis(museumFoliage, 'y'))));
      }

      if (!node.userData.paperContact) return;
      const geometry = node.geometry, pos = geometry.attributes.position;
      geometry.computeBoundingBox();
      const bottom = geometry.boundingBox.min.y;
      const local = new T.Vector3(), world = new T.Vector3();
      for (let i = 0; i < pos.count; i++) {
        local.fromBufferAttribute(pos, i);
        const rise = local.y - bottom;
        if (rise > .001) continue;
        world.copy(local); local.y = bottom; node.localToWorld(local);
        const at = book.worldToPage(local);
        if (at.side !== targetSide) throw Error('Metric sole reached the opposite page');
        local.copy(book.pageToWorld(spread, targetSide, at.u, at.v)); node.worldToLocal(local);
        pos.setY(i, world.y + (local.y - bottom) * (1 - rise / .001));
        if (rise < 1e-7) contactVertices++;
      }
      pos.needsUpdate = true;
      geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    });
    if (!contactVertices) throw Error('GLB lacks a contact sole');
    for (const anchor of flameAnchors) {
      const flame = effects.add(new SpiritLampFlame({ unitsPerMetre }));
      anchor.add(flame);
      flames.push(flame);
    }
    const flameLights = flames.length ? effects.add(bindSpiritLampLights(scene, flames)) : undefined;
    if(typeof document!=='undefined' && typeof Path2D!=='undefined')inlayMuseum(url,group,scene,materials,textures,geometries);
    const environmentMaterials = new Set(materials);
    scene.traverse((node: any) => {
      if (node.isMesh) for (const material of Array.isArray(node.material) ? node.material : [node.material]) environmentMaterials.add(material);
    });
    return {
      group, scene, metricRoot, unitsPerMetre, contactVertices, side: targetSide, dispose,
      seat() { contactHandle ??= paperContactShade(book.pageMaterial(spread, targetSide), base); },
      setContactAlpha(alpha: number) { contactHandle?.setAlpha(alpha); },
      setEnvironment(env: any) {
        const activeMaterials = new Set(environmentMaterials);
        scene.traverse((node: any) => {
          if (node.isMesh) for (const material of Array.isArray(node.material) ? node.material : [node.material]) activeMaterials.add(material);
        });
        for (const m of activeMaterials) {
          if (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) { m.envMap = env; m.needsUpdate = true; }
        }
      },
      setWaterLevel(metres: number) { for (const u of levels.inundation) u.level.value = metres; },
      setWaterTime(seconds: number) {
        for (const u of levels.inundation) u.time.value = seconds;
        for (const u of levels.infiltration) u.time.value = seconds;
      },
      setMoistureFront(metres: number) { for (const u of levels.infiltration) u.level.value = metres; },
      setWindStrength(strength: number) { for (const effect of wind) effect.setWindStrength(strength); },
      setFlameIntensity(intensity: number) { for (const flame of flames) flame.setIntensity(intensity); },
      setEffectsAlpha(alpha: number) { for (const flame of flames) flame.setReveal(alpha); },
      tickEffects(dt: number, reduced: boolean) {
        if (wetFrames.length) {
          metricRoot.updateWorldMatrix(true, true);
          worldToAssembly.copy(metricRoot.matrixWorld).invert();
          for (const { mesh, toAssembly } of wetFrames) toAssembly.multiplyMatrices(worldToAssembly, mesh.matrixWorld);
        }
        let movingShadow = false;
        for (const effect of wind) movingShadow = effect.tick(dt, reduced) || movingShadow;
        for (const flame of flames) flame.tick(dt, reduced);
        flameLights?.update();
        return movingShadow;
      },
    };
  } catch (error) { dispose(); throw error; }
}
