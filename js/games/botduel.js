// BotDuel — Local 2-Player / vs-Zola AI bumper sumo arena duel

export function mount(canvas, hooks) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  const keys = {};
  let alive = true;
  let started = false;
  let twoPlayer = false;
  let raf = null;
  let lastTs = 0;

  let p1, p2;
  let ringR = 235;
  let p1Score = 0;
  let p2Score = 0;
  let totalWins = 0;
  let roundBanner = '';
  let bannerTimer = 0;
  let sparks = [];

  function resetRound() {
    ringR = 235;
    p1 = { x: W / 2 - 110, y: H / 2, vx: 0, vy: 0, r: 28, color: '#ff6b4a' };
    p2 = { x: W / 2 + 110, y: H / 2, vx: 0, vy: 0, r: 28, color: '#10f0b8' };
    sparks = [];
  }

  function resetMatch() {
    p1Score = 0;
    p2Score = 0;
    roundBanner = '';
    bannerTimer = 0;
    resetRound();
    hooks.onScore(totalWins);
  }

  function emitSparks(x, y, count = 14) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 90 + Math.random() * 240;
      sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.35 + Math.random() * 0.25 });
    }
  }

  function applyInput(bot, ax, ay, dt) {
    const len = Math.hypot(ax, ay);
    const accel = 760;
    if (len > 0) {
      bot.vx += (ax / len) * accel * dt;
      bot.vy += (ay / len) * accel * dt;
    }
    bot.vx *= Math.pow(0.18, dt);
    bot.vy *= Math.pow(0.18, dt);
    const maxS = 460;
    const sp = Math.hypot(bot.vx, bot.vy);
    if (sp > maxS) {
      bot.vx = (bot.vx / sp) * maxS;
      bot.vy = (bot.vy / sp) * maxS;
    }
    bot.x += bot.vx * dt;
    bot.y += bot.vy * dt;
  }

  function step(dt) {
    if (!started) return;
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0 && (p1Score >= 3 || p2Score >= 3)) return;
      return;
    }

    // Ring shrinks slowly for tension
    ringR = Math.max(125, ringR - 6.5 * dt);

    // P1 input (WASD)
    let ax1 = 0, ay1 = 0;
    if (keys['a']) ax1 -= 1;
    if (keys['d']) ax1 += 1;
    if (keys['w']) ay1 -= 1;
    if (keys['s']) ay1 += 1;
    applyInput(p1, ax1, ay1, dt);

    // P2 input (Arrow keys or smart Zola AI)
    let ax2 = 0, ay2 = 0;
    if (twoPlayer) {
      if (keys['arrowleft']) ax2 -= 1;
      if (keys['arrowright']) ax2 += 1;
      if (keys['arrowup']) ay2 -= 1;
      if (keys['arrowdown']) ay2 += 1;
    } else {
      const distFromCenter = Math.hypot(p2.x - W / 2, p2.y - H / 2);
      if (distFromCenter > ringR - 42) {
        ax2 = W / 2 - p2.x;
        ay2 = H / 2 - p2.y;
      } else {
        ax2 = p1.x - p2.x + Math.sin(performance.now() * 0.004) * 35;
        ay2 = p1.y - p2.y + Math.cos(performance.now() * 0.003) * 35;
      }
    }
    applyInput(p2, ax2, ay2, dt);

    // Elastic bumper collision
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dist = Math.hypot(dx, dy) || 1;
    const minDist = p1.r + p2.r;
    if (dist < minDist) {
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      p1.x -= nx * overlap;
      p1.y -= ny * overlap;
      p2.x += nx * overlap;
      p2.y += ny * overlap;

      const rvx = p2.vx - p1.vx;
      const rvy = p2.vy - p1.vy;
      const velAlongNormal = rvx * nx + rvy * ny;
      if (velAlongNormal < 0) {
        const impulse = -1.65 * velAlongNormal + 115;
        p1.vx -= impulse * nx;
        p1.vy -= impulse * ny;
        p2.vx += impulse * nx;
        p2.vy += impulse * ny;
        emitSparks((p1.x + p2.x) / 2, (p1.y + p2.y) / 2, 14);
        hooks.sfx.hit();
      }
    }

    // Ring-out check
    const p1Out = Math.hypot(p1.x - W / 2, p1.y - H / 2) > ringR + 6;
    const p2Out = Math.hypot(p2.x - W / 2, p2.y - H / 2) > ringR + 6;
    if (p1Out || p2Out) {
      if (p2Out && !p1Out) {
        p1Score++;
        roundBanner = 'CORAL SCORES!';
        hooks.sfx.coin();
      } else if (p1Out && !p2Out) {
        p2Score++;
        roundBanner = twoPlayer ? 'MINT SCORES!' : 'AI SCORES!';
        hooks.sfx.hit();
      } else {
        roundBanner = 'DOUBLE OUT!';
      }

      if (p1Score >= 3 || p2Score >= 3) {
        const p1Won = p1Score >= 3;
        if (p1Won) totalWins++;
        hooks.onScore(totalWins);
        hooks.sfx.win();
        hooks.onWin({
          score: totalWins,
          title: p1Won ? 'Coral Wins!' : twoPlayer ? 'Mint Wins!' : 'Zola AI Wins!',
          text: `Final Score ${p1Score} – ${p2Score} • Mode: ${twoPlayer ? '2-Player' : 'Solo vs AI'}`,
        });
      } else {
        bannerTimer = 1.05;
        resetRound();
      }
    }

    sparks = sparks.filter((s) => {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      return s.life > 0;
    });
  }

  function render() {
    const bg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.6);
    bg.addColorStop(0, '#1f172e');
    bg.addColorStop(1, '#08060f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Arena floor
    ctx.fillStyle = '#121526';
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, ringR, 0, Math.PI * 2);
    ctx.fill();

    // Inner cross rings
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, ringR * 0.55, 0, Math.PI * 2);
    ctx.stroke();

    // Outer hazard ring
    ctx.strokeStyle = ringR < 155 ? '#ff4d6d' : '#f59e0b';
    ctx.lineWidth = 8;
    ctx.shadowColor = ringR < 155 ? '#ff4d6d' : '#f59e0b';
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Bots
    for (const [b, label] of [[p1, 'P1'], [p2, twoPlayer ? 'P2' : 'AI']]) {
      ctx.fillStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r - 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#080a0f';
      ctx.font = '800 14px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, b.x, b.y + 1);
    }

    // Sparks
    for (const s of sparks) {
      ctx.globalAlpha = Math.max(0, s.life * 2);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Scoreboard
    ctx.fillStyle = 'rgba(8,10,15,0.7)';
    ctx.beginPath();
    ctx.roundRect(W / 2 - 120, 18, 240, 48, 999);
    ctx.fill();
    ctx.font = '800 24px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6b4a';
    ctx.fillText(String(p1Score), W / 2 - 58, 43);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 13px Plus Jakarta Sans, sans-serif';
    ctx.fillText('FIRST TO 3', W / 2, 43);
    ctx.font = '800 24px Outfit, sans-serif';
    ctx.fillStyle = '#10f0b8';
    ctx.fillText(String(p2Score), W / 2 + 58, 43);

    // Mode pill top-left
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.beginPath();
    ctx.roundRect(20, 20, 152, 36, 999);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 12px Plus Jakarta Sans, sans-serif';
    ctx.fillText(twoPlayer ? 'MODE: 2-PLAYER (M)' : 'MODE: vs AI (M)', 96, 39);

    if (bannerTimer > 0 && roundBanner) {
      ctx.fillStyle = '#fff';
      ctx.font = '800 32px Outfit, sans-serif';
      ctx.fillText(roundBanner, W / 2, H / 2 - 4);
    }
    ctx.textAlign = 'left';
  }

  function loop(ts) {
    if (!alive) return;
    const dt = Math.min(0.033, (ts - (lastTs || ts)) / 1000);
    lastTs = ts;
    step(dt);
    render();
    raf = requestAnimationFrame(loop);
  }

  const down = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    keys[k] = true;
    if (k === 'm') {
      twoPlayer = !twoPlayer;
      hooks.sfx.click();
    }
  };
  const up = (e) => { keys[e.key.toLowerCase()] = false; };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);

  resetMatch();
  render();
  hooks.showStartOverlay('First to 3 ring-outs wins! P1: WASD • P2: Arrows • Press M to switch AI / 2-Player.');
  raf = requestAnimationFrame(loop);

  return {
    touchButtons: [
      { label: '←', action: 'a', side: 'left' },
      { label: '→', action: 'd', side: 'left' },
      { label: '↑', action: 'w', side: 'right' },
      { label: '↓', action: 's', side: 'right' },
    ],
    setTouchInput(action, pressed) {
      keys[action] = pressed;
    },
    start() {
      started = true;
      lastTs = performance.now();
    },
    restart() {
      resetMatch();
      started = true;
      lastTs = performance.now();
    },
    destroy() {
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    },
  };
}
