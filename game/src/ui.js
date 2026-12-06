// WORDFORGE interface: the only file that touches the page. It renders the
// game state, takes clicks and keys, runs the clock, and stages the three
// screenshot scenes (?shot=start|play|end&seed=N) by playing the real rules
// forward from a fixed seed, never by faking numbers.
import {
  ROUND_SECONDS, WILD, createGame, startGame, selectTile, fuseSelected,
  useHint, clearSelection, tick, accuracy, gradeFor, bestScoreKey,
} from './game.js';
import { pairsInTray } from './words.js';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'A', 'B'];

const $ = (id) => document.getElementById(id);
const trayEl = $('tray');
const messageEl = $('message');
const foundEl = $('found');
const statusEl = $('status');

let game = createGame(1);
let best = 0;
try { best = Number(localStorage.getItem(bestScoreKey()) || 0) || 0; } catch { best = 0; }

function saveBest() {
  if (game.score > best) {
    best = game.score;
    try { localStorage.setItem(bestScoreKey(), String(best)); } catch { /* offline play */ }
  }
}

// ---- rendering ----
// Split on purpose: the HUD (score, timer) refreshes every animation
// frame, while the tile board rebuilds only when the game state changes —
// rebuilding the buttons every frame would swallow clicks mid-press.
function renderHud() {
  $('score').textContent = String(game.score);
  $('best').textContent = String(Math.max(best, game.score));
  const pct = Math.max(0, (game.timeLeft / ROUND_SECONDS) * 100);
  const fill = $('timerfill');
  fill.style.width = pct + '%';
  fill.classList.toggle('low', game.timeLeft <= 10);
  $('timertext').textContent = Math.ceil(game.timeLeft) + 's';

  messageEl.textContent = game.message;
  messageEl.className = game.messageKind || '';

  $('streakline').innerHTML = `Streak <b>×${game.streak}</b>`;
  $('chainline').innerHTML = `Chain <b>×${game.chain}</b>`;
  $('hintbtn').textContent = `HINT (H) · ${game.hintsLeft} left`;
  $('hintbtn').disabled = game.phase !== 'play' || game.hintsLeft <= 0;

  $('startscreen').hidden = game.phase !== 'start';
  $('endscreen').hidden = game.phase !== 'end';
  if (game.phase === 'start') {
    $('bestline').textContent = `Best score yet: ${best}`;
  }
  if (game.phase === 'end') {
    $('grade').textContent = gradeFor(game.score, game.found.length);
    $('finalscore').textContent = String(game.score);
    $('finalwords').textContent = String(game.found.length);
    $('finalacc').textContent = accuracy(game) + '%';
    $('finalstreak').textContent = '×' + game.bestStreak;
    $('endwords').textContent = game.found.length
      ? 'Forged: ' + game.found.map((f) => f.word).join(' · ')
      : 'No words forged — the anvil stays cold.';
    $('endbest').textContent = game.score >= best && game.score > 0
      ? 'New best score!'
      : `Best score yet: ${best}`;
  }
  statusEl.textContent = game.phase === 'play'
    ? `Score ${game.score}, ${Math.ceil(game.timeLeft)} seconds left, ${game.found.length} words forged. ${game.message}`
    : game.message;
}

function renderBoard() {
  // Tiles: rebuild from the state so the DOM never lies about selection,
  // hints or wilds.
  trayEl.innerHTML = '';
  game.tiles.forEach((tile, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tile' + (tile === WILD ? ' wild' : '');
    if (game.selected.includes(i)) btn.classList.add('selected');
    if (game.hintPair && game.hintPair.includes(i)) btn.classList.add('hinted');
    btn.dataset.index = String(i);
    btn.setAttribute('aria-label', `fragment ${tile}, key ${KEYS[i]}`);
    const key = document.createElement('span');
    key.className = 'key';
    key.textContent = KEYS[i];
    const label = document.createElement('span');
    label.textContent = tile;
    btn.append(key, label);
    if (tile !== WILD) {
      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = 'BIT';
      btn.append(tag);
    }
    btn.addEventListener('click', () => onTile(i));
    trayEl.append(btn);
  });

  foundEl.innerHTML = '';
  if (game.found.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'No words forged yet — tap two bits to fuse.';
    foundEl.append(li);
  }
  for (const f of game.found.slice(0, 9)) {
    const li = document.createElement('li');
    const word = document.createElement('span');
    word.textContent = f.word + (f.chain > 1 ? ` ⛓×${f.chain}` : '');
    const pts = document.createElement('span');
    pts.className = 'pts';
    pts.textContent = `+${f.points}${f.wild ? ' ★' : ''}`;
    li.append(word, pts);
    foundEl.append(li);
  }
}

