import { describe, expect, it, vi } from 'vitest';
import { AmbientLife, CrankInertia, shortestAngle, solveCamLift, solveSliderCrank, SpringAngle, SpringScalar, StagedUnfold } from '../src/textbook-museum-kinematics';

describe('museum kinematics', () => {
  it('converges under mixed frame intervals and finishes exactly at rest', () => {
    const spring = new SpringScalar(0, { omega: 26, zeta: .95 });
    spring.target = 1;
    expect(spring.step(1 / 60)).toBe(true);
    expect(spring.value).toBeGreaterThan(0);
    expect(spring.value).toBeLessThan(1);
    for (let i = 0; i < 80; i++) spring.step(i % 2 ? 1 / 120 : .12);
    expect(spring.settled).toBe(true);
    expect(spring.value).toBe(1);
    expect(spring.velocity).toBe(0);
    expect(spring.step(1 / 60)).toBe(false);
  });

  it('snaps exactly to the requested value in the reduced-motion frame', () => {
    for (const spring of [new SpringScalar(), new SpringAngle()]) {
      spring.target = .5;
      spring.step(1 / 60);
      expect(spring.velocity).not.toBe(0);
      spring.target = -2.8;
      spring.step(.001, true);
      expect(spring.value).toBe(-2.8);
      expect(spring.velocity).toBe(0);
      expect(spring.settled).toBe(true);
    }
  });

  it('crosses the angle seam along the short arc without a numeric jump at rest', () => {
    const degrees = Math.PI / 180;
    const spring = new SpringAngle(179 * degrees);
    spring.target = -179 * degrees;
    for (let i = 0; i < 100; i++) {
      spring.step(1 / 120);
      expect(spring.value / degrees).toBeGreaterThanOrEqual(179);
      expect(spring.value / degrees).toBeLessThan(182);
    }
    expect(spring.value / degrees).toBeCloseTo(181);
    expect(spring.settled).toBe(true);
    expect(shortestAngle(-179 * degrees, 179 * degrees) / degrees).toBeCloseTo(-2);
  });

  it('clicks once per physical tooth and coasts with exponentially decreasing speed', () => {
    const onToothTick = vi.fn();
    const crank = new CrankInertia(.4, { teethPerTurn: 10, turnsPerPhase: 2, onToothTick });
    crank.dragBy(.025, .04);
    expect(onToothTick).not.toHaveBeenCalled();
    crank.dragBy(.05, .04);
    expect(onToothTick).toHaveBeenCalledTimes(1);
    expect(crank.phase).toBeCloseTo(.475);
    crank.release();
    const sample = crank.step(.04);
    expect(sample?.phase).toBeGreaterThan(.475);
    expect(crank.velocity).toBeCloseTo(1.25 * Math.exp(-5.5 * .04));
    let finalSample;
    for (let i = 0; i < 30 && !crank.settled; i++) finalSample = crank.step(1 / 60);
    expect(finalSample?.commit).toBe(true);
    expect(crank.step(1 / 60)).toBeNull();
    expect(onToothTick.mock.calls.length).toBe(Math.floor((crank.phase - .4) * 20 + 1e-9));
  });

  it('respects end stops, reports a wrap on a cyclic crank and cancels coasting on reduction', () => {
    const tick = vi.fn();
    const bounded = new CrankInertia(.97, { onToothTick: tick });
    expect(bounded.dragBy(.2, .03)).toBe(1);
    bounded.release();
    expect(bounded.settled).toBe(true);
    expect(bounded.dragBy(-.1, .05, true)).toBe(.9);
    bounded.release(true);
    expect(tick).not.toHaveBeenCalled();
    const cyclic = new CrankInertia(.97, { cyclic: true, onToothTick: tick });
    expect(cyclic.dragBy(.08, .03)).toBeCloseTo(.05);
    cyclic.release();
    expect(cyclic.step(.01, true)).toMatchObject({ phase: cyclic.phase, commit: true });
    expect(cyclic.velocity).toBe(0);
  });

  it('solves the pin geometry and keeps ornamental motion at equilibrium under reduction', () => {
    const solution = solveSliderCrank(.005, .019, Math.PI / 4);
    expect(Math.hypot(solution.displacement - .005 * Math.SQRT1_2, .005 * Math.SQRT1_2)).toBeCloseTo(.019);
    expect(Math.sin(solution.rodAngle)).toBeCloseTo(-.005 * Math.SQRT1_2 / .019);
    expect(solveCamLift(.003, Math.PI)).toBeCloseTo(.006);
    expect(AmbientLife.buoyancy(1, 1.6, .015, true)).toBe(0);
    expect(AmbientLife.windFlutter(1, 1, true)).toBe(0);
    expect(AmbientLife.pendulumSway(1, 1, true)).toBe(0);
    expect(AmbientLife.lampFlicker(1, true)).toBe(1);
  });

  it('seats, unfolds and fades in over .68 seconds with an exact reduced pose', () => {
    const unfold = new StagedUnfold();
    expect(StagedUnfold.sample(0)).toMatchObject({ seatOffsetMetres: .0075, contactAlpha: 0, arms: 0, dials: 0, effects: 0 });
    const rebound = StagedUnfold.sample(.32);
    expect(rebound.seatOffsetMetres).toBeCloseTo(.0004);
    expect(rebound.contactAlpha).toBe(1);
    expect(rebound.arms).toBeGreaterThan(0);
    expect(rebound.effects).toBe(0);
    unfold.step(.67);
    expect(unfold.seated).toBe(true);
    expect(unfold.settled).toBe(false);
    const seated = unfold.step(.01);
    expect(unfold.settled).toBe(true);
    expect(seated).toEqual({ seatOffsetMetres: 0, contactAlpha: 1, arms: 1, dials: 1, effects: 1 });
    unfold.reset();
    expect(unfold.step(0, true)).toEqual(seated);
  });
});
