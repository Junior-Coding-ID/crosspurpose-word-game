/* CROSSPURPOSE enumerator — Gate 1 (data) + Gate 6 (scoring) checks, run locally.
 * Usage: node tests/enumerate.js
 * Loads game/data.js and verifies, WITHOUT trusting any prose in B.3:
 *  - 12 puzzles / 96 clues, global ids 1-96 with no gaps
 *  - per-puzzle clue counts 4/6/6/8/8/8/8/8/10/10/10/10
 *  - ENUMERATION covers every clue exactly once, each clue -> exactly one
 *    word of its own puzzle (structural single-fit; semantic single-fit was
 *    the human audit in Gate 1, 96/96 after deltas D1-D5)
 *  - shared letters computed by MULTISET intersection of the two words,
 *    checked against the D6-corrected values
 *  - ANSWERS == PUZZLES words (B.4 == B.1)
 *  - trap pair is a real different pair (trap[0] != trap[1], and the trap
 *    second word differs from the solution second word)
 *  - scoring math: per-puzzle maxima sum to 1200, medal thresholds
 *  - score formula spot-checks across (correct, perfectFirst, hints)
 * Exit code 0 = all pass, 1 = any failure.
 */
const { PUZZLES, CLUES, ENUMERATION, ANSWERS, SCORING } = require("../game/data.js");

let failures = 0;
function check(label, ok, detail) {
  console.log((ok ? "PASS" : "FAIL") + "  " + label + (detail ? " — " + detail : ""));
  if (!ok) failures++;
}

// Multiset intersection: letters shared by both words, with multiplicity.
function sharedLetters(a, b) {
  const count = {};
  for (const ch of a) count[ch] = (count[ch] || 0) + 1;
  const out = [];
  for (const ch of b) {
    if (count[ch] > 0) { count[ch]--; out.push(ch); }
  }
  return out.sort().join("");
}

// --- Structure -------------------------------------------------------------
check("12 puzzles", PUZZLES.length === 12, PUZZLES.length + " found");
check("96 clues", CLUES.length === 96, CLUES.length + " found");
const ids = CLUES.map((c) => c.id).sort((x, y) => x - y);
check("clue ids 1-96, no gaps", ids.every((id, i) => id === i + 1));
const expectedCounts = { 1: 4, 2: 6, 3: 6, 4: 8, 5: 8, 6: 8, 7: 8, 8: 8, 9: 10, 10: 10, 11: 10, 12: 10 };
for (const p of PUZZLES) {
  const n = CLUES.filter((c) => c.puzzle === p.id).length;
  check("puzzle " + String(p.id).padStart(2, "0") + " has " + expectedCounts[p.id] + " clues", n === expectedCounts[p.id], n + " found");
  check("puzzle " + String(p.id).padStart(2, "0") + " has 2 distinct words", p.words.length === 2 && p.words[0] !== p.words[1], p.words.join("/"));
  check("ANSWERS[" + p.id + "] == PUZZLES words", JSON.stringify(ANSWERS[p.id]) === JSON.stringify(p.words));
}

// --- Enumeration: every clue exactly once, exactly one word ----------------
let singleFit = 0;
for (const p of PUZZLES) {
  const en = ENUMERATION[p.id];
  const clueIds = CLUES.filter((c) => c.puzzle === p.id).map((c) => c.id);
  const mapped = Object.keys(en.map).map(Number).sort((a, b) => a - b);
  const covers = JSON.stringify(mapped) === JSON.stringify(clueIds);
  check("puzzle " + String(p.id).padStart(2, "0") + " enumeration covers all its clues once", covers);
  let ok = true;
  for (const cid of clueIds) {
    const v = en.map[cid];
    if (v !== 0 && v !== 1) { ok = false; break; }
    singleFit++;
  }
  check("puzzle " + String(p.id).padStart(2, "0") + " each clue -> exactly one word", ok);
  check("puzzle " + String(p.id).padStart(2, "0") + " trap pair is a different pair",
    en.trap.length === 2 && en.trap[0] !== en.trap[1] && en.trap[1] !== p.words[1],
    en.trap.join(" / "));
}
check("96/96 clues single-fit (structural)", singleFit === 96, singleFit + "/96");

