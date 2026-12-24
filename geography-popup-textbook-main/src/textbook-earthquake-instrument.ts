import { THREE as T } from './reference/engine.js';
import earthquakeSpec from './assets/earthquake-instrument.json';
import { evaluateQuake, QUAKE_PARAMETERS } from './textbook-quake-model';
import { LinearSliderControl, museumFocus, museumPartHover, pickMuseumPart } from './textbook-museum-interaction';
import { SpringScalar } from './textbook-museum-kinematics';
import type { MuseumController } from './textbook-tide-instrument';
import type { loadMuseumExhibit } from './textbook-museum-mount';

export function bindEarthquakeInstrument(model: Awaited<ReturnType<typeof loadMuseumExhibit>>): MuseumController {
  function part(name: string) {
    const object = model.scene.getObjectByName(name);
    if (!object) throw Error('Missing earthquake instrument part ' + name);
    return object;
  }

  const hypo = part('QUAKE_Hypocenter') as any;
  const plumbRod = part('QUAKE_PlumbRod');
  const epicenter = part('QUAKE_Epicenter');
  const station = part('QUAKE_Station');
  const stationLamp = part('QUAKE_StationLamp') as any;
  const nearTown = part('QUAKE_NearTown');
  const nearBeacon = part('QUAKE_NearBeacon') as any;
  const farTown = part('QUAKE_FarTown');
  const farBeacon = part('QUAKE_FarBeacon') as any;
  const seismograph = part('QUAKE_Seismograph');
  const drum = part('QUAKE_Drum');
  const stylus = part('QUAKE_Stylus');

  const restNearX = nearTown.position.x;
  const restFarX = farTown.position.x;

  // Clone beacon & focus materials cleanly for emissive feedback
  const clonedMaterials: any[] = [];
  for (const orb of [hypo, stationLamp, nearBeacon, farBeacon]) {
    if (orb?.material) {
      orb.material = orb.material.clone();
      clonedMaterials.push(orb.material);
    }
  }

  const disposables: { dispose(): void }[] = [];
  const dynRoot = new T.Group();
  dynRoot.name = 'QUAKE_DynamicWaves';
  model.metricRoot.add(dynRoot);

  const cr = earthquakeSpec.crust;
  const [srcX, srcY, srcZ] = cr.source;
  const frontWidth = cr.xMax - cr.xMin - .001;
  const centreX = (cr.xMin + cr.xMax) / 2;
  const waves = [false, true].map(surface => {
    const geometry = new T.PlaneGeometry(frontWidth,
      surface ? cr.zFront - cr.zBack - .004 : cr.ySurface - cr.yBottom - .0006);
    if (surface) {
      geometry.rotateX(-Math.PI / 2);
      geometry.translate(centreX, cr.ySurface + .00045, (cr.zFront + cr.zBack + .004) / 2);
    } else {
      geometry.translate(centreX, (cr.yBottom + cr.ySurface) / 2, srcZ + .00045);
    }
    const material = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
      uniforms: {
        uSource: { value: new T.Vector3(srcX, srcY, srcZ) },
        uRadii: { value: new T.Vector2() },
        uOpacity: { value: 0 },
        uP: { value: new T.Color('#64bac1') }, uS: { value: new T.Color('#e27a55') },
      },
      vertexShader: `
        varying vec3 vSection;
        void main() {
          vSection = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vSection;
        uniform vec3 uSource, uP, uS;
        uniform vec2 uRadii;
        uniform float uOpacity;
        float arc(float distanceFromSource, float radius, float width) {
          float band = abs(distanceFromSource - radius);
          float core = 1.0 - smoothstep(0.18 * width, width, band);
          float halo = exp(-pow(band / (width * 1.53), 2.0));
          return smoothstep(0.0004, 0.0013, radius) * (core * 0.72 + halo * 0.28);
        }
        void main() {
          float distanceFromSource = distance(uSource, vSection);
          float p = arc(distanceFromSource, uRadii.x, 0.00115);
          float s = arc(distanceFromSource, uRadii.y, 0.00155);
          float alpha = max(p, s) * uOpacity;
          vec3 color = (p * uP + s * uS) / max(0.0001, p + s);
          gl_FragColor = vec4(color, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new T.Mesh(geometry, material);
    mesh.name = surface ? 'QUAKE_SurfaceWavefronts' : 'QUAKE_SectionWavefronts';
    mesh.renderOrder = 1;
    mesh.raycast = () => {};
    disposables.push(geometry, material);
    dynRoot.add(mesh);
    return mesh;
  });

  // Brass telegraph warning arc & traveling pulse between Monitoring Station spire & target town
  const commMat = new T.LineBasicMaterial({ color: '#ecc05c', transparent: true, opacity: 0.92 });
  const guideMat = new T.LineBasicMaterial({ color: '#c4b18a', transparent: true, opacity: 0.30 });
  const commGeom = new T.BufferGeometry();
  const guideGeom = new T.BufferGeometry();
  const pulseGeom = new T.SphereGeometry(0.0014, 12, 10);
  const pulseMat = new T.MeshStandardMaterial({
    color: '#ffe078',
    emissive: '#ffae2b',
    emissiveIntensity: 1.6,
    roughness: 0.25,
  });
  disposables.push(commMat, guideMat, commGeom, guideGeom, pulseGeom, pulseMat);
  const commLine = new T.Line(commGeom, commMat);
  const guideLine = new T.Line(guideGeom, guideMat);
  const pulseOrb = new T.Mesh(pulseGeom, pulseMat);
  commLine.name = 'QUAKE_CommArc';
  guideLine.name = 'QUAKE_CommGuide';
  pulseOrb.name = 'QUAKE_CommPulse';
  dynRoot.add(guideLine, commLine, pulseOrb);

  const brass = new T.MeshStandardMaterial({ color: '#be9654', metalness: .76, roughness: .29 });
  const railX = srcX + .006, railZ = srcZ + .0022;
  const railStart = new T.Vector3(railX, srcY + .0012, railZ);
  const railEnd = new T.Vector3(railX, cr.ySurface - .0015, railZ);
  const rail = new T.Mesh(new T.CylinderGeometry(.00048, .00048, railEnd.y - railStart.y, 12), brass);
  rail.position.copy(railStart).lerp(railEnd, .5);
  const depthMarker = new T.Mesh(new T.BoxGeometry(.005, .0025, .0026), brass);
  depthMarker.name = 'QUAKE_DepthSlider';
  depthMarker.position.copy(railStart);
  depthMarker.castShadow = true;
  const bell = new T.Mesh(new T.LatheGeometry([
    [0, 0], [.0048, 0], [.0048, .0007], [.0039, .0012], [.0033, .003], [.0023, .005], [0, .006],
  ].map(([x, y]) => new T.Vector2(x, y)), 24), brass);
  bell.name = 'QUAKE_BellKey';
  bell.position.set(.059, .0136, .036);
  bell.castShadow = true;
  disposables.push(brass, rail.geometry, depthMarker.geometry, bell.geometry);
  dynRoot.add(rail, depthMarker, bell);
  const depthControl = new LinearSliderControl({
    part: depthMarker, partId: 'depth-slider', label: '震源深度标尺 · 拖动观察', frame: model.metricRoot, start: railStart, end: railEnd,
  });
  const crust = part('QUAKE_CrustBlock');
  const drumFocus = museumFocus('recording-drum', '维多利亚滚筒地震仪', [seismograph], new T.Vector3(.82, .49, 1));
  const warningFocus = museumFocus('telegraph', '观测台与预警城镇电报弧', [station, nearTown, farTown], new T.Vector3(.12, .92, 1));
  const sectionFocus = { ...museumFocus('depth', '震源深度', [depthMarker, hypo, epicenter], new T.Vector3(.04, .31, 1)), showInMenu: false };
  const tips = [
    { part: bell, partId: 'replay', label: '铜铃键 · 敲击发震或重放' },
    { part: seismograph, partId: drumFocus.target, label: '地震仪滚筒 · 点击近看' },
    { part: station, partId: warningFocus.target, label: '监测站 · 查看震后预警', selection: 1 },
    { part: farTown, partId: warningFocus.target, label: '远处聚落 · 查看预警提前量', selection: 1 },
    { part: nearTown, partId: warningFocus.target, label: '近处聚落 · 对照震动和预警', selection: 2 },
  ];
  const stylusSpring = new SpringScalar(stylus.rotation.z, { omega: 43, zeta: .67 });
  let depthHeld = false;


  function updateTelegraph(showWarning: boolean, sent: boolean, progress: number, targetFar: boolean) {
    guideLine.visible = showWarning;
    commLine.visible = showWarning && sent;
    pulseOrb.visible = showWarning && sent && progress > 0 && progress < 1;
    if (!showWarning) return;

    const pStart = new T.Vector3(...cr.stationSpire);
    const dest = targetFar ? cr.farTown : cr.nearTown;
    const pEnd = new T.Vector3(...dest);
    const pMid = pStart.clone().lerp(pEnd, 0.5);
    pMid.y += targetFar ? 0.014 : 0.009;
    const curve = new T.QuadraticBezierCurve3(pStart, pMid, pEnd);

    const gPts = curve.getPoints(28);
    guideGeom.setFromPoints(gPts);
    if (sent) {
      const kCount = Math.max(2, Math.round(progress * 28));
      commGeom.setFromPoints(gPts.slice(0, kCount + 1));
      const tip = curve.getPoint(Math.max(0, Math.min(1, progress)));
      pulseOrb.position.copy(tip);
    }
  }

  const mechanismBounds = new T.Box3();
  mechanismBounds.expandByObject(seismograph);
  const exhibitBounds = new T.Box3().setFromObject(model.group);

  let currentPhase = 0;
  let currentSelection = 0;

  function setEmissive(orb: any, hex: string, intensity: number) {
    if (!orb?.material?.emissive) return;
    orb.material.emissive.set(hex);
    orb.material.emissiveIntensity = intensity;
  }

  function setState(phase: number, selection: number) {
    currentPhase = Math.max(0, Math.min(1, Number.isFinite(phase) ? phase : 0));
    currentSelection = Math.max(0, Math.min(2, Math.round(selection || 0)));
    const st = evaluateQuake(currentPhase, currentSelection);
    const isStruct = st.view === 'structure';
    const isFar = st.targetId === 'far';

    // 1. Show plumb rod & epicenter indicator cleanly in structural view (`震源与震中`)
    plumbRod.visible = isStruct;
    rail.visible = depthMarker.visible = isStruct;
    depthControl.setPhase(currentPhase);
    depthMarker.position.copy(railStart).lerp(railEnd, currentPhase);
    epicenter.visible = true;

    // 2. Highlight Hypocenter & Wavefronts (`scale` maps isotropic evaluateQuake units to crust metres)
    const wavePhase = isStruct ? 0.42 : currentPhase;
    const waveState = isStruct ? evaluateQuake(wavePhase, 1) : st;
    for (const [i, wave] of waves.entries()) {
      wave.visible = isStruct || st.occurred;
      wave.material.uniforms.uOpacity.value = (isStruct ? .61 : .92) * (i === 0 ? 1 : .8);
      wave.material.uniforms.uRadii.value.set(waveState.pRadius * cr.scale, waveState.sRadius * cr.scale);
    }

    setEmissive(hypo, '#ff542e', st.occurred || isStruct ? 1.8 : 0.65);

    // 3. Monitoring Station & Target Towns + Telegraph Warning Arc
    updateTelegraph(!isStruct, st.sent, st.commProgress, isFar);
    setEmissive(stationLamp, !isStruct && st.detected ? '#ffd65c' : '#2e3c38', !isStruct && st.detected ? 2.0 : 0.15);

    const farAlerted = !isStruct && isFar && st.alerted;
    setEmissive(farBeacon, farAlerted ? '#6fe089' : '#3a342a', farAlerted ? 2.0 : 0.1);
    const nearDanger = !isStruct && !isFar && st.sArrived;
    setEmissive(nearBeacon, nearDanger ? '#ff5438' : '#3a342a', nearDanger ? 2.2 : 0.1);

    // Town shaking on S-wave arrival
    farTown.position.x = restFarX + (!isStruct && isFar ? st.shake * 0.0022 : 0);
    nearTown.position.x = restNearX + (!isStruct && !isFar ? st.shake * 0.0026 : 0);

    // 4. Brass Revolving-Drum Seismograph (`QUAKE_Drum` around X, `QUAKE_Stylus` around Z)
    drum.rotation.x = isStruct ? 0.25 : currentPhase * Math.PI * 5.0;
    const { earthquake, stationP } = st.events;
    const stationS = earthquake + (stationP - earthquake) * QUAKE_PARAMETERS.pSpeed / QUAKE_PARAMETERS.sSpeed;
    const pulse = (age: number, amplitude: number, frequency: number) =>
      age > 0 ? amplitude * Math.sin(age * frequency) * Math.exp(-12 * age) : 0;
    stylusSpring.target = isStruct ? 0 : pulse(currentPhase - stationP, .07, 174) + pulse(currentPhase - stationS, .26, 136);
  }

  setState(0, 0);
  return {
    exhibitBounds,
    mechanismBounds,
    focusTargets: [museumFocus('crust', '地壳震源全剖', [crust, hypo, epicenter], new T.Vector3(-.14, .49, 1)), drumFocus, warningFocus, sectionFocus],
    setState,
    tick(dt, reduced) {
      stylusSpring.step(dt, reduced);
      stylus.rotation.z = stylusSpring.value;
    },
    isSettled: () => stylusSpring.settled,
    onPointerHover: ray => depthControl.onPointerHover(ray) ?? museumPartHover(ray, tips),
    onPointerDown(ray) {
      depthHeld = depthControl.onPointerDown(ray);
      return depthHeld;
    },
    onPointerMove(ray) {
      const change = depthControl.onPointerMove(ray);
      return change ? { ...change, foleyHandled: true } : null;
    },
    onPointerCancel() { depthControl.onPointerCancel(); depthHeld = false; },
    onPointerUp(raycaster, moved) {
      if (depthHeld) {
        depthControl.onPointerUp();
        depthHeld = false;
        return { focusTarget: sectionFocus.target };
      }
      if (moved) return null;
      const tip = pickMuseumPart(raycaster, tips)?.tip;
      if (!tip) return null;
      if (tip.part === bell) return { selection: currentSelection || 1, replay: true };
      return { selection: tip.selection, focusTarget: tip.partId };
    },
    defaultDirection(view: 'book' | 'detail', mechanism: boolean) {
      if (mechanism) return new T.Vector3(0.72, 0.52, 1.05);
      return new T.Vector3(-0.18, view === 'book' ? 1.15 : 0.72, 1.16);
    },
    dispose() {
      dynRoot.removeFromParent();
      for (const m of clonedMaterials) m.dispose?.();
      for (const d of disposables) d.dispose();
    },
  };
}
