import { THREE as T } from './reference/engine.js';
import typhoonSpec from './assets/typhoon-instrument.json';
import { evaluateTyphoon, typhoonArrowMeshData, typhoonPolar, TYPHOON_STOPS, type TyphoonPoint } from './textbook-typhoon-model';
import { playShutterLatch } from './textbook-foley';
import { LinearSliderControl, MuseumPhaseControls, museumFocus, museumPartHover, pickMuseumPart, RotaryCrankControl } from './textbook-museum-interaction';
import { SpringScalar, StagedUnfold } from './textbook-museum-kinematics';
import { FlowRibbonMesh, VapourPlume, VfxDisposables } from './textbook-museum-vfx';
import type { MuseumController } from './textbook-tide-instrument';
import type { loadMuseumExhibit } from './textbook-museum-mount';
import type { BufferGeometry, Mesh, MeshStandardMaterial } from 'three';

export function bindTyphoonInstrument(model: Awaited<ReturnType<typeof loadMuseumExhibit>>): MuseumController {
  function part(name: string) {
    const object = model.scene.getObjectByName('TYPHOON_' + name);
    if (!object) throw Error('Missing typhoon instrument part ' + name);
    return object;
  }

  const crank = part('Crank'), gear = part('Gear'), dial = part('Dial'), pointer = part('DialPointer');
  const cursor = part('Cursor'), eye = part('EyeMarker'), wall = part('EyeWall'), crown = part('Crown');
  const keys = TYPHOON_STOPS.map(stop => {
    const key = part(`Key_${stop.selection}`);
    return { ...stop, part: key, partId: `storm-key-${stop.selection}`, home: key.position.y };
  });
  const { model: M, track } = typhoonSpec;
  const point = ([x, y, z]: TyphoonPoint) => new T.Vector3(
    M.originX + (x - 50) * M.scaleX, M.yBase + (y - .30 * Math.max(0, y - 2)) * M.scaleY,
    M.originZ + (z - 42) * M.scaleZ,
  );
  const centre = point([50, 0, 40]);
  const exhibitBounds = new T.Box3().setFromObject(model.group);
  const mechanismBounds = new T.Box3().setFromObject(crank).expandByObject(gear).expandByObject(cursor).expandByObject(dial);
  const drive = new MuseumPhaseControls(new RotaryCrankControl({
    part: crank, partId: 'crank', label: '摇柄 · 逐段揭示台风结构', axis: 'x', planeOffset: -.010,
    direction: -1, turnsPerPhase: typhoonSpec.crankTurns,
  }), new LinearSliderControl({
    part: cursor, partId: 'storm-cursor', label: '观测游标 · 水平拖动', frame: model.metricRoot,
    start: new T.Vector3(track.xMin, track.y, track.z), end: new T.Vector3(track.xMax, track.y, track.z),
  }));

  const scope = new VfxDisposables();
  const effects = new T.Group();
  effects.name = 'TYPHOON_Circulation';
  model.metricRoot.add(effects);
  const base = evaluateTyphoon(1);

  // Solid arrowheads retain the teaching diagram's directions at every reveal.
  const arrows = base.arrows.map(arrow => {
    const data = typhoonArrowMeshData(arrow);
    const positions = new Float32Array(data.positions.length);
    const attribute = new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage);
    const geometry = scope.add(new T.BufferGeometry());
    geometry.setAttribute('position', attribute);
    geometry.setIndex(data.indices);
    const material = scope.add(new T.MeshStandardMaterial({
      color: arrow.color, emissive: arrow.color, emissiveIntensity: .19,
      roughness: .38, metalness: .27, side: T.DoubleSide,
    }));
    const mesh = new T.Mesh(geometry, material);
    mesh.name = `TYPHOON_Arrow_${arrow.id}`;
    mesh.frustumCulled = false;
    mesh.visible = false;
    effects.add(mesh);
    return { mesh, reveal: -1, selection: arrow.selection };
  });

  function ribbon(name: string, path: readonly TyphoonPoint[], width: number, start: string, end: string, speed: number,
    normal = new T.Vector3(0, 1, 0)) {
    const line = scope.add(new FlowRibbonMesh(path.map(point), {
      width, colorStart: start, colorEnd: end, opacity: 0, speed, normal, repeat: 5,
    }));
    line.name = name;
    effects.add(line);
    return line;
  }
  const inflow = base.columns.map((column, i) => ribbon(`TYPHOON_InflowSpiral_${i}`,
    column.inflow.map(([x, y, z]) => [x, y + 1.5, z]), .0024, '#77c0c7', '#e3ad76', 1.52));
  const outflow = base.columns.map((column, i) => ribbon(`TYPHOON_OutflowSpiral_${i}`,
    Array.from({ length: 17 }, (_, i) => {
      const t = i / 16;
      return typhoonPolar(33.8 + 11.2 * t, column.angle + t * .48, 50.7 + t * 4.5);
    }), .0027, '#9acbcc', '#edf3df', 1.25));
  const ascent = base.columns.map((column, i) => ribbon(`TYPHOON_EyewallAscent_${i}`,
    column.ascent.map(([x, y, z]) => [x, y, z + 1.25]), .00165, '#ca8969', '#f2d9a4', 1.38, new T.Vector3(0, 0, 1)));

  const mist = Array.from({ length: 7 }, (_, i) => {
    const angle = -.67 + i * .71;
    const height = 14 + (i % 3) * 8;
    const plume = scope.add(new VapourPlume({
      count: 12, height: .012, spread: .0027, size: .0066, speed: .22 + i * .012,
      color: i % 2 ? '#e0e9e3' : '#cddcda', intensity: 0,
    }));
    plume.name = `TYPHOON_WallCloud_${i}`;
    effects.add(plume);
    return { plume, angle, height };
  });

  const cover = new SpringScalar(1, { omega: 11, zeta: .96 });
  const veilMeshes: { mesh: Mesh; opacity: number }[] = [];
  const stormPivots = [wall, crown, ...[0, 1, 2].map(i => part(`Band_${i}`))].map((node, i) => {
    node.traverse(object => {
      const mesh = object as Mesh<BufferGeometry, MeshStandardMaterial>;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      if (i > 1) return;
      const original = mesh.material;
      const copy = scope.add(original.clone());
      copy.onBeforeCompile = original.onBeforeCompile;
      copy.customProgramCacheKey = original.customProgramCacheKey.bind(original);
      copy.transparent = true;
      copy.depthWrite = false;
      mesh.material = copy;
      veilMeshes.push({ mesh, opacity: original.opacity });
      scope.add({ dispose() { mesh.material = original; } });
    });
    return { node, origin: node.position.clone(), yaw: node.rotation.y };
  });
  const outflowFocus = museumFocus('outflow', '高空辐散层', [crown, ...outflow], new T.Vector3(.06, .68, 1));
  const wallFocus = museumFocus('eyewall', '眼墙与上升气流', [wall], new T.Vector3(.08, .30, 1));
  const eyeFocus = {
    target: 'eye', label: '台风眼剖视', direction: new T.Vector3(.08, 1.48, 1),
    bounds() {
      model.metricRoot.updateWorldMatrix(true, false);
      return new T.Box3(point([35, 2, 30]), point([65, 48, 49])).applyMatrix4(model.metricRoot.matrixWorld);
    },
    onEnter() { eyeInspecting = true; cover.target = coverOverride ?? .25; },
    onLeave() { eyeInspecting = false; cover.target = coverOverride ?? stageOpacity[state.selection]; },
  };
  const stageOpacity = [1, .90, .73, .29];
  let state = evaluateTyphoon(0);
  let coverOverride: number | undefined;
  let eyeInspecting = false;
  let reveal = 1;
  let time = 0;
  const yAxis = new T.Vector3(0, 1, 0);

  function setState(phase: number) {
    const next = evaluateTyphoon(phase);
    if (next.selection !== state.selection) coverOverride = undefined;
    state = next;
    cover.target = coverOverride ?? (eyeInspecting ? .25 : stageOpacity[state.selection]);
    drive.setPhase(state.phase);
    const theta = state.phase * typhoonSpec.crankTurns * Math.PI * 2;
    crank.rotation.x = -theta;
    gear.rotation.z = .72 * theta;
    pointer.rotation.y = (.35 - state.phase * .90) * Math.PI;
    cursor.position.x = T.MathUtils.lerp(track.xMin, track.xMax, state.phase);
    eye.scale.setScalar(state.selection === 3 ? 1.12 : 1);
    keys.forEach(key => { key.part.position.y = key.home - (key.selection === state.selection ? .0014 : 0); });

    arrows.forEach((entry, i) => {
      const arrow = state.arrows[i];
      const mesh = entry.mesh;
      mesh.visible = arrow.reveal > .001;
      mesh.material.emissiveIntensity = entry.selection === state.selection ? .43 : .18;
      if (!mesh.visible || entry.reveal === arrow.reveal) return;
      entry.reveal = arrow.reveal;
      const geometry = mesh.geometry;
      const attr = geometry.getAttribute('position');
      const { positions } = typhoonArrowMeshData(arrow);
      for (let k = 0; k < positions.length; k += 3) {
        const vector = point([positions[k], positions[k + 1], positions[k + 2]]);
        attr.setXYZ(k / 3, vector.x, vector.y, vector.z);
      }
      attr.needsUpdate = true;
      geometry.computeVertexNormals();
    });
  }
  setState(0);

  function tips() {
    return [...keys,
      { part: wall, partId: wallFocus.target,
        label: cover.target < .55 ? '眼墙剖切罩 · 点击显影' : '眼墙剖切罩 · 点击打开',
        selection: 1, phase: TYPHOON_STOPS[1].phase },
      { part: crown, partId: outflowFocus.target, label: '高空辐散 · 观察云冠', selection: 2, phase: TYPHOON_STOPS[2].phase },
      { part: eye, partId: eyeFocus.target, label: '台风眼 · 观察眼内下沉', selection: 3, phase: TYPHOON_STOPS[3].phase },
    ];
  }

  return {
    exhibitBounds, mechanismBounds, setState,
    focusTargets: [{ target: 'overview', label: '成熟台风全景', bounds: exhibitBounds }, wallFocus, outflowFocus, eyeFocus],
    setUnfold(progress) { reveal = StagedUnfold.sample(progress).effects; },
    tick(dt, reduced) {
      if (!reduced) time += dt;
      cover.step(dt, reduced);
      for (const { mesh, opacity } of veilMeshes) {
        const material = mesh.material as MeshStandardMaterial;
        material.opacity = cover.value * opacity;
      }
      stormPivots.forEach(({ node, origin, yaw }, i) => {
        const angle = reduced ? 0 : .043 * Math.sin(time * .68 + i * .75);
        node.position.copy(origin).sub(centre).applyAxisAngle(yAxis, angle).add(centre);
        node.rotation.y = yaw + angle;
      });
      const { visibility } = state;
      for (const [ribbons, progress, stage] of [[inflow, visibility.inflow, 0], [ascent, visibility.ascent, 1], [outflow, visibility.outflow, 2]] as const) {
        for (const line of ribbons) {
          line.visible = progress * reveal > .012;
          line.setReveal(progress);
          line.setOpacity(reveal * (state.selection === stage ? .88 : .53));
          line.tick(dt, reduced);
        }
      }
      for (const { plume, angle, height } of mist) {
        const a = angle + (reduced ? 0 : .085 * Math.sin(time * .62 + angle));
        plume.position.copy(point(typhoonPolar(19, a, height)));
        const strength = visibility.ascent * reveal * (.36 + .49 * cover.value);
        plume.setIntensity(strength);
        plume.visible = strength > .015;
        plume.tick(dt, reduced);
      }
      return drive.tick(dt, reduced);
    },
    isSettled: () => drive.isSettled(),
    onPointerHover: ray => drive.onPointerHover(ray) ?? museumPartHover(ray, tips()),
    onPointerDown: ray => drive.onPointerDown(ray),
    onPointerMove: (ray, reduced) => drive.onPointerMove(ray, reduced),
    onPointerUp(ray, moved, reduced = false) {
      const result = drive.onPointerUp(ray, moved, reduced);
      if (result && !moved) return { toggleMechanism: true };
      if (moved) return result;
      const hit = pickMuseumPart(ray, tips())?.tip;
      if (!hit) return null;
      if (hit.part === wall) {
        if (state.selection === 1 || state.selection === 3) {
          coverOverride = cover.target < .55 ? .96 : .25;
          cover.target = coverOverride;
          playShutterLatch(reduced);
          return { focusTarget: state.selection === 3 ? eyeFocus.target : wallFocus.target };
        }
        return { selection: 1, phase: hit.phase, focusTarget: wallFocus.target };
      }
      const focusTarget = hit.part === crown ? outflowFocus.target : hit.part === eye ? eyeFocus.target : undefined;
      return { selection: hit.selection, phase: hit.phase, focusTarget };
    },
    onPointerCancel: () => drive.onPointerCancel(),
    defaultDirection(view, mechanism) {
      return mechanism ? new T.Vector3(-.77, .60, 1.03) : new T.Vector3(-.11, view === 'book' ? 1.14 : .66, 1.22);
    },
    dispose() { effects.removeFromParent(); scope.dispose(); },
  };
}
