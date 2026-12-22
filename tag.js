'use strict';
// ---------- Tag (platformer): 2 players, 60 seconds, whoever is IT at the end loses ----------
(function () {
  const W = 640, H = 480, LIMIT = 60, PWID = 12, PH = 30, SPEED = 230, G = 1500, JUMP = 560, FLOOR = 450;
  const cv = document.getElementById('tcanvas'), ctx = cv.getContext('2d');
  const el = id => document.getElementById(id);
  // one-way platforms: jump up through them, land on top, press down to drop through
  const plats = [
    { x: 0, y: FLOOR, w: W }, // the ground
    { x: 40, y: 360, w: 140 }, { x: 460, y: 360, w: 140 }, { x: 250, y: 300, w: 140 },
    { x: 70, y: 230, w: 130 }, { x: 440, y: 230, w: 130 }, { x: 250, y: 160, w: 140 }, { x: 20, y: 120, w: 90 }, { x: 530, y: 120, w: 90 }
  ];
  let P, it, left, state = 'ready', cool, flash, raf, last, t = 0;
  const keys = {};
  const CTRL = [{ l: 'a', r: 'd', up: 'w', down: 's' }, { l: 'arrowleft', r: 'arrowright', up: 'arrowup', down: 'arrowdown' }];

  document.querySelector('[data-game="tag"]').onclick = () => { el('hub').hidden = true; el('tag').hidden = false; reset(); };
  el('tback').onclick = () => { cancelAnimationFrame(raf); state = 'ready'; el('tag').hidden = true; el('hub').hidden = false; };

  const mk = (x, c, n) => ({ x, y: FLOOR, vx: 0, vy: 0, ground: true, coyote: 0, dropT: 0, c, n, face: 1, step: 0 });
  function reset() {
    cancelAnimationFrame(raf);
    P = [mk(90, '#3ef0ff', 'Player 1'), mk(W - 90, '#ff4fd8', 'Player 2')];
    it = Math.random() < 0.5 ? 0 : 1; left = LIMIT; cool = 0; flash = 0; state = 'ready';
    el('ttime').textContent = LIMIT; el('tw1').textContent = save.tagW1 || 0; el('tw2').textContent = save.tagW2 || 0;
    el('tstatus').textContent = 'Press Space to start';
    hideName('tag'); renderLB('tag');
    draw();
  }
  function start() {
    if (state === 'play') return;
    if (state === 'over') reset();
    state = 'play'; last = performance.now(); status(); raf = requestAnimationFrame(loop);
  }
  const status = () => { el('tstatus').textContent = P[it].n + ' is IT! Tag the other player!'; };

  function move(p, c, dt, speed) {
    const dir = (keys[c.r] ? 1 : 0) - (keys[c.l] ? 1 : 0);
    p.vx = dir * speed; if (dir) p.face = dir;
    p.step += Math.abs(p.vx) * dt * 0.06;
    p.x = Math.max(PWID, Math.min(W - PWID, p.x + p.vx * dt));
    p.coyote = p.ground ? 0.1 : Math.max(0, p.coyote - dt);
    if (keys[c.up] && p.coyote > 0) { p.vy = -JUMP; p.ground = false; p.coyote = 0; }
    if (keys[c.down]) p.dropT = 0.2;
    p.dropT = Math.max(0, p.dropT - dt);
    p.vy += G * dt;
    const prev = p.y; p.y += p.vy * dt; p.ground = false;
    if (p.vy >= 0) for (const pl of plats) {
      if (pl.y === FLOOR || !p.dropT) if (prev <= pl.y + 1 && p.y >= pl.y && p.x + PWID > pl.x && p.x - PWID < pl.x + pl.w) { p.y = pl.y; p.vy = 0; p.ground = true; break; }
    }
    if (p.y - PH < 0) { p.y = PH; p.vy = Math.max(0, p.vy); }
  }

  function update(dt) {
    move(P[0], CTRL[0], dt, SPEED * (it === 0 ? 1.07 : 1));
    move(P[1], CTRL[1], dt, SPEED * (it === 1 ? 1.07 : 1));
    left -= dt; cool = Math.max(0, cool - dt); flash = Math.max(0, flash - dt); t += dt;
    if (cool <= 0 && Math.abs(P[0].x - P[1].x) < PWID * 2 && Math.abs((P[0].y - PH / 2) - (P[1].y - PH / 2)) < PH) {
      it = 1 - it; cool = 1.2; flash = 0.4; status();
    }
    el('ttime').textContent = Math.max(0, Math.ceil(left));
    if (left <= 0) end();
  }

  function end() {
    state = 'over';
    const loser = it, winner = 1 - it;
    if (winner === 0) save.tagW1 = (save.tagW1 || 0) + 1; else save.tagW2 = (save.tagW2 || 0) + 1;
    persist(); el('tw1').textContent = save.tagW1 || 0; el('tw2').textContent = save.tagW2 || 0; el('ttime').textContent = 0;
    el('tstatus').textContent = "Time's up! " + P[loser].n + ' was IT and loses. ' + P[winner].n + ' wins! Press Space for a rematch.';
    // the winner types their name; their total wins (per name, kept in this browser) go to the leaderboard
    askName('tag', n => { save.tagBy = save.tagBy || {}; save.tagBy[n] = (save.tagBy[n] || 0) + 1; persist(); return save.tagBy[n]; },
      P[winner].n + ' won! Winner, enter your name to add your win to the leaderboard:');
  }

  function loop(now) {
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    if (state === 'play') update(dt);
    draw();
    if (state === 'play') raf = requestAnimationFrame(loop);
  }

  function drawPlayer(i) {
    const p = P[i], isIt = i === it, cx = p.x, top = p.y - PH;
    if (!isIt && cool > 0 && Math.floor(cool * 10) % 2) ctx.globalAlpha = 0.45; // brief immunity blink
    if (isIt) { ctx.save(); ctx.shadowColor = '#ff3b3b'; ctx.shadowBlur = 18; ctx.strokeStyle = '#ff3b3b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx - PWID - 4, top - 4, PWID * 2 + 8, PH + 8, 10) : ctx.rect(cx - PWID - 4, top - 4, PWID * 2 + 8, PH + 8); ctx.stroke(); ctx.restore(); }
    const sw = Math.sin(p.step) * (p.ground ? 5 : 0);
    ctx.fillStyle = '#222'; ctx.fillRect(cx - 8 + sw, p.y - 6, 6, 6); ctx.fillRect(cx + 2 - sw, p.y - 6, 6, 6); // feet
    ctx.fillStyle = p.c; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx - PWID, top, PWID * 2, PH - 4, 8) : ctx.rect(cx - PWID, top, PWID * 2, PH - 4); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx - 4 + p.face * 2, top + 10, 3.4, 0, 7); ctx.arc(cx + 5 + p.face * 2, top + 10, 3.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(cx - 4 + p.face * 3.4, top + 10, 1.5, 0, 7); ctx.arc(cx + 5 + p.face * 3.4, top + 10, 1.5, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = isIt ? '#ff6b6b' : '#fff'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(isIt ? 'IT' : 'P' + (i + 1), cx, top - 10);
  }

  function draw() {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, flash > 0 ? '#3a1d2e' : '#1b2a4e'); g.addColorStop(1, flash > 0 ? '#2a1420' : '#101a2e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.06)'; [[90, 70, 40], [300, 40, 30], [520, 80, 36]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.arc(x + r * 0.9, y + 6, r * 0.7, 0, 7); ctx.fill(); });
    for (const pl of plats) {
      if (pl.y === FLOOR) { ctx.fillStyle = '#4a3322'; ctx.fillRect(0, FLOOR, W, H - FLOOR); ctx.fillStyle = '#4caf50'; ctx.fillRect(0, FLOOR, W, 8); continue; }
      ctx.fillStyle = '#6d4c2f'; ctx.fillRect(pl.x, pl.y, pl.w, 14);
      ctx.fillStyle = '#4caf50'; ctx.fillRect(pl.x, pl.y - 3, pl.w, 8);
    }
    P.forEach((_, i) => drawPlayer(i));
    ctx.fillStyle = '#25254a'; ctx.fillRect(0, 0, W, 6);
    ctx.fillStyle = left < 10 ? '#ff4a4a' : '#ffd23e'; ctx.fillRect(0, 0, W * Math.max(0, left) / LIMIT, 6);
    if (state !== 'play') {
      ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, H / 2 - 44, W, 88);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 28px system-ui'; ctx.fillText(state === 'over' ? 'TIME!' : 'TAG PLATFORMER', W / 2, H / 2 - 6);
      ctx.font = '16px system-ui'; ctx.fillStyle = '#aab'; ctx.fillText('Press Space', W / 2, H / 2 + 22);
    }
  }

  const gameKeys = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
  document.addEventListener('keydown', e => {
    if (el('tag').hidden) return;
    const k = e.key.toLowerCase();
    if (gameKeys.includes(k)) { e.preventDefault(); keys[k] = true; }
    else if (k === ' ') { e.preventDefault(); start(); }
  });
  document.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
})();
