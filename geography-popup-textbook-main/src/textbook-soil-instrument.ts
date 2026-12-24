import { THREE as T } from './reference/engine.js';
import soilSpec from './assets/soil-instrument.json';
import { evaluateSoilPores } from './textbook-ground-process-model';
import { applySoilInfiltration } from './textbook-museum-materials';
import { museumFocus, museumPartHover, pickMuseumPart } from './textbook-museum-interaction';
import { SpringAngle, StagedUnfold } from './textbook-museum-kinematics';
import { playWaterDrop } from './textbook-foley';
import type { MuseumController } from './textbook-tide-instrument';
import type { loadMuseumExhibit } from './textbook-museum-mount';

export function bindSoilInstrument(model: Awaited<ReturnType<typeof loadMuseumExhibit>>): MuseumController {
  function part(name: string) {
    const object = model.scene.getObjectByName(name);
    if (!object) throw Error('Missing soil instrument part ' + name);
    return object;
  }

  const soilBlock = part('SOIL_Block') as any;
  const gauge = part('SOIL_Gauge');
  const gaugePointer = part('SOIL_GaugePointer');
  const droplet = part('SOIL_Droplet');
  const pipette = part('PipetteAssembly');
  const plaques = [0, 1, 2, 3].map(i => part(`SOIL_Plaque_${i}`));

  // Compute transform from SOIL_Block mesh vertices into metric exhibit root
  soilBlock.updateWorldMatrix(true, false);
  model.metricRoot.updateWorldMatrix(true, false);
  const meshToAssembly = model.metricRoot.matrixWorld.clone().invert().multiply(soilBlock.matrixWorld);
  const maskUrl = `${import.meta.env.BASE_URL}instruments/soil-infiltration-mask.png`;
  const infiltration = applySoilInfiltration(
    soilBlock.material,
    meshToAssembly,
    soilSpec.monolithBounds,
    maskUrl,
  );

  const mechanismBounds = new T.Box3();
  for (const obj of [gauge, droplet, ...plaques]) mechanismBounds.expandByObject(obj);
  const exhibitBounds = new T.Box3().setFromObject(model.group);
  const pointer = new SpringAngle(gaugePointer.rotation.y, { omega: 23, zeta: .88 });
  const wetFace = museumFocus('seepage', '孔隙渗流特写', [soilBlock], new T.Vector3(-.11, .35, 1));
  const pipetteFocus = museumFocus('pipette', '顶置玻璃滴管', [pipette, droplet], new T.Vector3(.18, .31, 1));
  const gaugeFocus = museumFocus('pressure-gauge', '指针压力表', [gauge, gaugePointer], new T.Vector3(.12, .39, 1));
  const plaqueLabels = ['矿物质', '有机质', '孔隙水', '孔隙空气'];
  const tips = [
    { part: pipette, partId: 'drip', label: '玻璃滴管 · 点击滴一滴水' },
    { part: gauge, partId: gaugeFocus.target, label: '压力表 · 点击近看' },
    ...plaques.map((part, i) => ({ part, partId: `plaque-${i}`, label: `${plaqueLabels[i]} · 观察对应孔隙` })),
  ];
  const rippleMaterial = new T.MeshBasicMaterial({ color: '#bce3e0', transparent: true, opacity: 0, depthWrite: false });
  const ripple = new T.Mesh(new T.TorusGeometry(.0018, .00015, 6, 34), rippleMaterial);
  ripple.name = 'SOIL_ImpactRipple';
  ripple.position.set(droplet.position.x, soilSpec.dropBottomY + .0012, droplet.position.z);
  ripple.rotation.x = -Math.PI / 2;
  ripple.renderOrder = 1;
  ripple.raycast = () => {};
  ripple.visible = false;
  model.metricRoot.add(ripple);
  droplet.traverse(object => { object.castShadow = false; });

  let currentMoisture = 0.50;
  let focusBand = 0;
  let elapsed = 0;
  let dropletClock = 0;
  let rippleAge = 1;
  let reveal = 1;

  function setState(phase: number, selection: number) {
    const p = Math.max(0, Math.min(1, Number.isFinite(phase) ? phase : 0));
    const poreState = evaluateSoilPores(Math.max(0, Math.min(2, Math.round(selection || 0))));
    currentMoisture = p > 0.005 ? (0.10 + 0.86 * p) : poreState.water;

    infiltration.setMoisture(currentMoisture);
    model.setMoistureFront(currentMoisture);

    // Dial normal is +Y in glTF with needle pointing -Z; sweep clockwise from left (-0.68*PI) to right (+0.68*PI)
    const tickAngle = -0.68 * Math.PI + currentMoisture * (1.36 * Math.PI);
    pointer.target = -tickAngle;
  }

  function tick(dt: number, reduced: boolean) {
    pointer.step(dt, reduced);
    gaugePointer.rotation.y = pointer.value;
    if (reduced) {
      droplet.position.y = soilSpec.dropTopY;
      droplet.scale.setScalar(1.0);
      ripple.visible = false;
      rippleAge = 1;
      infiltration.setTime(0);
      return;
    }
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    elapsed += clampedDt;
    infiltration.setTime(elapsed);

    // Calm falling water droplet loop scaled with active moisture
    const rate = 0.45 + 0.55 * currentMoisture;
    dropletClock += clampedDt * rate;
    if (dropletClock >= 1) {
      dropletClock %= 1;
      rippleAge = 0;
      playWaterDrop();
    }
    rippleAge += clampedDt;
    const impact = Math.min(1, rippleAge / .36);
    ripple.visible = impact < 1 && reveal > .1;
    ripple.scale.setScalar(.5 + 2.35 * impact);
    rippleMaterial.opacity = .54 * (1 - impact) ** 2 * reveal;
    if (dropletClock < 0.52) {
      // Pendant swell cleanly attached at pipette nozzle tip
      const s = 0.55 + (dropletClock / 0.52) * 0.55;
      droplet.position.y = soilSpec.dropTopY;
      droplet.scale.set(s, s * 1.1, s);
    } else {
      // Accelerate softly down into soil crater
      const tDrop = (dropletClock - 0.52) / 0.48;
      const y = soilSpec.dropTopY + (soilSpec.dropBottomY - soilSpec.dropTopY) * (tDrop * tDrop);
      droplet.position.y = y;
      droplet.scale.set(0.92, 1.22, 0.92);
    }
  }

  return {
    exhibitBounds,
    mechanismBounds,
    focusTargets: [
      { target: 'overview', label: '完整剖箱', bounds: exhibitBounds },
      { ...wetFace, onLeave() { focusBand = 0; infiltration.setFocusBand(0); } }, pipetteFocus, gaugeFocus,
    ],
    setState,
    tick,
    isSettled: () => pointer.settled,
    setUnfold(progress) { reveal = StagedUnfold.sample(progress).effects; droplet.visible = reveal > .05; },
    onPointerHover: raycaster => museumPartHover(raycaster, tips),
    onPointerUp(raycaster, moved, reduced) {
      if (moved) return null;
      const hit = pickMuseumPart(raycaster, tips)?.tip;
      if (!hit) return null;
      if (hit.part === pipette) {
        if (!reduced) dropletClock = Math.max(dropletClock, .53);
        return { phase: Math.min(1, (currentMoisture + .06 - .1) / .86), foleyHandled: true };
      }
      if (hit.part === gauge) return { focusTarget: gaugeFocus.target };
      const next = plaques.indexOf(hit.part) + 1;
      focusBand = focusBand === next ? 0 : next;
      infiltration.setFocusBand(focusBand);
      return { focusTarget: wetFace.target };
    },
    defaultDirection(view: 'book' | 'detail', mechanism: boolean) {
      if (mechanism) return new T.Vector3(0.45, 0.48, 1.15);
      return new T.Vector3(-0.26, view === 'book' ? 1.18 : 0.72, 1.12);
    },
    dispose() {
      infiltration.dispose();
      ripple.removeFromParent();
      ripple.geometry.dispose();
      rippleMaterial.dispose();
    },
  };
}
