import { THREE as T } from './reference/engine.js';
import { AmbientLife } from './textbook-museum-kinematics';
import { INSTRUMENT_LIGHT_LAYER } from './textbook-solid-materials';
import type { ColorRepresentation, Material, Mesh, Object3D, Plane, Vector3 } from 'three';

const clamp01 = (value: number) => T.MathUtils.clamp(value, 0, 1);

export class VfxDisposables {
  private owned: { dispose(): void }[] = [];

  add<Effect extends { dispose(): void }>(effect: Effect): Effect {
    this.owned.push(effect);
    return effect;
  }

  dispose() {
    for (const effect of this.owned.splice(0).reverse()) effect.dispose();
  }
}

interface FlowRibbonOptions {
  width?: number;
  normal?: Vector3;
  segments?: number;
  closed?: boolean;
  colorStart?: ColorRepresentation;
  colorEnd?: ColorRepresentation;
  colorMiddle?: ColorRepresentation;
  colorMiddleAt?: number;
  opacity?: number;
  repeat?: number;
  speed?: number;
}

function writeRibbon(positions: Float32Array, points: readonly Vector3[], options: FlowRibbonOptions, width = options.width ?? .004) {
  const segments = positions.length / 6 - 1;
  const curve = new T.CatmullRomCurve3([...points], options.closed);
  const samples = curve.getSpacedPoints(segments);
  const frames = curve.computeFrenetFrames(segments, !!options.closed);
  const normal = options.normal ?? new T.Vector3(0, 1, 0);
  const across = new T.Vector3(), previous = new T.Vector3();
  for (let i = 0; i <= segments; i++) {
    const u = i / segments, point = samples[i];
    across.crossVectors(normal, frames.tangents[i]);
    if (across.lengthSq() < 1e-8) across.copy(frames.normals[i]);
    across.normalize();
    if (across.dot(previous) < 0) across.negate();
    previous.copy(across);
    const taper = options.closed ? 1 : i > 0 && i < segments ? Math.sqrt(Math.sin(Math.PI * u)) : 0;
    const half = width * .5 * taper;
    for (const [vertex, sign] of [[2 * i, -1], [2 * i + 1, 1]]) {
      positions[3 * vertex] = point.x + across.x * half * sign;
      positions[3 * vertex + 1] = point.y + across.y * half * sign;
      positions[3 * vertex + 2] = point.z + across.z * half * sign;
    }
  }
}

