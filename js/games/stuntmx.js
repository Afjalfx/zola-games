// StuntMX 3D v5.0 — Full 3D Forest Hillside Stunt Bike Trials!
// Upgrades: continuous sloped 3D hillside (no flat cutaway wall!), misty forest fog,
// animated rushing river + cliff waterfall + mist spray, mossy fallen log jump ramp,
// glowing green beacon checkpoints, toppling physics tire stack at finish line,
// dynamic air zoom-out camera, orange-yellow rocket exhaust flame + long smoke trail,
// top sliding bike-icon progress bar, 12 handcrafted levels across 4 biomes, live 3D Garage!
// Credits: "Jump Dirt Bike" GLB by vinish.dev (CC BY 4.0); PBR maps & HDRI by Poly Haven (CC0).

import * as THREE from '../vendor/three.module.min.js';
import { RGBELoader } from '../vendor/RGBELoader.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { createSkyDome, buildEnvMap, createSoftRadialTexture } from './threeHelpers.js';

const SAVE_KEY = 'zola_stuntmx_v5';
const DEFAULT_SAVE = {
  guestId: 'Player' + String(1000 + Math.floor(Math.random() * 8999)),
  coins: 150,
  gems: 5,
  tickets: 1,
  xp: 0,
  selectedBike: 'dirt',
  unlockedBikes: ['dirt'],
  paint: '#4ade80', // crisp motocross lime-green default!
  upgrades: { engine: 1, susp: 1, nitro: 1, brakes: 1 },
  bestStars: {},
  bestTimes: {},
};

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem('zola_stuntmx_v2');
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const p = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...p,
      upgrades: { ...DEFAULT_SAVE.upgrades, ...(p.upgrades || {}) },
      bestStars: { ...(p.bestStars || {}) },
      bestTimes: { ...(p.bestTimes || {}) },
      unlockedBikes: Array.isArray(p.unlockedBikes) && p.unlockedBikes.length ? p.unlockedBikes : ['dirt'],
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

function writeSave(save) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ignore */ }
}

const BIKES = {
  dirt: { id: 'dirt', name: 'MOTOCROSS', cost: 0, desc: 'Agile forest trail bike', topSpeed: 31, accel: 31, spin: 12.6, grip: 1.05, nitro: 1.0 },
  trial: { id: 'trial', name: 'TRIAL PRO', cost: 250, desc: 'Ultra-light flip machine', topSpeed: 30, accel: 35, spin: 16.2, grip: 1.2, nitro: 1.15 },
  scram: { id: 'scram', name: 'SCRAMBLER X', cost: 450, desc: 'Heavy jump stability', topSpeed: 33.5, accel: 33, spin: 13.4, grip: 1.18, nitro: 1.25 },
  apex: { id: 'apex', name: 'APEX NITRO', cost: 700, desc: 'Pro race fairing & twin boost', topSpeed: 37, accel: 37, spin: 14.2, grip: 1.15, nitro: 1.45 },
};

const PAINTS = [
  { name: 'Lime', hex: '#4ade80' },
  { name: 'Crimson', hex: '#ef233c' },
  { name: 'Cobalt', hex: '#38bdf8' },
  { name: 'Amber', hex: '#f59e0b' },
];

// ---------- Procedural Helper Textures ----------
function makeWaterfallTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, '#bae6fd');
  g.addColorStop(0.5, '#f0f9ff');
  g.addColorStop(1, '#7dd3fc');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.65)' : 'rgba(56,189,248,0.45)';
    ctx.fillRect(Math.random() * 124, Math.random() * 256, 3 + Math.random() * 5, 22 + Math.random() * 44);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHazardTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 32;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#facc15'; ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = '#111827';
  for (let x = -32; x < 160; x += 28) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 14, 0); ctx.lineTo(x + 28, 32); ctx.lineTo(x + 14, 32); ctx.closePath(); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCheckerTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    ctx.fillStyle = (x + y) % 2 === 0 ? '#facc15' : '#0f172a';
    ctx.fillRect(x * 16, y * 16, 16, 16);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSignTexture(label = 'JUMP!') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#facc15'; ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#111827'; ctx.lineWidth = 10; ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = '#111827'; ctx.font = 'bold 52px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- 12 Handcrafted Levels Across 4 Rich Biomes ----------
function buildLevelData(index) {
  const flat = (x0, x1, y, kind = 'hill') => ({ x0, x1, kind, fn: () => y });
  const ramp = (x0, x1, y0, y1, kind = 'wood', curve = 1.65) => ({
    x0, x1, kind, fn: (t) => y0 + (y1 - y0) * Math.pow(t, curve),
  });
  const bump = (x0, x1, yBase, amp, freq = 1, kind = 'hill') => ({
    x0, x1, kind, fn: (t) => yBase + Math.sin(t * Math.PI * freq) * amp,
  });
  const slope = (x0, x1, y0, y1, kind = 'hill') => ({
    x0, x1, kind, fn: (t) => y0 + (y1 - y0) * (0.5 - 0.5 * Math.cos(t * Math.PI)),
  });

  const defs = [
    { name: 'Forest Ridge', biome: 'forest', par: 20, river: [118, 152, -3.6], log: [158, 174, 0.2, 4.4], finishX: 238, cps: [66, 154],
      segs: [flat(-18, 14, 0, 'hill'), ramp(14, 28, 0, 4.0, 'wood', 1.7), slope(34, 62, 1.2, -1.8, 'hill'),
        ramp(62, 74, -1.8, 2.2, 'wood', 1.6), bump(78, 108, 0.4, 2.6, 1, 'hill'), ramp(108, 121, 0.4, 4.6, 'wood', 1.72),
        flat(150, 160, 0.2, 'hill'), ramp(158, 173, 0.2, 4.4, 'log', 1.45), slope(179, 212, 1.6, 0.0, 'hill'),
        ramp(202, 214, 0.4, 3.6, 'wood', 1.7), flat(218, 266, 0, 'hill')],
      crates: [48, 168], pads: [102, 198] },
    { name: 'River Falls', biome: 'forest', par: 22, river: [86, 126, -3.8], log: [132, 148, 0.4, 4.8], finishX: 252, cps: [74, 152],
      segs: [flat(-18, 16, 0, 'hill'), bump(16, 46, 0, 2.8, 2, 'hill'), ramp(46, 58, 0, 4.2, 'wood', 1.72),
        flat(66, 80, 1.0, 'hill'), ramp(74, 88, 1.0, 5.4, 'wood', 1.78),
        flat(124, 134, 0.4, 'hill'), ramp(132, 148, 0.4, 4.8, 'log', 1.5),
        slope(156, 194, 2.2, -0.6, 'hill'), ramp(194, 208, -0.6, 4.2, 'wood', 1.75), flat(220, 280, 0.2, 'hill')],
      crates: [54, 186], pads: [68, 188] },
    { name: 'Escape The Ridge', biome: 'forest', par: 24, river: [140, 178, -4.0], log: [184, 200, 0.5, 5.2], finishX: 274, cps: [88, 182],
      segs: [flat(-18, 12, 0, 'hill'), ramp(12, 25, 0, 4.2, 'wood', 1.7),
        slope(32, 66, 0.8, -2.2, 'hill'), ramp(66, 79, -2.2, 2.4, 'wood', 1.65),
        flat(86, 106, 0.8, 'container'), bump(106, 132, 0.8, 2.9, 1, 'hill'),
        ramp(128, 142, 0.8, 5.4, 'wood', 1.78),
        flat(176, 186, 0.5, 'hill'), ramp(184, 200, 0.5, 5.2, 'log', 1.48),
        slope(208, 240, 2.2, 0.0, 'hill'), ramp(228, 240, 0.5, 4.4, 'wood', 1.7), flat(248, 302, 0, 'hill')],
      crates: [96, 196], pads: [122, 224] },
    { name: 'Timber Bridge', biome: 'forest', par: 25, river: [62, 102, -4.2], log: [164, 180, 1.0, 5.4], finishX: 268, cps: [108, 192],
      segs: [flat(-18, 16, 0, 'hill'), ramp(16, 30, 0, 4.4, 'wood', 1.7),
        flat(36, 54, 1.8, 'container'), ramp(54, 65, 1.8, 5.6, 'wood', 1.75),
        flat(100, 128, 0.6, 'hill'), ramp(128, 142, 0.6, 4.8, 'wood', 1.75),
        flat(148, 166, 1.0, 'hill'), ramp(164, 180, 1.0, 5.4, 'log', 1.5),
        slope(188, 224, 2.6, 0.2, 'hill'), ramp(224, 236, 0.2, 4.0, 'wood', 1.65), flat(244, 294, 0.2, 'hill')],
      crates: [44, 174], pads: [48, 122] },
    { name: 'Canyon Gap', biome: 'canyon', par: 25, river: null, log: [128, 144, 1.4, 6.0], finishX: 278, cps: [92, 188],
      segs: [flat(-18, 16, 0, 'hill'), ramp(16, 32, 0, 5.4, 'hill', 1.55),
        flat(44, 70, 2.6, 'hill'), ramp(70, 84, 2.6, 6.4, 'wood', 1.78),
        flat(96, 130, 1.4, 'hill'), ramp(128, 144, 1.4, 6.0, 'log', 1.45),
        slope(156, 198, 2.8, 0.4, 'hill'), bump(198, 226, 0.4, 3.6, 1, 'hill'),
        ramp(226, 240, 0.4, 5.2, 'wood', 1.75), flat(254, 304, 0.2, 'hill')],
      crates: [58, 212], pads: [64, 120, 220] },
    { name: 'Steel Harbor', biome: 'dock', par: 27, river: [114, 150, -3.8], log: null, finishX: 288, cps: [94, 194],
      segs: [flat(-18, 16, 0, 'steel'), ramp(16, 30, 0, 4.4, 'steel', 1.7),
        flat(42, 68, 3.0, 'container'), ramp(68, 82, 3.0, 0.6, 'steel', 1.25),
        ramp(82, 96, 0.6, 5.0, 'wood', 1.75), flat(96, 116, 2.2, 'container'),
        flat(148, 174, 2.6, 'container'), ramp(174, 188, 2.6, 6.4, 'wood', 1.75),
        flat(202, 228, 0.8, 'steel'), ramp(228, 242, 0.8, 5.0, 'wood', 1.72), flat(254, 314, 0.8, 'steel')],
      crates: [54, 162], pads: [10, 108, 222] },
    { name: 'Red Mesa', biome: 'canyon', par: 28, river: null, log: [80, 96, 1.8, 6.4], finishX: 292, cps: [104, 200],
      segs: [flat(-18, 14, 0, 'hill'), bump(14, 50, 0, 3.4, 2, 'hill'),
        ramp(50, 64, 0, 5.2, 'wood', 1.75), flat(72, 82, 1.8, 'hill'),
        ramp(80, 96, 1.8, 6.4, 'log', 1.5), flat(106, 134, 2.2, 'hill'),
        ramp(134, 148, 2.2, 6.8, 'wood', 1.8), slope(162, 204, 3.0, 0.2, 'hill'),
        ramp(204, 218, 0.2, 5.8, 'wood', 1.75), bump(232, 260, 0.8, 2.8, 1, 'hill'), flat(260, 318, 0.2, 'hill')],
      crates: [120, 246], pads: [44, 128, 198] },
    { name: 'Container Rush', biome: 'dock', par: 28, river: [176, 212, -4.0], log: null, finishX: 296, cps: [102, 214],
      segs: [flat(-18, 16, 0, 'steel'), flat(26, 48, 1.8, 'container'), flat(58, 80, 3.6, 'container'),
        ramp(80, 94, 3.6, 6.6, 'wood', 1.75), flat(106, 132, 2.4, 'steel'),
        bump(132, 158, 2.4, 2.6, 2, 'steel'), ramp(164, 178, 2.2, 6.8, 'wood', 1.78),
        flat(210, 238, 1.8, 'container'), ramp(238, 252, 1.8, 5.4, 'wood', 1.72), flat(266, 322, 0.6, 'steel')],
      crates: [68, 224], pads: [10, 74, 158, 232] },
    { name: 'Mossy Valley', biome: 'forest', par: 29, river: [108, 148, -4.2], log: [204, 222, 1.2, 5.8], finishX: 302, cps: [94, 192],
      segs: [flat(-18, 16, 0, 'hill'), ramp(16, 30, 0, 4.8, 'wood', 1.75),
        slope(40, 74, 2.0, -1.2, 'hill'), bump(74, 100, -1.2, 2.8, 1, 'hill'),
        ramp(96, 110, 0.2, 5.6, 'wood', 1.78), flat(146, 178, 1.0, 'hill'),
        bump(178, 206, 1.0, 2.4, 1, 'hill'), ramp(204, 222, 1.2, 5.8, 'log', 1.48),
        slope(234, 272, 2.6, 0.0, 'hill'), ramp(258, 270, 0.6, 4.6, 'wood', 1.7), flat(278, 328, 0, 'hill')],
      crates: [56, 164], pads: [90, 196] },
    { name: 'Midnight Yard', biome: 'night', par: 29, river: [130, 166, -3.8], log: null, finishX: 300, cps: [98, 196],
      segs: [flat(-18, 18, 0, 'steel'), ramp(18, 32, 0, 4.8, 'wood', 1.75),
        flat(46, 72, 2.0, 'steel'), ramp(72, 86, 2.0, 6.0, 'wood', 1.8),
        flat(100, 132, 1.2, 'container'), flat(164, 194, 2.4, 'container'),
        ramp(194, 208, 2.4, 6.8, 'wood', 1.78), slope(224, 256, 2.8, 0.6, 'steel'),
        ramp(248, 260, 1.0, 4.6, 'wood', 1.7), flat(272, 326, 0.4, 'steel')],
      crates: [58, 180], pads: [12, 66, 188, 242] },
    { name: 'Night Canyon', biome: 'night', par: 31, river: null, log: [148, 164, 1.4, 6.2], finishX: 308, cps: [104, 206],
      segs: [flat(-18, 16, 0, 'hill'), ramp(16, 32, 0, 5.2, 'wood', 1.75),
        flat(46, 74, 2.2, 'hill'), ramp(74, 88, 2.2, 6.2, 'wood', 1.8),
        slope(100, 140, 2.6, 1.4, 'hill'), ramp(148, 164, 1.4, 6.2, 'log', 1.5),
        flat(176, 208, 2.4, 'hill'), ramp(208, 222, 2.4, 7.0, 'wood', 1.78),
        slope(238, 274, 2.2, 0.2, 'hill'), ramp(264, 276, 0.6, 4.8, 'wood', 1.7), flat(284, 334, 0, 'hill')],
      crates: [60, 192], pads: [68, 142, 202] },
    { name: 'Summit Extreme', biome: 'forest', par: 33, river: [152, 194, -4.4], log: [220, 238, 2.4, 7.4], finishX: 328, cps: [106, 210],
      segs: [flat(-18, 16, 0, 'hill'), ramp(16, 32, 0, 5.6, 'wood', 1.72),
        flat(46, 70, 3.0, 'container'), ramp(70, 84, 3.0, 7.2, 'wood', 1.8),
        slope(98, 142, 2.6, 1.2, 'hill'), ramp(138, 154, 1.2, 6.8, 'wood', 1.82),
        flat(192, 222, 2.4, 'hill'), ramp(220, 238, 2.4, 7.4, 'log', 1.48),
        flat(256, 282, 1.4, 'steel'), ramp(282, 296, 1.4, 5.4, 'wood', 1.7), flat(306, 356, 0, 'hill')],
      crates: [58, 206], pads: [10, 64, 132, 214, 276] },
  ];
  return defs[index % defs.length];
}

