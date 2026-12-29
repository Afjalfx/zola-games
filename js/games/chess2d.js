// ZolaChess — Classic 2D Chess (2-Player local & Solo vs AI)
// Pure Canvas 2D with crisp vector pieces and complete chess rules:
// castling, en passant, pawn promotion, check/checkmate, stalemate,
// insufficient material, 50-move rule, threefold repetition, undo & board flip.

const FILES = 'abcdefgh';
const RANKS = '87654321';
const PIECE_VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
const MAT_VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

// Lightweight Piece-Square Tables (White perspective, row 0 = rank 8)
const PST_P = [
  0, 0, 0, 0, 0, 0, 0, 0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5, 5, 10, 25, 25, 10, 5, 5,
  0, 0, 0, 20, 20, 0, 0, 0,
  5, -5, -10, 0, 0, -10, -5, 5,
  5, 10, 10, -20, -20, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];
const PST_N = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 0, 0, 0, -20, -40,
  -30, 0, 10, 15, 15, 10, 0, -30,
  -30, 5, 15, 20, 20, 15, 5, -30,
  -30, 0, 15, 20, 20, 15, 0, -30,
  -30, 5, 10, 15, 15, 10, 5, -30,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];
const PST_B = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 10, 10, 5, 0, -10,
  -10, 5, 5, 10, 10, 5, 5, -10,
  -10, 0, 10, 10, 10, 10, 0, -10,
  -10, 10, 10, 10, 10, 10, 10, -10,
  -10, 5, 0, 0, 0, 0, 5, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
];
const PST_R = [
  0, 0, 0, 0, 0, 0, 0, 0,
  5, 10, 10, 10, 10, 10, 10, 5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  0, 0, 0, 5, 5, 0, 0, 0,
];
const PST_Q = [
  -20, -10, -10, -5, -5, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 5, 5, 5, 0, -10,
  -5, 0, 5, 5, 5, 5, 0, -5,
  0, 0, 5, 5, 5, 5, 0, -5,
  -10, 5, 5, 5, 5, 5, 0, -10,
  -10, 0, 5, 0, 0, 0, 0, -10,
  -20, -10, -10, -5, -5, -10, -10, -20,
];
const PST_K = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20,
  20, 30, 10, 0, 0, 10, 30, 20,
];
const PST = { p: PST_P, n: PST_N, b: PST_B, r: PST_R, q: PST_Q, k: PST_K };

function createInitialState() {
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  const back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: 'b', type: back[c] };
    board[1][c] = { color: 'b', type: 'p' };
    board[6][c] = { color: 'w', type: 'p' };
    board[7][c] = { color: 'w', type: back[c] };
  }
  return {
    board,
    turn: 'w',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    ep: null, // { r, c } target square for en passant capture
    halfmove: 0,
    fullmove: 1,
    lastMove: null,
  };
}

function cloneState(s) {
  return {
    board: s.board.map((row) => row.map((p) => (p ? { ...p } : null))),
    turn: s.turn,
    castling: { ...s.castling },
    ep: s.ep ? { ...s.ep } : null,
    halfmove: s.halfmove,
    fullmove: s.fullmove,
    lastMove: s.lastMove ? { ...s.lastMove } : null,
  };
}

function positionKey(s) {
  let out = '';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = s.board[r][c];
      out += p ? (p.color === 'w' ? p.type.toUpperCase() : p.type) : '.';
    }
  }
  const cs = `${s.castling.wK ? 'K' : ''}${s.castling.wQ ? 'Q' : ''}${s.castling.bK ? 'k' : ''}${s.castling.bQ ? 'q' : ''}`;
  const ep = s.ep ? `${s.ep.r}${s.ep.c}` : '-';
  return `${out}|${s.turn}|${cs}|${ep}`;
}

function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function opp(color) {
  return color === 'w' ? 'b' : 'w';
}

function findKing(board, color) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'k') return { r, c };
    }
  }
  return null;
}

function isSquareAttacked(board, tr, tc, byColor) {
  // Pawn attacks
  const pr = byColor === 'w' ? tr + 1 : tr - 1;
  if (inBounds(pr, tc - 1)) {
    const p = board[pr][tc - 1];
    if (p && p.color === byColor && p.type === 'p') return true;
  }
  if (inBounds(pr, tc + 1)) {
    const p = board[pr][tc + 1];
    if (p && p.color === byColor && p.type === 'p') return true;
  }

  // Knight attacks
  const kMoves = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of kMoves) {
    const r = tr + dr;
    const c = tc + dc;
    if (inBounds(r, c)) {
      const p = board[r][c];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  // King adjacency
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = tr + dr;
      const c = tc + dc;
      if (inBounds(r, c)) {
        const p = board[r][c];
        if (p && p.color === byColor && p.type === 'k') return true;
      }
    }
  }

  // Orthogonal sliders (R, Q)
  const ortho = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of ortho) {
    let r = tr + dr;
    let c = tc + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Diagonal sliders (B, Q)
  const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diag) {
    let r = tr + dr;
    let c = tc + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return false;
}

function isInCheck(board, color) {
  const k = findKing(board, color);
  if (!k) return false;
  return isSquareAttacked(board, k.r, k.c, opp(color));
}

