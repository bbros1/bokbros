'use strict';
// ---------- Asteroid Dodge: a little astronaut vs falling rocks ----------
(function () {
  const W = 480, H = 560;
  const cv = document.getElementById('dcanvas'), ctx = cv.getContext('2d');
  const el = id => document.getElementById(id);
  let p, rocks, stars, lives, t, spawnT, state = 'ready', inv, raf, last, score, touch = null;
  const keys = {};

  // ----- astronaut customization (saved in the browser) -----
  const SUITS = ['#ff9f3e', '#42a5f5', '#ec407a', '#66bb6a', '#ab47bc', '#ef5350', '#f5f5f5', '#ffd54f', '#37474f'];
  const VISORS = ['#3ef0ff', '#ff4fd8', '#ffd23e', '#76ff03', '#ff5252', '#b388ff', '#222222'];
  const FLAMES = ['#ffb347', '#40c4ff', '#69f0ae', '#ff4081', 'rainbow'];
  const HATS = [['none', 'None'], ['antenna', '📡 Antenna'], ['crown', '👑 Crown'], ['party', '🎉 Party hat'], ['ears', '🐱 Cat ears'], ['halo', '😇 Halo'], ['cap', '🧢 Cap']];
  const look = Object.assign({ suit: SUITS[0], visor: VISORS[0], flame: FLAMES[0], hat: 'none' }, save.dodgeLook || {});
  function buildLook() {
    const box = el('dlook'); box.innerHTML = '<h4>Customize your astronaut</h4>';
    const row = (label, key, items) => {
      const r = document.createElement('div'); r.className = 'row'; r.innerHTML = '<span>' + label + '</span>';
      items.forEach(it => {
        const val = Array.isArray(it) ? it[0] : it, b = document.createElement('button');
        if (key === 'hat') { b.className = 'opt'; b.textContent = it[1]; }
        else { b.className = 'sw'; b.title = val; b.style.background = val === 'rainbow' ? 'linear-gradient(135deg,#f44,#fd4,#4f4,#4df,#a4f)' : val; }
        if (look[key] === val) b.classList.add('on');
        b.onmousedown = e => e.preventDefault(); // keep keyboard focus off the buttons so Space still starts the game
        b.onclick = () => { look[key] = val; save.dodgeLook = Object.assign({}, look); persist(); buildLook(); if (state !== 'play') draw(); };
        r.appendChild(b);
      });
      box.appendChild(r);
    };
    row('Suit', 'suit', SUITS); row('Visor', 'visor', VISORS); row('Flame', 'flame', FLAMES); row('Hat', 'hat', HATS);
  }
  buildLook();

  el('hub').querySelector('[data-game="dodge"]').onclick = () => { el('hub').hidden = true; el('dodge').hidden = false; reset(); };
  el('dback').onclick = () => { cancelAnimationFrame(raf); state = 'ready'; el('dodge').hidden = true; el('hub').hidden = false; };

  function reset() {
    cancelAnimationFrame(raf);
    p = { x: W / 2, y: H - 80, r: 11, moving: false };
    rocks = []; lives = 3; t = 0; spawnT = 0.6; inv = 0; score = 0; state = 'ready';
    stars = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 0.3 + Math.random() * 0.9 }));
    el('dscore').textContent = 0; el('dbest').textContent = save.dodgeBest || 0;
    el('dstatus').textContent = 'Press an arrow key, WASD or Space to start';
    hideName('dodge'); renderLB('dodge');
    draw();
  }
  function start() { if (state === 'play') return; state = 'play'; el('dstatus').textContent = 'Dodge!'; last = performance.now(); raf = requestAnimationFrame(loop); }

  function makeRock() {
    const r = 12 + Math.random() * 20, n = 9;
    return { x: Math.random() * W, y: -r, r, vy: 120 + Math.random() * 80 + Math.min(300, t * 6), vx: (Math.random() - 0.5) * 80,
      rot: 0, vr: (Math.random() - 0.5) * 3, shape: Array.from({ length: n }, () => 0.75 + Math.random() * 0.25) };
  }

  function update(dt) {
    let dx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0);
    let dy = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0);
    if (touch) { const tx = touch.x - p.x, ty = touch.y - p.y, d = Math.hypot(tx, ty); if (d > 4) { dx = tx / d; dy = ty / d; } }
    let sm = 1; const st = window.bbStick; // on-screen joystick (analog): speed follows how far the stick is pushed
    if (st && (st.x || st.y)) { dx = st.x; dy = st.y; sm = Math.min(1, Math.hypot(dx, dy)); }
    const m = Math.hypot(dx, dy) || 1;
    p.moving = !!(dx || dy);
    p.x = Math.max(14, Math.min(W - 14, p.x + dx / m * 270 * sm * dt));
    p.y = Math.max(30, Math.min(H - 20, p.y + dy / m * 270 * sm * dt));
    t += dt; score = Math.floor(t * 10); inv = Math.max(0, inv - dt);
    spawnT -= dt;
    if (spawnT <= 0) { rocks.push(makeRock()); spawnT = Math.max(0.22, 0.9 - t * 0.012); }
    for (const s of stars) { s.y += s.s * 60 * dt; if (s.y > H) { s.y = 0; s.x = Math.random() * W; } }
    for (const r of rocks) {
      r.y += r.vy * dt; r.x += r.vx * dt; r.rot += r.vr * dt;
      if (!inv && Math.hypot(r.x - p.x, r.y - p.y) < r.r * 0.85 + p.r) { r.hit = true; hit(); }
    }
    rocks = rocks.filter(r => !r.hit && r.y < H + 50 && r.x > -60 && r.x < W + 60);
    el('dscore').textContent = score;
  }

  function hit() {
    lives--; inv = 1.5;
    if (lives <= 0) gameOver();
  }

  function gameOver() {
    state = 'over';
    const xp = Math.floor(score / 50);
    if (score > (save.dodgeBest || 0)) { save.dodgeBest = score; el('dbest').textContent = score; }
    persist(); if (xp) addXP(xp);
    if (score > 0) askName('dodge', score);
    el('dstatus').textContent = 'Game over! Score ' + score + (xp ? ' (+' + xp + ' XP)' : '') + '. Press Space to try again.';
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt); draw();
    if (state === 'play') raf = requestAnimationFrame(loop);
  }

  function drawRock(r) {
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.rot);
    ctx.beginPath();
    r.shape.forEach((k, i) => { const a = i / r.shape.length * Math.PI * 2; const x = Math.cos(a) * r.r * k, y = Math.sin(a) * r.r * k; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.closePath(); ctx.fillStyle = '#7a6f68'; ctx.fill(); ctx.strokeStyle = '#a89c92'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#5d544f';
    ctx.beginPath(); ctx.arc(-r.r * 0.3, -r.r * 0.2, r.r * 0.2, 0, 7); ctx.arc(r.r * 0.25, r.r * 0.3, r.r * 0.14, 0, 7); ctx.fill();
    ctx.restore();
  }

  function drawDude() {
    if (inv > 0 && Math.floor(inv * 10) % 2) return; // blink while invincible
    const { x, y } = p;
    if (p.moving || state === 'play') { ctx.fillStyle = look.flame === 'rainbow' ? 'hsl(' + (Date.now() / 3 % 360) + ',100%,60%)' : look.flame; ctx.beginPath(); ctx.moveTo(x - 4, y + 14); ctx.lineTo(x + 4, y + 14); ctx.lineTo(x, y + 20 + Math.random() * 6); ctx.fill(); }
    ctx.fillStyle = '#cfd3ff'; ctx.fillRect(x - 6, y + 8, 4, 6); ctx.fillRect(x + 2, y + 8, 4, 6); // legs
    ctx.fillRect(x - 11, y - 3, 4, 8); ctx.fillRect(x + 7, y - 3, 4, 8);                            // arms
    ctx.fillStyle = look.suit; ctx.fillRect(x - 7, y - 4, 14, 13);                                  // body
    ctx.fillStyle = '#f4f4ff'; ctx.beginPath(); ctx.arc(x, y - 11, 8, 0, 7); ctx.fill();            // helmet
    ctx.fillStyle = look.visor; ctx.beginPath(); ctx.arc(x, y - 11, 5, 0, 7); ctx.fill();           // visor
    ctx.fillStyle = '#fff'; ctx.fillRect(x + 1, y - 14, 2, 2);                                      // glint
    const hy = y - 19; // top of the helmet
    if (look.hat === 'antenna') { ctx.strokeStyle = '#ccc'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, hy); ctx.lineTo(x + 3, hy - 9); ctx.stroke(); ctx.fillStyle = '#ff4081'; ctx.beginPath(); ctx.arc(x + 3, hy - 10, 3, 0, 7); ctx.fill(); }
    else if (look.hat === 'crown') { ctx.fillStyle = '#ffd700'; ctx.beginPath(); ctx.moveTo(x - 8, hy + 3); ctx.lineTo(x - 8, hy - 7); ctx.lineTo(x - 4, hy - 2); ctx.lineTo(x, hy - 9); ctx.lineTo(x + 4, hy - 2); ctx.lineTo(x + 8, hy - 7); ctx.lineTo(x + 8, hy + 3); ctx.fill(); ctx.fillStyle = '#e53935'; ctx.fillRect(x - 1.5, hy - 2, 3, 3); }
    else if (look.hat === 'party') { ctx.fillStyle = '#ab47bc'; ctx.beginPath(); ctx.moveTo(x - 6, hy + 3); ctx.lineTo(x + 6, hy + 3); ctx.lineTo(x, hy - 14); ctx.fill(); ctx.fillStyle = '#ffeb3b'; ctx.fillRect(x - 3, hy - 3, 6, 2); ctx.beginPath(); ctx.arc(x, hy - 15, 2.5, 0, 7); ctx.fill(); }
    else if (look.hat === 'ears') { ctx.fillStyle = '#f4f4ff'; ctx.beginPath(); ctx.moveTo(x - 8, hy + 5); ctx.lineTo(x - 7, hy - 8); ctx.lineTo(x - 1, hy + 1); ctx.moveTo(x + 8, hy + 5); ctx.lineTo(x + 7, hy - 8); ctx.lineTo(x + 1, hy + 1); ctx.fill(); ctx.fillStyle = '#ff8fb1'; ctx.beginPath(); ctx.moveTo(x - 6.5, hy + 1); ctx.lineTo(x - 6, hy - 4); ctx.lineTo(x - 3, hy); ctx.moveTo(x + 6.5, hy + 1); ctx.lineTo(x + 6, hy - 4); ctx.lineTo(x + 3, hy); ctx.fill(); }
    else if (look.hat === 'halo') { ctx.strokeStyle = '#ffe566'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x, hy - 4, 8, 3, 0, 0, 7); ctx.stroke(); }
    else if (look.hat === 'cap') { ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.arc(x, hy + 4, 8, Math.PI, 0); ctx.fill(); ctx.fillRect(x, hy + 3, 12, 3); }
  }

  function draw() {
    ctx.fillStyle = '#070714'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    for (const s of stars) { ctx.globalAlpha = 0.3 + s.s * 0.5; ctx.fillRect(s.x, s.y, s.s * 2, s.s * 2); }
    ctx.globalAlpha = 1;
    rocks.forEach(drawRock);
    if (state !== 'over') drawDude();
    ctx.font = '20px system-ui'; ctx.textAlign = 'left'; ctx.fillStyle = '#ff4a6a';
    ctx.fillText('♥'.repeat(Math.max(0, lives)), 12, 28);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffd23e'; ctx.fillText(String(score || 0), W - 12, 28);
    if (state !== 'play') {
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = 'bold 28px system-ui';
      ctx.fillText(state === 'over' ? 'GAME OVER' : 'ASTEROID DODGE', W / 2, H / 2 - 10);
      ctx.font = '16px system-ui'; ctx.fillStyle = '#aab';
      ctx.fillText(state === 'over' ? 'Press Space to retry' : 'Move to start', W / 2, H / 2 + 20);
    }
  }

  const moveKeys = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'];
  document.addEventListener('keydown', e => {
    if (el('dodge').hidden) return;
    const k = e.key.toLowerCase();
    if (moveKeys.includes(k)) { e.preventDefault(); keys[k] = true; if (state === 'ready') start(); }
    else if (k === ' ') { e.preventDefault(); if (state !== 'play') { reset(); start(); } }
  });
  document.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

  const pos = e => { const b = cv.getBoundingClientRect(), t0 = e.touches[0]; return { x: (t0.clientX - b.left) / b.width * W, y: (t0.clientY - b.top) / b.height * H }; };
  cv.addEventListener('touchstart', e => { e.preventDefault(); if (state === 'over') reset(); touch = pos(e); if (state === 'ready') start(); }, { passive: false });
  cv.addEventListener('touchmove', e => { e.preventDefault(); touch = pos(e); }, { passive: false });
  cv.addEventListener('touchend', () => { touch = null; });
})();
