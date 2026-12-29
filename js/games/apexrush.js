// ApexRush 3D — Free-World & Circuit Motorsport Edition
// Features:
// 1. True free-world X/Z driving physics (W drives dead straight, no rail lock!)
// 2. 4 unique non-oval maps: Hairpin Valley, Switchback GP, Canyon Sprint & Free Roam
// 3. Real Draco Ferrari GLB with VISIBLE front-wheel steering pivots + spinning wheels
// 4. Real Polyhaven 1K daylight HDRI sky (clouds + IBL reflections)
// 5. Realistic granite/moss rock tunnel (gufa) with interior ceiling lights + zero road overlaps
// 6. Dual rear-wheel volumetric tire smoke (asphalt) & dirt dust (off-road) + exhaust flames & sparks

import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { DRACOLoader } from '../vendor/DRACOLoader.js';
import { RGBELoader } from '../vendor/RGBELoader.js';
import { createSoftRadialTexture, createDetailedCar } from './threeHelpers.js';

const LEVELS = [
  {
    name: 'Hairpin Valley',
    mode: 'circuit',
    closed: true,
    laps: 2,
    roadWidth: 18.5,
    aiPace: [0.56, 0.62, 0.68, 0.74, 0.80],
    exposure: 0.96,
    fogColor: '#c9d7e4',
    fogDensity: 0.0021,
    sunColor: '#fff6e8',
    sunInt: 2.35,
    sunPos: [140, 125, 90],
    points: [
      [0, 0, 0],
      [0, 0, -105],
      [75, 0, -175],
      [175, 0, -145],
      [115, 0, -85],
      [185, 0, -25],
      [255, 0, -70],
      [285, 0, 35],
      [195, 0, 105],
      [110, 0, 48],
      [35, 0, 95],
      [-28, 0, 65],
    ],
  },
  {
    name: 'Switchback GP',
    mode: 'circuit',
    closed: true,
    laps: 3,
    roadWidth: 17.5,
    aiPace: [0.64, 0.70, 0.76, 0.82, 0.87],
    exposure: 1.02,
    fogColor: '#d3e1ee',
    fogDensity: 0.0019,
    sunColor: '#fff9f0',
    sunInt: 2.55,
    sunPos: [160, 150, -80],
    points: [
      [0, 0, 0],
      [0, 0, -125],
      [-75, 0, -195],
      [15, 0, -245],
      [115, 0, -210],
      [65, 0, -135],
      [155, 0, -110],
      [225, 0, -160],
      [245, 0, -35],
      [155, 0, 15],
      [185, 0, 105],
      [70, 0, 125],
      [-15, 0, 75],
    ],
  },
  {
    name: 'Canyon Sprint',
    mode: 'sprint',
    closed: false,
    laps: 1,
    roadWidth: 18,
    aiPace: [0.66, 0.72, 0.78, 0.84, 0.90],
    exposure: 0.72,
    fogColor: '#a89f96',
    fogDensity: 0.0023,
    sunColor: '#ffd2a1',
    sunInt: 1.9,
    sunPos: [190, 60, -140],
    points: [
      [0, 0, 0],
      [0, 0, -110],
      [62, 0, -190],
      [140, 0, -225],
      [195, 0, -310],
      [120, 0, -395],
      [25, 0, -445],
      [95, 0, -535],
      [190, 0, -590],
      [150, 0, -700],
      [65, 0, -770],
    ],
  },
  {
    name: 'Free Roam',
    mode: 'freeroam',
    closed: true,
    laps: 99,
    roadWidth: 19,
    aiPace: [0.55, 0.62, 0.68, 0.73, 0.79],
    exposure: 1.0,
    fogColor: '#cde0ee',
    fogDensity: 0.0017,
    sunColor: '#fff8ec',
    sunInt: 2.45,
    sunPos: [150, 140, 100],
    points: [
      [0, 0, 0],
      [0, 0, -110],
      [90, 0, -180],
      [210, 0, -135],
      [255, 0, -20],
      [175, 0, 85],
      [45, 0, 105],
      [-55, 0, 45],
    ],
  },
];

const CAR_COLORS = [
  { name: 'Rosso Corsa', hex: '#c81d25' },
  { name: 'Cobalt Blue', hex: '#1e4ea8' },
  { name: 'Modena Yellow', hex: '#e2a71d' },
  { name: 'British Green', hex: '#1f5e3b' },
  { name: 'Silverstone', hex: '#8e96a0' },
  { name: 'Anthracite', hex: '#2c3038' },
];

