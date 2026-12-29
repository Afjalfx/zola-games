// PeakDrift 3D — Realistic Three.js off-road hill climber with dynamic sunlight,
// pine/oak forest ridges, sculpted terrain, working suspension feel & 3 camera angles!

import * as THREE from '../vendor/three.module.min.js';
import {
  createSkyDome,
  buildEnvMap,
  createSoftRadialTexture,
  createGrassTexture,
  createRealisticTree,
  createRealisticRock,
  createGodRayMaterial,
} from './threeHelpers.js';

export function mount(canvas, hooks) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, canvas.width / canvas.height, 0.2, 650);

  const TIMES = ['golden', 'day', 'night'];
  const TIME_LABELS = { golden: 'Golden Sun', day: 'Daylight', night: 'Night' };
  const CAMERAS = ['Side 3/4', 'Chase', 'Wide'];
  let timeIdx = 0;
  let camIdx = 0;

  let skyObj = null;
  let envRT = null;
  const godRayMat = createGodRayMaterial('#ffcb80', 0.13);
  const dustTex = createSoftRadialTexture('rgba(214,178,136,0.75)', 'rgba(214,178,136,0)');
  const dustPool = [];
  let dustTimer = 0;

  // Volumetric god rays hanging diagonally across the valley
  const raysGroup = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(14, 48), godRayMat);
    ray.position.set(i * 22 - 20, 14, -14 - (i % 2) * 8);
    ray.rotation.z = 0.55;
    raysGroup.add(ray);
  }
  scene.add(raysGroup);

  const hemi = new THREE.HemisphereLight('#ffd9b0', '#3d3629', 0.95);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#ffc884', 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 220;
  sun.shadow.camera.left = -48;
  sun.shadow.camera.right = 48;
  sun.shadow.camera.top = 48;
  sun.shadow.camera.bottom = -48;
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  scene.add(sun.target);

  function terrainH(x) {
    if (x < 12) return 0;
    const d = (x - 12) / 60;
    const diff = Math.min(1.6, 0.78 + d * 0.14);
    return (
      Math.sin(x * 0.082) * 3.1 * diff
      + Math.sin(x * 0.19 + 1.2) * 1.45 * diff
      + Math.cos(x * 0.34) * 0.45
    );
  }

  function terrainSlope(x) {
    return Math.atan2(terrainH(x + 0.6) - terrainH(x - 0.6), 1.2);
  }

  // Build dirt trail texture
  function makeDirtTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6c4d34';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 12000; i++) {
      const shade = 75 + Math.floor(Math.random() * 60);
      ctx.fillStyle = `rgb(${shade + 22},${shade},${shade - 22})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const grassTex = createGrassTexture('meadow');
  const dirtTex = makeDirtTexture();

  // Dynamic terrain chunks recycled ahead of the rover
  const CHUNK_LEN = 220;
  const SEG_X = 110;
  const roadMat = new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 0.94, metalness: 0.02 });
  const valleyMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95, metalness: 0.02 });
  const trackMesh = new THREE.Mesh(new THREE.BufferGeometry(), roadMat);
  trackMesh.receiveShadow = true;
  trackMesh.castShadow = false;
  scene.add(trackMesh);

  const valleyMesh = new THREE.Mesh(new THREE.BufferGeometry(), valleyMat);
  valleyMesh.receiveShadow = true;
  scene.add(valleyMesh);

  let builtFromX = -9999;

  function rebuildTerrain(centerX) {
    const startX = Math.floor(centerX / 12) * 12 - 52;
    if (Math.abs(startX - builtFromX) < 12) return;
    builtFromX = startX;

    // 1. Dirt driving ribbon (z: -3.2 .. +3.2)
    const rPos = [];
    const rUv = [];
    const rIdx = [];
    for (let i = 0; i <= SEG_X; i++) {
      const x = startX + (i / SEG_X) * CHUNK_LEN;
      const y = terrainH(x);
      rPos.push(x, y, -3.2, x, y, 3.2);
      rUv.push(x * 0.16, 0, x * 0.16, 1);
      if (i < SEG_X) {
        const a = i * 2;
        rIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
    rGeo.setIndex(rIdx);
    rGeo.computeVertexNormals();
    trackMesh.geometry.dispose();
    trackMesh.geometry = rGeo;

    // 2. Wide sunlit grassy valley flanks (z: -48..-3.2 & 3.2..28)
    const vPos = [];
    const vUv = [];
    const vIdx = [];
    const zSlices = [-46, -24, -10, -3.2, 3.2, 11, 26];
    const zOffsetY = [10, 4.2, 1.3, -0.05, -0.05, -0.7, -3.8];
    const cols = zSlices.length;
    for (let i = 0; i <= SEG_X; i++) {
      const x = startX + (i / SEG_X) * CHUNK_LEN;
      const base = terrainH(x);
      for (let j = 0; j < cols; j++) {
        const extra = (j < 2 || j > 4) ? Math.sin(x * 0.06 + j * 1.9) * 2.2 : 0;
        vPos.push(x, base + zOffsetY[j] + extra, zSlices[j]);
        vUv.push(x * 0.06, zSlices[j] * 0.06);
      }
      if (i < SEG_X) {
        for (let j = 0; j < cols - 1; j++) {
          if (j === 3) continue; // skip track middle
          const a = i * cols + j;
          const b = a + 1;
          const c = (i + 1) * cols + j;
          const d = c + 1;
          vIdx.push(a, b, c, b, d, c);
        }
      }
    }
    const vGeo = new THREE.BufferGeometry();
    vGeo.setAttribute('position', new THREE.Float32BufferAttribute(vPos, 3));
    vGeo.setAttribute('uv', new THREE.Float32BufferAttribute(vUv, 2));
    vGeo.setIndex(vIdx);
    vGeo.computeVertexNormals();
    valleyMesh.geometry.dispose();
    valleyMesh.geometry = vGeo;
  }

  // Detailed 3D Off-road Dune Rover
  function buildRover() {
    const rover = new THREE.Group();
    const paint = new THREE.MeshPhysicalMaterial({
      color: '#ff5d38',
      metalness: 0.45,
      roughness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: '#1e2430', metalness: 0.65, roughness: 0.45 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: '#101828', metalness: 0.85, roughness: 0.08, clearcoat: 1.0 });
    const tireMat = new THREE.MeshStandardMaterial({ color: '#14171c', roughness: 0.94 });
    const rimMat = new THREE.MeshStandardMaterial({ color: '#f5b041', metalness: 0.8, roughness: 0.25 });

    // Chassis body
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.72, 2.05), paint);
    body.position.y = 1.05;
    body.castShadow = true;
    body.receiveShadow = true;
    rover.add(body);

    // Cabin / roll-cage hood
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.68, 1.75), paint);
    cab.position.set(-0.2, 1.68, 0);
    cab.castShadow = true;
    rover.add(cab);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.5, 1.56), glassMat);
    glass.position.set(-0.2, 1.66, 0);
    rover.add(glass);

    // Roof light bar
    const lbar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 1.3), new THREE.MeshStandardMaterial({
      color: '#fff6cc', emissive: '#ffeb99', emissiveIntensity: 2.2,
    }));
    lbar.position.set(0.72, 2.08, 0);
    rover.add(lbar);

    // Front bumper & spare wheel
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 2.12), frameMat);
    bumper.position.set(1.98, 0.88, 0);
    bumper.castShadow = true;
    rover.add(bumper);

    const headlight = new THREE.SpotLight('#fff0c4', 10, 42, Math.PI / 5.5, 0.55, 1.1);
    headlight.position.set(1.95, 1.2, 0);
    headlight.target.position.set(22, 0.1, 0);
    rover.add(headlight);
    rover.add(headlight.target);

    // 4 chunky off-road wheels with suspension arms
    const wheels = [];
    for (const [wx, wz] of [[-1.35, 1.12], [-1.35, -1.12], [1.35, 1.12], [1.35, -1.12]]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.58, 0.16), frameMat);
      strut.position.set(wx, 0.8, wz * 0.78);
      rover.add(strut);

      const wg = new THREE.Group();
      wg.position.set(wx, 0.58, wz);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.48, 20), tireMat);
      tire.rotation.x = Math.PI / 2;
      tire.castShadow = true;
      wg.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 10), rimMat);
      rim.rotation.x = Math.PI / 2;
      wg.add(rim);
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.52), frameMat);
      wg.add(spoke);
      rover.add(wg);
      wheels.push(wg);
    }

    return { group: rover, wheels, headlight };
  }

  const rover = buildRover();
  scene.add(rover.group);

  // Scenery, coins & fuel arrays
  let trees = [];
  let coins = [];
  let fuels = [];
  let nextTreeX = -20;
  let nextItemX = 16;

  // Distant alpine mountains
  const mtGroup = new THREE.Group();
  const mtMat = new THREE.MeshStandardMaterial({ color: '#4c5b6e', roughness: 0.94 });
  const snowMat = new THREE.MeshStandardMaterial({ color: '#eef2f7', roughness: 0.82 });
  for (let i = 0; i < 14; i++) {
    const h = 36 + Math.random() * 52;
    const r = 42 + Math.random() * 34;
    const mt = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mtMat);
    mt.position.set(-120 + i * 38, h * 0.42 - 8, -95 - Math.random() * 75);
    mtGroup.add(mt);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.34, h * 0.34, 7), snowMat);
    cap.position.y = h * 0.34;
    mt.add(cap);
  }
  scene.add(mtGroup);

  function applyTime() {
    const t = TIMES[timeIdx];
    if (skyObj) scene.remove(skyObj.dome);
    skyObj = createSkyDome(t);
    scene.add(skyObj.dome);

    if (envRT) envRT.dispose();
    envRT = buildEnvMap(renderer, t);
    scene.environment = envRT.texture;

    const p = skyObj.palette;
    scene.fog = new THREE.FogExp2(p.fog, p.fogDensity);
    hemi.color.set(p.hemiSky);
    hemi.groundColor.set(p.hemiGround);
    hemi.intensity = p.hemiInt;
    sun.color.set(p.sunColor);
    sun.intensity = p.sunInt;
    godRayMat.color.set(p.rayColor);
    godRayMat.opacity = p.rayOpacity;
    rover.headlight.intensity = t === 'night' ? 48 : t === 'golden' ? 14 : 0;
  }

  const coinGeo = new THREE.CylinderGeometry(0.65, 0.65, 0.2, 16);
  const coinMat = new THREE.MeshStandardMaterial({
    color: '#ffd166', emissive: '#f59e0b', emissiveIntensity: 0.45, metalness: 0.85, roughness: 0.2,
  });
  const fuelGeo = new THREE.BoxGeometry(0.95, 1.25, 0.65);
  const fuelMat = new THREE.MeshStandardMaterial({
    color: '#10f0b8', emissive: '#06b692', emissiveIntensity: 0.7, metalness: 0.3, roughness: 0.25,
  });

  function spawnWorld(upToX) {
    while (nextTreeX < upToX) {
      // Keep ALL tall trees behind the track (negative Z) so the Side 3/4 camera is NEVER blocked!
      for (const layer of [0, 1, 2]) {
        const z = layer === 0
          ? -5.8 - Math.random() * 6.5
          : layer === 1
            ? -13 - Math.random() * 10
            : -24 - Math.random() * 16;
        const kind = Math.random() < 0.56 ? 'pine' : 'oak';
        const tree = createRealisticTree(kind, 0.78 + Math.random() * 0.58 + layer * 0.14);
        const yOff = z < -10 ? 1.3 + Math.abs(z + 10) * 0.19 : 0.25;
        tree.position.set(nextTreeX + Math.random() * 5, terrainH(nextTreeX) + yOff, z);
        scene.add(tree);
        trees.push(tree);
      }
      if (Math.random() < 0.65) {
        const rock = createRealisticRock(0.65 + Math.random() * 0.85);
        rock.position.set(nextTreeX + Math.random() * 4, terrainH(nextTreeX) + 0.15, -4.6 - Math.random() * 4.5);
        scene.add(rock);
        trees.push(rock);
      }
      nextTreeX += 8 + Math.random() * 6;
    }

    while (nextItemX < upToX) {
      // Coin cluster
      const count = 3 + Math.floor(Math.random() * 2);
      for (let i = 0; i < count; i++) {
        const cx = nextItemX + i * 2.8;
        const m = new THREE.Mesh(coinGeo, coinMat);
        m.rotation.x = Math.PI / 2;
        m.position.set(cx, terrainH(cx) + 1.8, 0);
        m.castShadow = true;
        scene.add(m);
        coins.push({ mesh: m, x: cx, taken: false });
      }
      // Fuel can
      if (Math.random() < 0.8 || fuels.length === 0 || nextItemX - fuels[fuels.length - 1].x > 38) {
        const fx = nextItemX + 13;
        const fm = new THREE.Mesh(fuelGeo, fuelMat);
        fm.position.set(fx, terrainH(fx) + 1.75, 0);
        fm.castShadow = true;
        scene.add(fm);
        fuels.push({ mesh: fm, x: fx, taken: false });
      }
      nextItemX += 24 + Math.random() * 12;
    }
  }

  // HUD overlay
  const hud = document.createElement('div');
  hud.style.cssText = `
    position:absolute; top:14px; left:14px; right:14px; display:flex; justify-content:space-between;
    align-items:flex-start; pointer-events:none; font-family:Outfit, sans-serif; z-index:4; gap:10px;
  `;
  hud.innerHTML = `
    <div style="background:rgba(8,10,16,0.68);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,0.14);border-radius:14px;padding:10px 14px;min-width:190px;color:#fff;">
      <div style="display:flex;align-items:center;gap:8px;font-size:10px;font-weight:700;letter-spacing:0.1em;color:#cbd5e1;">
        <span>FUEL</span>
        <div style="flex:1;height:8px;background:rgba(255,255,255,0.12);border-radius:999px;overflow:hidden;">
          <div id="pdFuelBar" style="height:100%;width:100%;background:#10f0b8;"></div>
        </div>
      </div>
      <div id="pdStats" style="margin-top:6px;font-size:14px;font-weight:700;">0m • 0 coins • 0 flips</div>
    </div>
    <div style="display:flex;gap:6px;pointer-events:auto;flex-wrap:wrap;justify-content:flex-end;">
      <button id="pdCamBtn" style="background:rgba(8,10,16,0.72);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.18);color:#fff;border-radius:999px;padding:7px 12px;font-size:11px;font-weight:700;cursor:pointer;">Cam: Side 3/4 (C)</button>
      <button id="pdTimeBtn" style="background:rgba(8,10,16,0.72);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.18);color:#ffd99a;border-radius:999px;padding:7px 12px;font-size:11px;font-weight:700;cursor:pointer;">Golden Sun (L)</button>
    </div>
  `;
  canvas.parentElement?.appendChild(hud);
  const pdFuelBar = hud.querySelector('#pdFuelBar');
  const pdStats = hud.querySelector('#pdStats');
  const pdCamBtn = hud.querySelector('#pdCamBtn');
  const pdTimeBtn = hud.querySelector('#pdTimeBtn');

  function syncPills() {
    pdCamBtn.textContent = `Cam: ${CAMERAS[camIdx]} (C)`;
    pdTimeBtn.textContent = `${TIME_LABELS[TIMES[timeIdx]]} (L)`;
  }
  pdCamBtn.onclick = () => { camIdx = (camIdx + 1) % CAMERAS.length; hooks.sfx.click(); syncPills(); };
  pdTimeBtn.onclick = () => { timeIdx = (timeIdx + 1) % TIMES.length; applyTime(); hooks.sfx.click(); syncPills(); };

  // Physics state
  const keys = { gas: false, brake: false, hop: false };
  let alive = true;
  let started = false;
  let ended = false;
  let raf = null;
  let lastTs = 0;

  let x = 2, y = 2, vx = 0, vy = 0, angle = 0, angVel = 0;
  let hopCd = 0;
  let fuel = 100;
  let maxDist = 0, bonus = 0, coinCount = 0, flips = 0;
  let wasAir = false, airSpin = 0;

  function clearWorld() {
    trees.forEach((t) => scene.remove(t));
    coins.forEach((c) => scene.remove(c.mesh));
    fuels.forEach((f) => scene.remove(f.mesh));
    trees = [];
    coins = [];
    fuels = [];
  }

  function reset() {
    clearWorld();
    x = 2;
    y = terrainH(x) + 0.1;
    vx = 0;
    vy = 0;
    angle = 0;
    angVel = 0;
    hopCd = 0;
    fuel = 100;
    maxDist = 0;
    bonus = 0;
    coinCount = 0;
    flips = 0;
    wasAir = false;
    airSpin = 0;
    ended = false;
    builtFromX = -9999;
    nextTreeX = -26;
    nextItemX = 14;
    rebuildTerrain(x);
    spawnWorld(x + 145);
    hooks.onScore(0);
    syncPills();
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    renderer.setSize(rect.width, rect.height, false);
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
  }

  function updateCam(dt) {
    if (camIdx === 0) {
      // Dynamic Side 3/4 view (shows full 3D forests & sunlit hills!)
      camera.position.x += (x + 5.5 - camera.position.x) * Math.min(1, dt * 6);
      camera.position.y += (y + 5.4 - camera.position.y) * Math.min(1, dt * 5);
      camera.position.z += (17.5 - camera.position.z) * Math.min(1, dt * 5);
      camera.lookAt(x + 5.2, y + 1.4, -1.5);
    } else if (camIdx === 1) {
      // Over-the-shoulder Chase Cam
      camera.position.x += (x - 10.5 - camera.position.x) * Math.min(1, dt * 7);
      camera.position.y += (y + 4.4 - camera.position.y) * Math.min(1, dt * 6);
      camera.position.z += (2.4 - camera.position.z) * Math.min(1, dt * 6);
      camera.lookAt(x + 12, y + 1.5, 0);
    } else {
      // Cinematic Wide Valley
      camera.position.x += (x + 3 - camera.position.x) * Math.min(1, dt * 4);
      camera.position.y += (y + 11.5 - camera.position.y) * Math.min(1, dt * 4);
      camera.position.z += (28 - camera.position.z) * Math.min(1, dt * 4);
      camera.lookAt(x + 6, y + 1, -2);
    }
    mtGroup.position.x = x * 0.85;
    raysGroup.position.x = x - 10;
    sun.position.set(x + 36, y + 34, 24);
    sun.target.position.set(x + 6, y, 0);
  }

  function endRun(title, reason) {
    if (ended) return;
    ended = true;
    hooks.sfx.crash();
    hooks.onGameOver({
      score: maxDist + bonus,
      title,
      text: `${reason} • Distance: ${maxDist}m • Coins: ${coinCount} • Flips: ${flips}`,
    });
  }

  function step(dt) {
    if (!started || ended) {
      updateCam(dt);
      return;
    }

    hopCd = Math.max(0, hopCd - dt);
    const groundY = terrainH(x);
    const slope = terrainSlope(x);
    const distGround = y - groundY;

    fuel = Math.max(0, fuel - ((keys.gas || keys.brake) ? 3.5 : 1.4) * dt);

    if (distGround <= 0.18 && vy <= 1.2) {
      if (wasAir && Math.abs(airSpin) > Math.PI * 1.6) {
        const gained = Math.max(1, Math.round(Math.abs(airSpin) / (Math.PI * 1.85)));
        flips += gained;
        bonus += gained * 100;
        hooks.sfx.flip();
      }
      wasAir = false;
      airSpin = 0;

      const norm = Math.atan2(Math.sin(angle - slope), Math.cos(angle - slope));
      if (Math.abs(norm) > 2.05) {
        endRun('Rover Flipped!', 'Landed upside down on the ridge');
        return;
      }

      y = groundY;
      vy = 0;
      if (fuel > 0) {
        const accel = keys.gas ? 24 : keys.brake ? -16 : 0;
        vx += accel * Math.cos(slope) * dt;
      }
      vx -= Math.sin(slope) * 18 * dt;
      vx *= Math.pow(0.42, dt);
      vx = Math.max(-10, Math.min(28, vx));
      angle += (slope - angle) * Math.min(1, dt * 11);
      angVel = 0;

      if (keys.hop && hopCd <= 0 && fuel > 0) {
        vy = 14.5;
        hopCd = 0.7;
        fuel = Math.max(0, fuel - 3);
        hooks.sfx.boost();
      }
    } else {
      wasAir = true;
      vy -= 26 * dt;
      if (keys.brake) angVel += 8.2 * dt;
      if (keys.gas) angVel -= 8.2 * dt;
      angVel *= Math.pow(0.32, dt);
      const dA = angVel * dt;
      angle += dA;
      airSpin += dA;
    }

    x += vx * dt;
    y += vy * dt;
    if (x < 0) { x = 0; vx = Math.max(0, vx); }

    rover.group.position.set(x, y, 0);
    rover.group.rotation.z = angle;
    for (const w of rover.wheels) w.rotation.z -= vx * dt * 1.4;

    // Volumetric dirt dust puffs behind rear wheels when accelerating on the track
    dustTimer -= dt;
    if (dustTimer <= 0 && distGround <= 0.3 && Math.abs(vx) > 4.5) {
      dustTimer = 0.065;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: dustTex, transparent: true, opacity: 0.44, depthWrite: false,
      }));
      sp.position.set(x - 1.75, y + 0.35, (Math.random() - 0.5) * 1.8);
      sp.scale.set(0.65, 0.65, 1);
      scene.add(sp);
      dustPool.push({ sprite: sp, life: 0.55, maxLife: 0.55, vy: 0.8 + Math.random() * 0.8 });
    }
    for (let i = dustPool.length - 1; i >= 0; i--) {
      const dp = dustPool[i];
      dp.life -= dt;
      dp.sprite.position.y += dp.vy * dt;
      dp.sprite.position.x -= vx * 0.15 * dt;
      const ratio = Math.max(0, dp.life / dp.maxLife);
      dp.sprite.material.opacity = ratio * 0.44;
      const sc = 0.6 + (1 - ratio) * 2.2;
      dp.sprite.scale.set(sc, sc, 1);
      if (dp.life <= 0) {
        scene.remove(dp.sprite);
        dp.sprite.material.dispose();
        dustPool.splice(i, 1);
      }
    }

    rebuildTerrain(x);
    spawnWorld(x + 145);

    const t = performance.now() * 0.004;
    for (const c of coins) {
      if (c.taken) continue;
      c.mesh.rotation.z = t;
      if (Math.hypot(x - c.x, y + 1.1 - c.mesh.position.y) < 2.5) {
        c.taken = true;
        c.mesh.visible = false;
        coinCount++;
        bonus += 5;
        hooks.sfx.coin();
      }
    }
    for (const f of fuels) {
      if (f.taken) continue;
      f.mesh.rotation.y = t * 0.8;
      if (Math.hypot(x - f.x, y + 1.1 - f.mesh.position.y) < 2.7) {
        f.taken = true;
        f.mesh.visible = false;
        fuel = Math.min(100, fuel + 44);
        hooks.sfx.fuel();
      }
    }

    // Prune behind camera
    trees = trees.filter((tr) => {
      if (tr.position.x < x - 65) { scene.remove(tr); return false; }
      return true;
    });

    const dScore = Math.max(0, Math.floor(x - 2));
    if (dScore > maxDist) maxDist = dScore;
    hooks.onScore(maxDist + bonus);

    if (fuel <= 0 && Math.abs(vx) < 0.8) {
      endRun('Out of Fuel', 'Collect glowing mint fuel cans to keep climbing');
    }

    pdFuelBar.style.width = `${fuel}%`;
    pdFuelBar.style.background = fuel < 25 ? '#ff4d6d' : fuel < 50 ? '#ffb347' : '#10f0b8';
    pdStats.textContent = `${maxDist}m • ${coinCount} coins • ${flips} flips`;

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
    const k = e.key.toLowerCase();
    if (['arrowright', 'arrowleft', 'arrowup', ' '].includes(k)) e.preventDefault();
    if (k === 'arrowright' || k === 'd') keys.gas = down;
    if (k === 'arrowleft' || k === 'a') keys.brake = down;
    if (k === ' ' || k === 'w' || k === 'arrowup') keys.hop = down;
    if (down && k === 'c') { camIdx = (camIdx + 1) % CAMERAS.length; hooks.sfx.click(); syncPills(); }
    if (down && k === 'l') { timeIdx = (timeIdx + 1) % TIMES.length; applyTime(); hooks.sfx.click(); syncPills(); }
  }

  const downHandler = (e) => onKey(e, true);
  const upHandler = (e) => onKey(e, false);
  window.addEventListener('keydown', downHandler);
  window.addEventListener('keyup', upHandler);
  window.addEventListener('resize', resize);

  applyTime();
  reset();
  resize();
  renderer.render(scene, camera);
  hooks.showStartOverlay('3D sunlit hill-climbing with real trees, shadows & alpine valleys! C = Camera • L = Day/Sunset/Night');
  raf = requestAnimationFrame(loop);

  return {
    touchButtons: [
      { label: 'Brake', action: 'brake', side: 'left' },
      { label: 'Cam', action: 'cam', side: 'left' },
      { label: 'Hop', action: 'hop', side: 'right' },
      { label: 'Gas', action: 'gas', side: 'right' },
    ],
    setTouchInput(action, pressed) {
      if (action === 'cam') {
        if (pressed) { camIdx = (camIdx + 1) % CAMERAS.length; syncPills(); }
      } else {
        keys[action] = pressed;
      }
    },
    start() {
      started = true;
      lastTs = performance.now();
    },
    restart() {
      reset();
      started = true;
      lastTs = performance.now();
    },
    destroy() {
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      hud.remove();
      window.removeEventListener('keydown', downHandler);
      window.removeEventListener('keyup', upHandler);
      window.removeEventListener('resize', resize);
      if (envRT) envRT.dispose();
      renderer.dispose();
    },
  };
}
