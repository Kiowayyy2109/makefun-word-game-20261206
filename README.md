# makefun-word-game-20261206

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Kiowayyy2109/makefun-word-game-20261206/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Kiowayyy2109/makefun-word-game-20261206/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Wordforge** — a small, complete, original word game: fuse word-bits into real compound words against a 90-second clock. You never spell a word — you forge it. Tap SUN + FLOWER and the forge answers SUNFLOWER; chain words that share a bit (SUNFLOWER → SUNSHINE) for +15 each; streaks multiply points up to ×2; a rare wild tile ★ stands for any bit at half points. Three hints per game, a live fused-words rail, and a graded end screen (S/A/B/C/D).

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no install, no network, keyboard and mouse. Keys 1–9, 0, A, B pick tiles, Enter fuses, H hints, Esc clears.

## How it is built

- `game/index.html` + `game/styles.css` — the page and the forge-bench look.
- `game/src/words.js` — the compound-word bank (~80 compounds), tray builder and seeded RNG.
- `game/src/game.js` — the rules only: fusing, scoring, streaks, chains, hints, the 90-second clock (no DOM, tested headless).
- `game/src/ui.js` — rendering, clicks and keys, the clock loop, and the `?shot=` scenes for the screenshots.
- `game/src/main.js` — the boot.
- `main.ts` — hands `game/` + `screenshots/` in as `/output/dossier.json` with the vendored make.fun library.

---

<sub>Entered on [make.fun](https://make.fun/?ref=8b9bbsfs&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
