// Shared procedural PBR textures, dynamic PMREM reflections, clearcoat flake cars,
// translucent sunlit foliage, rocks, volumetric smoke sprites & god rays for Zola 3D.
import * as THREE from '../vendor/three.module.min.js';

export const SKY_PALETTES = {
  day: {
    top: '#1863c2',
    mid: '#6ab4f7',
    horizon: '#dceeff',
    sun: '#fff9df',
    sunPos: new THREE.Vector3(120, 140, -280),
    fog: '#cde5fb',
    fogDensity: 0.0038,
    hemiSky: '#c7e3ff',
    hemiGround: '#4a5a3c',
    hemiInt: 1.05,
    sunColor: '#fff5e0',
    sunInt: 2.5,
    rayColor: '#fff3cf',
    rayOpacity: 0.085,
  },
  golden: {
    top: '#192f5e',
    mid: '#b86862',
    horizon: '#ffd296',
    sun: '#fff1c2',
    sunPos: new THREE.Vector3(145, 58, -260),
    fog: '#efc08f',
    fogDensity: 0.0044,
    hemiSky: '#ffd9b0',
    hemiGround: '#3d3326',
    hemiInt: 0.92,
    sunColor: '#ffc67d',
    sunInt: 3.1,
    rayColor: '#ffcb80',
    rayOpacity: 0.145,
  },
  night: {
    top: '#03060f',
    mid: '#0b142c',
    horizon: '#1c2b52',
    sun: '#c8d8ff',
    sunPos: new THREE.Vector3(-120, 110, -260),
    fog: '#0e1932',
    fogDensity: 0.0056,
    hemiSky: '#3b4e82',
    hemiGround: '#0e1320',
    hemiInt: 0.55,
    sunColor: '#9ab4ff',
    sunInt: 0.9,
    rayColor: '#6d94ff',
    rayOpacity: 0.06,
  },
};

export function createSkyDome(theme = 'golden') {
  const p = SKY_PALETTES[theme] || SKY_PALETTES.golden;
  const geo = new THREE.SphereGeometry(620, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(p.top) },
      uMid: { value: new THREE.Color(p.mid) },
      uHorizon: { value: new THREE.Color(p.horizon) },
      uSunColor: { value: new THREE.Color(p.sun) },
      uSunDir: { value: p.sunPos.clone().normalize() },
      uIsNight: { value: theme === 'night' ? 1.0 : 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uIsNight;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uTop, smoothstep(0.22, 0.85, h));
        float sunAmt = max(dot(dir, uSunDir), 0.0);
        float halo = pow(sunAmt, uIsNight > 0.5 ? 24.0 : 10.0) * (uIsNight > 0.5 ? 0.24 : 0.62);
        float disc = smoothstep(0.9962, 0.9988, sunAmt);
        col += uSunColor * (halo + disc * 1.5);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  return { dome: new THREE.Mesh(geo, mat), palette: p };
}

// Dynamic PMREM environment reflection map (makes clearcoat paint & glass mirror the sky & sun!)
export function buildEnvMap(renderer, theme = 'golden') {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  const { dome, palette } = createSkyDome(theme);
  envScene.add(dome);
  // Add subtle ground bounce plane so lower car panels reflect warm asphalt/meadow
  const gBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 600),
    new THREE.MeshBasicMaterial({ color: palette.hemiGround })
  );
  gBounce.rotation.x = -Math.PI / 2;
  gBounce.position.y = -4;
  envScene.add(gBounce);
  const rt = pmrem.fromScene(envScene, 0.04);
  dome.geometry.dispose();
  dome.material.dispose();
  gBounce.geometry.dispose();
  gBounce.material.dispose();
  pmrem.dispose();
  return rt;
}

