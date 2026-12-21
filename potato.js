'use strict';
// ---------- Potato Merge: drop potatoes, matching pairs merge into bigger kinds ----------
(function () {
  const W = 400, H = 560, LINE = 100, G = 900;
  const PL = 34, PR = W - 34, FLOOR = H - 18, RIM = 64; // inside edges of the pot
  const TYPES = [
    { n: 'Tater Tot', c: '#e0b36a' }, { n: 'Fingerling', c: '#d29a62' }, { n: 'Red Potato', c: '#d9534f' },
    { n: 'Yukon Gold', c: '#f2d16b' }, { n: 'Russet', c: '#a8764a' }, { n: 'Purple Potato', c: '#8e5bb5' },
    { n: 'Sweet Potato', c: '#f08a3c' }, { n: 'Giant Spud', c: '#b98b5e' }, { n: 'Golden Mega Potato', c: '#ffd23e' },
    { n: 'Loaded Baked Potato', c: '#c18a4a' }
  ];
  const rad = lv => 14 * Math.pow(1.22, lv);
  const cv = document.getElementById('pcanvas'), ctx = cv.getContext('2d');
  const el = id => document.getElementById(id);
  let ps, score, biggest, state = 'play', dropX = W / 2, nextLv, cool, overT = 0, danger, raf, last, open = false, uid = 0, rings = [];

  // legend of the merge chain
  el('plegend').innerHTML = TYPES.map((t, i) => '<span><i style="width:' + (8 + i * 2.2) + 'px;height:' + (8 + i * 2.2) + 'px;background:' + t.c + '"></i>' + (i + 1) + '. ' + t.n + '</span>').join('');

  document.querySelector('[data-game="potato"]').onclick = () => { el('hub').hidden = true; el('potato').hidden = false; open = true; reset(); last = performance.now(); raf = requestAnimationFrame(loop); };
  el('pback').onclick = () => { open = false; cancelAnimationFrame(raf); el('potato').hidden = true; el('hub').hidden = false; };

  const rollNext = () => { const r = Math.random(); return r < 0.4 ? 0 : r < 0.72 ? 1 : r < 0.92 ? 2 : 3; };
  function reset() {
    ps = []; score = 0; biggest = 0; state = 'play'; cool = 0.3; danger = 0; overT = 0; rings = []; nextLv = rollNext();
    el('pscore').textContent = 0; el('pbest').textContent = save.potatoBest || 0; el('pbig').textContent = TYPES[0].n;
    el('pstatus').textContent = 'Move the mouse and click to drop a potato';
    hideName('potato'); renderLB('potato');
  }

  function drop() {
    if (state === 'over') { if (overT > 0.6) reset(); return; }
    if (cool > 0) return;
    const r = rad(nextLv), x = Math.max(PL + r, Math.min(PR - r, dropX));
    ps.push({ id: uid++, x, y: 38, vx: 0, vy: 0, lv: nextLv, r, age: 0, over: 0 });
    nextLv = rollNext(); cool = 0.5;
  }

  function merge(a, b) {
    a.dead = b.dead = true;
    if (a.lv === TYPES.length - 1) { score += 2000; rings.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, t: 0.5 }); el('pstatus').textContent = '🧈 Two Loaded Baked Potatoes vanished into a delicious feast! +2000'; return null; }
    const lv = a.lv + 1, r = rad(lv);
    score += Math.pow(2, lv + 1);
    if (lv > biggest) { biggest = lv; el('pbig').textContent = TYPES[lv].n; el('pstatus').textContent = 'New potato unlocked: ' + TYPES[lv].n + '!'; }
    rings.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, t: 0.3 });
    return { id: uid++, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2, lv, r, age: 0, over: 0 };
  }

  function physics(dt) {
    const n = 4, sdt = dt / n;
    for (let s = 0; s < n; s++) {
      for (const p of ps) {
        p.vy += G * sdt; p.x += p.vx * sdt; p.y += p.vy * sdt; p.vx *= 0.9995;
        if (p.x - p.r < PL) { p.x = PL + p.r; p.vx = Math.abs(p.vx) * 0.3; }
        if (p.x + p.r > PR) { p.x = PR - p.r; p.vx = -Math.abs(p.vx) * 0.3; }
        if (p.y + p.r > FLOOR) { p.y = FLOOR - p.r; p.vy = -Math.abs(p.vy) * 0.15; p.vx *= 0.985; }
      }
      const born = [];
      for (let it = 0; it < 2; it++) for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], b = ps[j]; if (a.dead || b.dead) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, min = a.r + b.r;
        if (d >= min) continue;
        if (a.lv === b.lv) { const m = merge(a, b); if (m) born.push(m); continue; }
        const nx = dx / d, ny = dy / d, ma = a.r * a.r, mb = b.r * b.r, over = min - d;
        a.x -= nx * over * mb / (ma + mb); a.y -= ny * over * mb / (ma + mb);
        b.x += nx * over * ma / (ma + mb); b.y += ny * over * ma / (ma + mb);
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel > 0) { const j2 = 1.1 * rel / (1 / ma + 1 / mb); a.vx -= j2 / ma * nx; a.vy -= j2 / ma * ny; b.vx += j2 / mb * nx; b.vy += j2 / mb * ny; }
      }
      if (born.length) { ps = ps.filter(p => !p.dead).concat(born); } else ps = ps.filter(p => !p.dead);
    }
  }

  function update(dt) {
    cool = Math.max(0, cool - dt);
    rings.forEach(r => r.t -= dt); rings = rings.filter(r => r.t > 0);
    if (state === 'over') { overT += dt; return; }
    for (const p of ps) p.age += dt;
    physics(dt);
    el('pscore').textContent = score;
    // game over: a settled potato stays above the line for too long
    let worst = 0;
    for (const p of ps) { if (p.age > 1.2 && p.y - p.r < LINE) { p.over += dt; worst = Math.max(worst, p.over); } else p.over = 0; }
    danger = worst;
    if (worst > 2) end();
  }

  function end() {
    state = 'over'; overT = 0;
    const xp = Math.floor(score / 250);
    if (score > (save.potatoBest || 0)) { save.potatoBest = score; el('pbest').textContent = score; }
    persist(); if (xp) addXP(xp);
    el('pstatus').textContent = 'Game over! Score ' + score + (xp ? ' (+' + xp + ' XP)' : '') + '. Click or press Space to play again.';
    if (score > 0) askName('potato', score);
  }

  // ----- potato drawing: lumpy, oval, skin texture and little dimple "eyes" (no cartoon faces) -----
  const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const tone = (h, amt) => { const c = hexRGB(h).map(v => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))); return 'rgb(' + c.join(',') + ')'; };
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const SHAPE = { 0: { ax: 0.95, ay: 0.8, bump: 0.03 }, 1: { ax: 1.05, ay: 0.66 }, 6: { ax: 1.08, ay: 0.76, taper: 0.55 }, 7: { ax: 1.05, ay: 0.9, bump: 0.02 }, 9: { ax: 1.05, ay: 0.88 } };

  function spud(x, y, r, lv, id) {
    const t = TYPES[lv], sh = Object.assign({ ax: 1.02, ay: 0.86, taper: 0, bump: 0.012 }, SHAPE[lv] || {});
    const rand = rng((id || lv + 1) * 7919 + lv * 131 + 1), ph = [rand() * 6.28, rand() * 6.28, rand() * 6.28], rot = (id ? rand() * 6.28 : -0.35);
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    const path = () => {
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const th = i / 72 * Math.PI * 2, k = 1 + 0.05 * Math.sin(2 * th + ph[0]) + 0.04 * Math.sin(3 * th + ph[1]) + 0.025 * Math.sin(5 * th + ph[2]) + sh.bump * Math.sin(11 * th + ph[0]);
        const px = Math.cos(th) * sh.ax * r * k, py = Math.sin(th) * sh.ay * r * k * (1 - sh.taper * Math.pow(Math.max(0, Math.cos(th)), 2));
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.closePath();
    };
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.1);
    g.addColorStop(0, tone(t.c, 0.35)); g.addColorStop(0.55, t.c); g.addColorStop(1, tone(t.c, -0.3));
    path(); ctx.fillStyle = g; ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = tone(t.c, -0.5); ctx.lineWidth = 2; ctx.stroke();
    ctx.save(); path(); ctx.clip();
    // skin texture: tiny dark and light dots (more of them on the crispy tater tot)
    const dots = lv === 0 ? 40 : 14;
    for (let i = 0; i < dots; i++) {
      const ang = rand() * 6.28, d = Math.sqrt(rand()) * 0.85, px = Math.cos(ang) * d * r * sh.ax, py = Math.sin(ang) * d * r * sh.ay, s = r * (0.025 + rand() * 0.04);
      ctx.fillStyle = (lv === 0 && i % 3 === 0) ? tone(t.c, 0.35) : tone(t.c, -0.35); ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.ellipse(px, py, s * 1.3, s, rand() * 3, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (lv === 6) { // sweet potato: long streaks
      ctx.strokeStyle = tone(t.c, -0.3); ctx.globalAlpha = 0.45; ctx.lineWidth = Math.max(1, r * 0.04);
      [-0.28, 0, 0.28].forEach(o => { ctx.beginPath(); ctx.moveTo(-r * 0.9, o * r); ctx.quadraticCurveTo(0, (o + 0.06) * r, r * 0.9, o * r * 0.4); ctx.stroke(); });
      ctx.globalAlpha = 1;
    }
    if (lv === 8) { ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.35, r * 0.3, r * 0.12, -0.7, 0, 7); ctx.fill(); }
    ctx.restore();
    // potato "eyes": small dark dimples with a little brow
    const eyes = 0; // the cute face below replaces the dimple eyes
    for (let i = 0; i < eyes; i++) {
      const ang = rand() * 6.28, d = 0.3 + rand() * 0.35, ex = Math.cos(ang) * d * r * sh.ax, ey = Math.sin(ang) * d * r * sh.ay, s = Math.max(1.5, r * 0.06);
      ctx.fillStyle = tone(t.c, -0.55); ctx.beginPath(); ctx.ellipse(ex, ey, s * 1.2, s, ang, 0, 7); ctx.fill();
      ctx.strokeStyle = tone(t.c, 0.3); ctx.lineWidth = Math.max(1, s * 0.5); ctx.beginPath(); ctx.arc(ex, ey - s * 0.6, s * 1.5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    }
    ctx.restore();
    if (lv === TYPES.length - 1) toppings(x, y, r);
    face(x, y, r, lv);
  }

  // the Loaded Baked Potato: fluffy split top, melted cheese, sour cream, bacon bits, chives and butter
  function toppings(x, y, r) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#fff3c4'; ctx.strokeStyle = '#e3cf8a'; ctx.lineWidth = Math.max(1.5, r * 0.025);
    ctx.beginPath(); ctx.ellipse(0, -r * 0.5, r * 0.7, r * 0.3, 0, 0, 7); ctx.fill(); ctx.stroke(); // fluffy open top
    [-0.45, -0.15, 0.2, 0.5].forEach((o, i) => { ctx.beginPath(); ctx.arc(o * r, -r * (0.7 + (i % 2) * 0.04), r * 0.15, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#ffb300'; // melted cheese with drips
    ctx.beginPath(); ctx.ellipse(0, -r * 0.52, r * 0.52, r * 0.2, 0, 0, 7); ctx.fill();
    [[-0.4, 0.28], [-0.12, 0.34], [0.22, 0.26], [0.42, 0.22]].forEach(([dx, h]) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(dx * r - r * 0.06, -r * 0.5, r * 0.12, r * h, r * 0.06) : ctx.rect(dx * r - r * 0.06, -r * 0.5, r * 0.12, r * h); ctx.fill(); });
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#ddd'; // sour cream dollop with a peak
    ctx.beginPath(); ctx.arc(-r * 0.1, -r * 0.64, r * 0.17, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.74); ctx.quadraticCurveTo(-r * 0.1, -r * 0.95, -r * 0.02, -r * 0.74); ctx.fill();
    ctx.fillStyle = '#ffe066'; ctx.fillRect(r * 0.2, -r * 0.62, r * 0.17, r * 0.12); // butter pat
    ctx.fillStyle = '#b3392f'; [[-0.4, -0.52], [0.05, -0.46], [0.34, -0.45], [-0.2, -0.4], [0.5, -0.55]].forEach(([bx, by]) => ctx.fillRect(bx * r, by * r, r * 0.09, r * 0.05)); // bacon bits
    ctx.strokeStyle = '#43a047'; ctx.lineWidth = Math.max(1.5, r * 0.035); ctx.lineCap = 'round'; // chives
    [[-0.3, -0.62], [0.12, -0.7], [0.45, -0.6], [-0.5, -0.5], [0.3, -0.38]].forEach(([cx, cy], i) => { ctx.beginPath(); ctx.moveTo(cx * r, cy * r); ctx.lineTo(cx * r + r * 0.1 * (i % 2 ? 1 : -1), cy * r + r * 0.04); ctx.stroke(); });
    ctx.restore();
  }

  // cute face, always drawn upright; the expression gets happier for bigger potatoes
  function face(x, y, r, lv) {
    ctx.save(); ctx.translate(x, y + r * (lv === 9 ? 0.2 : 0.04));
    const ex = r * 0.3, ey = -r * 0.1, es = Math.max(1.8, r * 0.13), lw = Math.max(1.4, r * 0.06);
    ctx.fillStyle = 'rgba(255,105,140,.5)'; // blush
    ctx.beginPath(); ctx.ellipse(-r * 0.52, r * 0.2, r * 0.13, r * 0.08, 0, 0, 7); ctx.ellipse(r * 0.52, r * 0.2, r * 0.13, r * 0.08, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#2a1608'; ctx.fillStyle = '#2a1608'; ctx.lineWidth = lw; ctx.lineCap = 'round';
    if (lv === 6) { // sleepy happy eyes ^ ^
      [-1, 1].forEach(s => { ctx.beginPath(); ctx.arc(s * ex, ey + es * 0.5, es * 1.1, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); });
    } else {
      [-1, 1].forEach(s => {
        ctx.beginPath(); ctx.ellipse(s * ex, ey, es * (lv === 9 ? 1.25 : 1), es * 1.25 * (lv === 9 ? 1.2 : 1), 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * ex + es * 0.35, ey - es * 0.4, es * 0.42, 0, 7); ctx.fill();
        if (lv >= 8) { ctx.beginPath(); ctx.arc(s * ex - es * 0.35, ey + es * 0.35, es * 0.22, 0, 7); ctx.fill(); }
        ctx.fillStyle = '#2a1608';
      });
    }
    const my = r * 0.22;
    if (lv >= 3 && lv !== 6) { // open happy mouth
      ctx.beginPath(); ctx.arc(0, my - r * 0.06, r * (lv >= 7 ? 0.2 : 0.15), 0, Math.PI); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff7a93'; ctx.beginPath(); ctx.arc(0, my - r * 0.06 + r * 0.1, r * 0.08, Math.PI, 0); ctx.fill(); // tongue
    } else { // small smile
      ctx.beginPath(); ctx.arc(0, my - r * 0.08, r * 0.13, 0.25, Math.PI - 0.25); ctx.stroke();
    }
    ctx.restore();
  }

  function potWalls() { // steel pot: walls, bottom, rim, handles and a little steam
    const sg = ctx.createLinearGradient(0, 0, W, 0);
    sg.addColorStop(0, '#5d6470'); sg.addColorStop(0.08, '#aab3c2'); sg.addColorStop(0.18, '#6b7280'); sg.addColorStop(0.82, '#6b7280'); sg.addColorStop(0.92, '#aab3c2'); sg.addColorStop(1, '#5d6470');
    ctx.fillStyle = sg; ctx.fillRect(PL - 16, RIM, 16, H - RIM); ctx.fillRect(PR, RIM, 16, H - RIM); ctx.fillRect(PL - 16, FLOOR, PR - PL + 32, H - FLOOR);
    ctx.strokeStyle = '#2d2f36'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(PL - 16, 125, 15, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(PR + 16, 125, 15, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#cfd6e2'; ctx.strokeStyle = '#7b8391'; ctx.lineWidth = 2;
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(PL - 22, RIM - 7, PR - PL + 44, 14, 6); else ctx.rect(PL - 22, RIM - 7, PR - PL + 44, 14); ctx.fill(); ctx.stroke();
    const now = performance.now();
    for (let i = 0; i < 5; i++) { // steam
      const k = ((now / 25 + i * 45) % 60) / 60, sx = PL + 45 + i * 62 + Math.sin(now / 700 + i) * 8;
      ctx.fillStyle = 'rgba(255,255,255,' + (0.14 * (1 - k)) + ')'; ctx.beginPath(); ctx.arc(sx, RIM - 14 - k * 40, 9 + k * 8, 0, 7); ctx.fill();
    }
  }

  function draw() {
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#3b2a1d'); bg.addColorStop(1, '#241810');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); // kitchen background
    const inside = ctx.createLinearGradient(0, RIM, 0, FLOOR); inside.addColorStop(0, '#3c3f48'); inside.addColorStop(1, '#25272e');
    ctx.fillStyle = inside; ctx.fillRect(PL, RIM, PR - PL, FLOOR - RIM); // inside of the pot
    ctx.setLineDash([10, 8]); ctx.lineWidth = 2; ctx.strokeStyle = danger > 0 ? '#ff4a4a' : 'rgba(255,255,255,.35)';
    ctx.beginPath(); ctx.moveTo(PL, LINE); ctx.lineTo(PR, LINE); ctx.stroke(); ctx.setLineDash([]);
    ps.forEach(p => spud(p.x, p.y, p.r, p.lv, p.id));
    potWalls();
    rings.forEach(r => { ctx.strokeStyle = 'rgba(255,255,255,' + r.t * 2 + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(r.x, r.y, 20 + (0.5 - r.t) * 90, 0, 7); ctx.stroke(); });
    if (state === 'play') { // aiming potato and guide line
      const r = rad(nextLv), x = Math.max(PL + r, Math.min(PR - r, dropX));
      ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.moveTo(x, 38 + r); ctx.lineTo(x, FLOOR); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = cool > 0 ? 0.4 : 1; spud(x, 38, r, nextLv, 0); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'right'; ctx.fillText('Next:', W - 46, 22); spud(W - 24, 22, Math.min(rad(nextLv), 14), nextLv, 0);
    if (danger > 0) { ctx.fillStyle = '#ff6b6b'; ctx.textAlign = 'left'; ctx.fillText('DANGER! ' + Math.max(0, (2 - danger)).toFixed(1) + 's', 10, LINE - 8); }
    if (state === 'over') { ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, H / 2 - 50, W, 100); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = 'bold 30px system-ui'; ctx.fillText('GAME OVER', W / 2, H / 2 - 4); ctx.font = '16px system-ui'; ctx.fillText('Click or press Space to play again', W / 2, H / 2 + 26); }
  }

  function loop(now) {
    if (!open) return;
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    update(dt); draw(); raf = requestAnimationFrame(loop);
  }

  const xOf = e => { const b = cv.getBoundingClientRect(), s = e.touches ? e.touches[0] || e.changedTouches[0] : e; return (s.clientX - b.left) / b.width * W; };
  cv.addEventListener('mousemove', e => { dropX = xOf(e); });
  cv.addEventListener('mousedown', e => { dropX = xOf(e); drop(); });
  cv.addEventListener('touchstart', e => { e.preventDefault(); dropX = xOf(e); }, { passive: false });
  cv.addEventListener('touchmove', e => { e.preventDefault(); dropX = xOf(e); }, { passive: false });
  cv.addEventListener('touchend', e => { e.preventDefault(); dropX = xOf(e); drop(); }, { passive: false });
  document.addEventListener('keydown', e => {
    if (!open || el('potato').hidden) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); dropX = Math.max(0, dropX - 18); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); dropX = Math.min(W, dropX + 18); }
    else if (e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); if (!e.repeat) drop(); }
  });
})();
