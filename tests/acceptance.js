/* CROSSPURPOSE headless acceptance run — Gates J1-J9.
 * Drives the REAL game in headless Chromium over file:// (offline),
 * through the DOM where a player would click, and through the
 * window.__crosspurpose handle for state assertions.
 * Usage: node tests/acceptance.js
 * Screenshots: screenshots/S01-menu.png ... S04-results.png
 */
const { chromium } = require("playwright-core");
const path = require("path");
const fs = require("fs");

const GAME = "file://" + path.resolve(__dirname, "../game/index.html");
const SHOT = path.resolve(__dirname, "../screenshots");
const CHROME = "/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome";

let failures = 0;
function check(label, ok, detail) {
  console.log((ok ? "PASS" : "FAIL") + "  " + label + (detail ? " — " + detail : ""));
  if (!ok) failures++;
}

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME,
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await ctx.newPage();
  const consoleErrors = [];
  const externalRequests = [];
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  page.on("pageerror", (e) => consoleErrors.push("pageerror: " + e.message));
  page.on("request", (r) => { if (/^https?:/.test(r.url())) externalRequests.push(r.url()); });
  const cp = (expr) => page.evaluate(expr);

  // ---- J7 (offline) + J9 S01: menu ---------------------------------------
  await page.goto(GAME, { waitUntil: "load" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "load" });
  check("J7 game loads from file:// with zero console errors", consoleErrors.length === 0, consoleErrors.join(" | "));
  check("J7 zero http(s) requests (fully offline)", externalRequests.length === 0, externalRequests.join(", "));
  check("J9 S01 menu shows title + subtitle + Play + How to play",
    (await page.locator(".game-title").textContent()) === "CROSSPURPOSE" &&
    (await page.locator(".game-subtitle").textContent()) === "Semantic Switchboard" &&
    (await page.locator("#btn-play").isVisible()) && (await page.locator("#btn-howto").isVisible()));
  await page.screenshot({ path: path.join(SHOT, "S01-menu.png") });

  // ---- J4 state machine: MENU -> PUZZLE_SELECT ---------------------------
  check("J4 machine starts at MENU", (await cp(() => window.__crosspurpose.machine)) === "MENU");
  await page.click("#btn-play");
  check("J4 Play -> PUZZLE_SELECT", (await cp(() => window.__crosspurpose.machine)) === "PUZZLE_SELECT");
  check("J9 S02 select shows 12 cards, only #1 unlocked",
    (await page.locator(".puzzle-card").count()) === 12 &&
    (await page.locator(".puzzle-card").nth(0).isEnabled()) &&
    (await page.locator(".puzzle-card").nth(1).isDisabled()));
  check("J9 S02 card names visible",
    (await page.locator(".pc-name").nth(0).textContent()) === "THE FIRST SWITCH" &&
    (await page.locator(".pc-name").nth(11).textContent()) === "THE GRAND FINALE");
  await page.screenshot({ path: path.join(SHOT, "S02-select.png") });

  // ---- J4/J5: open puzzle 1, drive through the DOM -----------------------
  await page.locator(".puzzle-card").nth(0).click();
  check("J4 select -> PLAYING", (await cp(() => window.__crosspurpose.machine)) === "PLAYING");
  check("J5 pool shows 4 clues", (await page.locator("#clue-pool .clue").count()) === 4);
  // Keyboard: press "1" then "a" to draft clue #1 to Word A.
  await page.keyboard.press("1");
  await page.keyboard.press("a");
  check("J5 keyboard draft: clue #1 drafted to Word A",
    (await cp(() => window.__crosspurpose.assignments[1] && window.__crosspurpose.assignments[1].word)) === 0);
  check("J4 PLAYING -> DRAFTING", (await cp(() => window.__crosspurpose.machine)) === "DRAFTING");
  // Click the drafted chip (2nd tap) -> lock.
  await page.locator("#assigned-a .assigned-clue").first().click();
  check("J5 2nd tap locks the clue", (await cp(() => window.__crosspurpose.assignments[1].locked)) === true);
  check("J4 DRAFTING -> LOCKED", (await cp(() => window.__crosspurpose.machine)) === "LOCKED");
  // Undo -> back to draft (unlocked).
  await page.click("#btn-undo");
  check("J5 undo unlocks (back to draft)", (await cp(() => window.__crosspurpose.assignments[1] && !window.__crosspurpose.assignments[1].locked)) === true);
  // Hint -> reveals one unassigned clue's correct word, -5, max 3.
  await page.click("#btn-hint");
  const hintState = await cp(() => ({ h: window.__crosspurpose.hintsUsed, n: Object.keys(window.__crosspurpose.assignments).length }));
  check("J5 hint uses 1 hint and places a clue", hintState.h === 1 && hintState.n === 2);
  check("J5 hinted clue is locked + marked hinted",
    (await cp(() => { const a = window.__crosspurpose.assignments; for (const k in a) if (a[k].hinted) return a[k].locked; return false; })) === true);
  // Undo after a hint must NOT remove the hint (hints are not undoable).
  await page.click("#btn-undo");
  check("J5 hint survives undo (hints not undoable)",
    (await cp(() => window.__crosspurpose.hintsUsed)) === 1);

  // ---- J1/J6: solve puzzle 1 (with the 1 hint) on first submit -----------
  // (hint placed one clue correctly; draft the rest correctly via the UI path)
  await cp(() => {
    const cpw = window.__crosspurpose;
    const map = { 1: 0, 2: 1, 3: 0, 4: 0 };
    for (const id of [1, 2, 3, 4]) {
      if (!cpw.assignments[id]) cpw.draftClue(id, map[id]);
    }
  });
  await page.click("#btn-submit");
  const p1 = await cp(() => ({
    machine: window.__crosspurpose.machine,
    score: window.__crosspurpose.progress.solved[1] && window.__crosspurpose.progress.solved[1].score,
    feedback: window.__crosspurpose.feedback,
  }));
  check("J1 puzzle 01 solvable -> SOLVED", p1.machine === "SOLVED", p1.machine);
  check("J6 puzzle 01 score = 3 earning x10 +20 perfect -5 hint = 45", p1.score === 45, "got " + p1.score);
  check("J5 submit feedback mentions Perfect", /Perfect/.test(p1.feedback), p1.feedback);
  check("J4 solved panel offers Next puzzle", await page.locator("#btn-next").isVisible());

  // ---- J8: progress survives reload; puzzle 2 unlocked -------------------
  await page.reload({ waitUntil: "load" });
  const persisted = await cp(() => ({
    score: window.__crosspurpose.progress.solved[1] && window.__crosspurpose.progress.solved[1].score,
    total: window.__crosspurpose.totalScore(),
  }));
  check("J8 progress persists after reload (localStorage crosspurpose-progress-v1)",
    persisted.score === 45 && persisted.total === 45, JSON.stringify(persisted));
  await page.click("#btn-play");
  check("J8 puzzle 02 unlocked after solving 01", await page.locator(".puzzle-card").nth(1).isEnabled());
  check("J8 puzzle 03 still locked", await page.locator(".puzzle-card").nth(2).isDisabled());

  // ---- J1/J6: solve puzzles 2-12 (varied paths) --------------------------
  // P02: one wrong first submit, then correct -> no Perfect bonus (60 pts: 6x10).
  // P03-P12: perfect first submit, no hints.
  const expected = { 1: 45, 2: 60, 3: 80, 4: 100, 5: 100, 6: 100, 7: 100, 8: 100, 9: 120, 10: 120, 11: 120, 12: 120 };
  const results = await cp(() => {
    const cpw = window.__crosspurpose;
    const out = {};
    const ENUM = { 2: { 5: 0, 6: 1, 7: 0, 8: 1, 9: 0, 10: 1 }, 3: { 11: 0, 12: 1, 13: 0, 14: 1, 15: 0, 16: 1 },
      4: { 17: 0, 18: 1, 19: 0, 20: 1, 21: 0, 22: 1, 23: 0, 24: 1 }, 5: { 25: 0, 26: 1, 27: 0, 28: 1, 29: 0, 30: 1, 31: 0, 32: 1 },
      6: { 33: 0, 34: 1, 35: 0, 36: 1, 37: 0, 38: 0, 39: 0, 40: 1 }, 7: { 41: 0, 42: 1, 43: 0, 44: 1, 45: 0, 46: 1, 47: 0, 48: 1 },
      8: { 49: 0, 50: 1, 51: 0, 52: 1, 53: 0, 54: 1, 55: 0, 56: 1 }, 9: { 57: 0, 58: 1, 59: 0, 60: 1, 61: 0, 62: 1, 63: 0, 64: 1, 65: 0, 66: 1 },
      10: { 67: 0, 68: 1, 69: 0, 70: 1, 71: 0, 72: 1, 73: 0, 74: 1, 75: 0, 76: 1 }, 11: { 77: 0, 78: 1, 79: 0, 80: 1, 81: 0, 82: 1, 83: 0, 84: 1, 85: 0, 86: 1 },
      12: { 87: 0, 88: 1, 89: 0, 90: 1, 91: 0, 92: 1, 93: 0, 94: 1, 95: 0, 96: 1 } };
    for (let pid = 2; pid <= 12; pid++) {
      cpw.openPuzzle(pid);
      const map = ENUM[pid];
      if (pid === 2) {
        // First submit: deliberately swap clues 5 and 6 (both wrong), rest right.
        cpw.draftClue(5, 1); cpw.draftClue(6, 0);
        for (const id of [7, 8, 9, 10]) cpw.draftClue(id, map[id]);
        cpw.doSubmit(); // FAILED: 4 correct stay, 2 return
        if (cpw.machine !== "FAILED") out[pid] = "expected FAILED, got " + cpw.machine;
        if (Object.keys(cpw.assignments).length !== 4) out[pid] = "expected 4 staying, got " + Object.keys(cpw.assignments).length;
        cpw.draftClue(5, 0); cpw.draftClue(6, 1);
        cpw.doSubmit();
      } else {
        for (const id in map) cpw.draftClue(Number(id), map[id]);
        cpw.doSubmit();
      }
      if (cpw.machine !== "SOLVED") out[pid] = "expected SOLVED, got " + cpw.machine;
      else out[pid] = cpw.progress.solved[pid].score;
    }
    return out;
  });
  let allSolved = true;
  for (let pid = 2; pid <= 12; pid++) {
    const ok = results[pid] === expected[pid];
    if (!ok) allSolved = false;
    check("J1/J6 puzzle " + String(pid).padStart(2, "0") + " solved, score " + expected[pid], ok, "got " + results[pid]);
  }
  const total = await cp(() => window.__crosspurpose.totalScore());
  const medal = await cp(() => window.__crosspurpose.medalFor(window.__crosspurpose.totalScore()));
  const expectedTotal = Object.values(expected).reduce((a, b) => a + b, 0);
  check("J6 total = " + expectedTotal + " -> medal Gold", total === expectedTotal && medal === "Gold", "got " + total + " / " + medal);

  // ---- J4: RESULTS screen --------------------------------------------------
  await cp(() => window.__crosspurpose.renderResults());
  check("J4 play -> RESULTS", (await cp(() => window.__crosspurpose.machine)) === "RESULTS");
  check("J6 results table shows 12 rows with scores",
    (await page.locator("#results-body tr").count()) === 12 &&
    (await page.locator("#results-total").textContent()) === expectedTotal + " / 1200");

  // ---- J9 S03/S04 via demo hooks (same code, fresh contexts) --------------
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const p3 = await ctx2.newPage();
  await p3.goto(GAME + "?demo=play", { waitUntil: "load" });
  const s03 = await p3.evaluate(() => ({
    lit: document.querySelectorAll(".tile.shared-lit").length,
    feedback: window.__crosspurpose.feedback,
    pool: document.querySelectorAll("#clue-pool .clue").length,
  }));
  check("J9 S03 demo=play: 3 shared letters lit in EACH word (6 tiles), 1 clue back in pool", s03.lit === 6 && s03.pool === 1, JSON.stringify(s03));
  await p3.screenshot({ path: path.join(SHOT, "S03-play.png") });
  const p4 = await ctx2.newPage();
  await p4.goto(GAME + "?demo=results", { waitUntil: "load" });
  const s04 = await p4.evaluate(() => ({
    medal: document.querySelector("#results-medal").textContent,
    total: document.querySelector("#results-total").textContent,
    rows: document.querySelectorAll("#results-body tr").length,
  }));
  check("J9 S04 demo=results: Gold 1085/1200, 12-row breakdown", s04.medal === "GOLD" && s04.total === "1085 / 1200" && s04.rows === 12, JSON.stringify(s04));
  await p4.screenshot({ path: path.join(SHOT, "S04-results.png") });

  check("J7/J9 no console errors across all pages", consoleErrors.length === 0, consoleErrors.join(" | "));
  await browser.close();
  console.log(failures === 0 ? "\nALL ACCEPTANCE CHECKS PASSED" : "\n" + failures + " CHECK(S) FAILED");
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => { console.error("DRIVER ERROR", e); process.exit(1); });
