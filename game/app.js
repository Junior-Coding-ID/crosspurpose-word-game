/* CROSSPURPOSE: Semantic Switchboard — app logic v2.2
 * State machine (D): MENU -> PUZZLE_SELECT -> PLAYING -> DRAFTING -> LOCKED
 *   -> SUBMITTED -> FEEDBACK -> SOLVED / FAILED -> RESULTS -> MENU.
 * Feedback (E): tap = draft, 2nd tap = lock, submit per-clue tick/cross,
 *   correct stay / wrong return to pool, hint -5 (max 3/puzzle, hinted clue
 *   earns no points), undo unlimited (draft/lock only).
 * Scoring (F): puzzle = max(0, 10*correctEarning + 20*perfectFirst - 5*hints);
 *   medals: Perfect 1200 / Gold 1080+ / Silver 960+ / Bronze 840+ / Completed.
 * Persistence: localStorage key "crosspurpose-progress-v1".
 * Offline: no fetch, no CDN, system fonts only. UI in English.
 *
 * Demo hooks (same code paths as real play, for screenshots only):
 *   ?demo=play    — Puzzle 01 mid-play: 3 clues sorted right, 1 returned,
 *                    shared letters I/G/H glowing (shows the twist).
 *   ?demo=results — all 12 puzzles solved (mixed scores, total 1085, Gold).
 *   ?puzzle=N     — open puzzle N directly when it is unlocked.
 */
