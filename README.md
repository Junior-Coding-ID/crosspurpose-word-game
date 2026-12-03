# CROSSPURPOSE: Semantic Switchboard

[![Bounty](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![Rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Junior-Coding-ID/crosspurpose-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![Reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Junior-Coding-ID/crosspurpose-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**A word game where every clue fits two answers at once, and only the shared letters decide which one is right.**

Sort the clues. Find the shared letters. Solve the switchboard.
12 puzzles. 96 clues. One shared secret per puzzle: the letters both words have in common.
Play offline, in your browser, no install needed.

Entry for the make.fun bounty [“Build a Word Game People Want to Play”](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01).

## Play

Open `game/index.html` in any browser (double-click works — the game runs fully
offline from `file://`, no server, no build step, no external dependencies,
system fonts only).

## How to play

1. You see a set of clues (4, 6, 8 or 10 per puzzle).
2. Each clue fits **exactly one** of the puzzle's two hidden words. Your job
   is to decide which word each clue belongs to.
3. The two words share letters. The shared letters are the "switchboard" —
   they are the same in both words.
4. Sort every clue to the correct word. When all clues are sorted correctly,
   the shared letters light up and the puzzle is solved.
5. **Tap a clue**, then **tap a word** to draft it there. Tap a drafted clue
   again to **lock** it. Or **drag** a clue onto a word. Keyboard works too:
   `1–9,0` pick a clue, `A` / `B` draft it, `L` lock, `U` undo, `H` hint,
   `Enter` submit.
6. **Submit** when every clue is placed. Correct sorts stay; wrong sorts
   return to the pool. No penalty except the lost Perfect bonus.
7. **Hint** reveals one clue's correct word (−5 points, max 3 per puzzle).
   A hinted clue earns no points. **Undo** reverses your last draft or lock,
   unlimited and free.
8. Puzzle N+1 unlocks only when puzzle N is solved. Progress is saved on
   this device (`localStorage`, key `crosspurpose-progress-v1`).

## Scoring & medals

- +10 per correct clue, +20 Perfect bonus if everything is right on your
  first submit, −5 per hint. Per-puzzle score is floored at 0.
- Max per puzzle: 60 (4 clues) / 80 (6) / 100 (8) / 120 (10). Max total: **1,200**.
- Medals: **Perfect** 1,200 · **Gold** 1,080–1,199 · **Silver** 960–1,079 ·
  **Bronze** 840–959 · **Completed** below 840.

## The puzzles (v2.2)

| # | Puzzle | Words | Clues |
|---|---|---|---|
| 01 | THE FIRST SWITCH | LIGHT / NIGHT | 4 |
| 02 | THE DAILY GRIND | COFFEE / TOFFEE | 6 |
| 03 | THE POST OFFICE | STAMP / TRAMP | 6 |
| 04 | THE SILENT LETTER | KNIGHT / NIGHT | 8 |
| 05 | THE GARDEN PATH | FLOWER / FLOUR | 8 |
| 06 | THE ROYAL COURT | THRONE / THROWN | 8 |
| 07 | THE FINAL EXAM | LESSON / LESSEN | 8 |
| 08 | THE WILD WEST | PLAIN / PLANE | 8 |
| 09 | THE DEEP FREEZE | FREEZE / FRIEZE | 10 |
| 10 | THE IRON THIEF | STEAL / STEEL | 10 |
| 11 | THE TIME TRAVELLER | PAST / PASSED | 10 |
| 12 | THE GRAND FINALE | CELESTIAL / TERRESTRIAL | 10 |

## Screenshots

![Menu](screenshots/S01-menu.png)
![Puzzle select](screenshots/S02-select.png)
![Playing Puzzle 01](screenshots/S03-play.png)
![Results](screenshots/S04-results.png)

## Files

```
├── README.md            — this file
├── game/
│   ├── index.html       — menu, puzzle select, play screen, results, how-to-play
│   ├── style.css        — layout, colours, shared-letter glow animation
│   ├── app.js           — state machine, feedback, scoring, persistence
│   ├── data.js          — puzzles, clues, enumeration, answers (content lock v2.2)
│   └── README.md        — game readme
├── screenshots/         — S01 menu, S02 select, S03 play, S04 results
└── tests/
    ├── enumerate.js     — data + scoring verification (96 clues, medals, shared letters)
    └── acceptance.js    — headless-browser acceptance checks (J1–J9)
```

## Credits

CROSSPURPOSE v2.2 — content lock v2.1 + Gate 1 deltas D1–D7. Built for the
make.fun bounty “Build a Word Game People Want to Play”.
No third-party assets, no tracking, no network calls.
