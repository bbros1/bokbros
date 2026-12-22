'use strict';
// ---------- Apple's Hide & Seek (platformer): an apple runs and jumps through a 3-story house to find its hiding friends (leaderboard id 'hunt') ----------
(function () {
  const MW = 2800, MH = 1500, VW = 640, VH = 440, TIME = 180, SEARCH = 0.7;
  const FLOORS = [1400, 1040, 680], STORY = 360, RWID = 700, GRAV = 1700, JUMP = 760, RUN = 235;
  const ROOMS = [ // top row = attic, middle = upstairs, bottom = ground floor
    [{ n: 'Attic', c: '#a98664', f: ['📦', '🧳', '🪑', '🕯️', '🖼️', '🎻'] }, { n: 'Storage', c: '#9c8a76', f: ['📦', '🧳', '🪣', '🧰', '📦', '🧺'] }, { n: 'Workshop', c: '#a79a8c', f: ['🧰', '🛠️', '🪣', '📦', '🪑', '🕯️'] }, { n: 'Playroom', c: '#b5a07c', f: ['🧸', '🎲', '🎻', '📦', '🧳', '🖼️'] }],
    [{ n: 'Bedroom', c: '#e8c9a0', f: ['🛏️', '🧸', '🪞', '📚', '🧺', '🪑'] }, { n: 'Bathroom', c: '#b8e2ee', f: ['🛁', '🚽', '🚿', '🧴', '🧺', '🪞'] }, { n: 'Study', c: '#c9b79c', f: ['📚', '🪑', '🖼️', '🕯️', '📦', '🪴'] }, { n: 'Game Room', c: '#c9a9d6', f: ['🎮', '🧸', '🪑', '📺', '🎲', '🛋️'] }],
    [{ n: 'Kitchen', c: '#f1e4c8', f: ['🗄️', '🪣', '📦', '🛒', '🧺', '🫕'] }, { n: 'Living Room', c: '#d8bfe0', f: ['🛋️', '🪴', '📺', '🖼️', '🪑', '🧸'] }, { n: 'Dining Room', c: '#e6c9b0', f: ['🪑', '🕯️', '🪴', '🖼️', '🗄️', '🧺'] }, { n: 'Garage', c: '#b0b5ba', f: ['🚗', '📦', '🛞', '🧰', '🪣', '🛠️'] }]];
  const FRIENDS = [['🍌', 'Banana'], ['🍕', 'Pizza'], ['🍩', 'Donut'], ['🍔', 'Burger'], ['🥦', 'Broccoli'], ['🍓', 'Strawberry'], ['🧀', 'Cheese'], ['🥕', 'Carrot'], ['🌽', 'Corn'], ['🍇', 'Grapes']];
  const cv = document.getElementById('hncanvas'), ctx = cv.getContext('2d');
  const el = id => document.getElementById(id);
  let p, spots, plats, floats, parts, score, found, timeLeft, state = 'ready', t = 0, overT = 0, touch = null, search, callT, callCD, shake, raf, last, open = false, jumpBuf = 0, coyote = 0, dropT = 0, cam = { x: 0, y: 0 };
  const keys = {};

  document.querySelector('[data-game="hunt"]').onclick = () => { el('hub').hidden = true; el('hunt').hidden = false; open = true; reset(); last = performance.now(); raf = requestAnimationFrame(loop); };
  el('hnback').onclick = () => { open = false; cancelAnimationFrame(raf); el('hunt').hidden = true; el('hub').hidden = false; };

  const rnd = (a, b) => a + Math.random() * (b - a);
  const inStairs = x => x < 540 || x > MW - 540;

  function buildPlats() {
    const pl = [];
    FLOORS.forEach((y, i) => { pl.push({ x: 0, y, w: MW, floor: true, ground: i === 0 }); });
    FLOORS.slice(0, 2).forEach(yl => { // stairs up from this floor: 3 steps on each end
      for (let i = 0; i < 3; i++) { pl.push({ x: 60 + i * 110, y: yl - 90 * (i + 1), w: 110, step: true, base: yl }); pl.push({ x: MW - 60 - (i + 1) * 110, y: yl - 90 * (i + 1), w: 110, step: true, base: yl }); }
    });
    return pl;
  }

  function reset() {
    plats = buildPlats(); spots = [];
    p = { x: 1400, y: FLOORS[2 - 2 + 0] , vx: 0, vy: 0, face: 1, walk: 0, ground: true };
    FLOORS.forEach((fy, si) => {
      const row = 2 - si; // FLOORS[0] is the ground floor, which is the last row of ROOMS
      for (let tries = 0, n = 0; tries < 500 && n < 8; tries++) {
        const x = rnd(560, MW - 560); if (spots.some(s => s.y === fy && Math.abs(s.x - x) < 150) || (si === 0 && Math.abs(x - p.x) < 140)) continue;
        const room = ROOMS[row][Math.min(3, Math.floor(x / RWID))]; spots.push({ x, y: fy, e: room.f[Math.floor(Math.random() * room.f.length)], done: false, kind: 'empty' }); n++;
      }
      const shelfX = [];
      for (let tries = 0; tries < 300 && shelfX.length < 3; tries++) { const x = rnd(600, MW - 600); if (shelfX.every(q => Math.abs(q - x) > 330)) shelfX.push(x); }
      shelfX.forEach(x => { const room = ROOMS[row][Math.min(3, Math.floor(x / RWID))], sy = fy - 130; plats.push({ x: x - 95, y: sy, w: 190, shelf: true }); spots.push({ x, y: sy, e: room.f[Math.floor(Math.random() * room.f.length)], done: false, kind: 'empty', shelf: true }); });
    });
    const order = spots.map((_, i) => i).sort(() => Math.random() - 0.5);
    order.slice(0, FRIENDS.length).forEach((si, k) => { spots[si].kind = 'friend'; spots[si].fr = k; });
    order.slice(FRIENDS.length, FRIENDS.length + 5).forEach(si => { spots[si].kind = 'spider'; });
    floats = []; parts = []; score = 0; found = 0; timeLeft = TIME; state = 'ready'; touch = null; search = { spot: null, prog: 0 }; callT = 0; callCD = 0; shake = 0; overT = 0; jumpBuf = 0; coyote = 0; dropT = 0;
    cam = { x: Math.max(0, Math.min(MW - VW, p.x - VW / 2)), y: Math.max(0, Math.min(MH - VH, p.y - VH * 0.65)) };
    el('hnscore').textContent = 0; el('hntime').textContent = TIME; el('hnfound').textContent = '0/' + FRIENDS.length; el('hnbest').textContent = save.huntBest || 0;
    el('hnstatus').textContent = 'Run with the arrow keys or A/D, jump with Up, W or Space. Stand next to furniture to search it!';
    hideName('hunt'); renderLB('hunt');
  }
  const begin = () => { if (state === 'ready') { state = 'play'; el('hnstatus').textContent = 'Find your friends! Check every floor and shelf.'; } };

  function finish(all) {
    state = 'over'; overT = 0;
    const bonus = all ? Math.floor(timeLeft) * 2 : 0; score += bonus; el('hnscore').textContent = score;
    const xp = Math.floor(score / 20);
    if (score > (save.huntBest || 0)) { save.huntBest = score; el('hnbest').textContent = score; }
    persist(); if (xp) addXP(xp);
    el('hnstatus').textContent = (all ? 'You found all your friends! 🎉 Time bonus +' + bonus + '.' : "Time's up! You found " + found + ' of ' + FRIENDS.length + ' friends.') + ' Score ' + score + (xp ? ' (+' + xp + ' XP)' : '') + '. Press Space to play again.';
    if (score > 0) askName('hunt', score);
  }

  function callOut() {
    if (state === 'ready') begin();
    if (state !== 'play') return;
    if (callCD > 0) { el('hnstatus').textContent = 'Your voice needs a rest... ' + Math.ceil(callCD) + 's'; return; }
    callT = 3; callCD = 14; el('hnstatus').textContent = '📣 "Where are you?!" ...follow the arrow!';
  }
  el('hnsniff').onclick = e => { e.currentTarget.blur(); callOut(); };

  function reveal(s) {
    s.done = true;
    if (s.kind === 'empty') floats.push({ x: s.x, y: s.y - 60, text: 'Nobody here...', life: 1 });
    else if (s.kind === 'spider') { timeLeft = Math.max(0, timeLeft - 5); shake = 0.35; floats.push({ x: s.x, y: s.y - 60, e: '🕷️', text: 'Yikes! -5s', life: 1.3, red: true }); }
    else {
      const f = FRIENDS[s.fr]; found++; score += 100; s.friend = true;
      floats.push({ x: s.x, y: s.y - 60, e: f[0], text: 'Found ' + f[1] + '! +100', life: 1.5, gold: true });
      for (let k = 0; k < 10; k++) parts.push({ x: s.x, y: s.y - 20, vx: rnd(-140, 140), vy: rnd(-260, -40), life: 0.7, c: ['#ffe24a', '#fff', '#ff80ab'][k % 3] });
      el('hnscore').textContent = score; el('hnfound').textContent = found + '/' + FRIENDS.length;
      if (found >= FRIENDS.length) finish(true);
    }
  }

  function update(dt) {
    t += dt; shake = Math.max(0, shake - dt);
    floats.forEach(f => { f.y -= 35 * dt; f.life -= dt; }); floats = floats.filter(f => f.life > 0);
    parts.forEach(q => { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 500 * dt; q.life -= dt; }); parts = parts.filter(q => q.life > 0);
    if (state === 'over') { overT += dt; return; }
    // input
    let dx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0), jumpHeld = !!(keys.arrowup || keys.w || keys[' ']), down = !!(keys.arrowdown || keys.s);
    if (touch) { const px = p.x - cam.x, py = p.y - 20 - cam.y; if (touch.x < px - 22) dx = -1; else if (touch.x > px + 22) dx = 1; if (touch.y < py - 50) jumpHeld = true; if (touch.y > py + 60) down = true; }
    if (state === 'ready') { if (dx || jumpHeld) begin(); } else {
      p.vx += (dx * RUN - p.vx) * Math.min(1, dt * 16);
      if (dx) p.face = dx > 0 ? 1 : -1;
      coyote = p.ground ? 0.1 : Math.max(0, coyote - dt); jumpBuf = Math.max(0, jumpBuf - dt); dropT = Math.max(0, dropT - dt);
      if (jumpHeld && !p.jumpWas) jumpBuf = 0.12; p.jumpWas = jumpHeld;
      if (down && p.ground && !plats.find(q => q.ground && Math.abs(q.y - p.y) < 1)) dropT = 0.25;
      if (jumpBuf > 0 && coyote > 0) { p.vy = -JUMP; jumpBuf = 0; coyote = 0; p.ground = false; }
      if (!jumpHeld && p.vy < -260) p.vy = -260; // let go early for a short hop
      p.vy += GRAV * dt;
      const prev = p.y; p.y += p.vy * dt; p.x = Math.max(20, Math.min(MW - 20, p.x + p.vx * dt));
      p.ground = false;
      if (p.vy >= 0) {
        let hit = null;
        for (const q of plats) { if (q.ground ? false : dropT > 0) continue; if (prev <= q.y + 1 && p.y >= q.y && p.x > q.x - 6 && p.x < q.x + q.w + 6 && (!hit || q.y < hit.y)) hit = q; }
        if (hit) { p.y = hit.y; p.vy = 0; p.ground = true; }
      }
      if (p.ground && Math.abs(p.vx) > 20) p.walk += dt * 14;
      timeLeft -= dt; callT = Math.max(0, callT - dt); callCD = Math.max(0, callCD - dt);
      let near = null, nd = 50;
      for (const s of spots) { if (s.done || Math.abs(s.y - p.y) > 46) continue; const d = Math.abs(s.x - p.x); if (d < nd) { nd = d; near = s; } }
      if (near) { if (search.spot !== near) { search.spot = near; search.prog = 0; } search.prog += dt / SEARCH; if (search.prog >= 1) { search = { spot: null, prog: 0 }; reveal(near); } }
      else search = { spot: null, prog: 0 };
      if (state === 'play') { el('hntime').textContent = Math.max(0, Math.ceil(timeLeft)); if (timeLeft <= 0) { timeLeft = 0; el('hntime').textContent = 0; finish(false); } }
    }
    const cx = Math.max(0, Math.min(MW - VW, p.x - VW / 2)), cy = Math.max(0, Math.min(MH - VH, p.y - VH * 0.62));
    cam.x += (cx - cam.x) * Math.min(1, dt * 8); cam.y += (cy - cam.y) * Math.min(1, dt * 6);
  }

  function draw() {
    const sx = shake > 0 ? rnd(-4, 4) : 0, sy = shake > 0 ? rnd(-4, 4) : 0;
    const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#8fd3ff'); g.addColorStop(1, '#d9f0ff'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    ctx.save(); ctx.translate(-cam.x + sx, -cam.y + sy);
    // roof
    ctx.fillStyle = '#6d4c41'; ctx.beginPath(); ctx.moveTo(-40, FLOORS[2] - STORY + 4); ctx.lineTo(MW / 2, 60); ctx.lineTo(MW + 40, FLOORS[2] - STORY + 4); ctx.fill();
    ctx.fillStyle = '#5d4037'; for (let i = 0; i < 8; i++) ctx.fillRect(-40 + i * 360, 0, 0, 0);
    ctx.font = '60px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText('☁️', 300 + t * 6 % 600, 150); ctx.fillText('☁️', 2100 - (t * 6) % 600, 100);
    // rooms (one band per story)
    ROOMS.forEach((row, ri) => {
      const floorY = FLOORS[2 - ri], top = floorY - STORY;
      row.forEach((room, ci) => {
        const x = ci * RWID; if (x > cam.x + VW || x + RWID < cam.x || floorY < cam.y || top > cam.y + VH) return;
        ctx.fillStyle = room.c; ctx.fillRect(x, top, RWID, STORY);
        ctx.fillStyle = 'rgba(0,0,0,.05)'; for (let sxp = x; sxp < x + RWID; sxp += 60) ctx.fillRect(sxp, top, 30, STORY);
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x + 300, top + 70, 100, 90); ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 6; ctx.strokeRect(x + 300, top + 70, 100, 90); ctx.beginPath(); ctx.moveTo(x + 350, top + 70); ctx.lineTo(x + 350, top + 160); ctx.moveTo(x + 300, top + 115); ctx.lineTo(x + 400, top + 115); ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.font = 'bold 30px system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(room.n, x + 24, top + 48);
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x, top, 4, STORY);
      });
    });
    // floors, steps and shelves
    plats.forEach(q => {
      if (q.x > cam.x + VW || q.x + q.w < cam.x) return;
      if (q.floor) { ctx.fillStyle = '#8d6e63'; ctx.fillRect(q.x, q.y, q.w, q.ground ? 100 : 16); ctx.fillStyle = '#a1887f'; ctx.fillRect(q.x, q.y, q.w, 6); }
      else if (q.step) { ctx.fillStyle = '#795548'; ctx.fillRect(q.x, q.y, q.w, q.base - q.y); ctx.fillStyle = '#a1887f'; ctx.fillRect(q.x, q.y, q.w, 6); ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.strokeRect(q.x, q.y, q.w, q.base - q.y); }
      else { ctx.fillStyle = '#8d6e63'; ctx.fillRect(q.x, q.y, q.w, 12); ctx.fillStyle = '#a1887f'; ctx.fillRect(q.x, q.y, q.w, 5); ctx.fillStyle = '#6d4c41'; ctx.fillRect(q.x + 14, q.y + 12, 8, 10); ctx.fillRect(q.x + q.w - 22, q.y + 12, 8, 10); }
    });
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    spots.forEach(s => {
      if (s.x < cam.x - 60 || s.x > cam.x + VW + 60 || s.y < cam.y - 20 || s.y > cam.y + VH + 80) return;
      ctx.globalAlpha = s.done ? 0.4 : 1; ctx.font = '50px serif'; ctx.fillStyle = '#000'; ctx.fillText(s.e, s.x, s.y - 26); ctx.globalAlpha = 1;
      if (s.friend) { ctx.font = '28px serif'; ctx.fillText(FRIENDS[s.fr][0], s.x + 28, s.y - 56 + Math.sin(t * 6 + s.fr) * 3); }
      if (search.spot === s) { ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(s.x, s.y - 70, 11, 0, 7); ctx.stroke(); ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(s.x, s.y - 70, 11, -Math.PI / 2, -Math.PI / 2 + search.prog * Math.PI * 2); ctx.stroke(); }
    });
    drawApple();
    parts.forEach(q => { ctx.globalAlpha = Math.max(0, q.life / 0.7); ctx.fillStyle = q.c; ctx.fillRect(q.x, q.y, 5, 5); }); ctx.globalAlpha = 1;
    floats.forEach(f => { ctx.globalAlpha = Math.min(1, f.life * 1.5); if (f.e) { ctx.font = '30px serif'; ctx.fillStyle = '#000'; ctx.fillText(f.e, f.x, f.y - 12); } ctx.font = 'bold 16px system-ui'; ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.fillStyle = f.red ? '#ff6b6b' : f.gold ? '#ffe24a' : '#fff'; ctx.strokeText(f.text, f.x, f.y + 14); ctx.fillText(f.text, f.x, f.y + 14); ctx.globalAlpha = 1; });
    if (callT > 0 && state === 'play') {
      let best = null, bd = 1e9; spots.forEach(s => { if (!s.done && s.kind === 'friend') { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < bd) { bd = d; best = s; } } });
      if (best) { const a = Math.atan2(best.y - p.y, best.x - p.x), r = 60 + Math.sin(t * 10) * 4, ax = p.x + Math.cos(a) * r, ay = p.y - 24 + Math.sin(a) * r; ctx.save(); ctx.translate(ax, ay); ctx.rotate(a); ctx.fillStyle = '#ffd54f'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -10); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
        ctx.font = 'bold 13px system-ui'; ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff'; const lx = p.x + Math.cos(a) * (r + 28), ly = p.y - 24 + Math.sin(a) * (r + 28); ctx.strokeText(Math.round(bd / 10) + 'm', lx, ly); ctx.fillText(Math.round(bd / 10) + 'm', lx, ly); }
    }
    ctx.restore();
    // HUD
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.font = 'bold 24px system-ui'; ctx.lineWidth = 5; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff'; ctx.strokeText(score, 12, 30); ctx.fillText(score, 12, 30);
    ctx.textAlign = 'right'; ctx.fillStyle = timeLeft <= 20 ? '#ff5252' : '#fff'; ctx.strokeText(Math.ceil(timeLeft) + 's', VW - 12, 30); ctx.fillText(Math.ceil(timeLeft) + 's', VW - 12, 30);
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(VW / 2 - 130, 6, 260, 30); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '19px serif';
    FRIENDS.forEach((f, i) => { const got = spots.some(s => s.fr === i && s.done); ctx.globalAlpha = got ? 1 : 0.25; ctx.fillStyle = '#000'; ctx.fillText(f[0], VW / 2 - 117 + i * 26, 22); }); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(12, VH - 22, 90, 10); ctx.fillStyle = callCD > 0 ? '#90a4ae' : '#ffd54f'; ctx.fillRect(12, VH - 22, 90 * (1 - callCD / 14), 10); ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText('📣 CALL OUT (E)', 12, VH - 28);
    // mini-map
    const mw = 168, mh = 90, mx = VW - mw - 10, my = VH - mh - 10, k = mw / MW;
    ctx.fillStyle = 'rgba(30,20,10,.8)'; ctx.fillRect(mx, my, mw, mh);
    ROOMS.forEach((row, ri) => row.forEach((room, ci) => { ctx.fillStyle = room.c; ctx.globalAlpha = 0.6; ctx.fillRect(mx + ci * RWID * k + 1, my + (FLOORS[2 - ri] - STORY) * k * 1.0 + 0, RWID * k - 2, STORY * k - 1); })); ctx.globalAlpha = 1;
    spots.forEach(s => { if (s.done) { ctx.fillStyle = s.kind === 'spider' ? '#ff6b6b' : s.kind === 'empty' ? '#777' : '#ffd54f'; ctx.fillRect(mx + s.x * k - 1.5, my + s.y * k - 1.5, 3, 3); } });
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(mx, my, mw, mh);
    ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.arc(mx + p.x * k, my + p.y * k, 3, 0, 7); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    if (state === 'ready') { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 130, VW, 140); ctx.fillStyle = '#fff'; ctx.font = 'bold 30px system-ui'; ctx.fillText("APPLE'S HIDE & SEEK", VW / 2, 172); ctx.font = '16px system-ui'; ctx.fillText('Your 10 friends are hiding all over the house!', VW / 2, 204); ctx.fillText('Run and jump (Up / W / Space), and stand next to furniture', VW / 2, 228); ctx.fillText('to search it. Move to start.', VW / 2, 250); }
    if (state === 'over') { ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(0, 130, VW, 130); ctx.fillStyle = '#fff'; ctx.font = 'bold 28px system-ui'; ctx.fillText(found >= FRIENDS.length ? 'ALL FRIENDS FOUND!' : "TIME'S UP!", VW / 2, 172); ctx.font = '17px system-ui'; ctx.fillText('Found ' + found + ' of ' + FRIENDS.length + ' · Score ' + score, VW / 2, 204); ctx.fillText('Press Space to play again', VW / 2, 232); }
  }

  function drawApple() {
    const air = !p.ground, bob = !air ? Math.abs(Math.sin(p.walk)) * 3 : 0, sq = air ? 1 + Math.min(0.15, Math.abs(p.vy) / 4000) : 1;
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 1, 14, 4, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(p.x, p.y - 18 - bob); ctx.scale(p.face / sq, sq); ctx.font = '36px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText('🍎', 0, 0);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-5, 3, 3.4, 0, 7); ctx.arc(5, 3, 3.4, 0, 7); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-4, 3, 1.6, 0, 7); ctx.arc(6, 3, 1.6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7a1020'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 9, 3, 0.2, Math.PI - 0.2); ctx.stroke(); ctx.restore();
  }

  function loop(now) {
    if (!open) return;
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    update(dt); draw(); raf = requestAnimationFrame(loop);
  }

  const pos = q => { const r = cv.getBoundingClientRect(); return { x: (q.clientX - r.left) / r.width * VW, y: (q.clientY - r.top) / r.height * VH }; };
  cv.addEventListener('mousedown', e => { if (state === 'over' && overT > 0.5) { reset(); return; } touch = pos(e); begin(); });
  cv.addEventListener('mousemove', e => { if (touch) touch = pos(e); });
  window.addEventListener('mouseup', () => { touch = null; });
  cv.addEventListener('touchstart', e => { e.preventDefault(); if (state === 'over' && overT > 0.5) { reset(); return; } touch = pos(e.touches[0]); begin(); }, { passive: false });
  cv.addEventListener('touchmove', e => { e.preventDefault(); touch = pos(e.touches[0]); }, { passive: false });
  cv.addEventListener('touchend', e => { e.preventDefault(); touch = null; }, { passive: false });
  const used = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', ' ', 'e'];
  document.addEventListener('keydown', e => {
    if (!open || el('hunt').hidden) return;
    const k = e.key.toLowerCase();
    if (!used.includes(k)) return;
    e.preventDefault();
    if (state === 'over') { if (k === ' ' && !e.repeat && overT > 0.4) reset(); return; }
    if (k === 'e') { if (!e.repeat) callOut(); return; }
    keys[k] = true; begin();
  });
  document.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
})();
