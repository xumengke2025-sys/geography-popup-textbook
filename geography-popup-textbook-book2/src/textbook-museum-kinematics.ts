import { playGearTick } from './textbook-foley';

const TURN = 2 * Math.PI;
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const frameSeconds = (dt: number) => Number.isFinite(dt) ? Math.max(0, Math.min(.05, dt)) : 0;

export function shortestAngle(from: number, to: number) {
  const arc = to - from;
  return Math.atan2(Math.sin(arc), Math.cos(arc));
}

export interface SpringConfig {
  omega?: number;
  zeta?: number;
  epsilon?: number;
}

export class SpringScalar {
  target: number;
  velocity = 0;
  readonly omega: number;
  readonly zeta: number;
  readonly eps: number;

  constructor(public value = 0, config: SpringConfig = {}) {
    this.target = value;
    this.omega = config.omega ?? 16;
    this.zeta = config.zeta ?? .76;
    this.eps = config.epsilon ?? 1e-4;
  }

  protected get restValue() { return this.target; }
  protected get displacement() { return this.target - this.value; }

  get settled() { return this.value === this.restValue && this.velocity === 0; }

  snap(target: number) {
    this.value = this.target = target;
    this.velocity = 0;
  }

  /** Integrate in seconds. Returns true if the value or velocity changed. */
  step(dt: number, reduced = false): boolean {
    const { value, velocity } = this;
    if (reduced || dt <= 0) {
      this.snap(this.target);
    } else if (!this.settled && Number.isFinite(dt)) {
      const elapsed = frameSeconds(dt);
      const maxStep = Math.min(.018, .5 / (this.omega * Math.max(1, this.zeta)));
      const steps = Math.ceil(elapsed / maxStep);
      const h = elapsed / steps;
      for (let i = 0; i < steps; i++) {
        const acceleration = this.omega ** 2 * this.displacement - 2 * this.zeta * this.omega * this.velocity;
        this.velocity += acceleration * h;
        this.value += this.velocity * h;
      }
      if (Math.abs(this.displacement) < this.eps && Math.abs(this.velocity) < 10 * this.eps) {
        this.value = this.restValue;
        this.velocity = 0;
      }
    }
    return value !== this.value || velocity !== this.velocity;
  }
}

/** Angles use radians. Preserve the continuous representation when settling at the seam. */
export class SpringAngle extends SpringScalar {
  protected override get restValue() {
    return this.target + TURN * Math.round((this.value - this.target) / TURN);
  }

  protected override get displacement() { return shortestAngle(this.value, this.target); }
}

export interface CrankInertiaConfig {
  teethPerTurn?: number;
  turnsPerPhase?: number;
  cyclic?: boolean;
  onToothTick?: () => void;
}

export class CrankInertia {
  private position = 0;
  private toothTravel = 0;
  private remaining = 0;
  private speed = 0;
  private readonly teethPerPhase: number;

  constructor(phase = 0, private readonly config: CrankInertiaConfig = {}) {
    this.teethPerPhase = (config.teethPerTurn ?? 24) * (config.turnsPerPhase ?? 1);
    this.setPhase(phase);
  }

  get phase() { return this.config.cyclic ? this.position - Math.floor(this.position) : this.position; }
  get velocity() { return this.speed; }
  get settled() { return this.remaining === 0; }

  setPhase(phase: number) {
    this.stop();
    this.position = clamp01(phase);
    this.toothTravel = 0;
  }

  /** A pointer sample carries a signed phase delta and its elapsed seconds. */
  dragBy(delta: number, dt: number, reduced = false) {
    this.remaining = 0;
    const moved = this.advance(delta, reduced);
    this.speed = !reduced && dt > 0 && dt <= .12 ? Math.max(-2.5, Math.min(2.5, moved / dt)) : 0;
    return this.phase;
  }

  release(reduced = false, idleSeconds = 0) {
    this.speed *= Math.exp(-5.5 * Math.max(0, idleSeconds));
    const endStop = !this.config.cyclic && (this.phase === 0 && this.speed < 0 || this.phase === 1 && this.speed > 0);
    if (reduced || idleSeconds > .12 || endStop || Math.abs(this.speed) < .025) this.stop();
    else this.remaining = .45;
  }

  stop() { this.remaining = this.speed = 0; }

