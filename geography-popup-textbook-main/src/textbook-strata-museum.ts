import { THREE as T } from './reference/engine.js';
import strataSpec from './assets/strata-instrument.json';
import { evaluateStrata, STRATA_LAYERS, STRATA_FOSSIL_NAMES } from './textbook-strata-model';
import { intersectMuseumPart, LinearSliderControl, MuseumPhaseControls, museumFocus, museumPartHover, pickMuseumPart, RotaryCrankControl } from './textbook-museum-interaction';
import { SpringScalar, StagedUnfold } from './textbook-museum-kinematics';
import { FlowRibbonMesh, VfxDisposables } from './textbook-museum-vfx';
import type { MuseumController, MuseumPointerResult } from './textbook-tide-instrument';
import type { loadMuseumExhibit } from './textbook-museum-mount';
import type { BufferGeometry, Mesh, MeshStandardMaterial, Object3D } from 'three';

const layerOrder = [0, 2, 4, 1, 3, 5];
const layerDelay = .06;

export function bindStrataInstrument(model: Awaited<ReturnType<typeof loadMuseumExhibit>>): MuseumController {
  function part(name: string) {
    const object = model.scene.getObjectByName('STRATA_' + name);
    if (!object) throw Error('Missing strata instrument part ' + name);
    return object;
  }

  const crank = part('Crank'), gear = part('Gear'), handle = part('Handle'), dial = part('Dial'), pointer = part('DialPointer');
  const keys = [0, 1].map(i => {
    const key = part(`Key_${i}`);
    return { part: key, partId: `strata-key-${i}`, label: i === 0 ? '合拢地层' : '展开地层', home: key.position.y, selection: i };
  });
  const M = strataSpec.model;
  const point = (x: number, y: number, z: number) => new T.Vector3(
    M.originX + (x - 51) * M.scaleX, M.yBase + y * M.scaleY, M.originZ + z * M.scaleZ,
  );
  const exhibitBounds = new T.Box3().setFromObject(model.group);
  const mechanismBounds = new T.Box3().setFromObject(crank).expandByObject(gear).expandByObject(handle).expandByObject(dial);
  const drive = new MuseumPhaseControls(new RotaryCrankControl({
    part: crank, partId: 'crank', label: '摇柄 · 调整层间距', axis: 'x', planeOffset: .009,
    direction: -1, turnsPerPhase: strataSpec.crankTurns,
  }), new LinearSliderControl({
    part: handle, partId: 'leadscrew', label: '丝杠游标 · 上下拖动', frame: model.metricRoot,
    start: new T.Vector3(handle.position.x, strataSpec.leadscrewYMin, handle.position.z),
    end: new T.Vector3(handle.position.x, strataSpec.leadscrewYMax, handle.position.z),
  }));

  const scope = new VfxDisposables();
  const amber = new T.Color('#76522d'), color = new T.Color();
  const layers = STRATA_LAYERS.map((def, i) => {
    const node = part(`Layer_${i}`);
    const fossils: Object3D[] = [];
    const lights = new Map<MeshStandardMaterial, MeshStandardMaterial>();
    node.traverse(object => {
      const mesh = object as Mesh<BufferGeometry, MeshStandardMaterial>;
      if (!mesh.isMesh || !/^STRATA_(Fossil|Rib)_/.test(mesh.name)) return;
      if (mesh.name.startsWith('STRATA_Fossil_')) fossils.push(mesh);
      const base = mesh.material;
      let illuminated = lights.get(base);
      if (!illuminated) {
        illuminated = scope.add(base.clone());
        illuminated.onBeforeCompile = base.onBeforeCompile;
        illuminated.customProgramCacheKey = base.customProgramCacheKey.bind(base);
        lights.set(base, illuminated);
      }
      mesh.material = illuminated;
      scope.add({ dispose() { mesh.material = base; } });
    });
    return {
      part: node, partId: `layer-${i}`, label: `${def.name} · ${def.fossils.map(fossil => STRATA_FOSSIL_NAMES[fossil.kind]).join('、')}`,
      fossils, home: node.position.clone(), i, lights,
      rise: new SpringScalar(0, { omega: 16, zeta: .99, epsilon: .00001 }),
      slide: new SpringScalar(0, { omega: 18, zeta: .90, epsilon: .00001 }),
      glow: new SpringScalar(0, { omega: 15, zeta: 1 }),
    };
  });

  let state = evaluateStrata(0, 0);
  function endpoints(conn: typeof state.connections[number]) {
    const a = layers[conn.a], b = layers[conn.b];
    const from = point(conn.from[0], conn.from[1] - state.layers[conn.a].offsetY, 1.5)
      .add(a.part.position).sub(a.home);
    const to = point(conn.to[0], conn.to[1] - state.layers[conn.b].offsetY, 1.5)
      .add(b.part.position).sub(b.home);
    const middle = from.clone().lerp(to, .5);
    middle.z += .0023;
    return [from, middle, to];
  }
  const connections = state.connections.map((conn, i) => {
    const ribbon = scope.add(new FlowRibbonMesh(endpoints(conn), {
      width: .0017, normal: new T.Vector3(0, 0, 1), repeat: i === 0 ? 5 : 6, opacity: 0,
      colorStart: i === 0 ? '#c09251' : '#8ebeb4', colorEnd: i === 0 ? '#f1d39b' : '#b6dbce',
    }));
    ribbon.name = `STRATA_Correlation_${conn.key}`;
    model.metricRoot.add(ribbon);
    return { ribbon, opacity: new SpringScalar(0, { omega: 14, zeta: 1 }) };
  });

  const driveFocus = museumFocus('leadscrew', '侧边丝杠升降齿轮机构', [handle, crank, gear], new T.Vector3(.55, .33, 1));
  const comparison = museumFocus('correlations', '化石相关性连线带',
    [...connections.map(({ ribbon }) => ribbon), ...[0, 1, 4, 5].flatMap(i => layers[i].fossils)], new T.Vector3(.03, .21, 1));
  const layerFoci = layers.map(layer => ({
    ...museumFocus(layer.partId, layer.label, layer.fossils.length ? layer.fossils : [layer.part], new T.Vector3(.035, .17, 1)),
    showInMenu: false,
  }));
  let direction = 0;
  let elapsed = layerDelay * 5;
  let reveal = 1;

  function setState(phase: number, selection: number) {
    const next = evaluateStrata(phase, selection);
    const movement = Math.sign(next.gap - state.gap);
    if (next.separated !== state.separated || (movement !== 0 && movement !== direction)) elapsed = 0;
    if (movement !== 0) direction = movement;
    state = next;
    drive.setPhase(state.phase);
    const theta = state.phase * strataSpec.crankTurns * Math.PI * 2;
    crank.rotation.x = -theta;
    gear.rotation.z = theta * .72;
    pointer.rotation.y = -(state.phase - .5) * 1.36 * Math.PI;
    handle.position.y = T.MathUtils.lerp(strataSpec.leadscrewYMin, strataSpec.leadscrewYMax, state.phase);
    keys.forEach(key => { key.part.position.y = key.home - (key.selection === Number(state.separated) ? .0014 : 0); });
  }
  setState(0, 0);

  function withMode(change: MuseumPointerResult | null) {
    return change?.phase !== undefined && state.selection === 0 && change.phase > .04
      ? { ...change, selection: 1, keepPhase: true } : change;
  }

  return {
    exhibitBounds, mechanismBounds, setState,
    focusTargets: [{ target: 'overview', label: 'A/B 两地对照全貌', bounds: exhibitBounds }, comparison, driveFocus, ...layerFoci],
    setUnfold(progress) { reveal = StagedUnfold.sample(progress).effects; },
    tick(dt, reduced) {
      const end = layerDelay * 5;
      elapsed = reduced ? end : Math.min(end, elapsed + dt);
      let moved = false;
      for (const layer of layers) {
        const { i, rise, slide, glow } = layer;
        const target = state.layers[i];
        if (elapsed >= layerDelay * layerOrder[i]) {
          rise.target = target.offsetY * M.scaleY;
          slide.target = .0017 * state.gap / 9 + target.offsetZ * M.scaleZ + (target.focused ? .007 : 0);
        }
        moved = rise.step(dt, reduced) || moved;
        moved = slide.step(dt, reduced) || moved;
        glow.target = target.focused ? 1 : target.highlighted ? .45 : 0;
        if (glow.step(dt, reduced)) {
          for (const [base, material] of layer.lights) {
            material.emissive.copy(base.emissive).multiplyScalar(base.emissiveIntensity).add(color.copy(amber).multiplyScalar(.30 * glow.value));
            material.emissiveIntensity = 1;
          }
        }
      }
      for (const layer of layers) {
        const level = STRATA_LAYERS[layer.i].level;
        // The matching rock faces can slide but may not overlap as the springs catch up.
        const upper = level === 0 ? 0 : level === 1 ? layers[layer.i + 1].rise.value : layer.rise.value;
        layer.part.position.copy(layer.home);
        layer.part.position.y += Math.max(0, Math.min(layer.rise.value, upper));
        layer.part.position.z += layer.slide.value;
      }
      connections.forEach(({ ribbon, opacity }, i) => {
        const conn = state.connections[i];
        opacity.target = conn.visible ? conn.highlighted ? .88 : .48 : 0;
        opacity.step(dt, reduced);
        ribbon.visible = reveal * opacity.value > .012;
        ribbon.setOpacity(reveal * opacity.value);
        if (moved) ribbon.setPoints(endpoints(conn));
        ribbon.tick(dt, reduced);
      });
      return withMode(drive.tick(dt, reduced));
    },
    isSettled: () => drive.isSettled() && elapsed >= layerDelay * 5 && layers.every(layer => layer.rise.settled && layer.slide.settled),
    onPointerHover: ray => drive.onPointerHover(ray) ?? museumPartHover(ray, [...keys, ...layers]),
    onPointerDown: ray => drive.onPointerDown(ray),
    onPointerMove: (ray, reduced) => withMode(drive.onPointerMove(ray, reduced)),
    onPointerUp(ray, moved, reduced) {
      const result = drive.onPointerUp(ray, moved, reduced);
      if (moved) return result;
      if (result || intersectMuseumPart(ray, handle)) return { toggleMechanism: true };
      const tip = pickMuseumPart(ray, [...keys, ...layers])?.tip;
      if (!tip) return null;
      if ('selection' in tip) return { phase: tip.selection, selection: tip.selection };
      const retract = state.selection === tip.i + 2;
      return { phase: Math.max(state.phase, .88), selection: retract ? 1 : tip.i + 2,
        focusTarget: retract ? 'overview' : tip.partId };
    },
    onPointerCancel: () => drive.onPointerCancel(),
    defaultDirection(view, mechanism) {
      return mechanism ? new T.Vector3(.61, .48, 1.01) : new T.Vector3(.14, view === 'book' ? 1.08 : .43, 1.24);
    },
    dispose() { scope.dispose(); },
  };
}
