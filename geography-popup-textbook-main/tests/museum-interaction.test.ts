import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { BrassKeyBank, HingedShutterControl, HoverHighlighter, LinearSliderControl, MuseumPhaseControls, RotaryCrankControl, SpecimenLoupeControl } from '../src/textbook-museum-interaction';

vi.mock('../src/reference/engine.js', async () => ({ THREE: await import('three') }));

const ray = (x: number, y: number) => new Raycaster(new Vector3(x, y, 2), new Vector3(0, 0, -1));
const knob = () => new Mesh(new BoxGeometry(.2, .2, .2), new MeshStandardMaterial());

describe('museum direct manipulation', () => {
  it('drags a crank across twelve o’clock in its frozen pivot frame and continues after release', () => {
    const pivot = new Group(), part = knob();
    part.position.set(-1, .02, 0);
    pivot.add(part);
    let now = 1;
    const crank = new RotaryCrankControl({ part, pivot, partId: 'wheel', label: '手轮', clock: () => now });
    crank.setPhase(.5);
    expect(crank.onPointerHover(ray(-1, .02))).toMatchObject({ cursor: 'grab', partId: 'wheel' });
    expect(crank.onPointerDown(ray(-1, .02))).toBe(true);
    pivot.rotation.z = 1;
    now += .02;
    const change = crank.onPointerMove(ray(-1, -.12));
    expect(change?.phase).toBeGreaterThan(.5);
    expect(change?.phase).toBeLessThan(.53);
    expect(crank.onPointerUp(ray(-1, -.12), true)).toEqual({ commit: false });
    expect(crank.tick(.02, false)?.phase).toBeGreaterThan(change!.phase!);
    crank.onPointerCancel();
    expect(crank.isSettled()).toBe(true);
  });

  it('projects slider movement along a rotated rail and preserves the grab offset', () => {
    const frame = new Group(), part = knob();
    frame.rotation.z = Math.PI / 2;
    frame.add(part);
    part.position.x = .3;
    const slider = new LinearSliderControl({
      frame, part, partId: 'rail', label: '游标', start: new Vector3(), end: new Vector3(1, 0, 0),
    });
    slider.setPhase(.3);
    expect(slider.onPointerDown(ray(0, .35))).toBe(true);
    expect(slider.onPointerMove(ray(.2, .35))?.phase).toBeCloseTo(.3);
    expect(slider.onPointerMove(ray(.2, .75))?.phase).toBeCloseTo(.7);
    expect(slider.onPointerMove(ray(.2, 2))?.phase).toBe(1);
    slider.onPointerCancel();
    expect(slider.onPointerMove(ray(0, .3))).toBeNull();
  });

  it('hands the current playhead to the rail and cancels the crank coast on grab', () => {
    const frame = new Group(), wheel = knob(), carriage = knob();
    wheel.position.set(-1, .02, 0);
    carriage.position.set(.4, .5, 0);
    frame.add(wheel, carriage);
    let now = 1;
    const drive = new MuseumPhaseControls(new RotaryCrankControl({
      part: wheel, pivot: frame, partId: 'wheel', label: '手轮', clock: () => now,
    }), new LinearSliderControl({
      part: carriage, frame, partId: 'rail', label: '游标', start: new Vector3(0, .5, 0), end: new Vector3(1, .5, 0),
    }));
    drive.setPhase(.5);
    expect(drive.onPointerDown(ray(-1, .02))).toBe(true);
    now += .02;
    const released = drive.onPointerMove(ray(-1, -.24))!.phase!;
    drive.setPhase(released + Number.EPSILON);
    drive.onPointerUp(ray(-1, -.24), true);
    expect(drive.isSettled()).toBe(false);
    expect(drive.onPointerDown(ray(.4, .5))).toBe(true);
    expect(drive.isSettled()).toBe(true);
    expect(drive.tick(.1, false)).toBeNull();
    expect(drive.onPointerMove(ray(.7, .5))?.phase).toBeCloseTo(released + .3);
  });

  it('opens a shutter to 105 degrees and returns a loupe focus target in reduced mode', () => {
    const pivot = new Group(), part = knob();
    pivot.add(part);
    const options = { pivot, part, axis: 'z' as const, partId: 'door', label: '观察窗' };
    const shutter = new HingedShutterControl(options);
    expect(shutter.onPointerDown(ray(0, .04))).toBe(true);
    shutter.onPointerUp(ray(0, .04), false, true);
    expect(pivot.rotation.z).toBeCloseTo(105 * Math.PI / 180);
    shutter.setOpen(false, true);
    expect(pivot.rotation.z).toBeCloseTo(0, 12);
    const loupe = new SpecimenLoupeControl({ ...options, focusTarget: 'sample' });
    expect(loupe.onPointerUp(ray(0, .04), false, true)).toEqual({ focusTarget: 'sample' });
    expect(pivot.rotation.z).toBeCloseTo(Math.PI / 3);
    loupe.setOpen(false, true);
    expect(loupe.isSettled()).toBe(true);
  });

  it('presses and releases brass keys without selecting on a drag or cancellation', () => {
    const part = knob();
    const bank = new BrassKeyBank([{ part, partId: 'key', label: '铜键', selection: 3, keepPhase: true }]);
    expect(bank.onPointerDown(ray(0, 0), true)).toBe(true);
    expect(part.position.y).toBeLessThan(0);
    expect(bank.onPointerUp(ray(0, 0), false, true)).toEqual({ selection: 3, keepPhase: true, foleyHandled: true });
    expect(part.position.y).toBe(0);
    bank.onPointerDown(ray(0, 0), true);
    expect(bank.onPointerUp(ray(0, 0), true, true)).toBeNull();
    bank.onPointerDown(ray(0, 0), false);
    bank.tick(.03, false);
    bank.onPointerCancel(true);
    expect(bank.isSettled()).toBe(true);
    expect(part.position.y).toBe(0);
  });

  it('highlights just the hovered part and restores the original shared atlas on leave', () => {
    const model = knob(), neighbour = new Mesh(model.geometry, model.material);
    const material = model.material;
    material.emissive.set('#142c4e');
    const highlighter = new HoverHighlighter();
    highlighter.setHovered(model);
    highlighter.tick(.5, false);
    const glow = model.material;
    expect(glow).not.toBe(material);
    expect(glow.emissiveIntensity).toBeGreaterThan(.25);
    expect(neighbour.material).toBe(material);
    expect(material.emissive.getHexString()).toBe('142c4e');
    const dispose = vi.fn();
    glow.addEventListener('dispose', dispose);
    highlighter.dispose();
    expect(model.material).toBe(material);
    expect(dispose).toHaveBeenCalledOnce();
  });
});
