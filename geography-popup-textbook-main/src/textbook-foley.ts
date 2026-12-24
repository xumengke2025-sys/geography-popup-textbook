/** Offline procedural Web Audio foley synthesizing 18th-century brass mechanics,
 * key clicks, and heavy cotton paper turns without external audio files. */

let ctx: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;
let lastTickAt = 0;
let lastFlipAt = 0;

function audioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = (window as any).AudioContext ?? (window as any).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function getNoiseBuffer(ac: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf;
  const len = Math.floor(ac.sampleRate * 0.14);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.06 * white) / 1.06;
    data[i] = last * 2.4;
  }
  noiseBuf = buf;
  return buf;
}

/** Crisp damped metallic brass-key / latch click. */
export function playBrassClick(reduced = false) {
  if (reduced) return;
  const ac = audioContext();
  if (!ac || ac.state !== 'running') return;
  try {
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const osc2 = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, t0);
    osc.frequency.exponentialRampToValueAtTime(520, t0 + 0.032);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(2640, t0);
    osc2.frequency.exponentialRampToValueAtTime(1420, t0 + 0.025);

    gain.gain.setValueAtTime(0.055, t0);
    gain.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.042);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc2.start(t0);
    osc.stop(t0 + 0.046);
    osc2.stop(t0 + 0.046);
  } catch {}
}

/** Fine escapement ratchet tick when cranking gears or scrubbing timeline. */
export function playGearTick(reduced = false) {
  if (reduced) return;
  const now = performance.now();
  if (now - lastTickAt < 52) return;
  lastTickAt = now;
  const ac = audioContext();
  if (!ac || ac.state !== 'running') return;
  try {
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2200, t0);
    osc.frequency.exponentialRampToValueAtTime(980, t0 + 0.014);
    gain.gain.setValueAtTime(0.016, t0);
    gain.gain.exponentialRampToValueAtTime(0.0004, t0 + 0.018);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + 0.020);
  } catch {}
}

/** Soft textured paper rustle when turning pages of the open textbook. */
export function playPageFlip(reduced = false) {
  if (reduced) return;
  const now = performance.now();
  if (now - lastFlipAt < 200) return;
  lastFlipAt = now;
  const ac = audioContext();
  if (!ac || ac.state !== 'running') return;
  try {
    const t0 = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = getNoiseBuffer(ac);

    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, t0);
    filter.frequency.exponentialRampToValueAtTime(1350, t0 + 0.085);
    filter.Q.value = 1.4;

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.linearRampToValueAtTime(0.048, t0 + 0.022);
    gain.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.115);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(t0);
    src.stop(t0 + 0.125);
  } catch {}
}

interface MuseumSound {
  duration: number;
  gain: number;
  attack: number;
  tone?: { type: OscillatorType; from: number; to: number };
  noise?: { type: BiquadFilterType; from: number; to: number; gain: number };
}

function playMuseumSound(ac: AudioContext, sound: MuseumSound, delay = 0) {
  const start = ac.currentTime + delay;
  const end = start + sound.duration;
  const envelope = ac.createGain();
  envelope.gain.setValueAtTime(.0001, start);
  envelope.gain.exponentialRampToValueAtTime(sound.gain, start + sound.attack);
  envelope.gain.exponentialRampToValueAtTime(.0001, end);
  envelope.connect(ac.destination);
  if (sound.tone) {
    const oscillator = ac.createOscillator();
    oscillator.type = sound.tone.type;
    oscillator.frequency.setValueAtTime(sound.tone.from, start);
    oscillator.frequency.exponentialRampToValueAtTime(sound.tone.to, end);
    oscillator.connect(envelope);
    oscillator.start(start);
    oscillator.stop(end);
  }
  if (sound.noise) {
    const source = ac.createBufferSource();
    source.buffer = getNoiseBuffer(ac);
    source.loop = sound.duration > source.buffer.duration;
    const filter = ac.createBiquadFilter();
    filter.type = sound.noise.type;
    filter.frequency.setValueAtTime(sound.noise.from, start);
    filter.frequency.exponentialRampToValueAtTime(sound.noise.to, end);
    const amount = ac.createGain();
    amount.gain.value = sound.noise.gain;
    source.connect(filter).connect(amount).connect(envelope);
    source.start(start);
    source.stop(end);
  }
}

/** The walnut plinth makes a low, short impact on the open pages. */
export function playWoodSeatThud(reduced = false) {
  if (reduced) return;
  const ac = audioContext();
  if (!ac || ac.state !== 'running') return;
  try {
    playMuseumSound(ac, {
      duration: .092, gain: .045, attack: .003,
      tone: { type: 'sine', from: 96, to: 43 },
      noise: { type: 'lowpass', from: 430, to: 120, gain: .65 },
    });
  } catch {}
}

/** The brass catch strikes once, followed by the smaller pawl. */
export function playShutterLatch(reduced = false) {
  if (reduced) return;
  const ac = audioContext();
  if (!ac || ac.state !== 'running') return;
  try {
    playMuseumSound(ac, {
      duration: .044, gain: .035, attack: .0015,
      tone: { type: 'triangle', from: 1460, to: 620 },
      noise: { type: 'bandpass', from: 2600, to: 1400, gain: .5 },
    });
    playMuseumSound(ac, {
      duration: .025, gain: .014, attack: .001,
      tone: { type: 'triangle', from: 2050, to: 1120 },
    }, .024);
  } catch {}
}

export function playWaterDrop(reduced = false) {
  if (reduced) return;
  const ac = audioContext();
  if (!ac || ac.state !== 'running') return;
  try {
    playMuseumSound(ac, {
      duration: .076, gain: .024, attack: .004,
      tone: { type: 'sine', from: 590, to: 1370 },
    });
  } catch {}
}

export function playValveHiss(reduced = false) {
  if (reduced) return;
  const ac = audioContext();
  if (!ac || ac.state !== 'running') return;
  try {
    playMuseumSound(ac, {
      duration: .27, gain: .095, attack: .023,
      noise: { type: 'bandpass', from: 2750, to: 840, gain: 1 },
    });
  } catch {}
}

// A single turn of the cover key plays one phrase of Jingle Bells. The
// damped overtones share the existing Web Audio context with the instruments.
export function windChimes() {
  const ac=audioContext();
  if(!ac)return ()=>{};
  const bus=ac.createGain();
  bus.gain.value=.064;bus.connect(ac.destination);
  const start=ac.currentTime+.07;
  for(const [beat,pitch] of [[0,4],[1,4],[2,4],[4,4],[5,4],[6,4],[8,4],[9,7],[10.5,0],[11,2],[12,4]]){
    const t=start+beat*.253,frequency=523.251*2**(pitch/12);
    for(const [ratio,strength,decay] of [[1,1,1.15],[2.01,.28,.59],[3.94,.14,.26]]){
      const osc=ac.createOscillator(), envelope=ac.createGain();
      osc.frequency.value=frequency*ratio;
      envelope.gain.setValueAtTime(0,t);
      envelope.gain.linearRampToValueAtTime(strength,t+.009);
      envelope.gain.exponentialRampToValueAtTime(.0001,t+decay);
      osc.connect(envelope);envelope.connect(bus);
      osc.start(t);osc.stop(t+decay+.01);
    }
  }
  return ()=>{
    bus.gain.setTargetAtTime(0,ac.currentTime,.015);
    window.setTimeout(()=>bus.disconnect(),100);
  };
}
