import { THREE as T } from './reference/engine.js';
import densitySpec from './assets/density-instrument.json';
import { evaluateDensityComparison } from './textbook-ground-process-model';
import { museumFocus, museumPartHover, pickMuseumPart } from './textbook-museum-interaction';
import { SpringScalar, StagedUnfold } from './textbook-museum-kinematics';
import { VapourPlume, VfxDisposables } from './textbook-museum-vfx';
import type { MuseumController } from './textbook-tide-instrument';
import type { loadMuseumExhibit } from './textbook-museum-mount';

export function bindDensityInstrument(model: Awaited<ReturnType<typeof loadMuseumExhibit>>): MuseumController {
  function part(name: string) {
    const object = model.scene.getObjectByName(name);
    if (!object) throw Error('Missing density instrument part ' + name);
    return object;
  }

  const beam = part('DENSITY_Beam');
  const panLeft = part('DENSITY_PanLeft');
  const panRight = part('DENSITY_PanRight');
  const waterLeft = part('DENSITY_WaterLeft') as any;
  const waterRight = part('DENSITY_WaterRight') as any;
  const glassLeft = part('DENSITY_GlassLeft') as any;
  const glassRight = part('DENSITY_GlassRight') as any;
  const coldProbe = part('DENSITY_ColdProbe');
  const saltIndicator = part('DENSITY_SaltIndicator');
  const keys = [0, 1, 2].map(i => part(`DENSITY_Key_${i}`));
  const tokensL = Array.from({ length: 9 }, (_, i) => part(`DENSITY_TokenL_${i}`));
  const tokensR = Array.from({ length: 13 }, (_, i) => part(`DENSITY_TokenR_${i}`));
  const restKeyY = keys.map(k => k.position.y);

  // Crisp optical translucent seawater shaders (renderOrder 0=tokens, 1=water, 2=glass)
  const scope = new VfxDisposables();
  const waterNormalMat = new T.MeshPhysicalMaterial({
    color: '#3e92a6',
    transparent: true,
    opacity: 0.52,
    roughness: 0.14,
    metalness: 0.02,
    ior: 1.333,
    depthWrite: false,
  });
  const waterRightMat = waterNormalMat.clone();
  scope.add(waterNormalMat);
  scope.add(waterRightMat);

  waterLeft.material = waterNormalMat;
  waterRight.material = waterRightMat;
  waterLeft.castShadow = waterRight.castShadow = false;
  waterLeft.renderOrder = waterRight.renderOrder = 1;
  glassLeft.renderOrder = glassRight.renderOrder = 2;
  for (const tk of [...tokensL, ...tokensR]) tk.renderOrder = 0;

  const mechanismBounds = new T.Box3();
  for (const obj of [beam, panRight]) mechanismBounds.expandByObject(obj);
  const exhibitBounds = new T.Box3().setFromObject(model.group);
  // Park each unused attachment on the walnut base, where it stays selectable.
  const parkedProbe = coldProbe.clone(true);
  const parkedSalt = saltIndicator.clone(true);
  parkedProbe.name = 'DENSITY_ColdProbeRack';
  parkedSalt.name = 'DENSITY_SaltIndicatorRack';
  parkedProbe.position.set(.043, .014, -.030);
  parkedSalt.position.set(.008, .014, -.031);
  model.metricRoot.add(parkedProbe, parkedSalt);
  const coolMist = scope.add(new VapourPlume({
    origin: new T.Vector3(.0005, .0245, 0), height: -.015, spread: .0063, size: .0048,
    count: 22, color: '#a3c7d7', speed: .39, intensity: 0,
  }));
  coolMist.name = 'DENSITY_ColdMist';
  const salt = scope.add(new VapourPlume({
    origin: new T.Vector3(0, .03, 0), height: -.022, spread: .0048, size: .0017,
    count: 22, color: '#fbe9c7', speed: .94, intensity: 0,
  }));
  salt.name = 'DENSITY_SaltFall';
  panRight.add(coolMist, salt);
  const fulcrum = museumFocus('balance-pivot', '双臂天平支点', [beam], new T.Vector3(.1, .33, 1));
  const comparison = museumFocus('reference-water', '左杯对比水体', [panLeft], new T.Vector3(-.24, .49, 1));
  const attachments = museumFocus('attachments', '加盐与冷却附件', () => [panRight,
    currentMode === 1 ? coldProbe : parkedProbe, currentMode === 2 ? saltIndicator : parkedSalt], new T.Vector3(.52, .65, 1));
  const accessoryTips = [
    ...[coldProbe, parkedProbe].map(part => ({ part, partId: 'temperature', label: '冷却铜管 · 切换降温', selection: 1 })),
    ...[saltIndicator, parkedSalt].map(part => ({ part, partId: 'salt', label: '盐剂阀 · 切换加盐', selection: 2 })),
  ];
  const panTips = [
    { part: panLeft, partId: 'reference', label: '左杯 · 复原同温同盐度', selection: 0 },
    { part: panRight, partId: 'comparison', label: '右杯 · 切换对比条件', selection: 1 },
    ...keys.map((part, i) => ({
      part, partId: `key-${i}`, label: ['同温同盐度', '右杯降温', '右杯加盐'][i] + ' · 按键', selection: i,
    })),
  ];

  const [pivX, pivY, pivZ] = densitySpec.pivot;
  const { arm, suspension } = densitySpec;

  let currentMode = 0;
  const balance = new SpringScalar(0, { omega: 8, zeta: .45 });
  const mistLevel = new SpringScalar(0, { omega: 12, zeta: .95 });
  let saltAge = 1;
  let reveal = 1;

  function applyBalanceAngle(a: number) {
    beam.rotation.z = a;
    // Left arm is at -arm along X -> rotates to (-arm*cos(a), -arm*sin(a))
    panLeft.position.set(
      pivX - arm * Math.cos(a),
      pivY - arm * Math.sin(a) - suspension,
      pivZ,
    );
    panRight.position.set(
      pivX + arm * Math.cos(a),
      pivY + arm * Math.sin(a) - suspension,
      pivZ,
    );
    panLeft.rotation.z = 0;
    panRight.rotation.z = 0;
  }

  function setState(_phase: number, selection: number) {
    const state = evaluateDensityComparison(Number.isFinite(selection) ? selection : 0);
    if (state.mode === 2 && currentMode !== 2) saltAge = 0;
    currentMode = state.mode;
    balance.target = state.angle;
    mistLevel.target = state.mode === 1 ? 1 : 0;

    tokensR.forEach((tok, idx) => {
      tok.visible = idx < state.massTokens[1];
    });
    coldProbe.visible = state.mode === 1;
    saltIndicator.visible = state.mode === 2;
    parkedProbe.visible = !coldProbe.visible;
    parkedSalt.visible = !saltIndicator.visible;

    waterRightMat.color.set(
      state.mode === 1 ? '#2972a6' : state.mode === 2 ? '#2c828a' : '#3e92a6',
    );
    waterRightMat.opacity = state.mode === 0 ? 0.44 : 0.48;

    keys.forEach((k, i) => {
      k.position.y = restKeyY[i] - (i === state.mode ? 0.0015 : 0);
    });
  }

  function tick(dt: number, reduced: boolean) {
    balance.step(dt, reduced);
    applyBalanceAngle(balance.value);
    mistLevel.step(dt, reduced);
    saltAge = reduced ? 1 : Math.min(1, saltAge + dt / .72);
    const mist = reduced ? .34 : .65;
    coolMist.visible = mistLevel.value * reveal > .02;
    coolMist.setIntensity(mist * mistLevel.value * reveal);
    coolMist.tick(dt, reduced);
    salt.visible = currentMode === 2 && saltAge < 1 && reveal > .02;
    salt.setIntensity(.86 * (1 - saltAge) * reveal);
    salt.tick(dt, reduced);
  }

  return {
    exhibitBounds,
    mechanismBounds,
    focusTargets: [fulcrum, comparison, attachments],
    setState,
    tick,
    isSettled: () => balance.settled,
    setUnfold(progress) { reveal = StagedUnfold.sample(progress).effects; },
    onPointerHover: ray => museumPartHover(ray, accessoryTips) ?? museumPartHover(ray, panTips),
    onPointerUp(raycaster, moved) {
      if (moved) return null;
      const accessory = pickMuseumPart(raycaster, accessoryTips)?.tip;
      if (accessory) return { selection: accessory.selection === currentMode ? 0 : accessory.selection };
      const hit = pickMuseumPart(raycaster, panTips)?.tip;
      return hit ? { selection: hit.part === panRight && currentMode === 1 ? 2 : hit.selection } : null;
    },
    defaultDirection(view: 'book' | 'detail', mechanism: boolean) {
      if (mechanism) return new T.Vector3(0.32, 0.36, 1.18);
      return new T.Vector3(0.16, view === 'book' ? 1.05 : 0.44, 1.25);
    },
    dispose() {
      scope.dispose();
      parkedProbe.removeFromParent();
      parkedSalt.removeFromParent();
    },
  };
}
