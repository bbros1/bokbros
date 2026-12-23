'use strict';
// ---------- Hoops Showdown: grab the ball and shoot it over the defender (leaderboard id 'hoops') ----------
(function () {
  const W = 640, H = 420, FLOOR = 340, GRAV = 900, BR = 11, HOOPX = 560, RIMY = 190, RIML = 538, RIMR = 582, TIME = 60;
  const cv = document.getElementById('hpcanvas'), ctx = cv.getContext('2d');
  const el = id => document.getElementById(id);
  let p, d, ball, aim, power, powDir, charging, score, baskets, timeLeft, state = 'ready', t = 0, overT = 0, shake = 0, msg = '', msgT = 0, respawnT = 0, raf, last, open = false, nets = 0;
  const keys = {};

  document.querySelector('[data-game="hoops"]').onclick = () => { el('hub').hidden = true; el('hoops').hidden = false; open = true; reset(); last = performance.now(); raf = requestAnimationFrame(loop); };
  el('hpback').onclick = () => { open = false; cancelAnimationFrame(raf); el('hoops').hidden = true; el('hub').hidden = false; };

  const rnd = (a, b) => a + Math.random() * (b - a);
  const hud = () => { el('hpscore').textContent = score; el('hptime').textContent = Math.max(0, Math.ceil(timeLeft)); el('hpbaskets').textContent = baskets; };
  const say = (m, s) => { msg = m; msgT = 1.3; if (s) el('hpstatus').textContent = s; };

  function looseBall() { return { x: rnd(80, 260), y: 70, vx: 0, vy: 0, held: false, fly: false, scored: false, rim: false, blocked: false, stuckT: 0, from3: false }; }

  function reset() {
    p = { x: 90, face: 1, hop: 0, walk: 0 };
    d = { x: 420, lift: 0, vy: 0, jumping: false, react: -1, cool: 0, speed: 130 };
    ball = looseBall(); aim = 55 * Math.PI / 180; power = 0; powDir = 1; charging = false;
    score = 0; baskets = 0; timeLeft = TIME; state = 'ready'; overT = 0; shake = 0; msg = ''; msgT = 0; respawnT = 0;
    el('hpbest').textContent = save.hoopsBest || 0; hud();
    el('hpstatus').textContent = 'Run with A and D (or the arrow buttons) and grab the ball!';
    hideName('hoops'); renderLB('hoops');
  }
  const begin = () => { if (state === 'ready') { state = 'play'; el('hpstatus').textContent = 'Go get the ball!'; } };

  function release() {
    charging = false; if (!ball.held) return;
    const v = 360 + 460 * power, sx = p.x + 10, sy = FLOOR - 104;
    ball.held = false; ball.fly = true; ball.x = sx; ball.y = sy; ball.vx = v * Math.cos(aim); ball.vy = -v * Math.sin(aim);
    ball.scored = false; ball.rim = false; ball.blocked = false; ball.from3 = p.x < 170; p.hop = 0.25;
    d.react = Math.max(0.08, 0.3 - baskets * 0.02) + rnd(0, 0.1); // the defender reacts after a short delay
    el('hpstatus').textContent = 'Shot is up!';
  }

  function trajectory() {
    const pts = [], v = 360 + 460 * (charging ? power : 0.7); let x = p.x + 10, y = FLOOR - 104, vx = v * Math.cos(aim), vy = -v * Math.sin(aim);
    for (let i = 0; i < 16; i++) { pts.push({ x, y }); vy += GRAV * 0.045; x += vx * 0.045; y += vy * 0.045; } // the first 0.7 seconds of the shot
    return pts;
  }

  function stepBall(h) {
    ball.vy += GRAV * h; const py = ball.y; ball.x += ball.vx * h; ball.y += ball.vy * h;
    if (ball.x < BR) { ball.x = BR; ball.vx = Math.abs(ball.vx) * 0.6; } if (ball.x > W - BR) { ball.x = W - BR; ball.vx = -Math.abs(ball.vx) * 0.6; }
    if (ball.y > FLOOR - BR) { ball.y = FLOOR - BR; if (ball.vy > 60) { ball.vy = -ball.vy * 0.62; ball.vx *= 0.9; } else { ball.vy = 0; ball.vx *= Math.max(0, 1 - 2.2 * h); } if (ball.fly) ball.fly = false; }
    // backboard
    if (ball.x + BR > 592 && ball.x < 604 && ball.y > 118 && ball.y < 216 && ball.vx > 0) { ball.x = 592 - BR; ball.vx = -ball.vx * 0.55; ball.rim = true; }
    // the two sides of the rim
    [[RIML, RIMY], [RIMR, RIMY]].forEach(([rx, ry]) => {
      const dx = ball.x - rx, dy = ball.y - ry, dist = Math.hypot(dx, dy);
      if (dist < BR + 4 && dist > 0) { const nx = dx / dist, ny = dy / dist, dot = ball.vx * nx + ball.vy * ny; if (dot < 0) { ball.vx -= 1.55 * dot * nx; ball.vy -= 1.55 * dot * ny; } ball.x = rx + nx * (BR + 4); ball.y = ry + ny * (BR + 4); ball.rim = true; }
    });
    // through the hoop from above
    if (!ball.scored && py < RIMY && ball.y >= RIMY && ball.vy > 0 && ball.x > RIML + 6 && ball.x < RIMR - 6) {
      ball.scored = true; baskets++; const swish = !ball.rim, pts = (ball.from3 ? 3 : 2) + (swish ? 1 : 0); score += pts; timeLeft += 4; nets = 0.5; respawnT = 1.0;
      say(swish ? 'SWISH! +' + pts : (ball.from3 ? '3-POINTER! +' : 'BUCKET! +') + pts, (swish ? 'Nothing but net! ' : 'It goes in! ') + '+' + pts + ' points, +4 seconds.');
      d.speed = 130 + baskets * 9; shake = 0.15; hud();
    }
  }

  function update(dt) {
    t += dt; shake = Math.max(0, shake - dt); msgT = Math.max(0, msgT - dt); nets = Math.max(0, nets - dt); p.hop = Math.max(0, p.hop - dt);
    if (state === 'over') { overT += dt; return; }
    const mv = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
    if (state === 'ready') { if (mv) begin(); return; }
    if (mv) { p.x = Math.max(30, Math.min(390, p.x + mv * (ball.held ? 190 : 230) * dt)); p.face = 1; p.walk += dt * 12; }
    const tilt = (keys.w ? 1 : 0) - (keys.s ? 1 : 0); if (tilt) aim = Math.max(20 * Math.PI / 180, Math.min(85 * Math.PI / 180, aim + tilt * 1.1 * dt));
    if (charging && ball.held) { power += powDir * dt / 0.9; if (power >= 1) { power = 1; powDir = -1; } if (power <= 0) { power = 0; powDir = 1; } }
    timeLeft -= dt; el('hptime').textContent = Math.max(0, Math.ceil(timeLeft));
    if (timeLeft <= 0) { timeLeft = 0; return end(); }
    // the ball
    if (ball.held) { ball.x = p.x + 18 * p.face; ball.y = FLOOR - 40 - Math.abs(Math.sin(t * 9)) * (mv ? 20 : 8); }
    else { stepBall(dt / 2); stepBall(dt / 2);
      if (Math.abs(ball.x - p.x) < 30 && ball.y > FLOOR - 80 && !ball.fly && ball.vy > -300) { ball.held = true; ball.vx = ball.vy = 0; ball.blocked = false; power = 0; powDir = 1; el('hpstatus').textContent = 'Got it! Aim and hold to charge your shot, then let go.'; }
      if (ball.x > 470 || (Math.abs(ball.vx) < 5 && ball.y >= FLOOR - BR - 1)) ball.stuckT += dt; else ball.stuckT = 0;
      if (respawnT > 0) { respawnT -= dt; if (respawnT <= 0) ball = looseBall(); } else if (ball.stuckT > 1.4 && !ball.fly) { ball = looseBall(); }
    }
    // the defender
    const tx = Math.max(p.x + 90, Math.min(480, 330 + (p.x - 90) * 0.35)); d.x += Math.max(-d.speed * dt, Math.min(d.speed * dt, tx - d.x));
    if (ball.fly && d.react >= 0) { d.react -= dt; if (d.react < 0) { d.jumping = true; d.vy = 560; d.react = -1; } }
    if (d.jumping) { d.lift += d.vy * dt; d.vy -= 1700 * dt; if (d.lift <= 0) { d.lift = 0; d.jumping = false; d.vy = 0; } }
    if (ball.fly && !ball.blocked && !ball.scored) {
      const top = FLOOR - d.lift - 100 - (d.jumping ? 48 : 22), bot = FLOOR - d.lift;
      if (ball.x > d.x - 24 - BR && ball.x < d.x + 24 + BR && ball.y > top - BR && ball.y < bot + BR) {
        ball.blocked = true; ball.vx = -Math.abs(ball.vx) * 0.45 - 60; ball.vy = -Math.abs(ball.vy) * 0.3 - 80; shake = 0.2; say('BLOCKED!', 'Blocked! Shoot a higher arc over his head.'); ball.fly = false;
      }
    }
    if (ball.fly && ball.y > FLOOR - BR - 2 && !ball.scored && !ball.blocked && msgT <= 0) { say('Miss!'); }
  }

  function end() {
    state = 'over'; overT = 0; charging = false;
    const xp = Math.floor(score / 5);
    if (score > (save.hoopsBest || 0)) { save.hoopsBest = score; el('hpbest').textContent = score; }
    persist(); if (xp) addXP(xp);
    el('hpstatus').textContent = "Buzzer! You scored " + score + ' points with ' + baskets + (baskets === 1 ? ' basket' : ' baskets') + (xp ? ' (+' + xp + ' XP)' : '') + '. Press Space to play again.';
    if (score > 0) askName('hoops', score);
  }

  // ---------- drawing ----------
  function person(x, lift, colors, face, arms, jersey) {
    const y = FLOOR - lift;
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, FLOOR + 2, 20, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = colors[1]; ctx.fillRect(x - 11, y - 46, 9, 46); ctx.fillRect(x + 2, y - 46, 9, 46);
    ctx.fillStyle = colors[0]; ctx.fillRect(x - 14, y - 94, 28, 50);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 18px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(jersey, x, y - 68); ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#e0ac69'; ctx.beginPath(); ctx.arc(x, y - 106, 12, 0, 7); ctx.fill();
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(x + face * 4, y - 108, 1.8, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e0ac69'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y - 88); ctx.lineTo(x + face * arms[0], y - 88 - arms[1]); ctx.stroke(); ctx.lineCap = 'butt';
  }

  function draw() {
    ctx.save(); if (shake > 0) ctx.translate(rnd(-3, 3), rnd(-3, 3));
    const g = ctx.createLinearGradient(0, 0, 0, FLOOR); g.addColorStop(0, '#3a2f5b'); g.addColorStop(1, '#6b5b95'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, FLOOR);
    ctx.fillStyle = 'rgba(255,255,255,.07)'; for (let i = 0; i < 9; i++) ctx.fillRect(i * 80, 0, 6, FLOOR);
    for (let i = 0; i < 60; i++) { ctx.fillStyle = ['#e53935', '#fdd835', '#42a5f5', '#fff', '#66bb6a'][i % 5]; ctx.globalAlpha = 0.35; ctx.fillRect((i * 47) % W, 30 + ((i * 29) % 90), 7, 7); } ctx.globalAlpha = 1;
    ctx.fillStyle = '#c98f4f'; ctx.fillRect(0, FLOOR, W, H - FLOOR); ctx.fillStyle = 'rgba(0,0,0,.08)'; for (let x = 0; x < W; x += 40) ctx.fillRect(x, FLOOR, 2, H - FLOOR);
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(170, FLOOR); ctx.lineTo(170, H); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center'; ctx.fillText('3-POINT ZONE', 85, FLOOR + 30);
    // hoop
    ctx.fillStyle = '#7d7d8a'; ctx.fillRect(HOOPX + 60, 120, 6, FLOOR - 120); ctx.fillStyle = '#f5f5f5'; ctx.fillRect(592, 118, 9, 98); ctx.strokeStyle = '#e53935'; ctx.lineWidth = 2; ctx.strokeRect(594, 160, 5, 40);
    ctx.strokeStyle = '#ff5722'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(RIML, RIMY); ctx.lineTo(RIMR, RIMY); ctx.stroke(); ctx.fillStyle = '#ff5722'; ctx.fillRect(RIMR, RIMY - 3, 10, 6);
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5; const nw = nets > 0 ? 6 * Math.sin(nets * 30) : 0; for (let i = 0; i <= 6; i++) { const a = RIML + 3 + i * 6.2; ctx.beginPath(); ctx.moveTo(a, RIMY + 2); ctx.lineTo(RIML + 10 + (i - 3) * 3 + nw, RIMY + 36); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(RIML + 6, RIMY + 14); ctx.lineTo(RIMR - 6, RIMY + 14); ctx.moveTo(RIML + 9, RIMY + 26); ctx.lineTo(RIMR - 9, RIMY + 26); ctx.stroke();
    // defender, then the player
    const jump = d.jumping; person(d.x, d.lift, ['#1565c0', '#0d3c7a'], -1, jump ? [4, 62] : [14, 30], '12');
    person(p.x, p.hop > 0 ? 14 : 0, ['#ff7043', '#a33a1c'], 1, ball.held ? [18, charging ? 52 : 32] : [14, 12], '23');
    // aim guide
    if (ball.held && state === 'play') { trajectory().forEach((q, i) => { ctx.globalAlpha = 1 - i / 22; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q.x, q.y, 3, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1; }
    // the ball
    const bx = ball.held && charging ? p.x + 14 : ball.x, by = ball.held && charging ? FLOOR - 118 : ball.y;
    ctx.fillStyle = '#ff8f3c'; ctx.strokeStyle = '#3e2410'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(bx, by, BR, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(bx - BR, by); ctx.lineTo(bx + BR, by); ctx.moveTo(bx, by - BR); ctx.lineTo(bx, by + BR); ctx.stroke();
    ctx.restore();
    // power meter
    if (ball.held && state === 'play') { const mx = Math.max(60, Math.min(W - 60, p.x)) - 30; ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(mx, FLOOR + 38, 60, 10); const pc = power < 0.6 ? '#66bb6a' : power < 0.85 ? '#ffd54f' : '#ef5350'; ctx.fillStyle = pc; ctx.fillRect(mx, FLOOR + 38, 60 * power, 10); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(mx, FLOOR + 38, 60, 10); ctx.fillStyle = '#fff'; ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center'; ctx.fillText(charging ? 'POWER' : 'HOLD TO SHOOT', mx + 30, FLOOR + 62); }
    ctx.textAlign = 'left'; ctx.font = 'bold 24px system-ui'; ctx.lineWidth = 5; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff'; ctx.strokeText(score, 12, 32); ctx.fillText(score, 12, 32);
    ctx.textAlign = 'right'; ctx.fillStyle = timeLeft <= 10 ? '#ff5252' : '#fff'; ctx.strokeText(Math.ceil(timeLeft) + 's', W - 12, 32); ctx.fillText(Math.ceil(timeLeft) + 's', W - 12, 32);
    ctx.textAlign = 'center';
    if (msgT > 0) { ctx.globalAlpha = Math.min(1, msgT * 2); ctx.font = 'bold 36px system-ui'; ctx.lineWidth = 6; ctx.strokeStyle = '#000'; ctx.fillStyle = '#ffd54f'; ctx.strokeText(msg, W / 2, 110); ctx.fillText(msg, W / 2, 110); ctx.globalAlpha = 1; }
    if (state === 'ready') { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 90, W, 130); ctx.fillStyle = '#fff'; ctx.font = 'bold 32px system-ui'; ctx.fillText('HOOPS SHOWDOWN', W / 2, 134); ctx.font = '16px system-ui'; ctx.fillText('Run over to the ball, grab it, then charge a high shot', W / 2, 166); ctx.fillText('over the defender. Press A / D to start!', W / 2, 190); }
    if (state === 'over') { ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(0, 90, W, 130); ctx.fillStyle = '#fff'; ctx.font = 'bold 32px system-ui'; ctx.fillText('BUZZER!', W / 2, 134); ctx.font = '18px system-ui'; ctx.fillText(score + ' points · ' + baskets + ' baskets', W / 2, 166); ctx.fillText('Press Space to play again', W / 2, 192); }
  }

  function loop(now) {
    if (!open) return;
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    update(dt); draw(); raf = requestAnimationFrame(loop);
  }

  const pos = q => { const r = cv.getBoundingClientRect(); return { x: (q.clientX - r.left) / r.width * W, y: (q.clientY - r.top) / r.height * H }; };
  const aimAt = q => { const s = pos(q), a = Math.atan2((FLOOR - 104) - s.y, s.x - (p.x + 10)); aim = Math.max(20 * Math.PI / 180, Math.min(85 * Math.PI / 180, a)); };
  const charge = () => { if (state === 'ready') begin(); if (state === 'over') { if (overT > 0.5) reset(); return; } if (ball.held) { charging = true; power = 0; powDir = 1; } };
  cv.addEventListener('mousemove', e => aimAt(e));
  cv.addEventListener('mousedown', e => { e.preventDefault(); aimAt(e); charge(); });
  window.addEventListener('mouseup', () => { if (charging) release(); });
  cv.addEventListener('touchstart', e => { e.preventDefault(); aimAt(e.touches[0]); charge(); }, { passive: false });
  cv.addEventListener('touchmove', e => { e.preventDefault(); aimAt(e.touches[0]); }, { passive: false });
  cv.addEventListener('touchend', e => { e.preventDefault(); if (charging) release(); }, { passive: false });
  const hold = (id, k) => { const b = el(id); b.addEventListener('pointerdown', e => { e.preventDefault(); keys[k] = true; begin(); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => { keys[k] = false; })); };
  hold('hpl', 'a'); hold('hpr', 'd');
  const used = ['a', 'd', 'w', 's', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '];
  document.addEventListener('keydown', e => {
    if (!open || el('hoops').hidden) return;
    const k = e.key.toLowerCase();
    if (!used.includes(k)) return;
    e.preventDefault();
    if (k === ' ') { if (!e.repeat) charge(); return; }
    const m = { arrowup: 'w', arrowdown: 's' }[k] || k; keys[m] = true; if (state === 'ready' && (m === 'a' || m === 'd' || m === 'arrowleft' || m === 'arrowright')) begin();
  });
  document.addEventListener('keyup', e => {
    const k = e.key.toLowerCase(); if (k === ' ') { if (open && charging) release(); return; }
    keys[{ arrowup: 'w', arrowdown: 's' }[k] || k] = false;
  });
})();
