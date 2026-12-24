import { THREE as T } from './reference/engine.js';
import spec from './assets/tide-instrument.json';
import { tideDrive } from './textbook-tide-model';
import { getWaterTextures } from './textbook-museum-materials';
import type { loadMuseumExhibit } from './textbook-museum-mount';
import type { ModelInputChange } from './textbook-model-input';
import { AmbientLife, SpringAngle } from './textbook-museum-kinematics';
import { museumFocus, museumPartHover, RotaryCrankControl } from './textbook-museum-interaction';
import { playWaterDrop } from './textbook-foley';

export interface MuseumHoverHit {
  partId: string;
  label: string;
  cursor: 'grab' | 'grabbing' | 'pointer' | 'zoom-in';
  worldPoint: InstanceType<typeof T.Vector3>;
  /** The mesh or assembly whose materials should receive the hover glow. */
  part?: InstanceType<typeof T.Object3D>;
}

export interface MuseumFocusTarget {
  target: string;
  label: string;
  bounds: InstanceType<typeof T.Box3> | (() => InstanceType<typeof T.Box3>);
  direction?: InstanceType<typeof T.Vector3>;
  part?: InstanceType<typeof T.Object3D>;
  showInMenu?: boolean;
  onEnter?: () => void;
  onLeave?: () => void;
}

export interface MuseumPointerResult extends Partial<Pick<ModelInputChange, 'phase' | 'selection' | 'keepPhase' | 'commit' | 'foleyHandled' | 'replay' | 'preservePlayback'>> {
  toggleMechanism?: boolean;
  focusTarget?: string;
}

type MuseumRay = InstanceType<typeof T.Raycaster>;

export interface MuseumController {
  readonly exhibitBounds: any;
  readonly mechanismBounds?: any;
  readonly focusTargets?: readonly MuseumFocusTarget[];
  setState(phase: number, selection: number): void;
  setUnfold?(unfoldProgress: number): void;
  tick?(dt: number, reduced: boolean): MuseumPointerResult | null | void;
  isSettled?(): boolean;
  onPointerHover?(raycaster: MuseumRay): MuseumHoverHit | null;
  onPointerDown?(raycaster: MuseumRay, reduced?: boolean): boolean;
  onPointerMove?(raycaster: MuseumRay, reduced?: boolean): MuseumPointerResult | null;
  onPointerUp?(raycaster: MuseumRay, moved: boolean, reduced?: boolean): MuseumPointerResult | null;
  onPointerCancel?(reduced: boolean): void;
  defaultDirection?(view: 'book' | 'detail', mechanism: boolean): any;
  dispose?(): void;
}