/* ---------- Procedural Natural PBR Textures ---------- */
function makeRealisticAsphalt() {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s; c.height = s;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4a4e54';
  ctx.fillRect(0, 0, s, s);
  for (const cx of [s * 0.34, s * 0.66]) {
    const g = ctx.createLinearGradient(cx - 48, 0, cx + 48, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(34,37,42,0.38)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 48, 0, 96, s);
  }
  for (let i = 0; i < 36000; i++) {
    const v = 56 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }
  ctx.strokeStyle = 'rgba(36,38,44,0.42)';
  ctx.lineWidth = 1.5;
  for (let k = 0; k < 5; k++) {
    ctx.beginPath();
    let cx = Math.random() * s, cy = Math.random() * s;
    ctx.moveTo(cx, cy);
    for (let st = 0; st < 6; st++) {
      cx += (Math.random() - 0.5) * 44;
      cy += 20 + Math.random() * 30;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(242,244,247,0.92)';
  ctx.fillRect(14, 0, 9, s);
  ctx.fillRect(s - 23, 0, 9, s);
  ctx.fillStyle = 'rgba(235,238,242,0.68)';
  ctx.fillRect(s / 2 - 4, 48, 8, 125);
  ctx.fillRect(s / 2 - 4, 304, 8, 125);

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;

  const n = document.createElement('canvas');
  n.width = 256; n.height = 256;
  const nctx = n.getContext('2d');
  nctx.fillStyle = '#8080ff';
  nctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 18000; i++) {
    nctx.fillStyle = `rgb(${98 + Math.floor(Math.random() * 60)},${98 + Math.floor(Math.random() * 60)},242)`;
    nctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const normalMap = new THREE.CanvasTexture(n);
  normalMap.wrapS = THREE.RepeatWrapping; normalMap.wrapT = THREE.RepeatWrapping;
  return { map, normalMap };
}

function makeRockTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s; c.height = s;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6c6860';
  ctx.fillRect(0, 0, s, s);
  // Stratified cliff bands & granite speckles
  for (let y = 0; y < s; y += 6) {
    const shade = 86 + Math.floor(Math.sin(y * 0.14) * 18 + Math.random() * 14);
    ctx.fillStyle = `rgba(${shade},${shade - 3},${shade - 9},0.45)`;
    ctx.fillRect(0, y, s, 4 + Math.random() * 4);
  }
  for (let i = 0; i < 9000; i++) {
    const v = 58 + Math.floor(Math.random() * 68);
    ctx.fillStyle = `rgba(${v},${v - 2},${v - 6},0.65)`;
    ctx.fillRect(Math.random() * s, Math.random() * s, 2 + Math.random() * 2, 2);
  }
  // Moss flecks
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = 'rgba(84,104,62,0.28)';
    ctx.beginPath();
    ctx.arc(Math.random() * s, Math.random() * s, 4 + Math.random() * 10, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeNaturalGrass() {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s; c.height = s;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5c6e46';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 28000; i++) {
    const r = 74 + Math.floor(Math.random() * 44);
    const g = 92 + Math.floor(Math.random() * 42);
    const b = 52 + Math.floor(Math.random() * 32);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(Math.random() * s, Math.random() * s, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
  for (let i = 0; i < 36; i++) {
    const x = Math.random() * s, y = Math.random() * s, rad = 35 + Math.random() * 65;
    const grad = ctx.createRadialGradient(x, y, 4, x, y, rad);
    grad.addColorStop(0, 'rgba(138,148,96,0.18)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace; tex.repeat.set(34, 34); tex.anisotropy = 4;
  return tex;
}

function makeBoostPadTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
  ctx.fillRect(16, 0, 224, 512);
  for (let i = 0; i < 3; i++) {
    const y = 70 + i * 155;
    ctx.strokeStyle = i === 1 ? '#5eead4' : '#38bdf8';
    ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(46, y + 60); ctx.lineTo(128, y - 16); ctx.lineTo(210, y + 60); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeChevronBoardTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1f2937'; ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#facc15'; ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(28, 12); ctx.lineTo(54, 32); ctx.lineTo(28, 52);
  ctx.moveTo(68, 12); ctx.lineTo(94, 32); ctx.lineTo(68, 52);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let cachedLeafTex = null;
function getLeafTexture() {
  if (cachedLeafTex) return cachedLeafTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 42; i++) {
    const a = Math.random() * Math.PI * 2, rad = Math.random() * 38;
    const x = 64 + Math.cos(a) * rad, y = 64 + Math.sin(a) * rad;
    const g = 92 + Math.floor(Math.random() * 58);
    ctx.fillStyle = `rgb(${Math.floor(g * 0.62)},${g},${Math.floor(g * 0.44)})`;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.random() * Math.PI);
    ctx.beginPath(); ctx.ellipse(0, 0, 13 + Math.random() * 8, 7 + Math.random() * 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedLeafTex = tex;
  return tex;
}

let cachedAO = null;
function getAOTex() {
  if (!cachedAO) cachedAO = createSoftRadialTexture('rgba(10,12,16,0.6)', 'rgba(0,0,0,0)');
  return cachedAO;
}

let cachedRockMat = null;
function getRockMat() {
  if (!cachedRockMat) {
    const tex = makeRockTexture();
    cachedRockMat = new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: tex,
      bumpScale: 0.22,
      roughness: 0.94,
      metalness: 0.03,
    });
  }
  return cachedRockMat;
}

function makeTexturedBoulder(scale = 1) {
  const geo = new THREE.IcosahedronGeometry(1.15, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    const n = 0.78 + Math.sin(vx * 2.8 + vz * 2.1) * 0.14 + Math.cos(vy * 3.1 + vx * 1.4) * 0.1;
    pos.setXYZ(i, vx * n * 1.25, vy * n * 0.75, vz * n * 1.05);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, getRockMat());
  m.castShadow = true; m.receiveShadow = true;
  m.scale.setScalar(scale);
  return m;
}

function makeLeafyTree(scale = 1) {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({ color: '#5b4738', roughness: 0.94 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.36, 3.6, 7), barkMat);
  trunk.position.y = 1.8; trunk.castShadow = true;
  group.add(trunk);

  for (let b = 0; b < 3; b++) {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.9, 5), barkMat);
    const ang = (b / 3) * Math.PI * 2 + Math.random() * 0.5;
    br.position.set(Math.cos(ang) * 0.45, 3.1, Math.sin(ang) * 0.45);
    br.rotation.z = -Math.cos(ang) * 0.55; br.rotation.x = Math.sin(ang) * 0.55;
    group.add(br);
  }

  const leafMat = new THREE.MeshStandardMaterial({
    map: getLeafTexture(), alphaTest: 0.38, side: THREE.DoubleSide,
    roughness: 0.85, metalness: 0.02, emissive: '#35481f', emissiveIntensity: 0.16,
  });
  for (const [cx, cy, cz, sz] of [[0, 4.7, 0, 4.2], [1.1, 4.0, 0.6, 3.2], [-1.0, 4.2, -0.5, 3.3], [0.2, 5.7, -0.3, 2.9]]) {
    for (let p = 0; p < 3; p++) {
      const card = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz * 0.92), leafMat);
      card.position.set(cx, cy, cz);
      card.rotation.y = (p / 3) * Math.PI + Math.random() * 0.4;
      card.rotation.x = (Math.random() - 0.5) * 0.45;
      card.castShadow = true;
      group.add(card);
    }
  }
  const ao = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 5.6),
    new THREE.MeshBasicMaterial({ map: getAOTex(), transparent: true, opacity: 0.48, depthWrite: false })
  );
  ao.rotation.x = -Math.PI / 2; ao.position.y = 0.05;
  group.add(ao);
  group.scale.setScalar(scale);
  return group;
}

// Realistic rocky cliffside tunnel / gufa (hollow arch — ZERO road blocking!)
function makeRealisticCaveTunnel(roadWidth, length = 36) {
  const tunnel = new THREE.Group();
  const hw = roadWidth / 2;
  const radius = hw + 2.4;
  const rockMat = getRockMat();
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#45484f', roughness: 0.92, side: THREE.DoubleSide });
  const portalMat = new THREE.MeshStandardMaterial({ color: '#78736a', roughness: 0.9, metalness: 0.04 });

  // Inner curved concrete tunnel vault (open front & back!)
  const archGeo = new THREE.CylinderGeometry(radius, radius, length, 24, 1, true, 0, Math.PI);
  const arch = new THREE.Mesh(archGeo, concreteMat);
  arch.rotation.z = Math.PI / 2;
  arch.rotation.y = Math.PI / 2;
  arch.position.y = 0.0;
  tunnel.add(arch);

  // Heavy masonry stone portals at both ends
  for (const ez of [-length / 2, length / 2]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.4, 1.35, 10, 24, Math.PI), portalMat);
    ring.position.set(0, 0.2, ez);
    ring.castShadow = true; ring.receiveShadow = true;
    tunnel.add(ring);

    // Side rock buttresses strictly OUTSIDE the arch radius (clear roadway!)
    for (const sx of [-1, 1]) {
      const b1 = makeTexturedBoulder(4.2);
      b1.position.set(sx * (radius + 4.8), 2.8, ez);
      tunnel.add(b1);
      const b2 = makeTexturedBoulder(3.4);
      b2.position.set(sx * (radius + 7.2), 1.4, ez + (ez < 0 ? 4 : -4));
      tunnel.add(b2);
    }
  }

  // Sculpted rocky ridge sitting STRICTLY ABOVE the vault ceiling (never inside!)
  const ridgeCount = 6;
  for (let i = 0; i < ridgeCount; i++) {
    const rz = -length / 2 + (i + 0.5) * (length / ridgeCount);
    const cap = makeTexturedBoulder(4.8);
    cap.scale.set(radius * 0.42, 2.2, 2.8);
    cap.position.set((Math.random() - 0.5) * 2.5, radius + 2.6, rz);
    tunnel.add(cap);
    for (const sx of [-1, 1]) {
      const flank = makeTexturedBoulder(4.5);
      flank.scale.set(3.2, 3.6, 3.6);
      flank.position.set(sx * (radius + 5.6), 4.2, rz);
      tunnel.add(flank);
    }
  }

  // Warm sodium ceiling lights inside the tunnel
  const lampMat = new THREE.MeshStandardMaterial({ color: '#fff3cc', emissive: '#ffbe6b', emissiveIntensity: 3.6 });
  for (let i = 0; i < 4; i++) {
    const lz = -length / 2 + (i + 0.5) * (length / 4);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 0.55), lampMat);
    strip.position.set(0, radius - 0.45, lz);
    tunnel.add(strip);
  }
  const innerLight = new THREE.PointLight('#ffcb88', 35, 38, 1.4);
  innerLight.position.set(0, radius - 2.0, 0);
  tunnel.add(innerLight);

  return tunnel;
}