function ribbonGeometry(points: readonly Vector3[], options: FlowRibbonOptions) {
  const segments = Math.max(2, Math.round(options.segments ?? 64));
  const positions = new Float32Array((segments + 1) * 6);
  const uvs: number[] = [], indices: number[] = [];
  writeRibbon(positions, points, options);
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    uvs.push(u, 0, u, 1);
    if (i < segments) {
      const a = 2 * i;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

export class FlowRibbonMesh extends T.Mesh<ReturnType<typeof ribbonGeometry>, InstanceType<typeof T.ShaderMaterial>> {
  private elapsed = 0;
  private travel = 0;

  constructor(points: readonly Vector3[], private readonly options: FlowRibbonOptions = {}) {
    if (points.length < 2) throw new RangeError('A flow ribbon needs at least two points');
    super(ribbonGeometry(points, options), new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
      uniforms: {
        uTime: { value: 0 }, uTravel: { value: 0 }, uSpeed: { value: options.speed ?? .65 }, uRepeat: { value: options.repeat ?? 5 },
        uReveal: { value: 1 }, uOpacity: { value: options.opacity ?? .52 }, uClosed: { value: options.closed ? 1 : 0 },
        uColorStart: { value: new T.Color(options.colorStart ?? '#c99156') },
        uColorEnd: { value: new T.Color(options.colorEnd ?? '#63b6b5') },
        uColorMiddleAt: { value: T.MathUtils.clamp(options.colorMiddleAt ?? .5, .01, .99) },
        uColorMiddle: { value: options.colorMiddle === undefined
          ? new T.Color(options.colorStart ?? '#c99156').lerp(new T.Color(options.colorEnd ?? '#63b6b5'), T.MathUtils.clamp(options.colorMiddleAt ?? .5, .01, .99))
          : new T.Color(options.colorMiddle) },
      },
      vertexShader: `
        varying vec2 vRibbonUv;
        void main() {
          vRibbonUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec2 vRibbonUv;
        uniform float uTime, uTravel, uRepeat, uReveal, uOpacity, uClosed, uColorMiddleAt;
        uniform vec3 uColorStart, uColorMiddle, uColorEnd;
        void main() {
          float phase = fract(vRibbonUv.x * uRepeat - uTravel);
          float dash = smoothstep(0.15, 0.85, phase) * (1.0 - smoothstep(0.85, 1.0, phase));
          float edge = smoothstep(0.0, 0.25, 1.0 - abs(vRibbonUv.y * 2.0 - 1.0));
          float tip = smoothstep(0.0, 0.08, vRibbonUv.x) * smoothstep(0.0, 0.08, 1.0 - vRibbonUv.x);
          float reach = uReveal >= 1.0 ? 1.0 : 1.0 - smoothstep(uReveal - 0.08, uReveal, vRibbonUv.x);
          vec3 color = vRibbonUv.x < uColorMiddleAt
            ? mix(uColorStart, uColorMiddle, vRibbonUv.x / uColorMiddleAt)
            : mix(uColorMiddle, uColorEnd, (vRibbonUv.x - uColorMiddleAt) / (1.0 - uColorMiddleAt));
          float shimmer = 0.97 + 0.03 * cos(uTime * 2.0 + vRibbonUv.x * 6.283);
          gl_FragColor = vec4(color, uOpacity * reach * mix(tip, 1.0, uClosed) * edge * mix(0.30, 1.0, dash) * shimmer);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.renderOrder = 1;
    this.raycast = () => {};
  }

  setReveal(progress: number) { this.material.uniforms.uReveal.value = clamp01(progress); }
  setOpacity(opacity: number) { this.material.uniforms.uOpacity.value = clamp01(opacity); }
  setSpeed(speed: number) { this.material.uniforms.uSpeed.value = speed; }
  setColors(start: ColorRepresentation, end: ColorRepresentation) {
    this.material.uniforms.uColorStart.value.set(start);
    const { uColorStart, uColorMiddle, uColorMiddleAt, uColorEnd } = this.material.uniforms;
    uColorEnd.value.set(end);
    if (this.options.colorMiddle === undefined) uColorMiddle.value.copy(uColorStart.value).lerp(uColorEnd.value, uColorMiddleAt.value);
  }
  setPoints(points: readonly Vector3[], width?: number) {
    if (points.length < 2) return;
    const position = this.geometry.getAttribute('position');
    writeRibbon(position.array as Float32Array, points, this.options, width);
    position.needsUpdate = true;
    this.geometry.computeBoundingBox();
    this.geometry.computeBoundingSphere();
  }

  tick(dt: number, reduced = false) {
    if (!reduced) {
      this.elapsed += dt;
      this.travel = (this.travel + this.material.uniforms.uSpeed.value * dt) % 1;
    }
    this.material.uniforms.uTime.value = reduced ? 0 : this.elapsed;
    this.material.uniforms.uTravel.value = reduced ? 0 : this.travel;
  }

  dispose() {
    this.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}

interface VapourPlumeOptions {
  count?: number;
  origin?: Vector3;
  color?: ColorRepresentation;
  intensity?: number;
  height?: number;
  spread?: number;
  size?: number;
  speed?: number;
}

export class VapourPlume extends T.InstancedMesh<InstanceType<typeof T.PlaneGeometry>, InstanceType<typeof T.ShaderMaterial>> {
  private elapsed = 0;

  constructor(options: VapourPlumeOptions = {}) {
    const count = Math.max(1, Math.round(options.count ?? 26));
    const geometry = new T.PlaneGeometry(1, 1);
    geometry.setAttribute('aPuff', new T.InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => (i + .5) / count), 1));
    super(geometry, new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: {
        uTime: { value: 0 }, uIntensity: { value: clamp01(options.intensity ?? .75) },
        uOrigin: { value: options.origin?.clone() ?? new T.Vector3() },
        uColor: { value: new T.Color(options.color ?? '#e4ded2') },
        uHeight: { value: options.height ?? .062 }, uSpread: { value: options.spread ?? .021 },
        uSize: { value: options.size ?? .015 }, uSpeed: { value: options.speed ?? .30 },
      },
      vertexShader: `
        attribute float aPuff;
        uniform float uTime, uHeight, uSpread, uSpeed, uSize;
        uniform vec3 uOrigin;
        varying vec2 vPuffUv;
        varying float vLife, vSeed;
        void main() {
          float seed = fract(aPuff * 71.31);
          float age = fract(aPuff + uTime * uSpeed * mix(0.8, 1.2, seed));
          float swirl = seed * 6.2831853 + age * 3.8;
          vec3 drift = vec3(cos(swirl), 0.0, sin(swirl)) * uSpread * age * (0.35 + seed * 0.65);
          drift.y = uHeight * age;
          vec4 centre = modelViewMatrix * instanceMatrix * vec4(uOrigin + drift, 1.0);
          float worldScale = length(modelMatrix[0].xyz);
          centre.xy += position.xy * uSize * worldScale * mix(0.72, 2.5, age) * mix(0.8, 1.2, seed);
          gl_Position = projectionMatrix * centre;
          vPuffUv = uv;
          vLife = smoothstep(0.0, 0.13, age) * (1.0 - smoothstep(0.58, 1.0, age));
          vSeed = seed;
        }`,
      fragmentShader: `
        uniform float uIntensity, uTime;
        uniform vec3 uColor;
        varying vec2 vPuffUv;
        varying float vLife, vSeed;
        float puffHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float puffNoise(vec2 p) {
          vec2 cell = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(puffHash(cell), puffHash(cell + vec2(1, 0)), f.x),
                     mix(puffHash(cell + vec2(0, 1)), puffHash(cell + vec2(1, 1)), f.x), f.y);
        }
        void main() {
          vec2 centred = vPuffUv * 2.0 - 1.0;
          float r = length(centred);
          float soft = exp(-3.9 * r * r) * (1.0 - smoothstep(0.62, 1.0, r));
          vec2 p = vPuffUv * 3.2 + vec2(vSeed * 19.0, -uTime * 0.29);
          float cloud = puffNoise(p) * 0.63 + puffNoise(p * 2.07) * 0.25 + puffNoise(p * 4.21) * 0.12;
          gl_FragColor = vec4(uColor, soft * smoothstep(0.18, 0.73, cloud) * vLife * uIntensity * 0.36);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }), count);
    this.renderOrder = 1;
    this.frustumCulled = false;
    this.raycast = () => {};
    this.updateBillboardBounds();
  }

  setIntensity(intensity: number) { this.material.uniforms.uIntensity.value = clamp01(intensity); }
  setEmitOrigin(origin: Vector3) {
    this.material.uniforms.uOrigin.value.copy(origin);
    this.updateBillboardBounds();
  }
  setColor(color: ColorRepresentation) { this.material.uniforms.uColor.value.set(color); }

  private updateBillboardBounds() {
    const uniforms = this.material.uniforms;
    const origin: Vector3 = uniforms.uOrigin.value;
    const height = uniforms.uHeight.value, spread = uniforms.uSpread.value;
    const radius = Math.SQRT2 * 1.5 * uniforms.uSize.value;
    // The shader scales the unit quads and expands them around the emitter.
    // Framing uses that envelope in exhibit metres.
    const box = this.boundingBox ??= new T.Box3();
    box.min.copy(origin).add(new T.Vector3(-spread - radius, Math.min(0, height) - radius, -spread - radius));
    box.max.copy(origin).add(new T.Vector3(spread + radius, Math.max(0, height) + radius, spread + radius));
  }

  tick(dt: number, reduced = false) {
    if (!reduced) this.elapsed += dt;
    this.material.uniforms.uTime.value = reduced ? 0 : this.elapsed;
  }

  override dispose() {
    super.dispose();
    this.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
    return this;
  }
}

