// TilePop — Sleek number-merge puzzle (2048-style) with Undo & Swipe

export function mount(canvas, hooks) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const SIZE = 4;

  let alive = true;
  let started = false;
  let grid = [];
  let prevGrid = null;
  let prevScore = 0;
  let score = 0;
  let popAnim = [];
  let raf = null;
  let swipeStart = null;

  const palette = {
    0: 'rgba(255,255,255,0.05)',
    2: '#334155',
    4: '#475569',
    8: '#7c3aed',
    16: '#9333ea',
    32: '#db2777',
    64: '#e11d48',
    128: '#f59e0b',
    256: '#10b981',
    512: '#0ea5e9',
    1024: '#6366f1',
    2048: '#ff6b4a',
  };

  function emptyGrid() {
    return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
  }

  function cloneGrid(g) {
    return g.map((row) => [...row]);
  }

  function addRandomTile() {
    const empties = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (grid[r][c] === 0) empties.push([r, c]);
      }
    }
    if (!empties.length) return false;
    const [r, c] = empties[Math.floor(Math.random() * empties.length)];
    grid[r][c] = Math.random() < 0.88 ? 2 : 4;
    popAnim.push({ r, c, t: 1 });
    return true;
  }

  function reset() {
    grid = emptyGrid();
    prevGrid = null;
    prevScore = 0;
    score = 0;
    popAnim = [];
    addRandomTile();
    addRandomTile();
    hooks.onScore(0);
  }

  function slideLine(line) {
    const nums = line.filter((n) => n !== 0);
    const out = [];
    let gained = 0;
    for (let i = 0; i < nums.length; i++) {
      if (nums[i] === nums[i + 1]) {
        const merged = nums[i] * 2;
        out.push(merged);
        gained += merged;
        i++;
      } else {
        out.push(nums[i]);
      }
    }
    while (out.length < SIZE) out.push(0);
    return { out, gained };
  }

  function hasMoves() {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (grid[r][c] === 0) return true;
        if (c + 1 < SIZE && grid[r][c] === grid[r][c + 1]) return true;
        if (r + 1 < SIZE && grid[r][c] === grid[r + 1][c]) return true;
      }
    }
    return false;
  }

  function move(dir) {
    if (!started) return;
    const snapshot = cloneGrid(grid);
    const scoreSnap = score;
    let changed = false;
    let gainedTotal = 0;

    if (dir === 'left' || dir === 'right') {
      for (let r = 0; r < SIZE; r++) {
        const line = dir === 'left' ? [...grid[r]] : [...grid[r]].reverse();
        const { out, gained } = slideLine(line);
        const finalRow = dir === 'left' ? out : out.reverse();
        if (finalRow.some((v, i) => v !== grid[r][i])) changed = true;
        grid[r] = finalRow;
        gainedTotal += gained;
      }
    } else {
      for (let c = 0; c < SIZE; c++) {
        const col = [];
        for (let r = 0; r < SIZE; r++) col.push(grid[r][c]);
        const line = dir === 'up' ? col : col.reverse();
        const { out, gained } = slideLine(line);
        const finalCol = dir === 'up' ? out : out.reverse();
        for (let r = 0; r < SIZE; r++) {
          if (finalCol[r] !== grid[r][c]) changed = true;
          grid[r][c] = finalCol[r];
        }
        gainedTotal += gained;
      }
    }

    if (!changed) return;
    prevGrid = snapshot;
    prevScore = scoreSnap;
    score += gainedTotal;
    if (gainedTotal > 0) hooks.sfx.coin();
    else hooks.sfx.pop();

    addRandomTile();
    hooks.onScore(score);

    // Check 2048
    if (grid.flat().includes(2048)) {
      hooks.sfx.win();
    }
    if (!hasMoves()) {
      hooks.sfx.crash();
      hooks.onGameOver({
        score,
        title: 'Board Full!',
        text: `Final Score: ${score} pts • Press Play Again to beat your record.`,
      });
    }
  }

  function undo() {
    if (!prevGrid || !started) return;
    grid = cloneGrid(prevGrid);
    score = prevScore;
    prevGrid = null;
    hooks.onScore(score);
    hooks.sfx.click();
  }

  function render() {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#120a24');
    bg.addColorStop(1, '#26123d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const boardSize = Math.min(W - 80, H - 72);
    const pad = 14;
    const gap = 12;
    const cell = (boardSize - pad * 2 - gap * (SIZE - 1)) / SIZE;
    const bx = (W - boardSize) / 2;
    const by = (H - boardSize) / 2;

    // Board shell
    ctx.fillStyle = 'rgba(10, 12, 22, 0.76)';
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, boardSize, boardSize, 22);
    ctx.fill();
    ctx.stroke();

    // Animate pop decay
    popAnim = popAnim.filter((p) => {
      p.t = Math.max(0, p.t - 0.12);
      return p.t > 0;
    });

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const val = grid[r][c];
        const x = bx + pad + c * (cell + gap);
        const y = by + pad + r * (cell + gap);
        const p = popAnim.find((a) => a.r === r && a.c === c);
        const scale = p ? 1 + Math.sin(p.t * Math.PI) * 0.16 : 1;

        ctx.save();
        ctx.translate(x + cell / 2, y + cell / 2);
        ctx.scale(scale, scale);

        ctx.fillStyle = palette[val] || '#ff6b4a';
        if (val >= 128) {
          ctx.shadowColor = palette[val] || '#ff6b4a';
          ctx.shadowBlur = 18;
        }
        ctx.beginPath();
        ctx.roundRect(-cell / 2, -cell / 2, cell, cell, 14);
        ctx.fill();
        ctx.shadowBlur = 0;

        if (val > 0) {
          ctx.fillStyle = '#fff';
          const fs = val >= 1024 ? cell * 0.31 : val >= 128 ? cell * 0.36 : cell * 0.42;
          ctx.font = `800 ${fs}px Outfit, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(val), 0, 2);
        }
        ctx.restore();
      }
    }

    // Side hints
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '600 13px Plus Jakarta Sans, sans-serif';
    ctx.fillText('Z = Undo', 24, H - 24);
    ctx.textAlign = 'right';
    ctx.fillText(`Score: ${score}`, W - 24, 34);
    ctx.textAlign = 'left';

    if (alive) raf = requestAnimationFrame(render);
  }

  function onKey(e) {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (k === 'arrowleft' || k === 'a') move('left');
    else if (k === 'arrowright' || k === 'd') move('right');
    else if (k === 'arrowup' || k === 'w') move('up');
    else if (k === 'arrowdown' || k === 's') move('down');
    else if (k === 'z') undo();
  }

  const ptrDown = (e) => {
    swipeStart = { x: e.clientX, y: e.clientY };
  };
  const ptrUp = (e) => {
    if (!swipeStart) return;
    const dx = e.clientX - swipeStart.x;
    const dy = e.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.hypot(dx, dy) < 28) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
    else move(dy > 0 ? 'down' : 'up');
  };

  window.addEventListener('keydown', onKey);
  canvas.addEventListener('pointerdown', ptrDown);
  window.addEventListener('pointerup', ptrUp);

  reset();
  hooks.showStartOverlay('Merge matching numbers to reach 2048. Use Arrow Keys, WASD, or swipe!');
  raf = requestAnimationFrame(render);

  return {
    touchButtons: [
      { label: '←', action: 'left', side: 'left' },
      { label: '↓', action: 'down', side: 'left' },
      { label: '↑', action: 'up', side: 'right' },
      { label: '→', action: 'right', side: 'right' },
    ],
    setTouchInput(action, pressed) {
      if (pressed) move(action);
    },
    start() {
      started = true;
    },
    restart() {
      reset();
      started = true;
    },
    destroy() {
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      canvas.removeEventListener('pointerdown', ptrDown);
      window.removeEventListener('pointerup', ptrUp);
    },
  };
}
