'use strict';
// ---------- Home Run Derby: time your swing and hit the baseball as far as you can (leaderboard id 'baseball') ----------
(function () {
  const W = 640, H = 420, PLATE = 135, GROUND = 340, MOUND = 545, PITCHES = 10;
  const FENCE = 380, FENCEH = 20, S = 1.1, K = 0.0012; // feet, feet, pixels per foot, air drag
  const cv = document.getElementById('bbcanvas'), ctx = cv.getContext('2d');
  const el = id => document.getElementById(id);
  let state = 'ready', pitchNo, total, longest, ball, bat, fl, wT, resT, resText, resSub, t = 0, camX = 0, overT = 0, raf, last, open = false, hrFlash = 0, trail = [];
  const keys = {};

  // ----- team customization (saved in the browser) -----
  const JERSEYS = ['#f5f5f5', '#e53935', '#1e3a8a', '#2e7d32', '#fdd835', '#212121', '#fb8c00', '#7b1fa2'];
  const look = Object.assign({ team: 'BOK BROS', num: 7, jersey: JERSEYS[0] }, save.baseLook || {});
  const lum = c => { const n = parseInt(c.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
  const save2 = () => { save.baseLook = Object.assign({}, look); persist(); };
  function buildLook() {
    const box = el('bblook'); box.innerHTML = '<h4>Customize your team</h4>';
    const row = label => { const r = document.createElement('div'); r.className = 'row'; r.innerHTML = '<span>' + label + '</span>'; box.appendChild(r); return r; };
    const stop = i => { i.addEventListener('keydown', e => e.stopPropagation()); i.addEventListener('keyup', e => e.stopPropagation()); };
    const r1 = row('Team'), ti = document.createElement('input'); ti.maxLength = 10; ti.placeholder = 'Team name'; ti.value = look.team; stop(ti);
    ti.oninput = () => { look.team = ti.value.toUpperCase().slice(0, 10); save2(); }; r1.appendChild(ti);
    const r2 = row('Number'), ni = document.createElement('input'); ni.type = 'number'; ni.min = 0; ni.max = 99; ni.className = 'num'; ni.value = look.num; stop(ni);
    ni.oninput = () => { const v = Math.max(0, Math.min(99, parseInt(ni.value, 10))); if (!isNaN(v)) { look.num = v; save2(); } }; r2.appendChild(ni);
    const r3 = row('Jersey');
    JERSEYS.forEach(c => { const b = document.createElement('button'); b.className = 'sw' + (look.jersey === c ? ' on' : ''); b.style.background = c; b.title = c; b.onmousedown = e => e.preventDefault(); b.onclick = () => { look.jersey = c; save2(); [...r3.querySelectorAll('.sw')].forEach(x => x.classList.toggle('on', x === b)); }; r3.appendChild(b); });
  }
  buildLook();

  document.querySelector('[data-game="baseball"]').onclick = () => { el('hub').hidden = true; el('baseball').hidden = false; open = true; reset(); last = performance.now(); raf = requestAnimationFrame(loop); };
  el('bbback').onclick = () => { open = false; cancelAnimationFrame(raf); el('baseball').hidden = true; el('hub').hidden = false; };

  const rnd = (a, b) => a + Math.random() * (b - a);
  const hud = () => { el('bbscore').textContent = total; el('bbleft').textContent = PITCHES - pitchNo; el('bbhit').textContent = longest; };

  function reset() {
    pitchNo = 0; total = 0; longest = 0; state = 'ready'; bat = { y: 255, sw: -1, swung: false }; ball = null; fl = null; trail = []; overT = 0; hrFlash = 0;
    el('bbbest').textContent = save.baseBest || 0; hud();
    el('bbstatus').textContent = 'Move the mouse up and down to aim the bat. Click or press Space to swing!';
    hideName('baseball'); renderLB('baseball');
  }

  function nextPitch() {
    state = 'windup'; wT = 0; bat.sw = -1; bat.swung = false; ball = null; fl = null; trail = []; camX = 0;
    el('bbstatus').textContent = 'Pitch ' + (pitchNo + 1) + ' of ' + PITCHES + '... get ready!';
  }

  function throwBall() {
    const k = Math.random(), kind = k < 0.5 ? 'fast' : k < 0.8 ? 'curve' : 'change', ramp = 1 + pitchNo * 0.035;
    const speed = (kind === 'fast' ? rnd(480, 540) : kind === 'curve' ? rnd(370, 420) : rnd(300, 340)) * ramp;
    const yt = rnd(232, 288) - (kind === 'curve' ? 45 : 0);
    ball = { p: 0, kind, speed, dur: (MOUND - PLATE) / speed, y0: kind === 'curve' ? 205 : 240, yt, x: MOUND, y: 240, contact: false };
    el('bbstatus').textContent = (kind === 'fast' ? 'Fastball' : kind === 'curve' ? 'Curveball' : 'Changeup') + ' - ' + Math.round(speed * 0.19) + ' mph!';
  }

  function ballY(b, p) { const q = Math.min(p, 1.2), y = b.y0 + (b.yt - b.y0) * q; return b.kind === 'curve' ? y + 45 * q * q : b.kind === 'change' ? y + Math.sin(q * 7) * 5 : y; }

  function swing() {
    if (state === 'ready') { nextPitch(); return; }
    if (state === 'over') { if (overT > 0.4) reset(); return; }
    if (state === 'pitch' && !bat.swung) { bat.swung = true; bat.sw = 0; }

  }

  function finishPitch(text, sub, dist, bonus) {
    state = 'result'; resT = 1.6; resText = text; resSub = sub;
    const gain = Math.round(dist) + (bonus || 0); total += gain; if (dist > longest) longest = Math.round(dist); pitchNo++; hud();
    el('bbstatus').textContent = text + (sub ? ' ' + sub : '');
  }

  function contact(q, dy) {
    ball.contact = true;
    const mph = 48 + 62 * Math.pow(q, 0.8) + ball.speed * 0.015, ang = Math.max(-6, Math.min(62, 18 + dy * 0.95)), r = ang * Math.PI / 180, v = mph * 1.4667;
    fl = { x: 0, z: 3.5, vx: v * Math.cos(r), vz: v * Math.sin(r), landed: false, passed: false, hr: false, t: 0, mph: Math.round(mph), ang: Math.round(ang) };
    state = 'flight'; trail = []; el('bbstatus').textContent = 'CRACK! ' + fl.mph + ' mph, ' + fl.ang + '° launch angle...';
  }

  function stepFlight(h) {
    const s = Math.hypot(fl.vx, fl.vz);
    fl.vx += -K * s * fl.vx * h; fl.vz += (-32.2 - K * s * fl.vz) * h; fl.x += fl.vx * h; fl.z += fl.vz * h;
    if (fl.x >= FENCE && !fl.passed) { fl.passed = true; if (fl.z > FENCEH) fl.hr = true; else { fl.x = FENCE; fl.vx = -Math.abs(fl.vx) * 0.25; } }
    if (fl.z <= 0) {
      fl.z = 0; fl.landed = true;
      if (fl.vz < -12) { fl.vz = -fl.vz * 0.35; fl.vx *= 0.75; } else { fl.vz = 0; fl.vx *= Math.max(0, 1 - 1.5 * h); }
    }
  }

  function label(d, hr) {
    if (hr) return 'HOME RUN!';
    return d < 40 ? 'Weak dribbler' : d < 110 ? 'Little grounder' : d < 200 ? 'Base hit!' : d < 290 ? 'Deep fly ball!' : d < 340 ? 'Off the wall!' : 'Crushed it!';
  }

  function update(dt) {
    t += dt; hrFlash = Math.max(0, hrFlash - dt);
    const mv = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0); if (mv) bat.y = Math.max(190, Math.min(322, bat.y + mv * 220 * dt));
    if (state === 'over') { overT += dt; return; }
    if (bat.sw >= 0) { bat.sw += dt; if (bat.sw > 0.34) bat.sw = -1; }
    if (state === 'windup') { wT += dt; if (wT >= 1.0) { throwBall(); state = 'pitch'; } }
    else if (state === 'pitch') {
      ball.p += dt / ball.dur; ball.x = MOUND + (PLATE - MOUND) * ball.p; ball.y = ballY(ball, ball.p); trail.push({ x: ball.x, y: ball.y }); if (trail.length > 6) trail.shift();
      if (bat.sw >= 0.04 && bat.sw <= 0.2 && !ball.contact) {
        const dx = Math.abs(ball.x - PLATE), dy = bat.y - ball.y;
        if (dx < 42 && Math.abs(dy) < 32) {
          const q = 0.65 * (1 - dx / 42) + 0.35 * (1 - Math.abs(dy) / 32);
          if (q < 0.14) { ball.contact = true; finishPitch('Foul ball!', 'Just a tick, no distance.', 0); return; }
          contact(q, dy); return;
        }
      }
      if (ball.x < 40) finishPitch(bat.swung ? 'Swing and a miss!' : 'Strike! You took it.', '', 0);
    } else if (state === 'flight') {
      fl.t += dt; const h = dt * 1.6 / 2; stepFlight(h); stepFlight(h);
      trail.push({ x: fl.x, z: fl.z }); if (trail.length > 14) trail.shift();
      if (fl.hr && !fl.hrDone) { fl.hrDone = true; hrFlash = 1.5; }
      if ((fl.landed && fl.z === 0 && Math.abs(fl.vx) < 3) || fl.t > 9) { const d = Math.max(0, fl.x); finishPitch(label(d, fl.hr), Math.round(d) + ' ft' + (fl.hr ? ' (+50 bonus)' : ''), d, fl.hr ? 50 : 0); }
    } else if (state === 'result') {
      resT -= dt;
      if (resT <= 0) {
        if (pitchNo >= PITCHES) end(); else nextPitch();
      }
    }
    const targetCam = state === 'flight' || (state === 'result' && fl) ? Math.max(0, fl.x * S - 230) : 0; camX += (targetCam - camX) * Math.min(1, dt * 8);
  }

  function end() {
    state = 'over'; overT = 0;
    const xp = Math.floor(total / 200);
    if (total > (save.baseBest || 0)) { save.baseBest = total; el('bbbest').textContent = total; }
    persist(); if (xp) addXP(xp);
    el('bbstatus').textContent = 'Game over! You hit a total of ' + total + ' feet' + (xp ? ' (+' + xp + ' XP)' : '') + '. Press Space to play again.';
    if (total > 0) askName('baseball', total);
  }

  // ---------- drawing ----------
  function drawBatter() {
    const x = 98, hx = 106, hy = bat.y;
    const jc = look.jersey, hc = lum(jc) < 0.6 ? jc : '#1e3a8a', tc = lum(jc) < 0.55 ? '#fff' : '#111';
    ctx.fillStyle = '#e8e8e8'; ctx.fillRect(x - 9, GROUND - 52, 8, 52); ctx.fillRect(x + 3, GROUND - 52, 8, 52); // pants
    ctx.fillStyle = jc; ctx.fillRect(x - 12, GROUND - 100, 28, 52); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1; ctx.strokeRect(x - 12, GROUND - 100, 28, 52); // jersey
    ctx.fillStyle = tc; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = 'bold 7px system-ui'; ctx.fillText((look.team || '').slice(0, 10), x + 2, GROUND - 92); ctx.font = 'bold 21px system-ui'; ctx.fillText(String(look.num), x + 2, GROUND - 72); ctx.textBaseline = 'alphabetic'; // team name and number
    ctx.fillStyle = '#e0ac69'; ctx.beginPath(); ctx.arc(x + 2, GROUND - 112, 11, 0, 7); ctx.fill();               // head
    ctx.fillStyle = hc; ctx.beginPath(); ctx.arc(x + 2, GROUND - 116, 12, Math.PI, 0); ctx.fill(); ctx.fillRect(x + 2, GROUND - 118, 16, 4); // helmet
    ctx.strokeStyle = '#e0ac69'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x + 8, GROUND - 90); ctx.lineTo(hx, hy); ctx.stroke(); // arms
    const a = bat.sw < 0 ? -1.75 + Math.sin(t * 6) * 0.03 : -1.75 + Math.min(1, bat.sw / 0.2) * 2.05; // swing from up-and-back to out front
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(a);
    ctx.strokeStyle = '#d7a45b'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(80, 0); ctx.stroke();
    ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(48, 0); ctx.lineTo(80, 0); ctx.stroke(); ctx.lineCap = 'butt'; ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,.12)'; if (state === 'pitch' || state === 'windup') { ctx.fillRect(PLATE - 42, bat.y - 3, 84, 6); }
  }
  function drawPitcher() {
    const x = MOUND, throwing = state === 'pitch' && ball && ball.p < 0.12, arm = state === 'windup' ? -2.4 + (wT / 1.0) * 0.4 + Math.sin(wT * 5) * 0.1 : throwing ? 1.4 : 0.3;
    ctx.fillStyle = '#7a5230'; ctx.beginPath(); ctx.ellipse(x, GROUND, 52, 10, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#7a1020'; ctx.fillRect(x - 9, GROUND - 52, 8, 52); ctx.fillRect(x + 3, GROUND - 52, 8, 52);
    ctx.fillStyle = '#e53935'; ctx.fillRect(x - 13, GROUND - 102, 28, 52);
    ctx.fillStyle = '#e0ac69'; ctx.beginPath(); ctx.arc(x + 1, GROUND - 114, 11, 0, 7); ctx.fill(); ctx.fillStyle = '#7a1020'; ctx.beginPath(); ctx.arc(x + 1, GROUND - 118, 12, Math.PI, 0); ctx.fill(); ctx.fillRect(x - 17, GROUND - 119, 12, 4);
    ctx.save(); ctx.translate(x, GROUND - 92); ctx.rotate(arm); ctx.strokeStyle = '#e0ac69'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-34, 0); ctx.stroke(); ctx.restore();
    if (state === 'windup' && wT > 0.15) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 36 * Math.cos(arm), GROUND - 92 - 36 * Math.sin(arm) * -1, 5, 0, 7); ctx.fill(); }
  }
  function drawBallAt(x, y, r) { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#c33'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x - r * 0.9, y, r * 0.8, -0.9, 0.9); ctx.arc(x + r * 0.9, y, r * 0.8, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke(); }

  function drawField() {
    const g = ctx.createLinearGradient(0, 0, 0, GROUND); g.addColorStop(0, '#5aa9f0'); g.addColorStop(1, '#bfe3ff'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // the stands
    ctx.fillStyle = '#5f6b7a'; ctx.fillRect(0, 150, W, 120);
    for (let i = 0; i < 70; i++) { ctx.fillStyle = ['#e53935', '#fdd835', '#42a5f5', '#fff', '#66bb6a'][i % 5]; ctx.fillRect((i * 37) % W, 160 + ((i * 53) % 100), 6, 6); }
    ctx.fillStyle = '#2e7d32'; ctx.fillRect(0, 262, W, 80); ctx.fillStyle = '#388e3c'; for (let x = 0; x < W; x += 80) ctx.fillRect(x, 262, 40, 80);
    ctx.fillStyle = '#c68a4a'; ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(PLATE - 14, GROUND + 3); ctx.lineTo(PLATE + 14, GROUND + 3); ctx.lineTo(PLATE + 14, GROUND + 9); ctx.lineTo(PLATE, GROUND + 15); ctx.lineTo(PLATE - 14, GROUND + 9); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(PLATE - 30, 215, 60, 80); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.5; ctx.strokeRect(PLATE - 30, 215, 60, 80);
  }

  function drawFlight() {
    const gy = 350, sx = ft => ft * S - camX + 40;
    const g = ctx.createLinearGradient(0, 0, 0, gy); g.addColorStop(0, '#4f9be8'); g.addColorStop(1, '#cfe9ff'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#8fa4bd'; ctx.beginPath(); ctx.moveTo(0, gy - 60); for (let x = 0; x <= W; x += 40) ctx.lineTo(x, gy - 70 - ((x + camX * 0.3) % 120) * 0.2); ctx.lineTo(W, gy); ctx.lineTo(0, gy); ctx.fill();
    ctx.fillStyle = '#2e7d32'; ctx.fillRect(0, gy, W, H - gy); ctx.fillStyle = '#388e3c'; for (let f = -100; f < 1400; f += 50) if ((f / 50) % 2 === 0) ctx.fillRect(sx(f), gy, 50 * S, H - gy);
    ctx.fillStyle = '#c68a4a'; ctx.fillRect(0, gy, Math.max(0, sx(90)), H - gy);
    for (let f = 0; f <= 700; f += 100) { const x = sx(f); if (x > -40 && x < W + 40) { ctx.fillStyle = '#fff'; ctx.fillRect(x - 1, gy, 2, 14); ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText(f + ' ft', x, gy + 28); } }
    // outfield fence
    const fx = sx(FENCE); ctx.fillStyle = '#1b5e20'; ctx.fillRect(fx, gy - FENCEH * S - 4, 12, FENCEH * S + 4); ctx.fillStyle = '#ffd54f'; ctx.fillRect(fx, gy - FENCEH * S - 4, 12, 4);
    ctx.font = 'bold 11px system-ui'; ctx.fillStyle = '#fff'; ctx.fillText('FENCE', fx + 6, gy - FENCEH * S - 10);
    // ball and its shadow
    trail.forEach((q, i) => { ctx.globalAlpha = i / trail.length * 0.5; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx(q.x), gy - q.z * S, 3, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(sx(fl.x), gy + 4, Math.max(2, 7 - fl.z / 20), 3, 0, 0, 7); ctx.fill();
    drawBallAt(sx(fl.x), gy - fl.z * S, 6);
    ctx.textAlign = 'center'; ctx.font = 'bold 26px system-ui'; ctx.lineWidth = 5; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff'; const dtxt = Math.round(Math.max(0, fl.x)) + ' ft'; ctx.strokeText(dtxt, W / 2, 50); ctx.fillText(dtxt, W / 2, 50);
  }

  function draw() {
    if ((state === 'flight' || state === 'result') && fl) drawFlight();
    else {
      drawField(); drawPitcher(); drawBatter();
      if (ball && state === 'pitch') { trail.forEach((q, i) => { ctx.globalAlpha = i / trail.length * 0.4; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q.x, q.y, 5, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1; drawBallAt(ball.x, ball.y, 7); }
    }
    ctx.textAlign = 'left'; ctx.font = 'bold 20px system-ui'; ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff'; ctx.strokeText('Total ' + total + ' ft', 12, 28); ctx.fillText('Total ' + total + ' ft', 12, 28);
    ctx.font = 'bold 13px system-ui'; ctx.lineWidth = 3; ctx.textAlign = 'left'; ctx.strokeText((look.team || 'MY TEAM') + ' #' + look.num, 12, 46); ctx.fillText((look.team || 'MY TEAM') + ' #' + look.num, 12, 46); ctx.font = 'bold 20px system-ui'; ctx.lineWidth = 4;
    ctx.textAlign = 'right'; ctx.strokeText('⚾ ' + Math.max(0, PITCHES - pitchNo), W - 12, 28); ctx.fillText('⚾ ' + Math.max(0, PITCHES - pitchNo), W - 12, 28);
    ctx.textAlign = 'center';
    if (state === 'result') { ctx.font = 'bold 42px system-ui'; ctx.lineWidth = 7; ctx.strokeStyle = '#000'; ctx.fillStyle = fl && fl.hr ? '#ffd54f' : '#fff'; ctx.strokeText(resText, W / 2, 140); ctx.fillText(resText, W / 2, 140); if (resSub) { ctx.font = 'bold 22px system-ui'; ctx.lineWidth = 5; ctx.strokeText(resSub, W / 2, 175); ctx.fillText(resSub, W / 2, 175); } }
    if (hrFlash > 0) { ctx.fillStyle = 'rgba(255,215,0,' + Math.min(0.35, hrFlash * 0.3) + ')'; ctx.fillRect(0, 0, W, H); }
    if (state === 'ready') { ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 90, W, 120); ctx.fillStyle = '#fff'; ctx.font = 'bold 32px system-ui'; ctx.fillText('HOME RUN DERBY', W / 2, 134); ctx.font = '16px system-ui'; ctx.fillText('Aim the bat with the mouse, then click or press Space to swing.', W / 2, 166); ctx.fillText('Click or press Space to start!', W / 2, 190); }
    if (state === 'over') { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 90, W, 130); ctx.fillStyle = '#fff'; ctx.font = 'bold 32px system-ui'; ctx.fillText('GAME OVER', W / 2, 134); ctx.font = '18px system-ui'; ctx.fillText('Total ' + total + ' ft · Longest hit ' + longest + ' ft', W / 2, 166); ctx.fillText('Press Space to play again', W / 2, 192); }
  }

  function loop(now) {
    if (!open) return;
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    update(dt); draw(); raf = requestAnimationFrame(loop);
  }

  const posY = q => { const r = cv.getBoundingClientRect(); return Math.max(190, Math.min(322, (q.clientY - r.top) / r.height * H)); };
  cv.addEventListener('mousemove', e => { bat.y = posY(e); });
  cv.addEventListener('mousedown', e => { e.preventDefault(); bat.y = posY(e); swing(); });
  cv.addEventListener('touchstart', e => { e.preventDefault(); bat.y = posY(e.touches[0]); swing(); }, { passive: false });
  cv.addEventListener('touchmove', e => { e.preventDefault(); bat.y = posY(e.touches[0]); }, { passive: false });
  const used = ['arrowup', 'arrowdown', 'w', 's', ' '];
  document.addEventListener('keydown', e => {
    if (!open || el('baseball').hidden) return;
    const k = e.key.toLowerCase();
    if (!used.includes(k)) return;
    e.preventDefault();
    if (k === ' ') { if (!e.repeat) swing(); } else keys[k] = true;
  });
  document.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
})();