function sampleLevelSurface(level, x) {
  for (const s of level.segs) {
    if (x >= s.x0 && x <= s.x1) {
      const len = Math.max(0.001, s.x1 - s.x0);
      const t = Math.max(0, Math.min(1, (x - s.x0) / len));
      const y = s.fn(t);
      const dt = 0.025;
      const yA = s.fn(Math.max(0, t - dt));
      const yB = s.fn(Math.min(1, t + dt));
      const dx = Math.max(0.001, (Math.min(1, t + dt) - Math.max(0, t - dt)) * len);
      return { y, slope: Math.atan2(yB - yA, dx), kind: s.kind };
    }
  }
  return null;
}

// ---------- Fallback Bike + Articulated Rider ----------
function buildRider(paintHex) {
  const riderPivot = new THREE.Group();
  const jerseyMat = new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.62 });
  const accentMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.78 });
  const helmetMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0.25, roughness: 0.14, clearcoat: 1.0 });
  const visorMat = new THREE.MeshPhysicalMaterial({ color: '#0ea5e9', metalness: 0.94, roughness: 0.06, clearcoat: 1.0 });
  const paintMat = new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.4 });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.34, 6, 10), jerseyMat);
  torso.position.set(0.08, 0.44, 0);
  torso.rotation.z = -0.34;
  torso.castShadow = true;
  riderPivot.add(torso);

  const head = new THREE.Group();
  head.position.set(0.24, 0.88, 0);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), helmetMat);
  helmet.scale.set(1.18, 1.0, 0.96);
  helmet.castShadow = true;
  head.add(helmet);
  const peak = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.04, 0.24), paintMat);
  peak.position.set(0.22, 0.11, 0); peak.rotation.z = -0.18;
  head.add(peak);
  const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.29), visorMat);
  goggles.position.set(0.17, 0.02, 0);
  head.add(goggles);
  riderPivot.add(head);

  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.075, 0.05), paintMat);
  scarf.position.set(-0.14, 0.72, 0);
  riderPivot.add(scarf);

  for (const sz of [-0.22, 0.22]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.46, 5, 8), jerseyMat);
    arm.position.set(0.34, 0.56, sz); arm.rotation.z = -1.1; arm.castShadow = true;
    riderPivot.add(arm);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.42, 5, 8), pantsMat);
    leg.position.set(-0.04, 0.0, sz * 0.92); leg.rotation.z = 0.55; leg.castShadow = true;
    riderPivot.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.14), accentMat);
    boot.position.set(0.12, -0.32, sz * 0.92);
    riderPivot.add(boot);
  }
  return { riderPivot, scarf, jerseyMat, paintMat };
}

function buildBikeRig(paintHex) {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const rider = buildRider(paintHex);
  rider.riderPivot.position.set(-0.18, 1.32, 0);
  bodyTilt.add(rider.riderPivot);

  // Orange/yellow rocket boost flame cones!
  const flameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 1.55, 12),
    new THREE.MeshBasicMaterial({ color: '#ff6b2b', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  flameOuter.rotation.z = Math.PI / 2 + 0.25;
  flameOuter.position.set(-1.68, 0.94, 0.14);
  bodyTilt.add(flameOuter);

  const flameCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 1.0, 10),
    new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  flameCore.rotation.z = Math.PI / 2 + 0.25;
  flameCore.position.set(-1.42, 0.99, 0.14);
  bodyTilt.add(flameCore);

  const headlight = new THREE.SpotLight('#fff4cc', 0, 62, Math.PI / 5.2, 0.5, 1.05);
  headlight.position.set(0.85, 1.44, 0);
  headlight.target.position.set(26, 0.2, 0);
  bodyTilt.add(headlight, headlight.target);

  // Minimal placeholder silhouette shown only during the ~300ms GLB stream
  const ph = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.7, 0.4),
    new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.4 })
  );
  ph.position.set(0, 0.75, 0);
  bodyTilt.add(ph);

  return {
    root, bodyTilt, placeholder: ph, ...rider,
    flames: [flameOuter, flameCore], headlight,
    glbRoot: null, glbPaintMats: [], glbWheelRear: null, glbWheelFront: null, glbForkLower: null, glbForkBaseY: 0,
  };
}

