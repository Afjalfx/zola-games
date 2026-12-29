// Lightweight localStorage persistence layer
// Scale tip: mirror these methods to Supabase for cross-device cloud saves later.

const KEY_SCORES = 'zola_scores_v1';
const KEY_FAVS = 'zola_favs_v1';
const KEY_RECENT = 'zola_recent_v1';
const KEY_MUTED = 'zola_muted_v1';

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

export function getBestScore(gameId) {
  const scores = readJSON(KEY_SCORES, {});
  return Number(scores[gameId] || 0);
}

export function saveBestScore(gameId, score) {
  const scores = readJSON(KEY_SCORES, {});
  const val = Math.floor(Number(score) || 0);
  if (val > (scores[gameId] || 0)) {
    scores[gameId] = val;
    writeJSON(KEY_SCORES, scores);
    return true;
  }
  return false;
}

export function getFavorites() {
  return readJSON(KEY_FAVS, []);
}

export function toggleFavorite(gameId) {
  const favs = getFavorites();
  const idx = favs.indexOf(gameId);
  let active = false;
  if (idx >= 0) {
    favs.splice(idx, 1);
  } else {
    favs.push(gameId);
    active = true;
  }
  writeJSON(KEY_FAVS, favs);
  return active;
}

export function getRecent() {
  return readJSON(KEY_RECENT, []);
}

export function pushRecent(gameId) {
  const list = getRecent().filter((id) => id !== gameId);
  list.unshift(gameId);
  writeJSON(KEY_RECENT, list.slice(0, 5));
}

export function clearRecent() {
  writeJSON(KEY_RECENT, []);
}

export function getMuted() {
  return readJSON(KEY_MUTED, false) === true;
}

export function setMuted(muted) {
  writeJSON(KEY_MUTED, Boolean(muted));
}
