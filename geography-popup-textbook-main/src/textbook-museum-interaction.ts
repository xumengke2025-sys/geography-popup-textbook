import { THREE as T } from './reference/engine.js';
import { playBrassClick, playShutterLatch } from './textbook-foley';
import { CrankInertia, shortestAngle, SpringScalar, type CrankInertiaConfig } from './textbook-museum-kinematics';
import type { MuseumFocusTarget, MuseumHoverHit, MuseumPointerResult } from './textbook-tide-instrument';
import type { Material, Mesh, Object3D, Raycaster, Vector3 } from 'three';

type Axis = 'x' | 'y' | 'z';
type EmissiveMaterial = Material & Pick<InstanceType<typeof T.MeshStandardMaterial>, 'emissive' | 'emissiveIntensity'>;

interface PartOptions {
  part: Object3D;
  partId: string;
  label: string;
}

const unit = (axis: Axis) => new T.Vector3().setComponent({ x: 0, y: 1, z: 2 }[axis], 1);
const phase01 = (phase: number) => T.MathUtils.clamp(phase, 0, 1);

export function intersectMuseumPart(raycaster: Raycaster, part: Object3D) {
  part.updateWorldMatrix(true, true);
  return raycaster.intersectObject(part, true).find(hit => {
    for (let object: Object3D | null = hit.object; object; object = object.parent) {
      if (!object.visible) return false;
    }
    const materials = (hit.object as Mesh).material;
    const material = Array.isArray(materials) ? materials[hit.face?.materialIndex ?? 0] : materials;
    if (material?.visible === false) return false;
    const planes = material?.clippingPlanes;
    if (!planes?.length) return true;
    const inFront = (plane: (typeof planes)[number]) => plane.distanceToPoint(hit.point) >= 0;
    return material.clipIntersection ? planes.some(inFront) : planes.every(inFront);
  });
}

function hover(part: PartOptions, raycaster: Raycaster, cursor: MuseumHoverHit['cursor']) {
  const hit = intersectMuseumPart(raycaster, part.part);
  return hit ? { partId: part.partId, label: part.label, cursor, worldPoint: hit.point, part: part.part } : null;
}

export interface MuseumPartTip extends PartOptions {
  cursor?: MuseumHoverHit['cursor'];
}

export function pickMuseumPart<Tip extends MuseumPartTip>(raycaster: Raycaster, parts: readonly Tip[]) {
  let nearest: { tip: Tip; distance: number; worldPoint: Vector3 } | undefined;
  for (const tip of parts) {
    const hit = intersectMuseumPart(raycaster, tip.part);
    if (hit && (!nearest || hit.distance < nearest.distance))
      nearest = { tip, distance: hit.distance, worldPoint: hit.point };
  }
  return nearest;
}

export function museumPartHover(raycaster: Raycaster, parts: readonly MuseumPartTip[]): MuseumHoverHit | null {
  const hit = pickMuseumPart(raycaster, parts);
  if (!hit) return null;
  const { part, partId, label, cursor = 'pointer' } = hit.tip;
  return { part, partId, label, cursor, worldPoint: hit.worldPoint };
}

export function museumFocus(
  target: string, label: string, parts: readonly Object3D[] | (() => readonly Object3D[]),
  direction?: Vector3,
): MuseumFocusTarget {
  return {
    target, label, direction,
    bounds() {
      const bounds = new T.Box3();
      for (const part of typeof parts === 'function' ? parts() : parts) bounds.expandByObject(part);
      return bounds;
    },
  };
}

/** Freeze the pivot frame when grabbed, so turning the pivot cannot feed back into the input. */
class RotaryDragPlane {
  private readonly inverse = new T.Matrix4();
  private readonly plane: InstanceType<typeof T.Plane>;
  private readonly axes: [Axis, Axis];
  private readonly point = new T.Vector3();
  private readonly ray = new T.Ray();

