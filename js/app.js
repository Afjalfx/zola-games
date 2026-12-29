import { GAMES, CATEGORIES } from './catalog.js?v=5';
import {
  getBestScore,
  saveBestScore,
  getFavorites,
  toggleFavorite,
  getRecent,
  pushRecent,
  clearRecent,
} from './storage.js';
import { isMuted, toggleMute, sfx } from './audio.js';

const els = {
  homeView: document.getElementById('homeView'),
  playView: document.getElementById('playView'),
  searchInput: document.getElementById('searchInput'),
  favFilterBtn: document.getElementById('favFilterBtn'),
  soundToggleBtn: document.getElementById('soundToggleBtn'),
  soundOnIcon: document.getElementById('soundOnIcon'),
  soundOffIcon: document.getElementById('soundOffIcon'),
  heroTag: document.getElementById('heroTag'),
  heroTitle: document.getElementById('heroTitle'),
  heroDesc: document.getElementById('heroDesc'),
  heroGenre: document.getElementById('heroGenre'),
  heroSize: document.getElementById('heroSize'),
  heroBest: document.getElementById('heroBest'),
  heroPlayBtn: document.getElementById('heroPlayBtn'),
  heroShuffleBtn: document.getElementById('heroShuffleBtn'),
  heroPreviewCanvas: document.getElementById('heroPreviewCanvas'),
  categoryChips: document.getElementById('categoryChips'),
  gamesCountLabel: document.getElementById('gamesCountLabel'),
  recentSection: document.getElementById('recentSection'),
  recentGrid: document.getElementById('recentGrid'),
  clearRecentBtn: document.getElementById('clearRecentBtn'),
  catalogTitle: document.getElementById('catalogTitle'),
  gamesGrid: document.getElementById('gamesGrid'),
  emptyState: document.getElementById('emptyState'),
  resetFilterBtn: document.getElementById('resetFilterBtn'),
  backHomeBtn: document.getElementById('backHomeBtn'),
  activeGameTitle: document.getElementById('activeGameTitle'),
  activeGameBadge: document.getElementById('activeGameBadge'),
  liveScoreVal: document.getElementById('liveScoreVal'),
  liveBestVal: document.getElementById('liveBestVal'),
  favGameBtn: document.getElementById('favGameBtn'),
  restartGameBtn: document.getElementById('restartGameBtn'),
  fullscreenBtn: document.getElementById('fullscreenBtn'),
  stageShell: document.getElementById('stageShell'),
  gameCanvas: document.getElementById('gameCanvas'),
  gameOverlay: document.getElementById('gameOverlay'),
  overlayKicker: document.getElementById('overlayKicker'),
  overlayTitle: document.getElementById('overlayTitle'),
  overlayText: document.getElementById('overlayText'),
  overlayActionBtn: document.getElementById('overlayActionBtn'),
  touchControls: document.getElementById('touchControls'),
  activeGameControls: document.getElementById('activeGameControls'),
  activeGameAbout: document.getElementById('activeGameAbout'),
  quickSwitchRow: document.getElementById('quickSwitchRow'),
};

let state = {
  category: 'All',
  query: '',
  onlyFavs: false,
  heroIdx: 0,
  activeGame: null,
  activeInstance: null,
  heroRaf: null,
};

