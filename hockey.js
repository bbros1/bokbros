'use strict';
// ---------- Air Hockey ----------
(function () {
  const W = 400, H = 640, PR = 14, MR = 28, GOALW = 150, TO = 7;
  const cv = document.getElementById('hcanvas'), ctx = cv.getContext('2d');
  const el = id => document.getElementById(id);
  let puck, p1, p2, s1, s2, state = 'ready', mode, timer, serveDir, msg, raf, last, mouse = null, noiseT = 0, noise = 0;
  const keys = {};

  document.querySelector('[data-game="hockey"]').onclick = () => { el('hub').hidden = true; el('hockey').hidden = false; reset(); };
  el('hback').onclick = () => { cancelAnimationFrame(raf); state = 'ready'; el('hockey').hidden = true; el('hub').hidden = false; };
  el('hnew').onclick = reset;
  el('hopp').addEventListener('change', reset);

  const paddle = (x, y) => ({ x, y, vx: 0, vy: 0 });
  function reset() {
    cancelAnimationFrame(raf);
    mode = el('hopp').value;
    s1 = 0; s2 = 0; serveDir = 1; state = 'ready'; msg = '';
    p1 = paddle(W / 2, H - 90); p2 = paddle(W / 2, 90);
    puck = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
    el('hn1').textContent = mode === 'friend' ? 'Player 1' : 'You';
    el('hn2').textContent = mode === 'friend' ? 'Player 2' : 'Computer';
    el('hstatus').textContent = 'Click the table or press Space to start';
    hideName('hockey'); renderLB('hockey');
    score(); draw();
  }
  const score = () => { el('hs1').textContent = s1; el('hs2').textContent = s2; };
  function begin() {
    if (state !== 'ready' && state !== 'over') return;
    if (state === 'over') reset();
    state = 'serve'; timer = 0.8; el('hstatus').textContent = 'Get ready...';
    last = performance.now(); raf = requestAnimationFrame(loop);
  }

  // move a paddle toward a target at a limited speed; its velocity transfers to the puck on a hit
  function steer(pad, tx, ty, speed, dt, top) {
    const dx = tx - pad.x, dy = ty - pad.y, d = Math.hypot(dx, dy);
    if (d < 0.5) { pad.vx = 0; pad.vy = 0; return; }
    const mv = Math.min(d, speed * dt), ox = pad.x, oy = pad.y;
    pad.x += dx / d * mv; pad.y += dy / d * mv;
    pad.x = Math.max(MR, Math.min(W - MR, pad.x));
    pad.y = top ? Math.max(MR, Math.min(H / 2 - MR, pad.y)) : Math.max(H / 2 + MR, Math.min(H - MR, pad.y));
    pad.vx = (pad.x - ox) / dt; pad.vy = (pad.y - oy) / dt;
  }
  const dir = (a, b) => (keys[a] ? 1 : 0) - (keys[b] ? 1 : 0);

  function cpuTarget() {
    const hard = mode === 'hard';
    if (puck.y < H / 2 + 30 && puck.y > p2.y - 6) { // puck is in front of the paddle: hit it forward
      const aim = (W / 2 - puck.x) * 0.15;
      return { x: puck.x - aim, y: Math.max(MR, puck.y - 16) };
    }
    if (puck.y < p2.y - 6) return { x: puck.x + (puck.x < W / 2 ? 70 : -70), y: 50 }; // puck behind us: get around it
    const bias = hard ? 0.9 : 0.55;
    return { x: puck.x * bias + W / 2 * (1 - bias) + noise, y: hard ? 95 : 70 };
  }

  function hitPaddle(pad) {
    const dx = puck.x - pad.x, dy = puck.y - pad.y, d = Math.hypot(dx, dy), min = PR + MR;
    if (d >= min || d === 0) return;
    const nx = dx / d, ny = dy / d;
    puck.x += nx * (min - d); puck.y += ny * (min - d);
    const dot = (puck.vx - pad.vx) * nx + (puck.vy - pad.vy) * ny;
    if (dot < 0) { puck.vx -= 1.9 * dot * nx; puck.vy -= 1.9 * dot * ny; }
    const sp = Math.hypot(puck.vx, puck.vy);
    if (sp > 1000) { puck.vx *= 1000 / sp; puck.vy *= 1000 / sp; }
  }

  function physics(dt) {
    const n = 4, sdt = dt / n;
    for (let i = 0; i < n; i++) {
      // paddles
      let tx = mouse ? mouse.x : p1.x, ty = mouse ? mouse.y : p1.y, sp = 1500;
      const kx = dir('arrowright', 'arrowleft') + (mode !== 'friend' ? dir('d', 'a') : 0);
      const ky = dir('arrowdown', 'arrowup') + (mode !== 'friend' ? dir('s', 'w') : 0);
      if (kx || ky) { tx = p1.x + kx * 100; ty = p1.y + ky * 100; sp = 400; mouse = null; }
      steer(p1, tx, ty, sp, sdt, false);
      if (mode === 'friend') {
        const fx = dir('d', 'a'), fy = dir('s', 'w');
        steer(p2, p2.x + fx * 100, p2.y + fy * 100, fx || fy ? 400 : 0, sdt, true);
      } else { const c = cpuTarget(); steer(p2, c.x, c.y, mode === 'hard' ? 520 : 230, sdt, true); }
      // puck
      puck.x += puck.vx * sdt; puck.y += puck.vy * sdt;
      puck.vx *= 1 - 0.22 * sdt; puck.vy *= 1 - 0.22 * sdt;
      if (puck.x < PR) { puck.x = PR; puck.vx = Math.abs(puck.vx) * 0.95; }
      if (puck.x > W - PR) { puck.x = W - PR; puck.vx = -Math.abs(puck.vx) * 0.95; }
      const inGoal = Math.abs(puck.x - W / 2) < GOALW / 2 - 4;
      if (puck.y < PR && !inGoal) { puck.y = PR; puck.vy = Math.abs(puck.vy) * 0.95; }
      if (puck.y > H - PR && !inGoal) { puck.y = H - PR; puck.vy = -Math.abs(puck.vy) * 0.95; }
      hitPaddle(p1); hitPaddle(p2);
      if (puck.y < -PR) return goal(1);
      if (puck.y > H + PR) return goal(2);
    }
  }

  function goal(who) {
    if (who === 1) s1++; else s2++;
    score();
    serveDir = who === 1 ? -1 : 1; // the player who conceded receives the next serve
    puck = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
    if (s1 >= TO || s2 >= TO) return finish();
    state = 'goal'; timer = 1; el('hstatus').textContent = who === 1 ? (mode === 'friend' ? 'Player 1 scores!' : 'You score!') : (mode === 'friend' ? 'Player 2 scores!' : 'Computer scores!');
  }

  function finish() {
    state = 'over'; msg = '';
    if (mode === 'friend') { el('hstatus').textContent = (s1 > s2 ? 'Player 1' : 'Player 2') + ' wins ' + Math.max(s1, s2) + '-' + Math.min(s1, s2) + '! Press Space for a rematch.'; return; }
    if (s1 > s2) { const xp = mode === 'hard' ? 60 : 20; addXP(xp); save.hkStreak = (save.hkStreak || 0) + 1; persist(); askName('hockey', save.hkStreak); el('hstatus').textContent = 'You win ' + s1 + '-' + s2 + '! +' + xp + ' XP. Press Space to play again.'; }
    else { addXP(5); const prev = save.hkStreak || 0; save.hkStreak = 0; persist(); if (prev > 0) askName('hockey', prev); el('hstatus').textContent = 'Computer wins ' + s2 + '-' + s1 + '. +5 XP. Press Space to try again.'; }
  }

  function loop(now) {
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    noiseT -= dt; if (noiseT <= 0) { noise = (Math.random() - 0.5) * 120; noiseT = 0.5; }
    if (state === 'serve') {
      physics(dt);
      timer -= dt;
      if (timer <= 0) { puck.vy = serveDir * 260; puck.vx = (Math.random() - 0.5) * 120; state = 'play'; el('hstatus').textContent = 'Go!'; }
    } else if (state === 'play') physics(dt);
    else if (state === 'goal') { physics(dt); timer -= dt; if (timer <= 0) { state = 'serve'; timer = 0.6; el('hstatus').textContent = 'Get ready...'; } }
    draw();
    if (state !== 'ready' && !(state === 'over' && true && false)) raf = requestAnimationFrame(loop);
  }

  function disc(x, y, r, fill, glow) {
    ctx.save(); ctx.shadowColor = glow; ctx.shadowBlur = 16; ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.restore();
  }
  function draw() {
    ctx.fillStyle = '#0a1230'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#2b4a9a'; ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(W / 2, H / 2, 55, 0, 7); ctx.stroke();
    // goals
    ctx.fillStyle = '#ff4fd8'; ctx.fillRect(W / 2 - GOALW / 2, 0, GOALW, 6);
    ctx.fillStyle = '#3ef0ff'; ctx.fillRect(W / 2 - GOALW / 2, H - 6, GOALW, 6);
    disc(p2.x, p2.y, MR, '#ff4fd8', '#ff4fd8'); ctx.fillStyle = '#7a1f66'; ctx.beginPath(); ctx.arc(p2.x, p2.y, MR * 0.45, 0, 7); ctx.fill();
    disc(p1.x, p1.y, MR, '#3ef0ff', '#3ef0ff'); ctx.fillStyle = '#17707a'; ctx.beginPath(); ctx.arc(p1.x, p1.y, MR * 0.45, 0, 7); ctx.fill();
    disc(puck.x, puck.y, PR, '#fff', '#fff');
    if (state === 'ready' || state === 'over') {
      ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, H / 2 - 40, W, 80);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 26px system-ui'; ctx.fillText(state === 'over' ? 'GAME OVER' : 'AIR HOCKEY', W / 2, H / 2 - 4);
      ctx.font = '15px system-ui'; ctx.fillStyle = '#aab'; ctx.fillText('Click or press Space', W / 2, H / 2 + 22);
    }
  }

  const toLocal = e => { const b = cv.getBoundingClientRect(), s = e.touches ? e.touches[0] : e; return { x: (s.clientX - b.left) / b.width * W, y: (s.clientY - b.top) / b.height * H }; };
  cv.addEventListener('mousemove', e => { mouse = toLocal(e); });
  cv.addEventListener('mouseleave', () => { mouse = null; });
  cv.addEventListener('mousedown', e => { mouse = toLocal(e); begin(); });
  cv.addEventListener('touchstart', e => { e.preventDefault(); mouse = toLocal(e); begin(); }, { passive: false });
  cv.addEventListener('touchmove', e => { e.preventDefault(); mouse = toLocal(e); }, { passive: false });
  cv.addEventListener('touchend', () => { mouse = null; });
  document.addEventListener('keydown', e => {
    if (el('hockey').hidden) return;
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) { e.preventDefault(); keys[k] = true; if (state === 'ready') begin(); }
    else if (k === ' ') { e.preventDefault(); begin(); }
  });
  document.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
})();