function applyMove(s, move) {
  const ns = cloneState(s);
  const { from, to, promo, epCapture, castle } = move;
  const piece = ns.board[from.r][from.c];
  const captured = epCapture ? ns.board[from.r][to.c] : ns.board[to.r][to.c];

  ns.board[from.r][from.c] = null;
  if (epCapture) ns.board[from.r][to.c] = null;

  ns.board[to.r][to.c] = promo ? { color: piece.color, type: promo } : { ...piece };

  // Castling rook shift
  if (castle === 'K') {
    ns.board[from.r][5] = ns.board[from.r][7];
    ns.board[from.r][7] = null;
  } else if (castle === 'Q') {
    ns.board[from.r][3] = ns.board[from.r][0];
    ns.board[from.r][0] = null;
  }

  // Castling rights update
  if (piece.type === 'k') {
    if (piece.color === 'w') { ns.castling.wK = false; ns.castling.wQ = false; }
    else { ns.castling.bK = false; ns.castling.bQ = false; }
  }
  if (from.r === 7 && from.c === 7) ns.castling.wK = false;
  if (from.r === 7 && from.c === 0) ns.castling.wQ = false;
  if (from.r === 0 && from.c === 7) ns.castling.bK = false;
  if (from.r === 0 && from.c === 0) ns.castling.bQ = false;
  if (to.r === 7 && to.c === 7) ns.castling.wK = false;
  if (to.r === 7 && to.c === 0) ns.castling.wQ = false;
  if (to.r === 0 && to.c === 7) ns.castling.bK = false;
  if (to.r === 0 && to.c === 0) ns.castling.bQ = false;

  // En passant target
  if (piece.type === 'p' && Math.abs(to.r - from.r) === 2) {
    ns.ep = { r: (from.r + to.r) / 2, c: from.c };
  } else {
    ns.ep = null;
  }

  // Clocks
  if (piece.type === 'p' || captured) ns.halfmove = 0;
  else ns.halfmove += 1;
  if (piece.color === 'b') ns.fullmove += 1;

  ns.lastMove = { from: { ...from }, to: { ...to } };
  ns.turn = opp(s.turn);
  return { state: ns, captured, piece };
}

function generatePseudoMoves(s, r, c) {
  const p = s.board[r][c];
  if (!p) return [];
  const moves = [];
  const enemy = opp(p.color);

  const push = (tr, tc, extra = {}) => {
    moves.push({ from: { r, c }, to: { r: tr, c: tc }, ...extra });
  };

  if (p.type === 'p') {
    const dir = p.color === 'w' ? -1 : 1;
    const startRow = p.color === 'w' ? 6 : 1;
    const promoRow = p.color === 'w' ? 0 : 7;

    const r1 = r + dir;
    if (inBounds(r1, c) && !s.board[r1][c]) {
      if (r1 === promoRow) {
        push(r1, c, { isPromo: true });
      } else {
        push(r1, c);
        const r2 = r + dir * 2;
        if (r === startRow && !s.board[r2][c]) push(r2, c);
      }
    }
    for (const dc of [-1, 1]) {
      const tc = c + dc;
      if (!inBounds(r1, tc)) continue;
      const target = s.board[r1][tc];
      if (target && target.color === enemy) {
        if (r1 === promoRow) push(r1, tc, { isPromo: true });
        else push(r1, tc);
      } else if (s.ep && s.ep.r === r1 && s.ep.c === tc) {
        push(r1, tc, { epCapture: true });
      }
    }
  } else if (p.type === 'n') {
    const deltas = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of deltas) {
      const tr = r + dr;
      const tc = c + dc;
      if (!inBounds(tr, tc)) continue;
      const t = s.board[tr][tc];
      if (!t || t.color === enemy) push(tr, tc);
    }
  } else if (p.type === 'b' || p.type === 'r' || p.type === 'q') {
    const dirs = [];
    if (p.type === 'b' || p.type === 'q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    if (p.type === 'r' || p.type === 'q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    for (const [dr, dc] of dirs) {
      let tr = r + dr;
      let tc = c + dc;
      while (inBounds(tr, tc)) {
        const t = s.board[tr][tc];
        if (!t) {
          push(tr, tc);
        } else {
          if (t.color === enemy) push(tr, tc);
          break;
        }
        tr += dr;
        tc += dc;
      }
    }
  } else if (p.type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const tr = r + dr;
        const tc = c + dc;
        if (!inBounds(tr, tc)) continue;
        const t = s.board[tr][tc];
        if (!t || t.color === enemy) push(tr, tc);
      }
    }
    // Castling
    const homeRow = p.color === 'w' ? 7 : 0;
    if (r === homeRow && c === 4 && !isSquareAttacked(s.board, homeRow, 4, enemy)) {
      const canK = p.color === 'w' ? s.castling.wK : s.castling.bK;
      const canQ = p.color === 'w' ? s.castling.wQ : s.castling.bQ;
      if (
        canK &&
        !s.board[homeRow][5] &&
        !s.board[homeRow][6] &&
        s.board[homeRow][7]?.type === 'r' &&
        s.board[homeRow][7]?.color === p.color &&
        !isSquareAttacked(s.board, homeRow, 5, enemy) &&
        !isSquareAttacked(s.board, homeRow, 6, enemy)
      ) {
        push(homeRow, 6, { castle: 'K' });
      }
      if (
        canQ &&
        !s.board[homeRow][3] &&
        !s.board[homeRow][2] &&
        !s.board[homeRow][1] &&
        s.board[homeRow][0]?.type === 'r' &&
        s.board[homeRow][0]?.color === p.color &&
        !isSquareAttacked(s.board, homeRow, 3, enemy) &&
        !isSquareAttacked(s.board, homeRow, 2, enemy)
      ) {
        push(homeRow, 2, { castle: 'Q' });
      }
    }
  }

  return moves;
}

