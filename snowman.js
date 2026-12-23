'use strict';
// ---------- Snowball Dodge: jump and duck to dodge snowballs (leaderboard id 'snowman') ----------
(function () {
  const W = 640, H = 420, GY = 340, GRAV = 2100, JUMP = 680, RUN = 230;
  const cv = document.getElementById('smcanvas'), ctx = cv.getContext('2d');
  const el = id => document.getElementById(id);
  let p, balls, flakes, bits, bursts, score, dodged, t, spawnT, hits, state = 'ready', overT = 0, shake = 0, throwL = 0, throwR = 0, touch = null, raf, last, open = false, jumpHeld = false;
  const keys = {};

  document.querySelector('[data-game="snowman"]').onclick = () => { el('hub').hidden = true; el('snowman').hidden = false; open = true; reset(); last = performance.now(); raf = requestAnimationFrame(loop); };
  el('smback').onclick = () => { open = false; cancelAnimationFrame(raf); el('snowman').hidden = true; el('hub').hidden = false; };

  const rnd = (a, b) => a + Math.random() * (b - a);

  function reset() {
    p = { x: W / 2, lift: 0, vy: 0, duck: false, inv: 0, face: 1 };
    balls = []; bits = []; bursts = []; score = 0; dodged = 0; t = 0; spawnT = 1; hits = 0; state = 'ready'; overT = 0; shake = 0; throwL = throwR = 0; touch = null;
    flakes = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 0.4 + Math.random() * 1.2 }));
    el('smscore').textContent = 0; el('smlives').textContent = 3; el('smbest').textContent = save.snowBest || 0;
    el('smstatus').textContent = 'Move with the arrow keys or A/D, jump with Up, W or Space, duck with Down or S';
    hideName('snowman'); renderLB('snowman');
  }
  const begin = () => { if (state === 'ready') { state = 'play'; el('smstatus').textContent = 'Dodge the snowballs!'; } };

  function throwBall() {
    const left = Math.random() < 0.5, sx = left ? 36 : W - 36, dir = left ? 1 : -1, sp = 250 + Math.min(260, t * 4.5) + rnd(0, 60);
    const r = Math.random(), type = r < 0.35 ? 'low' : r < 0.65 ? 'high' : 'lob';
    if (left) throwL = 0.25; else throwR = 0.25;
    if (type === 'low') balls.push({ type, x: sx, y: GY - 12, vx: dir * sp, vy: 0, r: 12, spin: 0 });
    else if (type === 'high') balls.push({ type, x: sx, y: GY - 62, vx: dir * sp, vy: 0, r: 11, spin: 0 });
    else { const tx = Math.max(50, Math.min(W - 50, p.x + rnd(-110, 110))), T = Math.max(0.85, 1.35 - t * 0.006), y0 = GY - 50; balls.push({ type, x: sx, y: y0, vx: (tx - sx) / T, vy: (GY - 12 - y0 - 0.5 * 900 * T * T) / T, g: 900, r: 13, tx, T, age: 0, spin: 0 }); }
  }

  function hurt() {
    hits++; p.inv = 1.3; shake = 0.3; el('smlives').textContent = Math.max(0, 3 - hits);
    const piece = hits === 1 ? '🎩' : hits === 2 ? '🥕' : '❄️';
    bits.push({ e: piece, x: p.x, y: GY - p.lift - 90, vx: rnd(-140, 140), vy: -300, life: 1.5 });
    for (let i = 0; i < 12; i++) bursts.push({ x: p.x, y: GY - p.lift - 50, vx: rnd(-200, 200), vy: rnd(-260, 0), life: 0.6 });
    if (hits >= 3) end();
    else el('smstatus').textContent = hits === 1 ? 'Oof! There goes your hat! 🎩' : 'Ouch! There goes your carrot nose! 🥕';
  }

  function end() {
    state = 'over'; overT = 0;
    const xp = Math.floor(score / 100);
    if (score > (save.snowBest || 0)) { save.snowBest = score; el('smbest').textContent = score; }
    persist(); if (xp) addXP(xp);
    el('smstatus').textContent = 'You fell apart! Score ' + score + (xp ? ' (+' + xp + ' XP)' : '') + '. Press Space to try again.';
    if (score > 0) askName('snowman', score);
  }

  // the snowman is three snowballs stacked up (a bit lower when ducking)
  function circles() {
    const s = p.duck && p.lift === 0 ? 0.55 : 1, L = p.lift;
    return [{ x: p.x, y: GY - L - 24 * s, r: 24 }, { x: p.x, y: GY - L - 58 * s, r: 18 * (s < 1 ? 0.9 : 1) }, { x: p.x, y: GY - L - 82 * s, r: 13 * (s < 1 ? 0.9 : 1) }];
  }

  function update(dt) {
    t += dt; shake = Math.max(0, shake - dt); throwL = Math.max(0, throwL - dt); throwR = Math.max(0, throwR - dt);
    flakes.forEach(f => { f.y += f.s * 40 * dt; f.x += Math.sin(t + f.s * 5) * 8 * dt; if (f.y > H) { f.y = -4; f.x = Math.random() * W; } });
    bursts.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 600 * dt; b.life -= dt; }); bursts = bursts.filter(b => b.life > 0);
    bits.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 900 * dt; b.life -= dt; if (b.y > GY - 8) { b.y = GY - 8; b.vy = 0; b.vx *= 0.8; } }); bits = bits.filter(b => b.life > 0);
    if (state === 'over') { overT += dt; return; }
    let dx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0), up = !!(keys.arrowup || keys.w || keys[' ']), down = !!(keys.arrowdown || keys.s);
    if (touch) { const sxp = p.x / W * cv.getBoundingClientRect().width, tx = touch.x / W * cv.getBoundingClientRect().width; if (touch.x < p.x - 24) dx = -1; else if (touch.x > p.x + 24) dx = 1; if (touch.y < GY - p.lift - 130) up = true; if (touch.y > GY - 20) down = true; }
    if (state === 'ready') { if (dx || up || down) begin(); return; }
    if (dx) { p.x = Math.max(34, Math.min(W - 34, p.x + dx * RUN * dt)); p.face = dx; }
    p.duck = down;
    if (up && !jumpHeld && p.lift === 0) { p.vy = JUMP; }
    jumpHeld = up;
    if (p.lift > 0 || p.vy > 0) { p.vy -= GRAV * dt * (down ? 1.6 : 1); p.lift += p.vy * dt; if (p.lift <= 0) { p.lift = 0; p.vy = 0; } if (!up && p.vy > 260) p.vy = 260; }
    p.inv = Math.max(0, p.inv - dt);
    score = Math.floor(t * 10) + dodged * 5; el('smscore').textContent = score;
    spawnT -= dt; if (spawnT <= 0) { throwBall(); spawnT = Math.max(0.38, 1.25 - t * 0.011) * rnd(0.75, 1.15); if (t > 25 && Math.random() < 0.25) setTimeout(() => { if (state === 'play') throwBall(); }, 200); }
    const cs = circles();
    for (const b of balls) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.spin += dt * 8; if (b.g) { b.vy += b.g * dt; b.age += dt; }
      if (!p.inv && cs.some(c => Math.hypot(c.x - b.x, c.y - b.y) < c.r + b.r - 3)) { b.gone = true; for (let i = 0; i < 6; i++) bursts.push({ x: b.x, y: b.y, vx: rnd(-150, 150), vy: rnd(-200, 0), life: 0.5 }); hurt(); if (state === 'over') return; continue; }
      if (b.g && b.y >= GY - b.r) { b.gone = true; dodged++; for (let i = 0; i < 8; i++) bursts.push({ x: b.x, y: GY - 4, vx: rnd(-120, 120), vy: rnd(-220, -40), life: 0.5 }); }
      else if (!b.g && (b.x < -30 || b.x > W + 30)) { b.gone = true; dodged++; }
    }
    balls = balls.filter(b => !b.gone);
  }

  function drawSnowman() {
    if (p.inv > 0 && Math.floor(p.inv * 12) % 2) return;
    const s = p.duck && p.lift === 0 ? 0.55 : 1, L = p.lift, x = p.x;
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(x, GY + 3, 26 - L / 8, 6, 0, 0, 7); ctx.fill();
    const ball = (cy, r) => { const g = ctx.createRadialGradient(x - r * 0.3, cy - r * 0.3, r * 0.2, x, cy, r); g.addColorStop(0, '#fff'); g.addColorStop(1, '#cfe3f5'); ctx.fillStyle = g; ctx.strokeStyle = '#9db8d2'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, cy, r, 0, 7); ctx.fill(); ctx.stroke(); };
    if (hits < 3) { ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 16, GY - L - 62 * s); ctx.lineTo(x - 40, GY - L - 78 * s); ctx.moveTo(x + 16, GY - L - 62 * s); ctx.lineTo(x + 40, GY - L - 76 * s); ctx.stroke(); }
    ball(GY - L - 24 * s, 24); ball(GY - L - 58 * s, 18 * (s < 1 ? 0.9 : 1)); const hy = GY - L - 82 * s, hr = 13 * (s < 1 ? 0.9 : 1); ball(hy, hr);
    ctx.fillStyle = '#222'; [GY - L - 28 * s, GY - L - 18 * s, GY - L - 56 * s].forEach(by => { ctx.beginPath(); ctx.arc(x, by, 2.4, 0, 7); ctx.fill(); });
    ctx.beginPath(); ctx.arc(x - 4.5, hy - 2, 1.8, 0, 7); ctx.arc(x + 4.5, hy - 2, 1.8, 0, 7); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, hy + 3, 4, 0.2, Math.PI - 0.2); ctx.stroke();
    if (hits < 2) { ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.moveTo(x, hy); ctx.lineTo(x + 13 * p.face, hy + 2); ctx.lineTo(x, hy + 4); ctx.fill(); }
    ctx.fillStyle = '#e53935'; ctx.fillRect(x - 11, hy + hr - 3, 22, 5); ctx.fillRect(x - 11, hy + hr, 5, 12 * s);
    if (hits < 1) { ctx.fillStyle = '#222'; ctx.fillRect(x - 12, hy - hr - 3, 24, 4); ctx.fillRect(x - 8, hy - hr - 17, 16, 15); ctx.fillStyle = '#e53935'; ctx.fillRect(x - 8, hy - hr - 6, 16, 3); }
  }

  function draw() {
    const g = ctx.createLinearGradient(0, 0, 0, GY); g.addColorStop(0, '#16213e'); g.addColorStop(1, '#6a8fc2'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(shake > 0 ? rnd(-4, 4) : 0, shake > 0 ? rnd(-4, 4) : 0);
    ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.8; [[60, 40], [180, 80], [300, 30], [420, 70], [540, 45], [600, 100]].forEach(([sx, sy]) => ctx.fillRect(sx, sy, 2, 2)); ctx.globalAlpha = 1;
    ctx.fillStyle = '#5b7aa6'; ctx.beginPath(); ctx.moveTo(0, GY); ctx.lineTo(120, 190); ctx.lineTo(220, GY); ctx.lineTo(350, 160); ctx.lineTo(470, GY); ctx.lineTo(560, 200); ctx.lineTo(W, GY); ctx.fill();
    ctx.fillStyle = '#e8f1fb'; ctx.beginPath(); ctx.moveTo(100, 208); ctx.lineTo(120, 190); ctx.lineTo(140, 208); ctx.moveTo(325, 183); ctx.lineTo(350, 160); ctx.lineTo(375, 183); ctx.fill();
    ctx.fillStyle = '#1b3b2a'; [[90, 8], [250, 14], [400, 10], [520, 12]].forEach(([tx, ts]) => { ctx.beginPath(); ctx.moveTo(tx - 16, GY); ctx.lineTo(tx, GY - 60 - ts); ctx.lineTo(tx + 16, GY); ctx.fill(); });
    ctx.fillStyle = '#f4f9ff'; ctx.fillRect(0, GY, W, H - GY); ctx.fillStyle = '#dbe9f7'; for (let x = 0; x < W; x += 70) { ctx.beginPath(); ctx.ellipse(x + 20, GY + 24, 40, 6, 0, 0, 7); ctx.fill(); }
    // the kids doing the throwing
    ctx.font = '34px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000';
    ctx.save(); ctx.translate(26, GY - 24 - (throwL > 0 ? 6 : 0)); ctx.scale(throwL > 0 ? 1.2 : 1, 1); ctx.fillText('🧒', 0, 0); ctx.restore();
    ctx.save(); ctx.translate(W - 26, GY - 24 - (throwR > 0 ? 6 : 0)); ctx.scale(throwR > 0 ? -1.2 : -1, 1); ctx.fillText('🧒', 0, 0); ctx.restore();
    // lob targets
    balls.forEach(b => { if (b.type === 'lob') { const a = Math.min(1, b.age / b.T); ctx.strokeStyle = 'rgba(255,80,80,' + (0.3 + 0.5 * a) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(b.tx, GY + 4, 10 + 16 * (1 - a), 4 + 5 * (1 - a), 0, 0, 7); ctx.stroke(); } });
    drawSnowman();
    bits.forEach(b => { ctx.globalAlpha = Math.min(1, b.life * 2); ctx.font = '26px serif'; ctx.fillStyle = '#000'; ctx.fillText(b.e, b.x, b.y); }); ctx.globalAlpha = 1;
    balls.forEach(b => { const gr = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, 2, b.x, b.y, b.r); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#b9d3ee'); ctx.fillStyle = gr; ctx.strokeStyle = '#7fa3c9'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(120,160,200,.5)'; ctx.beginPath(); ctx.arc(b.x + Math.cos(b.spin) * b.r * 0.4, b.y + Math.sin(b.spin) * b.r * 0.4, b.r * 0.18, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#fff'; bursts.forEach(b => { ctx.globalAlpha = Math.max(0, b.life / 0.6); ctx.fillRect(b.x, b.y, 4, 4); }); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,.85)'; flakes.forEach(f => ctx.fillRect(f.x, f.y, f.s * 2, f.s * 2));
    ctx.restore();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.font = 'bold 26px system-ui'; ctx.lineWidth = 5; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff'; ctx.strokeText(score, 14, 34); ctx.fillText(score, 14, 34);
    ctx.textAlign = 'right'; ctx.font = '22px serif'; ctx.fillStyle = '#fff'; ctx.fillText((hits < 1 ? '🎩' : '·') + (hits < 2 ? '🥕' : '·') + (hits < 3 ? '⛄' : '·'), W - 14, 32);
    ctx.textAlign = 'center';
    if (state === 'ready') { ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 100, W, 110); ctx.fillStyle = '#fff'; ctx.font = 'bold 30px system-ui'; ctx.fillText('SNOWBALL DODGE', W / 2, 142); ctx.font = '16px system-ui'; ctx.fillText('Jump over low snowballs, duck under high ones,', W / 2, 172); ctx.fillText('and run away from the lobbed ones. Move to start!', W / 2, 194); }
    if (state === 'over') { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 100, W, 110); ctx.fillStyle = '#fff'; ctx.font = 'bold 30px system-ui'; ctx.fillText('YOU FELL APART!', W / 2, 142); ctx.font = '17px system-ui'; ctx.fillText('Score ' + score + ' · ' + dodged + ' dodged', W / 2, 172); ctx.fillText('Press Space to try again', W / 2, 196); }
  }

  function loop(now) {
    if (!open) return;
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    update(dt); draw(); raf = requestAnimationFrame(loop);
  }

  const pos = q => { const r = cv.getBoundingClientRect(); return { x: (q.clientX - r.left) / r.width * W, y: (q.clientY - r.top) / r.height * H }; };
  cv.addEventListener('mousedown', e => { if (state === 'over' && overT > 0.5) { reset(); return; } touch = pos(e); begin(); });
  cv.addEventListener('mousemove', e => { if (touch) touch = pos(e); });
  window.addEventListener('mouseup', () => { touch = null; });
  cv.addEventListener('touchstart', e => { e.preventDefault(); if (state === 'over' && overT > 0.5) { reset(); return; } touch = pos(e.touches[0]); begin(); }, { passive: false });
  cv.addEventListener('touchmove', e => { e.preventDefault(); touch = pos(e.touches[0]); }, { passive: false });
  cv.addEventListener('touchend', e => { e.preventDefault(); touch = null; }, { passive: false });
  const used = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', ' '];
  document.addEventListener('keydown', e => {
    if (!open || el('snowman').hidden) return;
    const k = e.key.toLowerCase();
    if (!used.includes(k)) return;
    e.preventDefault();
    if (state === 'over') { if (k === ' ' && !e.repeat && overT > 0.4) reset(); return; }
    keys[k] = true; begin();
  });
  document.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
})();