export function mount(canvas, hooks) {
  const save = loadSave();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, canvas.width / canvas.height, 0.2, 720);

  const hemi = new THREE.HemisphereLight('#d6eadf', '#36452e', 1.05);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff5db', 2.65);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 5; sun.shadow.camera.far = 230;
  sun.shadow.camera.left = -52; sun.shadow.camera.right = 52;
  sun.shadow.camera.top = 48; sun.shadow.camera.bottom = -48;
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);

  // Real Poly Haven CC0 1K photo-scanned PBR sets
  const texLoader = new THREE.TextureLoader();
  function loadPbr(prefix, rx = 2, ry = 1) {
    const setup = (p, srgb) => {
      const t = texLoader.load(p);
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry); t.anisotropy = 8;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    return {
      map: setup(`./assets/mx/${prefix}_diffuse.jpg`, true),
      normalMap: setup(`./assets/mx/${prefix}_nor_gl.jpg`, false),
      roughnessMap: setup(`./assets/mx/${prefix}_rough.jpg`, false),
    };
  }
  const mudPbr = loadPbr('brown_mud_dry', 2, 1.6);
  const woodPbr = loadPbr('wood_planks', 1.6, 1);
  const ironPbr = loadPbr('corrugated_iron', 1.8, 1);
  const rockPbr = loadPbr('rock_face', 2.2, 1.6);

  const wfTex = makeWaterfallTexture();
  const hazardTex = makeHazardTexture();
  const checkerTex = makeCheckerTexture();
  const signJumpTex = makeSignTexture('JUMP!');
  const signFinishTex = makeSignTexture('FINISH');
  const smokeTex = createSoftRadialTexture('rgba(220,224,230,0.75)', 'rgba(180,185,190,0)');
  const mistTex = createSoftRadialTexture('rgba(230,244,255,0.68)', 'rgba(220,240,255,0)');
  const sparkTex = createSoftRadialTexture('rgba(255,214,102,0.95)', 'rgba(255,107,74,0)');

  // Load Poly Haven HDRI sky
  let hdriTex = null, skyObj = null, envRT = null;
  let biomeMode = 'forest';
  new RGBELoader().load('./assets/day_sky_1k.hdr', (t) => {
    t.mapping = THREE.EquirectangularReflectionMapping;
    hdriTex = t;
    applyBiomeAtmosphere(biomeMode);
  }, undefined, () => {});

  function applyBiomeAtmosphere(biome) {
    biomeMode = biome;
    if (skyObj) { scene.remove(skyObj.dome); skyObj = null; }
    if (envRT) { envRT.dispose(); envRT = null; }

    if (biome === 'forest') {
      if (hdriTex) {
        const pmrem = new THREE.PMREMGenerator(renderer);
        envRT = pmrem.fromEquirectangular(hdriTex); pmrem.dispose();
        scene.environment = envRT.texture;
        scene.background = new THREE.Color('#7a8e74');
      } else {
        skyObj = createSkyDome('day'); scene.add(skyObj.dome);
        envRT = buildEnvMap(renderer, 'day'); scene.environment = envRT.texture;
      }
      // Signature misty olive-green forest fog from Stunt Bike Extreme!
      scene.fog = new THREE.FogExp2('#6e8268', 0.0115);
      hemi.color.set('#d2e6cf'); hemi.groundColor.set('#2c3b24'); hemi.intensity = 1.05;
      sun.color.set('#fff5d6'); sun.intensity = 2.6;
      bike.headlight.intensity = 0;
    } else if (biome === 'canyon') {
      skyObj = createSkyDome('golden'); scene.add(skyObj.dome); scene.background = null;
      envRT = buildEnvMap(renderer, 'golden'); scene.environment = envRT.texture;
      scene.fog = new THREE.FogExp2('#c89c78', 0.0085);
      hemi.color.set('#ffdcb3'); hemi.groundColor.set('#4c3322'); hemi.intensity = 0.95;
      sun.color.set('#ffcb82'); sun.intensity = 2.85;
      bike.headlight.intensity = 8;
    } else if (biome === 'night') {
      skyObj = createSkyDome('night'); scene.add(skyObj.dome); scene.background = null;
      envRT = buildEnvMap(renderer, 'night'); scene.environment = envRT.texture;
      scene.fog = new THREE.FogExp2('#0e172a', 0.011);
      hemi.color.set('#3b4f82'); hemi.groundColor.set('#101726'); hemi.intensity = 0.65;
      sun.color.set('#a8c0ff'); sun.intensity = 1.1;
      bike.headlight.intensity = 72;
    } else {
      if (hdriTex) {
        const pmrem = new THREE.PMREMGenerator(renderer);
        envRT = pmrem.fromEquirectangular(hdriTex); pmrem.dispose();
        scene.background = hdriTex; scene.environment = envRT.texture;
      } else {
        skyObj = createSkyDome('day'); scene.add(skyObj.dome);
        envRT = buildEnvMap(renderer, 'day'); scene.environment = envRT.texture;
      }
      scene.fog = new THREE.FogExp2('#b5cadb', 0.0055);
      hemi.color.set('#d2e8ff'); hemi.groundColor.set('#38414e'); hemi.intensity = 1.0;
      sun.color.set('#fff5e0'); sun.intensity = 2.65;
      bike.headlight.intensity = 0;
    }
  }

  // Bike rig + real CC-BY-4.0 jump-dirt-bike.glb loader
  let bike = buildBikeRig(save.paint);
  scene.add(bike.root);
  let glbTemplate = null;

  function applyBikePaint(hex) {
    bike.jerseyMat.color.set(hex);
    bike.paintMat.color.set(hex);
    for (const m of bike.glbPaintMats) m.color.set(hex);
  }

  function attachGlb(scaleId) {
    if (!glbTemplate) return;
    if (bike.glbRoot) { bike.bodyTilt.remove(bike.glbRoot); bike.glbRoot = null; }
    bike.glbPaintMats = [];
    const clone = glbTemplate.clone(true);
    const heroMeshes = [];
    clone.traverse((obj) => {
      const nm = obj.name || '';
      if (/_LOD[12]/i.test(nm) || /^COL_/i.test(nm) || /^Puff_/i.test(nm)) { obj.visible = false; return; }
      if (nm === 'Wheel_Rear') bike.glbWheelRear = obj;
      if (nm === 'Wheel_Front') bike.glbWheelFront = obj;
      if (nm === 'Fork_Lower') { bike.glbForkLower = obj; bike.glbForkBaseY = obj.position.y; }
      if (obj.isMesh) {
        obj.castShadow = true; obj.receiveShadow = true;
        if (obj.material) {
          if (obj.material.name === 'Coat_Yellow' || obj.material.name === 'Spring_Yellow') {
            obj.material = obj.material.clone();
            bike.glbPaintMats.push(obj.material);
          } else {
            obj.material.envMapIntensity = 1.35;
          }
        }
        heroMeshes.push(obj);
      }
    });
    const wrap = new THREE.Group();
    const s = scaleId === 'trial' ? 1.24 : scaleId === 'apex' ? 1.44 : scaleId === 'scram' ? 1.38 : 1.34;
    clone.rotation.y = Math.PI / 2;
    clone.scale.setScalar(s);
    wrap.add(clone);
    wrap.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const m of heroMeshes) if (m.visible && m.parent && m.parent.visible !== false) box.expandByObject(m);
    if (isFinite(box.min.y)) {
      clone.position.y -= box.min.y;
      clone.position.x -= (box.min.x + box.max.x) * 0.5;
    }
    bike.placeholder.visible = false;
    bike.bodyTilt.add(wrap);
    bike.glbRoot = wrap;
    applyBikePaint(save.paint);
  }

  let glbAnimations = [];
  let glbMixer = null;
  let glbBounceAction = null;

  new GLTFLoader().load('./models/jump-dirt-bike.glb', (gltf) => {
    glbTemplate = gltf.scene;
    glbAnimations = gltf.animations || [];
    attachGlb(testDriveBike || save.selectedBike);
    if (bike.glbRoot && glbAnimations.length) {
      glbMixer = new THREE.AnimationMixer(bike.glbRoot.children[0] || bike.glbRoot);
      const bounceClip = glbAnimations.find((c) => /bounce/i.test(c.name));
      if (bounceClip) {
        glbBounceAction = glbMixer.clipAction(bounceClip);
        glbBounceAction.loop = THREE.LoopOnce;
      }
    }
  });

  // Procedural alpha-cutout leafy branch cluster texture (replaces cartoon blobs with real forest foliage!)
  function makeLeafClusterTex(tint = 'forest') {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);
    // Woody twig spine
    ctx.strokeStyle = '#3d2c1e';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(128, 245); ctx.quadraticCurveTo(122, 130, 128, 28); ctx.stroke();
    const cols = tint === 'canyon'
      ? ['#4a5228', '#5b6631', '#6e783a', '#3d4420']
      : ['#1f361c', '#2b4a24', '#39612d', '#4c7838', '#5e8c42'];
    for (let i = 0; i < 88; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.pow(Math.random(), 0.65) * 92;
      const lx = 128 + Math.cos(a) * r;
      const ly = 126 + Math.sin(a) * r * 0.92;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(a + (Math.random() - 0.5) * 1.1);
      ctx.fillStyle = cols[Math.floor(Math.random() * cols.length)];
      ctx.beginPath();
      ctx.ellipse(0, 0, 11 + Math.random() * 14, 4.5 + Math.random() * 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const leafForestTex = makeLeafClusterTex('forest');
  const leafCanyonTex = makeLeafClusterTex('canyon');
  const leafForestMat = new THREE.MeshStandardMaterial({
    map: leafForestTex, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.88, metalness: 0.01,
  });
  const leafCanyonMat = new THREE.MeshStandardMaterial({
    map: leafCanyonTex, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.88, metalness: 0.01,
  });

  // Natural branching forest tree with real PBR bark + alpha-cutout leaf branch cards!
  function makeForestTree(scale = 1, biome = 'forest') {
    const g = new THREE.Group();
    const trunkH = 6.5 + Math.random() * 3.0;
    const trunkMat = new THREE.MeshStandardMaterial({
      map: woodPbr.map, normalMap: woodPbr.normalMap,
      color: biome === 'canyon' ? '#6b4a36' : '#4f3a2a', roughness: 0.96,
    });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.36, trunkH, 8), trunkMat);
    trunk.position.y = trunkH / 2;
    trunk.rotation.z = (Math.random() - 0.5) * 0.08;
    trunk.castShadow = true;
    g.add(trunk);

    const lMat = biome === 'canyon' ? leafCanyonMat : leafForestMat;
    // Crossed organic foliage branch cards forming rich 3D airy crowns (zero round lollipop blobs!)
    for (let i = 0; i < 9; i++) {
      const cardW = 3.2 + Math.random() * 1.9;
      const card = new THREE.Mesh(new THREE.PlaneGeometry(cardW, cardW * 0.9), lMat);
      const ang = (i / 9) * Math.PI * 2 + Math.random() * 0.4;
      const rad = i < 2 ? 0.2 : 0.7 + Math.random() * 1.1;
      card.position.set(Math.cos(ang) * rad, trunkH - 1.4 + Math.random() * 2.6, Math.sin(ang) * rad);
      card.rotation.set((Math.random() - 0.5) * 0.55, ang, (Math.random() - 0.5) * 0.35);
      card.castShadow = true;
      g.add(card);
    }
    g.scale.setScalar(scale);
    return g;
  }

  // ---------- Live Web Audio 2-Stroke Dirt Bike Engine + Rocket Nitro Synth ----------
  let engCtx = null, engOsc = null, engOsc2 = null, engGain = null, engFilter = null, nitroGain = null;
  function ensureEngineAudio() {
    if (engCtx) { if (engCtx.state === 'suspended') engCtx.resume().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      engCtx = new AC();
      engOsc = engCtx.createOscillator(); engOsc.type = 'sawtooth'; engOsc.frequency.value = 54;
      engOsc2 = engCtx.createOscillator(); engOsc2.type = 'triangle'; engOsc2.frequency.value = 108;
      engFilter = engCtx.createBiquadFilter(); engFilter.type = 'lowpass'; engFilter.frequency.value = 320;
      engGain = engCtx.createGain(); engGain.gain.value = 0.0;
      engOsc.connect(engFilter); engOsc2.connect(engFilter);
      engFilter.connect(engGain); engGain.connect(engCtx.destination);
      engOsc.start(); engOsc2.start();

      // Filtered noise for rocket nitro exhaust roar
      const buf = engCtx.createBuffer(1, engCtx.sampleRate, engCtx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const noise = engCtx.createBufferSource(); noise.buffer = buf; noise.loop = true;
      const nFilt = engCtx.createBiquadFilter(); nFilt.type = 'bandpass'; nFilt.frequency.value = 480;
      nitroGain = engCtx.createGain(); nitroGain.gain.value = 0.0;
      noise.connect(nFilt); nFilt.connect(nitroGain); nitroGain.connect(engCtx.destination);
      noise.start();
    } catch { /* audio optional */ }
  }
  function updateEngineAudio(rpm01, boosting, active) {
    if (!engCtx || !engGain) return;
    const t = engCtx.currentTime;
    const muted = document.getElementById('soundOffIcon') && !document.getElementById('soundOffIcon').hidden;
    const vol = (active && !muted) ? (0.045 + rpm01 * 0.055) : (inMenu && !muted ? 0.012 : 0.0);
    const freq = 48 + rpm01 * 135 + (boosting ? 42 : 0);
    engOsc.frequency.setTargetAtTime(freq, t, 0.06);
    engOsc2.frequency.setTargetAtTime(freq * 1.98, t, 0.06);
    engFilter.frequency.setTargetAtTime(240 + rpm01 * 760 + (boosting ? 350 : 0), t, 0.07);
    engGain.gain.setTargetAtTime(vol, t, 0.08);
    if (nitroGain) nitroGain.gain.setTargetAtTime((active && boosting && !muted) ? 0.065 : 0.0, t, 0.06);
  }
  function playLandingThud(strength = 0.5) {
    if (!engCtx) return;
    const muted = document.getElementById('soundOffIcon') && !document.getElementById('soundOffIcon').hidden;
    if (muted) return;
    const osc = engCtx.createOscillator(); const g = engCtx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(115, engCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(34, engCtx.currentTime + 0.14);
    g.gain.setValueAtTime(Math.min(0.18, strength * 0.16), engCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, engCtx.currentTime + 0.15);
    osc.connect(g); g.connect(engCtx.destination); osc.start(); osc.stop(engCtx.currentTime + 0.16);
  }

  // ---------- Level Builder ----------
  const levelGroup = new THREE.Group();
  scene.add(levelGroup);

  let levelIdx = 0;
  let level = null;
  let checkpoints = [];
  let crates = [];
  let pads = [];
  let finishTires = [];
  let waterfallMeshes = [];
  let riverMesh = null;
  let particles = [];

  function clearParticles() {
    for (const p of particles) { scene.remove(p.sprite); p.sprite.material.dispose(); }
    particles = [];
  }

  function spawnParticle(px, py, pz, vx, vy, tex, size, life, opacity = 0.55) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity, depthWrite: false }));
    sp.position.set(px, py, pz);
    sp.scale.set(size, size, 1);
    scene.add(sp);
    particles.push({ sprite: sp, vx, vy, life, maxLife: life, size, opacity });
  }

  // Build continuous sloped 3D hillside mesh (NO ugly flat cutaway cake-slice!)
  function buildSlopedHillMesh(seg, biome) {
    const steps = Math.max(12, Math.ceil((seg.x1 - seg.x0) * 1.15));
    const zSlices = [-22, -10, -3.2, 3.2, 10, 22];
    const yDrop = [7.5, 2.2, 0, 0, -2.1, -9.2]; // slopes UP in back, naturally DOWN toward camera!
    const cols = zSlices.length;
    const pos = [], uv = [], col = [], idxs = [];
    const cDirt = new THREE.Color(biome === 'canyon' ? '#a66b43' : '#765b41');
    const cGrass = new THREE.Color(biome === 'canyon' ? '#7a633e' : '#4d6b34');
    const cDeep = new THREE.Color(biome === 'canyon' ? '#61412b' : '#354d26');

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = seg.x0 + (seg.x1 - seg.x0) * t;
      const baseY = seg.fn(t);
      for (let j = 0; j < cols; j++) {
        const z = zSlices[j];
        const wave = (j === 0 || j === cols - 1) ? Math.sin(x * 0.08 + j * 1.6) * 2.2 : 0;
        pos.push(x, baseY + yDrop[j] + wave, z);
        uv.push(x * 0.14, z * 0.14);
        const cc = (j === 2 || j === 3) ? cDirt : (j === 1 || j === 4) ? cGrass : cDeep;
        col.push(cc.r, cc.g, cc.b);
      }
      if (i < steps) {
        for (let j = 0; j < cols - 1; j++) {
          const a = i * cols + j;
          const b = a + 1;
          const c = (i + 1) * cols + j;
          const d = c + 1;
          idxs.push(a, b, c, b, d, c);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idxs);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      map: mudPbr.map, normalMap: mudPbr.normalMap, normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: mudPbr.roughnessMap, vertexColors: true, roughness: 0.94, metalness: 0.02,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true; mesh.castShadow = true;
    levelGroup.add(mesh);
  }

  function buildBridgeOrDeck(seg, idx) {
    const steps = Math.max(10, Math.ceil((seg.x1 - seg.x0) * 1.1));
    const halfW = seg.kind === 'container' ? 2.4 : seg.kind === 'log' ? 1.85 : 2.3;
    const thickness = seg.kind === 'container' ? 3.4 : seg.kind === 'log' ? 1.45 : 0.42;

    if (seg.kind === 'log') {
      // Giant mossy fallen tree-log ramp! (00:14 in user's video!)
      const p0 = new THREE.Vector3(seg.x0, seg.fn(0) - 0.55, 0);
      const p1 = new THREE.Vector3(seg.x1, seg.fn(1) - 0.55, 0);
      const len = p0.distanceTo(p1);
      const logMat = new THREE.MeshStandardMaterial({
        map: woodPbr.map, normalMap: woodPbr.normalMap, color: '#5b4c2d', roughness: 0.96,
      });
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.18, len, 14), logMat);
      cyl.position.copy(p0).add(p1).multiplyScalar(0.5);
      cyl.rotation.z = Math.atan2(p1.y - p0.y, p1.x - p0.x) - Math.PI / 2;
      cyl.castShadow = true; cyl.receiveShadow = true;
      levelGroup.add(cyl);
      // Mossy riding cap strips
      const cap = new THREE.Mesh(new THREE.BoxGeometry(len, 0.25, 2.2), new THREE.MeshStandardMaterial({ color: '#4d6630', roughness: 0.94 }));
      cap.position.set((seg.x0 + seg.x1) / 2, (seg.fn(0) + seg.fn(1)) / 2 - 0.05, 0);
      cap.rotation.z = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      levelGroup.add(cap);
      return;
    }

    const pos = [], uv = [], idxs = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = seg.x0 + (seg.x1 - seg.x0) * t;
      const y = seg.fn(t);
      const u = t * (seg.x1 - seg.x0) * 0.16;
      pos.push(x, y, -halfW, x, y, halfW, x, y - thickness, halfW, x, y - thickness, -halfW);
      uv.push(u, 0, u, 1, u, 0, u, 1);
      if (i < steps) {
        const a = i * 4, b = a + 4;
        idxs.push(a, a + 1, b, a + 1, b + 1, b);
        idxs.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idxs);
    geo.computeVertexNormals();

    let mat;
    if (seg.kind === 'wood') {
      mat = new THREE.MeshStandardMaterial({ map: woodPbr.map, normalMap: woodPbr.normalMap, roughnessMap: woodPbr.roughnessMap, color: '#a87d52', roughness: 0.88 });
    } else if (seg.kind === 'container') {
      mat = new THREE.MeshStandardMaterial({ map: ironPbr.map, normalMap: ironPbr.normalMap, roughnessMap: ironPbr.roughnessMap, color: idx % 2 === 0 ? '#2f5f8f' : '#9b362d', roughness: 0.54, metalness: 0.52 });
    } else {
      mat = new THREE.MeshStandardMaterial({ map: ironPbr.map, normalMap: ironPbr.normalMap, color: '#3b4a5e', roughness: 0.45, metalness: 0.78 });
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    levelGroup.add(mesh);

    // Wooden ramp support legs & hazard lip
    const pMat = new THREE.MeshStandardMaterial({ color: '#3f2918', roughness: 0.94 });
    for (const lx of [seg.x0 + 1.5, seg.x1 - 1.5]) {
      const ly = seg.fn((lx - seg.x0) / Math.max(1, seg.x1 - seg.x0)) - thickness;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 12, 0.42), pMat);
      post.position.set(lx, ly - 6, halfW * 0.78);
      levelGroup.add(post);
      const p2 = post.clone(); p2.position.z = -halfW * 0.78; levelGroup.add(p2);
    }
    if (seg.kind === 'wood') {
      const endH = seg.fn(1);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, halfW * 1.98), new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.5 }));
      lip.position.set(seg.x1 - 0.35, endH + 0.04, 0);
      levelGroup.add(lip);
    }
  }

  function buildLevel(idx) {
    while (levelGroup.children.length > 0) levelGroup.remove(levelGroup.children[0]);
    checkpoints = []; crates = []; pads = []; finishTires = []; waterfallMeshes = []; riverMesh = null;

    level = buildLevelData(idx);
    applyBiomeAtmosphere(level.biome);

    // Continuous valley floor below gaps
    const floorMat = new THREE.MeshStandardMaterial({
      color: level.biome === 'canyon' ? '#6c4d32' : level.biome === 'night' ? '#141d2e' : '#2e4422',
      roughness: 0.98,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(580, 220), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(level.finishX * 0.5, -10.5, -8);
    floor.receiveShadow = true;
    levelGroup.add(floor);

    level.segs.forEach((s, i) => {
      if (s.kind === 'hill') buildSlopedHillMesh(s, level.biome);
      else buildBridgeOrDeck(s, i);
    });

    // Animated rushing river + tall rocky cliff waterfall (00:11-00:12 in video!)
    if (level.river) {
      const [rx0, rx1, ry] = level.river;
      const rw = rx1 - rx0;
      const wMat = new THREE.MeshPhysicalMaterial({
        map: wfTex, color: '#bae6fd', roughness: 0.12, metalness: 0.1, transmission: 0.25, transparent: true, opacity: 0.92,
      });
      riverMesh = new THREE.Mesh(new THREE.PlaneGeometry(rw + 18, 46), wMat);
      riverMesh.rotation.x = -Math.PI / 2;
      riverMesh.position.set((rx0 + rx1) / 2, ry, -4);
      levelGroup.add(riverMesh);

      // Organic clustered rocky cliff formation & animated waterfall pouring into river!
      const cliffMat = new THREE.MeshStandardMaterial({ map: rockPbr.map, normalMap: rockPbr.normalMap, color: '#5c665c', roughness: 0.95 });
      const rockSpots = [[-9, 9, -25, 11], [9, 10, -25, 11], [0, 12, -28, 15], [-4, 21, -26, 9], [5, 22, -27, 9]];
      for (const [ox, oy, oz, rad] of rockSpots) {
        const rg = new THREE.DodecahedronGeometry(rad, 1);
        const rp = rg.attributes.position;
        for (let v = 0; v < rp.count; v++) {
          const px = rp.getX(v), py = rp.getY(v), pz = rp.getZ(v);
          const n = 0.86 + Math.sin(px * 0.25 + py * 0.18) * 0.16;
          rp.setXYZ(v, px * n, py * (n * 1.15), pz * (n * 0.72));
        }
        rg.computeVertexNormals();
        const rMesh = new THREE.Mesh(rg, cliffMat);
        rMesh.position.set((rx0 + rx1) / 2 + ox, ry + oy, oz);
        levelGroup.add(rMesh);
      }
      const fall = new THREE.Mesh(
        new THREE.PlaneGeometry(10.5, 26),
        new THREE.MeshBasicMaterial({ map: wfTex, color: '#e0f2fe', transparent: true, opacity: 0.88, side: THREE.DoubleSide })
      );
      fall.position.set((rx0 + rx1) / 2, ry + 12, -18.2);
      levelGroup.add(fall);
      waterfallMeshes.push(fall);
    }

    // Lush forest trees flanking behind the trail (and occasional foreground edge far below sightline)
    for (let tx = -18; tx < level.finishX + 46; tx += 9 + Math.random() * 6) {
      const s = sampleLevelSurface(level, tx);
      if (level.river && tx > level.river[0] - 4 && tx < level.river[1] + 4) continue;
      const by = s ? s.y : -3;
      if (level.biome !== 'dock' || Math.random() < 0.35) {
        const t1 = makeForestTree(0.85 + Math.random() * 0.55, level.biome);
        t1.position.set(tx, by + 0.5, -7.8 - Math.random() * 6);
        levelGroup.add(t1);
      }
      if (Math.random() < 0.72) {
        const t2 = makeForestTree(1.1 + Math.random() * 0.65, level.biome);
        t2.position.set(tx + Math.random() * 4, by + 2.8, -17 - Math.random() * 12);
        levelGroup.add(t2);
      }
    }

    // Warning boards
    for (const s of level.segs) {
      if (s.kind === 'wood' && s.fn(1) > s.fn(0) + 2) {
        const sign = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 0.14), new THREE.MeshStandardMaterial({ map: signJumpTex, roughness: 0.6 }));
        sign.position.set(s.x0 - 2.2, s.fn(0) + 2.2, -3.5);
        levelGroup.add(sign);
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 6), new THREE.MeshStandardMaterial({ color: '#334155' }));
        sp.position.set(s.x0 - 2.2, s.fn(0) + 1.0, -3.5);
        levelGroup.add(sp);
      }
    }

    // Glowing Green Beacon Checkpoints (00:00-00:01 in video!)
    for (const cx of level.cps) {
      const s = sampleLevelSurface(level, cx);
      const cy = s ? s.y : 0;
      const g = new THREE.Group();
      g.position.set(cx, cy, -2.5);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.8, 0.7), new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.55 }));
      base.position.y = 0.9; base.castShadow = true; g.add(base);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.8, 8), new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.8 }));
      pole.position.y = 2.7; g.add(pole);
      const bulbMat = new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#ca8a04', emissiveIntensity: 1.5 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), bulbMat);
      bulb.position.y = 3.7; g.add(bulb);
      const glow = new THREE.PointLight('#22c55e', 0, 12);
      glow.position.y = 3.7; g.add(glow);
      levelGroup.add(g);
      checkpoints.push({ x: cx, y: cy, bulbMat, glow, reached: false });
    }

    // Boost pads
    for (const bx of level.pads) {
      const s = sampleLevelSurface(level, bx);
      if (!s) continue;
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 0.08, 2.2),
        new THREE.MeshStandardMaterial({ color: '#0ea5e9', emissive: '#38bdf8', emissiveIntensity: 1.6, roughness: 0.2 })
      );
      pad.position.set(bx, s.y + 0.06, 0);
      pad.rotation.z = s.slope;
      levelGroup.add(pad);
      pads.push({ x: bx, y: s.y });
    }

    // Floating supply collectibles (`0/2` top-right just like video!)
    for (const cx of level.crates) {
      const s = sampleLevelSurface(level, cx);
      const cy = (s ? s.y : 2) + 2.6;
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.1, 1.1),
        new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#d97706', emissiveIntensity: 0.55, metalness: 0.55, roughness: 0.25 })
      );
      m.position.set(cx, cy, 0);
      m.castShadow = true;
      levelGroup.add(m);
      crates.push({ x: cx, y: cy, mesh: m, taken: false });
    }

    // Checkered Finish Banner + Giant Toppling Rubber Tire Stack (00:18-00:21 in video!)
    const fs = sampleLevelSurface(level, level.finishX);
    const fy = fs ? fs.y : 0;
    const arch = new THREE.Group();
    arch.position.set(level.finishX, fy, 0);
    const legMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.78, roughness: 0.35 });
    for (const sz of [-3.2, 3.2]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 7.6, 0.55), legMat);
      leg.position.set(0, 3.8, sz); leg.castShadow = true; arch.add(leg);
    }
    const ban = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.5, 7.2), new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.5 }));
    ban.position.set(0, 7.1, 0); arch.add(ban);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.3, 0.16), new THREE.MeshStandardMaterial({ map: signFinishTex, roughness: 0.55 }));
    sign.position.set(0, 5.7, -3.2); arch.add(sign);
    levelGroup.add(arch);

    // Giant rubber tire tower 5m past finish line — dynamically topples when bike hits it!
    const tMat = new THREE.MeshStandardMaterial({ color: '#181a20', roughness: 0.9 });
    for (let i = 0; i < 6; i++) {
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.42, 10, 20), tMat);
      tire.rotation.x = Math.PI / 2;
      tire.position.set(level.finishX + 6.5, fy + 0.45 + i * 0.78, (i % 2 - 0.5) * 0.15);
      tire.castShadow = true;
      levelGroup.add(tire);
      finishTires.push({ mesh: tire, vx: 0, vy: 0, rx: 0, rz: 0, hit: false, baseY: fy + 0.45 });
    }
  }

  // ---------- Clean Video-Matched HUD + Live 3D Garage + Slanted FINISHED Overlay ----------
  const hud = document.createElement('div');
  hud.style.cssText = `
    position:absolute; inset:0; pointer-events:none; font-family:Outfit,sans-serif; z-index:5; display:none;
  `;
  hud.innerHTML = `
    <div style="position:absolute;top:12px;left:14px;display:flex;gap:8px;align-items:center;pointer-events:auto;">
      <button id="smxPauseBtn" title="Garage / Menu (G)" style="width:40px;height:40px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(10,14,22,0.7);backdrop-filter:blur(8px);color:#fff;font-weight:900;font-size:15px;cursor:pointer;">❚❚</button>
      <div style="background:rgba(10,14,22,0.68);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.16);border-radius:10px;padding:6px 12px;color:#fff;font-size:11px;font-weight:800;letter-spacing:0.06em;">
        <div id="smxLvlLbl">L1 • FOREST RIDGE</div>
        <div id="smxNitroWrap" style="width:92px;height:5px;background:rgba(255,255,255,0.15);border-radius:99px;overflow:hidden;margin-top:4px;">
          <div id="smxNitroBar" style="width:70%;height:100%;background:linear-gradient(90deg,#f59e0b,#22d3ee);"></div>
        </div>
      </div>
    </div>

    <div style="position:absolute;top:12px;left:50%;transform:translateX(-50%);width:min(250px,33%);display:flex;flex-direction:column;align-items:center;gap:5px;">
      <div style="position:relative;width:100%;height:7px;background:rgba(10,14,22,0.72);border:1px solid rgba(255,255,255,0.2);border-radius:999px;">
        <div id="smxProgFill" style="height:100%;width:0%;background:linear-gradient(90deg,#06b6d4,#67e8f9);border-radius:999px;"></div>
        <div id="smxProgIcon" style="position:absolute;top:-7px;left:0%;transform:translateX(-50%);font-size:15px;filter:drop-shadow(0 1px 3px rgba(0,0,0,0.9));">🏍</div>
      </div>
      <div id="smxTimer" style="background:rgba(10,14,22,0.78);color:#fff;padding:3px 12px;border-radius:7px;font-size:14px;font-weight:900;letter-spacing:0.04em;">⏱ 0.0s</div>
      <div id="smxStunt" style="font-size:16px;font-weight:900;color:#fff;text-shadow:0 2px 10px rgba(0,0,0,0.9);opacity:0;transition:opacity 0.16s;letter-spacing:0.04em;text-align:center;"></div>
    </div>

    <div style="position:absolute;top:12px;right:14px;display:flex;gap:8px;align-items:center;pointer-events:auto;">
      <div id="smxCrateCount" style="background:rgba(10,14,22,0.72);border:1px solid rgba(255,255,255,0.2);color:#fff;padding:7px 12px;border-radius:10px;font-size:14px;font-weight:900;">0/2 📦</div>
      <button id="smxCamPill" style="background:rgba(10,14,22,0.72);border:1px solid rgba(255,255,255,0.2);color:#fff;padding:7px 10px;border-radius:10px;font-size:11px;font-weight:800;cursor:pointer;">Cam (C)</button>
    </div>

    <div style="position:absolute;bottom:76px;left:16px;display:flex;gap:10px;align-items:flex-end;pointer-events:auto;">
      <button id="smxResetBtn" title="Restart Level" style="width:48px;height:48px;border-radius:999px;border:2px solid rgba(255,255,255,0.65);background:rgba(10,14,22,0.45);backdrop-filter:blur(6px);color:#fff;font-size:22px;cursor:pointer;">↺</button>
      <button id="smxCpBtn" title="Respawn Checkpoint" style="width:48px;height:48px;border-radius:999px;border:2px solid rgba(255,255,255,0.65);background:rgba(10,14,22,0.45);backdrop-filter:blur(6px);color:#fff;font-size:22px;cursor:pointer;">↻</button>
    </div>
  `;
  canvas.parentElement?.appendChild(hud);

  const elLvlLbl = hud.querySelector('#smxLvlLbl');
  const elNitroBar = hud.querySelector('#smxNitroBar');
  const elProgFill = hud.querySelector('#smxProgFill');
  const elProgIcon = hud.querySelector('#smxProgIcon');
  const elTimer = hud.querySelector('#smxTimer');
  const elStunt = hud.querySelector('#smxStunt');
  const elCrateCount = hud.querySelector('#smxCrateCount');

  // Live 3D Garage Menu Overlay
  const menuUI = document.createElement('div');
  menuUI.style.cssText = `
    position:absolute; inset:0; z-index:9; font-family:Outfit,sans-serif;
    display:flex; flex-direction:column; justify-content:space-between;
    background:linear-gradient(180deg, rgba(6,10,18,0.62) 0%, rgba(6,10,18,0.06) 24%, rgba(6,10,18,0.08) 70%, rgba(6,10,18,0.74) 100%);
    pointer-events:none;
  `;
  canvas.parentElement?.appendChild(menuUI);

  // Slanted FINISHED Results Screen (matches 00:18-00:24 in video!)
  const finUI = document.createElement('div');
  finUI.style.cssText = `
    position:absolute; inset:0; z-index:11; font-family:Outfit,sans-serif;
    display:none; flex-direction:column; justify-content:space-between;
    background:rgba(6,10,18,0.52); backdrop-filter:blur(3px); padding:16px 20px;
  `;
  canvas.parentElement?.appendChild(finUI);

  let inMenu = true, menuTab = 'main', testDriveBike = null, camIdx = 0;
  let stuntTimer = 0, idlePuffCd = 0;

  function showStunt(line1, line2 = '', color = '#10f0b8') {
    elStunt.innerHTML = `<div style="color:${color};">${line1}</div>${line2 ? `<div style="font-size:12px;color:#fde047;">${line2}</div>` : ''}`;
    elStunt.style.opacity = '1';
    stuntTimer = 1.4;
  }

  function syncTouchVisibility() {
    const tc = document.getElementById('touchControls');
    if (tc) tc.style.visibility = (inMenu || ended) ? 'hidden' : 'visible';
  }

  function renderMenu() {
    syncTouchVisibility();
    if (!inMenu) { menuUI.style.display = 'none'; hud.style.display = 'block'; return; }
    menuUI.style.display = 'flex'; hud.style.display = 'none'; finUI.style.display = 'none';

    const activeId = testDriveBike || save.selectedBike;
    const b = BIKES[activeId] || BIKES.dirt;
    const avgLv = Math.round(((save.upgrades.engine || 1) + (save.upgrades.susp || 1) + (save.upgrades.nitro || 1) + (save.upgrades.brakes || 1)) / 4);
    const totalStars = Object.values(save.bestStars).reduce((a, c) => a + c, 0);

    const bar = (lbl, val) => `
      <div style="margin-bottom:6px;">
        <div style="display:flex;justify-content:space-between;font-size:9.5px;font-weight:800;color:#cbd5e1;"><span>${lbl}</span><span style="color:#22d3ee;">${Math.round(val)}%</span></div>
        <div style="height:6px;background:rgba(255,255,255,0.14);border-radius:3px;overflow:hidden;margin-top:2px;"><div style="height:100%;width:${Math.min(100, val)}%;background:linear-gradient(90deg,#06b6d4,#22d3ee);"></div></div>
      </div>`;
    const tab = (id, ico, lbl) => {
      const a = menuTab === id;
      return `<button data-tab="${id}" style="width:54px;padding:7px 2px;border:none;border-bottom:1px solid rgba(255,255,255,0.08);background:${a ? 'linear-gradient(180deg,#facc15,#ea580c)' : 'rgba(12,18,30,0.86)'};color:${a ? '#0b0f18' : '#e2e8f0'};cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:8px;font-weight:800;"><span style="font-size:15px;">${ico}</span><span>${lbl}</span></button>`;
    };

    let side = '';
    if (menuTab === 'rider') {
      side = `<div style="background:rgba(8,12,22,0.88);border:1px solid rgba(255,255,255,0.18);border-radius:12px;padding:12px;width:225px;color:#fff;pointer-events:auto;">
        <div style="font-size:13px;font-weight:900;margin-bottom:8px;">LIVERY & GEAR</div>
        <div style="display:flex;gap:7px;flex-wrap:wrap;">${PAINTS.map((p) => `<button data-paint="${p.hex}" style="padding:7px 11px;border-radius:8px;border:${save.paint === p.hex ? '2px solid #fff' : 'none'};background:${p.hex};color:#080c14;font-weight:900;font-size:11px;cursor:pointer;">${p.name}</button>`).join('')}</div></div>`;
    } else if (menuTab === 'stars') {
      side = `<div style="background:rgba(8,12,22,0.88);border:1px solid rgba(255,255,255,0.18);border-radius:12px;padding:12px;width:230px;color:#fff;pointer-events:auto;">
        <div style="font-size:13px;font-weight:900;">PROGRESS</div>
        <div style="font-size:22px;font-weight:900;color:#facc15;margin:4px 0;">★ ${totalStars} / 36</div>
        <div style="font-size:11px;color:#cbd5e1;">Total EXP: <b>${save.xp || 0}</b><br/>Bikes Unlocked: <b>${save.unlockedBikes.length}/4</b></div></div>`;
    } else if (menuTab === 'levels') {
      side = `<div style="background:rgba(8,12,22,0.92);border:1px solid rgba(255,255,255,0.18);border-radius:12px;padding:10px;width:380px;color:#fff;pointer-events:auto;">
        <div style="font-size:12px;font-weight:900;margin-bottom:6px;">SELECT STAGE (12 LEVELS • 4 BIOMES)</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;max-height:220px;overflow:auto;">
        ${Array.from({ length: 12 }, (_, i) => {
          const ld = buildLevelData(i);
          const st = save.bestStars[i] || 0;
          return `<button data-lvl="${i}" style="text-align:left;padding:6px 7px;border-radius:8px;border:1px solid ${i === levelIdx ? '#facc15' : 'rgba(255,255,255,0.14)'};background:${i === levelIdx ? 'rgba(250,204,21,0.16)' : 'rgba(255,255,255,0.05)'};color:#fff;cursor:pointer;">
            <div style="font-size:8px;color:#94a3b8;font-weight:800;">L${i + 1} • ${ld.biome.toUpperCase()}</div>
            <div style="font-size:11px;font-weight:800;">${ld.name}</div>
            <div style="font-size:10px;color:#facc15;">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</div></button>`;
        }).join('')}</div></div>`;
    } else if (menuTab === 'shop') {
      const row = (k, lbl) => {
        const lv = save.upgrades[k] || 1;
        const c = lv >= 5 ? null : lv * 90;
        return `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:11px;"><span><b>${lbl}</b> <span style="color:#22d3ee;">Lv ${lv}/5</span></span><button data-upg="${k}" ${c === null ? 'disabled' : ''} style="padding:4px 9px;border:none;border-radius:6px;font-weight:900;font-size:10px;cursor:pointer;background:${c === null ? '#334155' : '#facc15'};color:#0b0f18;">${c === null ? 'MAX' : '● ' + c}</button></div>`;
      };
      side = `<div style="background:rgba(8,12,22,0.9);border:1px solid rgba(255,255,255,0.18);border-radius:12px;padding:12px;width:240px;color:#fff;pointer-events:auto;">
        <div style="font-size:13px;font-weight:900;margin-bottom:8px;">BIKE UPGRADES</div>
        ${row('engine', 'Speed / Power')}${row('susp', 'Rotation / Susp')}${row('nitro', 'Rocket Boost')}${row('brakes', 'Brakes')}</div>`;
    }

    const cards = Object.values(BIKES).map((bk) => {
      const un = save.unlockedBikes.includes(bk.id);
      const sel = activeId === bk.id;
      return `<button data-cbike="${bk.id}" style="position:relative;width:112px;height:52px;border-radius:9px;border:${sel ? '2.5px solid #facc15' : '1.5px solid rgba(255,255,255,0.22)'};background:rgba(12,18,30,0.88);color:#fff;cursor:pointer;display:flex;flex-direction:column;justify-content:flex-end;align-items:flex-start;padding:5px 7px;">
        <span style="position:absolute;top:3px;left:4px;background:${sel ? '#22d3ee' : un ? '#475569' : '#facc15'};color:#061018;font-size:7.5px;font-weight:900;padding:1px 4px;border-radius:3px;">${sel ? 'ACTIVE' : un ? 'OWNED' : 'TEST • ' + bk.cost}</span>
        <span style="font-size:10.5px;font-weight:900;line-height:1.1;">${bk.name}</span></button>`;
    }).join('');

    menuUI.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 14px;pointer-events:auto;flex-shrink:0;">
        <div style="display:flex;align-items:center;gap:8px;color:#fff;font-weight:900;font-size:13px;text-shadow:0 2px 6px rgba(0,0,0,0.8);">
          <span style="width:26px;height:26px;border-radius:99px;background:rgba(255,255,255,0.16);display:inline-flex;align-items:center;justify-content:center;">👤</span>${save.guestId}
        </div>
        <div style="display:flex;gap:12px;align-items:center;font-weight:900;font-size:12.5px;text-shadow:0 2px 6px rgba(0,0,0,0.8);">
          <span style="color:#fb923c;">🎟 ${save.tickets || 0}</span>
          <span style="color:#facc15;">● ${save.coins}</span>
          <span style="color:#22d3ee;">◆ ${save.gems || 0}</span>
        </div>
      </div>
      <div style="position:relative;flex:1;min-height:0;display:flex;justify-content:space-between;align-items:center;padding:0 12px 0 64px;">
        <div style="position:absolute;left:0;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;border-radius:0 12px 12px 0;overflow:hidden;border:1px solid rgba(255,255,255,0.15);border-left:none;pointer-events:auto;">
          ${tab('main', '🏍', 'MAIN')}${tab('rider', '🧑', 'RIDER')}${tab('stars', '★', 'STARS')}${tab('levels', '🏁', 'LEVELS')}${tab('shop', '🛒', 'SHOP')}
        </div>
        <div>${side}</div>
        <div style="display:flex;flex-direction:column;gap:7px;align-items:flex-end;pointer-events:auto;">
          <div style="background:rgba(8,12,22,0.82);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.15);border-radius:12px;padding:10px 12px;width:180px;color:#fff;">
            <div style="font-size:14px;font-weight:900;font-style:italic;">${b.name}</div>
            <div style="font-size:9px;font-weight:800;color:#94a3b8;margin-bottom:6px;">LVL ${avgLv} • L${levelIdx + 1}: ${level ? level.name : ''}</div>
            ${bar('SPEED', 34 + (b.topSpeed - 28) * 5 + (save.upgrades.engine - 1) * 11)}
            ${bar('POWER', 30 + (b.accel - 28) * 4.5 + (save.upgrades.engine - 1) * 12)}
            ${bar('ROTATION', 38 + (b.spin - 11) * 7 + (save.upgrades.susp - 1) * 9)}
            ${bar('BRAKES', 32 + ((save.upgrades.brakes || 1) - 1) * 16)}
          </div>
          <button id="smxUpBtn" style="background:linear-gradient(180deg,#facc15,#ea580c);color:#0b0f18;border:2px solid #fff3c4;border-radius:10px;padding:7px 14px;font-size:11px;font-weight:900;cursor:pointer;width:180px;">▲ BIKE UPGRADE</button>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:flex-end;padding:6px 14px 10px 64px;gap:8px;pointer-events:auto;flex-shrink:0;">
        <button id="smxCustBtn" style="background:linear-gradient(180deg,#0891b2,#0e7490);color:#fff;border:1.5px solid #67e8f9;border-radius:9px;padding:7px 10px;font-size:10px;font-weight:900;line-height:1.1;cursor:pointer;">CUSTOMIZE<br/>BIKE</button>
        <div style="display:flex;gap:6px;overflow-x:auto;">${cards}</div>
        <button id="smxPlayBtn" style="transform:skewX(-10deg);background:linear-gradient(180deg,#fde047,#f59e0b);color:#0b0f18;border:2.5px solid #fffbeb;border-radius:10px;padding:10px 28px;font-size:20px;font-weight:900;font-style:italic;cursor:pointer;box-shadow:0 8px 22px rgba(245,158,11,0.5);"><span style="display:inline-block;transform:skewX(10deg);">PLAY</span></button>
      </div>`;

    menuUI.querySelectorAll('[data-tab]').forEach((el) => { el.onclick = () => { menuTab = menuTab === el.dataset.tab && el.dataset.tab !== 'main' ? 'main' : el.dataset.tab; hooks.sfx.click(); renderMenu(); }; });
    menuUI.querySelector('#smxUpBtn').onclick = () => { menuTab = 'shop'; hooks.sfx.click(); renderMenu(); };
    menuUI.querySelector('#smxCustBtn').onclick = () => { menuTab = 'rider'; hooks.sfx.click(); renderMenu(); };
    menuUI.querySelector('#smxPlayBtn').onclick = () => { ensureEngineAudio(); inMenu = false; started = true; ended = false; lastTs = performance.now(); hooks.sfx.click(); renderMenu(); };
    menuUI.querySelectorAll('[data-paint]').forEach((el) => { el.onclick = () => { save.paint = el.dataset.paint; writeSave(save); applyBikePaint(save.paint); hooks.sfx.click(); renderMenu(); }; });
    menuUI.querySelectorAll('[data-lvl]').forEach((el) => { el.onclick = () => { loadLevel(Number(el.dataset.lvl), false); hooks.sfx.click(); renderMenu(); }; });
    menuUI.querySelectorAll('[data-upg]').forEach((el) => { el.onclick = () => {
      const k = el.dataset.upg, lv = save.upgrades[k] || 1, c = lv * 90;
      if (lv >= 5 || save.coins < c) return;
      save.coins -= c; save.upgrades[k] = lv + 1; writeSave(save); hooks.sfx.coin(); renderMenu();
    }; });
    menuUI.querySelectorAll('[data-cbike]').forEach((el) => { el.onclick = () => {
      const id = el.dataset.cbike, bk = BIKES[id];
      if (!save.unlockedBikes.includes(id)) {
        if (save.coins >= bk.cost) { save.coins -= bk.cost; save.unlockedBikes.push(id); save.selectedBike = id; testDriveBike = null; hooks.sfx.flip(); }
        else { testDriveBike = id; hooks.sfx.click(); }
      } else { save.selectedBike = id; testDriveBike = null; hooks.sfx.click(); }
      writeSave(save); attachGlb(testDriveBike || save.selectedBike); renderMenu();
    }; });
  }

  function showFinishScreen(stars, isPb, flipsXp, wheelieXp, totalXp, rewardCoins, rewardGems) {
    syncTouchVisibility();
    finUI.style.display = 'flex';
    finUI.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div style="background:rgba(8,12,20,0.86);color:#fff;padding:8px 18px;transform:skewX(-8deg);border-left:4px solid #22d3ee;font-weight:900;font-size:15px;">
          <span style="display:inline-block;transform:skewX(8deg);">${levelIdx + 1} ${level.name.toUpperCase()}</span>
        </div>
        <div style="background:rgba(8,12,20,0.86);color:#fde047;padding:8px 22px;transform:skewX(-8deg);font-weight:900;font-size:24px;letter-spacing:0.06em;">
          <span style="display:inline-block;transform:skewX(8deg);">FINISHED &nbsp; ${'★'.repeat(stars)}<span style="opacity:0.35;">${'☆'.repeat(3 - stars)}</span></span>
        </div>
        <button id="finMenuTop" style="background:linear-gradient(180deg,#22d3ee,#0284c7);color:#061018;border:none;border-radius:8px;padding:9px 22px;font-weight:900;font-size:16px;transform:skewX(-8deg);cursor:pointer;"><span style="display:inline-block;transform:skewX(8deg);">MENU</span></button>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin:auto 0;">
        <div style="background:rgba(10,16,28,0.85);border:2px solid #facc15;border-radius:10px;padding:12px 18px;color:#fff;">
          <div style="font-size:11px;font-weight:800;color:#fde047;letter-spacing:0.06em;">REWARDS EARNED</div>
          <div style="font-size:18px;font-weight:900;margin-top:4px;"><span style="color:#22d3ee;">◆ +${rewardGems}</span> &nbsp; <span style="color:#facc15;">● +${rewardCoins}</span></div>
        </div>
        <div style="background:rgba(8,12,20,0.86);border:1px solid rgba(255,255,255,0.2);border-radius:12px;padding:14px 26px;text-align:center;color:#fff;min-width:240px;">
          <div style="font-size:17px;font-weight:900;">TIME: ${elapsed.toFixed(2)}s ${isPb ? '<span style="background:#facc15;color:#080c14;font-size:9px;padding:2px 6px;border-radius:4px;margin-left:4px;">NEW PB!</span>' : ''}</div>
          <div style="font-size:11px;color:#94a3b8;margin-top:2px;">PAR TIME: ${level.par}s</div>
          <div style="margin-top:10px;font-size:13px;font-weight:800;color:#cbd5e1;">FLIPS: ${flipsXp} XP &nbsp;•&nbsp; WHEELIE: ${wheelieXp} XP</div>
          <div style="margin-top:6px;font-size:19px;font-weight:900;color:#facc15;">TOTAL : ${totalXp} XP</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <button id="finRestart" style="background:linear-gradient(180deg,#22d3ee,#0284c7);color:#061018;border:none;border-radius:8px;padding:10px 26px;font-weight:900;font-size:15px;transform:skewX(-8deg);cursor:pointer;"><span style="display:inline-block;transform:skewX(8deg);">RESTART</span></button>
          <button id="finContinue" style="background:linear-gradient(180deg,#fde047,#f59e0b);color:#080c14;border:2px solid #fffbeb;border-radius:8px;padding:13px 28px;font-weight:900;font-size:18px;transform:skewX(-8deg);cursor:pointer;"><span style="display:inline-block;transform:skewX(8deg);">CONTINUE</span></button>
        </div>
      </div>
      <div></div>`;
    finUI.querySelector('#finMenuTop').onclick = () => { finUI.style.display = 'none'; ended = false; inMenu = true; started = false; hooks.sfx.click(); renderMenu(); };
    finUI.querySelector('#finRestart').onclick = () => { finUI.style.display = 'none'; loadLevel(levelIdx, true); hooks.sfx.click(); renderMenu(); };
    finUI.querySelector('#finContinue').onclick = () => { finUI.style.display = 'none'; loadLevel(levelIdx + 1, true); hooks.sfx.click(); renderMenu(); };
  }

  // ---------- Physics State ----------
  const keys = { gas: false, brake: false, back: false, fwd: false, boost: false };
  let alive = true, started = false, ended = false, raf = null, lastTs = 0;
  let x = 0, y = 0.1, vx = 0, vy = 0, angle = 0, angVel = 0;
  let spawnX = 0, spawnY = 0.1, suspOff = 0, suspVel = 0;
  let nitro = 70, elapsed = 0, flips = 0, flipsXp = 0, wheelieXp = 0, cratesGot = 0;
  let wasAir = false, airSpin = 0, wheelieT = 0, smokeCd = 0, camShake = 0, crashFreeze = 0, finishCoast = 0;

  function respawn() {
    x = spawnX; y = spawnY + 0.35; vx = 0; vy = 0; angle = 0; angVel = 0;
    suspOff = 0; suspVel = 0; wasAir = false; airSpin = 0; crashFreeze = 0;
    bike.riderPivot.position.set(-0.18, 1.32, 0);
    showStunt('CHECKPOINT!', '', '#38bdf8');
  }

  function loadLevel(idx, keepPlay = false) {
    levelIdx = (idx + 12) % 12;
    clearParticles();
    buildLevel(levelIdx);
    spawnX = 0; spawnY = 0.1; x = 0; y = 0.1; vx = 0; vy = 0; angle = 0; angVel = 0;
    suspOff = 0; suspVel = 0; nitro = 70; elapsed = 0; flips = 0; flipsXp = 0; wheelieXp = 0; cratesGot = 0;
    wasAir = false; airSpin = 0; wheelieT = 0; crashFreeze = 0; ended = false; finishCoast = 0;
    started = keepPlay;
    elLvlLbl.textContent = `L${levelIdx + 1}/12 • ${level.name.toUpperCase()}`;
    elCrateCount.textContent = `0/${crates.length} 📦`;
    bike.riderPivot.position.set(-0.18, 1.32, 0);
    hooks.onScore(0);
    updateCam(1);
  }

  hud.querySelector('#smxPauseBtn').onclick = () => { inMenu = true; started = false; hooks.sfx.click(); renderMenu(); };
  hud.querySelector('#smxCamPill').onclick = () => { camIdx = (camIdx + 1) % 3; hooks.sfx.click(); };
  hud.querySelector('#smxResetBtn').onclick = () => { loadLevel(levelIdx, true); hooks.sfx.click(); };
  hud.querySelector('#smxCpBtn').onclick = () => { respawn(); hooks.sfx.click(); };

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
  }

  function updateCam(dt) {
    if (inMenu) {
      const sway = Math.sin(performance.now() * 0.00055) * 0.55;
      camera.position.x += (x + 2.8 + sway - camera.position.x) * Math.min(1, dt * 4.5);
      camera.position.y += (y + 2.0 - camera.position.y) * Math.min(1, dt * 4.5);
      camera.position.z += (5.2 - camera.position.z) * Math.min(1, dt * 4.5);
      camera.lookAt(x + 0.05, y + 1.1, 0);
      camera.fov += (46 - camera.fov) * Math.min(1, dt * 5);
      camera.updateProjectionMatrix();
      sun.position.set(x + 26, y + 28, 22); sun.target.position.set(x, y, 0);
      return;
    }

    const s = sampleLevelSurface(level, x);
    const heightAbove = s ? Math.max(0, y - s.y) : 5;
    // Dynamic air zoom-out camera (just like 00:02-00:08 in video!)
    const airZoom = Math.min(10.5, heightAbove * 1.15);
    const speedZoom = Math.min(5.0, Math.abs(vx) * 0.14);
    const sx = camShake > 0 ? (Math.random() - 0.5) * camShake : 0;
    const sy = camShake > 0 ? (Math.random() - 0.5) * camShake : 0;
    camShake = Math.max(0, camShake - dt * 2.5);

    if (camIdx === 0) {
      camera.position.x += (x + 3.2 - camera.position.x) * Math.min(1, dt * 5.2);
      camera.position.y += (y + 5.6 + airZoom * 0.35 - camera.position.y) * Math.min(1, dt * 4.2);
      camera.position.z += (17.2 + airZoom + speedZoom * 0.45 - camera.position.z) * Math.min(1, dt * 3.8);
      camera.lookAt(x + 6.4 + sx, y + 1.1 + sy, -1.5);
    } else if (camIdx === 1) {
      camera.position.x += (x + 1.8 - camera.position.x) * Math.min(1, dt * 7);
      camera.position.y += (y + 3.6 + airZoom * 0.3 - camera.position.y) * Math.min(1, dt * 5);
      camera.position.z += (13.0 + airZoom * 0.85 - camera.position.z) * Math.min(1, dt * 4.5);
      camera.lookAt(x + 7.2 + sx, y + 1.0 + sy, -0.5);
    } else {
      camera.position.x += (x + 5.5 - camera.position.x) * Math.min(1, dt * 4);
      camera.position.y += (y + 10.5 + airZoom * 0.4 - camera.position.y) * Math.min(1, dt * 4);
      camera.position.z += (28 + airZoom * 0.8 - camera.position.z) * Math.min(1, dt * 4);
      camera.lookAt(x + 7.0 + sx, y + 0.8 + sy, -1.5);
    }
    const targetFov = 58 + (keys.boost && nitro > 0 ? 10 : Math.min(5, Math.abs(vx) * 0.12));
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
    camera.updateProjectionMatrix();
    sun.position.set(x + 34, y + 36, 26); sun.target.position.set(x + 4, y, 0);
  }

  function step(dt) {
    if (glbMixer) glbMixer.update(dt);
    // Animate scrolling river & waterfall + rising waterfall mist spray
    wfTex.offset.y -= dt * 1.45;
    if (level && level.river && Math.random() < 0.35) {
      const [rx0, rx1, ry] = level.river;
      spawnParticle((rx0 + rx1) / 2 + (Math.random() - 0.5) * 9, ry + 0.6, -18.5 + Math.random() * 2, (Math.random() - 0.5) * 2, 1.5 + Math.random() * 2.5, mistTex, 3.2, 1.2, 0.45);
    }

    if (stuntTimer > 0) { stuntTimer -= dt; if (stuntTimer <= 0) elStunt.style.opacity = '0'; }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.sprite.position.x += p.vx * dt; p.sprite.position.y += p.vy * dt;
      p.vy -= 1.8 * dt;
      const r = Math.max(0, p.life / p.maxLife);
      p.sprite.material.opacity = r * p.opacity;
      p.sprite.scale.setScalar(p.size * (0.8 + (1 - r) * 2.1));
      if (p.life <= 0) { scene.remove(p.sprite); p.sprite.material.dispose(); particles.splice(i, 1); }
    }

    // Update tumbling finish-line tires (00:18-00:21 in video!)
    for (const ft of finishTires) {
      if (!ft.hit) continue;
      ft.vy -= 22 * dt;
      ft.mesh.position.x += ft.vx * dt; ft.mesh.position.y += ft.vy * dt;
      ft.mesh.rotation.x += ft.rx * dt; ft.mesh.rotation.z += ft.rz * dt;
      if (ft.mesh.position.y < ft.baseY) {
        ft.mesh.position.y = ft.baseY; ft.vy = Math.abs(ft.vy) * 0.42; ft.vx *= 0.72;
      }
    }

    if (inMenu) {
      idlePuffCd -= dt;
      if (idlePuffCd <= 0) {
        idlePuffCd = 0.2;
        spawnParticle(x - 1.25, y + 1.0, 0.2, -1.2, 0.6 + Math.random() * 0.3, smokeTex, 0.34, 0.85, 0.34);
      }
      updateEngineAudio(0.05, false, false);
      bike.root.position.set(x, y, 0); bike.root.rotation.z = 0;
      updateCam(dt); return;
    }

    if (ended) {
      finishCoast += dt;
      if (finishCoast < 1.2) {
        x += vx * dt; vx *= Math.pow(0.15, dt);
        bike.root.position.set(x, y, 0);
        if (bike.glbWheelRear) bike.glbWheelRear.rotation.x += vx * dt * 2.1;
        if (bike.glbWheelFront) bike.glbWheelFront.rotation.x += vx * dt * 2.1;
      }
      updateCam(dt); return;
    }

    if (!started) { updateCam(dt); return; }

    if (crashFreeze > 0) {
      crashFreeze -= dt;
      bike.riderPivot.position.y += (crashFreeze > 0.3 ? 3.5 : -2.6) * dt;
      bike.riderPivot.rotation.z += 5.5 * dt;
      if (crashFreeze <= 0) respawn();
      updateCam(dt); return;
    }

    const bk = BIKES[testDriveBike || save.selectedBike] || BIKES.dirt;
    const engM = 1 + (save.upgrades.engine - 1) * 0.08;
    const suspM = 1 + (save.upgrades.susp - 1) * 0.09;
    const nitM = bk.nitro * (1 + (save.upgrades.nitro - 1) * 0.14);
    const brkM = 1 + ((save.upgrades.brakes || 1) - 1) * 0.16;

    elapsed += dt;
    suspVel += -suspOff * (132 * suspM) * dt;
    suspVel *= Math.pow(0.05, dt);
    suspOff += suspVel * dt;

    const sc = sampleLevelSurface(level, x);
    const sr = sampleLevelSurface(level, x - 0.9);
    const sf = sampleLevelSurface(level, x + 0.9);
    let grounded = false, groundY = -999, sl = 0;
    if (sc && y <= sc.y + 0.32 && vy <= 3.4) {
      grounded = true; groundY = sc.y;
      sl = (sr && sf) ? Math.atan2(sf.y - sr.y, 1.8) : sc.slope;
    }

    for (const bp of pads) {
      if (grounded && Math.abs(x - bp.x) < 2.0 && Math.abs(y - bp.y) < 0.9) {
        vx = Math.max(vx, 36 * engM); nitro = Math.min(100, nitro + 28);
      }
    }

    const boosting = keys.boost && nitro > 0;
    if (boosting) nitro = Math.max(0, nitro - (34 / nitM) * dt);
    else nitro = Math.min(100, nitro + 5 * nitM * dt);

    if (grounded) {
      const rel = Math.atan2(Math.sin(angle - sl), Math.cos(angle - sl));
      if (wasAir) {
        const hitStr = Math.min(1, Math.abs(vy) / 18);
        suspVel -= Math.min(0.35, Math.abs(vy) * 0.018) * 12;
        playLandingThud(hitStr);
        if (glbBounceAction && hitStr > 0.25) { glbBounceAction.reset().play(); }
        if (Math.abs(airSpin) > Math.PI * 1.55) {
          const cnt = Math.max(1, Math.round(Math.abs(airSpin) / (Math.PI * 1.8)));
          flips += cnt;
          const xp = cnt * 100 + (Math.abs(rel) < 0.3 ? 50 : 0);
          flipsXp += xp; nitro = Math.min(100, nitro + cnt * 35);
          save.coins += cnt * 15; writeSave(save);
          hooks.sfx.flip();
          showStunt(`${cnt} X ${airSpin > 0 ? 'BACKFLIP' : 'FRONTFLIP'}`, `+${xp} EXP`, '#10f0b8');
        }
        wasAir = false; airSpin = 0;
      }
      if (Math.abs(rel) > 2.08) {
        crashFreeze = 0.6; camShake = 0.95; hooks.sfx.crash();
        showStunt('WIPEOUT!', 'RESPAWNING...', '#ff4d6d');
        for (let i = 0; i < 14; i++) spawnParticle(x, y + 0.9, 0, (Math.random() - 0.5) * 10, 3 + Math.random() * 6, i % 2 ? sparkTex : smokeTex, 0.9, 0.55, 0.85);
        return;
      }
      y = groundY; vy = Math.max(0, vx * Math.sin(sl));
      const accel = (keys.gas ? bk.accel * engM : 0) + (boosting ? 30 * nitM : 0) - (keys.brake ? 26 * brkM : 0);
      vx += accel * Math.cos(sl) * dt;
      vx -= Math.sin(sl) * 12.5 * dt;
      vx *= Math.pow(0.56, dt);
      vx = Math.max(-9, Math.min((boosting ? bk.topSpeed + 12 : bk.topSpeed) * engM, vx));
      const wt = sl + (keys.back ? 0.44 : keys.fwd ? -0.14 : (keys.gas ? 0.08 : 0));
      angle += (wt - angle) * Math.min(1, dt * (11.5 * bk.grip));
      angVel = 0;

      if (keys.back && vx > 8) {
        wheelieT += dt;
        if (wheelieT > 1.2) { wheelieT = 0; wheelieXp += 40; showStunt('WHEELIE!', '+40 EXP', '#38bdf8'); }
      } else wheelieT = 0;
    } else {
      wasAir = true;
      vy -= 25.5 * dt;
      if (boosting) { vx += 14 * nitM * Math.cos(angle) * dt; vy += 10.5 * Math.sin(angle) * dt; }
      if (keys.back) angVel += bk.spin * dt;
      if (keys.fwd) angVel -= bk.spin * dt;
      angVel *= Math.pow(0.28, dt);
      const dA = angVel * dt;
      angle += dA; airSpin += dA;
    }

    // Long rocket smoke trail whenever boosting or speeding hard (00:06, 00:10, 00:13 in video!)
    smokeCd -= dt;
    if (smokeCd <= 0 && (boosting || (keys.gas && vx > 10))) {
      smokeCd = boosting ? 0.032 : 0.065;
      spawnParticle(x - 1.35, y + 0.9, 0.15, -vx * 0.25, 0.9 + Math.random() * 0.9, smokeTex, boosting ? 0.72 : 0.46, boosting ? 0.95 : 0.55, boosting ? 0.52 : 0.36);
    }

    x += vx * dt; y += vy * dt;
    if (x < -6) { x = -6; vx = Math.max(0, vx); }
    if (y < -9.5) {
      crashFreeze = 0.55; camShake = 0.85; hooks.sfx.crash();
      showStunt('SPLASH!', 'RESPAWNING...', '#38bdf8'); return;
    }

    // Checkpoints (turn bright glowing green!)
    for (const cp of checkpoints) {
      if (!cp.reached && x >= cp.x) {
        cp.reached = true;
        cp.bulbMat.color.set('#4ade80'); cp.bulbMat.emissive.set('#22c55e'); cp.glow.intensity = 18;
        spawnX = cp.x; spawnY = cp.y + 0.2;
        hooks.sfx.coin(); showStunt('CHECKPOINT!', '', '#4ade80');
      }
    }

    // Floating supply crates (`0/2`)
    const tn = performance.now() * 0.003;
    for (const cr of crates) {
      if (cr.taken) continue;
      cr.mesh.rotation.y = tn; cr.mesh.position.y = cr.y + Math.sin(tn * 1.4) * 0.25;
      if (Math.hypot(x - cr.x, y + 1.0 - cr.mesh.position.y) < 2.6) {
        cr.taken = true; cr.mesh.visible = false; cratesGot++;
        save.coins += 40; writeSave(save);
        elCrateCount.textContent = `${cratesGot}/${crates.length} 📦`;
        hooks.sfx.coin(); showStunt('SUPPLY CRATE!', '+40 COINS', '#facc15');
      }
    }

    // Finish line + toppling tire tower physics!
    if (x >= level.finishX) {
      ended = true;
      for (const ft of finishTires) {
        ft.hit = true;
        ft.vx = 5 + Math.random() * 14;
        ft.vy = 4 + Math.random() * 11;
        ft.rx = (Math.random() - 0.5) * 9;
        ft.rz = (Math.random() - 0.5) * 9;
      }
      camShake = 0.7;
      const stars = elapsed <= level.par ? 3 : elapsed <= level.par + 8 ? 2 : 1;
      const prevSt = save.bestStars[levelIdx] || 0;
      const prevTime = save.bestTimes[levelIdx];
      const isPb = prevTime == null || elapsed < prevTime;
      if (stars > prevSt) save.bestStars[levelIdx] = stars;
      if (isPb) save.bestTimes[levelIdx] = elapsed;
      const totalXp = flipsXp + wheelieXp + stars * 100 + cratesGot * 60;
      const rewardCoins = stars * 50 + cratesGot * 40;
      const rewardGems = stars === 3 && prevSt < 3 ? 2 : 1;
      save.xp = (save.xp || 0) + totalXp;
      save.coins += rewardCoins; save.gems = (save.gems || 0) + rewardGems;
      writeSave(save);
      hooks.sfx.flip(); hooks.onScore(totalXp);
      showFinishScreen(stars, isPb, flipsXp, wheelieXp, totalXp, rewardCoins, rewardGems);
      return;
    }

    // Update bike visuals & flames
    bike.root.position.set(x, y, 0);
    bike.root.rotation.z = angle;
    bike.bodyTilt.position.y = suspOff;
    const leanT = keys.back ? 0.36 : keys.fwd ? -0.36 : 0;
    bike.riderPivot.rotation.z += (leanT - bike.riderPivot.rotation.z) * Math.min(1, dt * 11);
    bike.scarf.rotation.z = Math.sin(performance.now() * 0.025) * 0.28 + Math.min(0.55, Math.abs(vx) * 0.02);
    if (bike.glbWheelRear) bike.glbWheelRear.rotation.x += vx * dt * 2.2;
    if (bike.glbWheelFront) bike.glbWheelFront.rotation.x += vx * dt * 2.2;
    if (bike.glbForkLower) bike.glbForkLower.position.y = bike.glbForkBaseY + Math.max(-0.14, Math.min(0.1, -suspOff * 0.6));
    for (const fl of bike.flames) {
      fl.material.opacity = boosting ? 0.92 : 0;
      if (boosting) fl.scale.set(1 + Math.random() * 0.3, 1 + Math.random() * 0.45, 1);
    }

    const rpm01 = Math.max(0.08, Math.min(1, Math.abs(vx) / 34 + (keys.gas ? 0.28 : 0)));
    updateEngineAudio(rpm01, boosting, started && !ended);
    const pct = Math.max(0, Math.min(100, (x / level.finishX) * 100));
    elProgFill.style.width = `${pct}%`; elProgIcon.style.left = `${pct}%`;
    elTimer.textContent = `⏱ ${elapsed.toFixed(1)}s`;
    elNitroBar.style.width = `${nitro}%`;
    hooks.onScore(Math.max(0, Math.floor(x * 2) + flipsXp + wheelieXp));
    updateCam(dt);
  }

  function loop(ts) {
    if (!alive) return;
    const dt = Math.min(0.033, (ts - (lastTs || ts)) / 1000);
    lastTs = ts;
    step(dt);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  }

  function onKey(e, down) {
    if (down) ensureEngineAudio();
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (k === 'w' || k === 'arrowup') keys.gas = down;
    if (k === 's' || k === 'arrowdown') keys.brake = down;
    if (k === 'a' || k === 'arrowleft') keys.back = down;
    if (k === 'd' || k === 'arrowright') keys.fwd = down;
    if (k === ' ') keys.boost = down;
    if (down && k === 'c') { camIdx = (camIdx + 1) % 3; hooks.sfx.click(); }
    if (down && k === 'g') { inMenu = !inMenu; started = !inMenu; finUI.style.display = 'none'; hooks.sfx.click(); renderMenu(); }
    if (down && k === 'n') { loadLevel(levelIdx + 1, !inMenu); hooks.sfx.click(); if (inMenu) renderMenu(); }
  }

  const downH = (e) => onKey(e, true), upH = (e) => onKey(e, false);
  window.addEventListener('keydown', downH); window.addEventListener('keyup', upH);
  window.addEventListener('resize', resize);

  loadLevel(0, false);
  resize();
  renderer.render(scene, camera);
  renderMenu();
  raf = requestAnimationFrame(loop);

  return {
    touchButtons: [
      { label: '◄', action: 'back', side: 'left' },
      { label: '►', action: 'fwd', side: 'left' },
      { label: 'BOOST', action: 'boost', side: 'right' },
      { label: 'GAS', action: 'gas', side: 'right' },
    ],
    setTouchInput(a, p) { if (a in keys) keys[a] = p; },
    start() { ensureEngineAudio(); inMenu = false; started = true; ended = false; finUI.style.display = 'none'; renderMenu(); lastTs = performance.now(); },
    restart() { ensureEngineAudio(); inMenu = false; finUI.style.display = 'none'; loadLevel(levelIdx, true); renderMenu(); lastTs = performance.now(); },
    destroy() {
      alive = false; if (raf) cancelAnimationFrame(raf);
      if (engCtx) { try { engCtx.close(); } catch { /* ignore */ } engCtx = null; }
      clearParticles(); hud.remove(); menuUI.remove(); finUI.remove();
      const tc = document.getElementById('touchControls'); if (tc) tc.style.visibility = 'visible';
      window.removeEventListener('keydown', downH); window.removeEventListener('keyup', upH); window.removeEventListener('resize', resize);
      if (envRT) envRT.dispose(); renderer.dispose();
    },
  };
}
