'use strict';
// ---------- Hide From the Seeker: a haunted-house platformer (leaderboard id 'seeker') ----------
(function () {
  const W = 800, H = 450, HEART = '\u{2764}';
  const PL = [{ x1: 0, x2: 800, y: 410 }, { x1: 60, x2: 300, y: 330 }, { x1: 500, x2: 740, y: 330 }, { x1: 200, x2: 600, y: 250 }, { x1: 30, x2: 250, y: 170 }, { x1: 550, x2: 770, y: 170 }];
  const LAD = [{ x: 100, a: 0, b: 1 }, { x: 700, a: 0, b: 2 }, { x: 250, a: 1, b: 3 }, { x: 520, a: 2, b: 3 }, { x: 230, a: 3, b: 4 }, { x: 580, a: 3, b: 5 }];
  const SPOTS0 = [{ p: 0, x: 280, t: 'closet' }, { p: 0, x: 480, t: 'barrel' }, { p: 1, x: 175, t: 'bush' }, { p: 2, x: 610, t: 'closet' }, { p: 3, x: 380, t: 'barrel' }, { p: 3, x: 460, t: 'bush' }, { p: 4, x: 120, t: 'closet' }, { p: 5, x: 670, t: 'barrel' }];
  const DOOR = { p: 5, x: 740 };
  const cv = document.getElementById('skcanvas'), ctx = cv.getContext('2d'), el = id => document.getElementById(id);
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const bg = document.createElement('canvas'); bg.width = W; bg.height = H; const dk = document.createElement('canvas'); dk.width = W; dk.height = H; const dctx = dk.getContext('2d');
  let raf, last, open = false, state = 'menu', t = 0, level = 1, score = 0, lives = 3, keysGot = 0, keysNeed = 3, keys = [], spots = [], seekers = [], p, parts = [], dust = [], msgs = [], shake = 0, flash = 0, doorOpen = false, stT = 0, bgDone = false, hitFlash = 0;
  const K = {}, btn = {};

  document.querySelector('[data-game="seeker"]').onclick = () => { el('hub').hidden = true; el('seeker').hidden = false; open = true; if (!bgDone) buildBG(); reset(); last = performance.now(); raf = requestAnimationFrame(loop); };
  el('skback').onclick = () => { open = false; cancelAnimationFrame(raf); el('seeker').hidden = true; el('hub').hidden = false; };

  // ---------- pre-rendered house ----------
  function buildBG() {
    bgDone = true; const g = bg.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2a2147'); gr.addColorStop(1, '#171230'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,.035)'; for (let x = 0; x < W; x += 24) g.fillRect(x, 0, 12, H);
    g.fillStyle = 'rgba(0,0,0,.18)'; PL.forEach(pl => { if (pl.y < 410) g.fillRect(pl.x1, pl.y - 70, pl.x2 - pl.x1, 70); });
    [[120, 70], [400, 60], [690, 90], [400, 340]].forEach(([x, y]) => { g.fillStyle = '#0c0a1c'; g.fillRect(x - 28, y - 30, 56, 70); g.fillStyle = '#7fa2e8'; g.fillRect(x - 24, y - 26, 48, 62); g.fillStyle = '#c8d8ff'; g.fillRect(x - 24, y - 26, 48, 20); g.strokeStyle = '#0c0a1c'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y - 26); g.lineTo(x, y + 36); g.moveTo(x - 24, y + 5); g.lineTo(x + 24, y + 5); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 10, y - 10, 5, 0, 7); g.fill(); });
    g.fillStyle = '#3b2a1d'; g.fillRect(0, 0, 8, H); g.fillRect(W - 8, 0, 8, H);
    PL.forEach((pl, i) => { const w = pl.x2 - pl.x1, grd = g.createLinearGradient(0, pl.y, 0, pl.y + 14); grd.addColorStop(0, '#8a5a34'); grd.addColorStop(1, '#4a2e1a'); g.fillStyle = grd; g.fillRect(pl.x1, pl.y, w, i ? 12 : 40); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(pl.x1, pl.y, w, 2); g.fillStyle = 'rgba(0,0,0,.25)'; for (let x = pl.x1 + 30; x < pl.x2; x += 60) g.fillRect(x, pl.y + 2, 2, i ? 10 : 36); if (i) { g.fillStyle = '#3a2414'; for (let x = pl.x1 + 16; x < pl.x2 - 10; x += 70) { g.beginPath(); g.moveTo(x, pl.y + 12); g.lineTo(x + 14, pl.y + 12); g.lineTo(x, pl.y + 26); g.fill(); } } });
    LAD.forEach(l => { const y1 = PL[l.b].y, y2 = PL[l.a].y; g.strokeStyle = '#6b4a2b'; g.lineWidth = 3; g.beginPath(); g.moveTo(l.x - 8, y1); g.lineTo(l.x - 8, y2); g.moveTo(l.x + 8, y1); g.lineTo(l.x + 8, y2); g.stroke(); g.lineWidth = 2.5; g.strokeStyle = '#8a6439'; for (let y = y1 + 8; y < y2; y += 12) { g.beginPath(); g.moveTo(l.x - 8, y); g.lineTo(l.x + 8, y); g.stroke(); } });
  }

  // ---------- setup ----------
  function reset() { level = 1; score = 0; lives = 3; state = 'menu'; msgs = []; parts = []; initLevel(); hideName('seeker'); renderLB('seeker'); upd(); el('skbest').textContent = save.seekerBest || 0; el('skstatus').textContent = 'Collect the keys, then reach the glowing door. Hide from the seeker!'; }
  function initLevel() {
    keysNeed = Math.min(8, 2 + level); keysGot = 0; doorOpen = false; spots = SPOTS0.map(s => ({ p: s.p, x: s.x, t: s.t, open: 0, warn: 0 }));
    keys = []; for (let i = 0; i < keysNeed; i++) { let pi, x, tries = 0; do { pi = Math.floor(Math.random() * PL.length); x = rnd(PL[pi].x1 + 30, PL[pi].x2 - 30); tries++; } while (tries < 40 && (LAD.some(l => Math.abs(l.x - x) < 18 && (l.a === pi || l.b === pi)) || keys.some(k => Math.abs(k.x - x) < 70 && k.p === pi) || (pi === DOOR.p && x > 700) || (pi === 0 && x < 90))); keys.push({ p: pi, x, y: PL[pi].y - 26, got: false }); }
    p = { x: 40, y: PL[0].y, vx: 0, vy: 0, onG: true, plat: 0, climb: -1, hidden: -1, hideT: 0, face: 1, inv: 1.5, run: 0, sq: 0 };
    seekers = [mkSeeker(2, 620, '#3b4a7a', 0)]; if (level >= 4) seekers.push(mkSeeker(4, 120, '#5a3b7a', 1)); if (level >= 8) seekers.push(mkSeeker(5, 700, '#7a3b3b', 2));
  }
  function mkSeeker(pl, x, coat, i) { return { plat: pl, x, y: PL[pl].y, dir: -1, coat, mode: 'patrol', goal: null, wait: rnd(0.5, 1.5), chaseT: 0, searchT: rnd(4, 7) + i * 2, spot: -1, climbing: false, lad: 0, up: true, walk: 0, moving: false, openT: 0, alert: 0, id: i }; }
  const seekSpeed = () => Math.min(100, 66 + level * 6);
  function upd() { el('sklevel').textContent = level; el('skkeys').textContent = keysGot + '/' + keysNeed; el('sklives').textContent = HEART.repeat(Math.max(0, lives)) || '-'; el('skscore').textContent = score; }
  const say = (s, c) => { msgs.push({ s, c: c || '#fff', life: 2 }); if (msgs.length > 3) msgs.shift(); };
  function burst(x, y, n, c, sp) { for (let i = 0; i < n; i++) parts.push({ x, y, vx: rnd(-1, 1) * sp, vy: rnd(-1.2, 0.2) * sp, life: rnd(0.3, 0.7), max: 0.7, c, s: rnd(2, 4) }); }

  // ---------- pathing ----------
  function route(from, to) {
    if (from === to) return -1; const prev = {}; prev[from] = null; const q = [from];
    while (q.length) { const c = q.shift(); if (c === to) break; LAD.forEach((l, i) => { const n = l.a === c ? l.b : l.b === c ? l.a : -1; if (n >= 0 && !(n in prev)) { prev[n] = { from: c, l: i }; q.push(n); } }); }
    if (!(to in prev)) return -1; let c = to; while (prev[c] && prev[c].from !== from) c = prev[c].from; return prev[c] ? prev[c].l : -1;
  }
  function walkTo(s, dt, spd) {
    s.moving = false; if (!s.goal) return true; let tx = s.goal.x;
    if (s.plat !== s.goal.plat) { const l = route(s.plat, s.goal.plat); if (l < 0) { s.goal = null; return true; } tx = LAD[l].x; if (Math.abs(s.x - tx) < 3) { s.climbing = true; s.lad = l; s.up = LAD[l].a === s.plat; s.x = tx; return false; } }
    const dx = tx - s.x; if (Math.abs(dx) < 3) { s.x = tx; if (s.plat === s.goal.plat) return true; return false; }
    s.dir = dx > 0 ? 1 : -1; s.x += s.dir * Math.min(spd * dt, Math.abs(dx)); s.walk += dt * spd * 0.09; s.moving = true; return false;
  }
  function canSee(s) {
    if (s.climbing || p.hidden >= 0 || p.inv > 0.0) return false; const dy = Math.abs(s.y - p.y); if (p.climb >= 0 ? dy > 40 : dy > 14) return false; const dx = p.x - s.x, range = 230 + level * 8;
    if (Math.abs(dx) < 40) return true; return Math.sign(dx) === s.dir && Math.abs(dx) < range;
  }
  function seekerUpdate(s, dt) {
    s.alert = Math.max(0, s.alert - dt);
    if (s.climbing) { const l = LAD[s.lad], ty = s.up ? PL[l.b].y : PL[l.a].y, d = Math.sign(ty - s.y); s.y += d * 105 * dt; s.moving = false; if (Math.abs(ty - s.y) < 2) { s.y = ty; s.plat = s.up ? l.b : l.a; s.climbing = false; } return; }
    const base = seekSpeed();
    if (canSee(s)) { if (s.mode !== 'chase') { s.alert = 1; say('SPOTTED!', '#ff6b6b'); shake = Math.max(shake, 0.3); } s.mode = 'chase'; s.chaseT = 4; if (s.spot >= 0) { spots[s.spot].warn = 0; s.spot = -1; } }
    if (s.mode === 'chase') {
      s.chaseT -= dt; const pp = p.climb >= 0 ? LAD[p.climb].a : p.plat; s.goal = { plat: pp, x: p.x }; walkTo(s, dt, base * 1.7);
      if (s.chaseT <= 0) { s.mode = 'patrol'; s.goal = null; s.wait = 1.2; say('He lost you...', '#aab'); }
    } else if (s.mode === 'search') {
      const sp = spots[s.spot]; s.goal = { plat: sp.p, x: sp.x }; if (s.openT > 0) { s.openT -= dt; sp.open = Math.min(1, sp.open + dt * 3); s.moving = false; if (s.openT <= 0) { if (p.hidden === s.spot) { caught(s); } else { say('Nobody here...', '#aab'); } sp.warn = 0; s.mode = 'patrol'; s.spot = -1; s.goal = null; s.wait = 0.8; } }
      else if (walkTo(s, dt, base * 1.25)) { s.openT = 1.15; s.dir = 1; }
    } else {
      s.searchT -= dt;
      if (s.wait > 0) { s.wait -= dt; s.moving = false; if (Math.random() < dt * 0.9) s.dir *= -1; }
      else if (s.searchT <= 0) {
        let pick = -1; if (p.hidden >= 0 && Math.random() < Math.min(0.75, 0.3 + level * 0.05)) pick = p.hidden; else { const c = spots.map((_, i) => i).filter(i => spots[i].warn <= 0 && !seekers.some(o => o.spot === i)); pick = c.length ? c[Math.floor(Math.random() * c.length)] : -1; }
        if (pick >= 0) { s.mode = 'search'; s.spot = pick; spots[pick].warn = 6; s.alert = 1.2; s.searchT = Math.max(3.5, rnd(6, 9) - level * 0.4); } else s.searchT = 3;
      } else {
        if (!s.goal) { if (Math.random() < 0.45 && p.plat >= 0) s.goal = { plat: p.plat, x: clamp(p.x + rnd(-200, 200), PL[p.plat].x1 + 20, PL[p.plat].x2 - 20) }; else { const pi = Math.floor(Math.random() * PL.length); s.goal = { plat: pi, x: rnd(PL[pi].x1 + 20, PL[pi].x2 - 20) }; } }
        if (walkTo(s, dt, base)) { s.goal = null; s.wait = rnd(0.8, 2); }
      }
    }
    if (p.hidden < 0 && p.inv <= 0 && Math.abs(p.x - s.x) < 17 && Math.abs(p.y - s.y) < 22 && !s.climbing) caught(s);
  }
  function caught(s) {
    if (p.inv > 0 || state !== 'play') return; lives--; shake = 0.8; hitFlash = 1; burst(p.x, p.y - 15, 24, '#ff6b6b', 220); upd();
    if (lives <= 0) { gameOver(); return; }
    say('CAUGHT! ' + lives + (lives === 1 ? ' life left' : ' lives left'), '#ff6b6b'); p.x = 40; p.y = PL[0].y; p.vx = p.vy = 0; p.plat = 0; p.climb = -1; p.hidden = -1; p.inv = 2.6;
    seekers.forEach((o, i) => { const far = [[2, 620], [4, 120], [5, 700]][i] || [3, 400]; o.plat = far[0]; o.x = far[1]; o.y = PL[far[0]].y; o.mode = 'patrol'; o.goal = null; o.climbing = false; o.wait = 1.5; o.spot = -1; });
    spots.forEach(sp => { sp.warn = 0; sp.open = 0; });
  }
  function gameOver() {
    state = 'over'; stT = 0; const xp = Math.floor(score / 50); if (score > (save.seekerBest || 0)) { save.seekerBest = score; el('skbest').textContent = score; } persist(); if (xp) addXP(xp);
    el('skstatus').textContent = 'Caught! You reached level ' + level + ' - score ' + score + (xp ? ' (+' + xp + ' XP)' : '') + '. Press Space to play again.'; if (score > 0) askName('seeker', score); upd();
  }

  // ---------- player ----------
  const left = () => K.arrowleft || K.a || btn.left, right = () => K.arrowright || K.d || btn.right, upK = () => K.arrowup || K.w || btn.up, downK = () => K.arrowdown || K.s || btn.down;
  let jumpQ = 0; function pressJump() { jumpQ = 0.12; }
  function playerUpdate(dt) {
    p.inv = Math.max(0, p.inv - dt); jumpQ = Math.max(0, jumpQ - dt); p.sq = Math.max(0, p.sq - dt * 4);
    if (p.hidden >= 0) { p.hideT += dt; if (p.hideT > 0.3 && (upK() || left() || right() || jumpQ > 0)) { p.hidden = -1; p.vy = 0; jumpQ = 0; } return; }
    const dir = (right() ? 1 : 0) - (left() ? 1 : 0);
    if (p.climb >= 0) {
      const l = LAD[p.climb], top = PL[l.b].y, bot = PL[l.a].y; p.vx = 0;
      if (jumpQ > 0 && dir) { p.climb = -1; p.vy = -420; p.vx = dir * 170; p.onG = false; jumpQ = 0; return; }
      const dy = (downK() ? 1 : 0) - (upK() ? 1 : 0); p.y += dy * 135 * dt; p.run += Math.abs(dy) * dt * 8;
      if (p.y <= top) { p.y = top; p.climb = -1; p.plat = l.b; p.onG = true; } else if (p.y >= bot) { p.y = bot; p.climb = -1; p.plat = l.a; p.onG = true; } return;
    }
    p.vx += (dir * 190 - p.vx) * Math.min(1, dt * 14); if (dir) p.face = dir; if (dir && p.onG) p.run += dt * 12;
    if (p.onG && (upK() || downK())) { const wantUp = upK(); for (let i = 0; i < LAD.length; i++) { const l = LAD[i]; if (Math.abs(p.x - l.x) < 13) { if (wantUp && Math.abs(p.y - PL[l.a].y) < 3) { p.climb = i; p.x = l.x; p.onG = false; return; } if (!wantUp && Math.abs(p.y - PL[l.b].y) < 3) { p.climb = i; p.x = l.x; p.onG = false; return; } } } }
    if (p.onG && downK()) { for (let i = 0; i < spots.length; i++) { const sp = spots[i]; if (Math.abs(p.x - sp.x) < 22 && Math.abs(p.y - PL[sp.p].y) < 3) { p.hidden = i; p.hideT = 0; p.x = sp.x; p.vx = 0; burst(sp.x, p.y - 20, 8, '#8a6aff', 60); return; } } }
    if (p.onG && (jumpQ > 0 || (upK() && !nearLadder()))) { p.vy = -640; p.onG = false; jumpQ = 0; p.sq = 1; }
    const py = p.y; p.vy += 1800 * dt; p.y += p.vy * dt; p.x = clamp(p.x + p.vx * dt, 14, W - 14); p.onG = false;
    for (let i = 0; i < PL.length; i++) { const pl = PL[i]; if (p.vy >= 0 && py <= pl.y + 1 && p.y >= pl.y && p.x >= pl.x1 - 2 && p.x <= pl.x2 + 2) { if (p.vy > 300) { p.sq = 1; burst(p.x, pl.y, 4, 'rgba(200,180,150,.7)', 50); } p.y = pl.y; p.vy = 0; p.onG = true; p.plat = i; break; } }
  }
  function nearLadder() { return LAD.some(l => Math.abs(p.x - l.x) < 13 && (Math.abs(p.y - PL[l.a].y) < 3 || Math.abs(p.y - PL[l.b].y) < 3)); }

  // ---------- update ----------
  function update(dt) {
    t += dt; shake = Math.max(0, shake - dt * 1.7); flash = Math.max(0, flash - dt * 2); hitFlash = Math.max(0, hitFlash - dt * 1.5);
    parts.forEach(q => { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 400 * dt; q.life -= dt; }); parts = parts.filter(q => q.life > 0); msgs.forEach(m => m.life -= dt); msgs = msgs.filter(m => m.life > 0);
    dust.forEach(d => { d.x += d.vx * dt; d.y += Math.sin(t + d.o) * 6 * dt; if (d.x < 0) d.x = W; if (d.x > W) d.x = 0; });
    if (state !== 'play') { if (state === 'level') { stT -= dt; if (stT <= 0) { level++; initLevel(); state = 'play'; upd(); } } if (state === 'menu') seekers.forEach(s => { s.walk += dt; }); return; }
    playerUpdate(dt); seekers.forEach(s => { if (state === 'play') seekerUpdate(s, dt); }); if (state !== 'play') return;
    keys.forEach(k => { if (!k.got && p.hidden < 0 && Math.abs(p.x - k.x) < 18 && Math.abs((p.y - 14) - k.y) < 26) { k.got = true; keysGot++; score += 10; burst(k.x, k.y, 14, '#ffd60a', 140); say('Key ' + keysGot + '/' + keysNeed, '#ffd60a'); if (keysGot >= keysNeed) { doorOpen = true; say('The door is open! Reach it!', '#80ed99'); } upd(); } });
    if (doorOpen && p.hidden < 0 && p.plat === DOOR.p && Math.abs(p.y - PL[DOOR.p].y) < 3 && Math.abs(p.x - DOOR.x) < 20) { score += 100 * level + (lives === 3 ? 50 : 0); state = 'level'; stT = 1.8; flash = 0.6; burst(DOOR.x, PL[DOOR.p].y - 25, 30, '#80ed99', 200); say('LEVEL ' + level + ' CLEARED!', '#80ed99'); upd(); el('skstatus').textContent = 'Level ' + level + ' cleared! Get ready...'; return; }
    if (p.hidden >= 0) el('skstatus').textContent = 'Hidden! (Up or move to leave). Watch for a flashing ? spot.'; else el('skstatus').textContent = seekers.some(s => s.mode === 'chase') ? 'RUN! Break line of sight and find a hiding spot!' : (doorOpen ? 'Door open - head to the top right!' : 'Find the keys. Press Down at a closet, barrel or bush to hide.');
  }

  // ---------- drawing ----------
  function drawSpot(sp, i) {
    const pl = PL[sp.p], x = sp.x, y = pl.y, o = sp.open, isMine = p.hidden === i; ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 0, 22, 4, 0, 0, 7); ctx.fill();
    if (sp.t === 'closet') { ctx.fillStyle = '#5a3a22'; ctx.fillRect(-18, -56, 36, 56); ctx.fillStyle = '#6e4a2c'; ctx.fillRect(-16, -54, 32, 52); ctx.fillStyle = '#4a2e18'; ctx.fillRect(-1, -54, 2, 52); if (o > 0) { ctx.fillStyle = '#0a0612'; ctx.fillRect(-16 + 14 * o, -54, 32 - 28 * o, 52); } ctx.fillStyle = '#e0c060'; ctx.beginPath(); ctx.arc(-5, -28, 2, 0, 7); ctx.arc(5, -28, 2, 0, 7); ctx.fill(); }
    else if (sp.t === 'barrel') { ctx.fillStyle = '#7a4a24'; ctx.beginPath(); ctx.ellipse(0, -22, 19, 24, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#8f5a2d'; ctx.fillRect(-18, -40, 36, 36); ctx.fillStyle = '#c0c4cc'; ctx.fillRect(-19, -34, 38, 4); ctx.fillRect(-19, -14, 38, 4); ctx.fillStyle = '#5a3414'; ctx.beginPath(); ctx.ellipse(0, -42, 17, 5, 0, 0, 7); ctx.fill(); if (o > 0) { ctx.fillStyle = '#0a0612'; ctx.beginPath(); ctx.ellipse(0, -42, 14, 4, 0, 0, 7); ctx.fill(); } }
    else { ctx.fillStyle = '#1f6a3a'; [[-12, -18, 15], [0, -26, 18], [12, -16, 14], [-4, -12, 14], [6, -10, 12]].forEach(([bx, by, r]) => { ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.fill(); }); ctx.fillStyle = '#2f8f50'; [[-8, -24, 8], [6, -30, 9], [10, -14, 7]].forEach(([bx, by, r]) => { ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.fill(); }); ctx.fillStyle = '#c0304a'; ctx.beginPath(); ctx.arc(-9, -12, 2.5, 0, 7); ctx.arc(9, -30, 2.5, 0, 7); ctx.fill(); }
    if (isMine) { const bl = Math.sin(t * 1.6) > 0.94 ? 0 : 1; ctx.fillStyle = '#fff'; const ey = sp.t === 'closet' ? -34 : sp.t === 'barrel' ? -40 : -22; ctx.fillRect(-7, ey, 5, 6 * bl + 1); ctx.fillRect(2, ey, 5, 6 * bl + 1); ctx.fillStyle = '#111'; ctx.fillRect(-5 + p.face, ey + 1, 2, 4 * bl); ctx.fillRect(4 + p.face, ey + 1, 2, 4 * bl); ctx.strokeStyle = 'rgba(120,255,160,.7)'; ctx.lineWidth = 2; ctx.strokeRect(-22, -60, 44, 62); }
    if (sp.warn > 0) { const a = 0.5 + 0.5 * Math.sin(t * 10); ctx.strokeStyle = 'rgba(255,214,10,' + a + ')'; ctx.lineWidth = 3; ctx.strokeRect(-24, -62, 48, 64); ctx.fillStyle = 'rgba(255,214,10,' + a + ')'; ctx.font = 'bold 22px system-ui'; ctx.textAlign = 'center'; ctx.fillText('?', 0, -68); }
    ctx.restore();
  }
  function drawPlayer() {
    if (p.hidden >= 0) return; if (p.inv > 0 && Math.floor(t * 12) % 2) return; const sq = p.sq, bob = p.onG && Math.abs(p.vx) > 20 ? Math.abs(Math.sin(p.run)) * 2.5 : 0, climb = p.climb >= 0;
    ctx.save(); ctx.translate(p.x, p.y); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(0, 1, 11, 3.5, 0, 0, 7); ctx.fill();
    const sx = 1 + (p.onG ? sq * 0.18 : 0) - (!p.onG && !climb ? 0.1 : 0), sy = 1 - (p.onG ? sq * 0.18 : 0) + (!p.onG && !climb ? 0.14 : 0); ctx.translate(0, -bob); ctx.scale(sx, sy);
    if (!climb) { const fw = Math.sin(p.run) * (p.onG && Math.abs(p.vx) > 20 ? 5 : 0); ctx.fillStyle = '#1b3a52'; ctx.fillRect(-7 + fw, -6, 5, 6); ctx.fillRect(2 - fw, -6, 5, 6); } else { const cw = Math.sin(p.run) * 4; ctx.fillStyle = '#1b3a52'; ctx.fillRect(-7, -6 + cw, 5, 6); ctx.fillRect(2, -6 - cw, 5, 6); }
    const g = ctx.createRadialGradient(-3, -22, 2, 0, -14, 16); g.addColorStop(0, '#6fe3d0'); g.addColorStop(1, '#1fa595'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -15, 11, 14, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; const ex = climb ? 0 : p.face * 3; ctx.beginPath(); ctx.ellipse(ex - 3.5, -19, 3.8, 4.6, 0, 0, 7); ctx.ellipse(ex + 4.5, -19, 3.8, 4.6, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#111'; const dx = climb ? 0 : p.face * 1.4; ctx.beginPath(); ctx.arc(ex - 3.5 + dx, -18.5, 1.9, 0, 7); ctx.arc(ex + 4.5 + dx, -18.5, 1.9, 0, 7); ctx.fill();
    if (seekers.some(s => s.mode === 'chase')) { ctx.strokeStyle = '#111'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(ex + 0.5, -10, 2.6, Math.PI, 0); ctx.stroke(); } else { ctx.strokeStyle = '#0d4b44'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(ex + 0.5, -11, 3, 0.15, Math.PI - 0.15); ctx.stroke(); }
    ctx.restore();
  }
  function drawSeeker(s) {
    const d = s.dir, w = s.moving ? Math.sin(s.walk) : 0, ch = s.mode === 'chase'; ctx.save(); ctx.translate(s.x, s.y); ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(0, 1, 13, 4, 0, 0, 7); ctx.fill();
    if (s.climbing) { ctx.fillStyle = '#16162a'; ctx.fillRect(-6, -10, 5, 10); ctx.fillRect(1, -10, 5, 10); } else { ctx.strokeStyle = '#16162a'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-3, -16); ctx.lineTo(-3 + w * 7, 0); ctx.moveTo(3, -16); ctx.lineTo(3 - w * 7, 0); ctx.stroke(); }
    ctx.fillStyle = s.coat; ctx.beginPath(); ctx.moveTo(-11, -14); ctx.lineTo(-8, -41); ctx.lineTo(8, -41); ctx.lineTo(11, -14); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-1, -40, 2, 26);
    ctx.fillStyle = '#e8d8c4'; ctx.beginPath(); ctx.arc(0, -48, 7, 0, 7); ctx.fill(); ctx.fillStyle = '#16162a'; ctx.beginPath(); ctx.ellipse(0, -53, 12, 2.8, 0, 0, 7); ctx.fill(); ctx.fillRect(-7, -64, 14, 11);
    ctx.fillStyle = ch ? '#ff2a2a' : '#222'; if (!s.climbing) { ctx.beginPath(); ctx.arc(d * 3, -48, 1.8, 0, 7); ctx.arc(d * 6.5, -48, 1.8, 0, 7); ctx.fill(); }
    if (!s.climbing) { ctx.strokeStyle = s.coat; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(d * 4, -36); ctx.lineTo(d * 16, -32); ctx.stroke(); ctx.fillStyle = '#3a3a44'; ctx.fillRect(d > 0 ? 14 : -22, -35, 8, 6); ctx.fillStyle = '#ffe680'; ctx.fillRect(d > 0 ? 20 : -22, -35, 2, 6); }
    ctx.restore();
    if (ch || s.alert > 0) { ctx.fillStyle = ch ? '#ff3b3b' : '#ffd60a'; ctx.font = 'bold 26px system-ui'; ctx.textAlign = 'center'; ctx.fillText(ch ? '!' : '?', s.x, s.y - 70 - Math.abs(Math.sin(t * 8)) * 3); }
  }
  const beam = s => { if (s.climbing) return null; const hx = s.x + s.dir * 20, hy = s.y - 32, rg = 230 + level * 8; return { hx, hy, rg, pts: [[hx, hy], [hx + s.dir * rg, s.y - 52], [hx + s.dir * rg, s.y + 4]] }; };
  function drawDark() {
    dctx.globalCompositeOperation = 'source-over'; dctx.fillStyle = 'rgba(3,1,12,0.74)'; dctx.clearRect(0, 0, W, H); dctx.fillRect(0, 0, W, H); dctx.globalCompositeOperation = 'destination-out';
    [[120, 70], [400, 60], [690, 90], [400, 340]].forEach(([x, y]) => { const g = dctx.createRadialGradient(x, y + 40, 4, x, y + 40, 130); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); dctx.fillStyle = g; dctx.fillRect(x - 130, y - 90, 260, 260); });
    if (p.hidden < 0) { const g = dctx.createRadialGradient(p.x, p.y - 16, 6, p.x, p.y - 16, 120); g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(1, 'rgba(0,0,0,0)'); dctx.fillStyle = g; dctx.fillRect(p.x - 120, p.y - 140, 240, 240); }
    keys.forEach(k => { if (k.got) return; const g = dctx.createRadialGradient(k.x, k.y, 2, k.x, k.y, 46); g.addColorStop(0, 'rgba(0,0,0,.8)'); g.addColorStop(1, 'rgba(0,0,0,0)'); dctx.fillStyle = g; dctx.fillRect(k.x - 46, k.y - 46, 92, 92); });
    { const dy = PL[DOOR.p].y - 28, g = dctx.createRadialGradient(DOOR.x, dy, 4, DOOR.x, dy, doorOpen ? 100 : 50); g.addColorStop(0, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)'); dctx.fillStyle = g; dctx.fillRect(DOOR.x - 100, dy - 100, 200, 200); }
    seekers.forEach(s => { const b = beam(s); if (!b) return; const g = dctx.createLinearGradient(b.hx, 0, b.hx + s.dir * b.rg, 0); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0.05)'); dctx.fillStyle = g; dctx.beginPath(); b.pts.forEach((q, i) => i ? dctx.lineTo(q[0], q[1]) : dctx.moveTo(q[0], q[1])); dctx.closePath(); dctx.fill(); const g2 = dctx.createRadialGradient(s.x, s.y - 30, 3, s.x, s.y - 30, 60); g2.addColorStop(0, 'rgba(0,0,0,.6)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); dctx.fillStyle = g2; dctx.fillRect(s.x - 60, s.y - 90, 120, 120); });
    ctx.drawImage(dk, 0, 0);
    ctx.globalCompositeOperation = 'lighter'; seekers.forEach(s => { const b = beam(s); if (!b) return; const g = ctx.createLinearGradient(b.hx, 0, b.hx + s.dir * b.rg, 0); const c = s.mode === 'chase' ? '255,120,100' : '255,236,150'; g.addColorStop(0, 'rgba(' + c + ',.34)'); g.addColorStop(1, 'rgba(' + c + ',0)'); ctx.fillStyle = g; ctx.beginPath(); b.pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.fill(); }); ctx.globalCompositeOperation = 'source-over';
  }
  function drawDoor() {
    const pl = PL[DOOR.p], x = DOOR.x, y = pl.y; ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#2b1a0e'; ctx.fillRect(-20, -62, 40, 62); ctx.fillStyle = doorOpen ? '#b8ffd0' : '#4a2f1b'; ctx.fillRect(-16, -58, 32, 58);
    if (doorOpen) { ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5); ctx.fillStyle = '#fff'; ctx.fillRect(-16, -58, 32, 58); ctx.globalAlpha = 1; ctx.fillStyle = '#2a8a4a'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('EXIT', 0, -64); } else { ctx.fillStyle = '#e0c060'; ctx.beginPath(); ctx.arc(8, -28, 2.5, 0, 7); ctx.fill(); ctx.fillStyle = '#ff6b6b'; ctx.fillRect(-4, -40, 8, 8); }
    ctx.restore();
  }
  function drawKeys() { keys.forEach(k => { if (k.got) return; const by = Math.sin(t * 3 + k.x) * 3; ctx.save(); ctx.translate(k.x, k.y + by); ctx.rotate(Math.sin(t * 2 + k.x) * 0.15); ctx.fillStyle = '#ffd60a'; ctx.strokeStyle = '#a07800'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(-5, 0, 5.5, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#2a2147'; ctx.beginPath(); ctx.arc(-5, 0, 2, 0, 7); ctx.fill(); ctx.fillStyle = '#ffd60a'; ctx.fillRect(0, -1.7, 13, 3.4); ctx.fillRect(9, 0, 2.6, 5); ctx.fillRect(5, 0, 2.6, 4); ctx.restore(); if (Math.sin(t * 6 + k.x) > 0.8) { ctx.fillStyle = '#fff'; ctx.fillRect(k.x + 8, k.y - 10 + by, 2, 2); } }); }
  function text(s, x, y, size, fill, align) { ctx.font = '900 ' + size + 'px "Arial Black", system-ui, sans-serif'; ctx.textAlign = align || 'center'; ctx.lineWidth = Math.max(3, size / 7); ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); ctx.fillStyle = fill; ctx.fillText(s, x, y); }
  function render() {
    ctx.save(); ctx.translate(rnd(-1, 1) * shake * 8, rnd(-1, 1) * shake * 8); ctx.drawImage(bg, 0, 0);
    spots.forEach(drawSpot); drawDoor(); drawKeys(); seekers.forEach(drawSeeker); drawPlayer();
    parts.forEach(q => { ctx.globalAlpha = Math.max(0, q.life / q.max); ctx.fillStyle = q.c; ctx.fillRect(q.x, q.y, q.s, q.s); }); ctx.globalAlpha = 1;
    drawDark(); ctx.fillStyle = 'rgba(255,255,255,.35)'; dust.forEach(d => ctx.fillRect(d.x, d.y, d.s, d.s)); ctx.restore();
    const chase = seekers.some(s => s.mode === 'chase'); if (chase && state === 'play') { const a = 0.18 + 0.12 * Math.sin(t * 9), g = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 480); g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, 'rgba(255,30,30,' + (a + 0.25) + ')'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    if (hitFlash > 0) { ctx.fillStyle = 'rgba(255,60,60,' + hitFlash * 0.45 + ')'; ctx.fillRect(0, 0, W, H); } if (flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + flash * 0.5 + ')'; ctx.fillRect(0, 0, W, H); }
    ctx.fillStyle = 'rgba(8,6,20,.72)'; ctx.fillRect(0, 0, W, 26); ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'left'; ctx.fillStyle = '#ff6b8a'; ctx.fillText(HEART.repeat(Math.max(0, lives)), 10, 18); ctx.fillStyle = '#ffd60a'; ctx.fillText('KEYS ' + keysGot + '/' + keysNeed, 110, 18); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('LEVEL ' + level, W / 2, 18); ctx.textAlign = 'right'; ctx.fillStyle = '#9fe3ff'; ctx.fillText('SCORE ' + score, W - 10, 18);
    msgs.forEach((m, i) => { ctx.globalAlpha = Math.min(1, m.life * 2); text(m.s, W / 2, 56 + i * 24, 20, m.c); }); ctx.globalAlpha = 1;
    if (state === 'menu') { ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 110, W, 220); text('HIDE FROM THE SEEKER', W / 2, 172, 42, '#fff'); ctx.font = '600 15px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd60a'; ctx.fillText('Collect every key, then escape through the door at the top right.', W / 2, 206); ctx.fillStyle = '#fff'; ctx.fillText('Arrows / WASD move  ·  Space jump  ·  Up/Down climb ladders  ·  DOWN at a closet, barrel or bush to hide', W / 2, 234); ctx.fillText('A flashing ? means the seeker is coming to check that hiding spot - get out!', W / 2, 258); ctx.fillText('Press SPACE or click to start', W / 2, 296); }
    if (state === 'level') text('LEVEL CLEARED!', W / 2, H / 2, 54, '#80ed99');
    if (state === 'over') { ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(0, 120, W, 190); text('CAUGHT!', W / 2, 190, 60, '#ff6b6b'); text('Level ' + level + '  ·  Score ' + score, W / 2, 232, 26, '#fff'); ctx.font = '600 16px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('Press SPACE to play again', W / 2, 272); }
  }
  for (let i = 0; i < 36; i++) dust.push({ x: Math.random() * W, y: Math.random() * H, vx: rnd(-8, 8), s: Math.random() < 0.3 ? 2 : 1.3, o: Math.random() * 6 });
  function loop(now) { if (!open) return; const dt = Math.min(1 / 30, (now - last) / 1000); last = now; update(dt); render(); raf = requestAnimationFrame(loop); }
  function startGame() { if (state === 'menu') { state = 'play'; p.inv = 1.5; } else if (state === 'over') reset(); }

  const used = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', ' '];
  document.addEventListener('keydown', e => { if (!open || el('seeker').hidden) return; const k = e.key.toLowerCase(); if (!used.includes(k)) return; e.preventDefault(); const rep = e.repeat; K[k] = true; if (state !== 'play') { if (!rep) startGame(); return; } if (k === ' ' && !rep) pressJump(); });
  document.addEventListener('keyup', e => { K[e.key.toLowerCase()] = false; });
  cv.addEventListener('pointerdown', e => { e.preventDefault(); startGame(); });
  const hold = (id, on, off) => { const b = el(id); b.addEventListener('pointerdown', e => { e.preventDefault(); on(); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, off)); };
  hold('skleft', () => { btn.left = true; if (state !== 'play') startGame(); }, () => { btn.left = false; }); hold('skright', () => { btn.right = true; if (state !== 'play') startGame(); }, () => { btn.right = false; });
  hold('skup', () => { btn.up = true; }, () => { btn.up = false; }); hold('skdown', () => { btn.down = true; }, () => { btn.down = false; }); hold('skjump', () => { pressJump(); if (state !== 'play') startGame(); }, () => { });
})();
