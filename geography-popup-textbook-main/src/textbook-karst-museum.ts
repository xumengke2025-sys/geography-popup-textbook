import { THREE as T } from './reference/engine.js';
import karstSpec from './assets/karst-instrument.json';
import { evaluateKarst, karstSource, karstHeight, karstWaterPoint } from './textbook-karst-model';
import { museumFocus, museumPartHover, pickMuseumPart, RotaryCrankControl } from './textbook-museum-interaction';
import { SpringScalar, StagedUnfold } from './textbook-museum-kinematics';
import { FlowRibbonMesh, VfxDisposables } from './textbook-museum-vfx';
import { playValveHiss } from './textbook-foley';
import type { MuseumController } from './textbook-tide-instrument';
import type { loadMuseumExhibit } from './textbook-museum-mount';

export function bindKarstInstrument(model: Awaited<ReturnType<typeof loadMuseumExhibit>>): MuseumController {
  function part(name: string) {
    const object = model.scene.getObjectByName(name);
    if (!object) throw Error('Missing karst instrument part ' + name);
    return object;
  }

  const valve = part('KARST_Valve');
  const dial = part('KARST_Dial');
  const dialPointer = part('KARST_DialPointer');
  const cisternWater = part('KARST_CisternWater');
  const cisternMesh = cisternWater.children[0] as any;
  const specimens = [0, 1, 2, 3, 4, 5].map(i => part(`KARST_Specimen_${i}`));
  const rocks = [0, 1, 2, 3, 4, 5].map(i => part(`KARST_Rock_${i}`) as any);
  const keys = [0, 1, 2, 3, 4, 5].map(i => part(`KARST_Key_${i}`));
  const restKeyY = keys.map(k => k.position.y);
  const keySprings = keys.map(() => new SpringScalar(0, { omega: 24, zeta: .8 }));

  const tray = karstSpec.tray;
  const disposables: { dispose(): void }[] = [];
  const effects = new VfxDisposables();

  // Cistern rainwater material (`renderOrder = 1`, translucent beneath glass `renderOrder = 2`)
  const cisternMat = new T.MeshPhysicalMaterial({
    color: '#3a869b',
    transparent: true,
    opacity: 0.62,
    roughness: 0.12,
    ior: 1.333,
    depthWrite: false,
  });
  disposables.push(cisternMat);
  const waterClock = { value: 0 }, rippleStrength = { value: 0 };
  cisternMat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uWaterClock: waterClock, uRippleStrength: rippleStrength });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCistern;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCistern = vec3(position.xz, max(normal.y, 0.0));');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCistern; uniform float uWaterClock, uRippleStrength;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float radius = length(vCistern.xy - vec2(0.002, -0.001));
        float wave = pow(0.5 + 0.5 * sin(radius * 1780.0 - uWaterClock * 4.9), 4.0);
        diffuseColor.rgb += uRippleStrength * vCistern.z * wave * exp(-radius * 53.0) * vec3(0.028, 0.12, 0.15);`);
  };
  cisternMat.customProgramCacheKey = () => 'museum-karst-cistern-ripples';
  if (cisternMesh?.isMesh) {
    cisternMesh.material = cisternMat;
    cisternMesh.castShadow = false;
    cisternMesh.renderOrder = 1;
  }

  // Pre-cache pristine rest vertices & (u, v, initialH) per specimen for crisp non-drifting dissolution
  const rockCache = rocks.map((rock, k) => {
    const pos = rock.geometry.attributes.position;
    const orig = new Float32Array(pos.array.length);
    orig.set(pos.array);
    const count = pos.count;
    const isTop = new Uint8Array(count);
    const us = new Float32Array(count);
    const vs = new Float32Array(count);
    const profiles: ReturnType<typeof karstSource>[] = [];
    for (let i = 0; i < count; i++) {
      const ox = orig[i * 3];
      const oy = orig[i * 3 + 1];
      const oz = orig[i * 3 + 2];
      if (oy > 0.0006) {
        isTop[i] = 1;
        const u = Math.max(0, Math.min(1, ox / tray.width + 0.5));
        const v = Math.max(0, Math.min(1, oz / tray.depth + 0.5));
        us[i] = u;
        vs[i] = v;
        profiles[i] = karstSource(k, u, v);
      }
    }
    return { rock, pos, orig, count, isTop, us, vs, profiles };
  });

  // Dynamic rainwater droplets & surface runoff trails over specimen
  const dynRoot = new T.Group();
  dynRoot.name = 'KARST_DynamicRain';
  model.metricRoot.add(dynRoot);

  const DROP_COUNT = 27; // 3 lanes * (4 rain drops + 5 fissure drops)
  const dropGeom = new T.SphereGeometry(0.00068, 8, 6);
  const dropMat = new T.MeshStandardMaterial({
    color: '#8ce0f2',
    emissive: '#267890',
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.78,
    roughness: 0.14,
  });
  disposables.push(dropGeom, dropMat);
  const droplets = new T.InstancedMesh(dropGeom, dropMat, DROP_COUNT);
  droplets.name = 'KARST_WaterDroplets';
  droplets.instanceMatrix.setUsage(T.DynamicDrawUsage);
  droplets.frustumCulled = false;
  dynRoot.add(droplets);

  const streamLines = [0, 1, 2].map(lane => {
    const ribbon = effects.add(new FlowRibbonMesh([new T.Vector3(), new T.Vector3(.001, 0, 0)], {
      width: .002, segments: 48, opacity: 0, repeat: 5, speed: .76, colorStart: '#91c4b8', colorEnd: '#449db9',
    }));
    ribbon.name = `KARST_StreamLine_${lane}`;
    ribbon.visible = false;
    dynRoot.add(ribbon);
    return ribbon;
  });

  const mechanismBounds = new T.Box3();
  for (const obj of [valve, dial, cisternWater]) mechanismBounds.expandByObject(obj);
  const exhibitBounds = new T.Box3().setFromObject(model.group);

  const control = new RotaryCrankControl({ part: valve, partId: 'valve', label: '喷淋铜阀 · 旋转调节流水',
    axis: 'z', turnsPerPhase: 2, teethPerTurn: 16 });
  const surface = new SpringScalar(0, { omega: 22, zeta: 1, epsilon: .00018 });
  const needle = new SpringScalar(dialPointer.rotation.y, { omega: 21, zeta: .92 });
  let currentPhase = 0, currentSelection = 0;
  let displayState = evaluateKarst(0, 0);
  let surfaceDirty = true;
  let elapsed = 0;
  let reveal = 1;
  let hissPlayed = false;
  const dummy = new T.Object3D();
  const labels = ['溶沟', '洼地', '峰丛', '峰林', '孤峰', '残丘'];
  const keyTips = keys.map((part, i) => ({ part, partId: `key-${i}`, label: `${labels[i]} · 切换标本`, selection: i }));
  const runoffFocus = museumFocus('specimen', '石灰岩峰丛台面', () => [specimens[currentSelection]], new T.Vector3(.12, .86, 1));
  const cisternFocus = museumFocus('rain-valve', '雨水喷淋阀与蓄水池',
    [valve, cisternWater, ...[0, 1, 2].map(i => part(`DripNozzleStem_${i}`))], new T.Vector3(-.38, .57, 1));
  const fissureFocus = {
    target: 'fissures', label: '裂隙下渗沟槽', direction: new T.Vector3(.1, 1.16, 1),
    bounds() {
      const bounds = new T.Box3();
      for (const { inlet } of displayState.paths) {
        const { x, y, z } = toTrayWorld(inlet.u, inlet.v, inlet.height);
        bounds.expandByPoint(new T.Vector3(x - .006, y - .004, z - .006));
        bounds.expandByPoint(new T.Vector3(x + .006, y + .006, z + .006));
      }
      model.metricRoot.updateWorldMatrix(true, false);
      return bounds.applyMatrix4(model.metricRoot.matrixWorld);
    },
  };

  function toTrayWorld(u: number, v: number, h: number) {
    return {
      x: tray.centerX + (u - 0.5) * tray.width,
      y: tray.yBase + h * tray.heightScale,
      z: tray.centerZ + (v - 0.5) * tray.depth,
    };
  }

  function updateDroplets(state: ReturnType<typeof evaluateKarst>, clockPhase: number) {
    const active = state.waterStrength > 0.004 && reveal > .02;
    droplets.visible = active;
    if (!active) return;
    dropMat.opacity = .75 * reveal;

    let inst = 0;
    for (let lane = 0; lane < 3; lane++) {
      // 4 overhead rain drops from distributor nozzles onto slopes
      for (let r = 0; r < 4; r++) {
        const tRain = ((clockPhase * 3.6 + r / 4 + lane * 0.13) % 1) * 0.20;
        const pR = karstWaterPoint(state, lane, tRain);
        const w = toTrayWorld(pR.u, pR.v, pR.height);
        w.y = Math.min(tray.nozzleY - 0.001, w.y);
        dummy.position.set(w.x, w.y, w.z);
        dummy.scale.set(0.75, 1.35, 0.75);
        dummy.updateMatrix();
        droplets.setMatrixAt(inst++, dummy.matrix);
      }
      // 5 surface-to-fissure drops tracing the carved runnels
      for (let s = 0; s < 5; s++) {
        const tSurf = (clockPhase * 1.9 + s / 5 + lane * 0.09) % 1;
        const pS = karstWaterPoint(state, lane, tSurf);
        if (pS.stage === 'infiltration' && pS.height < state.paths[lane].inlet.height - 0.6) {
          dummy.position.set(0, -1, 0);
          dummy.scale.setScalar(0.0001);
        } else {
          const w = toTrayWorld(pS.u, pS.v, pS.height + 0.35);
          dummy.position.set(w.x, w.y, w.z);
          dummy.scale.set(1.05, 0.85, 1.05);
        }
        dummy.updateMatrix();
        droplets.setMatrixAt(inst++, dummy.matrix);
      }
    }
    droplets.instanceMatrix.needsUpdate = true;
  }

  function setState(phase: number, selection: number) {
    currentPhase = Math.max(0, Math.min(1, Number.isFinite(phase) ? phase : 0));
    const next = Math.max(0, Math.min(5, Math.round(Number.isFinite(selection) ? selection : 0)));
    if (next !== currentSelection) {
      surface.snap(0);
      surfaceDirty = true;
    }
    currentSelection = next;
    control.setPhase(currentPhase);
    surface.target = currentPhase;

    specimens.forEach((sp, i) => {
      sp.visible = i === currentSelection;
    });
    keySprings.forEach((spring, i) => { spring.target = i === currentSelection ? .0015 : 0; });

    // Lower cistern rainwater subtly as dissolution advances + turn valve & dial
    valve.rotation.z = currentPhase * Math.PI * 4.0;
    needle.target = .68 * Math.PI - currentPhase * 1.36 * Math.PI;
  }

  function updateSurface() {
    const state = displayState = evaluateKarst(surface.value, currentSelection);
    cisternWater.scale.y = 1 - .38 * state.phase;
    // Monotonic non-drifting rock dissolution on the visible specimen
    const c = rockCache[currentSelection];
    for (let i = 0; i < c.count; i++) {
      if (!c.isTop[i]) continue;
      const profile = c.profiles[i];
      const dh = Math.max(0, profile.initial - karstHeight(state, c.us[i], c.vs[i], profile));
      const newY = Math.max(0.0012, c.orig[i * 3 + 1] - dh * tray.heightScale);
      c.pos.setY(i, newY);
    }
    c.pos.needsUpdate = true;
    c.rock.geometry.computeVertexNormals();

    const startColor = new T.Color('#acd0bd').lerp(new T.Color('#8ed7db'), state.waterStrength);
    const endColor = new T.Color('#71b4a6').lerp(new T.Color('#428bb3'), state.waterStrength);
    state.paths.forEach((path, i) => {
      const ribbon = streamLines[i];
      ribbon.visible = path.points.length > 1 && state.waterStrength > .004;
      if (!ribbon.visible) return;
      ribbon.setPoints(path.points.map(point => {
        const { x, y, z } = toTrayWorld(point.u, point.v, point.height + .59);
        return new T.Vector3(x, y, z);
      }));
      ribbon.setColors(startColor, endColor);
    });
  }

  function tick(dt: number, reduced: boolean) {
    if (!reduced) elapsed += dt;
    const changed = surface.step(dt, reduced);
    if (surfaceDirty || changed || displayState.selection !== currentSelection) {
      updateSurface();
      surfaceDirty = false;
    }
    waterClock.value = reduced ? 0 : elapsed;
    rippleStrength.value = displayState.waterStrength;
    for (const ribbon of streamLines) {
      ribbon.setOpacity((.36 + .46 * displayState.waterStrength) * reveal);
      ribbon.tick(dt, reduced);
    }
    updateDroplets(displayState, (displayState.phase + (reduced ? 0 : elapsed * .22)) % 1);
    keys.forEach((key, i) => { keySprings[i].step(dt, reduced); key.position.y = restKeyY[i] - keySprings[i].value; });
    needle.step(dt, reduced);
    dialPointer.rotation.y = needle.value;
    return control.tick(dt, reduced);
  }

  setState(0, 0);
  return {
    exhibitBounds,
    mechanismBounds,
    focusTargets: [runoffFocus, cisternFocus, fissureFocus],
    setState,
    tick,
    setUnfold(progress) { reveal = StagedUnfold.sample(progress).effects; },
    isSettled: () => control.isSettled() && surface.settled && needle.settled && keySprings.every(spring => spring.settled),
    onPointerHover: ray => control.onPointerHover(ray) ?? museumPartHover(ray, [
      ...keyTips, { part: dial, partId: cisternFocus.target, label: '铜表盘 · 查看喷淋与蓄水' },
      { part: rocks[currentSelection], partId: 'limestone', label: '石灰岩台面 · 点击观察溶蚀' },
    ]),
    onPointerDown(ray) { hissPlayed = false; return control.onPointerDown(ray); },
    onPointerMove(ray, reduced) {
      const change = control.onPointerMove(ray, reduced);
      if (!hissPlayed && change?.phase !== undefined && Math.abs(change.phase - currentPhase) > .002) {
        playValveHiss(reduced);
        hissPlayed = true;
      }
      return change;
    },
    onPointerCancel: () => control.onPointerCancel(),
    onPointerUp(raycaster, moved, reduced) {
      const drag = control.onPointerUp(raycaster, moved, reduced);
      if (moved) return drag;
      if (drag || control.onPointerHover(raycaster)) {
        playValveHiss(reduced);
        return { phase: Math.min(1, currentPhase + .11), foleyHandled: true };
      }
      const hit = pickMuseumPart(raycaster, [
        ...keyTips, { part: dial, partId: cisternFocus.target, label: '铜表盘', selection: -1 },
        { part: rocks[currentSelection], partId: 'limestone', label: '石灰岩台面', selection: currentSelection },
      ])?.tip;
      if (!hit) return null;
      if (hit.selection < 0) return { focusTarget: cisternFocus.target };
      if (hit.selection !== currentSelection) return { selection: hit.selection };
      keySprings[currentSelection].velocity += .024;
      return { selection: currentSelection, phase: Math.min(1, currentPhase + .14), keepPhase: true };
    },
    defaultDirection(view: 'book' | 'detail', mechanism: boolean) {
      if (mechanism) return new T.Vector3(-0.68, 0.56, 1.10);
      return new T.Vector3(0.24, view === 'book' ? 1.18 : 0.72, 1.14);
    },
    dispose() {
      dynRoot.removeFromParent();
      droplets.dispose();
      effects.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