function getLegalMovesForSquare(s, r, c) {
  const p = s.board[r][c];
  if (!p || p.color !== s.turn) return [];
  const pseudo = generatePseudoMoves(s, r, c);
  return pseudo.filter((m) => {
    const testMove = m.isPromo ? { ...m, promo: 'q' } : m;
    const { state: ns } = applyMove(s, testMove);
    return !isInCheck(ns.board, p.color);
  });
}

function getAllLegalMoves(s, expandPromo = false) {
  const list = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = s.board[r][c];
      if (!p || p.color !== s.turn) continue;
      for (const m of getLegalMovesForSquare(s, r, c)) {
        if (expandPromo && m.isPromo) {
          for (const pr of ['q', 'r', 'b', 'n']) list.push({ ...m, promo: pr });
        } else {
          list.push(m);
        }
      }
    }
  }
  return list;
}

function isInsufficientMaterial(board) {
  const pieces = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.type !== 'k') pieces.push({ ...p, r, c });
    }
  }
  if (pieces.length === 0) return true;
  if (pieces.length === 1 && (pieces[0].type === 'b' || pieces[0].type === 'n')) return true;
  if (
    pieces.length === 2 &&
    pieces[0].type === 'b' &&
    pieces[1].type === 'b' &&
    pieces[0].color !== pieces[1].color
  ) {
    const s0 = (pieces[0].r + pieces[0].c) % 2;
    const s1 = (pieces[1].r + pieces[1].c) % 2;
    if (s0 === s1) return true;
  }
  return false;
}

function evaluateBoard(s) {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = s.board[r][c];
      if (!p) continue;
      const idx = p.color === 'w' ? r * 8 + c : (7 - r) * 8 + c;
      const val = PIECE_VAL[p.type] + PST[p.type][idx];
      score += p.color === 'w' ? val : -val;
    }
  }
  return score;
}

function chooseBestMove(s, depth = 2) {
  const moves = getAllLegalMoves(s, true);
  if (!moves.length) return null;

  const maximizing = s.turn === 'w';
  // Order captures first for better alpha-beta pruning
  moves.sort((a, b) => {
    const ca = s.board[a.to.r][a.to.c] ? PIECE_VAL[s.board[a.to.r][a.to.c].type] : 0;
    const cb = s.board[b.to.r][b.to.c] ? PIECE_VAL[s.board[b.to.r][b.to.c].type] : 0;
    const pa = a.promo ? PIECE_VAL[a.promo] : 0;
    const pb = b.promo ? PIECE_VAL[b.promo] : 0;
    return cb + pb - (ca + pa);
  });

  function minimax(st, d, alpha, beta, isMax) {
    const legal = getAllLegalMoves(st, true);
    if (!legal.length) {
      if (isInCheck(st.board, st.turn)) {
        return isMax ? -99999 - d : 99999 + d;
      }
      return 0;
    }
    if (d === 0) return evaluateBoard(st);

    if (isMax) {
      let best = -Infinity;
      for (const m of legal) {
        const { state: ns } = applyMove(st, m.isPromo ? { ...m, promo: m.promo || 'q' } : m);
        const sc = minimax(ns, d - 1, alpha, beta, false);
        if (sc > best) best = sc;
        if (sc > alpha) alpha = sc;
        if (beta <= alpha) break;
      }
      return best;
    }
    let best = Infinity;
    for (const m of legal) {
      const { state: ns } = applyMove(st, m.isPromo ? { ...m, promo: m.promo || 'q' } : m);
      const sc = minimax(ns, d - 1, alpha, beta, true);
      if (sc < best) best = sc;
      if (sc < beta) beta = sc;
      if (beta <= alpha) break;
    }
    return best;
  }

  let bestScore = maximizing ? -Infinity : Infinity;
  let candidates = [];
  for (const m of moves) {
    const { state: ns } = applyMove(s, m.isPromo ? { ...m, promo: m.promo || 'q' } : m);
    const sc = minimax(ns, depth - 1, -Infinity, Infinity, !maximizing);
    if ((maximizing && sc > bestScore) || (!maximizing && sc < bestScore)) {
      bestScore = sc;
      candidates = [m];
    } else if (Math.abs(sc - bestScore) <= 8) {
      candidates.push(m);
    }
  }
  return candidates[Math.floor(Math.random() * candidates.length)] || moves[0];
}

