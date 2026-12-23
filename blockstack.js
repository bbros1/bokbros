'use strict';
// ---------- Block Stack: a falling-blocks puzzle (leaderboard id 'blockstack') ----------
(function () {
  const COLS = 10, ROWS = 20, C = 24, BX = 120, BY = 30, W = 480, H = 540;
  const SH = { I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], O: [[1, 1], [1, 1]], T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]], S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]], Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]], J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]], L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]] };
  const COL = { I: '#35d6f5', O: '#ffd23f', T: '#b45cff', S: '#4cd964', Z: '#ff4d5e', J: '#3d7bff', L: '#ff9a3c' };
  const cv = document.getElementById('bscanvas'), ctx = cv.getContext('2d'), el = id => document.getElementById(id);
  const rnd = (a, b) => a + Math.random() * (b - a);
  let raf, last, open = false, state = 'menu', t = 0, board, cur, hold, canHold, queue, bag, score, level, lines, combo, gravT, lockT, lockResets, parts, msgs, shake, flashRows, clearT, paused, over, stars = [];
  const inp = { left: false, right: false, down: false }; let dasT = 0, dasDir = 0, arrT = 0;

  document.querySelector('[data-game="blockstack"]').onclick = () => { el('hub').hidden = true; el('blockstack').hidden = false; open = true; reset(); last = performance.now(); raf = requestAnimationFrame(loop); };
  el('bsback').onclick = () => { open = false; cancelAnimationFrame(raf); el('blockstack').hidden = true; el('hub').hidden = false; };

  const rot = (m, cw) => { const n = m.length, r = m.map(row => row.slice()); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (cw) r[y][x] = m[n - 1 - x][y]; else r[y][x] = m[x][n - 1 - y]; } return r; };
  function refill() { const b = Object.keys(SH); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } queue.push(...b); }
  function reset() {
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(null)); queue = []; refill(); refill(); hold = null; canHold = true; score = 0; level = 1; lines = 0; combo = -1; gravT = 0; lockT = 0; lockResets = 0; parts = []; msgs = []; shake = 0; flashRows = []; clearT = 0; paused = false; state = 'menu'; cur = null;
    stars = []; for (let i = 0; i < 26; i++) stars.push({ x: rnd(0, W), y: rnd(0, H), s: rnd(6, 22), v: rnd(6, 20), c: Object.values(COL)[i % 7] });
    spawn(); upd(); el('bsbest').textContent = save.blockBest || 0; hideName('blockstack'); renderLB('blockstack'); el('bsstatus').textContent = 'Press Space or click to start. Clear lines, don\'t reach the top!';
  }
  const upd = () => { el('bsscore').textContent = score; el('bslevel').textContent = level; el('bslines').textContent = lines; };
  const say = (s, c) => { msgs.push({ s, c: c || '#fff', life: 1.6 }); if (msgs.length > 3) msgs.shift(); };
  function fits(m, x, y) { for (let r = 0; r < m.length; r++) for (let c = 0; c < m.length; c++) if (m[r][c]) { const bx = x + c, by = y + r; if (bx < 0 || bx >= COLS || by >= ROWS) return false; if (by >= 0 && board[by][bx]) return false; } return true; }
  function spawn(type) {
    if (queue.length < 6) refill(); const tt = type || queue.shift(), m = SH[tt].map(r => r.slice()); cur = { t: tt, m, x: Math.floor((COLS - m.length) / 2), y: tt === 'I' ? -1 : 0 }; gravT = 0; lockT = 0; lockResets = 0;
    if (!fits(cur.m, cur.x, cur.y)) { endGame(); }
  }
  const grav = () => Math.max(0.03, Math.pow(0.8 - (level - 1) * 0.007, level - 1));
  function move(dx) { if (fits(cur.m, cur.x + dx, cur.y)) { cur.x += dx; if (lockT > 0 && lockResets < 15) { lockT = 0; lockResets++; } return true; } return false; }
  function rotate(cw) {
    if (cur.t === 'O') return; const m = rot(cur.m, cw), kicks = cur.t === 'I' ? [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1], [0, -2]] : [[0, 0], [-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1], [-2, 0], [2, 0]];
    for (const k of kicks) if (fits(m, cur.x + k[0], cur.y + k[1])) { cur.m = m; cur.x += k[0]; cur.y += k[1]; if (lockT > 0 && lockResets < 15) { lockT = 0; lockResets++; } return; }
  }
  function ghostY() { let y = cur.y; while (fits(cur.m, cur.x, y + 1)) y++; return y; }
  function softStep() { if (fits(cur.m, cur.x, cur.y + 1)) { cur.y++; score += 1; upd(); return true; } return false; }
  function hardDrop() { let n = 0; while (fits(cur.m, cur.x, cur.y + 1)) { cur.y++; n++; } score += n * 2; shake = 0.25; for (let r = 0; r < cur.m.length; r++) for (let c = 0; c < cur.m.length; c++) if (cur.m[r][c]) burst((cur.x + c + 0.5) * C + BX, (cur.y + r + 1) * C + BY, 3, COL[cur.t], 70); lock(); }
  function doHold() { if (!canHold || state !== 'play') return; const tt = cur.t; if (hold) { spawn(hold); } else spawn(); hold = tt; canHold = false; }
  function burst(x, y, n, c, sp) { for (let i = 0; i < n; i++) parts.push({ x, y, vx: rnd(-1, 1) * sp, vy: rnd(-1.3, 0.3) * sp, life: rnd(0.3, 0.8), max: 0.8, c, s: rnd(2, 4.5) }); }
  function lock() {
    for (let r = 0; r < cur.m.length; r++) for (let c = 0; c < cur.m.length; c++) if (cur.m[r][c]) { const by = cur.y + r; if (by < 0) { endGame(); return; } board[by][cur.x + c] = cur.t; }
    canHold = true; const full = []; for (let y = 0; y < ROWS; y++) if (board[y].every(v => v)) full.push(y);
    if (full.length) { flashRows = full; clearT = 0.38; state = 'clear'; cur = null; full.forEach(y => { for (let x = 0; x < COLS; x++) burst(BX + (x + 0.5) * C, BY + (y + 0.5) * C, 3, COL[board[y][x]], 160); }); shake = 0.2 + full.length * 0.12; }
    else { combo = -1; spawn(); }
  }
  function finishClear() {
    const n = flashRows.length; flashRows.sort((a, b) => a - b); flashRows.forEach(y => { board.splice(y, 1); board.unshift(Array(COLS).fill(null)); }); combo++;
    const base = [0, 100, 300, 500, 800][n] * level + (combo > 0 ? 50 * combo * level : 0); score += base; lines += n; const nl = 1 + Math.floor(lines / 10); if (nl > level) { level = nl; say('LEVEL ' + level + '!', '#80ed99'); }
    say(['', 'SINGLE', 'DOUBLE', 'TRIPLE', 'BLOCK STACK!'][n] + (combo > 0 ? '  x' + (combo + 1) + ' combo' : ''), n === 4 ? '#ffd60a' : '#fff'); flashRows = []; state = 'play'; spawn(); upd();
  }
  function endGame() {
    state = 'over'; cur = null; const xp = Math.floor(score / 500); if (score > (save.blockBest || 0)) { save.blockBest = score; el('bsbest').textContent = score; } persist(); if (xp) addXP(xp);
    el('bsstatus').textContent = 'Game over! Score ' + score + ', ' + lines + ' lines' + (xp ? ' (+' + xp + ' XP)' : '') + '. Press Space to play again.'; if (score > 0) askName('blockstack', score); upd();
  }

  function update(dt) {
    t += dt; shake = Math.max(0, shake - dt * 1.8); parts.forEach(q => { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 500 * dt; q.life -= dt; }); parts = parts.filter(q => q.life > 0); msgs.forEach(m => m.life -= dt); msgs = msgs.filter(m => m.life > 0);
    stars.forEach(s => { s.y += s.v * dt; if (s.y > H + 20) { s.y = -20; s.x = rnd(0, W); } });
    if (state === 'clear') { clearT -= dt; if (clearT <= 0) finishClear(); return; }
    if (state !== 'play' || paused || !cur) return;
    if (dasDir) { dasT -= dt; if (dasT <= 0) { arrT -= dt; while (arrT <= 0) { move(dasDir); arrT += 0.04; } } }
    const g = inp.down ? Math.min(grav(), 0.04) : grav(); gravT += dt;
    while (gravT >= g) { gravT -= g; if (fits(cur.m, cur.x, cur.y + 1)) { cur.y++; if (inp.down) { score++; upd(); } lockT = 0; } else break; }
    if (!fits(cur.m, cur.x, cur.y + 1)) { lockT += dt; if (lockT >= 0.5) lock(); } else lockT = 0;
  }

  // ---------- drawing ----------
  function block(x, y, s, c, a) {
    ctx.globalAlpha = a == null ? 1 : a; const g = ctx.createLinearGradient(x, y, x + s, y + s); g.addColorStop(0, '#fff'); g.addColorStop(0.18, c); g.addColorStop(1, 'rgba(0,0,0,.55)'); ctx.fillStyle = c; ctx.fillRect(x, y, s, s); ctx.fillStyle = g; ctx.globalAlpha = (a == null ? 1 : a) * 0.85; ctx.fillRect(x, y, s, s); ctx.globalAlpha = a == null ? 1 : a;
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + 2, y + 2, s - 4, 3); ctx.fillRect(x + 2, y + 2, 3, s - 4); ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(x + 2, y + s - 4, s - 4, 2); ctx.fillRect(x + s - 4, y + 2, 2, s - 4); ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1); ctx.globalAlpha = 1;
  }
  function mini(tt, cx, cy, s) { const m = SH[tt], n = m.length; let minx = 9, maxx = -1, miny = 9, maxy = -1; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (m[r][c]) { minx = Math.min(minx, c); maxx = Math.max(maxx, c); miny = Math.min(miny, r); maxy = Math.max(maxy, r); } const w = (maxx - minx + 1) * s, h = (maxy - miny + 1) * s; for (let r = miny; r <= maxy; r++) for (let c = minx; c <= maxx; c++) if (m[r][c]) block(cx - w / 2 + (c - minx) * s, cy - h / 2 + (r - miny) * s, s, COL[tt]); }
  function panel(x, y, w, h, title) { ctx.fillStyle = 'rgba(10,12,32,.75)'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = 'rgba(140,160,255,.35)'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); ctx.fillStyle = '#9fb0ff'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText(title, x + w / 2, y + 16); }
  function text(s, x, y, size, fill, align) { ctx.font = '900 ' + size + 'px "Arial Black", system-ui, sans-serif'; ctx.textAlign = align || 'center'; ctx.lineWidth = Math.max(3, size / 7); ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); ctx.fillStyle = fill; ctx.fillText(s, x, y); }
  function render() {
    const bgG = ctx.createLinearGradient(0, 0, 0, H); const hue = 230 + level * 12; bgG.addColorStop(0, 'hsl(' + hue + ',55%,13%)'); bgG.addColorStop(1, 'hsl(' + (hue + 40) + ',60%,6%)'); ctx.fillStyle = bgG; ctx.fillRect(0, 0, W, H);
    stars.forEach(s => { ctx.globalAlpha = 0.07; ctx.fillStyle = s.c; ctx.fillRect(s.x, s.y, s.s, s.s); }); ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(Math.round(rnd(-1, 1) * shake * 8), Math.round(rnd(-1, 1) * shake * 8));
    const pulse = 0.5 + 0.5 * Math.sin(t * 3); ctx.shadowColor = 'hsl(' + hue + ',90%,60%)'; ctx.shadowBlur = 14 + pulse * 10; ctx.fillStyle = 'rgba(4,5,18,.88)'; ctx.fillRect(BX - 4, BY - 4, COLS * C + 8, ROWS * C + 8); ctx.shadowBlur = 0; ctx.strokeStyle = 'hsl(' + hue + ',85%,62%)'; ctx.lineWidth = 3; ctx.strokeRect(BX - 3, BY - 3, COLS * C + 6, ROWS * C + 6);
    ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = 1; x < COLS; x++) { ctx.moveTo(BX + x * C, BY); ctx.lineTo(BX + x * C, BY + ROWS * C); } for (let y = 1; y < ROWS; y++) { ctx.moveTo(BX, BY + y * C); ctx.lineTo(BX + COLS * C, BY + y * C); } ctx.stroke();
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const v = board[y][x]; if (v) { if (flashRows.indexOf(y) >= 0) { const k = (0.38 - clearT) / 0.38; block(BX + x * C, BY + y * C, C, COL[v]); ctx.fillStyle = 'rgba(255,255,255,' + (0.4 + 0.6 * Math.sin(k * Math.PI * 4) * 0.5 + 0.3) + ')'; ctx.fillRect(BX + x * C, BY + y * C, C, C); } else block(BX + x * C, BY + y * C, C, COL[v]); } }
    if (cur && state === 'play') {
      const gy = ghostY(); for (let r = 0; r < cur.m.length; r++) for (let c = 0; c < cur.m.length; c++) if (cur.m[r][c] && gy + r >= 0) { ctx.strokeStyle = COL[cur.t]; ctx.globalAlpha = 0.55; ctx.lineWidth = 2; ctx.strokeRect(BX + (cur.x + c) * C + 2, BY + (gy + r) * C + 2, C - 4, C - 4); ctx.fillStyle = COL[cur.t]; ctx.globalAlpha = 0.12; ctx.fillRect(BX + (cur.x + c) * C + 2, BY + (gy + r) * C + 2, C - 4, C - 4); ctx.globalAlpha = 1; }
      const lp = lockT > 0 ? 1 - lockT / 0.5 * 0.35 : 1; for (let r = 0; r < cur.m.length; r++) for (let c = 0; c < cur.m.length; c++) if (cur.m[r][c] && cur.y + r >= 0) block(BX + (cur.x + c) * C, BY + (cur.y + r) * C, C, COL[cur.t], lp);
    }
    parts.forEach(q => { ctx.globalAlpha = Math.max(0, q.life / q.max); ctx.fillStyle = q.c; ctx.fillRect(q.x, q.y, q.s, q.s); }); ctx.globalAlpha = 1; ctx.restore();
    panel(10, 30, 100, 90, 'HOLD'); if (hold) { ctx.globalAlpha = canHold ? 1 : 0.35; mini(hold, 60, 80, 17); ctx.globalAlpha = 1; }
    panel(W - 110, 30, 100, 200, 'NEXT'); for (let i = 0; i < 3; i++) mini(queue[i], W - 60, 78 + i * 56, 16);
    panel(10, 140, 100, 150, 'STATS'); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.fillStyle = '#9fb0ff'; ctx.fillText('SCORE', 60, 166); ctx.fillText('LEVEL', 60, 214); ctx.fillText('LINES', 60, 256); ctx.fillStyle = '#fff'; ctx.font = 'bold 18px system-ui'; ctx.fillText(String(score), 60, 190); ctx.fillText(String(level), 60, 234); ctx.fillText(String(lines), 60, 276);
    msgs.forEach((m, i) => { ctx.globalAlpha = Math.min(1, m.life * 2); text(m.s, BX + COLS * C / 2, BY + 120 + i * 28, 20, m.c); }); ctx.globalAlpha = 1;
    if (state === 'menu') { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(BX - 4, 150, COLS * C + 8, 200); text('BLOCK STACK', W / 2, 205, 30, '#fff'); ctx.font = '600 13px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd60a'; ctx.fillText('Arrows move · Up/X rotate · Z rotate back', W / 2, 238); ctx.fillText('Space hard drop · C hold · P pause', W / 2, 258); ctx.fillStyle = '#fff'; ctx.fillText('Press SPACE or click to start', W / 2, 300); }
    if (paused) { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(BX - 4, BY - 4, COLS * C + 8, ROWS * C + 8); text('PAUSED', W / 2, H / 2, 34, '#fff'); }
    if (state === 'over') { ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(BX - 4, 170, COLS * C + 8, 170); text('GAME OVER', W / 2, 218, 28, '#ff6b6b'); text('Score ' + score, W / 2, 256, 22, '#fff'); ctx.font = '600 13px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('Press SPACE to play again', W / 2, 300); }
  }
  function loop(now) { if (!open) return; const dt = Math.min(1 / 30, (now - last) / 1000); last = now; update(dt); render(); raf = requestAnimationFrame(loop); }
  function startOrRestart() { if (state === 'menu') { state = 'play'; el('bsstatus').textContent = 'Clear lines! 4 at once is a BLOCK STACK.'; return true; } if (state === 'over') { reset(); return true; } return false; }
  function press(a) {
    if (startOrRestart()) return; if (state !== 'play' || paused || !cur) { if (a === 'pause' && state === 'play') paused = !paused; return; }
    if (a === 'left') { inp.left = true; dasDir = -1; dasT = 0.16; arrT = 0; move(-1); } else if (a === 'right') { inp.right = true; dasDir = 1; dasT = 0.16; arrT = 0; move(1); } else if (a === 'down') { inp.down = true; } else if (a === 'rot') rotate(true); else if (a === 'rotb') rotate(false); else if (a === 'drop') hardDrop(); else if (a === 'hold') doHold(); else if (a === 'pause') paused = !paused;
  }
  function release(a) { if (a === 'left') { inp.left = false; dasDir = inp.right ? 1 : 0; } else if (a === 'right') { inp.right = false; dasDir = inp.left ? -1 : 0; } else if (a === 'down') inp.down = false; if (dasDir) { dasT = 0.1; arrT = 0; } }
  const map = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowdown: 'down', s: 'down', arrowup: 'rot', w: 'rot', x: 'rot', z: 'rotb', ' ': 'drop', c: 'hold', shift: 'hold', p: 'pause' };
  document.addEventListener('keydown', e => { if (!open || el('blockstack').hidden) return; const a = map[e.key.toLowerCase()]; if (!a) return; e.preventDefault(); if (e.repeat) return; press(a); });
  document.addEventListener('keyup', e => { if (!open) return; const a = map[e.key.toLowerCase()]; if (a) release(a); });
  cv.addEventListener('pointerdown', e => { e.preventDefault(); startOrRestart(); });
  const hold2 = (id, a, rep) => { const b = el(id); b.addEventListener('pointerdown', e => { e.preventDefault(); press(a); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => { if (rep) release(a); })); };
  hold2('bsleft', 'left', 1); hold2('bsright', 'right', 1); hold2('bsdown', 'down', 1); hold2('bsrot', 'rot'); hold2('bsdrop', 'drop'); hold2('bshold', 'hold');
})();
