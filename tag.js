'use strict';
// ---------- Tag: 2 players, 60 seconds, whoever is IT at the end loses ----------
(function () {
  const W = 640, H = 480, R = 14, LIMIT = 60, SPEED = 220;
  const cv = document.getElementById('tcanvas'), ctx = cv.getContext('2d');
  const el = id => document.getElementById(id);
  const obs = [{ x: 150, y: 100, w: 30, h: 120 }, { x: 460, y: 260, w: 30, h: 120 }, { x: 290, y: 210, w: 60, h: 60 }];
  let P, it, left, state = 'ready', cool, flash, raf, last;
  const keys = {};

  document.querySelector('[data-game="tag"]').onclick = () => { el('hub').hidden = true; el('tag').hidden = false; reset(); };
  el('tback').onclick = () => { cancelAnimationFrame(raf); state = 'ready'; el('tag').hidden = true; el('hub').hidden = false; };

  function reset() {
    cancelAnimationFrame(raf);
    P = [{ x: 90, y: H / 2, c: '#3ef0ff', n: 'Player 1' }, { x: W - 90, y: H / 2, c: '#ff4fd8', n: 'Player 2' }];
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

  function pushOut(p) {
    for (const o of obs) {
      const cx = Math.max(o.x, Math.min(p.x, o.x + o.w)), cy = Math.max(o.y, Math.min(p.y, o.y + o.h));
      let dx = p.x - cx, dy = p.y - cy; const d = Math.hypot(dx, dy);
      if (d < R) { if (d > 0) { p.x += dx / d * (R - d); p.y += dy / d * (R - d); } else p.y = o.y - R; }
    }
  }
  function move(p, dx, dy, speed, dt) {
    const m = Math.hypot(dx, dy) || 1;
    p.x = Math.max(R, Math.min(W - R, p.x + dx / m * speed * dt));
    p.y = Math.max(R, Math.min(H - R, p.y + dy / m * speed * dt));
    pushOut(p);
  }
  const axis = (a, b) => (keys[a] ? 1 : 0) - (keys[b] ? 1 : 0);

  function update(dt) {
    move(P[0], axis('d', 'a'), axis('s', 'w'), SPEED * (it === 0 ? 1.07 : 1), dt);
    move(P[1], axis('arrowright', 'arrowleft'), axis('arrowdown', 'arrowup'), SPEED * (it === 1 ? 1.07 : 1), dt);
    left -= dt; cool = Math.max(0, cool - dt); flash = Math.max(0, flash - dt);
    if (cool <= 0 && Math.hypot(P[0].x - P[1].x, P[0].y - P[1].y) < R * 2) {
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
    const p = P[i], isIt = i === it;
    if (isIt) { ctx.strokeStyle = '#ff3b3b'; ctx.lineWidth = 4; ctx.shadowColor = '#ff3b3b'; ctx.shadowBlur = 16; ctx.beginPath(); ctx.arc(p.x, p.y, R + 6 + Math.sin(performance.now() / 120) * 2, 0, 7); ctx.stroke(); ctx.shadowBlur = 0; }
    else if (cool > 0 && Math.floor(cool * 10) % 2) ctx.globalAlpha = 0.45; // brief immunity blink
    ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x - 4, p.y - 3, 3.2, 0, 7); ctx.arc(p.x + 4, p.y - 3, 3.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(p.x - 4, p.y - 3, 1.4, 0, 7); ctx.arc(p.x + 4, p.y - 3, 1.4, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = isIt ? '#ff6b6b' : '#fff'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(isIt ? 'IT' : 'P' + (i + 1), p.x, p.y - R - 12);
  }

  function draw() {
    ctx.fillStyle = flash > 0 ? '#2a1420' : '#101a2e'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#1c2c4a'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.fillStyle = '#3a4a6e'; obs.forEach(o => ctx.fillRect(o.x, o.y, o.w, o.h));
    ctx.strokeStyle = '#2b4a9a'; ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
    P.forEach((_, i) => drawPlayer(i));
    // timer bar
    ctx.fillStyle = '#25254a'; ctx.fillRect(0, H - 6, W, 6);
    ctx.fillStyle = left < 10 ? '#ff4a4a' : '#ffd23e'; ctx.fillRect(0, H - 6, W * Math.max(0, left) / LIMIT, 6);
    if (state !== 'play') {
      ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, H / 2 - 44, W, 88);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 28px system-ui'; ctx.fillText(state === 'over' ? 'TIME!' : 'TAG', W / 2, H / 2 - 6);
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
