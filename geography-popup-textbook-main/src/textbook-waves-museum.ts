import { THREE as T } from './reference/engine.js';
import wavesSpec from './assets/waves-instrument.json';
import { evaluateWave, waveHeightAt, waveParticleAt, WAVE_GEOMETRY } from './textbook-wave-model';
import { museumFocus, museumPartHover, pickMuseumPart, RotaryCrankControl } from './textbook-museum-interaction';
import { solveSliderCrank, SpringScalar, StagedUnfold } from './textbook-museum-kinematics';
import { wetSurface } from './textbook-museum-materials';
import { FlowRibbonMesh, VfxDisposables } from './textbook-museum-vfx';
import type { MuseumController } from './textbook-tide-instrument';
import type { loadMuseumExhibit } from './textbook-museum-mount';
import type { BufferGeometry, Mesh, MeshStandardMaterial } from 'three';

const tank = wavesSpec.tank;
const spanX = tank.xMax - tank.xMin;
const shoreStart = tank.xMax - .022;
const shoreTop = .040;
const waveNumber = 2 * Math.PI / WAVE_GEOMETRY.wavelength;
const precision = (value: number) => value.toFixed(9);

function bindWaveSurface(material: MeshStandardMaterial) {
  const cycle = { value: 0 }, time = { value: 0 };
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.uWaveCycle = cycle;
    shader.uniforms.uFoamTime = time;
    // Invert the same monotone Gerstner coordinate as waveHeightAt.
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uWaveCycle;
        varying vec4 vFlume;
        vec2 flumeHeight(float x) {
          float k = ${precision(waveNumber)}, amplitude = ${precision(WAVE_GEOMETRY.amplitude)};
          float q = 100.0 * clamp((x - ${precision(tank.xMin)}) / ${precision(spanX)}, 0.0, 1.0);
          float low = q - amplitude, high = q + amplitude, offset = uWaveCycle * 6.283185307;
          for (int i = 0; i < 20; i++) {
            float mid = 0.5 * (low + high);
            if (mid - amplitude * sin(k * mid - offset) < q) low = mid; else high = mid;
          }
          float angle = k * 0.5 * (low + high) - offset;
          float dy = amplitude * ${precision(tank.yScale)} * cos(angle);
          float slope = -100.0 * amplitude * ${precision(tank.yScale)} * k * sin(angle)
            / (${precision(spanX)} * (1.0 - amplitude * k * cos(angle)));
          return vec2(dy, slope);
        }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec2 flume = flumeHeight(position.x);
        if (normal.y > 0.5) objectNormal = normalize(vec3(-flume.y, 1.0, 0.0));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float acrossDepth = clamp((position.y - ${precision(tank.yFloor)}) / ${precision(tank.yMean - tank.yFloor)}, 0.0, 1.0);
        transformed.y += flume.x * acrossDepth;
        vFlume = vec4(position.x, transformed.y, position.z, step(0.5, normal.y));`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFoamTime; varying vec4 vFlume;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float shelf = clamp((vFlume.x - ${precision(shoreStart)}) / ${precision(tank.xMax - shoreStart)}, 0.0, 1.0);
        float gap = vFlume.y - mix(${precision(tank.yFloor)}, ${precision(shoreTop)}, shelf);
        float rim = smoothstep(0.58, 0.9, shelf) * exp(-abs(gap) / 0.0017) * vFlume.w;
        float flecks = 0.5 + 0.5 * sin(vFlume.z * 1850.0 + 0.9 * sin(vFlume.z * 410.0 + uFoamTime * 1.4));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.91, 0.89), rim * smoothstep(0.30, 0.82, flecks) * 0.60);`);
  };
  material.customProgramCacheKey = () => key + ':museum-flume-gpu';
  material.needsUpdate = true;
  return { cycle, time };
}