type Shader = Parameters<Material['onBeforeCompile']>[0];
type Axis = 'x' | 'y' | 'z';

function cloneMaterial(source: Material) {
  const copy = source.clone();
  copy.onBeforeCompile = source.onBeforeCompile;
  copy.customProgramCacheKey = source.customProgramCacheKey.bind(source);
  return copy;
}

function addShaderHook(material: Material, key: string, hook: (shader: Shader) => void) {
  const compile = material.onBeforeCompile, previousKey = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    hook(shader);
  };
  material.customProgramCacheKey = () => previousKey + key;
  material.needsUpdate = true;
}

function replaceMaterials(root: Object3D, transform: (source: Material) => Material, descendants: boolean) {
  const copies = new Map<Material, Material>();
  const restore: (() => void)[] = [];
  function replace(source: Material) {
    let replacement = copies.get(source);
    if (!replacement) {
      replacement = transform(source);
      copies.set(source, replacement);
    }
    return replacement;
  }
  function visit(object: Object3D) {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const original = mesh.material;
    const next = Array.isArray(original) ? original.map(replace) : replace(original);
    mesh.material = next;
    restore.push(() => { if (mesh.material === next) mesh.material = original; });
  }
  if (descendants) root.traverse(visit);
  else visit(root);
  const materials = [...copies].filter(([source, copy]) => source !== copy).map(([, copy]) => copy);
  return {
    materials,
    dispose() {
      for (const reset of restore) reset();
      for (const material of materials) material.dispose();
    },
  };
}