export function bindTideInstrument(model: Awaited<ReturnType<typeof loadMuseumExhibit>>) {
  function part(name: string) {
    const object = model.scene.getObjectByName('TIDE_' + name);
    if (!object) throw Error('Missing tide instrument part ' + name);
    return object;
  }
  const crank = part('Crank'), cam = part('Cam'), rod = part('Rod'), water = part('WaterSurface');
  const boat = part('Boat'), pointer = part('Pointer'), dial = part('DialFace'), grip = part('Grip');
  const gears = ['Bevel_H', 'Bevel_V', 'SpurInput', 'SpurOutput'].map(part);
  const rest = gears.map(g => g.quaternion.clone()), x = new T.Vector3(1, 0, 0), z = new T.Vector3(0, 0, 1);
  const ratio = gears[2].userData.teeth / gears[3].userData.teeth, q = new T.Quaternion();
  const mechanismBounds = new T.Box3();
  for (const p of [dial, crank, cam, rod, ...gears]) mechanismBounds.expandByObject(p);
  const exhibitBounds = new T.Box3().setFromObject(model.group);
  const restRodY = rod.position.y;
  const drive = new RotaryCrankControl({
    part: crank, partId: 'crank', label: '木柄曲柄 · 拖动旋转', axis: 'x', planeOffset: grip.position.x,
    turnsPerPhase: spec.maxTurns, teethPerTurn: spec.spur.teeth[0],
  });
  const needle = new SpringAngle(pointer.rotation.z, { omega: 24, zeta: .85 });
  const staff = model.scene.getObjectByName('Tide_staff');
  const gearFocus = museumFocus('gear-train', '齿轮与凸轮箱', [crank, cam, rod, ...gears], new T.Vector3(1.25, .65, 1));
  const boatFocus = museumFocus('boat-and-staff', '潮尺与小舟', staff ? [boat, staff] : [boat], new T.Vector3(.12, .66, 1));

  const hullFrame = { value: new T.Matrix4() };
  const waterYUniform = { value: spec.baseWaterY };
  const waterTime = { value: 0 };
  const waterTex = getWaterTextures();
  const volume = water.children[0] as InstanceType<typeof T.Mesh>;
  const liquid = volume.material as InstanceType<typeof T.MeshPhysicalMaterial>;
  const tank = spec.tank;
  const beach = spec.beach;

  liquid.onBeforeCompile = shader => {
    shader.uniforms.uHullFrame = hullFrame;
    shader.uniforms.uWaterY = waterYUniform;
    shader.uniforms.uTime = waterTime;
    shader.uniforms.uWaterNormal = waterTex.normal;
    shader.uniforms.uFoamNoise = waterTex.foam;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>',
        '#include <common>\n uniform mat4 uHullFrame; varying vec3 vHull; varying vec2 vTankXZ; varying float vWaterTop;')
      .replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vHull=(uHullFrame*vec4(position,1.)).xyz; vTankXZ=position.xz; vWaterTop=step(0.65, normal.y);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>',
        `#include <common>
         varying vec3 vHull; varying vec2 vTankXZ; varying float vWaterTop;
         uniform float uWaterY, uTime;
         uniform sampler2D uWaterNormal, uFoamNoise;`)
      .replace('#include <color_fragment>',
        `#include <color_fragment>
         float beachBend = ${beach.bend.toFixed(6)} * (sin(vTankXZ.y * 74.0) + 0.34 * sin(vTankXZ.y * 177.0 + 0.6));
         float sandH = ${(tank.floor + 0.0006).toFixed(6)} + ${beach.slope.toFixed(6)} * max(0.0, vTankXZ.x - ${beach.toe.toFixed(6)} + beachBend);
         float waterDepth = uWaterY - sandH;
         vec2 fUvA = vTankXZ * 38.0 + vec2(uTime * 0.012, -uTime * 0.006);
         vec2 fUvB = vTankXZ * 84.0 + vec2(-uTime * 0.009, uTime * 0.011);
         float foamPattern = texture2D(uFoamNoise, fUvA).r * 0.65 + texture2D(uFoamNoise, fUvB).g * 0.35;
         float shoreBand = (1.0 - smoothstep(0.0005, 0.0055, max(0.0, waterDepth))) * smoothstep(-0.0014, 0.0002, waterDepth);
         float shoreFoam = smoothstep(0.38, 0.68, foamPattern + 0.22 * shoreBand) * shoreBand * vWaterTop;
         float boatDist = length(vec2((vHull.x) / ${(spec.boat.beam * 0.65).toFixed(5)}, (vHull.z) / ${(spec.boat.length * 0.56).toFixed(5)}));
         float wakeFoam = (1.0 - smoothstep(0.95, 1.38, boatDist)) * smoothstep(0.46, 0.72, foamPattern) * vWaterTop * smoothstep(0.0005, 0.003, waterDepth);
         float totalFoam = clamp(shoreFoam * 1.15 + wakeFoam * 0.65, 0.0, 0.90);
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96, 0.98, 0.97), totalFoam);
         vec2 tankEdge = min(vTankXZ - vec2(${tank.left}, ${tank.back}), vec2(${tank.right}, ${tank.front}) - vTankXZ);
         float meniscus = (1.0 - smoothstep(0.0, 0.0014, max(0.0, min(tankEdge.x, tankEdge.y)))) * vWaterTop;
         diffuseColor.rgb += vec3(0.06, 0.10, 0.10) * meniscus;`)
      .replace('#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.42, totalFoam);')
      .replace('#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         if (vWaterTop > 0.5) {
           vec2 rUvA = vTankXZ * 18.0 + vec2(uTime * 0.020, -uTime * 0.013);
           vec2 rUvB = vTankXZ * 31.0 + vec2(-uTime * 0.016, uTime * 0.022);
           vec3 wNa = texture2D(uWaterNormal, rUvA).xyz * 2.0 - 1.0;
           vec3 wNb = texture2D(uWaterNormal, rUvB).xyz * 2.0 - 1.0;
           normal = normalize(normal + vec3((wNa.x + wNb.x) * 0.24, 0.0, (wNa.y + wNb.y) * 0.24));
         }`)
      .replace('#include <transmission_fragment>', T.ShaderChunk.transmission_fragment.replace(
        'material.thickness = thickness;',
        `vec2 edge=min(vTankXZ-vec2(${tank.left},${tank.back}),vec2(${tank.right},${tank.front})-vTankXZ);
         material.thickness=min(thickness,max(0.,min(edge.x,edge.y)));`))
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float station=.5-vHull.z/${spec.boat.length};
        if(station>0. && station<1.){
          float rise=.00135*pow(abs(2.*station-1.),3.);
          float innerWidth=mix(.14,.87,clamp((vHull.y-rise-.00048)/.00220,0.,1.));
          float beam=.5*${spec.boat.beam}*pow(max(.025,sin(station*3.14159265)),.71);
          if(vHull.y>rise+.00048 && abs(vHull.x)<innerWidth*beam)discard;
        }`);
  };
  liquid.customProgramCacheKey = () => 'museum-coastal-water-v2';
  liquid.needsUpdate = true;

  let turns = 0;
  let elapsed = 0;
  let reading = tideDrive(0);
  let pendingSplash = false;
  let floating = true;

  function updateBoat(reduced: boolean) {
    const support = boat.userData.sandMinY;
    const waterline = reading.waterY - spec.boat.draft;
    const amplitude = T.MathUtils.clamp((waterline - support) / .002, 0, 1);
    boat.position.y = Math.max(support, waterline + amplitude * AmbientLife.buoyancy(elapsed, 2.4, .00022, reduced));
    boat.rotation.x = amplitude * (.027 * Math.sin(reading.angle * 2) + AmbientLife.buoyancy(elapsed, 2.1, .012, reduced));
    boat.rotation.z = amplitude * AmbientLife.buoyancy(elapsed + .4, 1.6, .011, reduced);
    volume.updateWorldMatrix(true, false);
    boat.updateWorldMatrix(true, false);
    hullFrame.value.copy(boat.matrixWorld).invert().multiply(volume.matrixWorld);
  }

  function setTurns(value: number) {
    const state = reading = tideDrive(value);
    turns = state.turns;
    drive.setPhase(turns / spec.maxTurns);
    crank.rotation.x = cam.rotation.x = state.angle;
    const outputAngle = -state.angle * ratio;
    needle.target = outputAngle;
    gears.forEach((g, i) => g.quaternion.copy(rest[i]).premultiply(
      q.setFromAxisAngle(i === 0 ? x : z, i === 3 ? outputAngle : state.angle)));
    rod.position.y = restRodY + state.waterY - spec.baseWaterY;
    water.position.y = state.waterY;
    water.scale.y = (state.waterY - spec.tank.floor) / (spec.baseWaterY - spec.tank.floor);
    waterYUniform.value = state.waterY;
    const afloat = state.waterY - spec.boat.draft > boat.userData.sandMinY;
    pendingSplash ||= floating !== afloat;
    floating = afloat;
    model.setWaterLevel(state.waterY);
  }

  function angleAt(ray: InstanceType<typeof T.Ray>) {
    const local = ray.clone().applyMatrix4(crank.parent!.matrixWorld.clone().invert());
    const planeX = crank.position.x + grip.position.x;
    if (Math.abs(local.direction.x) < 1e-6) return null;
    const t = (planeX - local.origin.x) / local.direction.x;
    if (t < 0) return null;
    const point = local.at(t, new T.Vector3()).sub(crank.position);
    return Math.atan2(-point.z, -point.y);
  }

  const controller: MuseumController & {
    crank: any; dial: any; setTurns: (v: number) => void; angleAt: (ray: any) => number | null; readonly turns: number;
  } = {
    crank,
    dial,
    mechanismBounds,
    exhibitBounds,
    focusTargets: [
      gearFocus, boatFocus,
      {
        target: 'shoreline', label: '潮间滩涂前缘', direction: new T.Vector3(.05, 1.1, 1),
        bounds() {
          const x = beach.toe + (reading.waterY - tank.floor) / beach.slope;
          model.metricRoot.updateWorldMatrix(true, false);
          return new T.Box3(new T.Vector3(x - .022, tank.floor, tank.back + .008),
            new T.Vector3(x + .022, reading.waterY + .011, tank.front - .008))
            .applyMatrix4(model.metricRoot.matrixWorld);
        },
      },
    ],
    setTurns,
    angleAt,
    get turns() { return turns; },
    setState(phase: number) {
      setTurns(phase * spec.maxTurns);
    },
    tick(dt: number, reduced: boolean) {
      if (!reduced) elapsed += Math.min(.05, Math.max(0, dt));
      waterTime.value = reduced ? 0 : elapsed;
      model.setWaterTime(waterTime.value);
      needle.step(dt, reduced);
      pointer.rotation.z = needle.value;
      updateBoat(reduced);
      if (pendingSplash) { playWaterDrop(reduced); pendingSplash = false; }
      return drive.tick(dt, reduced);
    },
    isSettled() { return drive.isSettled() && needle.settled; },
    onPointerHover(raycaster) {
      return drive.onPointerHover(raycaster) ?? museumPartHover(raycaster, [
        { part: dial, partId: 'dial', label: '潮位表盘 · 查看齿轮', cursor: 'zoom-in' },
      ]);
    },
    onPointerDown: raycaster => drive.onPointerDown(raycaster),
    onPointerMove: (raycaster, reduced) => drive.onPointerMove(raycaster, reduced),
    onPointerCancel: () => drive.onPointerCancel(),
    onPointerUp(raycaster, moved, reduced) {
      const drag = drive.onPointerUp(raycaster, moved, reduced);
      if (drag) return drag;
      if (!moved && raycaster.intersectObject(dial, true).length) {
        return { focusTarget: gearFocus.target };
      }
      return null;
    },
    defaultDirection(view: 'book' | 'detail', mechanism: boolean) {
      if (mechanism) return new T.Vector3(1.25, .98, 1);
      return new T.Vector3(.42, view === 'book' ? 1.48 : 1.02, 1);
    },
  };
  return controller;
}
