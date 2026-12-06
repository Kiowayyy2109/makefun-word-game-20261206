// WORDFORGE rules: one 90-second round of fusing fragments into compound
// words. No DOM in here: this module is the whole rulebook, and ui.js is
// the only file that touches the page, so the rules can be tested headless.
import { buildTray, fuseWord, pairsInTray, refillTiles, makeRng, COMPOUNDS, ensurePair, ensureFreshPair } from './words.js';

export const ROUND_SECONDS = 90;
export const TRAY_SIZE = 12;
export const HINTS_PER_GAME = 3;
export const WILD_CHANCE = 0.12; // a fused tile sometimes comes back wild

// A wild tile (★) fuses with any fragment and counts as that fragment's
// partner, for half the points. It keeps a dead tray alive.
export const WILD = '★';

export function createGame(seed = 1) {
  const rng = makeRng(seed);
  return {
    phase: 'start', // start | play | end
    rng,
    seed,
    tiles: [],
    selected: [], // tile indexes, at most two
    found: [], // { word, points, chain } newest first
    score: 0,
    streak: 0,
    bestStreak: 0,
    chain: 0, // consecutive fused words sharing a fragment
    bestChain: 0,
    lastParts: [], // fragments of the last fused word, for chain checks
    attempts: 0,
    hits: 0,
    hintsLeft: HINTS_PER_GAME,
    hintPair: null, // [i, j] highlighted by the current hint, if any
    timeLeft: ROUND_SECONDS,
    message: '',
    messageKind: '', // '' | 'good' | 'bad' | 'info'
    wildUsed: 0,
  };
}

export function startGame(game) {
  game.phase = 'play';
  game.tiles = buildTray(game.rng, TRAY_SIZE);
  game.selected = [];
  game.found = [];
  game.score = 0;
  game.streak = 0;
  game.bestStreak = 0;
  game.chain = 0;
  game.bestChain = 0;
  game.lastParts = [];
  game.attempts = 0;
  game.hits = 0;
  game.hintsLeft = HINTS_PER_GAME;
  game.hintPair = null;
  game.timeLeft = ROUND_SECONDS;
  game.wildUsed = 0;
  setMessage(game, 'Fuse two fragments into a real word!', 'info');
  return game;
}

// Points for a fused word: 5 per letter, a streak multiplier that grows
// 10% per consecutive hit and caps at double, +15 when the word shares a
// fragment with the previous one (a chain), and half points when a wild
// tile did the work.
export function scoreFor(word, streak, chained, wild) {
  let points = word.length * 5;
  const mult = Math.min(2, 1 + 0.1 * Math.max(0, streak - 1));
  points = Math.round(points * mult);
  if (chained) points += 15;
  if (wild) points = Math.max(5, Math.round(points / 2));
  return points;
}

export function gradeFor(score, words) {
  if (score >= 1600 || words >= 18) return 'S';
  if (score >= 1100 || words >= 13) return 'A';
  if (score >= 650 || words >= 9) return 'B';
  if (score >= 350 || words >= 5) return 'C';
  return 'D';
}

function setMessage(game, text, kind) {
  game.message = text;
  game.messageKind = kind;
}

export function selectTile(game, index) {
  if (game.phase !== 'play' || index < 0 || index >= game.tiles.length) return;
  const at = game.selected.indexOf(index);
  if (at >= 0) {
    game.selected.splice(at, 1);
    return;
  }
  if (game.selected.length >= 2) game.selected.shift();
  game.selected.push(index);
  if (game.selected.length === 2) fuseSelected(game);
}

