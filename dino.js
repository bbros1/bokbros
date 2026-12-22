'use strict';
// ---------- Dino Crossing: hop a dinosaur across roads, rivers and train tracks ----------
(function () {
  const T = 48, COLS = 9, ROWS = 12, W = T * COLS, H = T * ROWS, WRAP = W + 4 * T, HOP = 0.12;
  const cv = document.getElementById('dinocanvas'), ctx = cv.getContext('2d');
  const el = id => document.getElementById(id);
  const CAR_COLORS = ['#e53935', '#1e88e5', '#fdd835', '#8e24aa', '#fb8c00', '#ffffff'];
  let lanes, pl, camB, state = 'ready', score, idle, raf, last, open = false, queue, deadType, deathT, t = 0;

  document.querySelector('[data-game="dino"]').onclick = () => { el('hub').hidden = true; el('dino').hidden = false; open = true; reset(); last = performance.now(); raf = requestAnimationFrame(loop); };
  el('dinoback').onclick = () => { open = false; cancelAnimationFrame(raf); el('dino').hidden = true; el('hub').hidden = false; };

  const colX = c => c * T + T / 2;
  const snap = x => colX(Math.max(0, Math.min(COLS - 1, Math.round((x - T / 2) / T))));
  const pick = ws => { let r = Math.random() * ws.reduce((a, b) => a + b[1], 0); for (const [k, w] of ws) { if ((r -= w) <= 0) return k; } return ws[0][0]; };

  function genLane(r) {
    const prev = lanes[r - 1]; let type = 'grass';
    if (r >= 3) {
      type = pick([['grass', 0.3], ['road', 0.35], ['river', 0.2], ['rail', 0.15]].map(([k, w]) => {
        if (prev && prev.type === k) { if (k === 'river' && prev.run >= 2) return [k, 0]; if (k === 'road' && prev.run >= 3) return [k, 0]; if (k === 'rail') return [k, 0]; if (k === 'grass' && prev.run >= 2) return [k, w * 0.3]; }
        return [k, w];
      }));
    }
    const L = { type, run: prev && prev.type === type ? prev.run + 1 : 1, r, dir: Math.random() < 0.5 ? -1 : 1 };
    const sc = 1 + Math.min(0.6, r / 150); // lanes get a bit faster the further you go
    if (type === 'grass') { L.trees = []; if (r >= 2) { for (let c = 0; c < COLS; c++) if (Math.random() < 0.2) L.trees.push(c); while (COLS - L.trees.length < 3) L.trees.pop(); } }
    else if (type === 'road') {
      L.speed = T * (1.3 + Math.random() * 1.7) * sc; L.cars = [];
      for (let x = Math.random() * T * 3; x < WRAP - T; ) { const truck = Math.random() < 0.3, w = truck ? 2 * T : T; L.cars.push({ x: x - 2 * T, w, truck, c: CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)] }); x += w + T * (2.5 + Math.random() * 3.5); }
    } else if (type === 'river') {
      L.speed = T * (0.8 + Math.random() * 1.0) * sc; L.logs = [];
      for (let x = Math.random() * T * 2; x < WRAP - T; ) { const w = T * (2 + Math.floor(Math.random() * 2)); L.logs.push({ x: x - 2 * T, w }); x += w + T * (1 + Math.random()); }
    } else { L.timer = 1 + Math.random() * 3; L.state = 'idle'; L.len = T * 10; L.trainX = -999; }
    lanes[r] = L;
  }
  const ensure = n => { while (lanes.length <= n) genLane(lanes.length); };

  function reset() {
    lanes = []; ensure(16);
    pl = { x: colX(4), row: 0, hop: null, face: 0 };
    camB = -1; score = 0; idle = 0; state = 'ready'; queue = null; deadType = null; deathT = 0;
    el('dinoscore').textContent = 0; el('dinobest').textContent = save.dinoBest || 0;
    el('dinostatus').textContent = 'Press an arrow key, WASD or Space to start';
    hideName('dino'); renderLB('dino');
  }

  function hopTo(dx, dy) {
    if (state === 'ready') { state = 'play'; el('dinostatus').textContent = 'Go go go!'; }
    if (state !== 'play') return;
    if (pl.hop) { queue = { dx, dy }; return; }
    const nr = pl.row + dy; if (nr < 0 && dy < 0 || (dy < 0 && nr < camB)) return;
    ensure(nr + 16); const lane = lanes[nr]; if (!lane) return;
    let tx = pl.x + dx * T;
    if (lane.type !== 'river') tx = snap(tx);
    if (tx < T / 2 - 2 || tx > W - T / 2 + 2) return;
    if (lane.type === 'grass' && lane.trees.includes(Math.round((tx - T / 2) / T))) return; // a tree is in the way
    pl.hop = { t: 0, fx: pl.x, fr: pl.row, tx, tr: nr };
    pl.face = dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 0 : 2; idle = 0;
  }

  function land() {
    pl.x = pl.hop.tx; pl.row = pl.hop.tr; pl.hop = null;
    const L = lanes[pl.row];
    if (pl.row > score) { score = pl.row; el('dinoscore').textContent = score; }
    if (L.type === 'river' && !L.logs.some(g => pl.x > g.x + 4 && pl.x < g.x + g.w - 4)) return die('water');
    if (queue) { const q = queue; queue = null; hopTo(q.dx, q.dy); }
  }

  function die(type) {
    if (state === 'over') return;
    state = 'over'; deadType = type; deathT = 0; pl.hop = null;
    const xp = Math.floor(score / 15), msgs = { car: 'Splat! A car got you.', train: 'Choo choo! A train got you.', water: 'Splash! Dinos cannot swim.', eagle: 'A pterodactyl snatched you for standing still!', swept: 'The log carried you off the edge!' };
    if (score > (save.dinoBest || 0)) { save.dinoBest = score; el('dinobest').textContent = score; }
    persist(); if (xp) addXP(xp);
    el('dinostatus').textContent = msgs[type] + ' Score ' + score + (xp ? ' (+' + xp + ' XP)' : '') + '. Press Space to try again.';
    if (score > 0) askName('dino', score);
  }

  function update(dt) {
    t += dt; if (state === 'over') { deathT += dt; }
    for (const L of lanes) {
      if (!L) continue;
      if (L.type === 'road') for (const c of L.cars) { c.x += L.dir * L.speed * dt; if (L.dir > 0 && c.x > W + 2 * T) c.x -= WRAP; if (L.dir < 0 && c.x + c.w < -2 * T) c.x += WRAP; }
      else if (L.type === 'river') for (const g of L.logs) { g.x += L.dir * L.speed * dt; if (L.dir > 0 && g.x > W + 2 * T) g.x -= WRAP; if (L.dir < 0 && g.x + g.w < -2 * T) g.x += WRAP; }
      else if (L.type === 'rail') {
        L.timer -= dt;
        if (L.state === 'idle' && L.timer <= 0) { L.state = 'warn'; L.timer = 1.2; }
        else if (L.state === 'warn' && L.timer <= 0) { L.state = 'train'; L.trainX = L.dir > 0 ? -L.len : W; }
        else if (L.state === 'train') { L.trainX += L.dir * 900 * dt; if ((L.dir > 0 && L.trainX > W + 50) || (L.dir < 0 && L.trainX + L.len < -50)) { L.state = 'idle'; L.timer = 2 + Math.random() * 4; } }
      }
    }
    if (state !== 'play') return;
    if (pl.hop) { pl.hop.t += dt / HOP; if (pl.hop.t >= 1) land(); if (state !== 'play') return; }
    const er = pl.hop ? (pl.hop.t < 0.5 ? pl.hop.fr : pl.hop.tr) : pl.row, ex = pl.hop ? pl.hop.fx + (pl.hop.tx - pl.hop.fx) * pl.hop.t : pl.x, L = lanes[er];
    if (!pl.hop && L.type === 'river') { pl.x += L.dir * L.speed * dt; if (pl.x < -4 || pl.x > W + 4) return die('swept'); }
    if (L.type === 'road') for (const c of L.cars) if (Math.abs(ex - (c.x + c.w / 2)) < c.w / 2 + 12) return die('car');
    if (L.type === 'rail' && L.state === 'train' && ex > L.trainX - 12 && ex < L.trainX + L.len + 12) return die('train');
    const target = pl.row - 4; if (target > camB) camB += (target - camB) * Math.min(1, dt * 5);
    idle += dt; if (idle > 7) die('eagle');
  }

  const ry = r => H - (r - camB + 1) * T;
  function drawLane(L, r) {
    const y = ry(r);
    if (!L || L.type === 'grass') {
      for (let c = 0; c < COLS; c++) { ctx.fillStyle = (c + r) % 2 ? '#7ccc72' : '#72c068'; ctx.fillRect(c * T, y, T, T); }
      if (L) L.trees.forEach(c => { const cx = c * T + T / 2; ctx.fillStyle = '#6d4c2f'; ctx.fillRect(cx - 4, y + 28, 8, 12); ctx.fillStyle = '#2e7d32'; ctx.beginPath(); ctx.arc(cx, y + 20, 19, 0, 7); ctx.fill(); ctx.fillStyle = '#43a047'; ctx.beginPath(); ctx.arc(cx - 5, y + 14, 9, 0, 7); ctx.fill(); });
    } else if (L.type === 'road') {
      ctx.fillStyle = '#4a4a52'; ctx.fillRect(0, y, W, T); ctx.fillStyle = 'rgba(255,255,255,.5)';
      for (let x = 8; x < W; x += 40) ctx.fillRect(x, y + T / 2 - 1.5, 20, 3);
      for (const c of L.cars) {
        const cy = y + 8, ch = T - 16; ctx.fillStyle = c.truck ? '#cfd8dc' : c.c; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(c.x, cy, c.w, ch, 6) : ctx.rect(c.x, cy, c.w, ch); ctx.fill();
        const front = L.dir > 0 ? c.x + c.w : c.x;
        if (c.truck) { ctx.fillStyle = c.c; const cabW = T * 0.7, cabX = L.dir > 0 ? c.x + c.w - cabW : c.x; ctx.fillRect(cabX, cy, cabW, ch); ctx.fillStyle = '#90caf9'; ctx.fillRect(L.dir > 0 ? cabX + cabW - 12 : cabX + 4, cy + 4, 8, ch - 8); }
        else { ctx.fillStyle = '#90caf9'; ctx.fillRect(c.x + c.w * 0.3, cy + 4, c.w * 0.4, ch - 8); }
        ctx.fillStyle = '#fff59d'; ctx.fillRect(front - (L.dir > 0 ? 4 : 0), cy + 3, 4, 5); ctx.fillRect(front - (L.dir > 0 ? 4 : 0), cy + ch - 8, 4, 5);
      }
    } else if (L.type === 'river') {
      ctx.fillStyle = '#3fa7e0'; ctx.fillRect(0, y, W, T);
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.beginPath();
      for (let x = ((t * 20 * L.dir) % 40 + 40) % 40 - 40; x < W; x += 40) { ctx.moveTo(x, y + 12); ctx.quadraticCurveTo(x + 10, y + 6, x + 20, y + 12); ctx.moveTo(x + 14, y + 34); ctx.quadraticCurveTo(x + 24, y + 28, x + 34, y + 34); } ctx.stroke();
      for (const g of L.logs) { ctx.fillStyle = '#8d5a2b'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(g.x, y + 6, g.w, T - 12, 10) : ctx.rect(g.x, y + 6, g.w, T - 12); ctx.fill(); ctx.strokeStyle = '#5d3a17'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let bx = g.x + 16; bx < g.x + g.w - 8; bx += 24) { ctx.moveTo(bx, y + 10); ctx.lineTo(bx + 5, y + T - 10); } ctx.stroke(); ctx.fillStyle = '#c99a5b'; ctx.beginPath(); ctx.ellipse(g.x + 9, y + T / 2, 5, 11, 0, 0, 7); ctx.ellipse(g.x + g.w - 9, y + T / 2, 5, 11, 0, 0, 7); ctx.fill(); }
    } else {
      ctx.fillStyle = '#8a7a68'; ctx.fillRect(0, y, W, T); ctx.fillStyle = '#5d4b37'; for (let x = 4; x < W; x += 14) ctx.fillRect(x, y + 6, 6, T - 12);
      ctx.fillStyle = '#b0b6bd'; ctx.fillRect(0, y + 14, W, 3); ctx.fillRect(0, y + T - 17, W, 3);
      if (L.state === 'warn' && Math.floor(t * 8) % 2) { ctx.fillStyle = '#ff1744'; [14, W - 14].forEach(lx => { ctx.beginPath(); ctx.arc(lx, y + T / 2, 8, 0, 7); ctx.fill(); }); }
      else if (L.state === 'warn') { ctx.fillStyle = '#7a1020'; [14, W - 14].forEach(lx => { ctx.beginPath(); ctx.arc(lx, y + T / 2, 8, 0, 7); ctx.fill(); }); }
      if (L.state === 'train') for (let i = 0; i < 10; i++) { const x = L.trainX + i * T, head = (L.dir > 0 ? i === 9 : i === 0); ctx.fillStyle = head ? '#1a237e' : (i % 2 ? '#c62828' : '#ef5350'); ctx.fillRect(x + 1, y + 5, T - 2, T - 10); ctx.fillStyle = '#ffe082'; ctx.fillRect(x + 8, y + 12, 10, 8); ctx.fillRect(x + 26, y + 12, 10, 8); if (head) { ctx.fillStyle = '#fff59d'; ctx.fillRect(L.dir > 0 ? x + T - 6 : x, y + 14, 6, 14); } }
    }
  }

  function drawDino(cx, cy, face, squash) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(face * Math.PI / 2); ctx.scale(1, squash || 1);
    ctx.fillStyle = '#388e3c'; ctx.beginPath(); ctx.moveTo(-7, 8); ctx.quadraticCurveTo(0, 30, 7, 8); ctx.fill(); // tail
    ctx.fillStyle = '#43a047'; ctx.beginPath(); ctx.ellipse(0, 2, 13, 16, 0, 0, 7); ctx.fill();            // body
    ctx.fillStyle = '#a5d6a7'; ctx.beginPath(); ctx.ellipse(0, 4, 7, 10, 0, 0, 7); ctx.fill();               // belly
    ctx.fillStyle = '#ff9800'; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-4, i * 8 + 4); ctx.lineTo(4, i * 8 + 4); ctx.lineTo(0, i * 8 - 2); ctx.fill(); } // back plates
    ctx.fillStyle = '#2e7d32'; ctx.beginPath(); ctx.ellipse(-13, 2, 4, 6, 0, 0, 7); ctx.ellipse(13, 2, 4, 6, 0, 0, 7); ctx.fill(); // feet
    ctx.fillStyle = '#66bb6a'; ctx.beginPath(); ctx.arc(0, -14, 10, 0, 7); ctx.fill();                      // head
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-4.5, -16, 3.2, 0, 7); ctx.arc(4.5, -16, 3.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-4.5, -17, 1.5, 0, 7); ctx.arc(4.5, -17, 1.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#1b5e20'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -11, 3.5, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.restore();
  }

  function draw() {
    ctx.fillStyle = '#7ccc72'; ctx.fillRect(0, 0, W, H);
    for (let r = Math.floor(camB) - 1; r <= Math.ceil(camB + ROWS) + 1; r++) drawLane(lanes[r], r);
    let cx = pl.x, cy = ry(pl.row) + T / 2, lift = 0;
    if (pl.hop) { cx = pl.hop.fx + (pl.hop.tx - pl.hop.fx) * pl.hop.t; cy = ry(pl.hop.fr) + T / 2 + (ry(pl.hop.tr) - ry(pl.hop.fr)) * pl.hop.t; lift = Math.sin(Math.PI * pl.hop.t) * 14; }
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(cx, cy + 8, 13 - lift * 0.2, 6, 0, 0, 7); ctx.fill();
    if (state === 'over' && deadType === 'water') { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(cx, cy, 8 + deathT * 40 + k * 10, 0, 7); ctx.stroke(); } }
    else if (state === 'over' && deadType === 'eagle') { ctx.fillStyle = '#4e342e'; ctx.beginPath(); ctx.moveTo(cx - 40, cy - 40 - deathT * 200); ctx.lineTo(cx, cy - 20 - deathT * 200); ctx.lineTo(cx + 40, cy - 40 - deathT * 200); ctx.lineTo(cx, cy - 55 - deathT * 200); ctx.fill(); drawDino(cx, cy - deathT * 200, pl.face, 1); }
    else drawDino(cx, cy - lift, pl.face, state === 'over' && (deadType === 'car' || deadType === 'train') ? 0.3 : 1);
    ctx.textAlign = 'left'; ctx.font = 'bold 34px system-ui'; ctx.lineWidth = 5; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff'; ctx.strokeText(String(score), 12, 42); ctx.fillText(String(score), 12, 42);
    if (state === 'play' && idle > 4) { ctx.textAlign = 'center'; ctx.font = 'bold 22px system-ui'; ctx.fillStyle = '#ff5252'; ctx.strokeText('Keep moving! ' + Math.max(0, 7 - idle).toFixed(0), W / 2, 90); ctx.fillText('Keep moving! ' + Math.max(0, 7 - idle).toFixed(0), W / 2, 90); }
    if (state === 'ready') { ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, H / 2 - 40, W, 80); ctx.fillStyle = '#fff'; ctx.font = 'bold 26px system-ui'; ctx.fillText('DINO CROSSING', W / 2, H / 2 - 4); ctx.font = '15px system-ui'; ctx.fillText('Arrow keys or WASD to hop', W / 2, H / 2 + 22); }
  }

  function loop(now) {
    if (!open) return;
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    update(dt); draw(); raf = requestAnimationFrame(loop);
  }

  const dirs = { arrowup: [0, 1], w: [0, 1], arrowdown: [0, -1], s: [0, -1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  document.addEventListener('keydown', e => {
    if (!open || el('dino').hidden) return;
    const k = e.key.toLowerCase();
    if (dirs[k]) { e.preventDefault(); if (!e.repeat) hopTo(...dirs[k]); }
    else if (k === ' ') { e.preventDefault(); if (state === 'over' && deathT > 0.4) reset(); else if (state === 'ready') hopTo(0, 1); }
  });
  let t0;
  cv.addEventListener('touchstart', e => { e.preventDefault(); t0 = e.touches[0]; }, { passive: false });
  cv.addEventListener('touchend', e => {
    e.preventDefault(); if (!t0) return;
    if (state === 'over') { if (deathT > 0.4) reset(); return; }
    const t1 = e.changedTouches[0], dx = t1.clientX - t0.clientX, dy = t1.clientY - t0.clientY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) hopTo(0, 1);
    else if (Math.abs(dx) > Math.abs(dy)) hopTo(Math.sign(dx), 0); else hopTo(0, dy < 0 ? 1 : -1);
  }, { passive: false });
})();
