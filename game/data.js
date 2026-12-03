/* CROSSPURPOSE: Semantic Switchboard — content lock v2.2
 *
 * Source of truth: v2.1 FINAL LOCK (verbatim ChatGPT share link) + Gate 1
 * delta v2.2 (D1-D7). 12 puzzles, 96 clues, max score 1,200.
 * Medals: Perfect 1200 | Gold 1080-1199 | Silver 960-1079 |
 *         Bronze 840-959 | Completed <840.
 *
 * Shared letters are NOT stored as text here: they are computed by
 * multiset intersection of the two words (see sharedLetters() in app.js
 * and the enumerator in tests/enumerate.js). The ENUMERATION table below
 * records the per-clue word assignment (B.3 v2.2) and the trap pair.
 *
 * Data shape:
 *   PUZZLES: [{ id, name, difficulty, words: [A, B] }]
 *   CLUES:   [{ id (global 1-96), puzzle, text }]
 *   ENUMERATION: { puzzleId: { clueId: 0|1, ... }, trap: [w1, w2] }
 *     clueId -> 0 means the clue belongs to words[0], 1 to words[1].
 *   ANSWERS: { puzzleId: [wordA, wordB] }  (B.4 v2.2)
 */

const PUZZLES = [
  { id: 1,  name: "THE FIRST SWITCH",  difficulty: "Easy",   words: ["LIGHT", "NIGHT"] },
  { id: 2,  name: "THE DAILY GRIND",   difficulty: "Easy",   words: ["COFFEE", "TOFFEE"] },
  { id: 3,  name: "THE POST OFFICE",   difficulty: "Easy",   words: ["STAMP", "TRAMP"] },
  { id: 4,  name: "THE SILENT LETTER", difficulty: "Medium", words: ["KNIGHT", "NIGHT"] },
  { id: 5,  name: "THE GARDEN PATH",   difficulty: "Medium", words: ["FLOWER", "FLOUR"] },
  { id: 6,  name: "THE ROYAL COURT",   difficulty: "Medium", words: ["THRONE", "THROWN"] },
  { id: 7,  name: "THE FINAL EXAM",    difficulty: "Medium", words: ["LESSON", "LESSEN"] },
  { id: 8,  name: "THE WILD WEST",     difficulty: "Medium", words: ["PLAIN", "PLANE"] },
  { id: 9,  name: "THE DEEP FREEZE",   difficulty: "Hard",   words: ["FREEZE", "FRIEZE"] },
  { id: 10, name: "THE IRON THIEF",    difficulty: "Hard",   words: ["STEAL", "STEEL"] },
  { id: 11, name: "THE TIME TRAVELLER", difficulty: "Hard",  words: ["PAST", "PASSED"] },
  { id: 12, name: "THE GRAND FINALE",  difficulty: "Hard",   words: ["CELESTIAL", "TERRESTRIAL"] },
];

