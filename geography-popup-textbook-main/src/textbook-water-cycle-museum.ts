import { THREE as T } from './reference/engine.js';
import waterSpec from './assets/water-cycle-instrument.json';
import { evaluateWaterCycle, WATER_CYCLE_NAMES, type WaterCycleLeg, type WaterCyclePoint } from './textbook-water-cycle-model';
import { LinearSliderControl, MuseumPhaseControls, museumFocus, museumPartHover, pickMuseumPart, RotaryCrankControl } from './textbook-museum-interaction';
import { AmbientLife, SpringScalar, StagedUnfold } from './textbook-museum-kinematics';
import { FlowRibbonMesh, VapourPlume, VfxDisposables } from './textbook-museum-vfx';
import type { MuseumController } from './textbook-tide-instrument';
import type { loadMuseumExhibit } from './textbook-museum-mount';
import type { BufferGeometry, Mesh, MeshStandardMaterial } from 'three';

const ribbonStyle: Record<WaterCycleLeg['kind'], { width: number; start: string; end: string; speed: number }> = {
  evaporation: { width: .0023, start: '#168e94', end: '#4da6b0', speed: 1.31 },
  transpiration: { width: .0017, start: '#a1c798', end: '#c2e0d1', speed: 1.18 },
  'vapor-transport': { width: .0027, start: '#46bdc9', end: '#68b8c6', speed: 1.65 },
  condensation: { width: .0016, start: '#dae8db', end: '#bfdfda', speed: .74 },
  precipitation: { width: .0014, start: '#badbd7', end: '#70bfd5', speed: 1.89 },
  'surface-return': { width: .0021, start: '#9adce1', end: '#63bdd2', speed: 1.42 },
  'subsurface-return': { width: .0016, start: '#d3ad74', end: '#b7b88d', speed: .83 },
  'land-storage': { width: .0014, start: '#84c9ce', end: '#a2c393', speed: .77 },
  'sea-storage': { width: .0015, start: '#89c8c7', end: '#77c7d4', speed: .66 },
};