export function fuseSelected(game) {
  if (game.selected.length !== 2) return;
  const [i, j] = game.selected;
  const a = game.tiles[i];
  const b = game.tiles[j];
  game.selected = [];

  let word = fuseWord(a, b);
  let wild = false;
  if (!word && (a === WILD || b === WILD)) {
    // Wild fuses with any fragment that belongs to some compound: it
    // becomes the compound's other half and the word still counts.
    // It prefers a word not forged yet this game.
    const other = a === WILD ? b : a;
    const match = wordForWild(other, new Set(game.found.map((f) => f.word)));
    if (match) {
      word = match;
      wild = true;
    }
  }
  if (!word) {
    game.attempts += 1;
    game.streak = 0;
    game.chain = 0;
    game.lastParts = [];
    setMessage(game, `${a} + ${b} is not a word — streak lost.`, 'bad');
    return;
  }
  if (game.found.some((f) => f.word === word)) {
    // A repeat is not a miss: no penalty, no points, the tiles stay.
    // The tray is kept fresh elsewhere, so a new word is always on it.
    setMessage(game, `${word} is already forged — find a fresh word!`, 'info');
    return;
  }

  game.attempts += 1;
  const parts = [a, b];
  const chained = game.lastParts.length > 0 &&
    parts.some((p) => game.lastParts.includes(p));
  game.chain = chained ? game.chain + 1 : 1;
  game.bestChain = Math.max(game.bestChain, game.chain);
  game.streak += 1;
  game.bestStreak = Math.max(game.bestStreak, game.streak);
  game.hits += 1;
  if (wild) game.wildUsed += 1;
  const points = scoreFor(word, game.streak, chained, wild);
  game.score += points;
  game.found.unshift({ word, points, chain: game.chain, wild });
  game.lastParts = parts;
  game.hintPair = null;
  setMessage(
    game,
    `${word}! +${points}${chained ? ` — chain ×${game.chain}!` : ''}${wild ? ' (wild)' : ''}`,
    'good',
  );

  // The fused tiles leave; fresh ones drop in. Sometimes one comes back
  // as a wild tile to keep the tray interesting. The tray is never left
  // without a fuseable pair, and never with only words already forged,
  // even if the wild ate the only fresh one.
  const kept = game.tiles.filter((_, idx) => idx !== i && idx !== j);
  let next = refillTiles(game.rng, kept, 2);
  if (game.rng() < WILD_CHANCE) {
    const spot = Math.floor(game.rng() * next.length);
    next[spot] = WILD;
  }
  game.tiles = ensureFreshPair(game.rng, ensurePair(game.rng, next), new Set(game.found.map((f) => f.word)));
}

// The compound a wild tile makes with `other`, or null when `other`
// belongs to no compound at all (a filler with no partner anywhere).
// Prefers a word not in `forged` yet, so the wild opens a fresh word.
export function wordForWild(other, forged = new Set()) {
  const fresh = COMPOUNDS.find(([x, y]) => (x === other || y === other) && !forged.has(x + y));
  if (fresh) return fresh[0] + fresh[1];
  const hit = COMPOUNDS.find(([x, y]) => x === other || y === other);
  return hit ? hit[0] + hit[1] : null;
}

export function useHint(game) {
  if (game.phase !== 'play' || game.hintsLeft <= 0) return false;
  const pairs = pairsInTray(game.tiles);
  if (pairs.length === 0) return false;
  const pick = pairs[Math.floor(game.rng() * pairs.length)];
  game.hintsLeft -= 1;
  game.hintPair = [pick.i, pick.j];
  setMessage(game, `Hint: ${game.tiles[pick.i]} + ${game.tiles[pick.j]} make ${pick.word}.`, 'info');
  return true;
}

export function clearSelection(game) {
  game.selected = [];
}

export function tick(game, dtSeconds) {
  if (game.phase !== 'play') return;
  game.timeLeft = Math.max(0, game.timeLeft - dtSeconds);
  if (game.timeLeft <= 0) {
    game.phase = 'end';
    game.selected = [];
    game.hintPair = null;
  }
}

export function accuracy(game) {
  if (game.attempts === 0) return 100;
  return Math.round((game.hits / game.attempts) * 100);
}

export function bestScoreKey() { return 'wordforge-best'; }
