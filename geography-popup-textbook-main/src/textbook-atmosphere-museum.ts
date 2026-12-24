import { THREE as T } from './reference/engine.js';
import atmosSpec from './assets/atmosphere-instrument.json';
import { ATMOSPHERE_BOUNDARIES, ATMOSPHERE_STOPS, evaluateAtmosphere } from './textbook-atmosphere-model';
import { playGearTick } from './textbook-foley';
import { LinearSliderControl, MuseumPhaseControls, museumFocus, museumPartHover, pickMuseumPart, RotaryCrankControl } from './textbook-museum-interaction';
import { SpringScalar, StagedUnfold } from './textbook-museum-kinematics';
import { FlowRibbonMesh, VapourPlume, VfxDisposables } from './textbook-museum-vfx';
import type { MuseumController } from './textbook-tide-instrument';
import type { loadMuseumExhibit } from './textbook-museum-mount';

export function bindAtmosphereInstrument(model: Awaited<ReturnType<typeof loadMuseumExhibit>>): MuseumController {
  function part(name: string) {
    const object = model.scene.getObjectByName(name);
    if (!object) throw Error('Missing atmosphere instrument part ' + name);
    return object;
  }

  const handwheel = part('ATMOS_Handwheel');
  const carriage = part('ATMOS_ProbeCarriage');
  const bead = part('ATMOS_TempBead');
  const dial = part('ATMOS_TempDial');
  const pointer = part('ATMOS_TempPointer');
  const keys = ATMOSPHERE_STOPS.map((stop, index) => {
    const key = part(`ATMOS_Key_${index}`);
    return { ...stop, part: key, partId: `level-key-${index}`, label: `${stop.label} · 定位探针`, home: key.position.y };
  });
  const col = atmosSpec.column;
  const height = (phase: number) => T.MathUtils.lerp(col.yMin, col.yMax, phase);
  const tempX = (value: number) => T.MathUtils.lerp(col.tempXMin, col.tempXMax, value);
  const needleAngle = (value: number) => (.68 - 1.36 * value) * Math.PI;
  const sounding = new SpringScalar(0, { omega: 21, zeta: .96 });
  const beadX = new SpringScalar(tempX(evaluateAtmosphere(0).relativeTemperature), { omega: 32, zeta: .92 });
  const needle = new SpringScalar(pointer.rotation.y, { omega: 21, zeta: .86 });
  const drive = new MuseumPhaseControls(new RotaryCrankControl({
    part: handwheel, partId: 'sounding-wheel', label: '探空手轮 · 转动调整高度', axis: 'x',
    turnsPerPhase: 4, teethPerTurn: 0,
  }), new LinearSliderControl({
    part: carriage, partId: 'probe', label: '探空滑块 · 上下拖动', frame: model.metricRoot,
    start: new T.Vector3(carriage.position.x, col.yMin, carriage.position.z),
    end: new T.Vector3(carriage.position.x, col.yMax, carriage.position.z),
  }));
  const mechanismBounds = new T.Box3().setFromObject(dial).expandByObject(handwheel).expandByObject(bead);
  const exhibitBounds = new T.Box3().setFromObject(model.group);
  const mechanism = museumFocus('sounding-drive', '温度表与手轮', [handwheel, dial], new T.Vector3(.25, .44, 1));
  function zone(target: string, label: string, lo: number, hi: number, xMax: number) {
    return {
      target, label, direction: new T.Vector3(.04, .28, 1),
      bounds() {
        model.metricRoot.updateWorldMatrix(true, false);
        return new T.Box3(new T.Vector3(-.043, height(lo), -.018), new T.Vector3(xMax, height(hi), .021))
          .applyMatrix4(model.metricRoot.matrixWorld);
      },
    };
  }
  const lower = zone('troposphere', '对流层与气温曲线', 0, ATMOSPHERE_BOUNDARIES[1] + .055, .057);
  const ozone = zone('ozone', '平流层与气温曲线', ATMOSPHERE_BOUNDARIES[1], ATMOSPHERE_BOUNDARIES[2], col.tempXMax);
  const tips = [...keys, { part: dial, partId: mechanism.target, label: '温度表 · 点击近看', phase: null }];

  const scope = new VfxDisposables();
  const weather = new T.Group();
  weather.name = 'ATMOS_LayerMotion';
  model.metricRoot.add(weather);
  const clouds = [-.030, -.019].map((x, i) => {
    const plume = scope.add(new VapourPlume({
      count: 19, origin: new T.Vector3(x, col.yMin + .003, -.004 + i * .003), height: .008,
      spread: .0024, size: .0041, color: '#d9e4dd', speed: .32 + i * .045, intensity: 0,
    }));
    weather.add(plume);
    return plume;
  });
  const horizontal = [0, 1].map(i => {
    const y = height(.34 + i * .13);
    const line = scope.add(new FlowRibbonMesh([
      new T.Vector3(-.036, y, .005 - .004 * i), new T.Vector3(-.024, y + .0005, .003),
      new T.Vector3(-.009, y, .005 - .004 * i),
    ], { normal: new T.Vector3(0, 0, 1), width: .0019, opacity: 0, repeat: 3, speed: i === 0 ? .59 : -.41,
      colorStart: '#97d1cb', colorEnd: '#72a8b4' }));
    weather.add(line);
    return line;
  });
  const aurora = [0, 1, 2].map(i => {
    const points = Array.from({ length: 7 }, (_, j) => new T.Vector3(
      -.035 + j * .0043, height(.73 + .045 * i) + .0034 * Math.sin(j * .8 + i), -.005 + .003 * i,
    ));
    const light = scope.add(new FlowRibbonMesh(points, { normal: new T.Vector3(0, 0, 1), width: .0027,
      opacity: 0, repeat: 2.5, speed: .16 + .04 * i, colorStart: '#8bc4a0', colorEnd: '#908cbb' }));
    weather.add(light);
    return light;
  });
  const emphasis = [0, 1, 2].map((_, i) => new SpringScalar(i === 0 ? 1 : 0, { omega: 13, zeta: 1 }));
  let currentBand = 0;
  let reveal = 1;

  return {
    exhibitBounds, mechanismBounds,
    focusTargets: [{ target: 'overview', label: '全层垂直大气柱', bounds: exhibitBounds }, lower, ozone, mechanism],
    setState(phase) {
      const state = evaluateAtmosphere(phase);
      sounding.target = state.phase;
      drive.setPhase(state.phase);
    },
    tick(dt, reduced) {
      sounding.step(dt, reduced);
      const state = evaluateAtmosphere(sounding.value);
      if (state.selection !== currentBand) {
        playGearTick(reduced);
        currentBand = state.selection;
      }
      carriage.position.y = height(state.phase);
      beadX.target = tempX(state.relativeTemperature);
      beadX.step(dt, reduced);
      bead.position.set(beadX.value, carriage.position.y, col.tempZ);
      needle.target = needleAngle(state.relativeTemperature);
      needle.step(dt, reduced);
      pointer.rotation.y = needle.value;
      handwheel.rotation.x = state.phase * Math.PI * 8;
      keys.forEach((key, i) => { key.part.position.y = key.home - (state.selection === i ? .0015 : 0); });
      emphasis.forEach((spring, i) => { spring.target = state.selection === i ? 1 : 0; spring.step(dt, reduced); });
      clouds.forEach(plume => {
        plume.visible = emphasis[0].value * reveal > .015;
        plume.setIntensity(.88 * emphasis[0].value * reveal);
        plume.tick(dt, reduced);
      });
      [horizontal, aurora].forEach((band, i) => band.forEach(ribbon => {
        const opacity = (i === 0 ? .78 : .53) * emphasis[i + 1].value * reveal;
        ribbon.visible = opacity > .015;
        ribbon.setOpacity(opacity);
        ribbon.tick(dt, reduced);
      }));
      return drive.tick(dt, reduced);
    },
    setUnfold(progress) { reveal = StagedUnfold.sample(progress).effects; },
    isSettled: () => drive.isSettled() && sounding.settled && beadX.settled && needle.settled,
    onPointerHover: ray => drive.onPointerHover(ray) ?? museumPartHover(ray, tips),
    onPointerDown: ray => drive.onPointerDown(ray),
    onPointerMove(ray, reduced) {
      const change = drive.onPointerMove(ray, reduced);
      return change ? { ...change, foleyHandled: true } : null;
    },
    onPointerUp(ray, moved, reduced) {
      const motion = drive.onPointerUp(ray, moved, reduced);
      if (moved || motion) return motion;
      const hit = pickMuseumPart(ray, tips)?.tip;
      if (!hit) return null;
      return hit.phase === null ? { focusTarget: mechanism.target } : { phase: hit.phase, selection: hit.selection };
    },
    onPointerCancel: () => drive.onPointerCancel(),
    defaultDirection(view, mechanism) {
      return mechanism ? new T.Vector3(.55, .56, 1.12) : new T.Vector3(.18, view === 'book' ? 1.10 : .48, 1.24);
    },
    dispose() { scope.dispose(); weather.removeFromParent(); },
  };
}
