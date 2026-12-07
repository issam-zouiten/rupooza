'use client';

let audioCtx: AudioContext | null = null;
let muted = false;

function getCtx(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSfxMuted(): boolean {
  return muted;
}

export function setSfxMuted(val: boolean): void {
  muted = val;
}

function tone(
  freqStart: number,
  freqEnd: number,
  duration: number,
  type: OscillatorType = 'triangle',
  gainPeak = 0.14,
  delay = 0
): void {
  const ctx = getCtx();
  if (!ctx) return;

  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, t0);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + duration);
  }

  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

export const sfx = {
  pop: () => tone(520, 960, 0.06, 'sine', 0.12),
  tick: () => tone(1080, 900, 0.04, 'triangle', 0.08),
  panicTick: () => tone(1520, 1280, 0.045, 'square', 0.09),
  success: () => {
    tone(587.33, 587.33, 0.09, 'triangle', 0.13, 0);
    tone(880.0, 880.0, 0.14, 'triangle', 0.14, 0.07);
  },
  error: () => {
    tone(220, 130, 0.18, 'sawtooth', 0.13, 0);
    tone(160, 110, 0.16, 'sawtooth', 0.11, 0.08);
  },
  twist: () => {
    tone(320, 940, 0.18, 'sawtooth', 0.13, 0);
    tone(660, 1320, 0.22, 'triangle', 0.14, 0.12);
  },
  victory: () => {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      tone(f, f * 1.01, 0.18, 'triangle', 0.15, idx * 0.08);
    });
  },
};
