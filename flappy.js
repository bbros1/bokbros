'use strict';
// ---------- Hoppy Pop: a melting popsicle hops past the suns (internal id 'flappy') ----------
(function () {
  const W = 400, H = 600, GROUND = 70, SR = 31, GAP = 165, R = 13, BX = 100;
  const cv = document.getElementById('flcanvas'), ctx = cv.getContext('2d');
  const el = id => document.getElementById(id);
  // ----- popsicle customization (saved in the browser) -----
  const FLAVORS = [
    { n: 'Strawberry', top: '#ff6fa5', bot: '#ffb3d1', line: '#d6407f' }, { n: 'Orange', top: '#ff9a3c', bot: '#ffc78a', line: '#d9731a' },
    { n: 'Lemon', top: '#ffe24a', bot: '#fff1a0', line: '#c9a800' }, { n: 'Lime', top: '#7bdc4a', bot: '#bdf0a0', line: '#4a9e22' },
    { n: 'Blueberry', top: '#4f8bff', bot: '#9dbcff', line: '#2a5bd1' }, { n: 'Grape', top: '#a259e6', bot: '#cfa6f5', line: '#7a2fc4' },
    { n: 'Chocolate', top: '#8a5a3c', bot: '#b88868', line: '#5a331c' }, { n: 'Mint', top: '#46d9c0', bot: '#a8f0e2', line: '#1fa08a' },
    { n: 'Rainbow', top: '#ff5a5a', bot: '#5ab0ff', line: '#6a4aa8', rainbow: true }];
  const HATS = [['none', 'None'], ['crown', '👑 Crown'], ['party', '🎉 Party hat'], ['tophat', '🎩 Top hat'], ['cowboy', '🤠 Cowboy'], ['bow', '🎀 Bow'], ['shades', '😎 Shades'], ['beanie', '🧶 Beanie']];
  const look = Object.assign({ flavor: 0, hat: 'none' }, save.popLook || {});
  function buildLook() {
    const box = el('flook'); box.innerHTML = '<h4>Customize your popsicle</h4>';
    const row = (label, key, items) => {
      const r = document.createElement('div'); r.className = 'row'; r.innerHTML = '<span>' + label + '</span>';
      items.forEach((it, i) => {
        const b = document.createElement('button'), val = key === 'hat' ? it[0] : i;
        if (key === 'hat') { b.className = 'opt'; b.textContent = it[1]; }
        else { b.className = 'sw'; b.title = it.n; b.style.background = it.rainbow ? 'linear-gradient(135deg,#f44,#fd4,#4f4,#4df,#a4f)' : 'linear-gradient(135deg,' + it.top + ',' + it.bot + ')'; }
        if (look[key] === val) b.classList.add('on');
        b.onmousedown = e => e.preventDefault(); // keep keyboard focus off the buttons so Space still hops
        b.onclick = () => { look[key] = val; save.popLook = Object.assign({}, look); persist(); buildLook(); };
        r.appendChild(b);
      });
      box.appendChild(r);
    };
    row('Flavor', 'flavor', FLAVORS); row('Hat', 'hat', HATS);
  }
  buildLook();
  let pop, pipes, drips, shards, score, melt, inv, state = 'ready', spawnT, speed, t = 0, overT = 0, groundX = 0, raf, last, open = false;

  document.querySelector('[data-game="flappy"]').onclick = () => {
    el('hub').hidden = true; el('flappy').hidden = false; open = true; reset();
    last = performance.now(); raf = requestAnimationFrame(loop);
  };
  el('flback').onclick = () => { open = false; cancelAnimationFrame(raf); el('flappy').hidden = true; el('hub').hidden = false; };

  function reset() {
    pop = { y: 270, vy: 0 }; pipes = []; drips = []; shards = []; score = 0; melt = 0; inv = 0; state = 'ready'; spawnT = 0.8; speed = 150;
    el('flscore').textContent = 0; el('flbest').textContent = save.flapBest || 0;
    el('flstatus').textContent = 'Click, tap or press Space to hop';
    hideName('flappy'); renderLB('flappy');
  }

  function flap() {
    if (state === 'over') { if (overT > 0.5) { reset(); state = 'play'; pop.vy = -440; el('flstatus').textContent = 'Stay cool!'; } return; }
    if (state === 'ready') { state = 'play'; el('flstatus').textContent = 'Stay cool!'; }
    pop.vy = -440;
  }

  function die(msg) {
    if (state === 'over') return;
    state = 'over'; overT = 0;
    const xp = Math.floor(score / 5);
    if (score > (save.flapBest || 0)) { save.flapBest = score; el('flbest').textContent = score; }
    persist(); if (xp) addXP(xp);
    el('flstatus').textContent = msg + ' Score ' + score + (xp ? ' (+' + xp + ' XP)' : '') + '. Press Space or click to try again.';
    if (score > 0) askName('flappy', score);
  }

  function makePipe() {
    const gapY = 150 + Math.random() * (H - GROUND - 300), top = [], bot = [];
    for (let y = gapY - GAP / 2 - SR; y > -SR; y -= 48) top.push(y);   // column of suns above the gap
    for (let y = gapY + GAP / 2 + SR; y < H + SR; y += 48) bot.push(y); // and below it
    return { x: W + 10, gapY, suns: top.concat(bot), passed: false, hit: false, ice: Math.random() < 0.25, iceHit: false }; // some columns are ice instead of suns
  }

  function update(dt) {
    t += dt;
    for (const d of drips) { d.y += d.vy * dt; d.vy += 600 * dt; d.life -= dt; }
    drips = drips.filter(d => d.life > 0);
    for (const s of shards) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 500 * dt; s.life -= dt; }
    shards = shards.filter(s => s.life > 0);
    if (state === 'ready') { pop.y = 270 + Math.sin(t * 5) * 8; groundX = (groundX - 150 * dt) % 24; return; }
    pop.vy += 1500 * dt; pop.y += pop.vy * dt;
    if (state === 'over') { overT += dt; pop.y = Math.min(pop.y, H - GROUND - R); return; }
    speed = 150 + Math.min(80, score * 3);
    groundX = (groundX - speed * dt) % 24;
    melt += 3 * dt; inv = Math.max(0, inv - dt); // the sun is always warming you up
    if (melt > 15 && Math.random() < melt / 100 * 10 * dt) drips.push({ x: BX + (Math.random() - 0.5) * 14, y: pop.y + 14, vy: 40, life: 0.7 });
    spawnT -= dt;
    if (spawnT <= 0) { pipes.push(makePipe()); spawnT = 1.55; }
    for (const p of pipes) {
      p.x -= speed * dt;
      if (!p.passed && p.x + SR * 2 < BX - R) {
        p.passed = true;
        if (!p.hit) { score++; melt = Math.max(0, melt - 12); el('flscore').textContent = score; } // made it past the sun: point + cool down
      }
      if (p.ice) { // ice is friendly: smashing it gives bonus points and cools you down
        if (!p.iceHit && p.suns.some(sy => Math.hypot(p.x + SR - BX, sy - pop.y) < SR + R - 3)) {
          p.iceHit = true; score += 3; melt = Math.max(0, melt - 20); el('flscore').textContent = score;
          p.suns.forEach(sy => { for (let i = 0; i < 4; i++) shards.push({ x: p.x + SR, y: sy, vx: (Math.random() - 0.5) * 200, vy: (Math.random() - 0.8) * 200, life: 0.8 }); });
          p.suns = []; el('flstatus').textContent = '❄️ Ice smashed! +3 bonus points and you cooled down!';
        }
      } else if (!inv) for (const sy of p.suns) {
        if (Math.hypot(p.x + SR - BX, sy - pop.y) < SR + R - 3) { p.hit = true; melt += 35; inv = 1; el('flstatus').textContent = '🔥 Ouch, you touched a sun! You are melting!'; break; }
      }
    }
    pipes = pipes.filter(p => p.x > -SR * 2 - 10);
    if (melt >= 100) { melt = 100; die('You melted into a puddle! 🫠'); }
    if (pop.y + R > H - GROUND) { pop.y = H - GROUND - R; die('Splat on the hot ground!'); }
    if (pop.y - R < 0) { pop.y = R; die('Bonk! You hit the ceiling.'); }
  }

  function sun(cx, cy) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 0.6);
    ctx.strokeStyle = '#ffb300'; ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * (SR - 2), Math.sin(a) * (SR - 2)); ctx.lineTo(Math.cos(a) * (SR + 4), Math.sin(a) * (SR + 4)); ctx.stroke(); }
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, SR - 4); g.addColorStop(0, '#fff176'); g.addColorStop(1, '#ff9800');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, SR - 4, 0, 7); ctx.fill();
    ctx.restore();
  }

  function iceBlock(cx, cy) {
    ctx.save(); ctx.translate(cx, cy);
    ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; ctx.lineTo(Math.cos(a) * (SR - 3), Math.sin(a) * (SR - 3)); } ctx.closePath();
    const g = ctx.createLinearGradient(-SR, -SR, SR, SR); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#4fc3f7');
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#81d4fa'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-12, -10); ctx.lineTo(-4, -18); ctx.stroke();
    ctx.restore();
  }

  function rrect(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }

  function drawPop() {
    if (inv > 0 && Math.floor(inv * 12) % 2) return; // blink after a burn
    const f = Math.min(1, melt / 100), bw = 24, bh = 42 * (1 - 0.55 * f), by = -bh * 0.6;
    ctx.save(); ctx.translate(BX, pop.y); ctx.rotate(Math.max(-0.4, Math.min(0.9, pop.vy / 700)));
    ctx.fillStyle = '#d8a867'; rrect(-4, by + bh - 4, 8, 16, 3); ctx.fill(); // stick
    const fl = FLAVORS[look.flavor] || FLAVORS[0], g = ctx.createLinearGradient(0, by, 0, by + bh);
    if (fl.rainbow) { ['#ff5a5a', '#ffb347', '#ffe24a', '#7bdc4a', '#5ab0ff', '#a259e6'].forEach((c, i, a) => g.addColorStop(i / (a.length - 1), c)); } else { g.addColorStop(0, fl.top); g.addColorStop(1, fl.bot); }
    ctx.fillStyle = g; rrect(-bw / 2, by, bw, bh, 11); ctx.fill();
    if (f > 0.5) { ctx.fillStyle = 'rgba(255,255,255,.22)'; rrect(-bw / 2, by, bw, bh, 11); ctx.fill(); } // paler when melting
    ctx.strokeStyle = fl.line; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-5, by + 12, 3.2, 0, 7); ctx.arc(5, by + 12, 3.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-4, by + 12, 1.4, 0, 7); ctx.arc(6, by + 12, 1.4, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a1f4b'; ctx.lineWidth = 1.6; ctx.beginPath();
    if (f > 0.5) ctx.arc(0, by + 23, 4, Math.PI * 1.1, Math.PI * 1.9); else ctx.arc(0, by + 18, 4, 0.2, Math.PI - 0.2); // worried when melting, smiling when cool
    ctx.stroke();
    // hat / accessory
    const h = look.hat;
    if (h === 'crown') { ctx.fillStyle = '#ffd700'; ctx.beginPath(); ctx.moveTo(-10, by + 3); ctx.lineTo(-10, by - 9); ctx.lineTo(-5, by - 3); ctx.lineTo(0, by - 12); ctx.lineTo(5, by - 3); ctx.lineTo(10, by - 9); ctx.lineTo(10, by + 3); ctx.fill(); ctx.fillStyle = '#e53935'; ctx.fillRect(-1.5, by - 4, 3, 3); }
    else if (h === 'party') { ctx.fillStyle = '#ab47bc'; ctx.beginPath(); ctx.moveTo(-9, by + 4); ctx.lineTo(9, by + 4); ctx.lineTo(0, by - 22); ctx.fill(); ctx.fillStyle = '#ffeb3b'; ctx.fillRect(-5, by - 4, 10, 3); ctx.beginPath(); ctx.arc(0, by - 23, 3.5, 0, 7); ctx.fill(); }
    else if (h === 'tophat') { ctx.fillStyle = '#212121'; ctx.fillRect(-14, by - 1, 28, 5); ctx.fillRect(-9, by - 20, 18, 20); ctx.fillStyle = '#e53935'; ctx.fillRect(-9, by - 7, 18, 4); }
    else if (h === 'cowboy') { ctx.fillStyle = '#8d5a2b'; ctx.beginPath(); ctx.ellipse(0, by + 2, 19, 4.5, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(-9, by + 1); ctx.quadraticCurveTo(-9, by - 15, 0, by - 11); ctx.quadraticCurveTo(9, by - 15, 9, by + 1); ctx.fill(); ctx.fillStyle = '#5d3a17'; ctx.fillRect(-9, by - 4, 18, 3); }
    else if (h === 'bow') { ctx.fillStyle = '#ff4081'; ctx.beginPath(); ctx.moveTo(0, by + 1); ctx.lineTo(-13, by - 8); ctx.lineTo(-13, by + 8); ctx.moveTo(0, by + 1); ctx.lineTo(13, by - 8); ctx.lineTo(13, by + 8); ctx.fill(); ctx.beginPath(); ctx.arc(0, by + 1, 3.2, 0, 7); ctx.fill(); ctx.fillStyle = '#c2185b'; ctx.beginPath(); ctx.arc(0, by + 1, 2, 0, 7); ctx.fill(); }
    else if (h === 'shades') { ctx.fillStyle = '#111'; rrect(-10, by + 8, 9, 7, 3); ctx.fill(); rrect(1, by + 8, 9, 7, 3); ctx.fill(); ctx.fillRect(-2, by + 10, 4, 2); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-8, by + 9.5, 3, 1.5); ctx.fillRect(3, by + 9.5, 3, 1.5); }
    else if (h === 'beanie') { ctx.fillStyle = '#1e88e5'; ctx.beginPath(); ctx.moveTo(-12, by + 5); ctx.quadraticCurveTo(-12, by - 11, 0, by - 11); ctx.quadraticCurveTo(12, by - 11, 12, by + 5); ctx.fill(); ctx.fillStyle = '#90caf9'; ctx.fillRect(-12, by + 1, 24, 5); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, by - 12, 3.5, 0, 7); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,170,200,.9)';
    drips.forEach(d => { ctx.beginPath(); ctx.arc(d.x, d.y, 3, 0, 7); ctx.fill(); });
  }

  function draw() {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffcc80'); g.addColorStop(1, '#fff3e0');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    pipes.forEach(p => p.suns.forEach(sy => (p.ice ? iceBlock : sun)(p.x + SR, sy)));
    ctx.fillStyle = '#b3e5fc'; shards.forEach(s => ctx.fillRect(s.x, s.y, 7, 7));
    ctx.fillStyle = '#e6c27a'; ctx.fillRect(0, H - GROUND, W, GROUND);
    ctx.fillStyle = '#d4a94f'; ctx.fillRect(0, H - GROUND, W, 14);
    ctx.fillStyle = '#c4973c'; for (let x = groundX - 24; x < W; x += 24) ctx.fillRect(x, H - GROUND, 12, 14);
    drawPop();
    ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff'; ctx.font = 'bold 44px system-ui';
    ctx.strokeText(String(score), W / 2, 62); ctx.fillText(String(score), W / 2, 62);
    // melt bar
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(W / 2 - 75, 78, 150, 12);
    ctx.fillStyle = melt > 66 ? '#ff4a4a' : melt > 33 ? '#ffb300' : '#4fc3f7'; ctx.fillRect(W / 2 - 75, 78, 150 * Math.min(1, melt / 100), 12);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(W / 2 - 75, 78, 150, 12);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.fillText('MELT', W / 2, 106);
    if (state === 'ready') { ctx.font = 'bold 22px system-ui'; ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.strokeText('Tap to hop!', W / 2, 200); ctx.fillText('Tap to hop!', W / 2, 200); }
  }

  function loop(now) {
    if (!open) return;
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    update(dt); draw(); raf = requestAnimationFrame(loop);
  }

  cv.addEventListener('mousedown', e => { e.preventDefault(); flap(); });
  cv.addEventListener('touchstart', e => { e.preventDefault(); flap(); }, { passive: false });
  document.addEventListener('keydown', e => {
    if (!open || el('flappy').hidden) return;
    if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); if (!e.repeat) flap(); }
  });
})();