function makeMountainRidgeRing() {
  const group = new THREE.Group();
  const ridgeMat = new THREE.MeshStandardMaterial({ color: '#6b7068', roughness: 0.94, vertexColors: true });
  const innerR = 380, outerR = 620, segs = 96;
  const pos = [], col = [], idx = [];
  const cBase = new THREE.Color('#647250');
  const cRock = new THREE.Color('#7f7a72');
  const cPeak = new THREE.Color('#aaa8a0');

  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const hMid = 36 + Math.sin(a * 5) * 18 + Math.sin(a * 11 + 1.2) * 12 + Math.cos(a * 19) * 6;
    const x0 = 95 + Math.cos(a) * innerR, z0 = -160 + Math.sin(a) * innerR;
    const x1 = 95 + Math.cos(a) * (innerR + 115), z1 = -160 + Math.sin(a) * (innerR + 115);
    const x2 = 95 + Math.cos(a) * outerR, z2 = -160 + Math.sin(a) * outerR;
    pos.push(x0, -1, z0, x1, hMid, z1, x2, 8, z2);
    const topC = hMid > 48 ? cPeak : cRock;
    col.push(cBase.r, cBase.g, cBase.b, topC.r, topC.g, topC.b, cBase.r, cBase.g, cBase.b);
    if (i < segs) {
      const k = i * 3;
      idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  group.add(new THREE.Mesh(geo, ridgeMat));
  return group;
}

export function mount(canvas, hooks) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, canvas.width / canvas.height, 0.2, 1200);

  const CAMERAS = ['Chase', 'Close', 'Hood', 'Aerial'];
  let levelIdx = 0;
  let camIdx = 0;

  const hemi = new THREE.HemisphereLight('#dceaff', '#5d6649', 0.85);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#fff6e8', 2.35);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10; sun.shadow.camera.far = 260;
  sun.shadow.camera.left = -65; sun.shadow.camera.right = 65;
  sun.shadow.camera.top = 65; sun.shadow.camera.bottom = -65;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun); scene.add(sun.target);

  let hdriTex = null;
  new RGBELoader().load('./assets/day_sky_1k.hdr', (tex) => {
    if (!alive) { tex.dispose(); return; }
    tex.mapping = THREE.EquirectangularReflectionMapping;
    hdriTex = tex;
    scene.background = tex;
    scene.environment = tex;
    renderer.toneMappingExposure = LEVELS[levelIdx].exposure;
  });
  scene.background = new THREE.Color('#b6cce0');

  const asphalt = makeRealisticAsphalt();
  const grassTex = makeNaturalGrass();
  const boostTex = makeBoostPadTexture();
  const chevronTex = makeChevronBoardTexture();
  const smokeTex = createSoftRadialTexture('rgba(236,240,245,0.9)', 'rgba(236,240,245,0)');
  const dirtTex = createSoftRadialTexture('rgba(168,144,108,0.85)', 'rgba(168,144,108,0)');

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(2000, 2000),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.96, metalness: 0.0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(95, -0.18, -160);
  ground.receiveShadow = true;
  scene.add(ground);
  scene.add(makeMountainRidgeRing());

  const trackGroup = new THREE.Group();
  scene.add(trackGroup);
  let curve = null, trackLength = 1000, boostPads = [], minimapPoints = [], flags = [], trackSamples = [];

  // Check if any (x,z) prop collides with ANY part of the curved road (zero road overlaps!)
  function isClearOfRoad(x, z, clearance) {
    const c2 = clearance * clearance;
    for (let i = 0; i < trackSamples.length; i++) {
      const s = trackSamples[i];
      const dx = x - s.x, dz = z - s.z;
      if (dx * dx + dz * dz < c2) return false;
    }
    return true;
  }

  function buildTrack(lvl) {
    while (trackGroup.children.length) {
      const ch = trackGroup.children[0];
      trackGroup.remove(ch);
      if (ch.geometry) ch.geometry.dispose();
    }
    boostPads = []; flags = []; trackSamples = []; minimapPoints = [];

    const pts = lvl.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    curve = new THREE.CatmullRomCurve3(pts, lvl.closed, 'catmullrom', 0.42);
    trackLength = curve.getLength();

    const segs = 340;
    const hw = lvl.roadWidth / 2;
    const up = new THREE.Vector3(0, 1, 0);
    const tangent = new THREE.Vector3();
    const right = new THREE.Vector3();

    const pos = [], uv = [], idx = [];
    const curbPosL = [], curbPosR = [], curbColL = [], curbColR = [], curbIdx = [];
    const runPosL = [], runPosR = [], runIdx = [];
    const cRed = new THREE.Color('#c81d25');
    const cWhite = new THREE.Color('#eef1f4');

    for (let i = 0; i <= segs; i++) {
      const u = lvl.closed ? (i / segs) % 1 : i / segs;
      const p = curve.getPointAt(u);
      curve.getTangentAt(u, tangent).normalize();
      right.crossVectors(tangent, up).normalize();

      if (i % 4 === 0 && (lvl.closed ? i < segs : i <= segs)) {
        minimapPoints.push({ x: p.x, z: p.z });
        trackSamples.push({ u, x: p.x, z: p.z, tx: tangent.x, tz: tangent.z });
      }

      const lx = p.x - right.x * hw, lz = p.z - right.z * hw;
      const rx = p.x + right.x * hw, rz = p.z + right.z * hw;
      // Distinct Y layers -> ZERO Z-fighting!
      pos.push(lx, 0.04, lz, rx, 0.04, rz);
      uv.push(0, u * (trackLength / 24), 1, u * (trackLength / 24));

      const cw = 0.9;
      curbPosL.push(lx - right.x * cw, 0.11, lz - right.z * cw, lx, 0.055, lz);
      curbPosR.push(rx, 0.055, rz, rx + right.x * cw, 0.11, rz + right.z * cw);
      const col = Math.floor(i / 2) % 2 === 0 ? cRed : cWhite;
      curbColL.push(col.r, col.g, col.b, col.r, col.g, col.b);
      curbColR.push(col.r, col.g, col.b, col.r, col.g, col.b);

      const rw = 2.8;
      runPosL.push(lx - right.x * (cw + rw), 0.0, lz - right.z * (cw + rw), lx - right.x * cw, 0.015, lz - right.z * cw);
      runPosR.push(rx + right.x * cw, 0.015, rz + right.z * cw, rx + right.x * (cw + rw), 0.0, rz + right.z * (cw + rw));

      if (i < segs) {
        const a = i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        curbIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        runIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }

    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    rGeo.setIndex(idx); rGeo.computeVertexNormals();
    const roadMesh = new THREE.Mesh(rGeo, new THREE.MeshStandardMaterial({
      map: asphalt.map, normalMap: asphalt.normalMap, normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.78, metalness: 0.08, side: THREE.DoubleSide,
    }));
    roadMesh.receiveShadow = true;
    trackGroup.add(roadMesh);

    const runMat = new THREE.MeshStandardMaterial({ color: '#9c978d', roughness: 0.96, side: THREE.DoubleSide });
    for (const rp of [runPosL, runPosR]) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
      g.setIndex(runIdx); g.computeVertexNormals();
      const rm = new THREE.Mesh(g, runMat); rm.receiveShadow = true;
      trackGroup.add(rm);
    }

    for (const [cp, cc] of [[curbPosL, curbColL], [curbPosR, curbColR]]) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
      g.setIndex(curbIdx); g.computeVertexNormals();
      const cm = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }));
      cm.receiveShadow = true;
      trackGroup.add(cm);
    }

    // Start gantry + Checkered line
    const sp = curve.getPointAt(0);
    const st = curve.getTangentAt(0).normalize();
    const steel = new THREE.MeshStandardMaterial({ color: '#2b3038', metalness: 0.78, roughness: 0.3 });

    const gantry = new THREE.Group();
    gantry.position.set(sp.x, 0, sp.z);
    gantry.rotation.y = Math.atan2(st.x, st.z);
    for (const sx of [-1, 1]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.9, 9.6, 0.9), steel);
      pil.position.set(sx * (hw + 1.8), 4.8, 0); pil.castShadow = true;
      gantry.add(pil);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(lvl.roadWidth + 4.8, 1.9, 0.9), new THREE.MeshStandardMaterial({ color: '#1b2028', metalness: 0.6, roughness: 0.35 }));
    header.position.set(0, 8.8, 0); header.castShadow = true;
    gantry.add(header);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(lvl.roadWidth + 4.8, 0.25, 0.96), new THREE.MeshStandardMaterial({ color: '#c81d25', roughness: 0.4 }));
    stripe.position.set(0, 7.95, 0); gantry.add(stripe);

    const cc = document.createElement('canvas'); cc.width = 256; cc.height = 64;
    const cctx = cc.getContext('2d');
    for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) {
      cctx.fillStyle = (x + y) % 2 === 0 ? '#f4f6f8' : '#1b1f26';
      cctx.fillRect(x * 16, y * 16, 16, 16);
    }
    const checkMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(lvl.roadWidth, 3.6),
      new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(cc), roughness: 0.7 })
    );
    checkMesh.rotation.x = -Math.PI / 2; checkMesh.position.y = 0.07;
    gantry.add(checkMesh);
    trackGroup.add(gantry);

    // Finish gantry for Sprint map!
    if (!lvl.closed) {
      const fp = curve.getPointAt(0.985);
      const ft = curve.getTangentAt(0.985).normalize();
      const fg = gantry.clone();
      fg.position.set(fp.x, 0, fp.z);
      fg.rotation.y = Math.atan2(ft.x, ft.z);
      trackGroup.add(fg);
    }

    // Grandstand beside start straight
    const sr = new THREE.Vector3().crossVectors(st, up).normalize();
    const standPos = new THREE.Vector3(sp.x - sr.x * (hw + 12), 0, sp.z - sr.z * (hw + 12));
    if (isClearOfRoad(standPos.x, standPos.z, hw + 5)) {
      const stand = new THREE.Group();
      const concrete = new THREE.MeshStandardMaterial({ color: '#cfc9be', roughness: 0.88 });
      const roofMat = new THREE.MeshStandardMaterial({ color: '#374151', metalness: 0.65, roughness: 0.35 });
      for (let row = 0; row < 4; row++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(38, 1.3, 2.2), concrete);
        step.position.set(0, 0.65 + row * 1.15, row * 2.1); step.castShadow = true; step.receiveShadow = true;
        stand.add(step);
      }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(40, 0.45, 11), roofMat);
      roof.position.set(0, 8.6, 3.2); roof.castShadow = true;
      stand.add(roof);
      stand.position.copy(standPos);
      stand.rotation.y = Math.atan2(-sr.x, -sr.z);
      trackGroup.add(stand);
    }

    // Grounded Chevron Boost Pads
    const padMat = new THREE.MeshBasicMaterial({ map: boostTex, transparent: true, opacity: 0.92, depthWrite: false });
    for (let i = 0; i < 6; i++) {
      const u = (i + 0.35) / 6;
      const laneOff = (i % 2 === 0 ? -1 : 1) * (hw * 0.38);
      const bp = curve.getPointAt(u);
      const bt = curve.getTangentAt(u).normalize();
      const br = new THREE.Vector3().crossVectors(bt, up).normalize();
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 9.5), padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.rotation.z = -Math.atan2(bt.x, bt.z) + Math.PI;
      pad.position.set(bp.x + br.x * laneOff, 0.075, bp.z + br.z * laneOff);
      trackGroup.add(pad);
      boostPads.push({ pos: pad.position, cd: 0 });
    }

    // Realistic hollow rocky cave/tunnel (gufa) on straighter back section
    const tunU = 0.5;
    const tp0 = curve.getPointAt(tunU);
    const tt0 = curve.getTangentAt(tunU).normalize();
    const tunnel = makeRealisticCaveTunnel(lvl.roadWidth, 34);
    tunnel.position.set(tp0.x, 0, tp0.z);
    tunnel.rotation.y = Math.atan2(tt0.x, tt0.z);
    trackGroup.add(tunnel);

    // Tire barriers, chevron boards, flags, lamps & trees — ALL checked with isClearOfRoad!
    const tireDark = new THREE.MeshStandardMaterial({ color: '#20232a', roughness: 0.9 });
    const tireWhite = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.85 });
    const flagColors = ['#c81d25', '#1d4ed8', '#eab308', '#f8fafc'];
    const boardMat = new THREE.MeshStandardMaterial({ map: chevronTex, roughness: 0.5 });

    for (let i = 0; i < 105; i++) {
      const u = lvl.closed ? i / 105 : i / 104;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u).normalize();
      const r = new THREE.Vector3().crossVectors(t, up).normalize();
      const nextT = curve.getTangentAt(lvl.closed ? (u + 0.025) % 1 : Math.min(1, u + 0.025)).normalize();
      const turn = t.clone().cross(nextT).y;
      const nearTunnel = Math.abs(u - tunU) < 0.06;

      if (!nearTunnel && Math.abs(turn) > 0.09) {
        const outerSide = turn > 0 ? 1 : -1;
        const bx = p.x + r.x * outerSide * (hw + 3.2);
        const bz = p.z + r.z * outerSide * (hw + 3.2);
        if (isClearOfRoad(bx, bz, hw + 1.8)) {
          for (let st = 0; st < 2; st++) {
            const stack = new THREE.Mesh(
              new THREE.CylinderGeometry(0.65, 0.65, 1.25, 10),
              (i + st) % 2 === 0 ? tireDark : tireWhite
            );
            stack.position.set(bx + t.x * st * 1.4, 0.62, bz + t.z * st * 1.4);
            stack.castShadow = true;
            trackGroup.add(stack);
          }
          if (i % 2 === 0) {
            const board = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.2, 0.14), boardMat);
            board.position.set(p.x + r.x * outerSide * (hw + 4.8), 1.9, p.z + r.z * outerSide * (hw + 4.8));
            board.lookAt(p.x, 1.9, p.z);
            trackGroup.add(board);
          }
        }
      }

      if (!nearTunnel) {
        for (const sx of [-1, 1]) {
          const dist = hw + 10.5 + Math.random() * 24;
          const tx = p.x + r.x * sx * dist;
          const tz = p.z + r.z * sx * dist;
          if (isClearOfRoad(tx, tz, hw + 5.5)) {
            const tree = makeLeafyTree(0.9 + Math.random() * 0.72);
            tree.position.set(tx, 0, tz);
            trackGroup.add(tree);
          }
          if (Math.random() < 0.35) {
            const rx = p.x + r.x * sx * (hw + 6.5 + Math.random() * 9);
            const rz = p.z + r.z * sx * (hw + 6.5 + Math.random() * 9);
            if (isClearOfRoad(rx, rz, hw + 4.5)) {
              const rock = makeTexturedBoulder(0.85 + Math.random() * 1.15);
              rock.position.set(rx, 0.45, rz);
              trackGroup.add(rock);
            }
          }
        }
      }

      if (!nearTunnel && i % 9 === 0) {
        const sx = (i / 9) % 2 === 0 ? 1 : -1;
        const fx = p.x + r.x * sx * (hw + 3.8);
        const fz = p.z + r.z * sx * (hw + 3.8);
        if (isClearOfRoad(fx, fz, hw + 2.2)) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 6.2, 6), steel);
          pole.position.set(fx, 3.1, fz);
          trackGroup.add(pole);
          const fMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(2.2, 1.15),
            new THREE.MeshStandardMaterial({ color: flagColors[(i / 9) % flagColors.length], side: THREE.DoubleSide, roughness: 0.7 })
          );
          fMesh.position.set(fx + 1.1, 5.5, fz);
          trackGroup.add(fMesh);
          flags.push(fMesh);
        }
      }
    }

    scene.fog = new THREE.FogExp2(lvl.fogColor, lvl.fogDensity);
    sun.color.set(lvl.sunColor);
    sun.intensity = lvl.sunInt;
    renderer.toneMappingExposure = lvl.exposure;
  }

  // Racers with VISIBLE STEERABLE FRONT WHEEL PIVOTS!
  const racers = [];
  let glbTemplate = null;

  function makeCarVisual(colorHex, isPlayer = false) {
    if (glbTemplate) {
      const clone = glbTemplate.clone(true);
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: colorHex, metalness: 0.9, roughness: 0.16,
        clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.45,
      });
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: '#0e1624', metalness: 0.92, roughness: 0.06, clearcoat: 1.0, transparent: true, opacity: 0.85,
      });

      const wheels = [];
      const frontPivots = [];
      const frontTargets = [];

      clone.traverse((child) => {
        if (!child.isMesh) return;
        child.castShadow = true; child.receiveShadow = true;
        const n = (child.name || '').toLowerCase();
        if (n === 'body') child.material = bodyMat;
        else if (n === 'glass') child.material = glassMat;
        if (['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].some((w) => n.includes(w))) {
          wheels.push(child);
          if (n.includes('wheel_fl') || n.includes('wheel_fr')) frontTargets.push(child);
        }
      });

      // Wrap front wheels in Y-rotation steering pivots so turning visibly turns the tires!
      for (const fw of frontTargets) {
        if (!fw.parent) continue;
        const pivot = new THREE.Group();
        pivot.position.copy(fw.position);
        fw.parent.add(pivot);
        fw.position.set(0, 0, 0);
        pivot.add(fw);
        frontPivots.push(pivot);
      }

      const wrap = new THREE.Group();
      wrap.add(clone);
      const ao = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 5.6),
        new THREE.MeshBasicMaterial({ map: getAOTex(), transparent: true, opacity: 0.65, depthWrite: false })
      );
      ao.rotation.x = -Math.PI / 2; ao.position.y = 0.055;
      wrap.add(ao);

      const flames = [];
      if (isPlayer) {
        const beam = new THREE.SpotLight('#fff4d6', 20, 72, Math.PI / 5.5, 0.5, 1.0);
        beam.position.set(0, 1.0, -2.0);
        beam.target.position.set(0, 0.1, -38);
        wrap.add(beam); wrap.add(beam.target);

        for (const sx of [-0.42, 0.42]) {
          const f = new THREE.Mesh(
            new THREE.ConeGeometry(0.14, 1.0, 10),
            new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
          );
          f.rotation.x = Math.PI / 2; f.position.set(sx, 0.36, 2.55);
          wrap.add(f); flames.push(f);
        }
      }
      return { group: wrap, wheels, frontPivots, flames };
    }
    const built = createDetailedCar({ color: colorHex, type: 'coupe', isPlayer });
    return { group: built.group, wheels: built.wheels, frontPivots: built.wheels.slice(0, 2), flames: built.flames || [] };
  }

  function initRacers() {
    for (const r of racers) scene.remove(r.visual.group);
    racers.length = 0;
    const lvl = LEVELS[levelIdx];
    const startUp = new THREE.Vector3(0, 1, 0);
    const startTan = curve.getTangentAt(0).normalize();
    const startRight = new THREE.Vector3().crossVectors(startTan, startUp).normalize();
    const startYaw = Math.atan2(-startTan.x, -startTan.z);

    for (let i = 0; i < 6; i++) {
      const isPlayer = i === 0;
      const visual = makeCarVisual(CAR_COLORS[i].hex, isPlayer);
      scene.add(visual.group);
      const startU = lvl.closed ? (isPlayer ? 0.992 : 0.995 + (i % 3) * 0.004) : (isPlayer ? 0.008 : 0.018 + (i % 3) * 0.008);
      const sp = curve.getPointAt(((startU % 1) + 1) % 1);
      const laneOff = isPlayer ? -3.0 : ((i % 3) - 1) * 4.4;
      racers.push({
        id: i, name: isPlayer ? 'YOU' : CAR_COLORS[i].name, isPlayer, color: CAR_COLORS[i].hex, visual,
        x: sp.x + startRight.x * laneOff, z: sp.z + startRight.z * laneOff,
        heading: startYaw, vx: 0, vz: 0, steerAngle: 0,
        u: startU, lap: 0, progress: lvl.closed ? (-0.008 + i * 0.001) : startU,
        laneOff, targetLane: laneOff, speed: 0, energy: 100, driftAngle: 0, offroad: false,
        aiBase: isPlayer ? 1 : lvl.aiPace[i - 1],
      });
    }
    positionAllRacers(0);
  }

  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('./js/vendor/draco/');
  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);
  gltfLoader.load('./models/ferrari.glb', (gltf) => {
    glbTemplate = gltf.scene;
    if (!alive) return;
    for (const r of racers) {
      scene.remove(r.visual.group);
      r.visual = makeCarVisual(r.color, r.isPlayer);
      scene.add(r.visual.group);
    }
    positionAllRacers(0);
  });

  // Volumetric tire smoke / off-road dust + collision sparks
  const smokePool = [], sparkPool = [];
  function spawnSmoke(x, y, z, isDirt = false) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: isDirt ? dirtTex : smokeTex,
      transparent: true,
      opacity: isDirt ? 0.5 : 0.58,
      depthWrite: false,
    }));
    sp.position.set(x, y, z);
    sp.scale.set(0.85, 0.85, 1);
    scene.add(sp);
    smokePool.push({ sprite: sp, life: 0.72, maxLife: 0.72 });
  }
  function spawnSparks(x, y, z, color = '#ffd166', count = 10) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.45), new THREE.MeshBasicMaterial({ color }));
      m.position.set(x, y, z); scene.add(m);
      sparkPool.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 14, vy: 3 + Math.random() * 8, vz: (Math.random() - 0.5) * 14,
        life: 0.35 + Math.random() * 0.2,
      });
    }
  }

  // Clean telemetry HUD
  const hud = document.createElement('div');
  hud.style.cssText = `
    position:absolute; inset:14px 14px auto 14px; display:flex; justify-content:space-between;
    align-items:flex-start; pointer-events:none; font-family:Outfit, sans-serif; z-index:4; gap:12px;
  `;
  hud.innerHTML = `
    <div style="display:flex;gap:10px;align-items:flex-start;">
      <div style="background:rgba(12,15,22,0.74);backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,0.16);border-radius:12px;padding:10px 16px;min-width:170px;color:#fff;">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:14px;">
          <div id="crPos" style="font-size:28px;font-weight:800;line-height:1;">1<span style="font-size:13px;color:#cbd5e1;">/6</span></div>
          <div id="crLap" style="font-size:12px;font-weight:700;letter-spacing:0.08em;color:#e2e8f0;">LAP 1/2</div>
        </div>
        <div id="crSpeed" style="margin-top:5px;font-size:22px;font-weight:800;color:#fff;">0 <span style="font-size:11px;color:#94a3b8;">km/h</span></div>
        <div style="margin-top:6px;height:6px;background:rgba(255,255,255,0.15);border-radius:999px;overflow:hidden;">
          <div id="crEnergy" style="height:100%;width:100%;background:linear-gradient(90deg,#38bdf8,#10b981);"></div>
        </div>
        <div id="crTime" style="margin-top:5px;font-size:10px;color:#cbd5e1;font-weight:600;letter-spacing:0.06em;">TIME 00.0s</div>
      </div>
      <canvas id="crMinimap" width="118" height="118" style="background:rgba(12,15,22,0.7);border:1px solid rgba(255,255,255,0.16);border-radius:12px;"></canvas>
    </div>
    <div style="display:flex;gap:6px;pointer-events:auto;flex-wrap:wrap;justify-content:flex-end;">
      <button id="crLvlBtn" style="background:rgba(12,15,22,0.76);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.22);color:#fff;border-radius:8px;padding:7px 12px;font-size:11px;font-weight:700;cursor:pointer;">L1: Hairpin Valley (N)</button>
      <button id="crCamBtn" style="background:rgba(12,15,22,0.76);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.22);color:#fff;border-radius:8px;padding:7px 12px;font-size:11px;font-weight:700;cursor:pointer;">Chase (C)</button>
    </div>
  `;
  canvas.parentElement?.appendChild(hud);

  const crPos = hud.querySelector('#crPos');
  const crLap = hud.querySelector('#crLap');
  const crSpeed = hud.querySelector('#crSpeed');
  const crEnergy = hud.querySelector('#crEnergy');
  const crTime = hud.querySelector('#crTime');
  const crLvlBtn = hud.querySelector('#crLvlBtn');
  const crCamBtn = hud.querySelector('#crCamBtn');
  const minimap = hud.querySelector('#crMinimap');
  const mctx = minimap.getContext('2d');

  function syncHudPills() {
    crLvlBtn.textContent = `L${levelIdx + 1}: ${LEVELS[levelIdx].name} (N)`;
    crCamBtn.textContent = `${CAMERAS[camIdx]} (C)`;
  }

  function switchLevel(idx) {
    levelIdx = (idx + LEVELS.length) % LEVELS.length;
    buildTrack(LEVELS[levelIdx]);
    initRacers();
    syncHudPills();
    raceTime = 0; raceFinished = false;
    hooks.onScore(0);
  }
  crLvlBtn.onclick = () => { hooks.sfx.click(); switchLevel(levelIdx + 1); };
  crCamBtn.onclick = () => { camIdx = (camIdx + 1) % CAMERAS.length; hooks.sfx.click(); syncHudPills(); };

  const keys = { left: false, right: false, gas: false, brake: false, drift: false, boost: false };
  let alive = true, started = false, raceFinished = false, raf = null, lastTs = 0, smokeTimer = 0, raceTime = 0, camShake = 0;
  const upVec = new THREE.Vector3(0, 1, 0);
  const tmpTan = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();

  function positionAllRacers(dt) {
    for (const r of racers) {
      if (r.isPlayer) {
        r.visual.group.position.set(r.x, 0.04, r.z);
        r.visual.group.rotation.y = r.heading + r.driftAngle;
        // Visually turn front steering pivots left/right!
        for (const pv of r.visual.frontPivots) {
          pv.rotation.y = r.steerAngle;
        }
      } else {
        const uu = ((r.u % 1) + 1) % 1;
        const p = curve.getPointAt(uu);
        curve.getTangentAt(uu, tmpTan).normalize();
        tmpRight.crossVectors(tmpTan, upVec).normalize();
        r.x = p.x + tmpRight.x * r.laneOff;
        r.z = p.z + tmpRight.z * r.laneOff;
        r.visual.group.position.set(r.x, 0.04, r.z);
        r.visual.group.rotation.y = Math.atan2(-tmpTan.x, -tmpTan.z);
      }
      if (dt > 0) {
        const wRot = r.speed * dt * 0.9;
        for (const w of r.visual.wheels) w.rotation.x -= wRot;
      }
    }
  }

  function getStandings() {
    return [...racers].sort((a, b) => b.progress - a.progress);
  }

  function drawMinimap() {
    const mw = minimap.width, mh = minimap.height;
    mctx.clearRect(0, 0, mw, mh);
    if (!minimapPoints.length) return;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of minimapPoints) {
      if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z; if (p.z > maxZ) maxZ = p.z;
    }
    const pad = 16;
    const scale = Math.min((mw - pad * 2) / (maxX - minX || 1), (mh - pad * 2) / (maxZ - minZ || 1));
    const tx = (x) => pad + (x - minX) * scale;
    const ty = (z) => pad + (z - minZ) * scale;

    mctx.strokeStyle = 'rgba(255,255,255,0.34)';
    mctx.lineWidth = 4;
    mctx.beginPath();
    minimapPoints.forEach((p, idx) => (idx === 0 ? mctx.moveTo(tx(p.x), ty(p.z)) : mctx.lineTo(tx(p.x), ty(p.z))));
    if (LEVELS[levelIdx].closed) mctx.closePath();
    mctx.stroke();

    mctx.fillStyle = '#10f0b8';
    mctx.fillRect(tx(minimapPoints[0].x) - 3.5, ty(minimapPoints[0].z) - 3.5, 7, 7);
    if (!LEVELS[levelIdx].closed) {
      const last = minimapPoints[minimapPoints.length - 1];
      mctx.fillStyle = '#ff6b4a';
      mctx.fillRect(tx(last.x) - 4, ty(last.z) - 4, 8, 8);
    }

    for (const r of [...racers].reverse()) {
      mctx.fillStyle = r.isPlayer ? '#facc15' : r.color;
      mctx.beginPath();
      mctx.arc(tx(r.x), ty(r.z), r.isPlayer ? 4.8 : 3.0, 0, Math.PI * 2);
      mctx.fill();
    }
  }

  function findClosestTrackSample(px, pz) {
    let best = trackSamples[0], bestD2 = Infinity;
    for (let i = 0; i < trackSamples.length; i++) {
      const s = trackSamples[i];
      const dx = px - s.x, dz = pz - s.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) { bestD2 = d2; best = s; }
    }
    return { sample: best, dist: Math.sqrt(bestD2) };
  }

  function updateCamera(player, dt) {
    const fx = -Math.sin(player.heading);
    const fz = -Math.cos(player.heading);
    const p = player.visual.group.position;
    const boosting = keys.boost && player.energy > 0 && player.speed > 14;
    const targetFov = boosting ? 74 : camIdx === 2 ? 68 : 56 + Math.min(10, Math.abs(player.speed) * 0.12);
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
    camera.updateProjectionMatrix();

    camShake = Math.max(0, camShake - dt * 3.5);
    const sx = (Math.random() - 0.5) * camShake * 0.35;
    const sy = (Math.random() - 0.5) * camShake * 0.25;

    if (camIdx === 0) {
      camera.position.lerp(new THREE.Vector3(p.x - fx * 9.8 + sx, p.y + 3.8 + sy, p.z - fz * 9.8), Math.min(1, dt * 7.5));
      camera.lookAt(p.x + fx * 16, p.y + 1.15, p.z + fz * 16);
    } else if (camIdx === 1) {
      camera.position.lerp(new THREE.Vector3(p.x - fx * 6.2 + sx, p.y + 2.2 + sy, p.z - fz * 6.2), Math.min(1, dt * 10));
      camera.lookAt(p.x + fx * 20, p.y + 1.0, p.z + fz * 20);
    } else if (camIdx === 2) {
      camera.position.set(p.x + fx * 0.35 + sx, p.y + 1.32 + sy, p.z + fz * 0.35);
      camera.lookAt(p.x + fx * 38, p.y + 0.95, p.z + fz * 38);
    } else {
      camera.position.lerp(new THREE.Vector3(p.x - fx * 20, p.y + 26, p.z - fz * 20), Math.min(1, dt * 4.5));
      camera.lookAt(p.x, p.y, p.z);
    }
    sun.position.set(p.x + LEVELS[levelIdx].sunPos[0] * 0.4, Math.max(46, LEVELS[levelIdx].sunPos[1] * 0.6), p.z + LEVELS[levelIdx].sunPos[2] * 0.4);
    sun.target.position.set(p.x, 0, p.z);
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    renderer.setSize(rect.width, rect.height, false);
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
  }

  function step(dt) {
    const player = racers[0];
    const lvl = LEVELS[levelIdx];
    const now = performance.now() * 0.005;
    flags.forEach((f, i) => { f.rotation.y = Math.sin(now + i) * 0.28; });

    if (!started || raceFinished) {
      positionAllRacers(0);
      updateCamera(player, dt);
      drawMinimap();
      return;
    }

    raceTime += dt;
    const boosting = keys.boost && player.energy > 0;
    const gas = keys.gas || boosting;
    const maxSpeed = player.offroad && lvl.mode !== 'freeroam' ? 44 : boosting ? 94 : 68;
    if (gas) player.speed += (boosting ? 46 : 30) * dt;
    else if (keys.brake) player.speed -= (player.speed > 4 ? 48 : 24) * dt;
    else player.speed *= Math.pow(0.45, dt);
    if (player.offroad && lvl.mode !== 'freeroam') player.speed *= Math.pow(0.7, dt);
    player.speed = Math.max(-18, Math.min(maxSpeed, player.speed));

    if (boosting) player.energy = Math.max(0, player.energy - 30 * dt);
    else player.energy = Math.min(100, player.energy + 4 * dt);

    player.visual.flames.forEach((f) => {
      f.material.opacity = boosting ? 0.75 + Math.random() * 0.22 : 0;
      f.scale.set(1, boosting ? 0.85 + Math.random() * 0.6 : 0.1, 1);
    });

    // TRUE FREE-WORLD STEERING — W goes dead straight!
    const steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const targetSteerAngle = -steer * 0.48; // ~28° real wheel turn!
    player.steerAngle += (targetSteerAngle - player.steerAngle) * Math.min(1, dt * 12);

    const speedNorm = Math.min(1, Math.abs(player.speed) / 22);
    const reverseSign = player.speed >= -0.5 ? 1 : -1;
    player.heading -= steer * (keys.drift ? 2.85 : 2.15) * speedNorm * reverseSign * dt;

    const fx = -Math.sin(player.heading);
    const fz = -Math.cos(player.heading);
    const rx = Math.cos(player.heading);
    const rz = -Math.sin(player.heading);
    const grip = keys.drift ? 2.3 : (player.offroad ? 5.0 : 9.6);
    player.vx += (fx * player.speed - player.vx) * Math.min(1, dt * grip);
    player.vz += (fz * player.speed - player.vz) * Math.min(1, dt * grip);
    player.x += player.vx * dt;
    player.z += player.vz * dt;

    const targetDrift = steer * (keys.drift ? -0.34 : -0.09);
    player.driftAngle += (targetDrift - player.driftAngle) * Math.min(1, dt * 8);
    if (keys.drift && Math.abs(steer) > 0 && player.speed > 24) {
      player.energy = Math.min(100, player.energy + 22 * dt);
    }

    const closest = findClosestTrackSample(player.x, player.z);
    player.offroad = closest.dist > lvl.roadWidth * 0.58;
    const prevU = player.u;
    player.u = closest.sample.u;

    if (lvl.mode === 'circuit') {
      if (prevU > 0.82 && player.u < 0.18 && raceTime > 6) {
        player.lap++;
        hooks.sfx.flip();
        if (player.lap >= lvl.laps) {
          raceFinished = true;
          const pos = getStandings().findIndex((r) => r.isPlayer) + 1;
          hooks.sfx.win();
          hooks.onWin({
            score: Math.max(200, (7 - pos) * 500 + Math.floor(1500 / Math.max(1, raceTime / 10))),
            title: pos === 1 ? `1st Place — ${lvl.name}` : `Finished P${pos} / 6`,
            text: `${lvl.laps} laps in ${raceTime.toFixed(1)}s • Press N for next map!`,
          });
        }
      }
      player.progress = player.lap + player.u;
    } else if (lvl.mode === 'sprint') {
      player.progress = Math.max(player.progress, player.u);
      if (player.u >= 0.96 && raceTime > 4) {
        raceFinished = true;
        const pos = getStandings().findIndex((r) => r.isPlayer) + 1;
        hooks.sfx.win();
        hooks.onWin({
          score: Math.max(300, (7 - pos) * 550 + Math.floor(1600 / Math.max(1, raceTime / 10))),
          title: pos === 1 ? `Sprint Winner — ${lvl.name}` : `Finished P${pos} / 6`,
          text: `Point-to-point sprint in ${raceTime.toFixed(1)}s • Press N for Free Roam!`,
        });
      }
    } else {
      player.progress = player.u;
    }

    // AI Rivals
    for (let i = 1; i < racers.length; i++) {
      const r = racers[i];
      const gap = lvl.mode === 'freeroam' ? 0 : (player.progress - r.progress);
      const targetSpd = 64 * r.aiBase + Math.max(-7, Math.min(9, gap * 24));
      r.speed += (targetSpd - r.speed) * Math.min(1, dt * 2.2);
      r.u += (r.speed * dt) / trackLength;
      if (lvl.closed) {
        if (r.u >= 1) { r.u -= 1; if (raceTime > 5) r.lap++; }
        r.progress = r.lap + r.u;
      } else {
        r.u = Math.min(0.99, r.u);
        r.progress = r.u;
      }
      if (Math.random() < dt * 0.45) r.targetLane = (Math.random() - 0.5) * (lvl.roadWidth - 5.2);
      r.laneOff += (r.targetLane - r.laneOff) * Math.min(1, dt * 1.4);

      const dx = player.x - r.x, dz = player.z - r.z;
      const dPos = Math.hypot(dx, dz);
      if (dPos < 3.1 && dPos > 0.01) {
        const nx = dx / dPos, nz = dz / dPos;
        player.x += nx * 0.65; player.z += nz * 0.65;
        player.vx += nx * 8; player.vz += nz * 8;
        player.speed *= 0.92;
        camShake = 0.6;
        hooks.sfx.hit();
        spawnSparks((player.x + r.x) / 2, 0.7, (player.z + r.z) / 2, '#ffd166', 8);
      }
    }

    // Boost Pads
    for (const bp of boostPads) {
      if (bp.cd > 0) { bp.cd -= dt; continue; }
      if (player.visual.group.position.distanceTo(bp.pos) < 4.5) {
        bp.cd = 2.0;
        player.energy = Math.min(100, player.energy + 45);
        player.speed = Math.min(94, player.speed + 18);
        camShake = 0.35;
        hooks.sfx.boost();
      }
    }

    // Dual REAR-WHEEL volumetric smoke (asphalt) & dirt dust (off-road)!
    smokeTimer -= dt;
    const isSliding = keys.drift && Math.abs(steer) > 0 && player.speed > 20;
    const isHardBraking = keys.brake && player.speed > 28;
    const isDustyOffroad = player.offroad && Math.abs(player.speed) > 12;
    if (smokeTimer <= 0 && (isSliding || isHardBraking || boosting || isDustyOffroad)) {
      smokeTimer = isSliding ? 0.032 : 0.055;
      const rearDist = -1.65;
      for (const side of [-0.95, 0.95]) {
        const wx = player.x + fx * rearDist + rx * side;
        const wz = player.z + fz * rearDist + rz * side;
        spawnSmoke(wx, 0.34, wz, isDustyOffroad && !isSliding);
      }
      if (boosting) spawnSparks(player.x + fx * -2.2, 0.36, player.z + fz * -2.2, '#38bdf8', 2);
    }

    for (let i = smokePool.length - 1; i >= 0; i--) {
      const sp = smokePool[i];
      sp.life -= dt;
      sp.sprite.position.y += dt * 1.45;
      const ratio = Math.max(0, sp.life / sp.maxLife);
      sp.sprite.material.opacity = ratio * 0.56;
      const sc = 0.75 + (1 - ratio) * 3.2;
      sp.sprite.scale.set(sc, sc, 1);
      if (sp.life <= 0) { scene.remove(sp.sprite); sp.sprite.material.dispose(); smokePool.splice(i, 1); }
    }
    for (let i = sparkPool.length - 1; i >= 0; i--) {
      const sp = sparkPool[i];
      sp.life -= dt;
      sp.mesh.position.x += sp.vx * dt; sp.mesh.position.y += sp.vy * dt; sp.mesh.position.z += sp.vz * dt;
      sp.vy -= 22 * dt;
      if (sp.life <= 0) { scene.remove(sp.mesh); sp.mesh.geometry.dispose(); sp.mesh.material.dispose(); sparkPool.splice(i, 1); }
    }

    positionAllRacers(dt);
    updateCamera(player, dt);
    drawMinimap();

    const pos = getStandings().findIndex((r) => r.isPlayer) + 1;
    crPos.innerHTML = lvl.mode === 'freeroam' ? 'FREE' : `${pos}<span style="font-size:13px;color:#cbd5e1;">/6</span>`;
    crLap.textContent = lvl.mode === 'freeroam'
      ? 'OPEN WORLD'
      : lvl.mode === 'sprint'
        ? `${Math.min(100, Math.floor(player.progress * 100))}%`
        : `LAP ${Math.min(lvl.laps, player.lap + 1)}/${lvl.laps}`;
    crSpeed.innerHTML = `${Math.round(Math.abs(player.speed) * 3.2)} <span style="font-size:11px;color:#94a3b8;">km/h</span>`;
    crEnergy.style.width = `${player.energy}%`;
    crTime.textContent = `${player.offroad ? 'OFF-ROAD • ' : ''}TIME ${raceTime.toFixed(1)}s`;
    hooks.onScore(Math.floor(player.progress * 1000));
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
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
    if (k === 'arrowleft' || k === 'a') keys.left = down;
    if (k === 'arrowright' || k === 'd') keys.right = down;
    if (k === 'arrowup' || k === 'w') keys.gas = down;
    if (k === 'arrowdown' || k === 's') keys.brake = down;
    if (k === 'shift') keys.drift = down;
    if (k === ' ') keys.boost = down;
    if (down && k === 'c') { camIdx = (camIdx + 1) % CAMERAS.length; hooks.sfx.click(); syncHudPills(); }
    if (down && k === 'n') { hooks.sfx.click(); switchLevel(levelIdx + 1); }
  }

  const downHandler = (e) => onKey(e, true);
  const upHandler = (e) => onKey(e, false);
  window.addEventListener('keydown', downHandler);
  window.addEventListener('keyup', upHandler);
  window.addEventListener('resize', resize);

  switchLevel(0);
  resize();
  renderer.render(scene, camera);
  hooks.showStartOverlay('True free-world steering, 4 non-oval maps, steerable Ferrari wheels, rocky cave tunnel & dual rear tire smoke! N = Next Map');
  raf = requestAnimationFrame(loop);

  return {
    touchButtons: [
      { label: '←', action: 'left', side: 'left' },
      { label: '→', action: 'right', side: 'left' },
      { label: 'GAS', action: 'gas', side: 'right' },
      { label: 'DRIFT', action: 'drift', side: 'right' },
      { label: 'BOOST', action: 'boost', side: 'right' },
    ],
    setTouchInput(action, pressed) { keys[action] = pressed; },
    start() { started = true; lastTs = performance.now(); },
    restart() { raceTime = 0; raceFinished = false; initRacers(); started = true; lastTs = performance.now(); },
    destroy() {
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      hud.remove();
      window.removeEventListener('keydown', downHandler);
      window.removeEventListener('keyup', upHandler);
      window.removeEventListener('resize', resize);
      if (hdriTex) hdriTex.dispose();
      renderer.dispose();
    },
  };
}