  constructor(pivot: Object3D, axis: Axis, offset = 0) {
    pivot.updateWorldMatrix(true, false);
    this.inverse.copy(pivot.matrixWorld).invert();
    this.plane = new T.Plane(unit(axis), -offset);
    this.axes = axis === 'x' ? ['y', 'z'] : axis === 'y' ? ['z', 'x'] : ['x', 'y'];
  }

  angle(raycaster: Raycaster) {
    const point = this.ray.copy(raycaster.ray).applyMatrix4(this.inverse).intersectPlane(this.plane, this.point);
    if (!point) return null;
    const [a, b] = this.axes.map(axis => point[axis]);
    return Math.hypot(a, b) > 1e-6 ? Math.atan2(b, a) : null;
  }
}

interface RotaryCrankOptions extends PartOptions, CrankInertiaConfig {
  pivot?: Object3D;
  axis?: Axis;
  planeOffset?: number;
  direction?: 1 | -1;
  clock?: () => number;
}

export class RotaryCrankControl {
  readonly inertia: CrankInertia;
  private drag?: { plane: RotaryDragPlane; angle: number; at: number };
  private readonly clock: () => number;

  constructor(private readonly options: RotaryCrankOptions) {
    this.inertia = new CrankInertia(0, options);
    this.clock = options.clock ?? (() => performance.now() / 1000);
  }

  setPhase(phase: number) {
    // Normalizing a cyclic reading can round the crank's own phase at the seam.
    if (Math.abs(phase - this.inertia.phase) > 1e-10) this.inertia.setPhase(phase);
  }
  get dragging() { return !!this.drag; }

  onPointerHover(raycaster: Raycaster) { return hover(this.options, raycaster, 'grab'); }

  onPointerDown(raycaster: Raycaster) {
    if (!intersectMuseumPart(raycaster, this.options.part)) return false;
    const plane = new RotaryDragPlane(this.options.pivot ?? this.options.part, this.options.axis ?? 'z', this.options.planeOffset);
    const angle = plane.angle(raycaster);
    if (angle === null) return false;
    this.inertia.stop();
    this.drag = { plane, angle, at: this.clock() };
    return true;
  }

  onPointerMove(raycaster: Raycaster, reduced = false): MuseumPointerResult | null {
    const drag = this.drag;
    if (!drag) return null;
    const angle = drag.plane.angle(raycaster);
    if (angle === null) return null;
    const now = this.clock();
    const phaseDelta = shortestAngle(drag.angle, angle) * (this.options.direction ?? 1) /
      (2 * Math.PI * (this.options.turnsPerPhase ?? 1));
    const phase = this.inertia.dragBy(phaseDelta, now - drag.at, reduced);
    drag.angle = angle;
    drag.at = now;
    return { phase, foleyHandled: true };
  }

  onPointerUp(_raycaster: Raycaster, moved: boolean, reduced = false): MuseumPointerResult | null {
    if (!this.drag) return null;
    if (moved) this.inertia.release(reduced, this.clock() - this.drag.at);
    else this.inertia.stop();
    this.drag = undefined;
    return { commit: this.inertia.settled };
  }

  onPointerCancel() {
    this.drag = undefined;
    this.inertia.stop();
  }

  tick(dt: number, reduced: boolean) { return this.inertia.step(dt, reduced); }
  isSettled() { return this.inertia.settled; }
}

interface LinearSliderOptions extends PartOptions {
  frame: Object3D;
  start: Vector3;
  end: Vector3;
}

/** Keep the initial grab offset and project movement along the guide rail. */
export class LinearSliderControl {
  private phase = 0;
  private axis = new T.Vector3();
  private start = new T.Vector3();
  private plane = new T.Plane();
  private point = new T.Vector3();
  private length = 0;
  private offset: number | null = null;

  constructor(private readonly options: LinearSliderOptions) {}

  setPhase(phase: number) { this.phase = phase01(phase); }
  onPointerHover(raycaster: Raycaster) { return hover(this.options, raycaster, 'grab'); }

