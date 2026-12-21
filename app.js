'use strict';
// ---------- XP / progression (saved in the browser) ----------
const save = JSON.parse(localStorage.getItem('bokbros') || '{"xp":0,"w":0,"l":0,"d":0,"streak":0}');
const persist = () => localStorage.setItem('bokbros', JSON.stringify(save));
// XP needed to finish level L is 100 + 50*(L-1): 100, 150, 200, 250, ... so each level takes more than the last
const need = L => 100 + 50 * (L - 1);
function levelInfo() { let L = 1, left = save.xp; while (left >= need(L)) { left -= need(L); L++; } return { L, into: left, need: need(L) }; }
const level = () => levelInfo().L;
const $ = id => document.getElementById(id);

function renderXP() {
  const { L, into, need: n } = levelInfo();
  $('lvl').textContent = L;
  $('xpfill').style.width = (into / n * 100) + '%';
  $('xptxt').textContent = into + ' / ' + n + ' XP';
  $('sw').textContent = save.w; $('sl').textContent = save.l; $('sd').textContent = save.d; $('ss').textContent = save.streak;
}
function addXP(n) { save.xp += n; persist(); renderXP(); }

// ---------- player name + leaderboards (saved in this browser) ----------
const playerName = () => ($('pname').value.trim() || 'Player');
function loadLB() { return JSON.parse(localStorage.getItem('bokbros_lb') || '{"ttt":[],"snake":[]}'); }
async function renderLB(game) { // shared leaderboard from Supabase; falls back to this browser's scores if offline
  const ol = $('lb-' + game); if (!ol) return;
  let rows, offline = false;
  try {
    const all = await db.select('scores', 'select=name,score&game=eq.' + game + '&order=score.desc&limit=200');
    const best = new Map(); all.forEach(r => { if (!best.has(r.name)) best.set(r.name, r.score); });
    rows = [...best].map(([name, score]) => ({ name, score })).slice(0, 10);
  } catch (e) { rows = loadLB()[game] || []; offline = true; }
  ol.innerHTML = '';
  if (!rows.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = 'No scores yet. Be the first!'; ol.appendChild(li); return; }
  rows.forEach(r => {
    const li = document.createElement('li');
    if (r.name === playerName()) li.className = 'me';
    li.textContent = r.name;
    const s = document.createElement('span'); s.textContent = r.score; li.appendChild(s);
    ol.appendChild(li);
  });
  if (offline) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = 'Offline: showing scores saved on this device only.'; ol.appendChild(li); }
}
// send to Supabase if it beats this name's best score stored online; show any error to the player
async function pushScore(game, name, value) {
  try {
    const mine = await db.select('scores', 'select=score&game=eq.' + game + '&name=eq.' + encodeURIComponent(name) + '&order=score.desc&limit=1');
    if (!mine.length || value > mine[0].score) await db.insert('scores', { game, name, score: value });
  } catch (e) {
    const m = $('nbm-' + game); if (m) { m.textContent = 'Could not save to the online leaderboard: ' + e.message; m.parentElement.hidden = false; }
    console.error(e);
  }
  renderLB(game);
}
function submitScore(game, value) { // keeps each player's best, top 10
  if (!(value > 0)) return;
  const lb = loadLB(), rows = lb[game] || [], name = playerName();
  const mine = rows.find(r => r.name === name);
  if (!mine) rows.push({ name, score: value }); else if (value > mine.score) mine.score = value;
  rows.sort((a, b) => b.score - a.score);
  lb[game] = rows.slice(0, 10);
  localStorage.setItem('bokbros_lb', JSON.stringify(lb));
  pushScore(game, name, value);
}
// shown at game over: asks for a name, then saves the score to the shared leaderboard
function askName(game, value) {
  const inp = $('nbi-' + game), btn = $('nbb-' + game);
  if (save.name) { // name already known: save automatically, no need to press Save again
    $('pname').value = save.name; inp.hidden = true; btn.hidden = true; $('nb-' + game).hidden = false;
    $('nbm-' + game).textContent = 'Score ' + value + ' saved to the leaderboard as ' + save.name + '. (Change your name in the Player box at the top.)';
    submitScore(game, value);
    return;
  }
  $('nbm-' + game).textContent = 'Score ' + value + '! Enter your name to save it to the leaderboard:';
  inp.value = save.name || ''; inp.hidden = false; btn.hidden = false; $('nb-' + game).hidden = false; inp.focus();
  const go = () => {
    const n = inp.value.trim(); if (!n) { inp.focus(); return; }
    save.name = n; persist(); $('pname').value = n;
    $('nbm-' + game).textContent = 'Saving...';
    submitScore(game, value);
    setTimeout(() => { if ($('nbm-' + game).textContent === 'Saving...') $('nbm-' + game).textContent = 'Saved to the leaderboard as ' + n + '!'; }, 1500);
    inp.hidden = true; btn.hidden = true;
  };
  btn.onclick = go;
  inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') go(); }; // typing a name must not steer the snake
}
const hideName = game => { $('nb-' + game).hidden = true; };

