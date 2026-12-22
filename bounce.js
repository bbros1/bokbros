'use strict';
// ---------- Bounce Bites: bounce around a field full of food (customizable blob) ----------
(function () {
  const W = 560, H = 420, TIME = 45, NFOOD = 38;
  const cv = document.getElementById('bncanvas'), ctx = cv.getContext('2d');
  const el = id => document.getElementById(id);
  const FOODS = [['🍎', 1, 6], ['🍌', 1, 6], ['🍇', 1, 5], ['🍕', 2, 5], ['🍔', 2, 4], ['🌭', 2, 4], ['🍩', 3, 3], ['🍰', 3, 3], ['🍦', 3, 3], ['🍣', 4, 2], ['🦞', 5, 1]];
  const COLORS = ['#ff5a8a', '#ffb347', '#ffe24a', '#7bdc4a', '#40c4ff', '#a259e6', '#8d6e63', '#f5f5f5', 'rainbow'];
  const FACES = [['happy', '😀 Happy'], ['cool', '😎 Cool'], ['cat', '🐱 Cat'], ['derp', '🤪 Derpy'], ['sleepy', '😴 Sleepy']];
  const HATS = [['none', 'None'], ['crown', '👑 Crown'], ['party', '🎉 Party hat'], ['chef', '👨‍🍳 Chef hat'], ['cap', '🧢 Cap'], ['halo', '😇 Halo'], ['bow', '🎀 Bow']];
  const look = Object.assign({ color: COLORS[0], face: 'happy', hat: 'none' }, save.bounceLook || {});
  let b, foods, floats, parts, score, timeLeft, combo, comboT, eaten, state = 'ready', t = 0, overT = 0, target = null, raf, last, open = false;
  const keys = {};

  document.querySelector('[data-game="bounce"]').onclick = () => { el('hub').hidden = true; el('bounce').hidden = false; open = true; reset(); last = performance.now(); raf = requestAnimationFrame(loop); };
  el('bnback').onclick = () => { open = false; cancelAnimationFrame(raf); el('bounce').hidden = true; el('hub').hidden = false; };

  function buildLook() {
    const box = el('bnlook'); box.innerHTML = '<h4>Customize your blob</h4>';
    const row = (label, key, items) => {
      const r = document.createElement('div'); r.className = 'row'; r.innerHTML = '<span>' + label + '</span>';
      items.forEach(it => {
        const val = Array.isArray(it) ? it[0] : it, bt = document.createElement('button');
        if (key === 'color') { bt.className = 'sw'; bt.title = val; bt.style.background = val === 'rainbow' ? 'linear-gradient(135deg,#f44,#fd4,#4f4,#4df,#a4f)' : val; }
        else { bt.className = 'opt'; bt.textContent = it[1]; }
        if (look[key] === val) bt.classList.add('on');
        bt.onmousedown = e => e.preventDefault(); // keep keyboard focus off the buttons so Space still works
        bt.onclick = () => { look[key] = val; save.bounceLook = Object.assign({}, look); persist(); buildLook(); };
        r.appendChild(bt);
      });
      box.appendChild(r);
    };
    row('Color', 'color', COLORS); row('Face', 'face', FACES); row('Hat', 'hat', HATS);
  }
  buildLook();

  const rnd = (a, c) => a + Math.random() * (c - a);
  function newFood(golden) {
    if (golden) return { x: rnd(30, W - 30), y: rnd(40, H - 30), e: '⭐', pts: 10, gold: true, ph: Math.random() * 6, life: 9 };
    let r = Math.random() * FOODS.reduce((s, f) => s + f[2], 0), f = FOODS[0];
    for (const x of FOODS) { if ((r -= x[2]) <= 0) { f = x; break; } }
    return { x: rnd(24, W - 24), y: rnd(44, H - 24), e: f[0], pts: f[1], ph: Math.random() * 6 };
  }

  function reset() {
    b = { x: W / 2, y: H / 2, ph: 0, dx: 0, dy: 0, face: 1 };
    foods = Array.from({ length: NFOOD }, () => newFood()); floats = []; parts = [];
    score = 0; timeLeft = TIME; combo = 1; comboT = 0; eaten = 0; state = 'ready'; target = null; overT = 0;
    el('bnscore').textContent = 0; el('bntime').textContent = TIME; el('bnbest').textContent = save.bounceBest || 0;
    el('bnstatus').textContent = 'Move your mouse or finger, or use the arrow keys, to start bouncing!';
    hideName('bounce'); renderLB('bounce');
  }
  function begin() { if (state === 'ready') { state = 'play'; el('bnstatus').textContent = 'Eat as much as you can!'; } }

  function over() {
    state = 'over'; overT = 0;
    const xp = Math.floor(score / 100);
    if (score > (save.bounceBest || 0)) { save.bounceBest = score; el('bnbest').textContent = score; }
    persist(); if (xp) addXP(xp);
    el('bnstatus').textContent = "Time's up! You scored " + score + ' and ate ' + eaten + ' foods' + (xp ? ' (+' + xp + ' XP)' : '') + '. Press Space to play again.';
    if (score > 0) askName('bounce', score);
  }

  function update(dt) {
    t += dt;
    floats.forEach(f => { f.y -= 40 * dt; f.life -= dt; }); floats = floats.filter(f => f.life > 0);
    parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; p.life -= dt; }); parts = parts.filter(p => p.life > 0);
    b.ph = (b.ph + dt / 0.5) % 1; // one bounce every half second
    if (state === 'over') { overT += dt; return; }
    // steering
    let dx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0), dy = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0);
    if (!dx && !dy && target) { const tx = target.x - b.x, ty = target.y - b.y, d = Math.hypot(tx, ty); if (d > 10) { dx = tx / d; dy = ty / d; } }
    const m = Math.hypot(dx, dy);
    if (state === 'ready') { if (m) begin(); return; }
    if (m) { b.dx = dx / m; b.dy = dy / m; if (b.dx) b.face = b.dx > 0 ? 1 : -1; } else { b.dx = b.dy = 0; }
    const air = b.ph < 0.8; // squash on the ground for the last 20% of each bounce
    if (m && air) { const sp = 300 * (0.6 + 0.4 * Math.sin(Math.PI * b.ph / 0.8)); b.x = Math.max(16, Math.min(W - 16, b.x + b.dx * sp * dt)); b.y = Math.max(36, Math.min(H - 16, b.y + b.dy * sp * dt)); }
    timeLeft -= dt; comboT -= dt; if (comboT <= 0) combo = 1;
    const rad = 20 + Math.min(14, eaten * 0.18);
    for (let i = foods.length - 1; i >= 0; i--) {
      const f = foods[i]; if (f.gold) { f.life -= dt; if (f.life <= 0) { foods[i] = newFood(); continue; } }
      if (Math.hypot(f.x - b.x, f.y - b.y) < rad + 10) {
        combo = comboT > 0 ? Math.min(5, combo + 1) : 1; comboT = 1.3; const gain = f.pts * combo; score += gain; eaten++;
        if (f.gold) timeLeft += 3;
        floats.push({ x: f.x, y: f.y - 10, text: '+' + gain + (combo > 1 ? ' x' + combo : '') + (f.gold ? ' +3s' : ''), life: 0.8, gold: f.gold });
        for (let k = 0; k < 6; k++) parts.push({ x: f.x, y: f.y, vx: rnd(-120, 120), vy: rnd(-180, -20), life: 0.5, c: f.gold ? '#ffe24a' : '#fff' });
        foods[i] = newFood(!f.gold && Math.random() < 0.06); el('bnscore').textContent = score;
      }
    }
    el('bntime').textContent = Math.max(0, Math.ceil(timeLeft));
    if (timeLeft <= 0) { timeLeft = 0; el('bntime').textContent = 0; over(); }
  }

  function drawBlob() {
    const rad = 20 + Math.min(14, eaten * 0.18), air = b.ph < 0.8, h = air ? Math.sin(Math.PI * b.ph / 0.8) * 30 : 0;
    const sq = air ? 1 + (h / 30) * 0.12 : 1 - 0.28 * Math.sin(Math.PI * (b.ph - 0.8) / 0.2);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(b.x, b.y + rad * 0.9, rad * (0.9 - h / 120), rad * 0.3, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(b.x, b.y + rad * 0.85 - h); ctx.scale((1 / sq) * (b.face || 1), sq); // pivot at the feet
    const cy = -rad * 0.85, col = look.color === 'rainbow' ? 'hsl(' + (t * 120 % 360) + ',90%,62%)' : look.color;
    if (look.face === 'cat') { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-rad * 0.9, cy - rad * 0.2); ctx.lineTo(-rad * 0.7, cy - rad * 1.3); ctx.lineTo(-rad * 0.2, cy - rad * 0.8); ctx.moveTo(rad * 0.9, cy - rad * 0.2); ctx.lineTo(rad * 0.7, cy - rad * 1.3); ctx.lineTo(rad * 0.2, cy - rad * 0.8); ctx.fill(); }
    ctx.fillStyle = col; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, cy, rad, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-rad * 0.35, cy - rad * 0.45, rad * 0.25, rad * 0.14, -0.6, 0, 7); ctx.fill();
    const ex = rad * 0.38, ey = cy - rad * 0.12, er = rad * 0.2, fc = look.face, mouthOpen = comboT > 0;
    const eye = (x, y, big) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, er * (big || 1), 0, 7); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x + 1.5, y, er * 0.55 * (big || 1), 0, 7); ctx.fill(); };
    if (fc === 'cool') { ctx.fillStyle = '#111'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-rad * 0.8, ey - er, rad * 0.75, er * 1.8, 4) : ctx.rect(-rad * 0.8, ey - er, rad * 0.75, er * 1.8); ctx.roundRect ? ctx.roundRect(rad * 0.05, ey - er, rad * 0.75, er * 1.8, 4) : ctx.rect(rad * 0.05, ey - er, rad * 0.75, er * 1.8); ctx.fill(); ctx.fillRect(-rad * 0.1, ey - er * 0.3, rad * 0.2, er * 0.5); }
    else if (fc === 'sleepy') { ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(-ex, ey, er, 0.1, Math.PI - 0.1); ctx.moveTo(ex + er, ey); ctx.arc(ex, ey, er, 0.1, Math.PI - 0.1); ctx.stroke(); }
    else if (fc === 'derp') { eye(-ex, ey, 1.2); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey - 2, er * 0.8, 0, 7); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(ex - 2, ey - 4, er * 0.4, 0, 7); ctx.fill(); }
    else { eye(-ex, ey); eye(ex, ey); }
    // mouth: wide open when on a combo
    ctx.strokeStyle = '#6a1b3a'; ctx.fillStyle = '#6a1b3a'; ctx.lineWidth = 2.5; ctx.beginPath();
    if (mouthOpen) { ctx.arc(0, cy + rad * 0.3, rad * 0.32, 0, Math.PI); ctx.fill(); } else if (fc === 'derp') { ctx.arc(0, cy + rad * 0.35, rad * 0.25, 0.1, Math.PI - 0.1); ctx.stroke(); ctx.fillStyle = '#ff6b8a'; ctx.fillRect(rad * 0.02, cy + rad * 0.5, rad * 0.22, rad * 0.35); } else { ctx.arc(0, cy + rad * 0.2, rad * 0.3, 0.2, Math.PI - 0.2); ctx.stroke(); }
    if (fc === 'cat') { ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); [-1, 1].forEach(s => { ctx.moveTo(s * rad * 0.5, cy + rad * 0.25); ctx.lineTo(s * rad * 1.15, cy + rad * 0.15); ctx.moveTo(s * rad * 0.5, cy + rad * 0.35); ctx.lineTo(s * rad * 1.15, cy + rad * 0.4); }); ctx.stroke(); }
    // hats sit on top of the head
    const hy = cy - rad * 0.95, hat = look.hat;
    if (hat === 'crown') { ctx.fillStyle = '#ffd700'; ctx.beginPath(); ctx.moveTo(-12, hy + 4); ctx.lineTo(-12, hy - 10); ctx.lineTo(-6, hy - 3); ctx.lineTo(0, hy - 14); ctx.lineTo(6, hy - 3); ctx.lineTo(12, hy - 10); ctx.lineTo(12, hy + 4); ctx.fill(); ctx.fillStyle = '#e53935'; ctx.fillRect(-2, hy - 4, 4, 4); }
    else if (hat === 'party') { ctx.fillStyle = '#ab47bc'; ctx.beginPath(); ctx.moveTo(-11, hy + 5); ctx.lineTo(11, hy + 5); ctx.lineTo(0, hy - 26); ctx.fill(); ctx.fillStyle = '#ffeb3b'; ctx.fillRect(-6, hy - 4, 12, 3); ctx.beginPath(); ctx.arc(0, hy - 27, 4, 0, 7); ctx.fill(); }
    else if (hat === 'chef') { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#ccc'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(-8, hy - 10, 9, 0, 7); ctx.arc(8, hy - 10, 9, 0, 7); ctx.arc(0, hy - 16, 10, 0, 7); ctx.fill(); ctx.fillRect(-12, hy - 10, 24, 14); ctx.strokeRect(-12, hy - 10, 24, 14); }
    else if (hat === 'cap') { ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.arc(0, hy + 6, 14, Math.PI, 0); ctx.fill(); ctx.fillRect(2, hy + 4, 18, 4); }
    else if (hat === 'halo') { ctx.strokeStyle = '#ffe566'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, hy - 6, 12, 4, 0, 0, 7); ctx.stroke(); }
    else if (hat === 'bow') { ctx.fillStyle = '#ff4081'; ctx.beginPath(); ctx.moveTo(8, hy + 2); ctx.lineTo(-4, hy - 8); ctx.lineTo(-4, hy + 10); ctx.moveTo(8, hy + 2); ctx.lineTo(20, hy - 8); ctx.lineTo(20, hy + 10); ctx.fill(); ctx.beginPath(); ctx.arc(8, hy + 2, 3.5, 0, 7); ctx.fill(); }
    ctx.restore();
  }

  function draw() {
    for (let r = 0; r < 8; r++) for (let c = 0; c < 10; c++) { ctx.fillStyle = (r + c) % 2 ? '#f6e7c8' : '#e9605c'; ctx.fillRect(c * 56, r * 52.5, 56, 52.5); } // picnic blanket
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    foods.forEach(f => { const bob = Math.sin(t * 3 + f.ph) * 2.5; ctx.font = (f.gold ? 30 : 24) + 'px serif'; ctx.globalAlpha = f.gold && f.life < 2 ? 0.4 + 0.6 * (Math.floor(t * 8) % 2) : 1; if (f.gold) { ctx.shadowColor = '#ffd700'; ctx.shadowBlur = 14; } ctx.fillStyle = '#000'; ctx.fillText(f.e, f.x, f.y + bob); ctx.shadowBlur = 0; ctx.globalAlpha = 1; });
    parts.forEach(p => { ctx.globalAlpha = Math.max(0, p.life / 0.5); ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, 4, 4); }); ctx.globalAlpha = 1;
    drawBlob();
    floats.forEach(f => { ctx.font = 'bold 17px system-ui'; ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.fillStyle = f.gold ? '#ffe24a' : '#fff'; ctx.strokeText(f.text, f.x, f.y); ctx.fillText(f.text, f.x, f.y); });
    // HUD
    ctx.textAlign = 'left'; ctx.font = 'bold 26px system-ui'; ctx.lineWidth = 5; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff'; ctx.strokeText(score, 12, 30); ctx.fillText(score, 12, 30);
    ctx.textAlign = 'right'; ctx.fillStyle = timeLeft <= 10 ? '#ff5252' : '#fff'; const ts = Math.ceil(timeLeft) + 's'; ctx.strokeText(ts, W - 12, 30); ctx.fillText(ts, W - 12, 30);
    if (state === 'play' && combo > 1 && comboT > 0) { ctx.textAlign = 'center'; ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 22px system-ui'; ctx.strokeText('COMBO x' + combo, W / 2, 30); ctx.fillText('COMBO x' + combo, W / 2, 30); ctx.fillStyle = '#ffd54f'; ctx.fillRect(W / 2 - 40, 40, 80 * Math.max(0, comboT / 1.3), 5); }
    if (state === 'ready') { ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 150, W, 90); ctx.fillStyle = '#fff'; ctx.font = 'bold 30px system-ui'; ctx.fillText('BOUNCE BITES', W / 2, 185); ctx.font = '16px system-ui'; ctx.fillText('Move your mouse, finger or arrow keys to bounce and eat!', W / 2, 217); }
    if (state === 'over') { ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 150, W, 100); ctx.fillStyle = '#fff'; ctx.font = 'bold 30px system-ui'; ctx.fillText("TIME'S UP!", W / 2, 185); ctx.font = '17px system-ui'; ctx.fillText('Score ' + score + ' · Press Space to play again', W / 2, 220); }
  }

  function loop(now) {
    if (!open) return;
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    update(dt); draw(); raf = requestAnimationFrame(loop);
  }

  const pos = p => { const r = cv.getBoundingClientRect(); return { x: (p.clientX - r.left) / r.width * W, y: (p.clientY - r.top) / r.height * H }; };
  cv.addEventListener('mousemove', e => { target = pos(e); if (state === 'ready') begin(); });
  cv.addEventListener('mousedown', e => { target = pos(e); if (state === 'over' && overT > 0.5) reset(); else begin(); });
  cv.addEventListener('mouseleave', () => { if (state !== 'over') target = null; });
  cv.addEventListener('touchstart', e => { e.preventDefault(); if (state === 'over' && overT > 0.5) { reset(); return; } target = pos(e.touches[0]); begin(); }, { passive: false });
  cv.addEventListener('touchmove', e => { e.preventDefault(); target = pos(e.touches[0]); }, { passive: false });
  cv.addEventListener('touchend', e => { e.preventDefault(); target = null; }, { passive: false });
  const moveKeys = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'];
  document.addEventListener('keydown', e => {
    if (!open || el('bounce').hidden) return;
    const k = e.key.toLowerCase();
    if (moveKeys.includes(k)) { e.preventDefault(); keys[k] = true; begin(); }
    else if (k === ' ') { e.preventDefault(); if (state === 'over' && overT > 0.4) reset(); else begin(); }
  });
  document.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
})();