  onPointerDown(raycaster: Raycaster) {
    if (!intersectMuseumPart(raycaster, this.options.part)) return false;
    const { frame, start, end } = this.options;
    this.start.copy(frame.localToWorld(start.clone()));
    this.axis.copy(frame.localToWorld(end.clone())).sub(this.start);
    this.length = this.axis.length();
    if (this.length < 1e-8) return false;
    this.axis.divideScalar(this.length);
    const normal = raycaster.ray.direction.clone().addScaledVector(this.axis, -raycaster.ray.direction.dot(this.axis));
    if (normal.lengthSq() < 1e-6) return false;
    this.plane.setFromNormalAndCoplanarPoint(normal.normalize(), this.start);
    const at = this.project(raycaster);
    if (at === null) return false;
    this.offset = this.phase - at;
    return true;
  }

  onPointerMove(raycaster: Raycaster): MuseumPointerResult | null {
    if (this.offset === null) return null;
    const at = this.project(raycaster);
    if (at === null) return null;
    this.setPhase(at + this.offset);
    return { phase: this.phase };
  }

  onPointerUp() { this.onPointerCancel(); return null; }
  onPointerCancel() { this.offset = null; }

  private project(raycaster: Raycaster) {
    const point = raycaster.ray.intersectPlane(this.plane, this.point);
    return point ? point.sub(this.start).dot(this.axis) / this.length : null;
  }
}

/** A rail and handwheel can drive the same playhead. Only the gripped control
 * takes pointer samples, and grabbing either stops any earlier coasting. */
export class MuseumPhaseControls {
  private active?: RotaryCrankControl | LinearSliderControl;

  constructor(private readonly crank: RotaryCrankControl, private readonly slider: LinearSliderControl) {}

  setPhase(phase: number) {
    this.crank.setPhase(phase);
    this.slider.setPhase(phase);
  }

  onPointerHover(ray: Raycaster) {
    return this.slider.onPointerHover(ray) ?? this.crank.onPointerHover(ray);
  }

  onPointerDown(ray: Raycaster) {
    if (this.slider.onPointerDown(ray)) {
      this.crank.onPointerCancel();
      this.active = this.slider;
    } else if (this.crank.onPointerDown(ray)) {
      this.active = this.crank;
    }
    return this.active !== undefined;
  }

  onPointerMove(ray: Raycaster, reduced = false) {
    return this.active === this.crank ? this.crank.onPointerMove(ray, reduced) :
      this.active === this.slider ? this.slider.onPointerMove(ray) : null;
  }

  onPointerUp(ray: Raycaster, moved: boolean, reduced = false) {
    const active = this.active;
    this.active = undefined;
    return active === this.crank ? this.crank.onPointerUp(ray, moved, reduced) :
      active === this.slider ? this.slider.onPointerUp() : null;
  }

  onPointerCancel() {
    this.slider.onPointerCancel();
    this.crank.onPointerCancel();
    this.active = undefined;
  }

  tick(dt: number, reduced: boolean) { return this.crank.tick(dt, reduced); }
  isSettled() { return this.crank.isSettled(); }
}

interface HingedShutterOptions extends PartOptions {
  pivot: Object3D;
  axis?: Axis;
  openAngle?: number;
}

export class HingedShutterControl {
  private readonly angle = new SpringScalar(0, { omega: 14, zeta: .82 });
  private readonly rest: InstanceType<typeof T.Quaternion>;
  private readonly axis: Axis;
  private readonly rotationAxis: Vector3;
  private readonly openAngle: number;
  private readonly rotation = new T.Quaternion();
  private drag?: { plane: RotaryDragPlane; angle: number | null; target: number; wasOpen: boolean };
  private latch = false;