$('pname').value = save.name || '';
$('pname').addEventListener('input', () => { save.name = $('pname').value.trim(); persist(); renderLB('ttt'); renderLB('snake'); });

// ---------- hub navigation ----------
document.querySelector('[data-game="ttt"]').onclick = () => { $('hub').hidden = true; $('ttt').hidden = false; newGame(); };
$('back').onclick = () => { $('ttt').hidden = true; $('hub').hidden = false; clearTimeout(cpuTimer); };

// ---------- tic-tac-toe ----------
let N = 3, K = 3, board = [], turn = 'X', over = false, armed = null, powers = {}, winLine = [], cpuTimer = null, windows = [];

function buildWindows() {
  windows = [];
  const dirs = [[0,1],[1,0],[1,1],[1,-1]];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const [dr, dc] of dirs) {
    const er = r + dr * (K - 1), ec = c + dc * (K - 1);
    if (er < 0 || er >= N || ec < 0 || ec >= N) continue;
    const w = []; for (let i = 0; i < K; i++) w.push((r + dr * i) * N + c + dc * i);
    windows.push(w);
  }
}
const other = p => p === 'X' ? 'O' : 'X';
function winner(b) {
  for (const w of windows) { const p = b[w[0]]; if (p && w.every(i => b[i] === p)) return { p, line: w }; }
  return null;
}
const full = b => b.every(Boolean);

function newGame() {
  clearTimeout(cpuTimer);
  N = +$('size').value; K = N === 3 ? 3 : 4;
  buildWindows();
  board = Array(N * N).fill(null); turn = 'X'; over = false; armed = null; winLine = [];
  const usePow = $('pow').checked;
  const mk = () => usePow ? { erase: 1, double: level() >= 2 && N === 5 ? 1 : 0 } : { erase: 0, double: 0 };
  powers = { X: mk(), O: $('opp').value === 'friend' ? mk() : { erase: 0, double: 0 } };
  render(); renderLB('ttt'); hideName('ttt');
}

function render() {
  const el = $('board');
  el.style.setProperty('--n', N);
  el.innerHTML = '';
  board.forEach((v, i) => {
    const b = document.createElement('button');
    b.className = 'cell' + (v ? ' ' + v : '') + (winLine.includes(i) ? ' win' : '');
    if (armed === 'erase' && v === other(turn)) b.classList.add('target');
    b.textContent = v || '';
    b.disabled = over || (isCpuTurn());
    b.onclick = () => clickCell(i);
    el.appendChild(b);
  });
  // status
  const opp = $('opp').value;
  if (!over) $('status').textContent = isCpuTurn() ? 'Computer is thinking...' : (opp === 'friend' ? turn + "'s turn" : 'Your turn (X)') + (armed ? ' - ' + armed.toUpperCase() + ' armed' : '');
  // power buttons
  const P = $('powers'); P.innerHTML = '';
  const usePow = $('pow').checked;
  if (usePow) {
    const me = turn;
    for (const [key, label] of [['erase', 'Erase'], ['double', 'Double']]) {
      const b = document.createElement('button');
      b.className = 'pbtn' + (armed === key ? ' armed' : '');
      if (key === 'double' && N !== 5) continue; // Double is a 5x5-only power-up
      const locked = key === 'double' && level() < 2;
      b.textContent = locked ? label + ' (unlocks LV 2)' : label + ' x' + powers[me][key];
      b.disabled = over || isCpuTurn() || locked || powers[me][key] < 1;
      b.onclick = () => { armed = armed === key ? null : key; render(); };
      P.appendChild(b);
    }
  }
}
const isCpuTurn = () => $('opp').value !== 'friend' && turn === 'O' && !over;

