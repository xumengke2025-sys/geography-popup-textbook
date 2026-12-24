import { THREE as T } from './reference/engine.js';
import riverSpec from './assets/river-instrument.json';
import riverAsset from './assets/field-instruments/river.json';
import { evaluateRiverCutoff, sampleRiverBanks, RIVER_HEIGHT, type RiverPoint } from './textbook-river-model';
import { playWaterDrop } from './textbook-foley';
import { LinearSliderControl, MuseumPhaseControls, museumPartHover, pickMuseumPart, RotaryCrankControl } from './textbook-museum-interaction';
import { SpringScalar, StagedUnfold } from './textbook-museum-kinematics';
import { FlowRibbonMesh, VfxDisposables } from './textbook-museum-vfx';
import type { BufferGeometry, Mesh, MeshPhysicalMaterial, MeshStandardMaterial } from 'three';
import type { MuseumController } from './textbook-tide-instrument';
import type { loadMuseumExhibit } from './textbook-museum-mount';

function bytes(encoded: string) {
  return Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
}

export function bindRiverInstrument(model: Awaited<ReturnType<typeof loadMuseumExhibit>>): MuseumController {
  function part(name: string) {
    const object = model.scene.getObjectByName(name);
    if (!object) throw Error('Missing river instrument part ' + name);
    return object;
  }

  const crank = part('RIVER_Crank');
  const gear = part('RIVER_Gear');
  const dial = part('RIVER_Dial');
  const dialPointer = part('RIVER_DialPointer');
  const cursor = part('RIVER_Cursor');
  const neckPin = part('RIVER_NeckPin');
  const lakeRing = part('RIVER_LakeRing');
  const terrain = part('RIVER_Terrain') as Mesh<BufferGeometry, MeshStandardMaterial>;
  const waterMesh = part('RIVER_WaterSurface') as Mesh<BufferGeometry, MeshPhysicalMaterial>;
  // The narrow channel needs a diffuse water colour even when it reflects a dark cut bank.
  waterMesh.material.transmission = .44;
  waterMesh.material.roughness = .24;
  waterMesh.material.color.set('#57979b');
  waterMesh.castShadow = false;
  const keys = [0, 1, 2].map(i => part(`RIVER_Key_${i}`));
  const keyTips = keys.map((key, i) => ({
    part: key, partId: `stage-${i}`, label: ['河曲', '洪水冲颈', '牛轭湖'][i],
    phase: [.14, .55, .92][i], selection: i, home: key.position.y,
  }));
  const restPinY = neckPin.position.y;

  const tray = riverSpec.tray;
  const track = riverSpec.track;
  const spanX = tray.xMax - tray.xMin;
  const spanZ = tray.zMax - tray.zMin;
  const { plateau, water: waterU, bed: bedU } = RIVER_HEIGHT;

  // Enable multiplicative vertexColors over the Cycles-baked neutral alluvium map
  const elevBytes = bytes(riverAsset.elevation);
  const elev = new Int16Array(elevBytes.buffer, elevBytes.byteOffset, elevBytes.byteLength / 2);
  const pigment = bytes(riverAsset.pigments);
  const nx = riverAsset.columns;
  const nz = riverAsset.rows;
  const bankDistances = new Float32Array((nx + 1) * (nz + 1));

  const smooth = (v: number) => {
    const k = Math.max(0, Math.min(1, v));
    return k * k * (3 - 2 * k);
  };
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

  function heightAtIndex(idx: number) {
    const ch = bankDistances[idx];
    if (ch <= 1) return bedU + (waterU - bedU) * smooth((ch - 0.55) / 0.45);
    return waterU + (plateau + elev[idx] / 100 - waterU) * smooth((ch - 1) / 0.63);
  }

  // Evaluate initial phase=0 heightfield for rest-pose ratio identification
  const initState = evaluateRiverCutoff(0);
  sampleRiverBanks(initState, nx, nz, bankDistances);
  const initHeights = new Float32Array((nx + 1) * (nz + 1));
  for (let i = 0; i < initHeights.length; i++) initHeights[i] = heightAtIndex(i);

  const geom = terrain.geometry;
  const posAttr = geom.attributes.position;
  const vertCount = posAttr.count;
  const vertGridIdx = new Uint16Array(vertCount);
  const vertRatio = new Float32Array(vertCount);
  const vertColors = new Float32Array(vertCount * 3);
  const colorAttr = new T.Float32BufferAttribute(vertColors, 3);
  geom.setAttribute('color', colorAttr);
  const scope = new VfxDisposables();
  const wetBank = new T.Float32BufferAttribute(new Float32Array(vertCount), 1);
  geom.setAttribute('riverBankWetness', wetBank);
  const dryTerrain = terrain.material;
  const wetTerrain = scope.add(dryTerrain.clone());
  wetTerrain.vertexColors = true;
  wetTerrain.onBeforeCompile = function (shader, renderer) {
    dryTerrain.onBeforeCompile.call(this, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float riverBankWetness; varying float vRiverBankWetness;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRiverBankWetness = riverBankWetness;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vRiverBankWetness;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.18, vRiverBankWetness);');
  };
  wetTerrain.customProgramCacheKey = () => dryTerrain.customProgramCacheKey() + ':river-bank-wetness';
  terrain.material = wetTerrain;

  for (let vi = 0; vi < vertCount; vi++) {
    const ox = posAttr.getX(vi);
    const oy = posAttr.getY(vi);
    const oz = posAttr.getZ(vi);
    const fx = clamp((ox - tray.xMin) / spanX, 0, 1);
    const fz = clamp((oz - tray.zMin) / spanZ, 0, 1);
    const ix = Math.min(nx, Math.max(0, Math.round(fx * nx)));
    const iz = Math.min(nz, Math.max(0, Math.round(fz * nz)));
    const gIdx = iz * (nx + 1) + ix;
    vertGridIdx[vi] = gIdx;
    const initH = initHeights[gIdx] * tray.yScale;
    vertRatio[vi] = initH > 1e-5 ? clamp((oy - tray.yFloor) / initH, 0, 1.05) : 1.0;
  }

  const mechanismBounds = new T.Box3().setFromObject(crank).expandByObject(gear).expandByObject(dial).expandByObject(cursor);
  const exhibitBounds = new T.Box3().setFromObject(model.group);
  const drive = new MuseumPhaseControls(new RotaryCrankControl({
    part: crank, partId: 'crank', label: '摇柄 · 推进河道演变', axis: 'x', planeOffset: -.010,
    direction: -1, turnsPerPhase: riverSpec.crankTurns,
  }), new LinearSliderControl({
    part: cursor, partId: 'river-cursor', label: '河道游标 · 水平拖动', frame: model.metricRoot,
    start: new T.Vector3(track.xMin, track.y, track.z), end: new T.Vector3(track.xMax, track.y, track.z),
  }));

  const silt = new T.Color('#d2bc93');
  const dampBank = new T.Color('#9a7a58');
  const grass = new T.Color('#9aa872');
  const moistMeadow = new T.Color('#698456');
  const cutSide = new T.Color('#b59e7a');
  const tmpColor = new T.Color();
  const uToX = (u: number) => tray.xMin + clamp((u - 0.012) / 0.976, 0, 1) * spanX;
  const vToZ = (v: number) => tray.zMin + clamp((v - 0.045) / 0.91, 0, 1) * spanZ;
  const neck = {
    target: 'neck', label: '凹岸侵蚀与河曲颈', direction: new T.Vector3(.10, 1.65, 1),
    bounds() {
      model.metricRoot.updateWorldMatrix(true, false);
      return new T.Box3(new T.Vector3(uToX(.28), tray.yFloor + .009, vToZ(.50)),
        new T.Vector3(uToX(.72), restPinY + .005, vToZ(.85))).applyMatrix4(model.metricRoot.matrixWorld);
    },
  };
  let inspectingLake = false;
  const lake = {
    target: 'oxbow', label: '裁弯形成牛轭湖', direction: new T.Vector3(.02, 2.75, 1),
    bounds() {
      model.metricRoot.updateWorldMatrix(true, false);
      // The abandoned bend and the active shortcut must fit in the same comparison.
      return new T.Box3(new T.Vector3(uToX(.17), tray.yFloor, vToZ(.075)),
        new T.Vector3(uToX(.84), tray.yFloor + plateau*tray.yScale, vToZ(.90))).applyMatrix4(model.metricRoot.matrixWorld);
    },
    onEnter() { inspectingLake = true; lakeRing.visible = false; },
    onLeave() { inspectingLake = false; lakeRing.visible = state.stage === 2; },
  };
  const tips = [...keyTips,
    { part: neckPin, partId: neck.target, label: '河曲颈 · 演示洪水冲颈', selection: 1, phase: .55, focusTarget: neck.target },
    { part: lakeRing, partId: lake.target, label: '牛轭湖 · 点击近看', selection: 2, phase: .92, focusTarget: lake.target },
  ];
  // The baked water box is shallower than the scientific height field. Keep its
  // floor fixed and bring its free surface to the channel's shoreline datum.
  waterMesh.geometry.computeBoundingBox();
  const waterBox=waterMesh.geometry.boundingBox!;
  const surfaceY=tray.yFloor+waterU*tray.yScale;
  const waterDepth=waterBox.max.y-waterBox.min.y;
  if(waterDepth>0){
    waterMesh.scale.y=(surfaceY-waterBox.min.y)/waterDepth;
    waterMesh.position.y=waterBox.min.y*(1-waterMesh.scale.y);
  }
  const waterY = surfaceY + .09 * tray.yScale;
  const ribbonPoint = (u: number, v: number) => new T.Vector3(uToX(u), waterY, vToZ(v));
  const makeRibbon = (name: string, width: number, start: string, end: string, repeat: number) => {
    const ribbon = scope.add(new FlowRibbonMesh(initState.upstream.map(([u, v]) => ribbonPoint(u, v)), {
      width, colorStart: start, colorEnd: end, repeat, opacity: 0, segments: 50,
    }));
    ribbon.name = 'RIVER_' + name;
    model.metricRoot.add(ribbon);
    return ribbon;
  };
  const inflow = makeRibbon('UpstreamRibbon', .00155, '#72bfd0', '#b8e5db', 4);
  const outflow = makeRibbon('DownstreamRibbon', .00155, '#a3dce0', '#70becb', 4);
  const outer = makeRibbon('OuterBankRibbon', .00165, '#74c5e2', '#b4edf0', 10);
  const inner = makeRibbon('InnerBankRibbon', .00085, '#dfbd84', '#f4d8a1', 9);
  const shortcut = makeRibbon('ShortcutRibbon', .00145, '#88cbd8', '#d4f1e9', 3);

  function bendBanks(path: readonly RiverPoint[], width: number, flow: number, flood: number) {
    const outerBank: InstanceType<typeof T.Vector3>[] = [], innerBank: InstanceType<typeof T.Vector3>[] = [];
    const aspect = .62; // Match the channel-distance metric in sampleRiverBanks.
    for (const [i, [u, v]] of path.entries()) {
      const before = path[Math.max(0, i - 4)], after = path[Math.min(path.length - 1, i + 4)];
      const ax = u - before[0], az = (v - before[1]) * aspect;
      const bx = after[0] - u, bz = (after[1] - v) * aspect;
      const dx = ax + bx, dz = az + bz;
      const length = Math.hypot(dx, dz) || 1;
      const turn = (ax * bz - az * bx) / Math.max(1e-8, Math.hypot(ax, az) * Math.hypot(bx, bz));
      const offset = -.33 * width * clamp(turn / .09, -1, 1);
      const du = -dz * offset / length, dv = dx * offset / (length * aspect);
      outerBank.push(ribbonPoint(u + du, v + dv));
      innerBank.push(ribbonPoint(u - du, v - dv));
    }
    outer.setPoints(outerBank, .00082 + .00083 * flow + .00028 * flood);
    inner.setPoints(innerBank, .00059 + .00026 * flow);
  }

  const ripple = new T.Mesh(
    scope.add(new T.RingGeometry(.00076, .001, 30).rotateX(-Math.PI / 2)),
    scope.add(new T.MeshBasicMaterial({ color: '#c9eeee', transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide })),
  );
  ripple.name = 'RIVER_BreachRipple';
  ripple.position.copy(ribbonPoint(.50, .73)).y += .0001;
  ripple.renderOrder = 2;
  ripple.visible = false;
  model.metricRoot.add(ripple);
  const pinY = new SpringScalar(restPinY, { omega: 19, zeta: .79, epsilon: .00001 });
  let state = initState;
  let lastGeometryPhase = -1;
  let rippleAge = 1;
  let pendingDrop = false;
  let reveal = 1;

  function applyRiverState(phaseVal: number) {
    const p = clamp(phaseVal, 0, 1);
    const previous = state;
    state = evaluateRiverCutoff(p);
    drive.setPhase(p);
    if (previous.breach < .57 && state.breach >= .57 && state.stage === 1) {
      rippleAge = 0;
      pendingDrop = true;
    }

    const theta = p * riverSpec.crankTurns * Math.PI * 2;
    crank.rotation.x = -theta;
    gear.rotation.z = theta * 0.72;
    dialPointer.rotation.y = -(p - 0.5) * 1.36 * Math.PI;
    cursor.position.x = track.xMin + p * (track.xMax - track.xMin);

    keyTips.forEach(key => { key.part.position.y = key.home - (key.selection === state.stage ? .0014 : 0); });

    if (Math.abs(p - lastGeometryPhase) > 1e-4) {
      lastGeometryPhase = p;
      sampleRiverBanks(state, nx, nz, bankDistances);
      for (let vi = 0; vi < vertCount; vi++) {
        const gIdx = vertGridIdx[vi];
        const ratio = vertRatio[vi];
        const h = heightAtIndex(gIdx) * tray.yScale;
        posAttr.setY(vi, tray.yFloor + h * ratio);

        const dist = bankDistances[gIdx];
        wetBank.setX(vi, ratio > .96 ? 1 - smooth(Math.abs(dist - 1.02) / .30) : 0);
        if (ratio < 0.96) {
          tmpColor.copy(cutSide);
        } else {
          const plant = clamp((dist - 1.18) * 1.55, 0, 1);
          tmpColor.copy(dampBank).lerp(silt, clamp((dist - 0.68) * 1.6, 0, 1));
          tmpColor.lerp(grass, plant);
          tmpColor.lerp(moistMeadow, clamp((pigment[gIdx] - 83) / 134, 0, 1) * 0.5 * plant);
        }
        colorAttr.setXYZ(vi, tmpColor.r, tmpColor.g, tmpColor.b);
      }
      posAttr.needsUpdate = true;
      colorAttr.needsUpdate = true;
      wetBank.needsUpdate = true;
      geom.computeVertexNormals();
      inflow.setPoints(state.upstream.map(([u, v]) => ribbonPoint(u, v)));
      outflow.setPoints(state.downstream.map(([u, v]) => ribbonPoint(u, v)));
      bendBanks(state.bend, state.bendWidth, state.bendFlow, state.flood);
      if (state.shortcut.length) shortcut.setPoints(state.shortcut.map(([u, v]) => ribbonPoint(u, v)), .00068 + .00112 * state.shortcutFlow);
    }

    neckPin.visible = state.stage < 2;
    pinY.target = restPinY - state.breach * .0038;
    lakeRing.visible = state.stage === 2 && !inspectingLake;
    lakeRing.position.y = tray.yFloor + plateau * tray.yScale + .0048;
  }

  function flow(ribbon: FlowRibbonMesh, opacity: number, speed: number, dt: number, reduced: boolean) {
    ribbon.visible = opacity * reveal > .01;
    ribbon.setOpacity(opacity * reveal);
    ribbon.setSpeed(speed);
    ribbon.tick(dt, reduced);
  }

  applyRiverState(0);
  return {
    exhibitBounds, mechanismBounds,
    focusTargets: [{ target: 'overview', label: '曲流全景', bounds: exhibitBounds }, neck, lake],
    setState: applyRiverState,
    setUnfold(progress) { reveal = StagedUnfold.sample(progress).effects; },
    tick(dt, reduced) {
      pinY.step(dt, reduced);
      neckPin.position.y = pinY.value;
      flow(inflow, .74, 1.25 + state.flood * .7, dt, reduced);
      flow(outflow, .74, 1.25 + state.flood * .7, dt, reduced);
      flow(outer, .88 * state.bendFlow, 1.85, dt, reduced);
      flow(inner, .67 * state.bendFlow, .78, dt, reduced);
      flow(shortcut, .90 * state.shortcutFlow, 1.65, dt, reduced);
      if (pendingDrop) {
        pendingDrop = false;
        playWaterDrop(reduced);
      }
      rippleAge = reduced ? 1 : Math.min(1, rippleAge + dt / .52);
      ripple.visible = rippleAge < 1 && state.stage === 1 && state.breach >= .57;
      ripple.scale.setScalar(1 + rippleAge * 2.8);
      ripple.material.opacity = .8 * (1 - rippleAge) * reveal;
      return drive.tick(dt, reduced);
    },
    isSettled: () => drive.isSettled() && pinY.settled,
    onPointerHover: ray => drive.onPointerHover(ray) ?? museumPartHover(ray, tips),
    onPointerDown: ray => drive.onPointerDown(ray),
    onPointerMove: (ray, reduced) => drive.onPointerMove(ray, reduced),
    onPointerUp(ray, moved, reduced) {
      const result = drive.onPointerUp(ray, moved, reduced);
      if (result && !moved) return { toggleMechanism: true };
      if (moved) return result;
      const hit = pickMuseumPart(ray, tips)?.tip;
      return hit ? { phase: hit.phase, selection: hit.selection, focusTarget: 'focusTarget' in hit ? hit.focusTarget : undefined } : null;
    },
    onPointerCancel: () => drive.onPointerCancel(),
    defaultDirection(view, mechanism) {
      return mechanism ? new T.Vector3(-.80, .62, 1) : new T.Vector3(-.16, view === 'book' ? 1.55 : 1.46, 1.16);
    },
    dispose() {
      ripple.removeFromParent();
      terrain.material = dryTerrain;
      scope.dispose();
    },
  };
}
