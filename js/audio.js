// Zero-dependency Web Audio synthesizer for crisp arcade sound effects

import { getMuted, setMuted } from './storage.js';

let ctx = null;
let muted = getMuted();

function ensureCtx() {
  if (muted) return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) ctx = new AudioCtx();
  }
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  setMuted(muted);
  if (!muted) playTone(560, 0.08, 'triangle', 0.09);
  return muted;
}

export function playTone(freq = 440, duration = 0.1, type = 'sine', volume = 0.08, slideTo = null) {
  const c = ensureCtx();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
  }
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + duration);
}

export const sfx = {
  coin() {
    playTone(880, 0.08, 'triangle', 0.09, 1320);
    setTimeout(() => playTone(1320, 0.11, 'sine', 0.07, 1760), 45);
  },
  fuel() {
    playTone(420, 0.12, 'sine', 0.09, 760);
    setTimeout(() => playTone(660, 0.16, 'triangle', 0.08, 990), 80);
  },
  boost() {
    playTone(220, 0.22, 'sawtooth', 0.06, 620);
  },
  flip() {
    playTone(520, 0.12, 'triangle', 0.08, 1040);
    setTimeout(() => playTone(780, 0.15, 'triangle', 0.08, 1280), 75);
  },
  pop() {
    playTone(340, 0.07, 'sine', 0.09, 640);
  },
  hit() {
    playTone(170, 0.12, 'square', 0.07, 65);
  },
  crash() {
    playTone(140, 0.35, 'sawtooth', 0.1, 38);
  },
  win() {
    playTone(523, 0.12, 'triangle', 0.09);
    setTimeout(() => playTone(659, 0.12, 'triangle', 0.09), 90);
    setTimeout(() => playTone(784, 0.24, 'triangle', 0.1), 180);
  },
  click() {
    playTone(620, 0.04, 'sine', 0.05, 420);
  },
};