// --- Shared letters, computed from the words (D6) ---------------------------
const expectedShared = {
  1: "GHIT", 2: "EEFFO", 3: "AMPT", 4: "GHINT", 5: "FLOR",
  6: "HNORT", 7: "ELNSS", 8: "ALNP", 9: "EEFRZ", 10: "ELST",
  11: "APS", 12: "AEEILST",
};
for (const p of PUZZLES) {
  const got = sharedLetters(p.words[0], p.words[1]);
  const want = expectedShared[p.id];
  check("puzzle " + String(p.id).padStart(2, "0") + " shared letters " + p.words.join("/") + " = " + got,
    got === want, "expected " + want);
}
// D6 spot-checks in plain language (sorted multiset form):
check("D6 P05 FLOWER/FLOUR shared = FLOR (4), U not shared", sharedLetters("FLOWER", "FLOUR") === "FLOR");
check("D6 P06 THRONE/THROWN shared = HNORT (5), NOT an anagram", sharedLetters("THRONE", "THROWN") === "HNORT");
check("D6 P11 PAST/PASSED shared = APS (3), only one S", sharedLetters("PAST", "PASSED") === "APS");

// --- Scoring math (F) -------------------------------------------------------
function puzzleScore(nClues, correct, perfectFirst, hints) {
  return Math.max(0, correct * SCORING.pointsPerClue + (perfectFirst ? SCORING.perfectBonus : 0) - hints * SCORING.hintCost);
}
let maxTotal = 0;
for (const p of PUZZLES) {
  const n = CLUES.filter((c) => c.puzzle === p.id).length;
  maxTotal += puzzleScore(n, n, true, 0);
}
check("max total score = 1200", maxTotal === 1200, "got " + maxTotal);
check("medal thresholds Perfect 1200 / Gold 1080 / Silver 960 / Bronze 840",
  SCORING.medals[0].min === 1200 && SCORING.medals[1].min === 1080 &&
  SCORING.medals[2].min === 960 && SCORING.medals[3].min === 840);
function medal(total) {
  for (const m of SCORING.medals) if (total >= m.min) return m.name;
  return "Completed";
}
const scoreCases = [
  // [nClues, correct, perfectFirst, hints, expectedScore]
  [4, 4, true, 0, 60], [6, 6, true, 0, 80], [8, 8, true, 0, 100], [10, 10, true, 0, 120],
  [4, 4, false, 0, 40], [4, 3, false, 0, 30], [4, 0, false, 0, 0],
  [4, 3, true, 1, 45],  // 1 hinted clue earns 0, other 3 correct, all correct first submit
  [10, 0, false, 3, 0], // floor at 0, not -15
  [8, 5, false, 2, 40], // 50 - 10
];
for (const [n, c, pf, h, want] of scoreCases) {
  const got = puzzleScore(n, c, pf, h);
  check("score n=" + n + " correct=" + c + " perfectFirst=" + pf + " hints=" + h + " -> " + want, got === want, "got " + got);
}
const medalCases = [[1200, "Perfect"], [1199, "Gold"], [1080, "Gold"], [1079, "Silver"], [960, "Silver"], [959, "Bronze"], [840, "Bronze"], [839, "Completed"], [0, "Completed"]];
for (const [total, want] of medalCases) {
  check("medal(" + total + ") = " + want, medal(total) === want, "got " + medal(total));
}

console.log(failures === 0 ? "\nALL CHECKS PASSED" : "\n" + failures + " CHECK(S) FAILED");
process.exit(failures === 0 ? 0 : 1);