function attachWind(mesh: Mesh, axis: Axis, kind: 'cloth' | 'foliage') {
  mesh.geometry.computeBoundingBox();
  const bounds = mesh.geometry.boundingBox!;
  const time = { value: 0 }, wind = { value: 0 };
  const pin = { value: new T.Vector2(bounds.min[axis], 1 / Math.max(bounds.max[axis] - bounds.min[axis], 1e-6)) };
  const across = axis === 'z' ? 'x' : 'z';
  function bind(material: Material) {
    addShaderHook(material, `:museum-wind-${kind}-${axis}`, shader => {
      Object.assign(shader.uniforms, { uMuseumWindTime: time, uMuseumWind: wind, uMuseumWindPin: pin });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uMuseumWindTime, uMuseumWind; uniform vec2 uMuseumWindPin;')
        .replace('#include <skinning_vertex>', `#include <skinning_vertex>
          float pinMask = clamp((position.${axis} - uMuseumWindPin.x) * uMuseumWindPin.y, 0.0, 1.0);
          ${kind === 'cloth' ? `
            float clothWave = sin(position.${axis} * 42.0 - uMuseumWindTime * (4.0 + 8.0 * uMuseumWind) + position.${across} * 18.0);
            transformed.${across} += clothWave * pinMask * pinMask * 0.0022 * uMuseumWind;
            transformed.y += cos(position.${axis} * 35.0 - uMuseumWindTime * 3.5) * pinMask * 0.0007 * uMuseumWind;
          ` : `
            float sway = sin(uMuseumWindTime * 2.7 + position.x * 26.0);
            transformed.${across} += sway * pinMask * pinMask * 0.0027 * uMuseumWind;
            transformed.x += sin(uMuseumWindTime * 1.8 + position.z * 34.0) * pinMask * 0.0012 * uMuseumWind;
          `}`);
    });
    return material;
  }
  const replacement = replaceMaterials(mesh, source => bind(cloneMaterial(source)), false);
  const oldDepth = mesh.customDepthMaterial, oldDistance = mesh.customDistanceMaterial;
  const depth = mesh.castShadow ? bind(oldDepth ? cloneMaterial(oldDepth) : new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })) : undefined;
  const distance = mesh.castShadow ? bind(oldDistance ? cloneMaterial(oldDistance) : new T.MeshDistanceMaterial()) : undefined;
  if (depth) mesh.customDepthMaterial = depth;
  if (distance) mesh.customDistanceMaterial = distance;
  let strength = 1;
  return {
    setWindStrength(value: number) { strength = clamp01(value); },
    tick(dt: number, reduced = false) {
      const previous = wind.value;
      wind.value = reduced ? 0 : strength;
      if (!reduced) time.value += dt;
      return mesh.visible && mesh.castShadow && (previous !== wind.value || wind.value > 0 && dt > 0);
    },
    dispose() {
      replacement.dispose();
      if (depth && mesh.customDepthMaterial === depth) mesh.customDepthMaterial = oldDepth;
      if (distance && mesh.customDistanceMaterial === distance) mesh.customDistanceMaterial = oldDistance;
      depth?.dispose();
      distance?.dispose();
    },
  };
}