  constructor(private readonly options: HingedShutterOptions) {
    this.rest = options.pivot.quaternion.clone();
    this.axis = options.axis ?? 'y';
    this.rotationAxis = unit(this.axis);
    this.openAngle = options.openAngle ?? 105 * Math.PI / 180;
  }

  setOpen(open: boolean, reduced = false, sound = false) {
    this.angle.target = open ? this.openAngle : 0;
    this.latch = sound;
    if (reduced) this.tick(0, true);
  }

  onPointerHover(raycaster: Raycaster) { return hover(this.options, raycaster, 'pointer'); }

  onPointerDown(raycaster: Raycaster) {
    if (!intersectMuseumPart(raycaster, this.options.part)) return false;
    const plane = new RotaryDragPlane(this.options.pivot, this.axis);
    this.drag = { plane, angle: plane.angle(raycaster), target: this.angle.value, wasOpen: this.angle.target === this.openAngle };
    this.latch = false;
    return true;
  }

  onPointerMove(raycaster: Raycaster, reduced = false) {
    const drag = this.drag;
    if (!drag) return null;
    const angle = drag.plane.angle(raycaster);
    if (angle !== null && drag.angle !== null) {
      drag.target = this.openAngle * phase01((drag.target + shortestAngle(drag.angle, angle)) / this.openAngle);
      this.angle.target = drag.target;
      if (reduced) this.tick(0, true);
    }
    drag.angle = angle;
    return null;
  }

  onPointerUp(_raycaster: Raycaster, moved: boolean, reduced = false) {
    if (!this.drag) return null;
    const { target, wasOpen } = this.drag;
    this.drag = undefined;
    this.setOpen(moved ? target / this.openAngle >= .5 : !wasOpen, reduced, true);
    return null;
  }

  onPointerCancel(reduced: boolean) {
    if (this.drag) this.setOpen(this.drag.wasOpen, reduced);
    this.drag = undefined;
  }

  tick(dt: number, reduced: boolean) {
    if (this.angle.step(dt, reduced)) {
      this.rotation.setFromAxisAngle(this.rotationAxis, this.angle.value);
      this.options.pivot.quaternion.copy(this.rest).multiply(this.rotation);
    }
    if (this.angle.settled && this.latch) {
      this.latch = false;
      playShutterLatch(reduced);
    }
  }

  isSettled() { return this.angle.settled; }
}

interface BrassKey extends PartOptions {
  selection: number;
  keepPhase?: boolean;
}

interface BrassKeyState {
  key: BrassKey;
  home: Vector3;
  travel: SpringScalar;
}

export class BrassKeyBank {
  private readonly keys: BrassKeyState[];
  private pressed?: BrassKeyState;

  constructor(keys: readonly BrassKey[], private readonly pressDistance = .0026, private readonly direction = new T.Vector3(0, -1, 0)) {
    this.keys = keys.map(key => ({ key, home: key.part.position.clone(), travel: new SpringScalar(0, { omega: 25 }) }));
  }

  private hit(raycaster: Raycaster) {
    let nearest: { key: BrassKeyState; distance: number; point: Vector3 } | undefined;
    for (const key of this.keys) {
      const hit = intersectMuseumPart(raycaster, key.key.part);
      if (hit && (!nearest || hit.distance < nearest.distance)) nearest = { key, distance: hit.distance, point: hit.point };
    }
    return nearest;
  }

  onPointerHover(raycaster: Raycaster): MuseumHoverHit | null {
    const hit = this.hit(raycaster);
    if (!hit) return null;
    const { label, part, partId } = hit.key.key;
    return { label, part, partId, cursor: 'pointer', worldPoint: hit.point };
  }

  onPointerDown(raycaster: Raycaster, reduced = false) {
    const hit = this.hit(raycaster);
    if (!hit) return false;
    this.pressed = hit.key;
    hit.key.travel.target = this.pressDistance;
    if (reduced) this.tick(0, true);
    return true;
  }