export function bindWaterCycleInstrument(model: Awaited<ReturnType<typeof loadMuseumExhibit>>): MuseumController {
  function part(name: string) {
    const object = model.scene.getObjectByName('WATER_' + name);
    if (!object) throw Error('Missing water cycle instrument part ' + name);
    return object;
  }

  const crank = part('Crank'), gear = part('Gear'), dial = part('Dial'), pointer = part('DialPointer');
  const cursor = part('Cursor'), land = part('LandCloud'), sea = part('SeaCloud');
  const keys = WATER_CYCLE_NAMES.map((label, i) => {
    const key = part(`Key_${i}`);
    return { part: key, partId: `cycle-${i}`, label, selection: i, home: key.position.y };
  });
  const tips = [...keys,
    { part: land, partId: 'land-cloud', label: '陆云 · 选择陆地内循环', selection: 1 },
    { part: sea, partId: 'sea-cloud', label: '海云 · 选择海上内循环', selection: 2 },
  ];
  const M = waterSpec.model;
  const track = waterSpec.track;
  const point = ([x, y, z]: WaterCyclePoint) => new T.Vector3(
    M.originX + (x - 50) * M.scaleX, M.yBase + y * M.scaleY, M.originZ + (z - 29) * M.scaleZ,
  );
  const exhibitBounds = new T.Box3().setFromObject(model.group);
  const mechanismBounds = new T.Box3().setFromObject(crank).expandByObject(gear).expandByObject(cursor).expandByObject(dial);
  const drive = new MuseumPhaseControls(new RotaryCrankControl({
    part: crank, partId: 'crank', label: '摇柄 · 跟踪示踪进度', axis: 'x', planeOffset: -.010,
    direction: -1, turnsPerPhase: waterSpec.crankTurns,
  }), new LinearSliderControl({
    part: cursor, partId: 'water-cursor', label: '水循环游标 · 水平拖动', frame: model.metricRoot,
    start: new T.Vector3(track.xMin, cursor.position.y, cursor.position.z),
    end: new T.Vector3(track.xMax, cursor.position.y, cursor.position.z),
  }));

  const scope = new VfxDisposables();
  const effects = new T.Group();
  effects.name = 'WATER_CycleEffects';
  model.metricRoot.add(effects);
  const cycles = [0, 1, 2].map(i => evaluateWaterCycle(0, i));
  const precipitation = cycles.map(cycle => cycle.samples.map(sample => {
    const leg = sample.route.find(leg => leg.kind === 'precipitation')!;
    return { leg, top: point(leg.points[0]), bottom: point(leg.points[leg.points.length - 1]) };
  }));
  // Each cue belongs to a specific sampled route. Arrowheads remain
  // directional while paused, even when the flow shader has stopped.
  const arrowGeometry=scope.add(new T.ConeGeometry(.00192,.0046,8));
  const arrowAxis=new T.Vector3(0,1,0);
  const bands = cycles.map((cycle, index) => {
    const shared = new Set<WaterCycleLeg['kind']>();
    return (index === 2 ? [1] : [1, 4]).flatMap(sample => cycle.samples[sample].route.flatMap(leg => {
      // Ocean-to-land tracks share their upper leg and split at the catchment.
      if (index === 0 && shared.has(leg.kind)) return [];
      shared.add(leg.kind);
      const points = leg.points.map(point);
      if (points[0].distanceToSquared(points[points.length - 1]) < 1e-9) return [];
      if (leg.kind === 'vapor-transport') {
        const crest = points[0].clone().lerp(points[1], .48);
        crest.y += .0031;
        points.splice(1, 0, crest);
      }
      const style = ribbonStyle[leg.kind];
      const line = scope.add(new FlowRibbonMesh(points, {
        width: style.width*1.28, colorStart: style.start, colorEnd: style.end, opacity: 0, speed: style.speed,
        normal: new T.Vector3(0, leg.kind === 'surface-return' ? 1 : 0, leg.kind === 'surface-return' ? 0 : 1),
        repeat: leg.kind === 'condensation' ? 2 : 5,
      }));
      line.name = `WATER_Route_${index}_${leg.kind}_${sample}`;
      effects.add(line);
      const upward=leg.kind==='evaporation'||leg.kind==='transpiration';
      const returning=leg.kind==='surface-return';
      const show=upward||returning||leg.kind==='vapor-transport'||leg.kind==='precipitation';
      const arrows:Mesh<BufferGeometry,MeshStandardMaterial>[]=[];
      if(show){
        const guide=new T.CatmullRomCurve3(points);
        const color=upward?'#eb9331':leg.kind==='vapor-transport'?'#258b8b':'#1773ab';
        const mat=scope.add(new T.MeshStandardMaterial({color,roughness:.29,metalness:.33,transparent:true,depthWrite:false}));
        for(const t of (guide.getLength()>.048?[.32,.67]:[.55])){
          const tip=new T.Mesh(arrowGeometry,mat);
          tip.position.copy(guide.getPointAt(t));
          if(returning)tip.position.y+=.0012;
          tip.quaternion.setFromUnitVectors(arrowAxis,guide.getTangentAt(t));
          tip.renderOrder=2;tip.raycast=()=>{};
          arrows.push(tip);effects.add(tip);
        }
      }
      return [{ leg, line, arrows }];
    }));
  });
  const weight = cycles.map((_, i) => new SpringScalar(i === 0 ? 1 : 0, { omega: 12, zeta: 1 }));
  const vapour = [cycles[0].samples[1], cycles[1].samples[1], cycles[1].samples[4]].map((sample, i) => {
    const leg = sample.route[0];
    const start = point(leg.points[0]), end = point(leg.points[1]);
    const mist = scope.add(new VapourPlume({
      origin: start, height: (end.y - start.y) * .80, count: 20, size: .0051, spread: .0035,
      color: i === 2 ? '#bcd6bc' : '#dce9d9', speed: .35, intensity: 0,
    }));
    mist.name = `WATER_Evaporation_${i}`;
    effects.add(mist);
    return mist;
  });
  const clouds = [land, sea].map((cloud, i) => {
    const lobes = cloud.children.filter(node => (node as Mesh).isMesh).map(node => {
      const mesh = node as Mesh<BufferGeometry, MeshStandardMaterial>;
      const original = mesh.material;
      const material = scope.add(original.clone());
      material.onBeforeCompile = original.onBeforeCompile;
      material.customProgramCacheKey = original.customProgramCacheKey.bind(original);
      material.transparent = true;
      material.depthWrite = false;
      mesh.material = material;
      mesh.castShadow = false;
      scope.add({ dispose() { mesh.material = original; } });
      return { mesh, material, home: mesh.position.clone(), scale: mesh.scale.clone() };
    });
    const mist = scope.add(new VapourPlume({
      height: .0028, spread: .0066, size: .008, count: 15, speed: .16, color: '#e0ece6', intensity: 0,
    }));
    mist.name = `WATER_CloudMist_${i}`;
    mist.position.copy(cloud.position);
    mist.position.y -= .003;
    effects.add(mist);
    return { cloud, lobes, mist, presence: new SpringScalar(0, { omega: 14, zeta: 1 }) };
  });

  const rain = scope.add(new T.InstancedMesh(
    scope.add(new T.CylinderGeometry(.00010, .00026, .0022, 5)),
    scope.add(new T.MeshBasicMaterial({ color: '#addef0', transparent: true, opacity: 0, depthWrite: false })),
    24,
  ));
  rain.name = 'WATER_RainCurtain';
  rain.frustumCulled = false;
  rain.instanceMatrix.setUsage(T.DynamicDrawUsage);
  rain.renderOrder = 1;
  effects.add(rain);
  const dummy = new T.Object3D();

  const liquidShape = scope.add(new T.SphereGeometry(.00105, 12, 8));
  const vapourShape = scope.add(new T.OctahedronGeometry(.00125, 0));
  const dropShape = scope.add(new T.LatheGeometry([
    new T.Vector2(0, -.00125), new T.Vector2(.00068, -.00086),
    new T.Vector2(.00072, -.00028), new T.Vector2(.00043, .00033), new T.Vector2(0, .00170),
  ], 10));
  const markers = cycles[0].samples.map((_, i) => {
    const color = i === 0 ? '#eda124' : i === 3 ? '#ce6631' : '#219ac8';
    const mat = scope.add(new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .23, roughness: .33, metalness: .16 }));
    return [liquidShape, vapourShape, dropShape].map((shape, form) => {
      const mesh = new T.Mesh(shape, mat);
      mesh.name = `WATER_Marker_${i}_${['liquid', 'vapor', 'rain'][form]}`;
      mesh.renderOrder = 3;
      effects.add(mesh);
      return mesh;
    });
  });

  const region = (target: string, label: string, min: WaterCyclePoint, max: WaterCyclePoint, tilt: number) => ({
    target, label, direction: new T.Vector3(.08, tilt, 1),
    bounds() {
      model.metricRoot.updateWorldMatrix(true, false);
      return new T.Box3(point(min), point(max)).applyMatrix4(model.metricRoot.matrixWorld);
    },
  });
  const focusTargets = [
    { target: 'overview', label: '海陆间全流域', bounds: exhibitBounds },
    region('ocean-source', '海洋蒸发水汽输送端', [61, 8, 19], [98, 60, 52], .42),
    region('catchment', '陆地下渗与径流归海口', [26, 4, 22], [83, 25, 53], .58),
    museumFocus('drive', '水循环示踪尺与摇柄', [crank, gear, cursor, dial], new T.Vector3(-.24, .53, 1)),
  ];
  let state = cycles[0];
  let lastPhase = -1;
  let lastSelection = -1;
  let seconds = 0;
  let reveal = 1;

  function setState(phase: number, selection: number) {
    if (phase === lastPhase && selection === lastSelection) return;
    state = evaluateWaterCycle(phase, selection);
    lastPhase = state.phase;
    lastSelection = state.selection;
    drive.setPhase(state.phase);
    const theta = state.phase * waterSpec.crankTurns * Math.PI * 2;
    crank.rotation.x = -theta;
    gear.rotation.z = theta * .72;
    pointer.rotation.y = -(state.phase - .5) * 1.36 * Math.PI;
    cursor.position.x = T.MathUtils.lerp(track.xMin, track.xMax, state.phase);
    keys.forEach(key => { key.part.position.y = key.home - (key.selection === state.selection ? .0014 : 0); });
    state.samples.forEach((sample, i) => {
      const pos = point(sample.position);
      const form = sample.medium === 'vapor' ? 1 : sample.medium === 'rain' ? 2 : 0;
      markers[i].forEach((mesh, j) => {
        mesh.visible = j === form;
        if (!mesh.visible) return;
        mesh.position.copy(pos);
        mesh.scale.setScalar(i === 0 || i === 3 ? 1.4 : 1.16);
      });
    });
  }
  setState(0, 0);

  return {
    exhibitBounds, mechanismBounds, focusTargets, setState,
    setUnfold(progress) { reveal = StagedUnfold.sample(progress).effects; },
    tick(dt, reduced) {
      if (!reduced) seconds += dt;
      const time = reduced ? 0 : seconds;
      weight.forEach((spring, index) => {
        spring.target = index === state.selection ? 1 : 0;
        spring.step(dt, reduced);
        for (const { leg, line, arrows } of bands[index]) {
          const progress = T.MathUtils.clamp((state.phase - leg.start) / (leg.end - leg.start), 0, 1);
          const inView = state.phase >= leg.start && state.phase <= leg.end && state.phase < 1;
          const opacity = reveal * spring.value * (inView ? .95 : progress > 0 ? .53 : .28);
          for(const tip of arrows){
            tip.visible=opacity>.02 && (inView || progress>0);
            tip.material.opacity=inView?opacity:opacity*.97;
            tip.scale.setScalar(inView?1.18:.84);
          }
          line.visible = opacity > .01;
          line.setOpacity(opacity);
          line.setReveal(inView && arrows.length===0 ? Math.max(.11, progress) : 1);
          line.tick(inView && spring.value > .06 ? dt : 0, reduced);
        }
      });
      const risingLeg = state.samples[1].route[0];
      const rise = state.phase / risingLeg.end;
      const lift = T.MathUtils.smoothstep(rise, 0, .22) * (1 - T.MathUtils.smoothstep(rise, .84, 1.23));
      vapour.forEach((mist, i) => {
        const intensity = reveal * lift * (i === 0 ? weight[0].value + weight[2].value : weight[1].value);
        mist.visible = intensity > .015;
        mist.setIntensity(intensity);
        mist.tick(dt, reduced);
      });
      clouds.forEach(({ cloud, lobes, presence, mist }, i) => {
        presence.target = i === 0 ? state.cloud.land : state.cloud.sea;
        presence.step(dt, reduced);
        cloud.scale.setScalar(.70 + .30 * presence.value);
        for (const [j, { mesh, material, home, scale }] of lobes.entries()) {
          mesh.position.copy(home);
          mesh.position.y += presence.value * AmbientLife.buoyancy(time + j * .44, 2.05, .00052, reduced);
          mesh.scale.copy(scale).multiplyScalar(1 + presence.value * AmbientLife.windFlutter(time + j, .30, reduced));
          material.opacity = .30 + .70 * presence.value;
        }
        mist.setIntensity(presence.value * reveal);
        mist.visible = presence.value * reveal > .04;
        mist.tick(dt, reduced);
      });
      const lanes = precipitation[state.selection];
      const rainLeg = lanes[0].leg;
      const raining = (state.phase - rainLeg.start) / (rainLeg.end - rainLeg.start);
      const rainStrength = T.MathUtils.smoothstep(raining, 0, .22) * (1 - T.MathUtils.smoothstep(raining, .72, 1)) * reveal;
      rain.visible = rainStrength > .012;
      if (rain.visible) {
        rain.material.opacity = .55 * rainStrength;
        for (let i = 0; i < rain.count; i++) {
          const { top, bottom } = lanes[i % lanes.length];
          const travel = ((i + .5) * .618 + time * (1.2 + i % 4 * .14)) % 1;
          dummy.position.copy(top).lerp(bottom, .04 + .90 * travel);
          dummy.position.x += .0008 * Math.sin(i * 2.8);
          dummy.position.z += .0012 * Math.cos(i * 2.2);
          dummy.scale.set(1, .61 + .60 * travel, 1);
          dummy.updateMatrix();
          rain.setMatrixAt(i, dummy.matrix);
        }
        rain.instanceMatrix.needsUpdate = true;
      }
      return drive.tick(dt, reduced);
    },
    isSettled: () => drive.isSettled(),
    onPointerHover: ray => drive.onPointerHover(ray) ?? museumPartHover(ray, tips),
    onPointerDown: ray => drive.onPointerDown(ray),
    onPointerMove: (ray, reduced) => drive.onPointerMove(ray, reduced),
    onPointerUp(ray, moved, reduced) {
      const result = drive.onPointerUp(ray, moved, reduced);
      if (result && !moved) return { toggleMechanism: true };
      if (moved) return result;
      const hit = pickMuseumPart(ray, tips)?.tip;
      return hit ? { selection: hit.selection, preservePlayback: true } : null;
    },
    onPointerCancel: () => drive.onPointerCancel(),
    defaultDirection(view, mechanism) {
      return mechanism ? new T.Vector3(-.74, .63, 1) : new T.Vector3(-.13, view === 'book' ? 1.24 : .67, 1.19);
    },
    dispose() { effects.removeFromParent(); scope.dispose(); },
  };
}