export function attachClothFlutter(mesh: Mesh, anchorAxis: Axis = 'x') { return attachWind(mesh, anchorAxis, 'cloth'); }
export function attachFoliageSway(mesh: Mesh, anchorAxis: Axis = 'y') { return attachWind(mesh, anchorAxis, 'foliage'); }

interface SpiritLampOptions {
  unitsPerMetre: number;
  height?: number;
  radius?: number;
  intensity?: number;
}

export class SpiritLampFlame extends T.Group {
  readonly light: InstanceType<typeof T.PointLight>;
  private readonly flame;
  private readonly nominalIntensity: number;
  private intensity = 1;
  private reveal = 1;
  private elapsed = 0;

  constructor({ unitsPerMetre, height = .0105, radius = .0026, intensity = 1 }: SpiritLampOptions) {
    super();
    this.nominalIntensity = .00016 * unitsPerMetre ** 2;
    const shape = Array.from({ length: 29 }, (_, i) => {
      const h = i / 28;
      const body = i > 0 && i < 28 ? Math.sin(Math.PI * h ** .63) ** 1.12 * (1 - .22 * h) : 0;
      return new T.Vector2(radius * body, height * h);
    });
    const geometry = new T.LatheGeometry(shape, 32);
    const material = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uEnergy: { value: 1 } },
      vertexShader: `
        varying float vHeight;
        varying vec3 vFlameNormal, vFlameEye;
        void main() {
          vHeight = uv.y;
          vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
          vFlameNormal = normalMatrix * normal;
          vFlameEye = -viewPosition.xyz;
          gl_Position = projectionMatrix * viewPosition;
        }`,
      fragmentShader: `
        varying float vHeight;
        varying vec3 vFlameNormal, vFlameEye;
        uniform float uEnergy;
        void main() {
          float facing = clamp(dot(normalize(vFlameNormal), normalize(vFlameEye)), 0.0, 1.0);
          float body = smoothstep(0.08, 0.92, facing);
          float tip = smoothstep(0.22, 1.0, vHeight);
          vec3 rim = mix(vec3(1.8, 0.65, 0.19), vec3(1.05, 0.22, 0.04), tip);
          vec3 core = mix(vec3(2.6, 2.05, 1.42), vec3(1.8, 0.63, 0.16), tip);
          float alpha = mix(0.28, 1.0, body) * (1.0 - smoothstep(0.72, 1.0, vHeight));
          gl_FragColor = vec4(mix(rim, core, body), uEnergy * alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.flame = new T.Mesh(geometry, material);
    this.flame.raycast = () => {};
    this.flame.renderOrder = 1;
    this.light = new T.PointLight('#ff9b42', 0, .14 * unitsPerMetre, 2);
    this.light.position.y = height * .55;
    this.light.layers.set(INSTRUMENT_LIGHT_LAYER);
    // Three collects lights per camera. The mounted instrument's material pass
    // reads this light directly so the page and desk receive no orange cast.
    this.light.visible = false;
    this.add(this.flame, this.light);
    this.setIntensity(intensity);
  }

  setIntensity(value: number) { this.intensity = clamp01(value); }
  setReveal(value: number) { this.reveal = clamp01(value); }

  tick(dt: number, reduced = false) {
    if (!reduced) this.elapsed += dt;
    const flicker = AmbientLife.lampFlicker(this.elapsed, reduced);
    const power = this.intensity * this.reveal;
    this.flame.visible = power > 0;
    this.flame.scale.y = (.55 + .45 * this.intensity) * flicker;
    this.flame.material.uniforms.uEnergy.value = power * flicker;
    this.light.intensity = this.nominalIntensity * power * flicker;
  }

  dispose() {
    this.removeFromParent();
    this.light.dispose();
    this.flame.geometry.dispose();
    this.flame.material.dispose();
  }
}

export function bindSpiritLampLights(root: Object3D, flames: readonly SpiritLampFlame[]) {
  if (!flames.length) return { materials: [], update() {}, dispose() {} };
  const emitters = flames.map(() => new T.Vector4());
  const position = new T.Vector3();
  const originUniform = { value: emitters };
  const colorUniform = { value: flames[0].light.color };
  const rangeUniform = { value: flames[0].light.distance };
  const replacement = replaceMaterials(root, source => {
    if (!('isMeshStandardMaterial' in source)) return source;
    const material = cloneMaterial(source);
    addShaderHook(material, `:museum-lamp-${flames.length}`, shader => {
      Object.assign(shader.uniforms, { uMuseumLamps: originUniform, uMuseumLampColor: colorUniform, uMuseumLampRange: rangeUniform });
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform vec4 uMuseumLamps[${flames.length}];
          uniform vec3 uMuseumLampColor;
          uniform float uMuseumLampRange;`)
        .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
          for (int lamp = 0; lamp < ${flames.length}; lamp++) {
            vec3 toLamp = (viewMatrix * vec4(uMuseumLamps[lamp].xyz, 1.0)).xyz - geometryPosition;
            float lampDistance = max(length(toLamp), 0.2);
            IncidentLight warm;
            warm.direction = toLamp / lampDistance;
            warm.color = uMuseumLampColor * uMuseumLamps[lamp].w * getDistanceAttenuation(lampDistance, uMuseumLampRange, 2.0);
            warm.visible = uMuseumLamps[lamp].w > 0.0;
            RE_Direct(warm, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
          }`);
    });
    return material;
  }, true);
  return {
    materials: replacement.materials,
    update() {
      flames.forEach(({ light }, i) => {
        light.getWorldPosition(position);
        emitters[i].set(position.x, position.y, position.z, light.intensity);
      });
    },
    dispose: replacement.dispose,
  };
}

/** Three.js material clipping in a local exhibit frame, including shadow cuts. */
export class CutawayClipPlane {
  private readonly world = new T.Plane();
  private readonly local: Plane;
  private readonly bindings: { material: Material; previous: Plane[] | null; active: Plane[]; clipShadows: boolean }[] = [];
  private readonly replacement: ReturnType<typeof replaceMaterials>;

  constructor(root: Object3D, localPlane: Plane, private readonly frame = root) {
    this.local = localPlane.clone().normalize();
    this.replacement = replaceMaterials(root, source => {
      const material = cloneMaterial(source);
      const previous = material.clippingPlanes;
      this.bindings.push({ material, previous, active: [...(previous ?? []), this.world], clipShadows: material.clipShadows });
      return material;
    }, true);
    this.update();
    this.setEnabled(true);
  }

  setEnabled(enabled: boolean) {
    for (const { material, previous, active, clipShadows } of this.bindings) {
      material.clippingPlanes = enabled ? active : previous;
      material.clipShadows = enabled || clipShadows;
    }
  }

  setPlane(localPlane: Plane) { this.local.copy(localPlane).normalize(); this.update(); }

  update() {
    this.frame.updateWorldMatrix(true, false);
    this.world.copy(this.local).applyMatrix4(this.frame.matrixWorld);
  }

  dispose() { this.replacement.dispose(); }
}