const CLUES = [
  // Puzzle 01 — THE FIRST SWITCH (4)
  { id: 1,  puzzle: 1,  text: "A source of illumination." },
  { id: 2,  puzzle: 1,  text: "The opposite of day." },
  { id: 3,  puzzle: 1,  text: "Not heavy." },
  { id: 4,  puzzle: 1,  text: "It travels from the sun in about eight minutes." }, // D1
  // Puzzle 02 — THE DAILY GRIND (6)
  { id: 5,  puzzle: 2,  text: "A hot morning drink." },
  { id: 6,  puzzle: 2,  text: "A chewy sweet." },
  { id: 7,  puzzle: 2,  text: "It comes from beans." },
  { id: 8,  puzzle: 2,  text: "It sticks to your teeth." },
  { id: 9,  puzzle: 2,  text: "You might take it black." },
  { id: 10, puzzle: 2,  text: "It melts in your mouth." },
  // Puzzle 03 — THE POST OFFICE (6)
  { id: 11, puzzle: 3,  text: "You lick it and stick it on an envelope." },
  { id: 12, puzzle: 3,  text: "A long walk, or a wanderer." },
  { id: 13, puzzle: 3,  text: "It proves you paid for postage." },
  { id: 14, puzzle: 3,  text: "To walk heavily and wearily, mile after mile." }, // D2
  { id: 15, puzzle: 3,  text: "It comes in a book of many." },
  { id: 16, puzzle: 3,  text: "A person with no fixed home." },
  // Puzzle 04 — THE SILENT LETTER (8)
  { id: 17, puzzle: 4,  text: "A medieval warrior on horseback." },
  { id: 18, puzzle: 4,  text: "The time after sunset." },
  { id: 19, puzzle: 4,  text: "He wears armour." },
  { id: 20, puzzle: 4,  text: "It falls when the sun sets." },
  { id: 21, puzzle: 4,  text: "He serves a king." },
  { id: 22, puzzle: 4,  text: "It is dark outside." },
  { id: 23, puzzle: 4,  text: "He might joust in a tournament." },
  { id: 24, puzzle: 4,  text: "You sleep through most of it." },
  // Puzzle 05 — THE GARDEN PATH (8)
  { id: 25, puzzle: 5,  text: "It blooms in spring." },
  { id: 26, puzzle: 5,  text: "You bake bread with it." },
  { id: 27, puzzle: 5,  text: "It needs water and sunlight." },
  { id: 28, puzzle: 5,  text: "It comes in a bag from the mill." },
  { id: 29, puzzle: 5,  text: "Bees visit it for nectar." },
  { id: 30, puzzle: 5,  text: "You sift it before baking." },
  { id: 31, puzzle: 5,  text: "It has petals." },
  { id: 32, puzzle: 5,  text: "It makes dough rise (with yeast)." },
  // Puzzle 06 — THE ROYAL COURT (8)
  { id: 33, puzzle: 6,  text: "A king sits on it." },
  { id: 34, puzzle: 6,  text: "You did it with a ball, carelessly." },
  { id: 35, puzzle: 6,  text: "It is made of gold and jewels." },
  { id: 36, puzzle: 6,  text: "It can mean discarded." },
  { id: 37, puzzle: 6,  text: "It is a symbol of power." },
  { id: 38, puzzle: 6,  text: "You kneel before it to swear loyalty." }, // D3
  { id: 39, puzzle: 6,  text: "The queen sits beside it." },
  { id: 40, puzzle: 6,  text: "You might do it with a frisbee." },
  // Puzzle 07 — THE FINAL EXAM (8)
  { id: 41, puzzle: 7,  text: "You learn it in school." },
  { id: 42, puzzle: 7,  text: "It means to make smaller." },
  { id: 43, puzzle: 7,  text: "It lasts forty-five minutes." },
  { id: 44, puzzle: 7,  text: "You might do it to a dose of medicine." },
  { id: 45, puzzle: 7,  text: "The teacher gives one every day." },
  { id: 46, puzzle: 7,  text: "It can also mean to reduce in severity." },
  { id: 47, puzzle: 7,  text: "It is a unit of learning." },
  { id: 48, puzzle: 7,  text: "You might do it to your spending." },
  // Puzzle 08 — THE WILD WEST (8)
  { id: 49, puzzle: 8,  text: "Flat, open land." },
  { id: 50, puzzle: 8,  text: "A flying machine." },
  { id: 51, puzzle: 8,  text: "It stretches to the horizon." },
  { id: 52, puzzle: 8,  text: "It takes off from a runway." },
  { id: 53, puzzle: 8,  text: "You might ride a horse across it." },
  { id: 54, puzzle: 8,  text: "It has wings and engines." },
  { id: 55, puzzle: 8,  text: "It is also a simple, unadorned style." },
  { id: 56, puzzle: 8,  text: "You book a seat on it." },
  // Puzzle 09 — THE DEEP FREEZE (10)
  { id: 57, puzzle: 9,  text: "To turn to ice." },
  { id: 58, puzzle: 9,  text: "A decorative band on a building." },
  { id: 59, puzzle: 9,  text: "It happens to water at zero degrees." },
  { id: 60, puzzle: 9,  text: "It runs around the top of a wall." },
  { id: 61, puzzle: 9,  text: "Your computer might do it unexpectedly." },
  { id: 62, puzzle: 9,  text: "It is often carved in stone." },
  { id: 63, puzzle: 9,  text: "You do it to leftovers to keep them." },
  { id: 64, puzzle: 9,  text: "It shows figures in relief." },
  { id: 65, puzzle: 9,  text: "It means to become suddenly still." },
  { id: 66, puzzle: 9,  text: "It is part of classical architecture." },
  // Puzzle 10 — THE IRON THIEF (10) — D5: COMET/COMET replaced by STEAL/STEEL
  { id: 67, puzzle: 10, text: "To take something without permission." },
  { id: 68, puzzle: 10, text: "It is an alloy made mostly of iron." },
  { id: 69, puzzle: 10, text: "It is what a pickpocket does." },
  { id: 70, puzzle: 10, text: "Skyscrapers are held up by it." },
  { id: 71, puzzle: 10, text: "It can also mean to slip away quietly." },
  { id: 72, puzzle: 10, text: "It is made in a furnace from iron and carbon." },
  { id: 73, puzzle: 10, text: "You do it to the show when you outshine everyone." },
  { id: 74, puzzle: 10, text: "You find it in a kitchen knife's blade." },
  { id: 75, puzzle: 10, text: "It is what a base runner does in baseball." },
  { id: 76, puzzle: 10, text: "It can mean to brace yourself for bad news." },
  // Puzzle 11 — THE TIME TRAVELLER (10)
  { id: 77, puzzle: 11, text: "It has already happened." },
  { id: 78, puzzle: 11, text: "You did it to a test, with a good grade." },
  { id: 79, puzzle: 11, text: "It is a tense in grammar." },
  { id: 80, puzzle: 11, text: "You did it to the ball, to a teammate." },
  { id: 81, puzzle: 11, text: "It is the opposite of the future." },
  { id: 82, puzzle: 11, text: "You did it to a law in parliament." },
  { id: 83, puzzle: 11, text: "It is gone, never to return." },
  { id: 84, puzzle: 11, text: "You did it to a note, to a friend." },
  { id: 85, puzzle: 11, text: "Historians study it." },
  { id: 86, puzzle: 11, text: "You did it to a kidney stone, painfully." }, // D4
  // Puzzle 12 — THE GRAND FINALE (10)
  { id: 87,  puzzle: 12, text: "Relating to the sky or heaven." },
  { id: 88,  puzzle: 12, text: "Relating to the earth." },
  { id: 89,  puzzle: 12, text: "It is where stars live." },
  { id: 90,  puzzle: 12, text: "It is where we walk every day." },
  { id: 91,  puzzle: 12, text: "It describes angels." },
  { id: 92,  puzzle: 12, text: "It describes rocks and soil." },
  { id: 93,  puzzle: 12, text: "It is not of this world." },
  { id: 94,  puzzle: 12, text: "It is grounded, down to earth." },
  { id: 95,  puzzle: 12, text: "It is a heavenly body (adjective)." },
  { id: 96,  puzzle: 12, text: "It is an earthly concern (adjective)." },
];

