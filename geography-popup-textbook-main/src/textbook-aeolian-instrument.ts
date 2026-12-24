import { THREE as T } from './reference/engine.js';
import aeolianSpec from './assets/aeolian-instrument.json';
import { AEOLIAN_TITLES, aeolianRadiusScale, aeolianTransportPoint, evaluateAeolian } from './textbook-aeolian-model';
import { museumFocus, museumPartHover, pickMuseumPart, RotaryCrankControl } from './textbook-museum-interaction';
import { AmbientLife, SpringAngle, SpringScalar, StagedUnfold } from './textbook-museum-kinematics';
import { attachFoliageSway, FlowRibbonMesh, VapourPlume, VfxDisposables } from './textbook-museum-vfx';
import type { MuseumController } from './textbook-tide-instrument';
import type { loadMuseumExhibit } from './textbook-museum-mount';
import type { Mesh, Vector3 } from 'three';

export function bindAeolianInstrument(model: Awaited<ReturnType<typeof loadMuseumExhibit>>): MuseumController {
  function part(name: string) {
    const object = model.scene.getObjectByName(name);
    if (!object) throw Error('Missing aeolian instrument part ' + name);
    return object;
  }

  const crank = part('AEOLIAN_Crank');
  const grip = part('AEOLIAN_Grip');
  const impeller = part('AEOLIAN_Impeller');
  const anemoDial = part('AEOLIAN_AnemoDial');
  const anemoPointer = part('AEOLIAN_AnemoPointer');
  const mushroom = part('AEOLIAN_MushroomRock') as Mesh;
  const specimens = AEOLIAN_TITLES.map((_, i) => part(`AEOLIAN_Specimen_${i}`));
  const homes = specimens.map(specimen => specimen.position.x);
  const keys = AEOLIAN_TITLES.map((label, i) => {
    const key = part(`AEOLIAN_Key_${i}`);
    return { part: key, partId: `specimen-${i}`, label: `${label} · 切换标本`, selection: i, home: key.position.y, travel: new SpringScalar() };
  });
  const mushroomVertices = mushroom.geometry.getAttribute('position');
  const original = Float32Array.from(mushroomVertices.array);
  mushroom.geometry.computeBoundingBox();
  const minY = mushroom.geometry.boundingBox!.min.y;
  const spanY = Math.max(1e-5, mushroom.geometry.boundingBox!.max.y - minY);

  const scope = new VfxDisposables();
  const dynRoot = new T.Group();
  dynRoot.name = 'AEOLIAN_DynamicSandStream';
  model.metricRoot.add(dynRoot);
  const dust = scope.add(new VapourPlume({ count: 40, height: 0, spread: 0, size: .0021, speed: .34, color: '#cfa369' }));
  dust.name = 'AEOLIAN_SandGrains';
  dust.instanceMatrix.setUsage(T.DynamicDrawUsage);
  dynRoot.add(dust);
  const tun = aeolianSpec.tunnel;
  const clamp01 = (v: number) => T.MathUtils.clamp(v, 0, 1);
  const mapPoint = (out: Vector3, mx: number, mh: number, mz: number) => out.set(
    T.MathUtils.lerp(tun.xStart + .004, tun.xEnd - .004, clamp01((mx - 26) / 69)),
    T.MathUtils.lerp(tun.yFloor + .001, tun.yCeiling - .007, clamp01(mh / 28)),
    T.MathUtils.lerp(tun.zMin + .004, tun.zMax - .004, clamp01((mz - 7) / 39)),
  );
  const transportRoute = (lane: number, selection: number) => Array.from({ length: 7 }, (_, i) => {
    const progress = i / 6;
    return mapPoint(new T.Vector3(), ...aeolianTransportPoint(progress, .20 + lane * .3,
      19 + 2 * Math.sin(progress * Math.PI) + (lane % 2) * 3, selection, 0));
  });
  const flows = [0, 1, 2].map((lane) => {
    const ribbon = scope.add(new FlowRibbonMesh(transportRoute(lane, 0), {
      width: .003, normal: new T.Vector3(0, .5, 1), colorStart: '#ecc88c', colorEnd: '#c19853', speed: .8,
    }));
    ribbon.name = `AEOLIAN_WindFilament_${lane}`;
    dynRoot.add(ribbon);
    return ribbon;
  });
  const foliage: ReturnType<typeof attachFoliageSway>[] = [];
  specimens[3].traverse(node => {
    if (node.name.startsWith('ShrubTuft_') && (node as Mesh).isMesh) foliage.push(scope.add(attachFoliageSway(node as Mesh)));
  });

  const drive = new RotaryCrankControl({
    part: crank, partId: 'blower', label: '鼓风曲柄 · 旋转带动风轮', axis: 'x', planeOffset: grip.position.x,
    turnsPerPhase: aeolianSpec.crankTurns, teethPerTurn: 16,
  });
  const vane = new SpringAngle(anemoPointer.rotation.y, { omega: 21, zeta: .78 });
  const slide = new SpringScalar(0, { omega: 32, zeta: .9, epsilon: .00009 });
  const mechanismBounds = new T.Box3();
  for (const object of [crank, grip, impeller, anemoDial]) mechanismBounds.expandByObject(object);
  const exhibitBounds = new T.Box3().setFromObject(model.group);
  const fan = museumFocus('blower-drive', '鼓风轮与风速表', [impeller, crank, anemoDial], new T.Vector3(-.73, .49, 1));
  const tunnel = museumFocus('tunnel', '风沙与地貌标本', () => [specimens[shown]], new T.Vector3(.12, .52, 1));
  const tips = [...keys, { part: anemoDial, partId: fan.target, label: '风速表 · 查看鼓风轮' }];
  const matrix = new T.Matrix4(), point = new T.Vector3();
  let state = evaluateAeolian(0, 0);
  let shown = 0;
  let elapsed = 0;
  let reveal = 1;
  let foliageShadow = false;
  let wind = 0;

  function updateDust(clock: number) {
    const stabilized = shown === 3, duneOffset = shown === 2 ? state.duneOffset : 0;
    for (let i = 0; i < dust.count; i++) {
      const along = (clock + i / dust.count) % 1;
      const depth = .18 + (i % 11) * .057;
      const lift = shown >= 2 ? 9 * Math.exp(-(((along - .48) / .18) ** 2)) : 0;
      if (stabilized && along >= .54) point.set(0, -1, 0);
      else mapPoint(point, ...aeolianTransportPoint(along, depth, 2.5 + (i % 5) * .87 + lift, shown, duneOffset));
      dust.setMatrixAt(i, matrix.makeTranslation(point.x, point.y, point.z));
    }
    dust.instanceMatrix.needsUpdate = true;
  }

  function setState(phase: number, selection: number) {
    state = evaluateAeolian(phase, selection);
    drive.setPhase(state.phase);
    const angle = state.phase * aeolianSpec.crankTurns * 2 * Math.PI;
    crank.rotation.x = angle;
    impeller.rotation.z = -angle * 2.4;
    wind = Math.sin(Math.min(1, state.phase * 2.2) * Math.PI / 2) * (.25 + .75 * Math.min(1, state.phase + .25));
    vane.target = .68 * Math.PI - (state.phase > .002 ? .25 + .70 * wind : 0) * 1.36 * Math.PI;
    slide.target = shown === state.selection ? 0 : -.009;
    keys.forEach(key => { key.travel.target = key.selection === state.selection ? .0015 : 0; });
    if (state.selection === 0) {
      for (let i = 0; i < mushroomVertices.count; i++) {
        const x = original[i * 3], y = original[i * 3 + 1], z = original[i * 3 + 2];
        const neck = aeolianRadiusScale((y - minY) * 27.5 / spanY, state.erosion);
        mushroomVertices.setXYZ(i, x * neck, y, z * neck);
      }
      mushroomVertices.needsUpdate = true;
      mushroom.geometry.computeVertexNormals();
    }
  }

  setState(0, 0);
  return {
    exhibitBounds, mechanismBounds, focusTargets: [fan, tunnel],
    setState,
    setUnfold(progress) { reveal = StagedUnfold.sample(progress).effects; },
    tick(dt, reduced) {
      if (!reduced) elapsed += dt;
      slide.step(dt, reduced);
      if (slide.settled && shown !== state.selection) {
        shown = state.selection;
        slide.target = 0;
        if (reduced) slide.snap(0);
        flows.forEach((flow, lane) => flow.setPoints(transportRoute(lane, shown)));
      }
      specimens.forEach((specimen, i) => { specimen.visible = i === shown; });
      specimens[shown].position.x = homes[shown] + slide.value + (shown === 2 ? state.duneOffset * .00095 : 0);
      keys.forEach(({ part, home, travel }) => { travel.step(dt, reduced); part.position.y = home - travel.value; });
      vane.step(dt, reduced);
      anemoPointer.rotation.y = vane.value + .42 * AmbientLife.windFlutter(elapsed, wind, reduced);
      foliageShadow = false;
      for (const leaves of foliage) {
        leaves.setWindStrength(shown === 3 ? wind * .45 : 0);
        foliageShadow = leaves.tick(dt, reduced) || foliageShadow;
      }
      flows.forEach(flow => { flow.setOpacity((.15 + .55 * wind) * reveal); flow.setSpeed(.24 + .65 * wind); flow.tick(dt, reduced); });
      dust.setIntensity((.25 + .7 * wind) * reveal);
      dust.tick(dt, reduced);
      updateDust((state.phase + (reduced ? 0 : elapsed * (.035 + .22 * wind))) % 1);
      return drive.tick(dt, reduced);
    },
    isSettled: () => !foliageShadow && slide.settled && vane.settled && drive.isSettled() && keys.every(key => key.travel.settled),
    onPointerHover: ray => drive.onPointerHover(ray) ?? museumPartHover(ray, tips),
    onPointerDown: ray => drive.onPointerDown(ray),
    onPointerMove: (ray, reduced) => drive.onPointerMove(ray, reduced),
    onPointerCancel: () => drive.onPointerCancel(),
    onPointerUp(ray, moved, reduced) {
      const drag = drive.onPointerUp(ray, moved, reduced);
      if (drag || moved) return drag;
      const hit = pickMuseumPart(ray, tips)?.tip;
      if (!hit) return null;
      return 'selection' in hit ? { selection: hit.selection } : { focusTarget: fan.target };
    },
    defaultDirection(view, mechanism) {
      if (mechanism) return new T.Vector3(-.72, .52, 1.08);
      return new T.Vector3(.24, view === 'book' ? 1.15 : .72, 1.12);
    },
    dispose() { scope.dispose(); dynRoot.removeFromParent(); },
  };
}