function render() {
  renderHud();
  renderBoard();
}

// ---- input ----

function shakeTiles() {
  for (const el of trayEl.querySelectorAll('.tile')) el.classList.add('shake');
  setTimeout(() => {
    for (const el of trayEl.querySelectorAll('.tile')) el.classList.remove('shake');
  }, 320);
}

function onTile(i) {
  if (game.phase !== 'play') return;
  const before = game.attempts;
  const beforeHits = game.hits;
  selectTile(game, i);
  if (game.attempts > before && game.hits === beforeHits) shakeTiles();
  render();
}

$('hintbtn').addEventListener('click', () => {
  if (useHint(game)) render();
});
$('clearbtn').addEventListener('click', () => {
  clearSelection(game);
  render();
});
$('startbtn').addEventListener('click', () => {
  startGame(game);
  render();
});
$('againbtn').addEventListener('click', () => {
  endSaved = false;
  game = createGame(game.seed + 1);
  startGame(game);
  render();
});

document.addEventListener('keydown', (ev) => {
  if (game.phase === 'start' && (ev.key === 'Enter' || ev.key === ' ')) {
    ev.preventDefault();
    startGame(game);
    render();
    return;
  }
  if (game.phase !== 'play') return;
  const key = ev.key.toUpperCase();
  if (key === 'H') {
    if (useHint(game)) render();
    return;
  }
  if (key === 'ESCAPE') {
    clearSelection(game);
    render();
    return;
  }
  if (key === 'ENTER') {
    if (game.selected.length === 2) fuseSelected(game);
    render();
    return;
  }
  const idx = KEYS.indexOf(key);
  if (idx >= 0) onTile(idx);
});

// ---- clock ----

let last = 0;
let endSaved = false;
function frame(now) {
  const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
  last = now;
  if (game.phase === 'play') {
    tick(game, dt);
    if (game.phase === 'end' && !endSaved) {
      endSaved = true;
      saveBest();
    }
    renderHud();
  }
  requestAnimationFrame(frame);
}

// ---- screenshot staging ----

// ?seed=N fixes the tray. ?shot=start|play|end stages that scene by
// playing the real rules forward, then sets window.__shotReady.
function stageShot() {
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed') || 1) || 1;
  const shot = params.get('shot');
  game = createGame(seed);
  if (shot === 'play' || shot === 'end') {
    startGame(game);
    // Play forward: fuse the first pair on the table, a few seconds apart,
    // exactly as a player would, until the scene is ready.
    const target = shot === 'play' ? 6 : 999;
    let fused = 0;
    let guard = 0;
    while (game.phase === 'play' && fused < target && guard++ < 200) {
      const forged = new Set(game.found.map((f) => f.word));
      const pair = pairsInTray(game.tiles).find((p) => !forged.has(p.word));
      if (!pair) break;
      selectTile(game, pair.i);
      selectTile(game, pair.j);
      fused++;
      tick(game, shot === 'play' ? 3 : 6);
    }
    if (shot === 'end' && game.phase === 'play') {
      tick(game, game.timeLeft);
      saveBest();
    }
  } else {
    // Start scene: a full tray behind the how-to-play card.
    startGame(game);
    game.phase = 'start';
    game.timeLeft = ROUND_SECONDS;
    game.message = 'Fuse two fragments into a real word!';
    game.messageKind = 'info';
  }
  render();
  window.__shotReady = true;
}

stageShot();
requestAnimationFrame(frame);