// B.3 v2.2 — per-clue assignment (0 = words[0], 1 = words[1]) + trap pair.
// D6 corrections (computed, not copied from B.3 prose):
//   P05 shared multiset = F,L,O,R (4) — U is NOT in FLOWER.
//   P06 shared multiset = H,N,O,R,T (5) — NOT an anagram (E vs W differ).
//   P11 shared multiset = P,A,S (3) — only ONE S is shared.
//   P12 shared multiset = A,E,E,I,L,S,T (7) — B.3 wrongly wrote "ESTRIAL":
//     R is NOT shared (CELESTIAL has no R); E appears twice. Found by the
//     enumerator during build, 3 Dec 2026 (extra D6 correction).
const ENUMERATION = {
  1:  { map: { 1: 0, 2: 1, 3: 0, 4: 0 }, trap: ["LIGHT", "RIGHT"] },
  2:  { map: { 5: 0, 6: 1, 7: 0, 8: 1, 9: 0, 10: 1 }, trap: ["COFFEE", "COFFIN"] },
  3:  { map: { 11: 0, 12: 1, 13: 0, 14: 1, 15: 0, 16: 1 }, trap: ["STAMP", "STOMP"] },
  4:  { map: { 17: 0, 18: 1, 19: 0, 20: 1, 21: 0, 22: 1, 23: 0, 24: 1 }, trap: ["KNIGHT", "FIGHT"] },
  5:  { map: { 25: 0, 26: 1, 27: 0, 28: 1, 29: 0, 30: 1, 31: 0, 32: 1 }, trap: ["FLOWER", "FLOWN"] },
  6:  { map: { 33: 0, 34: 1, 35: 0, 36: 1, 37: 0, 38: 0, 39: 0, 40: 1 }, trap: ["THRONE", "THORN"] },
  7:  { map: { 41: 0, 42: 1, 43: 0, 44: 1, 45: 0, 46: 1, 47: 0, 48: 1 }, trap: ["LESSON", "BLESSON"] },
  8:  { map: { 49: 0, 50: 1, 51: 0, 52: 1, 53: 0, 54: 1, 55: 0, 56: 1 }, trap: ["PLAIN", "TRAIN"] },
  9:  { map: { 57: 0, 58: 1, 59: 0, 60: 1, 61: 0, 62: 1, 63: 0, 64: 1, 65: 0, 66: 1 }, trap: ["FREEZE", "FROZE"] },
  10: { map: { 67: 0, 68: 1, 69: 0, 70: 1, 71: 0, 72: 1, 73: 0, 74: 1, 75: 0, 76: 1 }, trap: ["STEAL", "SEAL"] },
  11: { map: { 77: 0, 78: 1, 79: 0, 80: 1, 81: 0, 82: 1, 83: 0, 84: 1, 85: 0, 86: 1 }, trap: ["PAST", "PASTE"] },
  12: { map: { 87: 0, 88: 1, 89: 0, 90: 1, 91: 0, 92: 1, 93: 0, 94: 1, 95: 0, 96: 1 }, trap: ["CELESTIAL", "TERRENE"] },
};

