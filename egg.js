'use strict';
// ---------- Egg Heist: steal eggs from a snake, gorilla, whale, crocodiles and a dragon ----------
(function () {
  const W = 640, H = 480, BASKET = 80, PR = 11;
  const cv = document.getElementById('eggcanvas'), ctx = cv.getContext('2d');
  const el = id => document.getElementById(id);
  const KINDS = ['snake', 'gorilla', 'whale', 'croc', 'dragon'];
  const NAMES = { snake: 'Snake', gorilla: 'Gorilla', whale: 'Whale', croc: 'Crocodiles', dragon: 'Dragon' };
  const BG = { snake: ['#2e7d32', '#1b5e20'], gorilla: ['#37474f', '#1c262b'], whale: ['#1e88e5', '#0d47a1'], croc: ['#5d6b3a', '#37401f'], dragon: ['#8d3b1d', '#3b1408'] };
  let P, eggs, round, lives, score, delivered, G, state = 'ready', clearT = 0, banner = '', bannerT = 0, t = 0, raf, last, open = false, touch = null, deathT = 0;
  const keys = {};

  document.querySelector('[data-game="egg"]').onclick = () => { el('hub').hidden = true; el('egg').hidden = false; open = true; reset(); last = performance.now(); raf = requestAnimationFrame(loop); };
  el('eggback').onclick = () => { open = false; cancelAnimationFrame(raf); el('egg').hidden = true; el('hub').hidden = false; };

  const rnd = (a, b) => a + Math.random() * (b - a);
  const hud = () => { el('eggscore').textContent = score; el('egglives').textContent = '❤'.repeat(Math.max(0, lives)) || '-'; el('egground').textContent = round + 1; };

  function reset() {
    round = 0; lives = 3; score = 0; state = 'ready'; startRound();
    el('eggbest').textContent = save.eggBest || 0; el('eggstatus').textContent = 'Press an arrow key, WASD or Space to start';
    hideName('egg'); renderLB('egg'); hud();
  }
  function startRound() {
    const kind = KINDS[round % KINDS.length], d = 1 + Math.floor(round / KINDS.length) * 0.25;
    eggs = [200, 240, 280].map(y => ({ x: 588, y, s: 'nest' })); delivered = 0;
    P = { x: 40, y: H / 2, carry: -1, inv: 0, moving: false };
    G = makeGuard(kind, d); banner = 'Round ' + (round + 1) + ': ' + NAMES[kind] + '!'; bannerT = 2;
    el('eggstatus').textContent = G.hint; hud();
  }

  // ---------- the guards ----------
  function makeGuard(kind, d) {
    if (kind === 'snake') {
      const L = H + 500, cols = [{ x: 250, dir: 1, pos: rnd(0, L) }, { x: 390, dir: -1, pos: rnd(0, L) }];
      const segs = c => Array.from({ length: 18 }, (_, i) => { const y = (((c.pos - c.dir * i * 14) % L) + L) % L - 250; return { x: c.x + Math.sin(y / 32 + t * 3) * 34, y }; });
      return { hint: 'Slip between the snakes! 🐍', update(dt) { cols.forEach(c => c.pos = (c.pos + c.dir * 150 * d * dt + L) % L); },
        hits: () => cols.some(c => segs(c).some(s => Math.hypot(s.x - P.x, s.y - P.y) < PR + 10)),
        draw() { cols.forEach(c => { const sg = segs(c); for (let i = sg.length - 1; i >= 0; i--) { ctx.fillStyle = i % 2 ? '#66bb6a' : '#43a047'; ctx.beginPath(); ctx.arc(sg[i].x, sg[i].y, i === 0 ? 13 : 11, 0, 7); ctx.fill(); }
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sg[0].x - 5, sg[0].y, 3, 0, 7); ctx.arc(sg[0].x + 5, sg[0].y, 3, 0, 7); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(sg[0].x - 5, sg[0].y, 1.4, 0, 7); ctx.arc(sg[0].x + 5, sg[0].y, 1.4, 0, 7); ctx.fill();
          ctx.strokeStyle = '#e53935'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sg[0].x, sg[0].y + c.dir * 12); ctx.lineTo(sg[0].x, sg[0].y + c.dir * 22); ctx.stroke(); }); } };
    }
    if (kind === 'gorilla') {
      let st = 'sleep', tm = rnd(1.8, 3.2) / d;
      return { hint: 'Freeze when the gorilla is watching 👀. Move when he sleeps 💤.',
        update(dt) { tm -= dt; if (tm > 0) return; if (st === 'sleep') { st = 'warn'; tm = 0.75; } else if (st === 'warn') { st = 'watch'; tm = rnd(1.2, 2.2) * (0.9 + d * 0.1); } else { st = 'sleep'; tm = rnd(1.8, 3.2) / d; } },
        hits: () => st === 'watch' && P.moving,
        draw() { ctx.font = '78px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🦍', 480, 240);
          ctx.font = '30px serif'; ctx.fillText(st === 'sleep' ? '💤' : st === 'warn' ? '❗' : '👀', 480, 180);
          if (st === 'watch') { ctx.fillStyle = 'rgba(255,0,0,.07)'; ctx.fillRect(BASKET, 0, W - BASKET, H); } } };
    }
    if (kind === 'whale') {
      const sp = []; let tm = 1;
      return { hint: 'Dodge the whale\'s geysers! 💦', update(dt) { tm -= dt; if (tm <= 0) { tm = Math.max(0.45, 1.2 / d); const tg = Math.random() < 0.8 && P.x > BASKET; sp.push({ x: tg ? P.x : rnd(120, 560), y: tg ? P.y : rnd(40, 440), t: 0 }); }
          sp.forEach(s => s.t += dt); for (let i = sp.length - 1; i >= 0; i--) if (sp[i].t > 1.3) sp.splice(i, 1); },
        hits: () => sp.some(s => s.t > 0.9 && Math.hypot(s.x - P.x, s.y - P.y) < 38 + PR),
        draw() { ctx.font = '96px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🐋', 330, 52);
          sp.forEach(s => { if (s.t < 0.9) { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(s.x, s.y, 38 * (s.t / 0.9), 0, 7); ctx.stroke(); ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(s.x, s.y, 38, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
            else { const g = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, 42); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(120,200,255,.6)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, 42, 0, 7); ctx.fill(); } }); } };
    }
    if (kind === 'croc') {
      const holes = [];
      for (let tries = 0; tries < 200 && holes.length < 8; tries++) { const x = rnd(150, 500), y = rnd(40, 440); if (holes.every(h => Math.hypot(h.x - x, h.y - y) > 90)) holes.push({ x, y, st: 'idle', tm: rnd(0.5, 3) / d }); }
      return { hint: 'Watch out for bubbling holes. Crocodiles snap! 🐊', update(dt) { holes.forEach(h => { h.tm -= dt; if (h.tm > 0) return; if (h.st === 'idle') { h.st = 'warn'; h.tm = 0.8; } else if (h.st === 'warn') { h.st = 'snap'; h.tm = 0.4; } else { h.st = 'idle'; h.tm = rnd(1, 3) / d; } }); },
        hits: () => holes.some(h => h.st === 'snap' && Math.hypot(h.x - P.x, h.y - P.y) < 34 + PR),
        draw() { holes.forEach(h => { ctx.fillStyle = '#2b2214'; ctx.beginPath(); ctx.ellipse(h.x, h.y, 26, 18, 0, 0, 7); ctx.fill();
          if (h.st === 'warn') { ctx.fillStyle = 'rgba(200,230,255,.7)'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(h.x + Math.sin(t * 8 + i * 2) * 10, h.y - ((t * 30 + i * 9) % 22), 3 + i % 2, 0, 7); ctx.fill(); } }
          if (h.st === 'snap') { ctx.font = '56px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🐊', h.x, h.y - 4); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(h.x, h.y, 34, 0, 7); ctx.stroke(); } }); } };
    }
    // dragon: fire bands after a red warning
    const bands = []; let tm = 1;
    return { hint: 'Run between the dragon\'s fire! 🔥', update(dt) { tm -= dt; if (tm <= 0) { tm = Math.max(0.55, 1.4 / d); const horiz = Math.random() < 0.6; bands.push({ horiz, v: horiz ? rnd(30, H - 30) : rnd(BASKET + 30, W - 30), t: 0 }); }
        bands.forEach(b => b.t += dt); for (let i = bands.length - 1; i >= 0; i--) if (bands[i].t > 1.6) bands.splice(i, 1); },
      hits: () => bands.some(b => b.t > 1 && (b.horiz ? Math.abs(P.y - b.v) < 25 + PR - 4 : Math.abs(P.x - b.v) < 25 + PR - 4)),
      draw() { bands.forEach(b => { const fire = b.t > 1; ctx.fillStyle = fire ? 'rgba(255,120,0,.85)' : 'rgba(255,0,0,' + (0.12 + 0.1 * Math.sin(t * 20)) + ')';
          if (b.horiz) ctx.fillRect(BASKET, b.v - 25, W - BASKET, 50); else ctx.fillRect(b.v - 25, 0, 50, H);
          if (fire) { ctx.fillStyle = 'rgba(255,230,80,.8)'; if (b.horiz) ctx.fillRect(BASKET, b.v - 10, W - BASKET, 20); else ctx.fillRect(b.v - 10, 0, 20, H); } });
        ctx.font = '70px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🐉', 585, 42); } };
  }

  // ---------- game flow ----------
  function caught() {
    if (P.inv > 0 || state !== 'play') return;
    lives--; P.inv = 1.5; if (P.carry >= 0) { eggs[P.carry].s = 'nest'; P.carry = -1; }
    P.x = 40; P.y = H / 2; banner = 'Caught! 😱'; bannerT = 1; hud();
    if (lives <= 0) over();
  }
  function over() {
    state = 'over'; deathT = 0;
    const xp = Math.floor(score / 300);
    if (score > (save.eggBest || 0)) { save.eggBest = score; el('eggbest').textContent = score; }
    persist(); if (xp) addXP(xp);
    el('eggstatus').textContent = 'The guards got you! Score ' + score + (xp ? ' (+' + xp + ' XP)' : '') + '. Press Space to try again.';
    if (score > 0) askName('egg', score);
  }

  function update(dt) {
    t += dt; bannerT = Math.max(0, bannerT - dt);
    if (state === 'over') { deathT += dt; return; }
    if (state === 'clear') { clearT -= dt; if (clearT <= 0) { round++; startRound(); state = 'play'; } return; }
    if (state !== 'play') return;
    G.update(dt);
    P.inv = Math.max(0, P.inv - dt);
    let dx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0), dy = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0);
    if (touch) { const tx = touch.x - P.x, ty = touch.y - P.y, d = Math.hypot(tx, ty); if (d > 6) { dx = tx / d; dy = ty / d; } }
    const m = Math.hypot(dx, dy); P.moving = m > 0;
    if (m) { const sp = P.carry >= 0 ? 175 : 210; P.x = Math.max(PR, Math.min(W - PR, P.x + dx / m * sp * dt)); P.y = Math.max(PR, Math.min(H - PR, P.y + dy / m * sp * dt)); }
    if (P.carry < 0) eggs.forEach((e, i) => { if (P.carry < 0 && e.s === 'nest' && Math.hypot(e.x - P.x, e.y - P.y) < 22) { e.s = 'carried'; P.carry = i; el('eggstatus').textContent = 'Got an egg! Run it back to your basket! 🧺'; } });
    else if (P.x < BASKET) { eggs[P.carry].s = 'done'; P.carry = -1; delivered++; score += 100; hud();
      if (delivered >= 3) { score += 300; state = 'clear'; clearT = 1.6; banner = 'Round clear! +300'; bannerT = 1.6; hud(); return; }
      el('eggstatus').textContent = 'Egg stolen! ' + (3 - delivered) + ' to go.'; }
    if (P.x > BASKET && P.inv <= 0 && G.hits()) caught();
  }

  function draw() {
    const c = BG[KINDS[round % KINDS.length]], g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, c[0]); g.addColorStop(1, c[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, 0, BASKET, H);
    ctx.font = '44px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText('🧺', 40, H / 2);
    ctx.fillStyle = '#7b5a2c'; ctx.beginPath(); ctx.ellipse(588, 240, 40, 88, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#5a3f1c'; ctx.beginPath(); ctx.ellipse(588, 240, 30, 76, 0, 0, 7); ctx.fill();
    eggs.forEach(e => { if (e.s === 'nest') { ctx.fillStyle = '#fffdf2'; ctx.strokeStyle = '#d8cfa8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(e.x, e.y, 11, 14, 0, 0, 7); ctx.fill(); ctx.stroke(); } });
    for (let i = 0; i < delivered; i++) { ctx.fillStyle = '#fffdf2'; ctx.beginPath(); ctx.ellipse(22 + i * 18, H / 2 + 36, 7, 9, 0, 0, 7); ctx.fill(); }
    G.draw();
    // the thief
    if (!(P.inv > 0 && Math.floor(P.inv * 10) % 2)) {
      ctx.font = '30px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText('🥷', P.x, P.y);
      if (P.carry >= 0) { ctx.fillStyle = '#fffdf2'; ctx.strokeStyle = '#d8cfa8'; ctx.beginPath(); ctx.ellipse(P.x, P.y - 22, 8, 10, 0, 0, 7); ctx.fill(); ctx.stroke(); }
    }
    if (bannerT > 0) { ctx.font = 'bold 30px system-ui'; ctx.lineWidth = 5; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.strokeText(banner, W / 2, 440); ctx.fillText(banner, W / 2, 440); }
    if (state === 'ready') { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, H / 2 - 45, W, 90); ctx.fillStyle = '#fff'; ctx.font = 'bold 30px system-ui'; ctx.fillText('EGG HEIST', W / 2, H / 2 - 8); ctx.font = '16px system-ui'; ctx.fillText('Move to start. Steal the eggs and run them to your basket!', W / 2, H / 2 + 22); }
    if (state === 'over') { ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, H / 2 - 45, W, 90); ctx.fillStyle = '#fff'; ctx.font = 'bold 30px system-ui'; ctx.textAlign = 'center'; ctx.fillText('CAUGHT!', W / 2, H / 2 - 8); ctx.font = '16px system-ui'; ctx.fillText('Press Space to try again', W / 2, H / 2 + 22); }
  }

  function loop(now) {
    if (!open) return;
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    update(dt); draw(); raf = requestAnimationFrame(loop);
  }

  const moveKeys = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
  document.addEventListener('keydown', e => {
    if (!open || el('egg').hidden) return;
    const k = e.key.toLowerCase();
    if (moveKeys.includes(k)) { e.preventDefault(); keys[k] = true; if (state === 'ready') { state = 'play'; el('eggstatus').textContent = G.hint; } }
    else if (k === ' ') { e.preventDefault(); if (state === 'over' && deathT > 0.4) reset(); else if (state === 'ready') { state = 'play'; el('eggstatus').textContent = G.hint; } }
  });
  document.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  const pos = e => { const b = cv.getBoundingClientRect(), s = e.touches[0] || e.changedTouches[0]; return { x: (s.clientX - b.left) / b.width * W, y: (s.clientY - b.top) / b.height * H }; };
  cv.addEventListener('touchstart', e => { e.preventDefault(); if (state === 'over' && deathT > 0.4) reset(); touch = pos(e); if (state === 'ready') state = 'play'; }, { passive: false });
  cv.addEventListener('touchmove', e => { e.preventDefault(); touch = pos(e); }, { passive: false });
  cv.addEventListener('touchend', e => { e.preventDefault(); touch = null; }, { passive: false });
})();
