import { THREE as T } from './reference/engine.js';
import orrerySpec from './assets/orrery-museum.json';
import { evaluateSolarSystem, PLANET_NAMES } from './textbook-astronomy-model';
import { museumFocus, museumPartHover, pickMuseumPart, RotaryCrankControl, type MuseumPartTip } from './textbook-museum-interaction';
import { AmbientLife, SpringAngle } from './textbook-museum-kinematics';
import type { MuseumController } from './textbook-tide-instrument';
import type { loadMuseumExhibit } from './textbook-museum-mount';

export function bindOrreryInstrument(model: Awaited<ReturnType<typeof loadMuseumExhibit>>): MuseumController {
  function part(name: string) {
    const object = model.scene.getObjectByName(name);
    if (!object) throw Error('Missing orrery instrument part ' + name);
    return object;
  }

  const crank = part('ORRERY_Crank');
  const grip = part('ORRERY_Grip');
  const dial = part('ORRERY_SelectorDial');
  const pointer = part('ORRERY_SelectorPointer');
  const driverStack = part('ORRERY_DriverStack');
  const sun = part('ORRERY_Sun');
  const sunSphere = part('SunSphereMesh');

  const carriers = PLANET_NAMES.map((_, i) => part(`ORRERY_Carrier_${i}`));
  const planets = PLANET_NAMES.map((_, i) => part(`ORRERY_Planet_${i}`));
  const planetSurfaces = orrerySpec.planetKeys.map(key => part(`PlanetMesh_${key}`));
  const drivenGears = PLANET_NAMES.map((_, i) => part(`ORRERY_DrivenGear_${i}`));
  const orbitRings = PLANET_NAMES.map((_, i) => {
    const ring = part(`ORRERY_OrbitRing_${i}`) as any;
    if (ring.isMesh && ring.material) {
      ring.material = ring.material.clone();
    }
    return ring;
  });

  const restDrivenY = drivenGears.map(g => g.rotation.y);
  const restDriverY = driverStack.rotation.y;
  const sunScale = sunSphere.scale.clone();
  const restSpin = planetSurfaces.map(surface => surface.rotation.y);

  const mechanismBounds = new T.Box3();
  for (const obj of [dial, crank, driverStack, ...drivenGears]) mechanismBounds.expandByObject(obj);
  const exhibitBounds = new T.Box3().setFromObject(model.group);

  const CRANK_TURNS = 12;
  const drive = new RotaryCrankControl({
    part: crank, partId: 'crank', label: '木柄曲柄 · 拖动公转', axis: 'x', planeOffset: grip.position.x,
    turnsPerPhase: CRANK_TURNS, teethPerTurn: 2*orrerySpec.gearTeeth[0][0],
  });
  const needle = new SpringAngle(pointer.rotation.y, { omega: 19, zeta: .86 });
  const train = museumFocus('train', '轮系剖视', [driverStack, ...drivenGears], new T.Vector3(-.58, .38, 1));
  const wheelBounds = train.bounds;
  // Keep the crown in the top of the frame, leaving both gear stacks in front.
  train.bounds = () => {
    const box=typeof wheelBounds==='function'?wheelBounds():wheelBounds.clone();
    box.max.y+=.016*model.unitsPerMetre;
    return box;
  };
  const inner = museumFocus('inner-planets', '内太阳系', [sun, ...planets.slice(0, 4)], new T.Vector3(.12, 1.18, 1));
  const planetFocus = planets.map((part, i) => ({
    ...museumFocus(`planet-${i}`, PLANET_NAMES[i], [part], new T.Vector3(.19, i<2?2.65:i<4?1.55:1.04, 1)), part, showInMenu: false,
  }));
  const observationParts: MuseumPartTip[] = [
    { part: dial, partId: train.target, label: '选星盘 · 查看底部传动轮系', cursor: 'zoom-in' },
    { part: sun, partId: 'overview', label: '太阳 · 返回整体', cursor: 'zoom-in' },
    ...planets.map((part, i) => ({
      part, partId: planetFocus[i].target, label: `${PLANET_NAMES[i]} · 查看轨道与标本`, cursor: 'zoom-in' as const,
    })),
  ];
  let selected = 0;
  let elapsed = 0;
  let pulseAge = 2;

  function applyOrbitHighlight(activeIndex: number) {
    orbitRings.forEach((ring, i) => {
      const mat = ring?.material;
      if (!mat) return;
      if (i === activeIndex) {
        mat.emissive?.set?.('#7a591a');
        mat.emissiveIntensity = .55 + .62 * Math.exp(-4 * pulseAge) * (.65 + .35 * Math.cos(pulseAge * 22));
      } else {
        mat.emissive?.set?.('#000000');
        mat.emissiveIntensity = 0;
      }
    });
  }

  function setState(phase: number, selection: number) {
    const currentPhase = Math.max(0, Math.min(1, Number.isFinite(phase) ? phase : 0));
    drive.setPhase(currentPhase);
    const sys = evaluateSolarSystem(currentPhase);
    const crankAngle = currentPhase * CRANK_TURNS * Math.PI * 2;
    crank.rotation.x = crankAngle;
    driverStack.rotation.y = restDriverY - crankAngle;

    sys.bodies.forEach((body, i) => {
      carriers[i].rotation.y = -body.angle;
      const [driverTeeth, drivenTeeth] = orrerySpec.gearTeeth[i];
      drivenGears[i].rotation.y = restDrivenY[i] + crankAngle * (driverTeeth / drivenTeeth);
    });

    const clampedSel = Math.max(0, Math.min(8, Math.round(selection || 0)));
    if (clampedSel !== selected) pulseAge = 0;
    selected = clampedSel;
    const tickAngle = -0.78 * Math.PI + clampedSel * ((1.56 * Math.PI) / 8);
    needle.target = -tickAngle;
  }

  return {
    exhibitBounds,
    mechanismBounds,
    focusTargets: [{ target: 'overview', label: '整座行星仪', bounds: exhibitBounds }, train, inner, museumFocus('sun', '日心与轨道', [sun], new T.Vector3(.18, .94, 1)), ...planetFocus],
    setState,
    tick(dt, reduced) {
      if (!reduced && !drive.dragging) elapsed += dt;
      pulseAge = reduced ? 2 : Math.min(2, pulseAge + dt);
      needle.step(dt, reduced);
      pointer.rotation.y = needle.value;
      sunSphere.scale.copy(sunScale).multiplyScalar(1 + .25 * (AmbientLife.lampFlicker(elapsed, reduced) - 1));
      planetSurfaces.forEach((surface, i) => { surface.rotation.y = restSpin[i] + (reduced ? 0 : elapsed * (.14 + i * .028)); });
      applyOrbitHighlight(selected - 1);
      return drive.tick(dt, reduced);
    },
    isSettled: () => drive.isSettled() && needle.settled,
    onPointerHover: raycaster => drive.onPointerHover(raycaster) ?? museumPartHover(raycaster, observationParts),
    onPointerDown: raycaster => drive.onPointerDown(raycaster),
    onPointerMove: (raycaster, reduced) => drive.onPointerMove(raycaster, reduced),
    onPointerCancel: () => drive.onPointerCancel(),
    onPointerUp(raycaster, moved, reduced) {
      const drag = drive.onPointerUp(raycaster, moved, reduced);
      if (drag || moved) return drag;
      const hit = pickMuseumPart(raycaster, observationParts)?.tip;
      if (!hit) return null;
      if (hit.partId === train.target) return { focusTarget: train.target };
      if (hit.partId === 'overview') return { selection: 0, focusTarget: 'overview' };
      pulseAge = 0;
      return { selection: planets.indexOf(hit.part) + 1, focusTarget: hit.partId, keepPhase: true };
    },
    defaultDirection(view: 'book' | 'detail', mechanism: boolean) {
      if (mechanism) return new T.Vector3(0.85, 0.72, 1.05);
      return new T.Vector3(0.28, view === 'book' ? 1.24 : 0.88, 1.05);
    },
    dispose() {
      orbitRings.forEach(ring => ring?.material?.dispose?.());
    },
  };
}