  onPointerUp(raycaster: Raycaster, moved: boolean, reduced = false): MuseumPointerResult | null {
    const pressed = this.pressed;
    this.onPointerCancel(reduced);
    if (!pressed || moved || this.hit(raycaster)?.key !== pressed) return null;
    playBrassClick(reduced);
    const { selection, keepPhase } = pressed.key;
    return { selection, keepPhase, foleyHandled: true };
  }

  onPointerCancel(reduced: boolean) {
    if (this.pressed) this.pressed.travel.target = 0;
    this.pressed = undefined;
    if (reduced) this.tick(0, true);
  }

  tick(dt: number, reduced: boolean) {
    for (const { key, home, travel } of this.keys) {
      if (travel.step(dt, reduced)) key.part.position.copy(home).addScaledVector(this.direction, travel.value);
    }
  }

  isSettled() { return this.keys.every(({ travel }) => travel.settled); }
}

interface SpecimenLoupeOptions extends HingedShutterOptions {
  focusTarget: string;
}

export class SpecimenLoupeControl {
  private readonly arm: HingedShutterControl;

  constructor(private readonly options: SpecimenLoupeOptions) {
    this.arm = new HingedShutterControl({ ...options, openAngle: options.openAngle ?? Math.PI / 3 });
  }

  onPointerHover(raycaster: Raycaster) { return hover(this.options, raycaster, 'zoom-in'); }

  onPointerUp(raycaster: Raycaster, moved: boolean, reduced = false): MuseumPointerResult | null {
    if (moved || !intersectMuseumPart(raycaster, this.options.part)) return null;
    this.setOpen(true, reduced);
    return { focusTarget: this.options.focusTarget };
  }

  setOpen(open: boolean, reduced = false) { this.arm.setOpen(open, reduced); }
  tick(dt: number, reduced: boolean) { this.arm.tick(dt, reduced); }
  isSettled() { return this.arm.isSettled(); }
}

/** The glow is local to the hovered meshes even if the GLB shares its brass atlas. */
export class HoverHighlighter {
  private part?: Object3D;
  private age = 0;
  private readonly gold = new T.Color('#8c6220');
  private readonly glowing = new Map<EmissiveMaterial, EmissiveMaterial>();
  private meshes: { mesh: Mesh; original: Mesh['material']; highlight: Mesh['material'] }[] = [];

  setHovered(part?: Object3D) {
    if (this.part === part) return;
    this.dispose();
    this.part = part;
    part?.traverse(object => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      const original = mesh.material;
      const highlight = Array.isArray(original) ? original.map(material => this.highlight(material)) : this.highlight(original);
      if (highlight === original || (Array.isArray(original) && Array.isArray(highlight) && highlight.every((m, i) => m === original[i]))) return;
      mesh.material = highlight;
      this.meshes.push({ mesh, original, highlight });
    });
    this.tick(0, false);
  }

  tick(dt: number, reduced: boolean) {
    this.age = reduced ? 0 : this.age + dt;
    const intensity = .25 + .035 * Math.sin(this.age * 4);
    for (const [base, glow] of this.glowing) {
      glow.emissive.copy(base.emissive).multiplyScalar(base.emissiveIntensity / intensity).add(this.gold);
      glow.emissiveIntensity = intensity;
    }
  }

  dispose() {
    for (const { mesh, original, highlight } of this.meshes) {
      if (mesh.material === highlight) mesh.material = original;
    }
    this.meshes = [];
    for (const glow of this.glowing.values()) glow.dispose();
    this.glowing.clear();
    this.part = undefined;
    this.age = 0;
  }

  private highlight(material: Material) {
    if (!('emissive' in material)) return material;
    const source = material as EmissiveMaterial;
    let glow = this.glowing.get(source);
    if (!glow) {
      glow = source.clone();
      glow.onBeforeCompile = source.onBeforeCompile;
      glow.customProgramCacheKey = source.customProgramCacheKey.bind(source);
      this.glowing.set(source, glow);
    }
    return glow;
  }
}