export function bindWavesInstrument(model: Awaited<ReturnType<typeof loadMuseumExhibit>>): MuseumController {
  function part(name: string) {
    const object = model.scene.getObjectByName(name);
    if (!object) throw Error('Missing waves instrument part ' + name);
    return object;
  }

  const crank = part('WAVES_Crank'), grip = part('WAVES_Grip'), gear = part('WAVES_Gear');
  const paddle = part('WAVES_Paddle'), dial = part('WAVES_Dial'), pointer = part('WAVES_DialPointer');
  const water = part('WAVES_WaterSurface') as Mesh<BufferGeometry, MeshStandardMaterial>;
  const orb = part('WAVES_ParticleOrb'), deep = part('WAVES_DeepOrb');
  const keys = ['观察波形', '追踪水质点'].map((label, i) => {
    const partNode = part(`WAVES_Key_${i}`);
    return { part: partNode, partId: `wave-key-${i}`, label, selection: i, home: partNode.position.y };
  });
  const exhibitBounds = new T.Box3().setFromObject(model.group);
  const mechanismBounds = new T.Box3().setFromObject(crank).expandByObject(gear).expandByObject(paddle).expandByObject(dial);
  const drive = new RotaryCrankControl({
    part: crank, partId: 'wave-crank', label: '造波曲柄 · 旋转推进', axis: 'x', planeOffset: grip.position.x,
    turnsPerPhase: wavesSpec.crankTurns, teethPerTurn: Number(gear.userData.teeth) || 24,
  });
  const needle = new SpringScalar(pointer.rotation.y, { omega: 21, zeta: .88 });
  const shader = bindWaveSurface(water.material);
  water.castShadow = false;
  const restPaddle = paddle.position.x;
  const crankRadius = .0022, rodLength = .012;
  const neutral = solveSliderCrank(crankRadius, rodLength, -Math.PI / 2).displacement;
  // Keep the teaching marks on the inside of the front pane. The refracting
  // volume would otherwise hide the deep orbit at nearly every viewing angle.
  const zTrack = tank.zMax + .00044;
  const zMarker = zTrack + .00019;
  orb.scale.z *= .17;
  deep.scale.z *= .22;
  const toX = (x: number) => tank.xMin + x / 100 * spanX;
  const toY = (height: number) => tank.yMean + (height - WAVE_GEOMETRY.meanHeight) * tank.yScale;
  const scope = new VfxDisposables();
  const details = new T.Group();
  details.name = 'WAVES_DynamicOrbits';
  model.metricRoot.add(details);

  const shoreGeometry = scope.add(new T.BufferGeometry());
  const left = shoreStart, right = tank.xMax - .0003;
  const back = tank.zMin + .001, front = tank.zMax - .001;
  shoreGeometry.setAttribute('position', new T.Float32BufferAttribute([
    left, tank.yFloor, back, right, tank.yFloor, back, left, tank.yFloor, front,
    right, tank.yFloor, front, right, shoreTop, back, right, shoreTop, front,
  ], 3));
  shoreGeometry.setIndex([0, 2, 4, 2, 5, 4, 2, 3, 5, 0, 4, 1, 1, 4, 5, 1, 5, 3]);
  shoreGeometry.computeVertexNormals();
  const sand = scope.add(new T.MeshStandardMaterial({ color: '#c5ab80', roughness: .84 }));
  const moisture = wetSurface(sand, 'sand', new T.Matrix4());
  const shelf = new T.Mesh(shoreGeometry, sand);
  shelf.name = 'WAVES_ShallowShelf';
  details.add(shelf);

  const trails = [0, 8].map(depth => {
    const points = Array.from({ length: 28 }, (_, i) => {
      const particle = waveParticleAt({ cyclePhase: i / 28 }, WAVE_GEOMETRY.particleRestX, depth);
      return new T.Vector3(toX(particle.x), toY(particle.height), zTrack);
    });
    const trail = scope.add(new FlowRibbonMesh(points, {
      closed: true, normal: new T.Vector3(0, 0, 1), width: depth === 0 ? .00095 : .00064,
      colorStart: depth === 0 ? '#eac08b' : '#81d9cd', colorEnd: depth === 0 ? '#d8954a' : '#50b7bc',
      repeat: 1, speed: .27,
    }));
    trail.name = depth === 0 ? 'WAVES_OrbitRing' : 'WAVES_DeepOrbitRing';
    details.add(trail);
    return trail;
  });
  const equilibrium = new T.Vector3(toX(WAVE_GEOMETRY.particleRestX), tank.yMean, zTrack);
  const radiusGeometry = scope.add(new T.BufferGeometry().setFromPoints([equilibrium, equilibrium.clone()]));
  const radiusLine = new T.Line(radiusGeometry, scope.add(new T.LineBasicMaterial({
    color: '#dc9b57', transparent: true, opacity: .78, depthWrite: false,
  })));
  radiusLine.name = 'WAVES_OrbitRadius';
  radiusLine.renderOrder = 1;
  radiusLine.frustumCulled = false;
  radiusLine.raycast = () => {};
  details.add(radiusLine);
  let observing = false;
  const track = {
    ...museumFocus('depth-pair', '水质点圆周轨迹特写', trails, new T.Vector3(.08, .30, 1)),
    onEnter() { observing = true; }, onLeave() { observing = false; },
  };
  const mechanism = museumFocus('wavemaker', '造波偏心推板机构', [crank, gear, paddle], new T.Vector3(-.7, .42, 1));
  const tips = [...keys,
    { part: dial, partId: mechanism.target, label: '造波表 · 查看偏心推板', selection: null },
    { part: orb, partId: track.target, label: '表层水质点 · 追踪闭合轨道', selection: 1 },
    { part: deep, partId: track.target, label: '深层水质点 · 对照轨道衰减', selection: 1 },
  ];
  let phase = 0, selection = 0, elapsed = 0, age = 0, idleCycle = 0, reveal = 1;
  let movingPaddle = false;

  function tick(dt: number, reduced: boolean) {
    age += dt;
    const live = !reduced && !drive.dragging && drive.isSettled() && age > .23 && (phase > .01 || selection === 1);
    if (live) idleCycle = (idleCycle + dt * .095) % 1;
    if (!reduced) elapsed += dt;
    // The bookmark is the selected cycle. Ambient travel stops at that cycle when motion is reduced.
    const visual = reduced ? phase : (phase + idleCycle) % 1;
    const state = evaluateWave(visual, selection);
    shader.cycle.value = state.cyclePhase;
    shader.time.value = moisture.time.value = reduced ? 0 : elapsed;
    const deepParticle = waveParticleAt(state, WAVE_GEOMETRY.particleRestX, 8);
    orb.position.set(toX(state.particle.x), toY(state.particle.height), zMarker);
    deep.position.set(toX(deepParticle.x), toY(deepParticle.height), zMarker);
    const highlighted = selection === 1 || observing;
    trails.forEach((trail, i) => {
      trail.setOpacity((highlighted ? 1 - i * .18 : .31 - i * .13) * reveal);
      trail.tick(dt, reduced);
    });
    radiusLine.visible = highlighted && reveal > .1;
    const position = radiusGeometry.getAttribute('position');
    position.setXYZ(1, orb.position.x, orb.position.y, zTrack);
    position.needsUpdate = true;
    const angle = (phase + (reduced ? 0 : idleCycle)) * wavesSpec.crankTurns * 2 * Math.PI;
    crank.rotation.x = angle;
    gear.rotation.z = -.7 * angle;
    const nextPaddle = restPaddle + solveSliderCrank(crankRadius, rodLength, angle - Math.PI / 2).displacement - neutral;
    movingPaddle = live && Math.abs(nextPaddle - paddle.position.x) > .00001;
    paddle.position.x = nextPaddle;
    moisture.level.value = toY(waveHeightAt(state, ((shoreStart + tank.xMax) * .5 - tank.xMin) / spanX * 100));
    needle.step(dt, reduced);
    pointer.rotation.y = needle.value;
    return drive.tick(dt, reduced);
  }

  return {
    exhibitBounds, mechanismBounds,
    focusTargets: [{ target: 'overview', label: '波谷波峰全貌', bounds: exhibitBounds }, track, mechanism],
    setState(nextPhase, nextSelection) {
      const state = evaluateWave(nextPhase, nextSelection);
      if (state.phase !== phase || state.selection !== selection) { age = 0; idleCycle = 0; }
      phase = state.phase; selection = state.selection;
      drive.setPhase(phase);
      needle.target = (.68 - 1.36 * phase) * Math.PI;
      keys.forEach(key => { key.part.position.y = key.home - (key.selection === selection ? .0015 : 0); });
    },
    setUnfold(progress) { reveal = StagedUnfold.sample(progress).effects; },
    tick,
    isSettled: () => !movingPaddle && needle.settled && drive.isSettled(),
    onPointerHover: ray => drive.onPointerHover(ray) ?? museumPartHover(ray, tips),
    onPointerDown: ray => drive.onPointerDown(ray),
    onPointerMove: (ray, reduced) => drive.onPointerMove(ray, reduced),
    onPointerUp(ray, moved, reduced) {
      const motion = drive.onPointerUp(ray, moved, reduced);
      if (motion && !moved) return { toggleMechanism: true };
      if (moved) return motion;
      const hit = pickMuseumPart(ray, tips)?.tip;
      if (!hit) return null;
      if (hit.part === dial) return { focusTarget: mechanism.target };
      if (hit.part === orb || hit.part === deep) return { selection: selection === 1 ? 0 : 1, keepPhase: true };
      return { selection: hit.selection ?? 0 };
    },
    onPointerCancel: () => drive.onPointerCancel(),
    defaultDirection(view, mechanism) {
      return mechanism ? new T.Vector3(-.72, .5, 1.12) : new T.Vector3(.2, view === 'book' ? 1.12 : .62, 1.18);
    },
    dispose() { scope.dispose(); details.removeFromParent(); },
  };
}
