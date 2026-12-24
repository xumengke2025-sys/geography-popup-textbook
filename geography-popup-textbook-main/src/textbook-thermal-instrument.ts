import { THREE as T } from './reference/engine.js';
import thermalSpec from './assets/thermal-instrument.json';
import { evaluateAirProcess } from './textbook-air-process-model';
import { museumFocus, museumPartHover, pickMuseumPart, RotaryCrankControl } from './textbook-museum-interaction';
import { SpringAngle, StagedUnfold } from './textbook-museum-kinematics';
import { bindSpiritLampLights, FlowRibbonMesh, SpiritLampFlame, VapourPlume, VfxDisposables } from './textbook-museum-vfx';
import type { MuseumController } from './textbook-tide-instrument';
import type { loadMuseumExhibit } from './textbook-museum-mount';
import type { BufferGeometry, Mesh, MeshStandardMaterial } from 'three';

export function bindThermalInstrument(model: Awaited<ReturnType<typeof loadMuseumExhibit>>): MuseumController {
  function part(name: string) {
    const object = model.scene.getObjectByName(name);
    if (!object) throw Error('Missing thermal instrument part ' + name);
    return object;
  }

  const lamp = part('THERMAL_Lamp');
  const adjuster = part('WickAdjuster');
  const flamePivot = part('THERMAL_Flame');
  const hotCore = part('THERMAL_HotCore') as Mesh<BufferGeometry, MeshStandardMaterial>;
  const lowDials = ['B', 'A', 'C'].map(column => part('THERMAL_LowDial_' + column));
  const highDials = ['B', 'A', 'C'].map(column => part('THERMAL_HighDial_' + column));
  const needles = ['Low', 'High'].flatMap(level => ['B', 'A', 'C'].map(column => {
    const pivot = part(`THERMAL_${level}Pointer_${column}`);
    const lowSign = column === 'A' ? 1 : -1;
    return {
      pivot, sign: level === 'Low' ? lowSign : -lowSign,
      spring: new SpringAngle(pivot.rotation.y, { omega: level === 'Low' ? 23 : 13, zeta: .9 }),
    };
  }));

  const { xCold, xWarm, yBottom, yTop, zCenter } = thermalSpec.chamber;
  const scope = new VfxDisposables();
  const airflow = new T.Group();
  airflow.name = 'THERMAL_DynamicConvection';
  model.metricRoot.add(airflow);
  const acrossChamber = new T.Vector3(0, 0, 1);
  const loops = [-1, 1].map((side, i) => {
    const xOuter = side * xCold;
    const xInner = side * .006;
    const points = [
      [xInner, yBottom + .006], [xInner, (yBottom + yTop) / 2], [side * .012, yTop - .004],
      [side * .026, yTop - .001], [xOuter, yTop - .006], [xOuter, (yBottom + yTop) / 2],
      [side * .037, yBottom + .003], [side * .023, yBottom + .002],
    ].map(([x, y]) => new T.Vector3(x, y, zCenter));
    const flow = scope.add(new FlowRibbonMesh(points, {
      closed: true, normal: acrossChamber, width: .0044, opacity: 0, speed: .78,
      colorStart: '#d27850', colorEnd: '#4d9ca8', repeat: 6,
    }));
    flow.name = `THERMAL_ConvectionLoop_${i}`;
    airflow.add(flow);
    return flow;
  });
  const columns = [
    { x: xWarm, start: yBottom + .004, end: yTop - .005, from: '#db8a51', to: '#e7c4a1' },
    ...[-xCold, xCold].map(x => ({ x, start: yTop - .005, end: yBottom + .005, from: '#99c5d0', to: '#579baa' })),
  ].map(({ x, start, end, from, to }) => {
    const flow = scope.add(new FlowRibbonMesh([start, (start + end) / 2, end].map(y => new T.Vector3(x, y, zCenter)), {
      normal: acrossChamber, width: .004, opacity: 0, repeat: 3, speed: .78, colorStart: from, colorEnd: to,
    }));
    airflow.add(flow);
    return flow;
  });
  const vapour = scope.add(new VapourPlume({
    origin: new T.Vector3(xWarm, yBottom + .004, zCenter), height: yTop - yBottom - .013,
    spread: .005, size: .005, count: 22, color: '#eee1cb', intensity: 0,
  }));
  airflow.add(vapour);
  const isobars = [false, true].map(upper => {
    const { xMin, xMax } = thermalSpec.chamber;
    const y = upper ? yTop - .012 : yBottom + .011;
    const geometry = scope.add(new T.BufferGeometry().setFromPoints(
      Array.from({ length: 33 }, (_, i) => new T.Vector3(xMin + .008 + (xMax - xMin - .016) * i / 32, y, zCenter + .008)),
    ));
    const material = scope.add(new T.LineBasicMaterial({ color: upper ? '#c98842' : '#4a8a8e', transparent: true, depthWrite: false }));
    const line = new T.Line(geometry, material);
    line.renderOrder = 1;
    line.frustumCulled = false;
    airflow.add(line);
    return { upper, y, line };
  });

  // Keep the calibrated heating plate isolated before binding exhibit-only light.
  const sourcePlate = hotCore.material;
  const plate = scope.add(sourcePlate.clone());
  plate.onBeforeCompile = sourcePlate.onBeforeCompile;
  plate.customProgramCacheKey = sourcePlate.customProgramCacheKey.bind(sourcePlate);
  plate.emissive.set('#b83e0e');
  hotCore.material = plate;
  flamePivot.children.forEach(child => { child.visible = false; });
  const flame = scope.add(new SpiritLampFlame({ unitsPerMetre: model.unitsPerMetre, height: .0102, radius: .00294, intensity: 0 }));
  flamePivot.add(flame);
  const lighting = scope.add(bindSpiritLampLights(model.metricRoot, [flame]));
  const heatedPlate = hotCore.material;

  const control = new RotaryCrankControl({
    part: adjuster, partId: 'wick', label: '调焰铜轮 · 旋转调节受热', axis: 'y', turnsPerPhase: 1, teethPerTurn: 12,
  });
  const burner = museumFocus('burner', '热源酒精灯', [lamp, hotCore], new T.Vector3(.6, .1, 1));
  const barometers = museumFocus('barometers', '高空气压表盘', highDials, new T.Vector3(0, .27, 1));
  const mechanismBounds = new T.Box3().setFromObject(lamp);
  [...lowDials, ...highDials].forEach(dial => mechanismBounds.expandByObject(dial));
  const exhibitBounds = new T.Box3().setFromObject(model.group);
  const tips = [
    { part: lamp, partId: burner.target, label: '酒精灯 · 点击推进受热' },
    ...highDials.map(part => ({ part, partId: barometers.target, label: '高空气压表 · 点击近看' })),
    ...lowDials.map(part => ({ part, partId: burner.target, label: '近地面气压表 · 点击查看热源' })),
  ];
  let phase = 0;
  let reveal = 1;
  let visibility = evaluateAirProcess('circulation', 0).visibility;

  return {
    exhibitBounds, mechanismBounds, focusTargets: [burner, barometers],
    setState(next) {
      phase = T.MathUtils.clamp(next, 0, 1);
      control.setPhase(phase);
      adjuster.rotation.y = phase * 2 * Math.PI;
      visibility = evaluateAirProcess('circulation', phase).visibility;
      const deflection = .62 * Math.PI * .72 * Math.max(visibility.pressure, visibility.thermalContrast * .35);
      needles.forEach(({ spring, sign }) => { spring.target = sign * deflection; });
    },
    setUnfold(progress) { reveal = StagedUnfold.sample(progress).effects; },
    tick(dt, reduced) {
      const { thermalContrast, vertical, horizontal, pressure } = visibility;
      flamePivot.visible = thermalContrast > .01 && reveal > .015;
      flame.setIntensity(thermalContrast > .01 ? .22 + .78 * thermalContrast : 0);
      flame.setReveal(reveal);
      flame.tick(dt, reduced);
      lighting.update();
      heatedPlate.emissiveIntensity = .85 * thermalContrast * reveal;
      for (const { pivot, spring } of needles) {
        spring.step(dt, reduced);
        pivot.rotation.y = spring.value;
      }
      for (const loop of loops) {
        loop.visible = horizontal * reveal > .015;
        loop.setOpacity(.84 * horizontal * reveal);
        loop.tick(dt, reduced);
      }
      for (const column of columns) {
        column.visible = vertical * reveal > .015;
        column.setReveal(.15 + .85 * vertical);
        column.setOpacity(.72 * vertical * (1 - .88 * horizontal) * reveal);
        column.tick(dt, reduced);
      }
      vapour.visible = vertical * reveal > .015;
      vapour.setIntensity(.7 * vertical * reveal);
      vapour.tick(dt, reduced);
      for (const { upper, y, line } of isobars) {
        line.visible = pressure * reveal > .02;
        line.material.opacity = .5 * pressure * reveal;
        if (!line.visible) continue;
        const position = line.geometry.getAttribute('position');
        for (let i = 0; i < position.count; i++) {
          position.setY(i, y + (upper ? .006 : -.0045) * Math.sin(Math.PI * i / (position.count - 1)) ** 2 * pressure);
        }
        position.needsUpdate = true;
      }
      return control.tick(dt, reduced);
    },
    isSettled: () => control.isSettled() && needles.every(({ spring }) => spring.settled),
    onPointerHover: ray => control.onPointerHover(ray) ?? museumPartHover(ray, tips),
    onPointerDown: ray => control.onPointerDown(ray),
    onPointerMove: (ray, reduced) => control.onPointerMove(ray, reduced),
    onPointerCancel: () => control.onPointerCancel(),
    onPointerUp(ray, moved, reduced) {
      const drag = control.onPointerUp(ray, moved, reduced);
      if (moved) return drag;
      const tip = pickMuseumPart(ray, tips)?.tip;
      if (tip?.part === lamp) return { phase: phase > .99 ? 0 : Math.min(1, phase + .18), foleyHandled: true };
      return tip ? { focusTarget: tip.partId } : drag;
    },
    defaultDirection(view, mechanism) {
      if (mechanism) return new T.Vector3(.32, .42, 1.18);
      return new T.Vector3(-.22, view === 'book' ? 1.12 : .62, 1.18);
    },
    dispose() {
      scope.dispose();
      hotCore.material = sourcePlate;
      airflow.removeFromParent();
    },
  };
}
