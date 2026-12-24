import { THREE as T } from './reference/engine.js';
import breezeSpec from './assets/breeze-instrument.json';
import { evaluateSeaBreeze, AFTERNOON, NIGHT } from './model';
import { museumFocus, museumPartHover, pickMuseumPart, RotaryCrankControl } from './textbook-museum-interaction';
import { SpringAngle, SpringScalar, StagedUnfold } from './textbook-museum-kinematics';
import { attachClothFlutter, FlowRibbonMesh, VfxDisposables } from './textbook-museum-vfx';
import type { MuseumController } from './textbook-tide-instrument';
import type { loadMuseumExhibit } from './textbook-museum-mount';
import type { Mesh } from 'three';

export function bindBreezeInstrument(model: Awaited<ReturnType<typeof loadMuseumExhibit>>): MuseumController {
  function part(name: string) {
    const object = model.scene.getObjectByName(name);
    if (!object) throw Error('Missing breeze instrument part ' + name);
    return object;
  }

  const crank = part('BREEZE_Crank');
  const gear = part('BREEZE_Gear');
  const dial = part('BREEZE_Dial');
  const dialPointer = part('BREEZE_DialPointer');
  const solarArm = part('BREEZE_SolarArm');
  const luminaries = ['BREEZE_Sun','BREEZE_Moon'].map(name => solarArm.getObjectByName(name)).filter(body=>body!==undefined);
  const flag = part('BREEZE_Flag');
  const mercLand = part('BREEZE_MercuryLand');
  const mercSea = part('BREEZE_MercurySea');
  const keys = [0, 1].map(i => {
    const key = part(`BREEZE_Key_${i}`);
    return { part: key, partId: `day-night-${i}`, label: i === 0 ? '白天 · 海风' : '夜晚 · 陆风',
      phase: i === 0 ? AFTERNOON : NIGHT, selection: i, home: key.position.y };
  });
  const exhibitBounds = new T.Box3().setFromObject(model.group);
  const mechanismBounds = new T.Box3().setFromObject(crank).expandByObject(gear).expandByObject(dial);
  const focusTargets = [
    { target: 'overview', label: '海陆风全景', bounds: exhibitBounds },
    museumFocus('flag', '海岸风旗', [flag, part('CoastFlagpole')], new T.Vector3(.06, .30, 1)),
    museumFocus('pressure', '陆海气压计', [part('MercScale_Land'), part('MercScale_Sea'), solarArm], new T.Vector3(.04, .30, 1)),
  ];
  const drive = new RotaryCrankControl({
    part: crank, partId: 'crank', label: '摇柄 · 转动调整时刻', axis: 'x', planeOffset: -.010,
    direction: -1, turnsPerPhase: breezeSpec.crankTurns, cyclic: true,
  });
  const scope = new VfxDisposables();
  const pennant = part('FlagPennant') as Mesh;
  // The fine fabric moves continuously while the pole and its collar remain rigid.
  pennant.castShadow = false;
  const cloth = scope.add(attachClothFlutter(pennant, 'x'));
  const pennantRoll = new SpringScalar(0, { omega: 12, zeta: .95 });
  flag.rotation.order = 'YXZ';
  const flagYaw = new SpringAngle(Math.PI, { omega: 14, zeta: .88 });
  const pressureLand = new SpringScalar(.6, { omega: 17, zeta: .88 });
  const pressureSea = new SpringScalar(.6, { omega: 17, zeta: .88 });
  const flow = [new SpringScalar(0, { omega: 12, zeta: 1 }), new SpringScalar(0, { omega: 12, zeta: 1 })];
  const { xLand, xSea, yLow, yHigh, z } = breezeSpec.loop;
  const mid = (xLand + xSea) / 2;
  const groundLeg = (x: number) => yLow + .008 * (1 - T.MathUtils.smoothstep(x, xLand, mid));
  const loop = (landRises: boolean) => {
    const up = landRises ? xLand : xSea;
    const down = landRises ? xSea : xLand;
    const inset = (down - up) * .085;
    const yMid = yLow + (yHigh - yLow) * .36;
    const points = [
      [up, yMid], [up, yHigh - .005], [up + inset, yHigh], [mid, yHigh],
      [down - inset, yHigh], [down, yHigh - .005], [down, groundLeg(down) + .004], [down - inset, groundLeg(down - inset)],
      [mid, groundLeg(mid)], [up + inset, groundLeg(up + inset)], [up, groundLeg(up) + .004],
    ].map(([x, y]) => new T.Vector3(x, y, z));
    const ribbon = scope.add(new FlowRibbonMesh(points, {
      normal: new T.Vector3(0, 0, 1), closed: true, width: .0031, repeat: 8, opacity: 0,
      colorStart: '#e79168', colorMiddle: '#75bdd0', colorMiddleAt: .36, colorEnd: '#e79168',
    }));
    ribbon.name = landRises ? 'BREEZE_SeaBreezeLoop' : 'BREEZE_LandBreezeLoop';
    model.metricRoot.add(ribbon);
    return ribbon;
  };
  const ribbons = [loop(true), loop(false)];
  let state = evaluateSeaBreeze({ phase: AFTERNOON, contrast: 1 });
  let unfold = StagedUnfold.sample(1);
  let armMoving = false;

  function setState(phase: number) {
    state = evaluateSeaBreeze({ phase, contrast: 1 });
    drive.setPhase(state.phase);
    const theta = state.phase * breezeSpec.crankTurns * Math.PI * 2;
    crank.rotation.x = -theta;
    gear.rotation.z = theta * .72;
    dialPointer.rotation.y = -state.phase * Math.PI * 2;
    const diff = T.MathUtils.clamp(state.delta / .65, -1, 1);
    pressureLand.target = .6 - .34 * diff;
    pressureSea.target = .6 + .34 * diff;
    if (state.direction !== 0) flagYaw.target = state.direction > 0 ? Math.PI : 0;
    pennantRoll.target = -.44 * (1 - T.MathUtils.smoothstep(state.strength, 0, .35));
    keys.forEach(key => { key.part.position.y = key.home - (key.selection === (state.direction < 0 ? 1 : 0) ? .0014 : 0); });
  }
  setState(AFTERNOON);

  return {
    exhibitBounds, mechanismBounds, focusTargets, setState,
    setUnfold(progress) {
      unfold = StagedUnfold.sample(progress);
      armMoving = progress < 1;
    },
    tick(dt, reduced) {
      flagYaw.step(dt, reduced);
      pennantRoll.step(dt, reduced);
      pressureLand.step(dt, reduced);
      pressureSea.step(dt, reduced);
      flag.rotation.y = flagYaw.value;
      flag.rotation.z = pennantRoll.value;
      mercLand.scale.y = pressureLand.value;
      mercSea.scale.y = pressureSea.value;
      solarArm.rotation.z = (state.phase - .5) * Math.PI * 2 + .62 * (1 - unfold.arms);
      for (const body of luminaries) body.rotation.z = -solarArm.rotation.z;
      cloth.setWindStrength(.46 * state.strength);
      cloth.tick(dt, reduced);
      ribbons.forEach((ribbon, i) => {
        const strength = flow[i];
        strength.target = state.direction === (i === 0 ? 1 : -1) ? state.strength : 0;
        strength.step(dt, reduced);
        const opacity = .86 * strength.value * unfold.effects;
        ribbon.visible = opacity > .01;
        ribbon.setOpacity(opacity);
        ribbon.setSpeed(.86 + 1.28 * strength.value);
        ribbon.tick(dt, reduced);
      });
      return drive.tick(dt, reduced);
    },
    isSettled: () => drive.isSettled() && !armMoving && flagYaw.settled && pennantRoll.settled && pressureLand.settled && pressureSea.settled,
    onPointerHover: ray => drive.onPointerHover(ray) ?? museumPartHover(ray, keys),
    onPointerDown: ray => drive.onPointerDown(ray),
    onPointerMove: (ray, reduced) => drive.onPointerMove(ray, reduced),
    onPointerUp(ray, moved, reduced) {
      const result = drive.onPointerUp(ray, moved, reduced);
      if (result && !moved) return { toggleMechanism: true };
      if (moved) return result;
      const key = pickMuseumPart(ray, keys)?.tip;
      return key ? { phase: key.phase, selection: key.selection } : null;
    },
    onPointerCancel: () => drive.onPointerCancel(),
    defaultDirection(view, mechanism) {
      return mechanism ? new T.Vector3(-.82, .51, 1) : new T.Vector3(-.22, view === 'book' ? 1.14 : .54, 1.24);
    },
    dispose() { scope.dispose(); },
  };
}
