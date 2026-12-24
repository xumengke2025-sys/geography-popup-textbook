import { THREE as T } from './reference/engine.js';
import soilSpec from './assets/soil-profile-instrument.json';
import { evaluateSoilProfile, SOIL_PROFILE_LAYERS, soilProfileWaterU } from './textbook-soil-profile-model';
import { museumFocus, museumPartHover, pickMuseumPart } from './textbook-museum-interaction';
import { SpringScalar, StagedUnfold } from './textbook-museum-kinematics';
import { attachFoliageSway, FlowRibbonMesh, VfxDisposables } from './textbook-museum-vfx';
import type { MuseumController } from './textbook-tide-instrument';
import type { loadMuseumExhibit } from './textbook-museum-mount';
import type { Mesh } from 'three';

export function bindSoilProfileInstrument(model: Awaited<ReturnType<typeof loadMuseumExhibit>>): MuseumController {
  function part(name: string) {
    const object = model.scene.getObjectByName(name);
    if (!object) throw Error('Missing soil profile instrument part ' + name);
    return object;
  }

  const dial = part('SOIL6_Dial');
  const dialPointer = part('SOIL6_DialPointer');
  const drawers = [0, 1, 2, 3, 4, 5].map(i => part(`SOIL6_Drawer_${i}`));
  const keys = [0, 1, 2, 3, 4, 5].map(i => part(`SOIL6_Key_${i}`));
  const rests = drawers.map(drawer => drawer.position.clone());
  const restKeyY = keys.map(k => k.position.y);

  const col = soilSpec.column;
  const spanY = col.yTop - col.yBottom;
  const pullDist = soilSpec.drawerPull;

  const scope = new VfxDisposables();
  const dynRoot = new T.Group();
  dynRoot.name = 'SOIL6_DynamicLeaching';
  model.metricRoot.add(dynRoot);

  // 24 soluble mineral grains moving slowly from leached (`淋溶层`) down into illuvial (`淀积层`)
  const mineralGeom = new T.SphereGeometry(0.00088, 10, 8);
  const mineralMat = new T.MeshStandardMaterial({
    color: '#efc463',
    emissive: '#946c22',
    emissiveIntensity: 0.42,
    roughness: 0.42,
  });
  scope.add(mineralGeom);
  scope.add(mineralMat);
  const mineralMesh = scope.add(new T.InstancedMesh(mineralGeom, mineralMat, 24));
  mineralMesh.name = 'SOIL6_MineralGrains';
  mineralMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mineralMesh.frustumCulled = false;
  dynRoot.add(mineralMesh);

  // 16 percolation rain droplets along front seepage channels
  const dropGeom = new T.SphereGeometry(0.00068, 8, 6);
  const dropMat = new T.MeshStandardMaterial({
    color: '#82d8ec',
    emissive: '#22728b',
    emissiveIntensity: 0.40,
    transparent: true,
    opacity: 0.80,
    roughness: 0.16,
  });
  scope.add(dropGeom);
  scope.add(dropMat);
  const waterMesh = scope.add(new T.InstancedMesh(dropGeom, dropMat, 16));
  waterMesh.name = 'SOIL6_PercolationDrops';
  waterMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  waterMesh.frustumCulled = false;
  dynRoot.add(waterMesh);

  const mechanismBounds = new T.Box3();
  for (const obj of [dial, drawers[2], drawers[3]]) mechanismBounds.expandByObject(obj);
  const exhibitBounds = new T.Box3().setFromObject(model.group);
  const leaching = museumFocus('leaching', '淋溶—淀积对照带', [drawers[2], drawers[3]], new T.Vector3(.26, .36, 1));
  const surface = museumFocus('roots', '表层有机质与根系', [drawers[0], drawers[1]], new T.Vector3(.25, .52, 1));
  const gauge = museumFocus('soil-dial', '底座表盘', [dial], new T.Vector3(.35, .81, 1));
  const tips = [
    ...drawers.map((part, i) => ({ part, partId: `horizon-${i}`, label: `${SOIL_PROFILE_LAYERS[i].name} · 抽出或复原`, selection: i })),
    ...keys.map((part, i) => ({ part, partId: `layer-key-${i}`, label: `${SOIL_PROFILE_LAYERS[i].name} · 选择层位`, selection: i })),
    { part: dial, partId: gauge.target, label: '土层表盘 · 点击近看', selection: null },
  ];
  const foliage: ReturnType<typeof attachFoliageSway>[] = [];
  drawers[0].traverse(part => {
    if ((part as Mesh).isMesh && part.name.startsWith('ForestLeaf_')) foliage.push(scope.add(attachFoliageSway(part as Mesh)));
  });
  foliage.forEach(effect => effect.setWindStrength(.3));
  const streams = [0, 1, 2, 3].map(lane => {
    const flow = scope.add(new FlowRibbonMesh([new T.Vector3(0, 0, 0), new T.Vector3(0, .001, 0)], {
      normal: new T.Vector3(0, 0, 1), width: .00094, segments: 28, opacity: 0, repeat: 4, speed: .38 + lane * .06,
      colorStart: '#b1e1de', colorEnd: '#66aeb3',
    }));
    flow.name = `SOIL6_SeepageLane_${lane}`;
    dynRoot.add(flow);
    return flow;
  });

  let state = evaluateSoilProfile(0, -1);
  const travel = drawers.map(() => new SpringScalar(0, { omega: 21, zeta: .93, epsilon: .0001 }));
  const needle = new SpringScalar(dialPointer.rotation.y, { omega: 24, zeta: .9 });
  let movingFoliage = false;
  let dirty = true;
  let elapsed = 0;
  let reveal = 1;
  const dummy = new T.Object3D();
  const smooth = (n: number) => T.MathUtils.smoothstep(n, 0, 1);
  const moveAtDepth = (depth: number) => SOIL_PROFILE_LAYERS.reduce((amount, layer, i) => {
    const into = i === 0 ? 1 : smooth((depth - layer.top + .035) / .07);
    const out = i === 5 ? 1 : 1 - smooth((depth - layer.bottom + .035) / .07);
    return amount + travel[i].value * into * out;
  }, 0);
  const pointAt = (u: number, depth: number, pull: number) => new T.Vector3(
    col.centerX + (u - .5) * col.width + pull * pullDist,
    col.yTop - depth * spanY,
    col.zFront + .0016 + pull * .005,
  );

  function updateMinerals() {
    for (let i = 0; i < state.materials.length; i++) {
      const m = state.materials[i];
      const pull = T.MathUtils.lerp(travel[2].value, travel[3].value, m.travel);
      dummy.position.copy(pointAt(m.u, m.depth, pull));
      dummy.scale.setScalar(m.radius * (m.status === 'moving' ? 1.15 : 0.95));
      dummy.updateMatrix();
      mineralMesh.setMatrixAt(i, dummy.matrix);
    }
    mineralMesh.instanceMatrix.needsUpdate = true;
  }

  function updateWater(reduced: boolean, updatePaths: boolean, dt: number) {
    const { active, strength, front, tracers } = state.water;
    waterMesh.visible = active && reveal > .03;
    dropMat.opacity = .67 * strength * reveal;
    if (waterMesh.visible) {
      for (let i = 0; i < state.water.tracers.length; i++) {
        const t = tracers[i];
        const depth = reduced ? t.depth : front * ((t.depth / Math.max(.0001, front) + elapsed * .17) % 1);
        const pull = moveAtDepth(depth);
        dummy.position.copy(pointAt(soilProfileWaterU(t.lane, depth), depth, pull));
        dummy.scale.set(.6, 1.08, .6);
        dummy.updateMatrix();
        waterMesh.setMatrixAt(i, dummy.matrix);
      }
      waterMesh.instanceMatrix.needsUpdate = true;
    }
    streams.forEach((flow, lane) => {
      flow.visible = active && front > .015 && reveal > .03;
      if (!flow.visible) return;
      if (updatePaths) flow.setPoints(Array.from({ length: 11 }, (_, i) => {
        const depth = front * i / 10;
        return pointAt(soilProfileWaterU(lane, depth), depth, moveAtDepth(depth));
      }));
      flow.setOpacity(.58 * strength * reveal);
      flow.tick(dt, reduced);
    });
  }

  function applyDrawerTransforms() {
    drawers.forEach((drawer, i) => drawer.position.set(rests[i].x + pullDist * travel[i].value, rests[i].y,
      rests[i].z + .005 * travel[i].value));
  }

  function setState(phase: number, selection: number) {
    if (phase !== state.phase || selection !== state.selection) {
      state = evaluateSoilProfile(phase, selection);
      dirty = true;
    }
    travel.forEach((spring, i) => {
      spring.target = i === state.selection ? 1 : 0;
      keys[i].position.y = restKeyY[i] - (i === state.selection ? .0015 : 0);
    });
    needle.target = (.68 - state.phase * 1.36) * Math.PI;
  }

  function tick(dt: number, reduced: boolean) {
    let moved = false;
    for (const spring of travel) moved = spring.step(dt, reduced) || moved;
    if (moved) applyDrawerTransforms();
    if (moved || dirty) updateMinerals();
    if (!reduced) elapsed += dt;
    updateWater(reduced, moved || dirty, dt);
    needle.step(dt, reduced);
    dialPointer.rotation.y = needle.value;
    movingFoliage = false;
    for (const effect of foliage) movingFoliage = effect.tick(dt, reduced) || movingFoliage;
    dirty = false;
  }

  return {
    exhibitBounds,
    mechanismBounds,
    focusTargets: [{ target: 'overview', label: '森林土壤全柱', bounds: exhibitBounds }, surface, leaching, gauge],
    setState,
    tick,
    setUnfold(progress) {
      const next = StagedUnfold.sample(progress).effects;
      dirty ||= reveal <= .03 && next > .03;
      reveal = next;
    },
    isSettled: () => !movingFoliage && needle.settled && travel.every(spring => spring.settled),
    onPointerHover: ray => museumPartHover(ray, tips),
    onPointerUp(raycaster, moved) {
      if (moved) return null;
      const hit = pickMuseumPart(raycaster, tips)?.tip;
      if (!hit) return null;
      return hit.selection === null ? { focusTarget: gauge.target } : { selection: state.selection === hit.selection ? -1 : hit.selection };
    },
    defaultDirection(view: 'book' | 'detail', mechanism: boolean) {
      if (mechanism) return new T.Vector3(0.55, 0.56, 1.15);
      return new T.Vector3(0.24, view === 'book' ? 1.15 : 0.62, 1.18);
    },
    dispose() {
      dynRoot.removeFromParent();
      scope.dispose();
    },
  };
}
