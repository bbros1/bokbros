'use strict';
// ---------- Gorilla Merge: drag gorillas together, then send them against the zookeepers ----------
(function () {
  const W = 400, H = 560, FIELD = 290, CELL = 80, COLS = 5, ROWS = 3, BY = 300;
  const DMG = [0, 6, 16, 40, 100, 240, 600, 1500, 3800, 10000, 24000];
  const NAMES = ['', 'Baby Gorilla', 'Gorilla', 'Banana Gorilla', 'Boxer Gorilla', 'Warrior Gorilla', 'Armored Gorilla', 'Ninja Gorilla', 'Samurai Gorilla', 'King Gorilla', 'Legendary Kong'];
  const ACC = ['', '', '', '🍌', '🥊', '⚔️', '🛡️', '🌀', '🗡️', '👑', '🔥'];
  const COL = ['', '#8d6e63', '#78909c', '#26a69a', '#42a5f5', '#7e57c2', '#ec407a', '#ef5350', '#ff7043', '#ffca28', '#ffd700'];
  const cv = document.getElementById('gcanvas'), ctx = cv.getContext('2d');
  const el = id => document.getElementById(id);
  let board, bananas, wave, gate, state = 'build', keepers, queue, spawnT, projs, parts, drag, summons, cleared, highest, t = 0, raf, last, open = false, banner = '', bannerT = 0, flash = 0, overT = 0, texts;

  document.querySelector('[data-game="gorilla"]').onclick = () => { el('hub').hidden = true; el('gorilla').hidden = false; open = true; reset(); last = performance.now(); raf = requestAnimationFrame(loop); };
  el('gback').onclick = () => { open = false; cancelAnimationFrame(raf); el('gorilla').hidden = true; el('hub').hidden = false; };

  const cost = () => 5 + summons;
  const summonLv = () => Math.min(9, 1 + Math.floor(cleared / 5)); // +1 gorilla level for every 5 waves beaten
  const cellXY = i => ({ x: (i % COLS) * CELL + CELL / 2, y: BY + Math.floor(i / COLS) * CELL + CELL / 2 });
  function cellAt(x, y) { const c = Math.floor(x / CELL), r = Math.floor((y - BY) / CELL); return c < 0 || c >= COLS || r < 0 || r >= ROWS ? -1 : r * COLS + c; }

  function reset() {
    board = Array(COLS * ROWS).fill(null); [10, 12, 14].forEach(i => board[i] = { lv: 1, cd: 0 });
    bananas = 40; wave = 1; gate = 100; state = 'build'; keepers = []; queue = []; projs = []; parts = []; texts = []; drag = null; summons = 0; cleared = 0; highest = 1; banner = ''; bannerT = 0; flash = 0;
    el('gbest').textContent = save.gorBest || 0; el('gstatus').textContent = 'Drag a gorilla onto an identical one to merge them!';
    hideName('gorilla'); renderLB('gorilla');
  }

  function summon() {
    if (state === 'over') { reset(); return; }
    if (bananas < cost()) { el('gstatus').textContent = 'Not enough bananas! 🍌'; return; }
    const empty = board.map((g, i) => g ? -1 : i).filter(i => i >= 0);
    if (!empty.length) { el('gstatus').textContent = 'The board is full. Merge some gorillas first!'; return; }
    const i = empty[Math.floor(Math.random() * empty.length)];
    board[i] = { lv: summonLv() + (Math.random() < 0.1 ? 1 : 0), cd: 0 }; bananas -= cost(); summons++;
    burst(cellXY(i).x, cellXY(i).y, '#ffe082', 8);
  }

  function startWave() {
    if (state === 'over') { reset(); return; }
    if (state !== 'build') return;
    const n = 3 + wave, list = [];
    for (let i = 0; i < n; i++) { const r = Math.random(); list.push(wave >= 3 && r < 0.2 ? 'tall' : wave >= 2 && r < 0.35 ? 'fast' : 'reg'); }
    if (wave % 5 === 0) { list.length = Math.max(2, n - 3); list.push('boss'); }
    queue = list.sort(() => Math.random() - 0.5); spawnT = 0.5; state = 'battle';
    el('gstatus').textContent = 'Wave ' + wave + ': the zookeepers are coming! 🤠'; banner = 'Wave ' + wave + '!'; bannerT = 1.2;
  }
  el('gsummon').onclick = summon; el('gstart').onclick = startWave;

  function spawnKeeper(type) {
    const base = 6 * Math.pow(1.38, wave - 1), sp = Math.min(32, 14 + wave * 0.35); // slower march
    const d = { reg: { hp: 1, sp: 1, e: '🤠', s: 26, dmg: 10 }, tall: { hp: 2.5, sp: 0.8, e: '🧑‍🌾', s: 32, dmg: 20 }, fast: { hp: 0.7, sp: 1.5, e: '🏃', s: 26, dmg: 8 }, boss: { hp: 10, sp: 0.6, e: '👮', s: 46, dmg: 50 } }[type];
    keepers.push({ lane: Math.floor(Math.random() * COLS), y: -20, hp: base * d.hp, max: base * d.hp, speed: sp * d.sp, e: d.e, s: d.s, dmg: d.dmg, type });
  }

  function burst(x, y, color, n) { for (let i = 0; i < n; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * 220, vy: (Math.random() - 0.7) * 220, life: 0.6, c: color }); }

  function dropGorilla(from, x, y) {
    const to = cellAt(x, y);
    if (to < 0 || to === from) return;
    const a = board[from], b = board[to];
    if (!b) { board[to] = a; board[from] = null; }
    else if (b.lv === a.lv && a.lv < 10) { // merge!
      b.lv++; board[from] = null; const p = cellXY(to); burst(p.x, p.y, COL[b.lv], 18);
      if (b.lv > highest) { highest = b.lv; banner = 'NEW: ' + NAMES[b.lv] + '!'; bannerT = 1.6; el('gstatus').textContent = 'Merged into a ' + NAMES[b.lv] + '! 💪'; }
      else el('gstatus').textContent = 'Merged into a ' + NAMES[b.lv] + '!';
    } else { board[to] = a; board[from] = b; } // different gorillas swap places
  }

  function end() {
    state = 'over'; overT = 0;
    if (cleared > (save.gorBest || 0)) { save.gorBest = cleared; el('gbest').textContent = cleared; }
    persist(); if (cleared) addXP(cleared);
    el('gstatus').textContent = 'The zookeepers took the zoo! You cleared ' + cleared + (cleared === 1 ? ' wave' : ' waves') + (cleared ? ' (+' + cleared + ' XP)' : '') + '. Press Space or Summon to play again.';
    if (cleared > 0) askName('gorilla', cleared);
  }

  function update(dt) {
    t += dt; bannerT = Math.max(0, bannerT - dt); flash = Math.max(0, flash - dt);
    parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; p.life -= dt; }); parts = parts.filter(p => p.life > 0);
    texts.forEach(x => { x.y -= 40 * dt; x.life -= dt; }); texts = texts.filter(x => x.life > 0);
    if (state === 'over') { overT += dt; return; }
    if (state !== 'battle') return;
    spawnT -= dt; if (spawnT <= 0 && queue.length) { spawnKeeper(queue.shift()); spawnT = Math.max(0.5, 1.2 - wave * 0.03); }
    keepers.forEach(k => {
      k.y += k.speed * dt;
      if (k.y >= FIELD) { k.dead = true; gate = Math.max(0, gate - k.dmg); flash = 0.4; el('gstatus').textContent = 'A zookeeper smashed the gate for ' + k.dmg + ' damage! 😱'; if (gate <= 0) end(); }
    });
    board.forEach((g, i) => {
      if (!g || (drag && drag.i === i)) return;
      g.cd -= dt; if (g.cd > 0) return;
      const lane = i % COLS; let tgt = null;
      keepers.forEach(k => { if (!k.dead && k.lane === lane && k.y > 0 && (!tgt || k.y > tgt.y)) tgt = k; });
      if (tgt) { const p = cellXY(i); projs.push({ x: p.x, y: p.y - 10, k: tgt, dmg: DMG[g.lv], tx: tgt.lane * CELL + CELL / 2, ty: tgt.y }); g.cd = 0.7; g.kick = 0.15; }
    });
    projs.forEach(p => {
      const tx = p.k && !p.k.dead ? p.k.lane * CELL + CELL / 2 : p.tx, ty = p.k && !p.k.dead ? p.k.y : p.ty, dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
      if (d < 14) { p.done = true; if (p.k && !p.k.dead) { p.k.hp -= p.dmg; texts.push({ x: tx, y: ty - 20, v: p.dmg, life: 0.6 }); burst(tx, ty, '#ffe082', 3);
          if (p.k.hp <= 0) { p.k.dead = true; bananas += p.k.type === 'boss' ? 20 : 2; burst(tx, ty, '#ffffff', 10); } } }
      else { p.x += dx / d * 520 * dt; p.y += dy / d * 520 * dt; }
    });
    projs = projs.filter(p => !p.done);
    board.forEach(g => { if (g && g.kick) g.kick = Math.max(0, g.kick - dt); });
    keepers = keepers.filter(k => !k.dead);
    if (state === 'battle' && !queue.length && !keepers.length) {
      cleared = wave; bananas += 25 + wave * 5; state = 'build';
      banner = 'Wave ' + wave + ' cleared! +' + (25 + wave * 5) + ' 🍌'; bannerT = 2; el('gstatus').textContent = 'Wave cleared! Merge and summon, then start the next battle when you are ready.'; wave++;
    }
  }

  function gorilla(x, y, lv, scale, kick) {
    const s = (26 + lv * 2.6) * (scale || 1);
    ctx.save(); ctx.translate(x, y - (kick ? kick * 40 : 0));
    if (lv >= 9) { ctx.shadowColor = COL[lv]; ctx.shadowBlur = 18; }
    ctx.fillStyle = COL[lv]; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(0, 0, s * 0.95, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = Math.round(s * 1.25) + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText('🦍', 0, 2);
    if (ACC[lv]) { ctx.font = Math.round(s * 0.7) + 'px serif'; ctx.fillText(ACC[lv], s * 0.55, -s * 0.55); }
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-s * 0.7, s * 0.7, 10, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui'; ctx.fillText(String(lv), -s * 0.7, s * 0.72);
    ctx.restore();
  }

  function draw() {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD); g.addColorStop(0, '#9ccc65'); g.addColorStop(1, '#7cb342'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, FIELD);
    for (let c = 0; c < COLS; c++) { ctx.fillStyle = c % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.05)'; ctx.fillRect(c * CELL, 0, CELL, FIELD); }
    ctx.fillStyle = flash > 0 ? '#ff5252' : '#8d6e63'; ctx.fillRect(0, FIELD - 6, W, 10); ctx.fillStyle = '#5d4037'; for (let x = 0; x < W; x += 20) ctx.fillRect(x + 6, FIELD - 14, 6, 20);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText('ZOO GATE', W / 2, FIELD + 14 - 24);
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(W / 2 - 60, FIELD + 8, 120, 10); ctx.fillStyle = gate > 50 ? '#66bb6a' : gate > 25 ? '#ffb300' : '#ef5350'; ctx.fillRect(W / 2 - 59, FIELD + 9, 118 * gate / 100, 8); // gate health bar
    // zookeepers
    keepers.slice().sort((a, b) => a.y - b.y).forEach(k => {
      const x = k.lane * CELL + CELL / 2 + Math.sin(t * 6 + k.lane) * 3;
      ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, k.y + k.s * 0.55, k.s * 0.4, 5, 0, 0, 7); ctx.fill();
      ctx.font = k.s + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(k.e, x, k.y);
      ctx.fillStyle = '#000'; ctx.fillRect(x - 18, k.y - k.s * 0.75, 36, 5); ctx.fillStyle = k.hp / k.max > 0.4 ? '#66bb6a' : '#ef5350'; ctx.fillRect(x - 17, k.y - k.s * 0.75 + 1, 34 * Math.max(0, k.hp / k.max), 3);
    });
    projs.forEach(p => { ctx.font = '18px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🍌', p.x, p.y); });
    // the board
    ctx.fillStyle = '#6d4c41'; ctx.fillRect(0, FIELD + 4, W, H - FIELD - 4);
    for (let i = 0; i < COLS * ROWS; i++) {
      const p = cellXY(i), x = p.x - CELL / 2, y = p.y - CELL / 2;
      ctx.fillStyle = (i + Math.floor(i / COLS)) % 2 ? '#8d6e63' : '#795548'; ctx.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
      if (drag) { const over = cellAt(drag.x, drag.y); if (over === i && i !== drag.i) { const tg = board[i]; ctx.strokeStyle = tg && tg.lv === board[drag.i].lv ? '#76ff03' : 'rgba(255,255,255,.7)'; ctx.lineWidth = 4; ctx.strokeRect(x + 4, y + 4, CELL - 8, CELL - 8); } }
      const gr = board[i]; if (gr && !(drag && drag.i === i)) gorilla(p.x, p.y, gr.lv, 1, gr.kick);
    }
    if (drag) gorilla(drag.x, drag.y, board[drag.i].lv, 1.15);
    parts.forEach(p => { ctx.globalAlpha = Math.max(0, p.life / 0.6); ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, 5, 5); }); ctx.globalAlpha = 1;
    texts.forEach(x => { ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff'; ctx.strokeText(String(x.v), x.x, x.y); ctx.fillText(String(x.v), x.x, x.y); });
    if (bannerT > 0) { ctx.font = 'bold 26px system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = '#000'; ctx.fillStyle = '#ffd54f'; ctx.strokeText(banner, W / 2, 140); ctx.fillText(banner, W / 2, 140); }
    if (state === 'over') { ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 110, W, 90); ctx.fillStyle = '#fff'; ctx.font = 'bold 30px system-ui'; ctx.textAlign = 'center'; ctx.fillText('ZOO LOST!', W / 2, 148); ctx.font = '15px system-ui'; ctx.fillText('Press Space or Summon to try again', W / 2, 176); }
    // HUD in the DOM
    el('gwave').textContent = wave; el('gbanana').textContent = bananas; el('glives').textContent = gate + ' HP';
    el('gsummon').textContent = state === 'over' ? 'Play again' : 'Summon gorilla (🍌 ' + cost() + ')'; el('gsummon').disabled = state !== 'over' && bananas < cost();
    el('gstart').textContent = state === 'battle' ? 'Battle in progress...' : state === 'over' ? 'Play again' : 'Start battle!'; el('gstart').disabled = state === 'battle';
  }

  function loop(now) {
    if (!open) return;
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    update(dt); draw(); raf = requestAnimationFrame(loop);
  }

  const pos = e => { const b = cv.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width * W, y: (e.clientY - b.top) / b.height * H }; };
  cv.addEventListener('pointerdown', e => { if (state === 'over') return; const p = pos(e), i = cellAt(p.x, p.y); if (i >= 0 && board[i]) { drag = { i, x: p.x, y: p.y }; cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener('pointermove', e => { if (drag) { const p = pos(e); drag.x = p.x; drag.y = p.y; } });
  const release = e => { if (!drag) return; const p = pos(e); dropGorilla(drag.i, p.x, p.y); drag = null; };
  cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', () => { drag = null; });
  document.addEventListener('keydown', e => {
    if (!open || el('gorilla').hidden) return;
    if (e.key === ' ') { e.preventDefault(); if (!e.repeat) { if (state === 'over' && overT > 0.4) reset(); else startWave(); } }
  });
})();