  /** The final sample commits the reading even if reduced motion interrupted the coast. */
  step(dt: number, reduced = false): { phase: number; commit: boolean; foleyHandled: true } | null {
    if (this.settled) return null;
    const elapsed = Math.min(this.remaining, frameSeconds(dt));
    if (!reduced && elapsed === 0) return null;
    if (reduced) {
      this.stop();
    } else {
      const decay = Math.exp(-5.5 * elapsed);
      const distance = this.speed * (1 - decay) / 5.5;
      this.advance(distance, false);
      this.speed *= decay;
      this.remaining -= elapsed;
      const endStop = !this.config.cyclic && (this.phase === 0 || this.phase === 1);
      if (endStop || this.remaining <= 1e-9 || Math.abs(this.speed) < .025) this.stop();
    }
    return { phase: this.phase, commit: this.settled, foleyHandled: true };
  }

  private advance(delta: number, reduced: boolean) {
    const next = this.position + delta;
    const position = this.config.cyclic ? next : clamp01(next);
    const moved = position - this.position;
    this.position = position;
    this.toothTravel += Math.abs(moved) * this.teethPerPhase;
    const teeth = Math.floor(this.toothTravel + 1e-9);
    this.toothTravel = Math.max(0, this.toothTravel - teeth);
    if (!reduced) {
      const tick = this.config.onToothTick ?? playGearTick;
      for (let i = 0; i < teeth; i++) tick();
    }
    return moved;
  }
}

export function solveSliderCrank(radius: number, rodLength: number, angle: number) {
  const pinHeight = radius * Math.sin(angle);
  const ratio = Math.max(-1, Math.min(1, pinHeight / rodLength));
  return {
    displacement: radius * Math.cos(angle) + Math.sqrt(Math.max(0, rodLength ** 2 - pinHeight ** 2)),
    rodAngle: -Math.asin(ratio),
  };
}

export function solveCamLift(eccentricity: number, angle: number) {
  return eccentricity * (1 - Math.cos(angle));
}

export const AmbientLife = {
  buoyancy(t: number, freq = 1.6, amp = .015, reduced = false) {
    return reduced ? 0 : amp * (.76 * Math.sin(t * freq) + .24 * Math.sin(t * freq * 1.7));
  },
  windFlutter(t: number, strength: number, reduced = false) {
    return reduced ? 0 : strength * (.032 * Math.sin(t * 4.2) + .014 * Math.sin(t * 7.7));
  },
  lampFlicker(t: number, reduced = false) {
    return reduced ? 1 : 1 + .037 * Math.sin(t * 6.1) + .015 * Math.sin(t * 10.7) + .008 * Math.sin(t * 2.9);
  },
  pendulumSway(t: number, amp: number, reduced = false) {
    const age = Math.max(0, t);
    return reduced ? 0 : amp * Math.exp(-1.2 * age) * Math.sin(7 * age);
  },
};

const firstContact = .28;
const springSweep = (t: number) => 1 - Math.exp(-7 * t) * (Math.cos(10 * t) + .7 * Math.sin(10 * t));

export class StagedUnfold {
  static readonly duration = .68;
  private seconds = 0;

  get progress() { return this.seconds / StagedUnfold.duration; }
  get settled() { return this.progress === 1; }
  get seated() { return this.progress >= firstContact; }

  reset(reduced = false) { this.seconds = reduced ? StagedUnfold.duration : 0; }

  step(dt: number, reduced = false) {
    this.seconds = reduced ? StagedUnfold.duration : Math.min(StagedUnfold.duration, this.seconds + Math.max(0, dt));
    return StagedUnfold.sample(this.progress);
  }

  /** The shared timeline also lets controllers sample their own hinges, pointers and flow opacity. */
  static sample(progress: number) {
    const travel = clamp01(progress / firstContact);
    const bounce = clamp01((progress - firstContact) / (.36 - firstContact));
    const arms = clamp01((progress - .18) / (.72 - .18)) - 1;
    const dials = clamp01((progress - .45) / (.95 - .45));
    const effects = clamp01((progress - .45) / (1 - .45));
    return {
      seatOffsetMetres: .0075 * (1 - travel) ** 3 + (bounce < 1 ? .0004 * Math.sin(Math.PI * bounce) : 0),
      contactAlpha: 1 - (1 - travel) ** 3,
      arms: 1 + 2.35 * arms ** 3 + 1.35 * arms ** 2,
      dials: springSweep(dials) + dials * (1 - springSweep(1)),
      effects: effects * effects * (3 - 2 * effects),
    };
  }
}
