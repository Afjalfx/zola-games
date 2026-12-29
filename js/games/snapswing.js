// SnapSwing — One-tap grapple pendulum physics arcade

export function mount(canvas, hooks) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  let alive = true;
  let started = false;
  let ended = false;
  let holding = false;
  let raf = null;
  let lastTs = 0;

  let player;
  let anchors = [];
  let trail = [];
  let sparks = [];
  let camX = 0;
  let maxDist = 0;
  let attached = null;
  let ropeLen = 150;
  let nextAnchorX = 280;

  function spawnAnchors(upToX) {
    while (nextAnchorX < upToX) {
      anchors.push({
        x: nextAnchorX,
        y: 115 + Math.random() * 145,
        used: false,
      });
      nextAnchorX += 210 + Math.random() * 95;
    }
  }

  function reset() {
    player = { x: 140, y: 270, vx: 320, vy: -140, r: 15 };
    anchors = [{ x: 240, y: 150, used: true }];
    trail = [];
    sparks = [];
    camX = 0;
    maxDist = 0;
    attached = null;
    holding = false;
    ended = false;
    nextAnchorX = 460;
    spawnAnchors(1800);
    hooks.onScore(0);
  }

  function emit(x, y, color = '#10f0b8', count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 60 + Math.random() * 160;
      sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.4 + Math.random() * 0.2 });
    }
  }

  function findBestAnchor() {
    let best = null;
    let bestScore = Infinity;
    for (const a of anchors) {
      const dx = a.x - player.x;
      const dy = a.y - player.y;
      if (dx < -40 || dx > 380) continue;
      const dist = Math.hypot(dx, dy);
      if (dist > 360) continue;
      const score = dist - dx * 0.25;
      if (score < bestScore) {
        bestScore = score;
        best = a;
      }
    }
    return best;
  }

  function step(dt) {
    if (!started || ended) return;

    const gravity = 820;

    if (holding) {
      if (!attached) {
        const target = findBestAnchor();
        if (target) {
          attached = target;
          ropeLen = Math.max(85, Math.min(250, Math.hypot(player.x - target.x, player.y - target.y)));
          if (!target.used) {
            target.used = true;
            hooks.sfx.pop();
            emit(target.x, target.y, '#10f0b8', 8);
          }
        }
      }
    } else if (attached) {
      // Launch boost on release!
      player.vx = Math.max(player.vx * 1.12, 260);
      player.vy -= 55;
      attached = null;
      hooks.sfx.coin();
    }

    player.vy += gravity * dt;

    if (attached) {
      // Pendulum constraint
      const dx = player.x - attached.x;
      const dy = player.y - attached.y;
      const dist = Math.hypot(dx, dy) || 1;
      // Add slight forward pump
      player.vx += 130 * dt;
      player.x += player.vx * dt;
      player.y += player.vy * dt;

      const ndx = player.x - attached.x;
      const ndy = player.y - attached.y;
      const ndist = Math.hypot(ndx, ndy) || 1;
      if (ndist > ropeLen) {
        const nx = ndx / ndist;
        const ny = ndy / ndist;
        player.x = attached.x + nx * ropeLen;
        player.y = attached.y + ny * ropeLen;
        const radial = player.vx * nx + player.vy * ny;
        if (radial > 0) {
          player.vx -= radial * nx;
          player.vy -= radial * ny;
        }
      }
      // Subtle damping prevents infinite orbit
      if (dist < 40) attached = null;
    } else {
      player.x += player.vx * dt;
      player.y += player.vy * dt;
    }

    trail.push({ x: player.x, y: player.y });
    if (trail.length > 26) trail.shift();

    const targetCam = player.x - W * 0.28;
    camX += (targetCam - camX) * Math.min(1, dt * 8);

    spawnAnchors(camX + W + 900);
    anchors = anchors.filter((a) => a.x > camX - 240);

    const distScore = Math.max(0, Math.floor((player.x - 140) / 18));
    if (distScore > maxDist) {
      maxDist = distScore;
      hooks.onScore(maxDist);
    }

    if (player.y > H + 55 || player.y < -140) {
      ended = true;
      hooks.sfx.crash();
      hooks.onGameOver({
        score: maxDist,
        title: player.y > H ? 'Dropped!' : 'Out of Orbit!',
        text: `You swung ${maxDist}m across the neon canyon.`,
      });
    }

    sparks = sparks.filter((s) => {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      return s.life > 0;
    });
  }

  function render() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#04141c');
    bg.addColorStop(0.65, '#072a36');
    bg.addColorStop(1, '#04131a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle vertical synth bars
    ctx.save();
    ctx.translate(-((camX * 0.25) % 120), 0);
    ctx.fillStyle = 'rgba(16, 240, 184, 0.04)';
    for (let x = 0; x < W + 240; x += 120) {
      ctx.fillRect(x, 0, 2, H);
    }
    ctx.restore();

    ctx.save();
    ctx.translate(-camX, 0);

    // Highlight next reachable anchor
    const preview = !attached ? findBestAnchor() : null;

    // Rope
    if (attached) {
      ctx.strokeStyle = '#10f0b8';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#10f0b8';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(attached.x, attached.y);
      ctx.lineTo(player.x, player.y);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // Anchors
    for (const a of anchors) {
      const isActive = attached === a;
      const isPreview = preview === a;
      ctx.strokeStyle = isActive ? '#10f0b8' : isPreview ? '#38bdf8' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = isActive ? 5 : isPreview ? 4 : 3;
      ctx.beginPath();
      ctx.arc(a.x, a.y, isActive ? 16 : isPreview ? 15 : 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = isActive || isPreview ? '#f8fafc' : 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(a.x, a.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Motion trail
    for (let i = 1; i < trail.length; i++) {
      const alpha = (i / trail.length) * 0.55;
      ctx.strokeStyle = `rgba(16, 240, 184, ${alpha})`;
      ctx.lineWidth = (i / trail.length) * 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }

    // Sparks
    for (const s of sparks) {
      ctx.globalAlpha = Math.max(0, s.life * 2);
      ctx.fillStyle = '#10f0b8';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Swinger orb
    ctx.fillStyle = '#f8fafc';
    ctx.shadowColor = '#10f0b8';
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();

    // Danger bottom mist
    const mist = ctx.createLinearGradient(0, H - 70, 0, H);
    mist.addColorStop(0, 'rgba(255, 77, 109, 0)');
    mist.addColorStop(1, 'rgba(255, 77, 109, 0.28)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, H - 70, W, 70);

    // Distance pill
    ctx.fillStyle = 'rgba(8,10,15,0.6)';
    ctx.beginPath();
    ctx.roundRect(18, 18, 140, 46, 12);
    ctx.fill();
    ctx.fillStyle = '#10f0b8';
    ctx.font = '800 22px Outfit, sans-serif';
    ctx.fillText(`${maxDist} m`, 32, 48);
  }

  function loop(ts) {
    if (!alive) return;
    const dt = Math.min(0.033, (ts - (lastTs || ts)) / 1000);
    lastTs = ts;
    step(dt);
    render();
    raf = requestAnimationFrame(loop);
  }

  const downKey = (e) => {
    if (e.key === ' ' || e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
      e.preventDefault();
      holding = true;
    }
  };
  const upKey = (e) => {
    if (e.key === ' ' || e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
      holding = false;
    }
  };
  const downPtr = (e) => {
    if (started && !ended) {
      e.preventDefault();
      holding = true;
    }
  };
  const upPtr = () => { holding = false; };

  window.addEventListener('keydown', downKey);
  window.addEventListener('keyup', upKey);
  canvas.addEventListener('pointerdown', downPtr);
  window.addEventListener('pointerup', upPtr);

  reset();
  render();
  hooks.showStartOverlay('Hold Space or click/touch to grapple, release at the peak to rocket forward!');
  raf = requestAnimationFrame(loop);

  return {
    touchButtons: [{ label: 'HOLD SWING', action: 'hold', side: 'right' }],
    setTouchInput(action, pressed) {
      if (action === 'hold') holding = pressed;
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
      window.removeEventListener('keydown', downKey);
      window.removeEventListener('keyup', upKey);
      canvas.removeEventListener('pointerdown', downPtr);
      window.removeEventListener('pointerup', upPtr);
    },
  };
}
