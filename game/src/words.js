// WORDFORGE word bank: every compound word the game knows, as the two
// fragments a player must fuse. Parts repeat across words on purpose:
// SUN builds SUNFLOWER, SUNSHINE, SUNSET and SUNLIGHT, so one tile can
// belong to several words and the tray always hides more than one answer.
export const COMPOUNDS = [
  ['SUN', 'FLOWER'], ['SUN', 'SHINE'], ['SUN', 'SET'], ['SUN', 'RISE'],
  ['SUN', 'BEAM'], ['SUN', 'LIGHT'],
  ['RAIN', 'BOW'], ['RAIN', 'DROP'], ['RAIN', 'FALL'], ['RAIN', 'COAT'],
  ['MOON', 'LIGHT'], ['MOON', 'BEAM'], ['MOON', 'SHINE'],
  ['STAR', 'FISH'], ['STAR', 'LIGHT'], ['STAR', 'DUST'],
  ['FIRE', 'FLY'], ['FIRE', 'WORK'], ['FIRE', 'PLACE'], ['FIRE', 'BALL'],
  ['SNOW', 'BALL'], ['SNOW', 'FLAKE'], ['SNOW', 'MAN'], ['SNOW', 'FALL'],
  ['BUTTER', 'FLY'], ['BUTTER', 'CUP'],
  ['CUP', 'CAKE'], ['TEA', 'CUP'], ['TEA', 'POT'], ['TEA', 'SPOON'],
  ['FLOWER', 'POT'], ['WILD', 'FLOWER'], ['WILD', 'LIFE'],
  ['LIGHT', 'HOUSE'], ['DAY', 'LIGHT'], ['DAY', 'DREAM'],
  ['FLASH', 'LIGHT'],
  ['GOLD', 'FISH'], ['JELLY', 'FISH'], ['SEA', 'FOOD'],
  ['SEA', 'SHELL'], ['SEA', 'SIDE'],
  ['PAN', 'CAKE'], ['CHEESE', 'CAKE'], ['HONEY', 'CAKE'],
  ['FOOT', 'BALL'], ['FOOT', 'PRINT'], ['FOOT', 'STEP'],
  ['BASE', 'BALL'], ['BASKET', 'BALL'],
  ['FINGER', 'PRINT'], ['HAND', 'SHAKE'], ['HAND', 'MADE'],
  ['MILK', 'SHAKE'], ['HOME', 'WORK'], ['HOME', 'MADE'],
  ['WOOD', 'WORK'], ['NET', 'WORK'],
  ['SUPER', 'MAN'], ['BAT', 'MAN'], ['POST', 'MAN'],
  ['DRAGON', 'FLY'], ['CROSS', 'BOW'], ['EL', 'BOW'],
  ['TEAR', 'DROP'], ['EAR', 'DROP'],
  ['WATER', 'FALL'], ['WATER', 'MELON'], ['NIGHT', 'FALL'],
  ['NIGHT', 'MARE'], ['OVER', 'COAT'],
  ['SAW', 'DUST'], ['CORN', 'FLAKE'],
  ['NOTE', 'BOOK'], ['HAND', 'BOOK'], ['STORY', 'BOOK'],
  ['KEY', 'BOARD'], ['SKATE', 'BOARD'], ['WHITE', 'BOARD'],
  ['KEY', 'CHAIN'], ['DOOR', 'STEP'], ['DOOR', 'BELL'],
  ['TOOTH', 'BRUSH'], ['TOOTH', 'PASTE'], ['HAIR', 'BRUSH'],
  ['HAIR', 'CUT'], ['HONEY', 'MOON'], ['HONEY', 'COMB'],
];

// The word a pair of fragments makes, or null. Order does not matter:
// SUN+FLOWER and FLOWER+SUN both fuse into SUNFLOWER. Two identical
// tiles never fuse: no compound in the bank repeats a fragment.
export function fuseWord(a, b) {
  if (!a || !b || a === b) return null;
  for (const [x, y] of COMPOUNDS) {
    if ((a === x && b === y) || (a === y && b === x)) return x + y;
  }
  return null;
}

// Every distinct fragment in the bank, for fillers and refills.
export const ALL_PARTS = [...new Set(COMPOUNDS.flat())];

// All compounds whose two parts are both present among `tiles`
// (tiles are fragment strings; duplicates count as separate tiles).
export function pairsInTray(tiles) {
  const found = [];
  for (let i = 0; i < tiles.length; i++) {
    for (let j = i + 1; j < tiles.length; j++) {
      const word = fuseWord(tiles[i], tiles[j]);
      if (word) found.push({ i, j, word, a: tiles[i], b: tiles[j] });
    }
  }
  return found;
}

// Small deterministic RNG (mulberry32) so ?seed=N replays the same tray.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Build a tray of `size` fragment tiles that always hides at least
// `minPairs` fuseable pairs. Strategy: deal the parts of a few whole
// compounds, then fill the rest with random parts; re-deal if unlucky.
export function buildTray(rng, size = 12, minPairs = 3) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const picked = shuffle(rng, [...COMPOUNDS]).slice(0, 4);
    const tiles = picked.flat();
    while (tiles.length < size) {
      tiles.push(ALL_PARTS[Math.floor(rng() * ALL_PARTS.length)]);
    }
    const tray = shuffle(rng, tiles.slice(0, size));
    if (pairsInTray(tray).length >= minPairs) return tray;
  }
  // Fallback (practically unreachable): the parts of six compounds.
  return shuffle(rng, [...COMPOUNDS].slice(0, 6).flat()).slice(0, size);
}

// Two fresh tiles to drop in after a fuse, keeping the tray full and
// keeping at least one pair on the table whenever the bank allows it.
export function refillTiles(rng, tiles, count = 2) {
  const next = [...tiles];
  for (let n = 0; n < count; n++) {
    next.push(ALL_PARTS[Math.floor(rng() * ALL_PARTS.length)]);
  }
  return ensurePair(rng, next);
}

// Guarantee the tray hides at least one fuseable pair: if none is on the
// table, plant both halves of a fresh compound over two tiles.
export function ensurePair(rng, tiles) {
  if (pairsInTray(tiles).length > 0) return tiles;
  const next = [...tiles];
  const [x, y] = COMPOUNDS[Math.floor(rng() * COMPOUNDS.length)];
  next[Math.floor(rng() * next.length)] = x;
  let spot = Math.floor(rng() * next.length);
  if (next[spot] === x) spot = (spot + 1) % next.length;
  next[spot] = y;
  return next;
}

// Guarantee the tray hides at least one pair whose word has NOT been
// forged yet: a tray of only repeats would leave the player with no move.
// `forged` is a Set of words already found this game.
export function ensureFreshPair(rng, tiles, forged) {
  const fresh = pairsInTray(tiles).some((p) => !forged.has(p.word));
  if (fresh) return tiles;
  const open = COMPOUNDS.filter(([x, y]) => !forged.has(x + y));
  if (open.length === 0) return tiles;
  const next = [...tiles];
  const [x, y] = open[Math.floor(rng() * open.length)];
  next[Math.floor(rng() * next.length)] = x;
  let spot = Math.floor(rng() * next.length);
  if (next[spot] === x) spot = (spot + 1) % next.length;
  next[spot] = y;
  return next;
}
