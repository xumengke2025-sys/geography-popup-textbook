import { THREE as T } from './reference/engine.js';
import salinitySpec from './assets/salinity-instrument.json';
import { evaluateSalinity, salinityPortionPoint, SALINITY_MODES, SALINITY_REFERENCE } from './textbook-salinity-model';
import { playValveHiss } from './textbook-foley';
import { LinearSliderControl, MuseumPhaseControls, museumFocus, museumPartHover, pickMuseumPart, RotaryCrankControl } from './textbook-museum-interaction';
import { AmbientLife, SpringScalar, StagedUnfold } from './textbook-museum-kinematics';
import { FlowRibbonMesh, VapourPlume, VfxDisposables } from './textbook-museum-vfx';
import type { MuseumController } from './textbook-tide-instrument';
import type { loadMuseumExhibit } from './textbook-museum-mount';
import type { BufferGeometry, Mesh, MeshPhysicalMaterial } from 'three';

export function bindSalinityInstrument(model: Awaited<ReturnType<typeof loadMuseumExhibit>>): MuseumController {
  function part(name: string) {
    const object = model.scene.getObjectByName('SAL_' + name);
    if (!object) throw Error('Missing salinity instrument part ' + name);
    return object;
  }

  const crank = part('Crank'), gear = part('Gear'), dial = part('Dial'), pointer = part('DialPointer'), cursor = part('Cursor');
  const float = part('Float'), plug = part('Plug');
  const water = part('WaterSurface') as Mesh<BufferGeometry, MeshPhysicalMaterial>;
  const sources = SALINITY_MODES.map((_, i) => part(`Source_${i}`));
  const keys = SALINITY_MODES.map((label, i) => {
    const key = part(`Key_${i}`);
    return { part: key, partId: `trial-${i}`, label, selection: i, home: key.position.y };
  });

  const M = salinitySpec.model;
  const rail = salinitySpec.leadscrew;
  const point = (x: number, y: number, z: number) => new T.Vector3(
    M.originX + (x - 50) * M.scaleX, M.yFloor + (y - 3) * M.scaleY, M.originZ + (z - 39) * M.scaleZ,
  );
  const exhibitBounds = new T.Box3().setFromObject(model.group);
  const mechanismBounds = new T.Box3().setFromObject(crank).expandByObject(gear).expandByObject(cursor).expandByObject(dial);
  const drive = new MuseumPhaseControls(new RotaryCrankControl({
    part: crank, partId: 'crank', label: '摇柄 · 调整实验进度', axis: 'x', planeOffset: .009,
    direction: -1, turnsPerPhase: salinitySpec.crankTurns,
  }), new LinearSliderControl({
    part: cursor, partId: 'salinity-cursor', label: '盐度游标 · 上下拖动', frame: model.metricRoot,
    start: new T.Vector3(rail.x, rail.yMin, rail.z), end: new T.Vector3(rail.x, rail.yMax, rail.z),
  }));
  const focusTargets = [
    { target: 'overview', label: '盐度实验全景', bounds: exhibitBounds },
    museumFocus('hydrometer', '铜浮子与盐度表', [float, dial], new T.Vector3(.15, .39, 1)),
    museumFocus('water-source', '蒸发、降水与河水入口', () => [sources[state.mode], water, ...(state.mode === 2 ? [plug] : [])],
      new T.Vector3(-.14, .48, 1)),
  ];

  const scope = new VfxDisposables();
  const effects = new T.Group();
  effects.name = 'SAL_DynamicParticles';
  model.metricRoot.add(effects);
  const dummy = new T.Object3D();
  const salt = scope.add(new T.InstancedMesh(
    scope.add(new T.IcosahedronGeometry(.00072, 1)),
    scope.add(new T.MeshStandardMaterial({ color: '#efc66e', emissive: '#7e5912', emissiveIntensity: .35, metalness: .45, roughness: .35 })),
    SALINITY_REFERENCE.saltMarks,
  ));
  salt.name = 'SAL_SaltMarks';
  // Marks stand for a fixed dissolved inventory. Keep every mark beneath even the lowest modelled surface.
  const minimumDepth = evaluateSalinity(1, 0).waterLevel;
  for (let i = 0; i < salt.count; i++) {
    dummy.position.copy(point(26 + i % 6 * 10.6, 3 + minimumDepth * (.22 + Math.floor(i / 6) * .20), 56.5 - (i % 3) * 11.5));
    dummy.updateMatrix();
    salt.setMatrixAt(i, dummy.matrix);
  }
  salt.instanceMatrix.needsUpdate = true;
  effects.add(salt);
  const drops = scope.add(new T.InstancedMesh(
    scope.add(new T.LatheGeometry([
      new T.Vector2(0, -.0011), new T.Vector2(.00054, -.00085), new T.Vector2(.00067, -.00034),
      new T.Vector2(.00050, .00029), new T.Vector2(0, .00113),
    ], 10)),
    scope.add(new T.MeshStandardMaterial({ color: '#85cdde', emissive: '#286277', emissiveIntensity: .30, transparent: true, opacity: .82, depthWrite: false, roughness: .20 })),
    SALINITY_REFERENCE.portionCount,
  ));
  drops.name = 'SAL_WaterPortions';
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
  drops.frustumCulled = false;
  drops.renderOrder = 1;
  effects.add(drops);
  const vapour = scope.add(new VapourPlume({ count: 27, size: .0072, height: .029, spread: .010, speed: .37, intensity: 0, color: '#deece2' }));
  vapour.name = 'SAL_EvaporationPlume';
  effects.add(vapour);
  const level = water.geometry.getAttribute('position');
  const surfaceVertices = Array.from({ length: level.count }, (_, i) => i).filter(i => level.getY(i) > M.yFloor + .004);
  const surface = (level: number) => M.yFloor + level * M.scaleY;
  const lipX = salinitySpec.trough.xMin;
  const sill = point(0, 22.6, 0).y;
  const riverEndX = point(30, 0, 42).x, riverEndZ = point(30, 0, 42).z;
  const streamPath = (baseTopY: number) => [
    new T.Vector3(lipX - .027, sill + .0084, -.003), new T.Vector3(lipX - .014, sill + .0053, -.003),
    new T.Vector3(lipX - .0003, sill + .0021, -.003), new T.Vector3(lipX + .005, baseTopY + .0028, -.0024),
    new T.Vector3(riverEndX, baseTopY + .0006, riverEndZ),
  ];
  const stream = scope.add(new FlowRibbonMesh(streamPath(surface(14)), {
    width: .0026, colorStart: '#84c8d7', colorEnd: '#c7f0ee', repeat: 5, speed: 1.8, opacity: 0,
  }));
  stream.name = 'SAL_InletStream';
  effects.add(stream);

  const ballast = new T.Mesh(
    scope.add(new T.LatheGeometry([
      new T.Vector2(0, -.0044), new T.Vector2(.0014, -.00382), new T.Vector2(.0021, -.00245),
      new T.Vector2(.00165, -.00115), new T.Vector2(.0009, .0001), new T.Vector2(0, .0001),
    ], 16)),
    scope.add(new T.MeshStandardMaterial({ color: '#895d32', roughness: .42, metalness: .55 })),
  );
  ballast.renderOrder = -1;
  float.add(ballast);
  float.traverse(object => { object.castShadow = false; });
  const floatY = new SpringScalar(float.position.y, { omega: 19, zeta: .85, epsilon: .00001 });
  const needle = new SpringScalar(pointer.rotation.y, { omega: 19, zeta: .88 });
  const retraction = new SpringScalar(0, { omega: 15, zeta: .86 });
  const plugHome = plug.position.clone();
  let state = evaluateSalinity(0);
  let lastPhase = -1, lastMode = -1;
  let previousSource = 0;
  let reveal = 1;
  let time = 0;

  function setState(phase: number, selection: number) {
    if (phase === lastPhase && selection === lastMode) return;
    state = evaluateSalinity(phase, selection);
    lastPhase = state.phase;
    lastMode = state.mode;
    drive.setPhase(state.phase);
    if (state.mode !== 2) previousSource = state.mode;
    const theta = state.phase * salinitySpec.crankTurns * Math.PI * 2;
    crank.rotation.x = -theta;
    gear.rotation.z = .72 * theta;
    cursor.position.y = T.MathUtils.lerp(rail.yMin, rail.yMax, state.phase);
    const rel = state.relativeConcentration - 1;
    needle.target = -T.MathUtils.clamp(rel * 1.35, -.62, .62) * Math.PI;
    const top = surface(state.waterLevel);
    floatY.target = top + T.MathUtils.clamp(rel * .0058, -.0023, .0026);
    retraction.target = state.mode === 2 ? 1 : 0;
    sources.forEach((source, i) => { source.visible = i === state.mode; });
    keys.forEach(key => { key.part.position.y = key.home - (key.selection === state.mode ? .0014 : 0); });

    for (const i of surfaceVertices) {
      const ripple = state.stage === 'transferring' ? .00025 * Math.sin(level.getX(i) * 190 + state.phase * 19) : 0;
      level.setY(i, top + ripple);
    }
    level.needsUpdate = true;
    water.geometry.computeVertexNormals();
    water.material.color.set(state.mode === 0 ? '#d4ebe8' : '#dbf0ef');
    const inletPath = state.mode === 2 ? streamPath(top) : null;
    const inletCurve = inletPath ? new T.CatmullRomCurve3(inletPath) : null;
    if (inletPath) stream.setPoints(inletPath);
    for (const portion of state.portions) {
      const scale = Math.min(1, portion.inTransit * 3);
      if (inletCurve) {
        inletCurve.getPointAt(portion.progress, dummy.position);
        dummy.position.y += .00036;
      } else {
        dummy.position.copy(point(...salinityPortionPoint(state, portion.id)));
      }
      dummy.scale.set(scale, scale * (state.mode === 1 ? 1.85 : 1.05), scale);
      dummy.updateMatrix();
      drops.setMatrixAt(portion.id, dummy.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
    drops.visible = state.inTransit > .001;
  }
  setState(0, 0);

  const plugTip = () => ({
    part: plug, partId: 'inlet-plug', label: state.mode === 2 ? '塞回河水阀栓' : '拔开阀栓 · 河水注入',
    selection: state.mode === 2 ? previousSource : 2,
  });

  return {
    exhibitBounds, mechanismBounds, focusTargets, setState,
    setUnfold(progress) { reveal = StagedUnfold.sample(progress).effects; },
    tick(dt, reduced) {
      if (!reduced) time += dt;
      floatY.step(dt, reduced);
      needle.step(dt, reduced);
      retraction.step(dt, reduced);
      float.position.y = floatY.value + AmbientLife.buoyancy(time, 3.2, .00037, reduced);
      pointer.rotation.y = needle.value;
      plug.position.copy(plugHome);
      plug.position.y += .009 * retraction.value;
      plug.position.z += .0065 * retraction.value;
      const transfer = T.MathUtils.clamp(state.inTransit / 3.4, 0, 1) * reveal;
      vapour.position.set(-.005, surface(state.waterLevel) + .0015, -.002);
      vapour.visible = state.mode === 0 && transfer > .012;
      vapour.setIntensity(transfer);
      vapour.tick(dt, reduced);
      stream.visible = state.mode === 2 && transfer > .012;
      stream.setOpacity(.94 * transfer);
      stream.tick(dt, reduced);
      return drive.tick(dt, reduced);
    },
    isSettled: () => drive.isSettled() && floatY.settled && needle.settled && retraction.settled,
    onPointerHover: ray => drive.onPointerHover(ray) ?? museumPartHover(ray, [...keys, plugTip()]),
    onPointerDown: ray => drive.onPointerDown(ray),
    onPointerMove: (ray, reduced) => drive.onPointerMove(ray, reduced),
    onPointerUp(ray, moved, reduced = false) {
      const result = drive.onPointerUp(ray, moved, reduced);
      if (result && !moved) return { toggleMechanism: true };
      if (moved) return result;
      const hit = pickMuseumPart(ray, [...keys, plugTip()])?.tip;
      if (!hit) return null;
      if (hit.part === plug) playValveHiss(reduced);
      return { selection: hit.selection, phase: 0 };
    },
    onPointerCancel: () => drive.onPointerCancel(),
    defaultDirection(view, mechanism) {
      return mechanism ? new T.Vector3(.69, .56, 1.1) : new T.Vector3(-.25, view === 'book' ? 1.14 : .59, 1.23);
    },
    dispose() { effects.removeFromParent(); ballast.removeFromParent(); scope.dispose(); },
  };
}
