import { THREE as T } from './reference/engine.js';
import earthSpec from './assets/earth-instrument.json';
import { EARTH_LAYER_NAMES, evaluateEarthLayers } from './textbook-astronomy-model';
import { playBrassClick } from './textbook-foley';
import { museumFocus, museumPartHover, pickMuseumPart, RotaryCrankControl } from './textbook-museum-interaction';
import { SpringScalar } from './textbook-museum-kinematics';
import { VfxDisposables } from './textbook-museum-vfx';
import type { MuseumController } from './textbook-tide-instrument';
import type { loadMuseumExhibit } from './textbook-museum-mount';
import type { Mesh, MeshStandardMaterial } from 'three';

const boundaryMarks = [.075, .55] as const;
const railTravel = .073;
const wheelTurns = 1.35;

/** Qualitative P/S speed traces on the same depth axis as the brass guide. */
function makeVelocityScale() {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 232;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f1e8d0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const x = (n: number) => 28 + n * 712;
  const y = (n: number) => 164 - n * 116;
  ctx.strokeStyle = '#877359';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, 744, 208);
  ctx.strokeStyle = '#b2a385';
  ctx.setLineDash([6, 6]);
  for (const mark of boundaryMarks) {
    ctx.beginPath(); ctx.moveTo(x(mark), 38); ctx.lineTo(x(mark), 166); ctx.stroke();
  }
  ctx.setLineDash([]);
  const trace = (color: string, points: number[][]) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.beginPath();
    points.forEach(([d, speed], i) => i ? ctx.lineTo(x(d), y(speed)) : ctx.moveTo(x(d), y(speed)));
    ctx.stroke();
  };
  trace('#a35c39', [[0,.33],[.075,.4],[.075,.53],[.24,.62],[.55,.86],[.55,.57],[.84,.72],[.84,.82],[1,.89]]);
  trace('#32757f', [[0,.19],[.075,.22],[.075,.32],[.24,.37],[.55,.47],[.55,0]]);
  ctx.fillStyle = '#393225';
  ctx.font = '31px FieldSerif, SimSun, serif';
  ctx.fillText('莫霍面', x(.075) - 23, 198);
  ctx.fillText('古登堡面', x(.55) - 44, 198);
  ctx.fillText('波速示意', 597, 198);
  ctx.fillStyle = '#a35c39'; ctx.fillText('P', x(.33), 63);
  ctx.fillStyle = '#32757f'; ctx.fillText('S', x(.33), 104);
  ctx.fillText('S 波中断', x(.62), 149);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function bindEarthInstrument(model: Awaited<ReturnType<typeof loadMuseumExhibit>>): MuseumController {
  function part(name: string) {
    const object = model.scene.getObjectByName(name);
    if (!object) throw Error('Missing earth instrument part ' + name);
    return object;
  }

  const scope = new VfxDisposables();
  const layerNodes = ['Crust', 'Mantle', 'OuterCore', 'InnerCore'].map(name => part('EARTH_' + name));
  const layers = layerNodes.map((part, i) => {
    const glow: MeshStandardMaterial[] = [];
    part.traverse(node => {
      const mesh = node as Mesh;
      if (!mesh.isMesh) return;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const copies = materials.map(source => {
        if (!('isMeshStandardMaterial' in source)) return source;
        const copy = scope.add((source as MeshStandardMaterial).clone());
        copy.onBeforeCompile = source.onBeforeCompile;
        copy.customProgramCacheKey = source.customProgramCacheKey.bind(source);
        copy.emissive.set('#855c28');
        copy.emissiveIntensity = 0;
        glow.push(copy);
        return copy;
      });
      mesh.material = Array.isArray(mesh.material) ? copies : copies[0];
    });
    return {
      part, partId: `layer-${i}`, label: `${EARTH_LAYER_NAMES[i]} · 点击移出观察`, selection: Math.min(3, i + 1), glow,
      home: part.position.clone(), range: earthSpec.extractTravel[i + 1] ?? 0,
      travel: new SpringScalar(0, { omega: 18, zeta: .9, epsilon: .00009 }),
      exposure: new SpringScalar(0, { omega: 19, zeta: .87, epsilon: .00006 }),
    };
  });
  const [crust, mantle, outerCore, innerCore] = layerNodes;
  const carriage = part('EARTH_Carriage');
  const handwheel = part('EARTH_Handwheel');
  const dial = part('EARTH_SelectorDial');
  const pointer = part('EARTH_SelectorPointer');
  const keys = ['完整', '地壳', '地幔', '地核'].map((label, i) => {
    const key = part(`EARTH_Key_${i}`);
    return { part: key, partId: `key-${i}`, label: `${label} · 切换观察`, selection: i, home: key.position.y };
  });
  const drive = new RotaryCrankControl({
    part: handwheel, partId: 'wheel', label: '深度手轮 · 拖动查看波速示意', axis: 'x', planeOffset: .005,
    turnsPerPhase: wheelTurns, teethPerTurn: 0,
  });
  const baseCarriageX = carriage.position.x;
  const carriageSpring = new SpringScalar(0, { omega: 20, zeta: .88, epsilon: .00009 });
  const dialSpring = new SpringScalar(pointer.rotation.y, { omega: 22, zeta: .7 });
  const texture = scope.add(makeVelocityScale());
  const plate = new T.Mesh(scope.add(new T.PlaneGeometry(railTravel + .005, .017)),
    scope.add(new T.MeshBasicMaterial({ map: texture, toneMapped: false })));
  plate.name = 'EARTH_VelocityDepthScale';
  plate.position.set(baseCarriageX + railTravel / 2, .01335, .019);
  plate.rotation.x = -Math.PI / 2;
  plate.raycast = () => {};
  const cursor = new T.Mesh(scope.add(new T.BoxGeometry(.0008, .0012, .018)),
    scope.add(new T.MeshStandardMaterial({ color: '#ba8a42', metalness: .72, roughness: .26 })));
  cursor.name = 'EARTH_DepthCursor';
  cursor.position.set(baseCarriageX, .0145, .019);
  model.metricRoot.add(plate, cursor);

  let selection = 0;
  let phase = 0;
  let positionFromWheel = false;
  let directLayer = -1;
  let section: 'moho' | 'core' | null = null;
  let tappedBoundary = false;
  const applySection = () => {
    const state = evaluateEarthLayers(selection);
    layers.forEach(({ part }, i) => { part.visible = section === 'moho' ? true : section === 'core' ? i >= 2 : state.layers[i].visible; });
  };
  const moho = museumFocus('moho', '莫霍面与软流圈', [crust, mantle], new T.Vector3(.24, .46, 1));
  const core = museumFocus('core', '内核与外核液态阻断区', [outerCore, innerCore], new T.Vector3(.24, .4, 1));
  const wheel = museumFocus('depth-drive', '侧置波速手轮表盘', [handwheel, dial, plate, carriage], new T.Vector3(.88, .62, 1));
  const mechanismBounds = new T.Box3();
  for (const object of [handwheel, dial, carriage, plate]) mechanismBounds.expandByObject(object);
  const exhibitBounds = new T.Box3().setFromObject(model.group);
  const tips = [...keys, ...layers, { part: dial, partId: 'selector', label: '观察表盘 · 切换圈层', selection: 0 }];

  function setState(nextPhase: number, nextSelection: number) {
    const next = evaluateEarthLayers(nextSelection).selection;
    if (directLayer >= 0 && layers[directLayer].selection !== next) directLayer = -1;
    if (selection !== next) positionFromWheel = false;
    selection = next;
    if (positionFromWheel) tappedBoundary ||= boundaryMarks.some(mark => (phase < mark) !== (nextPhase < mark));
    phase = nextPhase;
    if (!drive.dragging || positionFromWheel) drive.setPhase(phase);
    applySection();
    for (const [i, layer] of layers.entries()) {
      layer.travel.target = selection === i + 1 ? layer.range : 0;
      layer.exposure.target = directLayer === i ? .008 : 0;
    }
    carriageSpring.target = positionFromWheel ? phase * railTravel : earthSpec.extractTravel[selection];
    dialSpring.target = .54 * Math.PI - selection * 1.08 * Math.PI / 3;
    keys.forEach(key => { key.part.position.y = key.home - (key.selection === selection ? .0015 : 0); });
  }

  return {
    exhibitBounds, mechanismBounds, setState,
    focusTargets: [
      { ...moho, onEnter() { section = 'moho'; applySection(); }, onLeave() { section = null; applySection(); } },
      { ...core, onEnter() { section = 'core'; applySection(); }, onLeave() { section = null; applySection(); } },
      wheel,
    ],
    tick(dt, reduced) {
      for (const { part, travel, exposure, home, range, glow } of layers) {
        travel.step(dt, reduced);
        exposure.step(dt, reduced);
        part.position.set(home.x + travel.value, home.y + (range ? .003 * travel.value / range : 0) + .22 * exposure.value,
          home.z + exposure.value);
        glow.forEach(material => { material.emissiveIntensity = .23 * T.MathUtils.clamp(exposure.value / .008, 0, 1); });
      }
      carriageSpring.step(dt, reduced);
      carriage.position.x = baseCarriageX + carriageSpring.value;
      cursor.position.x = carriage.position.x;
      handwheel.rotation.x = positionFromWheel ? phase * wheelTurns * Math.PI * 2 : carriageSpring.value * 110;
      if (tappedBoundary && !reduced) { playBrassClick(); dialSpring.velocity += .48; }
      tappedBoundary = false;
      dialSpring.step(dt, reduced);
      pointer.rotation.y = dialSpring.value;
      return drive.tick(dt, reduced);
    },
    isSettled: () => drive.isSettled() && carriageSpring.settled && dialSpring.settled &&
      layers.every(layer => layer.travel.settled && layer.exposure.settled),
    onPointerHover: ray => drive.onPointerHover(ray) ?? museumPartHover(ray, tips),
    onPointerDown(ray) {
      if (!drive.onPointerDown(ray)) return false;
      // Match the beginning of the depth scrub to the real position of the guide.
      drive.setPhase(T.MathUtils.clamp(carriageSpring.value / railTravel, 0, 1));
      return true;
    },
    onPointerMove(ray, reduced) {
      const moved = drive.onPointerMove(ray, reduced);
      if (moved) positionFromWheel = true;
      return moved;
    },
    onPointerCancel: () => drive.onPointerCancel(),
    onPointerUp(ray, moved, reduced) {
      const drag = drive.onPointerUp(ray, moved, reduced);
      if (moved) return drag;
      if (drag || drive.onPointerHover(ray)) { directLayer = -1; return { selection: selection === 1 ? 0 : 1 }; }
      const hit = pickMuseumPart(ray, tips)?.tip;
      if (!hit) return null;
      if (hit.part === dial) { directLayer = -1; return { selection: (selection + 1) % 4 }; }
      const index = layerNodes.indexOf(hit.part);
      if (index < 0) { directLayer = -1; return { selection: hit.selection }; }
      const active = directLayer === index;
      directLayer = active ? -1 : index;
      return { selection: active ? 0 : hit.selection, keepPhase: true };
    },
    defaultDirection(view, mechanism) {
      if (mechanism) return new T.Vector3(.55, .55, 1.05);
      return new T.Vector3(.24, view === 'book' ? 1.12 : .62, 1.15);
    },
    dispose() { plate.removeFromParent(); cursor.removeFromParent(); scope.dispose(); },
  };
}