// B.4 v2.2 — answer key (must equal PUZZLES words, verified by enumerator).
const ANSWERS = {
  1: ["LIGHT", "NIGHT"],
  2: ["COFFEE", "TOFFEE"],
  3: ["STAMP", "TRAMP"],
  4: ["KNIGHT", "NIGHT"],
  5: ["FLOWER", "FLOUR"],
  6: ["THRONE", "THROWN"],
  7: ["LESSON", "LESSEN"],
  8: ["PLAIN", "PLANE"],
  9: ["FREEZE", "FRIEZE"],
  10: ["STEAL", "STEEL"],
  11: ["PAST", "PASSED"],
  12: ["CELESTIAL", "TERRESTRIAL"],
};

// Scoring (F) — single source of truth, shared by app.js and tests.
const SCORING = {
  pointsPerClue: 10,
  perfectBonus: 20,
  hintCost: 5,
  maxHintsPerPuzzle: 3,
  maxTotal: 1200,
  medals: [
    { name: "Perfect",   min: 1200 },
    { name: "Gold",      min: 1080 },
    { name: "Silver",    min: 960 },
    { name: "Bronze",    min: 840 },
    { name: "Completed", min: 0 },
  ],
};

// Node / test harness compatibility: expose the data when loaded by node.
if (typeof module !== "undefined" && module.exports) {
  module.exports = { PUZZLES, CLUES, ENUMERATION, ANSWERS, SCORING };
}