function toNotation(piece, move, captured, isCheck, isMate) {
  let san = '';
  if (move.castle === 'K') san = 'O-O';
  else if (move.castle === 'Q') san = 'O-O-O';
  else {
    if (piece.type !== 'p') san += piece.type.toUpperCase();
    else if (captured) san += FILES[move.from.c];
    if (captured) san += 'x';
    san += FILES[move.to.c] + RANKS[move.to.r];
    if (move.promo) san += `=${move.promo.toUpperCase()}`;
  }
  if (isMate) san += '#';
  else if (isCheck) san += '+';
  return san;
}

/* ---------- Crisp Vector Chess Piece Renderer ---------- */
function drawPiece(ctx, type, color, cx, cy, size) {
  const isW = color === 'w';
  const fill = isW ? '#f8f5ec' : '#1b202d';
  const stroke = isW ? '#1e2433' : '#94a3b8';
  const accent = isW ? '#dfd6c2' : '#0f131c';
  const s = size * 0.01; // pieces drawn in ~[-50..50] space

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);

  // Subtle drop shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;

  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawBase = (y = 36, halfW = 28) => {
    ctx.beginPath();
    ctx.roundRect(-halfW, y - 8, halfW * 2, 10, 4);
    ctx.fill();
    ctx.stroke();
  };

  if (type === 'p') {
    drawBase(35, 22);
    ctx.beginPath();
    ctx.moveTo(-16, 27);
    ctx.quadraticCurveTo(-12, 8, -7, -2);
    ctx.lineTo(7, -2);
    ctx.quadraticCurveTo(12, 8, 16, 27);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-12, -8, 24, 7, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -19, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (type === 'r') {
    drawBase(36, 25);
    ctx.beginPath();
    ctx.moveTo(-18, 28);
    ctx.lineTo(-14, -10);
    ctx.lineTo(14, -10);
    ctx.lineTo(18, 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Battlements
    ctx.beginPath();
    ctx.moveTo(-21, -10);
    ctx.lineTo(-21, -29);
    ctx.lineTo(-12, -29);
    ctx.lineTo(-12, -21);
    ctx.lineTo(-5, -21);
    ctx.lineTo(-5, -29);
    ctx.lineTo(5, -29);
    ctx.lineTo(5, -21);
    ctx.lineTo(12, -21);
    ctx.lineTo(12, -29);
    ctx.lineTo(21, -29);
    ctx.lineTo(21, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Detail groove
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = accent;
    ctx.fillRect(-13, 19, 26, 4);
  } else if (type === 'n') {
    drawBase(36, 25);
    ctx.beginPath();
    ctx.moveTo(-17, 28);
    ctx.quadraticCurveTo(-15, 6, -4, -3);
    ctx.lineTo(-12, 2);
    ctx.quadraticCurveTo(-22, 6, -24, -4);
    ctx.lineTo(-14, -18);
    ctx.quadraticCurveTo(-8, -28, -2, -33);
    ctx.lineTo(3, -24);
    ctx.quadraticCurveTo(18, -22, 22, -4);
    ctx.quadraticCurveTo(23, 14, 17, 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Eye & mane line
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = stroke;
    ctx.beginPath();
    ctx.arc(-8, -15, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(4, -18);
    ctx.quadraticCurveTo(12, -8, 12, 16);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (type === 'b') {
    drawBase(36, 24);
    ctx.beginPath();
    ctx.moveTo(-16, 28);
    ctx.quadraticCurveTo(-12, 12, -8, 2);
    ctx.lineTo(8, 2);
    ctx.quadraticCurveTo(12, 12, 16, 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Collar
    ctx.beginPath();
    ctx.roundRect(-14, -3, 28, 7, 3.5);
    ctx.fill();
    ctx.stroke();
    // Mitre
    ctx.beginPath();
    ctx.moveTo(-12, -3);
    ctx.quadraticCurveTo(-20, -18, 0, -32);
    ctx.quadraticCurveTo(20, -18, 12, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Top knob
    ctx.beginPath();
    ctx.arc(0, -35, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Slit
    ctx.shadowColor = 'transparent';
    ctx.beginPath();
    ctx.moveTo(-5, -20);
    ctx.lineTo(6, -9);
    ctx.stroke();
  } else if (type === 'q') {
    drawBase(36, 27);
    ctx.beginPath();
    ctx.moveTo(-20, 28);
    ctx.lineTo(-27, -14);
    ctx.lineTo(-12, 4);
    ctx.lineTo(-11, -24);
    ctx.lineTo(0, -2);
    ctx.lineTo(11, -24);
    ctx.lineTo(12, 4);
    ctx.lineTo(27, -14);
    ctx.lineTo(20, 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Crown pearls
    for (const [px, py] of [[-27, -17], [-11, -27], [0, -31], [11, -27], [27, -17]]) {
      ctx.beginPath();
      ctx.arc(px, py, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = accent;
    ctx.fillRect(-18, 19, 36, 4);
  } else if (type === 'k') {
    drawBase(36, 27);
    // Cross
    ctx.beginPath();
    ctx.moveTo(0, -42);
    ctx.lineTo(0, -22);
    ctx.moveTo(-8, -34);
    ctx.lineTo(8, -34);
    ctx.lineWidth = 4.2;
    ctx.stroke();
    ctx.lineWidth = 3.2;
    // Crown body
    ctx.beginPath();
    ctx.moveTo(-18, 28);
    ctx.quadraticCurveTo(-28, 2, -22, -12);
    ctx.quadraticCurveTo(-12, -24, 0, -14);
    ctx.quadraticCurveTo(12, -24, 22, -12);
    ctx.quadraticCurveTo(28, 2, 18, 28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowColor = 'transparent';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, 18);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(-17, 19, 34, 4);
  }

  ctx.restore();
}

export function mount(canvas, hooks) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  // Layout constants
  const SQ = 60;
  const BOARD_SIZE = SQ * 8; // 480
  const BX = 44;
  const BY = (H - BOARD_SIZE) / 2; // 30
  const PX = BX + BOARD_SIZE + 34; // Sidebar x = 558
  const PW = W - PX - 28; // Sidebar width = 374

  let alive = true;
  let started = false;
  let vsAI = false;
  let flipped = false;
  let gameOver = false;
  let aiThinking = false;
  let aiTimer = null;
  let raf = null;
  let totalWins = 0;

  let st = createInitialState();
  let history = []; // snapshots for undo
  let moveLog = []; // [{ num, w, b }]
  let capturedW = []; // white pieces captured by black
  let capturedB = []; // black pieces captured by white
  let posCounts = new Map();

  let selected = null; // { r, c }
  let legalMoves = [];
  let pendingPromo = null; // { move, options: ['q','r','b','n'] }
  let dragging = null; // { from, piece, x, y }
  let buttons = []; // clickable sidebar buttons

  function recordPos() {
    const k = positionKey(st);
    posCounts.set(k, (posCounts.get(k) || 0) + 1);
  }

  function resetGame() {
    if (aiTimer) {
      clearTimeout(aiTimer);
      aiTimer = null;
    }
    st = createInitialState();
    history = [];
    moveLog = [];
    capturedW = [];
    capturedB = [];
    posCounts = new Map();
    recordPos();
    selected = null;
    legalMoves = [];
    pendingPromo = null;
    dragging = null;
    gameOver = false;
    aiThinking = false;
    hooks.onScore(totalWins);
  }

  function boardToScreen(r, c) {
    const sr = flipped ? 7 - r : r;
    const sc = flipped ? 7 - c : c;
    return { x: BX + sc * SQ, y: BY + sr * SQ };
  }

  function screenToBoard(mx, my) {
    const sc = Math.floor((mx - BX) / SQ);
    const sr = Math.floor((my - BY) / SQ);
    if (sc < 0 || sc > 7 || sr < 0 || sr > 7) return null;
    return { r: flipped ? 7 - sr : sr, c: flipped ? 7 - sc : sc };
  }

  function finalizeMove(move) {
    history.push({
      state: cloneState(st),
      moveLog: moveLog.map((e) => ({ ...e })),
      capturedW: [...capturedW],
      capturedB: [...capturedB],
      posCounts: new Map(posCounts),
    });

    const { state: ns, captured, piece } = applyMove(st, move);
    st = ns;
    if (captured) {
      if (captured.color === 'w') capturedW.push(captured.type);
      else capturedB.push(captured.type);
    }
    recordPos();

    const nextLegal = getAllLegalMoves(st, false);
    const check = isInCheck(st.board, st.turn);
    const mate = check && nextLegal.length === 0;
    const san = toNotation(piece, move, captured, check, mate);

    if (piece.color === 'w') {
      moveLog.push({ num: history.length > 0 ? Math.ceil(history.length / 2) : 1, w: san, b: '' });
    } else if (moveLog.length > 0) {
      moveLog[moveLog.length - 1].b = san;
    }

    selected = null;
    legalMoves = [];
    pendingPromo = null;

    // Sound effects
    if (mate) hooks.sfx.win();
    else if (check) hooks.sfx.flip();
    else if (move.castle) hooks.sfx.boost();
    else if (captured) hooks.sfx.hit();
    else hooks.sfx.pop();

    // Check game end conditions
    const curKey = positionKey(st);
    const threefold = (posCounts.get(curKey) || 0) >= 3;
    const fifty = st.halfmove >= 100;
    const insuff = isInsufficientMaterial(st.board);

    if (mate) {
      gameOver = true;
      const winner = opp(st.turn);
      const winnerLabel = winner === 'w' ? 'White' : vsAI ? 'Zola AI (Black)' : 'Black';
      if (winner === 'w' || !vsAI) {
        totalWins++;
        hooks.onScore(totalWins);
      }
      hooks.onWin({
        score: totalWins,
        title: `${winnerLabel} Wins!`,
        text: `Checkmate! ${san} • ${moveLog.length} move${moveLog.length === 1 ? '' : 's'} played.`,
      });
      return;
    }

    if (nextLegal.length === 0) {
      gameOver = true;
      hooks.onGameOver({
        score: totalWins,
        title: 'Draw — Stalemate',
        text: `${st.turn === 'w' ? 'White' : 'Black'} has no legal moves left.`,
      });
      return;
    }

    if (insuff || fifty || threefold) {
      gameOver = true;
      const reason = insuff ? 'Insufficient material' : fifty ? '50-move rule' : 'Threefold repetition';
      hooks.onGameOver({
        score: totalWins,
        title: 'Draw!',
        text: `Match drawn by ${reason}.`,
      });
      return;
    }

    // Trigger AI move if vsAI mode and it's Black's turn
    if (vsAI && st.turn === 'b' && !gameOver) {
      aiThinking = true;
      aiTimer = setTimeout(() => {
        aiTimer = null;
        if (!alive || gameOver || st.turn !== 'b') {
          aiThinking = false;
          return;
        }
        const best = chooseBestMove(st, 2);
        aiThinking = false;
        if (best) finalizeMove(best);
      }, 220);
    }
  }

  function trySelectOrMove(r, c) {
    if (!started || gameOver || aiThinking || pendingPromo) return;
    const clickedPiece = st.board[r][c];

    if (selected) {
      const targetMove = legalMoves.find((m) => m.to.r === r && m.to.c === c);
      if (targetMove) {
        if (targetMove.isPromo) {
          pendingPromo = { move: targetMove, color: st.turn };
          hooks.sfx.click();
          return;
        }
        finalizeMove(targetMove);
        return;
      }
    }

    if (clickedPiece && clickedPiece.color === st.turn) {
      if (vsAI && st.turn === 'b') return;
      selected = { r, c };
      legalMoves = getLegalMovesForSquare(st, r, c);
      hooks.sfx.click();
    } else {
      selected = null;
      legalMoves = [];
    }
  }

  function undoMove() {
    if (!started || pendingPromo || aiThinking || history.length === 0) return;
    if (aiTimer) {
      clearTimeout(aiTimer);
      aiTimer = null;
    }
    const steps = vsAI && history.length >= 2 && st.turn === 'w' ? 2 : 1;
    let snap = null;
    for (let i = 0; i < steps && history.length > 0; i++) {
      snap = history.pop();
    }
    if (!snap) return;
    st = snap.state;
    moveLog = snap.moveLog;
    capturedW = snap.capturedW;
    capturedB = snap.capturedB;
    posCounts = snap.posCounts;
    selected = null;
    legalMoves = [];
    gameOver = false;
    hooks.sfx.click();
  }

  function toggleMode() {
    vsAI = !vsAI;
    hooks.sfx.click();
    if (vsAI && started && !gameOver && st.turn === 'b' && !aiThinking) {
      aiThinking = true;
      aiTimer = setTimeout(() => {
        aiTimer = null;
        if (!alive || gameOver || st.turn !== 'b') {
          aiThinking = false;
          return;
        }
        const best = chooseBestMove(st, 2);
        aiThinking = false;
        if (best) finalizeMove(best);
      }, 220);
    }
  }

  function promoRects() {
    const bw = 288;
    const bh = 112;
    const x = BX + (BOARD_SIZE - bw) / 2;
    const y = BY + (BOARD_SIZE - bh) / 2;
    const opts = ['q', 'r', 'b', 'n'];
    const items = opts.map((type, i) => ({
      type,
      x: x + 16 + i * 66,
      y: y + 36,
      w: 58,
      h: 58,
    }));
    return { box: { x, y, w: bw, h: bh }, items };
  }

  function getCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (W / rect.width),
      y: (e.clientY - rect.top) * (H / rect.height),
    };
  }

  function onPointerDown(e) {
    const { x, y } = getCanvasCoords(e);

    // Check promotion picker
    if (pendingPromo) {
      const { items } = promoRects();
      for (const it of items) {
        if (x >= it.x && x <= it.x + it.w && y >= it.y && y <= it.y + it.h) {
          finalizeMove({ ...pendingPromo.move, promo: it.type });
          return;
        }
      }
      return;
    }

    // Check sidebar buttons
    for (const b of buttons) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        b.onClick();
        return;
      }
    }

    const sq = screenToBoard(x, y);
    if (!sq) {
      selected = null;
      legalMoves = [];
      return;
    }

    const p = st.board[sq.r][sq.c];
    if (
      started &&
      !gameOver &&
      !aiThinking &&
      p &&
      p.color === st.turn &&
      !(vsAI && st.turn === 'b')
    ) {
      // Allow both click-move and drag-drop
      if (selected && selected.r === sq.r && selected.c === sq.c) {
        dragging = { from: sq, piece: p, x, y, startX: x, startY: y, moved: false };
      } else {
        selected = sq;
        legalMoves = getLegalMovesForSquare(st, sq.r, sq.c);
        dragging = { from: sq, piece: p, x, y, startX: x, startY: y, moved: false };
        hooks.sfx.click();
      }
      return;
    }

    trySelectOrMove(sq.r, sq.c);
  }

  function onPointerMove(e) {
    if (!dragging) return;
    const { x, y } = getCanvasCoords(e);
    if (Math.hypot(x - dragging.startX, y - dragging.startY) > 5) dragging.moved = true;
    dragging.x = x;
    dragging.y = y;
  }

  function onPointerUp(e) {
    if (!dragging) return;
    const { x, y } = getCanvasCoords(e);
    const d = dragging;
    dragging = null;
    if (!d.moved) return;

    const sq = screenToBoard(x, y);
    if (!sq) return;
    if (sq.r === d.from.r && sq.c === d.from.c) return;
    trySelectOrMove(sq.r, sq.c);
  }

  function onKey(e) {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (k === 'z') undoMove();
    else if (k === 'f') {
      flipped = !flipped;
      hooks.sfx.click();
    } else if (k === 'm') toggleMode();
  }

  function renderCapturedRow(list, x, y, color) {
    const order = { q: 1, r: 2, b: 3, n: 4, p: 5 };
    const sorted = [...list].sort((a, b) => order[a] - order[b]);
    sorted.slice(0, 12).forEach((t, i) => {
      drawPiece(ctx, t, color, x + i * 20, y, 22);
    });
  }

  function materialScore() {
    let w = 0;
    let b = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = st.board[r][c];
        if (!p) continue;
        if (p.color === 'w') w += MAT_VAL[p.type];
        else b += MAT_VAL[p.type];
      }
    }
    return w - b;
  }

  function render() {
    // Ambient midnight-emerald backdrop
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0d1522');
    bg.addColorStop(1, '#121a28');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle radial glow behind board
    const glow = ctx.createRadialGradient(BX + BOARD_SIZE / 2, H / 2, 40, BX + BOARD_SIZE / 2, H / 2, 340);
    glow.addColorStop(0, 'rgba(16, 240, 184, 0.08)');
    glow.addColorStop(1, 'rgba(16, 240, 184, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Board frame
    ctx.fillStyle = '#2b241d';
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(BX - 12, BY - 12, BOARD_SIZE + 24, BOARD_SIZE + 24, 16);
    ctx.fill();
    ctx.stroke();

    const inCheckNow = isInCheck(st.board, st.turn);
    const checkKing = inCheckNow ? findKing(st.board, st.turn) : null;

    // Draw 64 squares
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const { x, y } = boardToScreen(r, c);
        const light = (r + c) % 2 === 0;
        ctx.fillStyle = light ? '#ebecd0' : '#739552';
        ctx.fillRect(x, y, SQ, SQ);

        // Last move highlight
        if (
          st.lastMove &&
          ((st.lastMove.from.r === r && st.lastMove.from.c === c) ||
            (st.lastMove.to.r === r && st.lastMove.to.c === c))
        ) {
          ctx.fillStyle = light ? 'rgba(246, 232, 102, 0.52)' : 'rgba(202, 206, 62, 0.52)';
          ctx.fillRect(x, y, SQ, SQ);
        }

        // Selected highlight
        if (selected && selected.r === r && selected.c === c) {
          ctx.fillStyle = 'rgba(16, 240, 184, 0.42)';
          ctx.fillRect(x, y, SQ, SQ);
        }

        // Check highlight
        if (checkKing && checkKing.r === r && checkKing.c === c) {
          const cg = ctx.createRadialGradient(x + SQ / 2, y + SQ / 2, 4, x + SQ / 2, y + SQ / 2, SQ * 0.6);
          cg.addColorStop(0, 'rgba(239, 68, 68, 0.92)');
          cg.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = cg;
          ctx.fillRect(x, y, SQ, SQ);
        }
      }
    }

    // Coordinates along board edges
    ctx.font = '700 11px Plus Jakarta Sans, sans-serif';
    for (let i = 0; i < 8; i++) {
      const rIdx = flipped ? 7 - i : i;
      const cIdx = flipped ? 7 - i : i;
      const rankLight = (rIdx + (flipped ? 7 : 0)) % 2 === 0;
      ctx.fillStyle = rankLight ? '#739552' : '#ebecd0';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(RANKS[rIdx], BX + 4, BY + i * SQ + 3);

      const fileLight = ((flipped ? 0 : 7) + cIdx) % 2 === 0;
      ctx.fillStyle = fileLight ? '#739552' : '#ebecd0';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(FILES[cIdx], BX + (i + 1) * SQ - 4, BY + BOARD_SIZE - 3);
    }

    // Pieces
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (dragging && dragging.moved && dragging.from.r === r && dragging.from.c === c) continue;
        const p = st.board[r][c];
        if (!p) continue;
        const { x, y } = boardToScreen(r, c);
        drawPiece(ctx, p.type, p.color, x + SQ / 2, y + SQ / 2 + 2, SQ * 0.92);
      }
    }

    // Legal move hints
    for (const m of legalMoves) {
      const { x, y } = boardToScreen(m.to.r, m.to.c);
      const isCapture = Boolean(st.board[m.to.r][m.to.c]) || Boolean(m.epCapture);
      if (isCapture) {
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.36)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(x + SQ / 2, y + SQ / 2, SQ * 0.42, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.beginPath();
        ctx.arc(x + SQ / 2, y + SQ / 2, SQ * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Dragged piece on top
    if (dragging && dragging.moved) {
      drawPiece(ctx, dragging.piece.type, dragging.piece.color, dragging.x, dragging.y, SQ * 1.04);
    }

    // ---------- Right Sidebar Panel ----------
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(PX, BY, PW, BOARD_SIZE, 16);
    ctx.fill();
    ctx.stroke();

    // Header & Turn Status
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 11px Plus Jakarta Sans, sans-serif';
    ctx.fillText('ZOLA CHESS • CLASSIC 2D', PX + 20, BY + 26);

    const turnColor = st.turn === 'w' ? '#f8f5ec' : '#1b202d';
    ctx.fillStyle = turnColor;
    ctx.strokeStyle = st.turn === 'w' ? '#334155' : '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(PX + 32, BY + 58, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = inCheckNow ? '#ff6b6b' : '#f8fafc';
    ctx.font = '800 20px Outfit, sans-serif';
    let statusText = st.turn === 'w' ? 'White to move' : 'Black to move';
    if (gameOver) statusText = 'Match Finished';
    else if (aiThinking) statusText = 'AI is thinking...';
    else if (inCheckNow) statusText = `${st.turn === 'w' ? 'White' : 'Black'} in Check!`;
    ctx.fillText(statusText, PX + 52, BY + 59);

    // Mode & Action buttons
    buttons = [];
    const btnY = BY + 92;
    const drawBtn = (bx, by, bw, bh, label, active, onClick) => {
      ctx.fillStyle = active ? 'rgba(16, 240, 184, 0.16)' : 'rgba(255,255,255,0.06)';
      ctx.strokeStyle = active ? 'rgba(16, 240, 184, 0.5)' : 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = active ? '#10f0b8' : '#e2e8f0';
      ctx.font = '700 12px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, bx + bw / 2, by + bh / 2 + 1);
      ctx.textAlign = 'left';
      buttons.push({ x: bx, y: by, w: bw, h: bh, onClick });
    };

    const third = (PW - 40 - 16) / 3;
    drawBtn(PX + 20, btnY, third, 36, vsAI ? 'vs AI (M)' : '2-Player (M)', vsAI, toggleMode);
    drawBtn(PX + 20 + third + 8, btnY, third, 36, 'Undo (Z)', false, undoMove);
    drawBtn(PX + 20 + (third + 8) * 2, btnY, third, 36, 'Flip (F)', flipped, () => {
      flipped = !flipped;
      hooks.sfx.click();
    });

    // Captured pieces section
    const mat = materialScore();
    const capY = BY + 150;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.roundRect(PX + 20, capY, PW - 40, 74, 12);
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 11px Plus Jakarta Sans, sans-serif';
    ctx.fillText(`WHITE CAPTURED${mat > 0 ? `  +${mat}` : ''}`, PX + 32, capY + 14);
    renderCapturedRow(capturedB, PX + 40, capY + 28, 'b');

    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`BLACK CAPTURED${mat < 0 ? `  +${-mat}` : ''}`, PX + 32, capY + 48);
    renderCapturedRow(capturedW, PX + 40, capY + 62, 'w');

    // Move history box
    const logY = BY + 240;
    const logH = 196;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.roundRect(PX + 20, logY, PW - 40, logH, 12);
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 11px Plus Jakarta Sans, sans-serif';
    ctx.fillText('MOVES', PX + 32, logY + 18);

    const visible = moveLog.slice(-8);
    ctx.font = '600 13px Plus Jakarta Sans, sans-serif';
    if (!visible.length) {
      ctx.fillStyle = 'rgba(148,163,184,0.55)';
      ctx.fillText('Click or drag a white piece to begin.', PX + 32, logY + 46);
    } else {
      visible.forEach((m, i) => {
        const y = logY + 42 + i * 20;
        ctx.fillStyle = '#64748b';
        ctx.fillText(`${m.num}.`, PX + 32, y);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(m.w || '', PX + 68, y);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(m.b || '', PX + 160, y);
      });
    }

    // Bottom hint
    ctx.fillStyle = 'rgba(148,163,184,0.75)';
    ctx.font = '600 11px Plus Jakarta Sans, sans-serif';
    ctx.fillText('Click or Drag • R = Restart', PX + 20, BY + BOARD_SIZE - 22);
    ctx.textAlign = 'right';
    ctx.fillText(`Wins: ${totalWins}`, PX + PW - 20, BY + BOARD_SIZE - 22);
    ctx.textAlign = 'left';

    // Promotion overlay
    if (pendingPromo) {
      ctx.fillStyle = 'rgba(6, 10, 18, 0.55)';
      ctx.fillRect(BX, BY, BOARD_SIZE, BOARD_SIZE);
      const { box, items } = promoRects();
      ctx.fillStyle = '#151c2c';
      ctx.strokeStyle = '#10f0b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(box.x, box.y, box.w, box.h, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 13px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PROMOTE PAWN', box.x + box.w / 2, box.y + 19);
      ctx.textAlign = 'left';

      for (const it of items) {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(it.x, it.y, it.w, it.h, 10);
        ctx.fill();
        ctx.stroke();
        drawPiece(ctx, it.type, pendingPromo.color, it.x + it.w / 2, it.y + it.h / 2 + 2, 50);
      }
    }

    if (alive) raf = requestAnimationFrame(render);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('keydown', onKey);

  resetGame();
  hooks.showStartOverlay(
    'Classic 2D Chess — Click or drag pieces. Full rules (castling, en passant, promotion). Switch 2-Player or vs AI anytime!'
  );
  raf = requestAnimationFrame(render);

  return {
    start() {
      started = true;
    },
    restart() {
      resetGame();
      started = true;
    },
    destroy() {
      alive = false;
      if (aiTimer) clearTimeout(aiTimer);
      if (raf) cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKey);
    },
  };
}