/* ---------- Procedural Animated Thumbnails (zero external images!) ---------- */
function drawGameArt(canvas, gameId, t = 0) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (gameId === 'zolacardrive3d') {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1e3a6e');
    bg.addColorStop(0.55, '#ffd099');
    bg.addColorStop(1, '#36582a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Asphalt road
    ctx.fillStyle = '#282c34';
    ctx.beginPath();
    ctx.moveTo(w * 0.42, h * 0.52);
    ctx.lineTo(w * 0.58, h * 0.52);
    ctx.lineTo(w * 0.94, h);
    ctx.lineTo(w * 0.06, h);
    ctx.closePath();
    ctx.fill();

    // Glowing amber checkpoint arch
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 7;
    ctx.shadowColor = '#ffb703';
    ctx.shadowBlur = 14;
    ctx.strokeRect(w * 0.34, h * 0.34, w * 0.32, h * 0.28);
    ctx.shadowBlur = 0;

    // Crimson supercar
    const px = w * 0.5 + Math.sin(t * 1.9) * 20;
    const py = h * 0.77;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(px, py + 22, 36, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.roundRect(px - 30, py - 8, 60, 26, 8); ctx.fill();
    ctx.fillStyle = '#141923';
    ctx.beginPath(); ctx.roundRect(px - 20, py - 24, 40, 19, 7); ctx.fill();
    ctx.fillStyle = '#10f0b8';
    ctx.font = '700 12px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('UNITY 6 WEBGL', w * 0.5, h * 0.14);
    return;
  }

  if (gameId === 'stuntmx') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#1e5799');
    sky.addColorStop(0.55, '#6cb4ee');
    sky.addColorStop(1, '#dceeff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Distant ridge
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 18) {
      ctx.lineTo(x, h * 0.62 - Math.abs(Math.sin(x * 0.015 + 0.5)) * 42);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Wooden kicker ramp + shipping container
    ctx.fillStyle = '#8b5e34';
    ctx.beginPath();
    ctx.moveTo(w * 0.08, h * 0.85);
    ctx.quadraticCurveTo(w * 0.28, h * 0.82, w * 0.42, h * 0.56);
    ctx.lineTo(w * 0.42, h);
    ctx.lineTo(w * 0.08, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2c5c8a';
    ctx.fillRect(w * 0.58, h * 0.66, w * 0.34, h * 0.34);

    // Jump arc coins
    for (let i = 0; i < 4; i++) {
      const f = i / 3;
      const cx = w * (0.42 + f * 0.24);
      const cy = h * (0.44 - Math.sin(f * Math.PI) * 0.16);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stunt bike silhouette mid-flip!
    ctx.save();
    ctx.translate(w * 0.50, h * 0.34 + Math.sin(t * 2) * 5);
    ctx.rotate(-0.45 + Math.sin(t * 1.4) * 0.14);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-18, 12, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(18, 12, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ef233c';
    ctx.fillRect(-16, -4, 30, 10);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(2, -16, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (gameId === 'peakdrift') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#1e1133');
    sky.addColorStop(0.6, '#4b1d3f');
    sky.addColorStop(1, '#ff7b4d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Sun
    const sunGrad = ctx.createRadialGradient(w * 0.72, h * 0.34, 8, w * 0.72, h * 0.34, 90);
    sunGrad.addColorStop(0, '#ffe399');
    sunGrad.addColorStop(1, 'rgba(255,123,77,0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.34, 90, 0, Math.PI * 2);
    ctx.fill();

    // Distant ridge
    ctx.fillStyle = 'rgba(26, 12, 38, 0.55)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 14) {
      const y = h * 0.56 + Math.sin(x * 0.012 + t * 0.4) * 26 + Math.cos(x * 0.025) * 14;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.fill();

    // Main hills
    const hillY = (x) => h * 0.72 + Math.sin(x * 0.016 + t * 1.4) * 28 + Math.sin(x * 0.032 + t * 1.4) * 10;
    ctx.fillStyle = '#141022';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) ctx.lineTo(x, hillY(x));
    ctx.lineTo(w, h);
    ctx.fill();
    ctx.strokeStyle = '#ff9f43';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y = hillY(x);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Rover
    const cx = w * 0.38;
    const cy = hillY(cx) - 20;
    const slope = Math.atan2(hillY(cx + 16) - hillY(cx - 16), 32);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(slope);
    ctx.fillStyle = '#ff6b4a';
    ctx.beginPath();
    ctx.roundRect(-28, -18, 56, 20, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe1a8';
    ctx.fillRect(-10, -28, 22, 12);
    ctx.fillStyle = '#111';
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 3;
    for (const wx of [-18, 18]) {
      ctx.beginPath();
      ctx.arc(wx, 6, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Coins
    for (let i = 0; i < 3; i++) {
      const ox = w * 0.62 + i * 36;
      const oy = hillY(ox) - 34 + Math.sin(t * 4 + i) * 4;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(ox, oy, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (gameId === 'apexrush') {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1e3a6e');
    bg.addColorStop(0.36, '#b06d6c');
    bg.addColorStop(0.55, '#ffd099');
    bg.addColorStop(1, '#3d5c32');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Sun glow
    const sunG = ctx.createRadialGradient(w * 0.62, h * 0.38, 6, w * 0.62, h * 0.38, 95);
    sunG.addColorStop(0, '#fff4c4');
    sunG.addColorStop(1, 'rgba(255,190,120,0)');
    ctx.fillStyle = sunG;
    ctx.beginPath();
    ctx.arc(w * 0.62, h * 0.38, 95, 0, Math.PI * 2);
    ctx.fill();

    // Distant snow mountains
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.56);
    ctx.lineTo(w * 0.14, h * 0.34);
    ctx.lineTo(w * 0.28, h * 0.54);
    ctx.lineTo(w * 0.78, h * 0.54);
    ctx.lineTo(w * 0.89, h * 0.31);
    ctx.lineTo(w, h * 0.52);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();

    // Green sunlit valleys
    ctx.fillStyle = '#36582a';
    ctx.fillRect(0, h * 0.52, w, h * 0.48);

    // Layered pine trees on both sides
    for (const [tx, ty, sc] of [[0.14, 0.54, 1.0], [0.23, 0.59, 1.2], [0.06, 0.66, 1.4], [0.82, 0.55, 1.0], [0.76, 0.6, 1.2], [0.92, 0.68, 1.45]]) {
      const x = w * tx; const y = h * ty;
      ctx.fillStyle = '#4e3524';
      ctx.fillRect(x - 3 * sc, y, 6 * sc, 20 * sc);
      ctx.fillStyle = '#1f4a28';
      ctx.beginPath(); ctx.moveTo(x, y - 34 * sc); ctx.lineTo(x - 18 * sc, y + 4 * sc); ctx.lineTo(x + 18 * sc, y + 4 * sc); ctx.fill();
      ctx.fillStyle = '#3a7a3e';
      ctx.beginPath(); ctx.moveTo(x, y - 44 * sc); ctx.lineTo(x - 14 * sc, y - 10 * sc); ctx.lineTo(x + 14 * sc, y - 10 * sc); ctx.fill();
    }

    // Perspective asphalt highway
    ctx.fillStyle = '#2d3138';
    ctx.beginPath();
    ctx.moveTo(w * 0.44, h * 0.52);
    ctx.lineTo(w * 0.56, h * 0.52);
    ctx.lineTo(w * 0.92, h);
    ctx.lineTo(w * 0.08, h);
    ctx.closePath();
    ctx.fill();

    // Solid white curbs & dashed lines
    ctx.strokeStyle = '#eceff4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.44, h * 0.52); ctx.lineTo(w * 0.09, h);
    ctx.moveTo(w * 0.56, h * 0.52); ctx.lineTo(w * 0.91, h);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 22]);
    ctx.lineDashOffset = -(t * 140) % 40;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.52); ctx.lineTo(w * 0.5, h);
    ctx.stroke();
    ctx.setLineDash([]);

    // Player glossy crimson supercar (rear 3D view)
    const px = w * 0.5 + Math.sin(t * 1.8) * 28;
    const py = h * 0.78;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(px, py + 24, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.roundRect(px - 28, py - 8, 56, 26, 8); ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.roundRect(px - 20, py - 24, 40, 20, 7); ctx.fill();
    ctx.fillStyle = '#ff2442';
    ctx.fillRect(px - 24, py + 4, 48, 5);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(px - 26, py + 15, 12, 10);
    ctx.fillRect(px + 14, py + 15, 12, 10);
  } else if (gameId === 'snapswing') {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#041c24');
    bg.addColorStop(1, '#0b323e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Anchors
    const ax = w * 0.48;
    const ay = h * 0.24;
    const angle = Math.sin(t * 2.3) * 0.65;
    const len = h * 0.44;
    const bx = ax + Math.sin(angle) * len;
    const by = ay + Math.cos(angle) * len;

    // Rope
    ctx.strokeStyle = 'rgba(16, 240, 184, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();

    // Rings
    for (const [rx, ry, active] of [[w * 0.2, h * 0.3, false], [ax, ay, true], [w * 0.78, h * 0.28, false]]) {
      ctx.strokeStyle = active ? '#10f0b8' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = active ? 5 : 3;
      ctx.beginPath();
      ctx.arc(rx, ry, active ? 16 : 12, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Swinger orb
    ctx.fillStyle = '#f3f5fa';
    ctx.shadowColor = '#10f0b8';
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(bx, by, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Speed arc
    ctx.strokeStyle = 'rgba(56,189,248,0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ax, ay, len, Math.PI * 0.32, Math.PI * 0.68);
    ctx.stroke();
  } else if (gameId === 'tilepop') {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#160b29');
    bg.addColorStop(1, '#2b1444');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const nums = [2, 8, 16, 4, 32, 128, 64, 256, 4, 512, 16, 2048];
    const palette = {
      2: '#334155', 4: '#475569', 8: '#7c3aed', 16: '#9333ea',
      32: '#db2777', 64: '#e11d48', 128: '#f59e0b', 256: '#10b981',
      512: '#0ea5e9', 2048: '#ff6b4a',
    };
    const cols = 4;
    const rows = 3;
    const size = Math.min(w / 5.4, h / 3.9);
    const gap = 10;
    const startX = (w - (cols * size + (cols - 1) * gap)) / 2;
    const startY = (h - (rows * size + (rows - 1) * gap)) / 2;

    nums.forEach((n, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const x = startX + c * (size + gap);
      const y = startY + r * (size + gap) + Math.sin(t * 2 + idx) * (n === 2048 ? 3 : 0);
      ctx.fillStyle = palette[n] || '#7c3aed';
      ctx.beginPath();
      ctx.roundRect(x, y, size, size, 12);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `800 ${n >= 1024 ? size * 0.28 : size * 0.34}px Outfit, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(n), x + size / 2, y + size / 2 + 1);
    });
  } else if (gameId === 'chess2d') {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#0d1522');
    bg.addColorStop(1, '#1a2736');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Classic 6x4 mini chessboard slice
    const cols = 6;
    const rows = 4;
    const sq = Math.min(w / 7.2, h / 4.8);
    const bw = cols * sq;
    const bh = rows * sq;
    const sx = (w - bw) / 2;
    const sy = (h - bh) / 2;

    ctx.fillStyle = '#2b241d';
    ctx.beginPath();
    ctx.roundRect(sx - 8, sy - 8, bw + 16, bh + 16, 12);
    ctx.fill();

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#ebecd0' : '#739552';
        ctx.fillRect(sx + c * sq, sy + r * sq, sq, sq);
      }
    }

    // Highlighted animated move square
    const pulse = (Math.sin(t * 2.5) + 1) / 2;
    ctx.fillStyle = `rgba(16, 240, 184, ${0.22 + pulse * 0.25})`;
    ctx.fillRect(sx + 2 * sq, sy + 2 * sq, sq, sq);
    ctx.fillStyle = 'rgba(246, 232, 102, 0.48)';
    ctx.fillRect(sx + 3 * sq, sy + 1 * sq, sq, sq);

    // Simple iconic silhouettes (King, Queen, Knight, Rook)
    const glyphs = [
      { ch: '♜', c: 0, r: 0, light: false },
      { ch: '♞', c: 1, r: 0, light: false },
      { ch: '♚', c: 3, r: 1, light: false },
      { ch: '♟', c: 4, r: 1, light: false },
      { ch: '♙', c: 1, r: 2, light: true },
      { ch: '♕', c: 2, r: 2, light: true },
      { ch: '♘', c: 4, r: 3, light: true },
      { ch: '♔', c: 2, r: 3, light: true },
    ];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${sq * 0.72}px "Segoe UI Symbol", "Apple Symbols", serif`;
    for (const g of glyphs) {
      const gx = sx + g.c * sq + sq / 2;
      const gy = sy + g.r * sq + sq / 2 + 2;
      ctx.fillStyle = g.light ? '#ffffff' : '#111827';
      ctx.strokeStyle = g.light ? '#111827' : '#e2e8f0';
      ctx.lineWidth = g.light ? 2 : 0.8;
      ctx.strokeText(g.ch, gx, gy);
      ctx.fillText(g.ch, gx, gy);
    }

    // Legal dot
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.beginPath();
    ctx.arc(sx + 3 * sq + sq / 2, sy + 2 * sq + sq / 2, sq * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (gameId === 'botduel') {
    const bg = ctx.createRadialGradient(w / 2, h / 2, 16, w / 2, h / 2, w * 0.55);
    bg.addColorStop(0, '#231c33');
    bg.addColorStop(1, '#0c0914');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Arena ring
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, h * 0.38, 0, Math.PI * 2);
    ctx.stroke();

    // Bots
    const push = Math.sin(t * 3) * 18;
    ctx.fillStyle = '#ff6b4a';
    ctx.beginPath();
    ctx.arc(w * 0.38 + push, h * 0.5, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10f0b8';
    ctx.beginPath();
    ctx.arc(w * 0.62 - push, h * 0.5, 28, 0, Math.PI * 2);
    ctx.fill();

    // VS spark
    ctx.fillStyle = '#fff';
    ctx.font = '800 18px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VS', w / 2, h * 0.5);
  }
}

/* ---------- Sound Icon Sync ---------- */
function syncSoundIcon() {
  const m = isMuted();
  els.soundOnIcon.hidden = m;
  els.soundOffIcon.hidden = !m;
}

/* ---------- Hero Spotlight ---------- */
function renderHero() {
  const g = GAMES[state.heroIdx % GAMES.length];
  els.heroTag.textContent = g.eyebrow;
  els.heroTitle.textContent = g.title;
  els.heroDesc.textContent = g.shortDesc;
  els.heroGenre.textContent = g.category;
  els.heroSize.textContent = `Instant • ${g.sizeLabel}`;
  els.heroBest.textContent = `Best: ${getBestScore(g.id)} ${g.unit}`;
  els.heroPlayBtn.onclick = () => {
    sfx.click();
    navigateToGame(g.slug);
  };
}

function startHeroAnim() {
  stopHeroAnim();
  const loop = (ts) => {
    if (!els.homeView.classList.contains('active')) return;
    const g = GAMES[state.heroIdx % GAMES.length];
    drawGameArt(els.heroPreviewCanvas, g.id, ts / 1000);
    state.heroRaf = requestAnimationFrame(loop);
  };
  state.heroRaf = requestAnimationFrame(loop);
}

function stopHeroAnim() {
  if (state.heroRaf) {
    cancelAnimationFrame(state.heroRaf);
    state.heroRaf = null;
  }
}

/* ---------- Cards & Filtering ---------- */
function createGameCard(g, compact = false) {
  const favs = getFavorites();
  const isFav = favs.includes(g.id);
  const best = getBestScore(g.id);

  const card = document.createElement('article');
  card.className = 'game-card';
  card.innerHTML = `
    <div class="card-thumb">
      <canvas width="420" height="260"></canvas>
      <span class="card-tag">${g.category}</span>
      <button class="card-fav ${isFav ? 'active' : ''}" title="Save Favorite" aria-label="Save ${g.title}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15">
          <path d="M12 20.5s-7.5-4.7-9.5-9C1 8.2 3.2 4.5 7 4.5c2 0 3.7 1.1 5 2.7 1.3-1.6 3-2.7 5-2.7 3.8 0 6 3.7 4.5 7-2 4.3-9.5 9-9.5 9z" stroke-linejoin="round"/>
        </svg>
      </button>
    </div>
    <div class="card-body">
      <div class="card-title-row">
        <h3>${g.title}</h3>
        ${best > 0 ? `<span class="card-best">Best ${best} ${g.unit}</span>` : ''}
      </div>
      ${compact ? '' : `<p>${g.shortDesc}</p>`}
      <div class="card-foot">
        <span>${g.sizeLabel}</span>
        <span class="play-cta">Play →</span>
      </div>
    </div>
  `;

  const cnv = card.querySelector('canvas');
  drawGameArt(cnv, g.id, Math.random() * 6);

  const favBtn = card.querySelector('.card-fav');
  favBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const nowFav = toggleFavorite(g.id);
    favBtn.classList.toggle('active', nowFav);
    sfx.click();
    if (state.onlyFavs) renderCatalog();
  });

  card.addEventListener('click', () => {
    sfx.click();
    navigateToGame(g.slug);
  });

  return card;
}

function renderCategories() {
  els.categoryChips.innerHTML = '';
  for (const cat of CATEGORIES) {
    const btn = document.createElement('button');
    btn.className = `cat-chip ${state.category === cat ? 'active' : ''}`;
    btn.textContent = cat;
    btn.addEventListener('click', () => {
      state.category = cat;
      sfx.click();
      renderCategories();
      renderCatalog();
    });
    els.categoryChips.appendChild(btn);
  }
}

function renderRecent() {
  const recentIds = getRecent();
  const list = recentIds.map((id) => GAMES.find((g) => g.id === id)).filter(Boolean);
  if (list.length === 0 || state.query || state.onlyFavs || state.category !== 'All') {
    els.recentSection.hidden = true;
    return;
  }
  els.recentSection.hidden = false;
  els.recentGrid.innerHTML = '';
  for (const g of list) {
    els.recentGrid.appendChild(createGameCard(g, true));
  }
}

function renderCatalog() {
  const favs = getFavorites();
  const q = state.query.trim().toLowerCase();
  const filtered = GAMES.filter((g) => {
    if (state.onlyFavs && !favs.includes(g.id)) return false;
    if (state.category !== 'All' && g.category !== state.category) return false;
    if (!q) return true;
    return (
      g.title.toLowerCase().includes(q) ||
      g.category.toLowerCase().includes(q) ||
      g.shortDesc.toLowerCase().includes(q) ||
      g.tags.some((tag) => tag.includes(q))
    );
  });

  els.gamesGrid.innerHTML = '';
  for (const g of filtered) {
    els.gamesGrid.appendChild(createGameCard(g, false));
  }

  els.emptyState.hidden = filtered.length > 0;
  els.gamesCountLabel.textContent = `${filtered.length} instant game${filtered.length === 1 ? '' : 's'}`;
  els.catalogTitle.textContent = state.onlyFavs
    ? 'Saved Favorites'
    : state.category === 'All'
      ? 'Explore All Games'
      : `${state.category} Games`;

  renderRecent();
}

/* ---------- Play Stage Lifecycle ---------- */
function destroyActiveGame() {
  if (state.activeInstance && typeof state.activeInstance.destroy === 'function') {
    state.activeInstance.destroy();
  }
  state.activeInstance = null;
  state.activeGame = null;
  els.touchControls.innerHTML = '';
  els.touchControls.hidden = true;
  els.gameOverlay.hidden = true;
}

function showOverlay({ kicker = 'READY', title, text, buttonText = 'Play', onAction }) {
  els.overlayKicker.textContent = kicker;
  els.overlayTitle.textContent = title;
  els.overlayText.textContent = text;
  els.overlayActionBtn.textContent = buttonText;
  els.overlayActionBtn.onclick = () => {
    sfx.click();
    els.gameOverlay.hidden = true;
    if (onAction) onAction();
  };
  els.gameOverlay.hidden = false;
}

function updateFavGameBtn() {
  if (!state.activeGame) return;
  const active = getFavorites().includes(state.activeGame.id);
  els.favGameBtn.classList.toggle('is-fav', active);
}

function setupTouchButtons(buttons, handlers) {
  els.touchControls.innerHTML = '';
  if (!buttons || buttons.length === 0) {
    els.touchControls.hidden = true;
    return;
  }
  els.touchControls.hidden = false;
  const leftGroup = document.createElement('div');
  leftGroup.style.display = 'flex';
  leftGroup.style.gap = '8px';
  const rightGroup = document.createElement('div');
  rightGroup.style.display = 'flex';
  rightGroup.style.gap = '8px';

  for (const spec of buttons) {
    const btn = document.createElement('button');
    btn.className = 'touch-btn';
    btn.textContent = spec.label;
    const press = (e) => {
      e.preventDefault();
      btn.classList.add('pressed');
      handlers.onInput?.(spec.action, true);
    };
    const release = (e) => {
      e.preventDefault();
      btn.classList.remove('pressed');
      handlers.onInput?.(spec.action, false);
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('pointercancel', release);
    (spec.side === 'right' ? rightGroup : leftGroup).appendChild(btn);
  }
  els.touchControls.append(leftGroup, rightGroup);
}

async function openGame(slug) {
  const game = GAMES.find((g) => g.slug === slug);
  if (!game) {
    navigateHome();
    return;
  }

  destroyActiveGame();
  stopHeroAnim();
  state.activeGame = game;
  pushRecent(game.id);

  els.homeView.classList.remove('active');
  els.playView.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'instant' });

  els.activeGameTitle.textContent = game.title;
  els.activeGameBadge.textContent = game.category;
  els.activeGameControls.textContent = game.controls;
  els.activeGameAbout.textContent = game.about;
  els.liveScoreVal.textContent = '0';
  els.liveBestVal.textContent = `${getBestScore(game.id)} ${game.unit}`;
  updateFavGameBtn();

  // Quick switch pills
  els.quickSwitchRow.innerHTML = '';
  for (const other of GAMES) {
    if (other.id === game.id) continue;
    const btn = document.createElement('button');
    btn.className = 'mini-switch';
    btn.textContent = other.title;
    btn.onclick = () => {
      sfx.click();
      navigateToGame(other.slug);
    };
    els.quickSwitchRow.appendChild(btn);
  }

  // Lazy load game module (keeps portal fast!)
  // Recreate canvas element fresh each launch so 2D and WebGL contexts never collide!
  const oldCanvas = document.getElementById('gameCanvas');
  const freshCanvas = document.createElement('canvas');
  freshCanvas.id = 'gameCanvas';
  freshCanvas.width = 960;
  freshCanvas.height = 540;
  oldCanvas.replaceWith(freshCanvas);
  els.gameCanvas = freshCanvas;

  const mod = await game.loader();
  const canvas = els.gameCanvas;

  const instance = mod.mount(canvas, {
    sfx,
    onScore: (val) => {
      const score = Math.floor(val);
      els.liveScoreVal.textContent = String(score);
      if (saveBestScore(game.id, score)) {
        els.liveBestVal.textContent = `${score} ${game.unit}`;
      }
    },
    onGameOver: ({ score, title = 'Run Over', text }) => {
      const finalScore = Math.floor(score);
      const isNew = saveBestScore(game.id, finalScore);
      const best = getBestScore(game.id);
      els.liveBestVal.textContent = `${best} ${game.unit}`;
      showOverlay({
        kicker: isNew ? 'NEW BEST SCORE' : 'GAME OVER',
        title,
        text: text || `Score: ${finalScore} ${game.unit} • Best: ${best} ${game.unit}`,
        buttonText: 'Play Again',
        onAction: () => instance.restart?.(),
      });
    },
    onWin: ({ score, title = 'Victory!', text }) => {
      saveBestScore(game.id, score);
      els.liveBestVal.textContent = `${getBestScore(game.id)} ${game.unit}`;
      showOverlay({
        kicker: 'MATCH COMPLETE',
        title,
        text,
        buttonText: 'Rematch',
        onAction: () => instance.restart?.(),
      });
    },
    showStartOverlay: (text) => {
      showOverlay({
        kicker: game.category.toUpperCase(),
        title: game.title,
        text: text || game.shortDesc,
        buttonText: 'Start Game',
        onAction: () => instance.start?.(),
      });
    },
  });

  state.activeInstance = instance;
  if (instance.touchButtons) {
    setupTouchButtons(instance.touchButtons, {
      onInput: (action, pressed) => instance.setTouchInput?.(action, pressed),
    });
  }
}

/* ---------- Routing ---------- */
function navigateHome() {
  window.location.hash = '#/';
}

function navigateToGame(slug) {
  window.location.hash = `#/play/${slug}`;
}

function handleRoute() {
  const hash = window.location.hash || '#/';
  const match = hash.match(/^#\/play\/([a-z0-9-]+)$/i);
  if (match) {
    openGame(match[1]);
  } else {
    destroyActiveGame();
    els.playView.classList.remove('active');
    els.homeView.classList.add('active');
    renderHero();
    renderCatalog();
    startHeroAnim();
  }
}

/* ---------- Wire Events ---------- */
els.searchInput.addEventListener('input', (e) => {
  state.query = e.target.value;
  if (window.location.hash.startsWith('#/play/')) navigateHome();
  renderCatalog();
});

els.favFilterBtn.addEventListener('click', () => {
  state.onlyFavs = !state.onlyFavs;
  els.favFilterBtn.setAttribute('aria-pressed', String(state.onlyFavs));
  sfx.click();
  if (window.location.hash.startsWith('#/play/')) navigateHome();
  renderCatalog();
});

els.soundToggleBtn.addEventListener('click', () => {
  toggleMute();
  syncSoundIcon();
});

els.heroShuffleBtn.addEventListener('click', () => {
  state.heroIdx = (state.heroIdx + 1) % GAMES.length;
  sfx.click();
  renderHero();
});

els.clearRecentBtn.addEventListener('click', () => {
  clearRecent();
  renderRecent();
});

els.resetFilterBtn.addEventListener('click', () => {
  state.category = 'All';
  state.query = '';
  state.onlyFavs = false;
  els.searchInput.value = '';
  els.favFilterBtn.setAttribute('aria-pressed', 'false');
  renderCategories();
  renderCatalog();
});

els.backHomeBtn.addEventListener('click', () => {
  sfx.click();
  navigateHome();
});

els.favGameBtn.addEventListener('click', () => {
  if (!state.activeGame) return;
  toggleFavorite(state.activeGame.id);
  updateFavGameBtn();
  sfx.click();
});

els.restartGameBtn.addEventListener('click', () => {
  if (state.activeInstance?.restart) {
    els.gameOverlay.hidden = true;
    sfx.click();
    state.activeInstance.restart();
  }
});

els.fullscreenBtn.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    els.stageShell.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
});

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.key.toLowerCase() === 'r' && state.activeInstance?.restart) {
    els.gameOverlay.hidden = true;
    state.activeInstance.restart();
  }
});

window.addEventListener('hashchange', handleRoute);

/* ---------- Init ---------- */
syncSoundIcon();
renderCategories();
handleRoute();