function clickCell(i) {
  if (over || isCpuTurn()) return;
  const me = turn;
  if (armed === 'erase') {
    if (board[i] !== other(me)) return;
    board[i] = null; powers[me].erase--; armed = null; endTurn(); return;
  }
  if (board[i]) return;
  board[i] = me;
  const extra = armed === 'double';
  if (extra) { powers[me].double--; armed = null; }
  if (checkEnd()) return;
  if (extra) { render(); return; } // same player moves again
  endTurn();
}

function endTurn() {
  if (checkEnd()) return;
  turn = other(turn); render();
  if (isCpuTurn()) cpuTimer = setTimeout(cpuMove, 450);
}

function checkEnd() {
  const w = winner(board);
  if (w) { over = true; winLine = w.line; finish(w.p); return true; }
  if (full(board)) { over = true; finish(null); return true; }
  return false;
}

function finish(p) {
  const opp = $('opp').value, vsCpu = opp !== 'friend';
  let msg; const prev = save.streak;
  if (!p) { msg = "It's a draw!"; if (vsCpu) { save.d++; save.streak = 0; addXP(10); if (prev > 0) askName('ttt', prev); } }
  else if (!vsCpu) { msg = p + ' wins!'; }
  else if (p === 'X') { msg = 'You win! +' + (opp === 'hard' ? 100 : 20) + ' XP'; save.w++; save.streak++; askName('ttt', save.streak); addXP(opp === 'hard' ? 100 : 20); }
  else { msg = 'Computer wins. +5 XP'; save.l++; save.streak = 0; addXP(5); if (prev > 0) askName('ttt', prev); else msg += ' Win games in a row to reach the leaderboard.'; }
  render(); $('status').textContent = msg; persist(); renderXP();
}

// ---------- computer player ----------
function cpuMove() {
  if (over) return;
  const empties = board.map((v, i) => v ? -1 : i).filter(i => i >= 0);
  let m;
  if ($('opp').value === 'easy') {
    m = findWin(board, 'O') ?? findWin(board, 'X') ?? empties[Math.floor(Math.random() * empties.length)];
  } else {
    m = best();
  }
  board[m] = 'O';
  if (checkEnd()) return;
  turn = 'X'; render();
}
function findWin(b, p) {
  for (let i = 0; i < b.length; i++) if (!b[i]) { b[i] = p; const w = winner(b); b[i] = null; if (w) return i; }
  return null;
}
function evaluate(b) {
  let s = 0;
  for (const w of windows) {
    let x = 0, o = 0;
    for (const i of w) { if (b[i] === 'X') x++; else if (b[i] === 'O') o++; }
    if (x && o) continue;
    if (o === K) return 1e6; if (x === K) return -1e6;
    s += Math.pow(10, o) - Math.pow(10, x);
  }
  return s;
}
function search(b, depth, alpha, beta, maxing) {
  const sc = evaluate(b);
  if (Math.abs(sc) >= 1e6 || depth === 0 || full(b)) return sc * (1 + depth * 0.001); // prefer faster wins
  const order = moveOrder(b);
  let bestV = maxing ? -Infinity : Infinity;
  for (const i of order) {
    b[i] = maxing ? 'O' : 'X';
    const v = search(b, depth - 1, alpha, beta, !maxing);
    b[i] = null;
    if (maxing) { bestV = Math.max(bestV, v); alpha = Math.max(alpha, v); } else { bestV = Math.min(bestV, v); beta = Math.min(beta, v); }
    if (beta <= alpha) break;
  }
  return bestV;
}
const moveOrder = b => {
  const c = (N - 1) / 2;
  return b.map((v, i) => v ? -1 : i).filter(i => i >= 0)
    .sort((a, z) => (Math.abs(Math.floor(a / N) - c) + Math.abs(a % N - c)) - (Math.abs(Math.floor(z / N) - c) + Math.abs(z % N - c)));
};
function best() {
  const depth = N === 3 ? 9 : 4;
  const b = board.slice();
  let bm = null, bv = -Infinity;
  for (const i of moveOrder(b)) {
    b[i] = 'O';
    const v = search(b, depth - 1, -Infinity, Infinity, false);
    b[i] = null;
    if (v > bv) { bv = v; bm = i; }
  }
  return bm;
}

['opp', 'size', 'pow'].forEach(id => $(id).addEventListener('change', newGame));
$('new').onclick = newGame;
renderXP();