(function () {
  "use strict";

  var STORAGE_KEY = "crosspurpose-progress-v1";

  /* ---------- Shared-letter math (computed from the words, D6) ---------- */
  function sharedMultiset(a, b) {
    var count = {};
    for (var i = 0; i < a.length; i++) count[a[i]] = (count[a[i]] || 0) + 1;
    var out = [];
    for (var j = 0; j < b.length; j++) {
      if (count[b[j]] > 0) { count[b[j]]--; out.push(b[j]); }
    }
    return out.sort();
  }
  // Greedy left-to-right: which letter positions of `word` are shared ones.
  function sharedPositions(word, shared) {
    var remaining = shared.slice();
    var pos = [];
    for (var i = 0; i < word.length; i++) {
      var k = remaining.indexOf(word[i]);
      if (k >= 0) { remaining.splice(k, 1); pos.push(i); }
    }
    return pos;
  }

  /* ---------- Scoring (F) ---------- */
  function puzzleScore(correctEarning, perfectFirst, hints) {
    return Math.max(0,
      correctEarning * SCORING.pointsPerClue +
      (perfectFirst ? SCORING.perfectBonus : 0) -
      hints * SCORING.hintCost);
  }
  function medalFor(total) {
    for (var i = 0; i < SCORING.medals.length; i++) {
      if (total >= SCORING.medals[i].min) return SCORING.medals[i].name;
    }
    return "Completed";
  }

  /* ---------- Persistence ---------- */
  function loadProgress() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { version: 2, solved: {} };
      var p = JSON.parse(raw);
      if (!p || typeof p.solved !== "object") return { version: 2, solved: {} };
      return p;
    } catch (e) { return { version: 2, solved: {} }; }
  }
  function saveProgress() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch (e) {}
  }
  var progress = loadProgress();
  function totalScore() {
    var t = 0;
    for (var k in progress.solved) t += progress.solved[k].score;
    return t;
  }
  function solvedCount() { return Object.keys(progress.solved).length; }
  function isUnlocked(pid) {
    if (pid === 1) return true;
    return !!progress.solved[pid - 1];
  }

  /* ---------- Session state (one puzzle at a time) ---------- */
  var machine = "MENU";       // D state machine, mirrored for tests
  var screen = "menu";
  var puzzle = null;          // current PUZZLES entry
  var clues = [];             // CLUES of current puzzle
  // assignments: clueId -> { word:0|1, locked:bool, hinted:bool, status:'draft'|'correct' }
  var assignments = {};
  var selectedClue = null;    // clueId selected in the pool
  var submits = 0;
  var hintsUsed = 0;
  var earned = {};            // clueId -> true once judged correct (earns 10, once)
  var undoStack = [];
  var returnedClues = {}; // clueId -> true once it came back to the pool after a wrong submit
  var lastFeedback = "";

  /* ---------- DOM helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function showScreen(name) {
    screen = name;
    ["menu", "select", "play", "results"].forEach(function (s) {
      $("screen-" + s).classList.toggle("hidden", s !== name);
    });
  }
  function setMachine(m) { machine = m; }

  /* ---------- Menu / select / results ---------- */
  function renderMenu() {
    var n = solvedCount();
    $("menu-progress").textContent = n === 0
      ? "No puzzles solved yet — the switchboard is waiting."
      : n + " / 12 puzzles solved · Total score " + totalScore() + " / 1200 · Medal so far: " + medalFor(totalScore());
    showScreen("menu");
    setMachine("MENU");
  }

  function renderSelect() {
    var grid = $("puzzle-grid");
    grid.innerHTML = "";
    PUZZLES.forEach(function (p) {
      var n = CLUES.filter(function (c) { return c.puzzle === p.id; }).length;
      var card = el("button", "puzzle-card");
      var unlocked = isUnlocked(p.id);
      var sol = progress.solved[p.id];
      card.disabled = !unlocked;
      card.appendChild(el("div", "pc-num", "PUZZLE " + String(p.id).padStart(2, "0")));
      card.appendChild(el("div", "pc-name", p.name));
      card.appendChild(el("div", "pc-diff", p.difficulty + " · " + n + " clues"));
      if (sol) {
        card.appendChild(el("div", "pc-words", p.words.join(" / ")));
        card.appendChild(el("div", "pc-score", "✓ Solved — " + sol.score + " pts"));
      } else if (!unlocked) {
        card.appendChild(el("div", "pc-lock", "🔒"));
        card.appendChild(el("div", "pc-diff", "Solve puzzle " + String(p.id - 1).padStart(2, "0") + " to unlock"));
      } else {
        card.appendChild(el("div", "pc-words", "_".repeat(p.words[0].length) + "  /  " + "_".repeat(p.words[1].length)));
      }
      card.addEventListener("click", function () { if (unlocked) openPuzzle(p.id); });
      grid.appendChild(card);
    });
    $("select-score").textContent = "Score " + totalScore() + " / 1200";
    showScreen("select");
    setMachine("PUZZLE_SELECT");
  }

  function renderResults() {
    var total = totalScore();
    $("results-medal").textContent = medalFor(total) === "Perfect" ? "★ PERFECT ★" : medalFor(total).toUpperCase();
    $("results-total").textContent = total + " / 1200";
    $("results-line").textContent = solvedCount() === 12
      ? "All 12 puzzles solved. " + (total === 1200 ? "A flawless run — every clue right on the first submit, no hints." : "Medal: " + medalFor(total) + ".")
      : solvedCount() + " / 12 puzzles solved so far — finish the rest to complete the board.";
    var body = $("results-body");
    body.innerHTML = "";
    PUZZLES.forEach(function (p) {
      var sol = progress.solved[p.id];
      var tr = el("tr", sol ? "solved-row" : "unsolved-row");
      tr.appendChild(el("td", "num", String(p.id).padStart(2, "0")));
      tr.appendChild(el("td", null, p.name));
      tr.appendChild(el("td", null, sol ? p.words.join(" / ") : "—"));
      tr.appendChild(el("td", "num", sol ? String(sol.score) : "—"));
      tr.appendChild(el("td", "num", sol ? String(sol.hints) : "—"));
      body.appendChild(tr);
    });
    showScreen("results");
    setMachine("RESULTS");
  }

  /* ---------- Play screen ---------- */
  function openPuzzle(pid) {
    puzzle = PUZZLES[pid - 1];
    clues = CLUES.filter(function (c) { return c.puzzle === pid; });
    assignments = {};
    selectedClue = null;
    submits = 0;
    hintsUsed = 0;
    earned = {};
    undoStack = [];
    returnedClues = {};
    $("solved-panel").classList.add("hidden");
    $("play-title").textContent = "Puzzle " + String(pid).padStart(2, "0") + " — " + puzzle.name;
    $("play-meta").textContent = puzzle.difficulty + " · " + clues.length + " clues · max " +
      puzzleScore(clues.length, true, 0) + " pts";
    $("play-score").textContent = "Total " + totalScore() + " / 1200";
    setFeedback("", "");
    renderPlay();
    showScreen("play");
    setMachine("PLAYING");
  }

  function correctCount() {
    var n = 0;
    for (var k in assignments) if (assignments[k].status === "correct") n++;
    return n;
  }
  function assignedCount() { return Object.keys(assignments).length; }
  function allAssigned() { return assignedCount() === clues.length; }

  function renderPlay() {
    var shared = sharedMultiset(puzzle.words[0], puzzle.words[1]);
    var posA = sharedPositions(puzzle.words[0], shared);
    var posB = sharedPositions(puzzle.words[1], shared);
    var lit = Math.min(correctCount(), shared.length);

    renderWordSlot($("word-a"), 0, posA, lit);
    renderWordSlot($("word-b"), 1, posB, lit);
    $("shared-line").innerHTML = "";
    var b = el("b", null, shared.join(" · "));
    $("shared-line").appendChild(document.createTextNode("Shared letters: "));
    $("shared-line").appendChild(b);
    $("shared-line").appendChild(document.createTextNode(
      "  —  " + lit + " of " + shared.length + " lit up"));
    $("hint-left").textContent = String(SCORING.maxHintsPerPuzzle - hintsUsed);
    $("btn-hint").disabled = hintsUsed >= SCORING.maxHintsPerPuzzle ||
      clues.every(function (c) { return assignments[c.id]; });
    $("btn-undo").disabled = undoStack.length === 0;
    $("btn-submit").disabled = !allAssigned();

    // Pool: unassigned clues
    var pool = $("clue-pool");
    pool.innerHTML = "";
    var unassigned = clues.filter(function (c) { return !assignments[c.id]; });
    $("pool-count").textContent = "(" + unassigned.length + " left)";
    unassigned.forEach(function (c, i) {
      var chip = el("button", "clue" + (selectedClue === c.id ? " selected" : "") +
        (returnedClues[c.id] ? " returned" : ""));
      chip.draggable = true;
      chip.dataset.clueId = c.id;
      chip.dataset.poolIndex = i;
      chip.appendChild(el("span", "clue-id", "#" + c.id));
      chip.appendChild(document.createTextNode(" " + c.text));
      if (returnedClues[c.id]) chip.appendChild(el("span", "returned-tag", "↩ returned"));
      chip.addEventListener("click", function () { selectClue(c.id); });
      chip.addEventListener("dragstart", function (ev) {
        ev.dataTransfer.setData("text/plain", String(c.id));
        chip.classList.add("dragging");
      });
      chip.addEventListener("dragend", function () { chip.classList.remove("dragging"); });
      pool.appendChild(chip);
    });

    // Assigned lists under each word
    renderAssignedList($("assigned-a"), 0);
    renderAssignedList($("assigned-b"), 1);
    updateMachineFromPlay();
  }

  function renderWordSlot(slot, wordIdx, sharedPos, lit) {
    slot.innerHTML = "";
    slot.appendChild(el("div", "slot-label", wordIdx === 0 ? "WORD A" : "WORD B"));
    var tiles = el("div", "tiles");
    var word = puzzle.words[wordIdx];
    var sharedOrder = sharedPos.slice();
    for (var i = 0; i < word.length; i++) {
      var t = el("div", "tile");
      var si = sharedOrder.indexOf(i);
      if (si >= 0) {
        t.classList.add("shared-slot");
        if (si < lit) { t.classList.add("shared-lit"); t.textContent = word[i]; }
        else { t.textContent = "·"; }
      } else {
        t.classList.add("tile-unknown");
        t.textContent = "?";
      }
      tiles.appendChild(t);
    }
    slot.appendChild(tiles);
  }

  function renderAssignedList(container, wordIdx) {
    container.innerHTML = "";
    clues.forEach(function (c) {
      var a = assignments[c.id];
      if (!a || a.word !== wordIdx) return;
      var chip = el("button",
        "assigned-clue to-" + (wordIdx === 0 ? "a" : "b") +
        (!a.locked && a.status !== "correct" ? " draft" : "") +
        (a.locked ? " locked" : "") + (a.hinted ? " hinted" : "") +
        (a.status === "correct" ? " correct" : ""));
      chip.appendChild(el("span", "clue-id", "#" + c.id));
      chip.appendChild(document.createTextNode(" " + c.text));
      chip.addEventListener("click", function () { tapAssignedClue(c.id); });
      container.appendChild(chip);
    });
    if (!container.hasChildNodes()) {
      container.appendChild(el("span", null, "— no clues here yet —"));
    }
  }

  function updateMachineFromPlay() {
    if (screen !== "play" || $("solved-panel").classList.contains("hidden") === false) return;
    var anyLocked = Object.keys(assignments).some(function (k) { return assignments[k].locked; });
    if (anyLocked) setMachine("LOCKED");
    else if (assignedCount() > 0) setMachine("DRAFTING");
    else setMachine("PLAYING");
  }

  /* ---------- Actions (E) ---------- */
  function selectClue(clueId) {
    if (assignments[clueId]) return;
    selectedClue = (selectedClue === clueId) ? null : clueId;
    renderPlay();
  }

  function draftClue(clueId, wordIdx) {
    var a = assignments[clueId];
    delete returnedClues[clueId]; // back on the board — no longer "returned"
    if (a) {
      if (a.locked || a.status === "correct") return; // locked/correct cannot move
      if (a.word === wordIdx) { lockClue(clueId); return; } // 2nd tap on same word = lock
      undoStack.push({ type: "move", clueId: clueId, prev: { word: a.word, locked: a.locked } });
      a.word = wordIdx; a.locked = false;
    } else {
      undoStack.push({ type: "draft", clueId: clueId, prev: null });
      assignments[clueId] = { word: wordIdx, locked: false, hinted: false, status: "draft" };
    }
    selectedClue = null;
    renderPlay();
  }

  function lockClue(clueId) {
    var a = assignments[clueId];
    if (!a || a.status === "correct") return;
    undoStack.push({ type: "lock", clueId: clueId, prev: { word: a.word, locked: a.locked } });
    a.locked = true;
    selectedClue = null;
    renderPlay();
  }

  function tapAssignedClue(clueId) {
    var a = assignments[clueId];
    if (!a || a.status === "correct") return;
    if (a.locked) { // tap locked clue = unlock back to draft
      undoStack.push({ type: "unlock", clueId: clueId, prev: { word: a.word, locked: true } });
      a.locked = false;
    } else {
      lockClue(clueId); // 2nd tap = lock
      return;
    }
    renderPlay();
  }

  function doUndo() {
    var u = undoStack.pop();
    if (!u) return;
    if (u.type === "draft") { delete assignments[u.clueId]; }
    else if (u.prev) {
      var a = assignments[u.clueId];
      if (a) { a.word = u.prev.word; a.locked = u.prev.locked; }
    }
    selectedClue = null;
    setFeedback("Undid the last move.", "info");
    renderPlay();
  }

  function doHint() {
    if (hintsUsed >= SCORING.maxHintsPerPuzzle) return;
    var target = null;
    for (var i = 0; i < clues.length; i++) {
      if (!assignments[clues[i].id]) { target = clues[i]; break; }
    }
    if (!target) return;
    hintsUsed++;
    delete returnedClues[target.id];
    var wordIdx = ENUMERATION[puzzle.id].map[target.id];
    // Hints are NOT pushed onto the undo stack: a hint cannot be undone (E).
    assignments[target.id] = { word: wordIdx, locked: true, hinted: true, status: "draft" };
    setFeedback("Hint: clue #" + target.id + " belongs to Word " + (wordIdx === 0 ? "A" : "B") +
      ". It earns no points. (−5 pts)", "info");
    renderPlay();
  }

  function doSubmit() {
    if (!allAssigned()) return;
    setMachine("SUBMITTED");
    submits++;
    var correctNow = 0;
    var wrongNow = 0;
    clues.forEach(function (c) {
      var a = assignments[c.id];
      var right = ENUMERATION[puzzle.id].map[c.id];
      if (a.word === right) {
        correctNow++;
        a.status = "correct";
        a.locked = true;
        if (!a.hinted && !earned[c.id]) earned[c.id] = true;
      } else {
        wrongNow++;
        returnedClues[c.id] = true; // tag it in the pool so the mistake can be learned from
        delete assignments[c.id]; // wrong sorts return to the pool
      }
    });
    undoStack = []; // a submit settles the board; earlier drafts are no longer undoable
    selectedClue = null;
    setMachine("FEEDBACK");

    if (wrongNow === 0) {
      var perfectFirst = (submits === 1);
      var correctEarning = Object.keys(earned).length;
      var score = puzzleScore(correctEarning, perfectFirst, hintsUsed);
      progress.solved[puzzle.id] = {
        score: score, hints: hintsUsed,
        perfect: perfectFirst && hintsUsed === 0, submits: submits,
      };
      saveProgress();
      setMachine("SOLVED");
      setFeedback("Perfect! All clues sorted." + (perfectFirst ? " +20 Perfect bonus." : ""), "ok");
      showSolvedPanel(score, perfectFirst);
    } else if (correctNow === 0) {
      setMachine("FAILED");
      setFeedback("None correct — try again. (No penalty.)", "bad");
    } else {
      setMachine("FAILED");
      setFeedback(correctNow + " correct ✓ stay · " + wrongNow +
        " wrong ✗ returned to the pool. Keep going — no penalty except the lost Perfect bonus.", "info");
    }
    renderPlay();
  }

  function showSolvedPanel(score, perfectFirst) {
    $("solved-title").textContent = perfectFirst && hintsUsed === 0
      ? "🎉 Perfect! Puzzle solved!"
      : "🎉 Puzzle solved!";
    $("solved-score").innerHTML = "";
    $("solved-score").appendChild(document.createTextNode("Score: "));
    $("solved-score").appendChild(el("b", null, score + " pts"));
    $("solved-score").appendChild(document.createTextNode(
      "  (+" + Object.keys(earned).length * 10 + " clues" +
      (perfectFirst ? " +20 Perfect" : "") +
      (hintsUsed ? " −" + hintsUsed * 5 + " hints" : "") + ")"));
    $("solved-words").innerHTML = "";
    $("solved-words").appendChild(document.createTextNode("The words were "));
    $("solved-words").appendChild(el("b", null, puzzle.words.join("  /  ")));
    $("solved-words").appendChild(document.createTextNode(" — shared letters: "));
    $("solved-words").appendChild(el("b", null, sharedMultiset(puzzle.words[0], puzzle.words[1]).join(" · ")));
    var next = PUZZLES[puzzle.id]; // puzzle.id is 1-based; next entry is index id
    $("btn-next").style.display = next ? "" : "none";
    $("btn-solved-results").style.display = puzzle.id === 12 ? "" : "none";
    $("solved-panel").classList.remove("hidden");
  }

  function setFeedback(msg, kind) {
    lastFeedback = msg;
    var f = $("feedback");
    f.textContent = msg;
    f.className = "feedback" + (kind ? " " + kind : "");
  }

  /* ---------- Wiring ---------- */
  function tapWordSlot(wordIdx) {
    if (selectedClue === null) {
      setFeedback("Tap a clue first, then tap Word " + (wordIdx === 0 ? "A" : "B") + ".", "info");
      return;
    }
    draftClue(selectedClue, wordIdx);
  }
  [0, 1].forEach(function (w) {
    var slot = $(w === 0 ? "word-a" : "word-b");
    slot.addEventListener("click", function () { tapWordSlot(w); });
    slot.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); tapWordSlot(w); }
    });
    slot.addEventListener("dragover", function (ev) { ev.preventDefault(); slot.classList.add("drop-target"); });
    slot.addEventListener("dragleave", function () { slot.classList.remove("drop-target"); });
    slot.addEventListener("drop", function (ev) {
      ev.preventDefault();
      slot.classList.remove("drop-target");
      var cid = Number(ev.dataTransfer.getData("text/plain"));
      if (cid) draftClue(cid, w);
    });
  });

  $("btn-play").addEventListener("click", renderSelect);
  $("btn-howto").addEventListener("click", function () { $("howto").classList.remove("hidden"); });
  $("btn-howto-close").addEventListener("click", function () {
    $("howto").classList.add("hidden");
    if (screen === "menu") renderSelect();
  });
  $("btn-select-back").addEventListener("click", renderMenu);
  $("btn-play-back").addEventListener("click", renderSelect);
  $("btn-results-back").addEventListener("click", renderMenu);
  $("btn-hint").addEventListener("click", doHint);
  $("btn-undo").addEventListener("click", doUndo);
  $("btn-submit").addEventListener("click", doSubmit);
  $("btn-next").addEventListener("click", function () { openPuzzle(puzzle.id + 1); });
  $("btn-solved-select").addEventListener("click", renderSelect);
  $("btn-solved-results").addEventListener("click", renderResults);
  $("btn-results-playagain").addEventListener("click", function () {
    if (solvedCount() === 12) renderSelect(); else renderSelect();
  });
  $("btn-reset").addEventListener("click", function () {
    if (window.confirm("Reset all progress? This clears your saved scores.")) {
      progress = { version: 2, solved: {} };
      saveProgress();
      renderResults();
    }
  });

  // Keyboard play: 1-9,0 pick a clue in the pool · A/B draft · L lock ·
  // U undo · H hint · Enter submit.
  document.addEventListener("keydown", function (ev) {
    if (screen !== "play" || !$("howto").classList.contains("hidden")) return;
    var k = ev.key.toLowerCase();
    if (k >= "0" && k <= "9") {
      var unassigned = clues.filter(function (c) { return !assignments[c.id]; });
      var idx = (k === "0") ? 9 : Number(k) - 1;
      if (unassigned[idx]) selectClue(unassigned[idx].id);
    } else if (k === "a" || k === "b") {
      if (selectedClue !== null) draftClue(selectedClue, k === "a" ? 0 : 1);
    } else if (k === "l") {
      if (selectedClue !== null) lockClue(selectedClue);
    } else if (k === "u") { doUndo(); }
    else if (k === "h") { doHint(); }
    else if (k === "enter") { if (allAssigned()) doSubmit(); }
  });

  /* ---------- Demo hooks (screenshots only; same code paths as real play) ---------- */
  function demoPlay() {
    openPuzzle(1);
    // 3 right, 1 wrong — submitted through the real submit path.
    draftClue(1, 0); // LIGHT ✓
    draftClue(2, 1); // NIGHT ✓
    draftClue(3, 1); // LIGHT placed on NIGHT ✗ (returns to pool)
    draftClue(4, 0); // LIGHT ✓
    doSubmit();      // 3 correct stay, shared letters I/G/H light up
  }
  function demoResults() {
    // Mixed scores through the real scoring function (total 1085 = Gold).
    var seed = {
      1: [4, true, 0], 2: [6, true, 0], 3: [6, true, 0], 4: [8, true, 0],
      5: [8, false, 0], 6: [8, false, 1], 7: [8, true, 0], 8: [8, false, 0],
      9: [10, true, 0], 10: [10, false, 2], 11: [10, true, 0], 12: [10, false, 0],
    };
    for (var pid in seed) {
      var s = seed[pid];
      progress.solved[pid] = { score: puzzleScore(s[0], s[1], s[2]), hints: s[2], perfect: s[1] && s[2] === 0, submits: s[1] ? 1 : 2 };
    }
    saveProgress();
    renderResults();
  }

  // Test/drive handle (used by the headless acceptance run, not by players).
  window.__crosspurpose = {
    get machine() { return machine; },
    get screen() { return screen; },
    get puzzle() { return puzzle; },
    get assignments() { return assignments; },
    get submits() { return submits; },
    get hintsUsed() { return hintsUsed; },
    get progress() { return progress; },
    get feedback() { return lastFeedback; },
    totalScore: totalScore,
    medalFor: medalFor,
    puzzleScore: puzzleScore,
    sharedMultiset: sharedMultiset,
    openPuzzle: openPuzzle,
    draftClue: draftClue,
    lockClue: lockClue,
    doHint: doHint,
    doUndo: doUndo,
    doSubmit: doSubmit,
    renderSelect: renderSelect,
    renderResults: renderResults,
    renderMenu: renderMenu,
  };

  /* ---------- Boot ---------- */
  var params = new URLSearchParams(location.search);
  if (params.get("demo") === "play") { renderMenu(); demoPlay(); }
  else if (params.get("demo") === "results") { renderMenu(); demoResults(); }
  else if (params.get("puzzle")) {
    var pid = Number(params.get("puzzle"));
    renderMenu();
    if (pid >= 1 && pid <= 12 && isUnlocked(pid)) openPuzzle(pid); else renderSelect();
  } else {
    renderMenu();
  }
})();