// Soft radial texture for volumetric tire smoke, dust, mist & contact AO shadows
export function createSoftRadialTexture(innerColor = 'rgba(255,255,255,0.9)', outerColor = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.55, innerColor.replace(/[\d.]+\)$/, '0.35)'));
  g.addColorStop(1, outerColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Clearcoat metallic flake micro-sparkle normal/bump texture
function createFlakeNormalTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgb(128,128,255)';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 4200; i++) {
    const r = 108 + Math.floor(Math.random() * 40);
    const g = 108 + Math.floor(Math.random() * 40);
    ctx.fillStyle = `rgb(${r},${g},255)`;
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

let cachedFlakeTex = null;
let cachedContactAO = null;

function getContactAOTex() {
  if (!cachedContactAO) {
    cachedContactAO = createSoftRadialTexture('rgba(0,0,0,0.68)', 'rgba(0,0,0,0)');
  }
  return cachedContactAO;
}

// Road textures with parallax-feel bump/normal grain + roughness variation (wet sheen streaks!)
export function createAsphaltTextures() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#282c33';
  ctx.fillRect(0, 0, size, size);

  // Tire wear tracks
  for (let lane = 0; lane < 4; lane++) {
    const cx = (lane + 0.5) * (size / 4);
    const g = ctx.createLinearGradient(cx - 28, 0, cx + 28, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(10,12,16,0.34)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 28, 0, 56, size);
  }

  // Stone aggregate grain
  for (let i = 0; i < 28000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const shade = 24 + Math.floor(Math.random() * 52);
    ctx.fillStyle = `rgb(${shade},${shade + 1},${shade + 3})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Crisp edge lines & dashed lane markers
  ctx.fillStyle = '#eef1f6';
  ctx.fillRect(10, 0, 8, size);
  ctx.fillRect(size - 18, 0, 8, size);
  ctx.fillStyle = 'rgba(246, 248, 252, 0.9)';
  for (let lane = 1; lane < 4; lane++) {
    const lx = lane * (size / 4) - 3;
    ctx.fillRect(lx, 36, 6, 150);
    ctx.fillRect(lx, 292, 6, 150);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.repeat.set(1, 14);
  map.anisotropy = 8;

  // Normal / bump relief texture for sunlit micro-bumps
  const n = document.createElement('canvas');
  n.width = 256;
  n.height = 256;
  const nctx = n.getContext('2d');
  nctx.fillStyle = '#8080ff';
  nctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 18000; i++) {
    const rx = 90 + Math.floor(Math.random() * 76);
    const ry = 90 + Math.floor(Math.random() * 76);
    nctx.fillStyle = `rgb(${rx},${ry},245)`;
    nctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const normalMap = new THREE.CanvasTexture(n);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(4, 30);

  // Roughness map (lower roughness streaks mimic glossy asphalt wear reflecting sunlight)
  const r = document.createElement('canvas');
  r.width = 256;
  r.height = 256;
  const rctx = r.getContext('2d');
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, 256, 256);
  for (let lane = 0; lane < 4; lane++) {
    const cx = (lane + 0.5) * (256 / 4);
    const g = rctx.createLinearGradient(cx - 18, 0, cx + 18, 0);
    g.addColorStop(0, 'rgba(110,110,110,0)');
    g.addColorStop(0.5, 'rgba(65,65,65,0.65)');
    g.addColorStop(1, 'rgba(110,110,110,0)');
    rctx.fillStyle = g;
    rctx.fillRect(cx - 18, 0, 36, 256);
  }
  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, 14);

  return { map, normalMap, roughnessMap };
}

export function createGrassTexture(tint = 'meadow') {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  ctx.fillStyle = tint === 'canyon' ? '#6c5a3f' : '#39572d';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 24000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    if (tint === 'canyon') {
      const r = 85 + Math.floor(Math.random() * 45);
      const g = 70 + Math.floor(Math.random() * 35);
      const b = 42 + Math.floor(Math.random() * 25);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
    } else {
      const r = 38 + Math.floor(Math.random() * 44);
      const g = 68 + Math.floor(Math.random() * 62);
      const b = 26 + Math.floor(Math.random() * 26);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
    }
    ctx.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 4);
  }

  for (let i = 0; i < 45; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const rad = 20 + Math.random() * 50;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, rad);
    grad.addColorStop(0, tint === 'canyon' ? 'rgba(182,142,88,0.18)' : 'rgba(145,188,78,0.2)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(16, 26);
  tex.anisotropy = 4;
  return tex;
}

// Photo-style textured boulder / rock cluster with contact AO shadow
export function createRealisticRock(scale = 1) {
  const g = new THREE.Group();
  const geo = new THREE.DodecahedronGeometry(1.1, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = 0.8 + Math.sin(vx * 3.1 + vz * 2.7) * 0.16 + Math.cos(vy * 3.4) * 0.1;
    pos.setXYZ(i, vx * n * 1.15, vy * n * 0.72, vz * n);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    color: Math.random() < 0.5 ? '#6d6963' : '#585c61',
    roughness: 0.9,
    metalness: 0.05,
  });
  const rock = new THREE.Mesh(geo, mat);
  rock.position.y = 0.45;
  rock.rotation.set(Math.random(), Math.random(), Math.random());
  rock.castShadow = true;
  rock.receiveShadow = true;
  g.add(rock);

  // Subtle AO shadow disc
  const ao = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.MeshBasicMaterial({ map: getContactAOTex(), transparent: true, opacity: 0.55, depthWrite: false })
  );
  ao.rotation.x = -Math.PI / 2;
  ao.position.y = 0.02;
  g.add(ao);

  g.scale.setScalar(scale);
  return g;
}

// Realistic multi-tier trees with subtle leaf-translucency glow + ground AO shadow
export function createRealisticTree(kind = 'pine', scale = 1) {
  const group = new THREE.Group();

  const barkMat = new THREE.MeshStandardMaterial({
    color: kind === 'pine' ? '#4b3222' : '#583d2d',
    roughness: 0.94,
    metalness: 0.02,
  });

  if (kind === 'pine') {
    const trunkH = 3.2;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.4, trunkH, 7), barkMat);
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    const greens = ['#1c4525', '#25562c', '#306935', '#448441', '#5c9d48'];
    for (let i = 0; i < 5; i++) {
      const r = 2.5 - i * 0.42;
      const h = 2.55 - i * 0.25;
      // Top outer branches pick up warm backlit leaf-translucency glow
      const mat = new THREE.MeshStandardMaterial({
        color: greens[i],
        emissive: i >= 3 ? '#4d6b1f' : '#182b12',
        emissiveIntensity: i >= 3 ? 0.34 : 0.14,
        roughness: 0.84,
        metalness: 0.02,
      });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), mat);
      cone.position.y = 2.55 + i * 1.18;
      cone.rotation.y = Math.random() * Math.PI;
      cone.castShadow = true;
      cone.receiveShadow = true;
      group.add(cone);
    }
  } else {
    const trunkH = 3.1;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, trunkH, 8), barkMat);
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    const leafPalette = ['#2c662b', '#3a7a32', '#4c8e3a', '#64a542', '#7cb84b'];
    const puffs = [
      [0, 4.4, 0, 1.88],
      [1.12, 3.85, 0.5, 1.32],
      [-1.08, 3.9, -0.35, 1.35],
      [0.35, 4.1, -1.0, 1.25],
      [-0.35, 3.95, 1.05, 1.2],
      [0.5, 5.28, 0.2, 1.2],
      [-0.4, 5.15, -0.3, 1.12],
    ];
    puffs.forEach(([x, y, z, r], idx) => {
      const mat = new THREE.MeshStandardMaterial({
        color: leafPalette[idx % leafPalette.length],
        emissive: idx >= 4 ? '#6e8c26' : '#1f3612',
        emissiveIntensity: idx >= 4 ? 0.36 : 0.16,
        roughness: 0.8,
        metalness: 0.02,
      });
      const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat);
      mesh.position.set(x, y, z);
      mesh.scale.set(1.06, 0.9 + Math.random() * 0.2, 1.02);
      mesh.rotation.set(Math.random(), Math.random(), Math.random());
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    });
  }

  // Contact AO shadow beneath trunk
  const ao = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 5.6),
    new THREE.MeshBasicMaterial({ map: getContactAOTex(), transparent: true, opacity: 0.55, depthWrite: false })
  );
  ao.rotation.x = -Math.PI / 2;
  ao.position.y = 0.03;
  group.add(ao);

  group.scale.setScalar(scale);
  return group;
}

// Volumetric diagonal sunbeam (god rays) texture & mesh builder
export function createGodRayMaterial(colorHex = '#ffcb80', opacity = 0.14) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(255,255,255,0.65)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);

  // Fade edges horizontally
  const mask = ctx.createLinearGradient(0, 0, 128, 0);
  mask.addColorStop(0, 'rgba(0,0,0,0)');
  mask.addColorStop(0.5, 'rgba(255,255,255,1)');
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, 128, 256);

  const tex = new THREE.CanvasTexture(c);
  return new THREE.MeshBasicMaterial({
    map: tex,
    color: colorHex,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

// Detailed glossy PBR 3D car with clearcoat metallic flake, envMap reflection & AO shadow!
export function createDetailedCar({
  color = '#d93829',
  type = 'coupe',
  isPlayer = false,
} = {}) {
  const car = new THREE.Group();
  if (!cachedFlakeTex) cachedFlakeTex = createFlakeNormalTexture();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.72,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    normalMap: cachedFlakeTex,
    normalScale: new THREE.Vector2(0.08, 0.08),
    envMapIntensity: 1.45,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#11141c', roughness: 0.58, metalness: 0.42 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0c1424',
    metalness: 0.92,
    roughness: 0.05,
    clearcoat: 1.0,
    envMapIntensity: 1.8,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#dfe5ee', metalness: 0.96, roughness: 0.12 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#15171b', roughness: 0.92, metalness: 0.05 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: '#ff3b30', metalness: 0.5, roughness: 0.35 });
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#ff2442',
    emissive: '#ff1f3d',
    emissiveIntensity: isPlayer ? 2.6 : 1.5,
    roughness: 0.18,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: '#fffbe6',
    emissive: '#fff4c2',
    emissiveIntensity: 2.2,
    roughness: 0.14,
  });

  const isSUV = type === 'suv';
  const length = isSUV ? 4.55 : 4.42;
  const width = isSUV ? 2.02 : 1.98;
  const chassisH = isSUV ? 0.84 : 0.58;

  // Ground contact AO shadow directly beneath chassis
  const ao = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 1.35, length + 1.4),
    new THREE.MeshBasicMaterial({ map: getContactAOTex(), transparent: true, opacity: 0.72, depthWrite: false })
  );
  ao.rotation.x = -Math.PI / 2;
  ao.position.y = 0.03;
  car.add(ao);

  // Lower sculpted body & front splitter
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(width, chassisH, length), bodyMat);
  chassis.position.y = isSUV ? 0.78 : 0.6;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  car.add(chassis);

  // Tapered hood bevel (supercar silhouette!)
  if (!isSUV) {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(width * 0.88, 0.14, 1.45), bodyMat);
    hood.position.set(0, 0.88, -1.25);
    hood.rotation.x = 0.09;
    car.add(hood);
  }

  // Side skirts & rear diffuser
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.19, length + 0.12), trimMat);
  skirt.position.y = 0.34;
  skirt.castShadow = true;
  car.add(skirt);

  // Sculpted cabin
  const cabLen = isSUV ? 2.85 : 2.15;
  const cabH = isSUV ? 0.74 : 0.54;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.8, cabH, cabLen), bodyMat);
  cabin.position.set(0, chassis.position.y + chassisH / 2 + cabH / 2 - 0.08, isSUV ? 0.18 : 0.25);
  cabin.castShadow = true;
  car.add(cabin);

  // Mirror-reflective wraparound glass
  const glass = new THREE.Mesh(new THREE.BoxGeometry(width * 0.75, cabH * 0.8, cabLen + 0.07), glassMat);
  glass.position.copy(cabin.position);
  glass.position.y -= 0.02;
  car.add(glass);

  // Painted roof cap
  const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.77, 0.08, cabLen * 0.8), bodyMat);
  roof.position.set(0, cabin.position.y + cabH / 2 - 0.02, cabin.position.z);
  car.add(roof);

  // Side mirrors
  for (const sx of [-1, 1]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.12, 0.18), bodyMat);
    mirror.position.set(sx * (width * 0.52), chassis.position.y + 0.38, -0.55);
    car.add(mirror);
  }

  // Rear wing spoiler
  if (isPlayer || type === 'coupe') {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.07, 0.36), trimMat);
    wing.position.set(0, chassis.position.y + 0.58, length / 2 - 0.22);
    wing.castShadow = true;
    car.add(wing);
    for (const sx of [-0.62, 0.62]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.18), trimMat);
      strut.position.set(sx, chassis.position.y + 0.42, length / 2 - 0.25);
      car.add(strut);
    }
  }

  // Headlights & Taillights
  for (const sx of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.08), headMat);
    hl.position.set(sx, chassis.position.y + 0.08, -length / 2 - 0.02);
    car.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.08), tailMat);
    tl.position.set(sx, chassis.position.y + 0.12, length / 2 + 0.02);
    car.add(tl);
  }
  if (isPlayer) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.055, 0.06), tailMat);
    bar.position.set(0, chassis.position.y + 0.12, length / 2 + 0.03);
    car.add(bar);
  }

  // Exhaust tips + nitro flames + translucent heat haze cones (player)
  const flames = [];
  const hazeCones = [];
  for (const sx of [-0.46, 0.46]) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.24, 12), chromeMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(sx, 0.34, length / 2 + 0.08);
    car.add(ex);

    if (isPlayer) {
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.85, 10),
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      flame.rotation.x = Math.PI / 2;
      flame.position.set(sx, 0.34, length / 2 + 0.56);
      car.add(flame);
      flames.push(flame);

      // Heat haze distortion shimmer cone behind exhaust
      const haze = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 1.45, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: '#ffe4c4',
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      haze.rotation.x = Math.PI / 2;
      haze.position.set(sx, 0.36, length / 2 + 0.95);
      car.add(haze);
      hazeCones.push(haze);
    }
  }

  // 4 alloy wheels with brake calipers
  const wheels = [];
  const wheelR = isSUV ? 0.42 : 0.37;
  const wheelW = 0.3;
  const wheelOffsets = [
    [-width * 0.49, wheelR, -length * 0.31],
    [width * 0.49, wheelR, -length * 0.31],
    [-width * 0.49, wheelR, length * 0.31],
    [width * 0.49, wheelR, length * 0.31],
  ];
  for (const [wx, wy, wz] of wheelOffsets) {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 20), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wg.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.64, wheelR * 0.64, wheelW + 0.02, 12), chromeMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(rim);
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(wheelW + 0.04, wheelR * 1.15, 0.08), trimMat);
    wg.add(spoke);
    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), caliperMat);
    cal.position.set(0, 0.08, -0.08);
    wg.add(cal);
    car.add(wg);
    wheels.push(wg);
  }

  // Player headlights
  const headLights = [];
  if (isPlayer) {
    const beam = new THREE.SpotLight('#fff3cf', 0, 62, Math.PI / 6.2, 0.52, 1.1);
    beam.position.set(0, 1.0, -length / 2 - 0.1);
    beam.target.position.set(0, 0.2, -36);
    car.add(beam);
    car.add(beam.target);
    headLights.push(beam);
  }

  return { group: car, wheels, tailMat, headLights, flames, hazeCones, bodyMat };
}
