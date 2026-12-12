let sharedAudioCtx: AudioContext | null = null;
let audioMuted = false;

export function setAudioMuted(muted: boolean): void {
  audioMuted = muted;
}

export function isAudioMuted(): boolean {
  return audioMuted;
}

function getAudioContext(): AudioContext | null {
  if (audioMuted || typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playTitleStampThud(): void {
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'suspended') return;
  const now = ctx.currentTime;

  // Bass-heavy rubber/ink stamp thud
  const bass = ctx.createOscillator();
  const bassGain = ctx.createGain();
  bass.type = 'sine';
  bass.frequency.setValueAtTime(130, now);
  bass.frequency.exponentialRampToValueAtTime(34, now + 0.24);
  bassGain.gain.setValueAtTime(0.32, now);
  bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
  bass.connect(bassGain);
  bassGain.connect(ctx.destination);
  bass.start(now);
  bass.stop(now + 0.28);

  // Crisp paper stamp snap
  const snap = ctx.createOscillator();
  const snapGain = ctx.createGain();
  snap.type = 'triangle';
  snap.frequency.setValueAtTime(360, now);
  snap.frequency.exponentialRampToValueAtTime(75, now + 0.055);
  snapGain.gain.setValueAtTime(0.14, now);
  snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
  snap.connect(snapGain);
  snapGain.connect(ctx.destination);
  snap.start(now);
  snap.stop(now + 0.07);
}

export function playDoorSlamShut(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Heavy low-end door slam thud
  const thudOsc = ctx.createOscillator();
  const thudGain = ctx.createGain();
  thudOsc.type = 'sine';
  thudOsc.frequency.setValueAtTime(145, now);
  thudOsc.frequency.exponentialRampToValueAtTime(30, now + 0.28);
  thudGain.gain.setValueAtTime(0.38, now);
  thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
  thudOsc.connect(thudGain);
  thudGain.connect(ctx.destination);
  thudOsc.start(now);
  thudOsc.stop(now + 0.32);

  // Short noise burst for door frame impact
  const bufferSize = Math.floor(ctx.sampleRate * 0.09);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(700, now);
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.22, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(now);

  // Metallic latch click right after slam
  const latchOsc = ctx.createOscillator();
  const latchGain = ctx.createGain();
  latchOsc.type = 'triangle';
  latchOsc.frequency.setValueAtTime(1180, now + 0.09);
  latchOsc.frequency.exponentialRampToValueAtTime(240, now + 0.14);
  latchGain.gain.setValueAtTime(0.001, now);
  latchGain.gain.setValueAtTime(0.2, now + 0.09);
  latchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.145);
  latchOsc.connect(latchGain);
  latchGain.connect(ctx.destination);
  latchOsc.start(now + 0.09);
  latchOsc.stop(now + 0.15);
}

export function playDoorLatchClick(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const clickOsc = ctx.createOscillator();
  const clickGain = ctx.createGain();
  clickOsc.type = 'triangle';
  clickOsc.frequency.setValueAtTime(1050, now);
  clickOsc.frequency.exponentialRampToValueAtTime(210, now + 0.045);

  clickGain.gain.setValueAtTime(0.2, now);
  clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

  clickOsc.connect(clickGain);
  clickGain.connect(ctx.destination);
  clickOsc.start(now);
  clickOsc.stop(now + 0.055);
}

export function playSpotlightBuzz(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(120, now);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(360, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.05, now + 0.12);
  gain.gain.linearRampToValueAtTime(0.012, now + 0.32);
  gain.gain.linearRampToValueAtTime(0.055, now + 0.52);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.9);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.92);
}

export function playDialogueTick(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(520 + Math.random() * 140, now);
  osc.frequency.exponentialRampToValueAtTime(320, now + 0.022);

  gain.gain.setValueAtTime(0.028, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.024);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.026);
}

export function playPaperSlide(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const bufferSize = Math.floor(ctx.sampleRate * 0.18);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    const env = Math.sin((i / bufferSize) * Math.PI);
    data[i] = (Math.random() * 2 - 1) * env;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(900, now);
  filter.frequency.exponentialRampToValueAtTime(2200, now + 0.16);
  filter.Q.setValueAtTime(1.4, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.09, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);
}

export function playStressSpikeThud(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(92, now);
  osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);

  gain.gain.setValueAtTime(0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.25);
}

export function playTurnRatingCue(rating: 'BAD' | 'GOOD' | 'GREAT' | 'GOTTHEM'): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  if (rating === 'BAD') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.16);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
    return;
  }

  if (rating === 'GOOD') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.11);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
    return;
  }

  if (rating === 'GREAT') {
    [523.25, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      gain.gain.setValueAtTime(0.09, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.2);
    });
    return;
  }

  // GOTTHEM! glowing golden chime + punch
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + idx * 0.045);
    gain.gain.setValueAtTime(0.11, now + idx * 0.045);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.34);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.045);
    osc.stop(now + idx * 0.045 + 0.36);
  });
}

export function playVerdictImpact(kind: 'win' | 'fail'): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Heavy punchy stamp-slam impact thud
  const slamOsc = ctx.createOscillator();
  const slamGain = ctx.createGain();
  slamOsc.type = 'sine';
  slamOsc.frequency.setValueAtTime(165, now);
  slamOsc.frequency.exponentialRampToValueAtTime(28, now + 0.34);
  slamGain.gain.setValueAtTime(0.42, now);
  slamGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
  slamOsc.connect(slamGain);
  slamGain.connect(ctx.destination);
  slamOsc.start(now);
  slamOsc.stop(now + 0.38);

  // Crisp rubber/wood stamp snap transient
  const bufferSize = Math.floor(ctx.sampleRate * 0.08);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(850, now);
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.25, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
  noise.connect(bp);
  bp.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(now);

  if (kind === 'win') {
    const freqs = [220, 277.18, 329.63];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + 0.06 + idx * 0.07);
      gain.gain.setValueAtTime(0.001, now + 0.06 + idx * 0.07);
      gain.gain.linearRampToValueAtTime(0.095, now + 0.06 + idx * 0.07 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06 + idx * 0.07 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + 0.06 + idx * 0.07);
      osc.stop(now + 0.06 + idx * 0.07 + 0.6);
    });
  } else {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now + 0.03);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.5);
    gain.gain.setValueAtTime(0.24, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + 0.03);
    osc.stop(now + 0.54);
  }
}
