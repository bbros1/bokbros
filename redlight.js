'use strict';
// ---------- Red Light, Green Light: run when it's green, freeze when the doll turns (leaderboard id 'redlight') ----------
(function () {
  const W = 480, H = 600, START = 545, FINISH = 100, SPEED = 110;
  const cv = document.getElementById('rlcanvas'), ctx = cv.getContext('2d');
  const el = id => document.getElementById(id);
  let p, npcs, phase, phT, phDur, angle, round, cleared, timeLeft, state = 'ready', t = 0, overT = 0, clearT = 0, flash = 0, hold = false, banner = '', raf, last, open = false, cause = '';
  const keys = {};

  document.querySelector('[data-game="redlight"]').onclick = () => { el('hub').hidden = true; el('redlight').hidden = false; open = true; reset(); last = performance.now(); raf = requestAnimationFrame(loop); };
  el('rlback').onclick = () => { open = false; cancelAnimationFrame(raf); el('redlight').hidden = true; el('hub').hidden = false; };

  const rnd = (a, b) => a + Math.random() * (b - a);
  const turnTime = () => Math.max(0.2, 0.55 - round * 0.03);
  const greenTime = () => rnd(Math.max(0.7, 1.4 - round * 0.06), Math.max(1.6, 3.4 - round * 0.12));
  const redTime = () => rnd(1.3, 2.6);

  function reset() { round = 0; cleared = 0; el('rlscore').textContent = 0; el('rlbest').textContent = save.redBest || 0; hideName('redlight'); renderLB('redlight'); startRound(); state = 'ready'; el('rlstatus').textContent = 'Hold Up, W, Space or your finger to run. Press to start!'; }

  function startRound() {
    p = { x: W / 2, y: START, run: false, dead: false };
    npcs = Array.from({ length: 9 }, (_, i) => ({ x: 40 + i * 50 + rnd(-6, 6), y: START + rnd(-10, 14), sp: rnd(55, 105), dead: false, doomed: Math.random() < 0.16 + round * 0.02, hue: Math.floor(rnd(0, 360)), fall: 0 }));
    phase = 'green'; phT = 0; phDur = greenTime() + 0.8; angle = 0; timeLeft = Math.max(12, 22 - round * 0.6); flash = 0;
    banner = 'Round ' + (round + 1); clearT = 0; cause = '';
  }

  function begin() { if (state === 'ready') { state = 'play'; el('rlstatus').textContent = 'Green light! Run!'; } }

  function eliminate(why) {
    if (state !== 'play') return;
    state = 'over'; overT = 0; p.dead = true; flash = 0.5; cause = why;
    const xp = cleared * 2;
    if (cleared > (save.redBest || 0)) { save.redBest = cleared; el('rlbest').textContent = cleared; }
    persist(); if (xp) addXP(xp);
    el('rlstatus').textContent = (why === 'time' ? "Time's up!" : 'You moved on red light!') + ' You cleared ' + cleared + (cleared === 1 ? ' round' : ' rounds') + (xp ? ' (+' + xp + ' XP)' : '') + '. Press Space to try again.';
    if (cleared > 0) askName('redlight', cleared);
  }

  function update(dt) {
    t += dt; flash = Math.max(0, flash - dt);
    if (state === 'over') { overT += dt; npcs.forEach(n => { if (n.fall) n.fall = Math.min(1, n.fall + dt * 3); }); return; }
    if (state === 'clear') { clearT -= dt; if (clearT <= 0) { round++; startRound(); state = 'play'; el('rlstatus').textContent = 'Round ' + (round + 1) + '. Green light! Run!'; } return; }
    npcs.forEach(n => { if (n.fall) n.fall = Math.min(1, n.fall + dt * 3); });
    if (state === 'ready') return;
    // the doll's light cycle
    phT += dt;
    if (phase === 'green' && phT >= phDur) { phase = 'turning'; phT = 0; phDur = turnTime(); el('rlstatus').textContent = '🔴 RED LIGHT! Freeze!'; }
    else if (phase === 'turning') { angle = Math.min(1, phT / phDur); if (phT >= phDur) { phase = 'red'; phT = 0; phDur = redTime(); angle = 1; } }
    else if (phase === 'red' && phT >= phDur) { phase = 'turnback'; phT = 0; phDur = 0.35; }
    else if (phase === 'turnback') { angle = 1 - Math.min(1, phT / phDur); if (phT >= phDur) { phase = 'green'; phT = 0; phDur = greenTime(); angle = 0; el('rlstatus').textContent = '🟢 Green light! Run!'; } }
    // the player
    let dx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0), dy = (keys.arrowup || keys.w || keys[' '] || hold ? 1 : 0) - (keys.arrowdown || keys.s ? 1 : 0);
    const m = Math.hypot(dx, dy), moving = m > 0;
    if (moving) { p.x = Math.max(16, Math.min(W - 16, p.x + dx / m * SPEED * dt)); p.y = Math.max(FINISH - 30, Math.min(START + 20, p.y - dy / m * SPEED * dt)); }
    p.run = moving;
    if (moving && ((phase === 'turning' && angle > 0.7) || (phase === 'red' && phT > 0.12))) return eliminate('moved');
    // the other contestants (just for atmosphere)
    npcs.forEach(n => {
      if (n.dead) return;
      const stop = (phase === 'turning' && angle > 0.7) || (phase === 'red' && phT > 0.12);
      if (!stop) { if (n.y > FINISH + 8) n.y -= n.sp * dt; }
      else if (n.doomed && !n.hitDone && !n.dead) { n.y -= n.sp * dt * 0.8; if (phT > 0.35 || phase === 'turning') { n.dead = true; n.fall = 0.01; } }
    });
    if (phase === 'green' || phase === 'turnback') npcs.forEach(n => { if (n.doomed && n.dead && n.fall) {} });
    timeLeft -= dt; if (timeLeft <= 0) return eliminate('time');
    if (p.y <= FINISH) { cleared++; el('rlscore').textContent = cleared; state = 'clear'; clearT = 1.6; banner = 'Round ' + (round + 1) + ' cleared!'; el('rlstatus').textContent = 'You made it across! 🎉'; }
  }

  function drawDoll() {
    const cx = W / 2, cy = 56, sx = Math.max(0.05, Math.abs(Math.cos(Math.PI * angle))), front = angle >= 0.5;
    // body
    ctx.fillStyle = '#ff8f00'; ctx.beginPath(); ctx.moveTo(cx - 20, cy + 54); ctx.lineTo(cx + 20, cy + 54); ctx.lineTo(cx + 9, cy + 6); ctx.lineTo(cx - 9, cy + 6); ctx.fill();
    ctx.fillStyle = '#ffd54f'; ctx.fillRect(cx - 20, cy + 50, 40, 4);
    ctx.fillStyle = '#fff'; ctx.fillRect(cx - 9, cy + 6, 18, 5);
    // pigtails
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(cx - 24 * sx, cy - 2, 6, 0, 7); ctx.arc(cx + 24 * sx, cy - 2, 6, 0, 7); ctx.fill();
    // head
    ctx.save(); ctx.translate(cx, cy - 6); ctx.scale(sx, 1);
    ctx.fillStyle = front ? '#ffe0bd' : '#111'; ctx.beginPath(); ctx.arc(0, 0, 18, 0, 7); ctx.fill();
    if (front) {
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(0, -4, 18, Math.PI, 0); ctx.fill(); // bangs
      const red = phase === 'red' || phase === 'turning';
      ctx.fillStyle = red ? '#ff1744' : '#111'; ctx.shadowColor = '#ff1744'; ctx.shadowBlur = red ? 12 : 0; ctx.beginPath(); ctx.arc(-6, 2, 3, 0, 7); ctx.arc(6, 2, 3, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = '#a02030'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 8, 4, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawRunner(x, y, color, dead, num, fall) {
    ctx.save(); ctx.translate(x, y);
    if (fall) ctx.rotate(Math.min(1, fall) * Math.PI / 2);
    const bob = !dead && !fall ? Math.sin(t * 14 + x) * 1.5 : 0;
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(0, 14, 11, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = dead ? '#777' : color; ctx.fillRect(-7, -8 + bob, 14, 18); ctx.fillRect(-9, -6 + bob, 4, 10); ctx.fillRect(5, -6 + bob, 4, 10);
    ctx.fillStyle = dead ? '#999' : '#ffe0bd'; ctx.beginPath(); ctx.arc(0, -14 + bob, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 8px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(num, 0, 1 + bob);
    ctx.restore();
  }

  function draw() {
    const stopLight = phase === 'turning' || phase === 'red', g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, stopLight ? '#7a1020' : '#1b5e20'); g.addColorStop(1, stopLight ? '#c0392b' : '#43a047'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let y = 0; y < H; y += 40) ctx.fillRect(0, y, W, 20);
    // finish line
    for (let i = 0; i < 24; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#111'; ctx.fillRect(i * 20, FINISH - 10, 20, 10); ctx.fillStyle = i % 2 ? '#111' : '#fff'; ctx.fillRect(i * 20, FINISH, 20, 10); }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText('FINISH', W / 2, FINISH + 28);
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(0, START + 24, W, 3);
    drawDoll();
    // light indicator
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(W - 36, 36, 20, 0, 7); ctx.fill(); ctx.fillStyle = stopLight ? '#ff1744' : '#00e676'; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(W - 36, 36, 15, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    npcs.slice().sort((a, b) => a.y - b.y).forEach((n, i) => drawRunner(n.x, n.y, 'hsl(' + n.hue + ',60%,45%)', n.dead, String(100 + Math.floor(n.hue)), n.fall));
    drawRunner(p.x, p.y, '#26a69a', p.dead, '067', p.dead ? Math.min(1, overT * 3) : 0);
    // timer bar
    const maxT = Math.max(12, 22 - round * 0.6); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(14, H - 24, W - 28, 10); ctx.fillStyle = timeLeft < 5 ? '#ff5252' : '#ffd54f'; ctx.fillRect(14, H - 24, (W - 28) * Math.max(0, timeLeft / maxT), 10);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'left'; ctx.fillText('Round ' + (round + 1) + '   Cleared ' + cleared, 14, H - 32);
    if (flash > 0) { ctx.fillStyle = 'rgba(255,0,0,' + flash * 1.2 + ')'; ctx.fillRect(0, 0, W, H); }
    ctx.textAlign = 'center';
    if (state === 'ready') { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 250, W, 110); ctx.fillStyle = '#fff'; ctx.font = 'bold 30px system-ui'; ctx.fillText('RED LIGHT, GREEN LIGHT', W / 2, 292); ctx.font = '16px system-ui'; ctx.fillText('Hold Up / W / Space / your finger to run.', W / 2, 322); ctx.fillText('Let go the moment the light turns red!', W / 2, 344); }
    if (state === 'clear') { ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 260, W, 70); ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 30px system-ui'; ctx.fillText(banner, W / 2, 304); }
    if (state === 'over') { ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(0, 250, W, 110); ctx.fillStyle = '#ff5252'; ctx.font = 'bold 32px system-ui'; ctx.fillText(cause === 'time' ? "TIME'S UP!" : 'ELIMINATED!', W / 2, 292); ctx.fillStyle = '#fff'; ctx.font = '17px system-ui'; ctx.fillText('Rounds cleared: ' + cleared, W / 2, 322); ctx.fillText('Press Space to play again', W / 2, 346); }
  }

  function loop(now) {
    if (!open) return;
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    update(dt); draw(); raf = requestAnimationFrame(loop);
  }

  const down = () => { if (state === 'over' && overT > 0.5) { reset(); begin(); } else begin(); hold = true; };
  cv.addEventListener('mousedown', e => { e.preventDefault(); down(); });
  window.addEventListener('mouseup', () => { hold = false; });
  cv.addEventListener('touchstart', e => { e.preventDefault(); down(); }, { passive: false });
  cv.addEventListener('touchend', e => { e.preventDefault(); hold = false; }, { passive: false });
  cv.addEventListener('touchcancel', () => { hold = false; });
  const used = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', ' '];
  document.addEventListener('keydown', e => {
    if (!open || el('redlight').hidden) return;
    const k = e.key.toLowerCase();
    if (!used.includes(k)) return;
    e.preventDefault();
    if (state === 'over') { if (k === ' ' && !e.repeat && overT > 0.4) { reset(); begin(); keys[' '] = true; } return; }
    keys[k] = true; begin();
  });
  document.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
})();
