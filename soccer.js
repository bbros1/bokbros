'use strict';
// ---------- Soccer Stars: 11v11 broadcast-camera match (leaderboard id 'soccer') ----------
(function () {
  const W = 800, H = 450, S = 0.58, WW = 1900, WH = 1120, L = 200, R = 1700, T = 190, B = 910, CX = 950, CY = 550, PL = R - L, GM = 70, GD = 42, GH = 46, PR = 12, BR = 6, REAL = 150, HALF = 75, G = 900;
  const cv = document.getElementById('sccanvas'), ctx = cv.getContext('2d');
  const el = id => document.getElementById(id);
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const turf = mk(WW, WH), stands = mk(WW, WH), vig = mk(W, H);
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dirOf = tm => (tm === 0 ? 1 : -1);
  const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
  const DIFF = [{ cpu: 0.88, err: 0.34, gk: 0.7, save: 0.5, tackle: 0.45, range: 330, mult: 1 }, { cpu: 1, err: 0.18, gk: 1, save: 0.68, tackle: 0.8, range: 400, mult: 1.5 }, { cpu: 1.08, err: 0.08, gk: 1.2, save: 0.82, tackle: 1.3, range: 470, mult: 2 }];
  const KIT = [{ shirt: '#1e6cff', trim: '#ffffff', shorts: '#f1f4ff', sock: '#1e6cff', name: 'YOU' }, { shirt: '#e63946', trim: '#ffffff', shorts: '#1c1c24', sock: '#e63946', name: 'CPU' }];
  const GK = ['#ffd60a', '#2fd27a'];
  const FORM = [['g', 0.02, 0.5], ['d', 0.17, 0.12], ['d', 0.17, 0.37], ['d', 0.17, 0.63], ['d', 0.17, 0.88], ['m', 0.32, 0.1], ['m', 0.32, 0.37], ['m', 0.32, 0.63], ['m', 0.32, 0.9], ['f', 0.45, 0.35], ['f', 0.45, 0.65]];
  const NUMS = [1, 2, 5, 4, 3, 7, 8, 6, 11, 9, 10], SKIN = ['#f1c9a0', '#d9a577', '#a9744f', '#7a4d32', '#f6d7b8'], HAIR = ['#1b130c', '#4a2f17', '#d9b45a', '#111', '#7a2a12', '#2a2a2a'];
  let P = [], tm = [[], []], me, ball, score = [0, 0], clock = REAL, state = 'menu', stT = 0, diff = 1, cam = { x: CX, y: CY }, zoom = 0.95, t = 0, parts = [], conf = [], msgs = [], slow = 1, shake = 0, flash = 0, crowdEx = 0, goalInfo = null, charging = false, charge = 0, stamina = 1, switchLock = 0, pending = null, aimX = 1, aimY = 0, raf, last, open = false, touchT = null, btn = {}, trail = [], chase = [[], []], shx = 0, shy = 0, htDone = false, netRip = [0, 0], artDone = false, mouseDown = false;
  const keys = {};

  document.querySelector('[data-game="soccer"]').onclick = () => { el('hub').hidden = true; el('soccer').hidden = false; open = true; if (!artDone) buildArt(); reset(); last = performance.now(); raf = requestAnimationFrame(loop); };
  el('scback').onclick = () => { open = false; cancelAnimationFrame(raf); el('soccer').hidden = true; el('hub').hidden = false; };
  [0, 1, 2].forEach(i => { el('scd' + i).onclick = e => { e.currentTarget.blur(); if (state === 'menu') { diff = i; [0, 1, 2].forEach(j => el('scd' + j).classList.toggle('on', j === i)); } }; });

  // ---------- sound ----------
  let ac = null;
  function snd(k) {
    try {
      if (!ac) { const C = typeof AudioContext !== 'undefined' ? AudioContext : webkitAudioContext; ac = new C(); } const n = ac.currentTime, g = ac.createGain(); g.connect(ac.destination);
      if (k === 'kick') { const o = ac.createOscillator(); o.frequency.setValueAtTime(170, n); o.frequency.exponentialRampToValueAtTime(55, n + 0.09); g.gain.setValueAtTime(0.3, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.1); o.connect(g); o.start(n); o.stop(n + 0.12); }
      else if (k === 'whistle') { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(2500, n); for (let i = 0; i < 12; i++) o.frequency.setValueAtTime(2500 + (i % 2) * 120, n + i * 0.04); g.gain.setValueAtTime(0.12, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.55); o.connect(g); o.start(n); o.stop(n + 0.6); }
      else if (k === 'roar') { const len = ac.sampleRate * 2.4, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = buf; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; g.gain.setValueAtTime(0.001, n); g.gain.linearRampToValueAtTime(0.2, n + 0.4); g.gain.exponentialRampToValueAtTime(0.001, n + 2.3); s.connect(f); f.connect(g); s.start(n); }
    } catch (e) { }
  }

  // ---------- stadium art (pre-rendered) ----------
  function buildArt() {
    artDone = true; let g = stands.getContext('2d');
    g.fillStyle = '#0a0c1a'; g.fillRect(0, 0, WW, WH);
    const pal = ['#e63946', '#ffd60a', '#1e6cff', '#f1faee', '#43d17a', '#ff8fab', '#ff9f1c', '#a78bfa', '#9aa4c4'];
    for (let y = 8; y < WH; y += 13) for (let x = 5 + ((y / 13) % 2) * 4; x < WW; x += 8) { g.fillStyle = pal[Math.floor(Math.random() * pal.length)]; g.globalAlpha = 0.5 + Math.random() * 0.45; g.beginPath(); g.ellipse(x, y + 3, 2.8, 5, 0, 0, 7); g.fill(); g.fillStyle = '#e8b98f'; g.globalAlpha = 0.95; g.beginPath(); g.ellipse(x, y - 3.5, 1.9, 3.2, 0, 0, 7); g.fill(); }
    g.globalAlpha = 1; let sh = g.createLinearGradient(0, 0, 0, 150); sh.addColorStop(0, 'rgba(5,6,18,.85)'); sh.addColorStop(1, 'rgba(5,6,18,0)'); g.fillStyle = sh; g.fillRect(0, 0, WW, 150); sh = g.createLinearGradient(0, WH, 0, 950); sh.addColorStop(0, 'rgba(5,6,18,.8)'); sh.addColorStop(1, 'rgba(5,6,18,0)'); g.fillStyle = sh; g.fillRect(0, 950, WW, 170);
    g = turf.getContext('2d');
    g.fillStyle = '#165a2b'; g.fillRect(100, 150, WW - 200, 800);
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#2e9a47' : '#27893e'; g.fillRect(100 + i * 100, 150, 100, 800); }
    for (let y = 150; y < 950; y += 40) { g.fillStyle = 'rgba(255,255,255,.025)'; g.fillRect(100, y, WW - 200, 20); }
    for (let i = 0; i < 3500; i++) { g.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '255,255,255' : '0,0,0') + ',' + (0.02 + Math.random() * 0.035) + ')'; g.fillRect(rnd(100, WW - 100), rnd(150, 950), 2 + Math.random() * 3, 1 + Math.random() * 2); }
    const lines = (lw, a) => {
      g.strokeStyle = 'rgba(255,255,255,' + a + ')'; g.lineWidth = lw; g.lineJoin = 'round'; g.strokeRect(L, T, PL, B - T); g.beginPath(); g.moveTo(CX, T); g.lineTo(CX, B); g.stroke(); g.beginPath(); g.arc(CX, CY, 95, 0, 7); g.stroke();
      g.strokeRect(L, CY - 180, 165, 360); g.strokeRect(R - 165, CY - 180, 165, 360); g.strokeRect(L, CY - 95, 55, 190); g.strokeRect(R - 55, CY - 95, 55, 190);
      g.beginPath(); g.arc(L + 110, CY, 90, -0.9, 0.9); g.stroke(); g.beginPath(); g.arc(R - 110, CY, 90, Math.PI - 0.9, Math.PI + 0.9); g.stroke();
      [[L, T, 0], [R, T, 1], [R, B, 2], [L, B, 3]].forEach(([x, y, k]) => { g.beginPath(); g.arc(x, y, 18, k * Math.PI / 2, k * Math.PI / 2 + Math.PI / 2); g.stroke(); });
    };
    lines(11, 0.1); lines(4.5, 0.92);
    g.fillStyle = '#fff'; [[CX, CY], [L + 110, CY], [R - 110, CY]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); });
    const ads = ['BOK BROS', 'TURBO COLA', 'MEGA PIZZA', 'NEON BANK', 'HYPER SHOES', 'POWER SNACKS', 'ARCADE LIVE', 'GOAL TV'], cols = ['#d62839', '#1b6cff', '#f4a300', '#0d9488', '#7c3aed', '#ef476f'];
    const board = (x, y, w, h, i) => { const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, cols[i % cols.length]); gr.addColorStop(1, '#101020'); g.fillStyle = gr; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1.5; g.strokeRect(x + .5, y + .5, w - 1, h - 1); g.fillStyle = '#fff'; g.font = 'bold 15px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ads[i % ads.length], x + w / 2, y + h / 2 + 1); };
    for (let i = 0; i < 15; i++) { board(100 + i * 113, 128, 111, 26, i); board(100 + i * 113, 946, 111, 26, i + 3); }
    g.globalCompositeOperation = 'lighter'; [[130, 160], [WW - 130, 160], [130, 940], [WW - 130, 940]].forEach(([x, y]) => { const gl = g.createRadialGradient(x, y, 0, x, y, 420); gl.addColorStop(0, 'rgba(255,250,220,.28)'); gl.addColorStop(1, 'rgba(255,250,220,0)'); g.fillStyle = gl; g.fillRect(x - 420, y - 420, 840, 840); }); g.globalCompositeOperation = 'source-over';
    const v = vig.getContext('2d'), vg = v.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 1.0); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); v.fillStyle = vg; v.fillRect(0, 0, W, H);
  }
  const sx = x => (x - cam.x) * zoom + W / 2 + shx, sy = (y, z) => (y - cam.y) * zoom * S + H / 2 - (z || 0) * zoom + shy;

  // ---------- teams ----------
  function makeTeams() {
    P = []; tm = [[], []];
    for (let team = 0; team < 2; team++) FORM.forEach((f, i) => { const p = { team, i, role: f[0], fx: f[1], fy: f[2], x: 0, y: 0, vx: 0, vy: 0, face: team === 0 ? 0 : Math.PI, run: Math.random() * 6, kick: 0, slide: 0, lunge: 0, tkDone: true, cd: 0, stun: 0, noBall: 0, think: rnd(0, 0.3), recv: 0, runTo: null, hold: 0, dive: 0, diveDir: 1, cel: 0, num: NUMS[i], skin: SKIN[Math.floor(Math.random() * SKIN.length)], hair: HAIR[Math.floor(Math.random() * HAIR.length)], sprint: 0 }; P.push(p); tm[team].push(p); });
    ball = { x: CX, y: CY, z: 0, vx: 0, vy: 0, vz: 0, rot: 0, owner: null, last: null, lastT: 0, prot: 0, setp: null, setT: 0, beat: false, roll: 0 };
  }
  const possTeam = () => ball.owner ? ball.owner.team : (ball.last && t - ball.lastT < 2.5 ? ball.last.team : -1);
  function homePos(p) {
    const d = dirOf(p.team), pr = d > 0 ? (ball.x - L) / PL : (R - ball.x) / PL, poss = possTeam();
    let frac = p.fx; if (p.role !== 'g') frac = clamp(p.fx + (pr - 0.5) * 0.55 + (poss === p.team ? 0.07 : -0.03), p.role === 'd' ? 0.07 : p.role === 'm' ? 0.14 : 0.28, p.role === 'd' ? 0.55 : p.role === 'm' ? 0.78 : 0.92);
    const x = d > 0 ? L + frac * PL : R - frac * PL, y = p.role === 'g' ? CY : clamp(T + p.fy * (B - T) + (ball.y - CY) * 0.28, T + 30, B - 30);
    return { x, y };
  }
  function placeKickoff(kt) {
    P.forEach(p => { const h = homePos(Object.assign({}, p, { fx: p.fx })); const d = dirOf(p.team); p.x = d > 0 ? Math.min(L + p.fx * PL, CX - 40) : Math.max(R - p.fx * PL, CX + 40); p.y = T + p.fy * (B - T); if (p.role === 'g') p.y = CY; p.vx = p.vy = 0; p.face = p.team === 0 ? 0 : Math.PI; p.stun = p.slide = p.lunge = p.recv = p.dive = p.hold = p.cel = 0; p.runTo = null; p.noBall = 0; });
    const k = tm[kt][9]; k.x = CX - dirOf(kt) * 16; k.y = CY; k.face = kt === 0 ? 0 : Math.PI; const k2 = tm[kt][10]; k2.x = CX - dirOf(kt) * 60; k2.y = CY + 90;
    Object.assign(ball, { x: CX, y: CY, z: 0, vx: 0, vy: 0, vz: 0, owner: k, last: k, lastT: t, prot: 99, setp: null, beat: false }); trail = []; charging = false; charge = 0; pending = null;
    me = kt === 0 ? k : tm[0][9];
  }
  function reset() {
    makeTeams(); score = [0, 0]; clock = REAL; htDone = false; state = 'menu'; stT = 0; parts = []; conf = []; msgs = []; slow = 1; shake = 0; flash = 0; crowdEx = 0; goalInfo = null; stamina = 1; netRip = [0, 0]; touchT = null;
    placeKickoff(0); cam = { x: CX, y: CY };
    el('scyou').textContent = 0; el('sccpu').textContent = 0; el('sctime').textContent = '0:00'; el('scbest').textContent = save.soccerBest || 0;
    el('scstatus').textContent = 'Pick a difficulty, then press Space or click the pitch to kick off!';
    hideName('soccer'); renderLB('soccer');
  }
  function startKickoff(kt) { placeKickoff(kt); state = 'kickoff'; stT = 1.8; snd('whistle'); say(kt === 0 ? 'KICK OFF - your ball!' : 'KICK OFF - CPU ball', '#fff'); el('scstatus').textContent = kt === 0 ? 'Your kick off! Pass it out (E)!' : 'CPU kicks off. Win the ball back!'; }
  const say = (s, c) => { msgs.push({ s, c: c || '#fff', life: 1.8 }); if (msgs.length > 3) msgs.shift(); };
  function burst(x, y, n, c, sp, z) { for (let i = 0; i < n; i++) parts.push({ x, y, z: z || 0, vx: rnd(-1, 1) * sp, vy: rnd(-1, 1) * sp * 0.6, vz: rnd(20, sp), life: rnd(0.25, 0.6), max: 0.6, c, s: rnd(1.5, 3.2) }); }

  // ---------- ball actions ----------
  function kickBall(p, dx, dy, v, vz) {
    const m = Math.hypot(dx, dy) || 1; ball.owner = null; ball.vx = dx / m * v; ball.vy = dy / m * v; ball.vz = vz || 0; if (vz) ball.z = 1; ball.last = p; ball.lastT = t; ball.beat = false; ball.roll = Math.random(); ball.setp = null; ball.prot = 0;
    p.noBall = 0.35; p.kick = 0.28; p.face = Math.atan2(dy, dx); snd('kick'); burst(ball.x, ball.y, 6, 'rgba(190,230,160,.85)', 80);
    if (v > 700) { shake = Math.max(shake, 0.18); }
  }
  function laneBlocked(p, q) {
    const dx = q.x - p.x, dy = q.y - p.y, l2 = dx * dx + dy * dy || 1;
    return tm[1 - p.team].some(o => { const u = ((o.x - p.x) * dx + (o.y - p.y) * dy) / l2; if (u < 0.1 || u > 0.95) return false; return Math.hypot(o.x - (p.x + dx * u), o.y - (p.y + dy * u)) < 24; });
  }
  function pickMate(p, ax, ay, type) {
    let best = null, bs = -9; const am = Math.hypot(ax, ay) || 1; ax /= am; ay /= am; const d = dirOf(p.team);
    tm[p.team].forEach(q => {
      if (q === p || q.role === 'g' || q.stun > 0) return; const dx = q.x - p.x, dy = q.y - p.y, dist = Math.hypot(dx, dy); if (dist < 50) return;
      if (dist > (type === 'lob' ? 1250 : type === 'through' ? 950 : 720)) return; if (type === 'lob' && dist < 220) return;
      const cos = (dx * ax + dy * ay) / dist; if (cos < 0.5) return; let s = cos * 2.2 - dist / 1500;
      if (type === 'through') s += d * dx / 900 + (q.role === 'f' ? 0.25 : 0); else if (type === 'ground' && laneBlocked(p, q)) s -= 0.7; else if (type === 'lob') s += dist / 2600;
      if (s > bs) { bs = s; best = q; }
    });
    return best;
  }
  function passTo(p, m, type) {
    let tx = m.x + m.vx * 0.35, ty = m.y + m.vy * 0.35; if (type === 'through') { tx = m.x + m.vx * 0.4 + dirOf(m.team) * 160; ty = m.y + m.vy * 0.3; } tx = clamp(tx, L + 20, R - 20); ty = clamp(ty, T + 15, B - 15);
    const dx = tx - p.x, dy = ty - p.y, dist = Math.hypot(dx, dy);
    if (type === 'lob') { const vz = 380, TT = 2 * vz / G; kickBall(p, dx, dy, clamp(dist / TT * 1.13, 260, 1150), vz); } else kickBall(p, dx, dy, clamp(dist * 1.15 + (type === 'through' ? 210 : 170), 260, 980), 0);
    m.recv = 1.9; m.runTo = { x: tx, y: ty }; if (p.team === 0 && p === me) pending = { p: m, t: type === 'lob' ? 0.7 : 0.4 };
  }
  const aimVec = () => Math.hypot(aimX, aimY) > 0.1 ? [aimX, aimY] : [Math.cos(me.face), Math.sin(me.face)];
  function humanPass(type) {
    const p = me, a = aimVec(), m = pickMate(p, a[0], a[1], type);
    if (m) passTo(p, m, type); else if (type === 'lob') kickBall(p, a[0], a[1], 720, 380); else kickBall(p, a[0], a[1], type === 'through' ? 640 : 500, 0);
  }
  function releaseShot() {
    if (!charging) return; charging = false; const p = me; if (ball.owner !== p || state !== 'play') { charge = 0; return; }
    const d = dirOf(0); let a = Math.atan2(aimY, aimX); const ga = Math.atan2(CY - p.y, R - p.x), df = angDiff(ga, a); if (Math.abs(df) < 0.75) a += df * 0.5;
    let vz = 30 + 280 * charge * charge; if (charge > 0.93) { a += rnd(-0.2, 0.2); vz *= 1.5; }
    kickBall(p, Math.cos(a), Math.sin(a), 380 + 650 * charge, vz); if (charge > 0.6) say('What a strike!', '#ffd60a'); charge = 0;
  }
  function startTackle(q, kind) {
    if (q.cd > 0 || q.stun > 0 || q.slide > 0 || q.lunge > 0 || q.role === 'g') return false;
    const tx = ball.owner && ball.owner.team !== q.team ? ball.owner.x : ball.x, ty = ball.owner && ball.owner.team !== q.team ? ball.owner.y : ball.y;
    if (q === me && Math.hypot(aimX, aimY) > 0.1 && (Math.abs(tx - q.x) > 80 || ball.owner === null)) q.face = Math.atan2(aimY, aimX); else q.face = Math.atan2(ty - q.y, tx - q.x);
    if (kind === 'slide') { q.slide = 0.42; q.cd = 1.5; } else { q.lunge = 0.24; q.cd = 0.9; } q.tkDone = false; return true;
  }
  function resolveTackle(q, o, kind) {
    const dx = q.x - o.x, dy = q.y - o.y, dd = Math.hypot(dx, dy) || 1, front = (dx * Math.cos(o.face) + dy * Math.sin(o.face)) / dd;
    const D = DIFF[diff]; let prob = (kind === 'slide' ? 0.6 : 0.46) * (q.team === 1 ? D.tackle : 1) * (o.team === 1 ? 1 : 1.0); if (o.team === 1) prob *= 1.0; if (o.sprint > 0) prob *= 0.82; if (front < -0.3) prob *= 1.15;
    if (Math.random() < prob) { ball.owner = null; ball.vx = Math.cos(q.face) * 170 + o.vx * 0.3; ball.vy = Math.sin(q.face) * 170 + o.vy * 0.3; ball.vz = 60; ball.z = 1; ball.last = q; ball.lastT = t; o.stun = 0.55; o.noBall = 0.6; ball.setp = null; say('TACKLE!', q.team === 0 ? '#80ed99' : '#ff8fab'); shake = Math.max(shake, 0.25); burst(o.x, o.y, 10, '#fff', 130, 10); }
    else if (kind === 'slide' && Math.random() < (front < -0.2 ? 0.7 : 0.35)) { foul(q, o); }
    else { q.stun = kind === 'slide' ? 0.7 : 0.35; }
  }
  function foul(q, o) {
    snd('whistle'); say('FOUL!', '#ffd60a'); el('scstatus').textContent = (o.team === 0 ? 'Free kick for you!' : 'Free kick for the CPU.'); shake = 0.2; q.stun = 1; setPiece('free', o.team, clamp(o.x, L + 25, R - 25), clamp(o.y, T + 15, B - 15));
  }
  function setPiece(kind, team, x, y) {
    const d = dirOf(team); let taker; if (kind === 'goalkick') taker = tm[team][0]; else { let bd = 1e9; tm[team].forEach(p => { if (p.role === 'g') return; const dd = Math.hypot(p.x - x, p.y - y); if (dd < bd) { bd = dd; taker = p; } }); }
    taker.x = x; taker.y = y; taker.vx = taker.vy = 0; taker.stun = 0; taker.slide = taker.lunge = 0; taker.face = kind === 'goalkick' ? (d > 0 ? 0 : Math.PI) : Math.atan2(CY - y, CX - x); taker.hold = kind === 'goalkick' ? 1.3 : 0;
    P.forEach(o => { if (o.team !== team && o.role !== 'g') { const dx = o.x - x, dy = o.y - y, dd = Math.hypot(dx, dy); if (dd < 100) { const m = dd || 1; o.x = x + dx / m * 105; o.y = clamp(y + dy / m * 105, T, B); } } });
    Object.assign(ball, { x: taker.x + Math.cos(taker.face) * 16, y: taker.y + Math.sin(taker.face) * 16, z: 0, vx: 0, vy: 0, vz: 0, owner: taker, last: taker, lastT: t, prot: 1.2, setp: kind, setT: 0, beat: false }); trail = [];
    if (taker.team === 0 && taker.role !== 'g') { me = taker; charging = false; } else if (team === 0) { me = tm[0][9]; }
    say(kind === 'throw' ? 'THROW-IN' : kind === 'corner' ? 'CORNER KICK' : kind === 'goalkick' ? 'GOAL KICK' : 'FREE KICK', '#fff');
  }
  function checkOut() {
    const b = ball; if (b.owner || state !== 'play') return; const inMouth = Math.abs(b.y - CY) < GM, lt = b.last ? b.last.team : 0;
    if (b.x < L || b.x > R) {
      if (inMouth && b.z < GH) { goal(b.x < L ? 1 : 0); return; }
      const left = b.x < L, defTeam = left ? 0 : 1; snd('whistle');
      if (lt === defTeam) setPiece('corner', 1 - defTeam, left ? L + 8 : R - 8, b.y < CY ? T + 8 : B - 8); else setPiece('goalkick', defTeam, left ? L + 60 : R - 60, CY);
    } else if (b.y < T || b.y > B) { setPiece('throw', 1 - lt, clamp(b.x, L + 20, R - 20), b.y < T ? T + 3 : B - 3); }
  }
  function goal(team) {
    state = 'goal'; stT = 3.6; score[team]++; goalInfo = { team }; netRip[team === 0 ? 1 : 0] = 1; slow = 0.4; shake = 0.8; flash = 0.5; crowdEx = 1; snd('roar');
    const sc = ball.last && ball.last.team === team ? ball.last : tm[team][9]; sc.cel = 3.4;
    for (let i = 0; i < 180; i++) conf.push({ x: rnd(0, W), y: rnd(-260, -10), vx: rnd(-60, 60), vy: rnd(60, 200), r: rnd(0, 6), vr: rnd(-8, 8), c: ['#ffd60a', '#ff4d6d', '#4cc9f0', '#80ed99', '#fff', '#c77dff'][i % 6], w: rnd(5, 10), h: rnd(3, 6) });
    el('scyou').textContent = score[0]; el('sccpu').textContent = score[1]; el('scstatus').textContent = team === 0 ? 'GOAL! You score! ⚽' : 'The CPU scores...';
  }
  function finish() {
    state = 'over'; stT = 0; charging = false; ball.owner = null; const gf = score[0], ga = score[1], D = DIFF[diff]; snd('whistle');
    const final = Math.round((gf * 100 + (gf > ga ? 300 : gf === ga ? 100 : 0) + (ga === 0 ? 150 : 0)) * D.mult), xp = Math.floor(final / 100);
    goalInfo = { final, win: gf > ga ? 1 : gf === ga ? 0 : -1 };
    if (final > (save.soccerBest || 0)) { save.soccerBest = final; el('scbest').textContent = final; }
    persist(); if (xp) addXP(xp);
    el('scstatus').textContent = 'Full time: ' + gf + ' - ' + ga + (gf > ga ? ' - you win!' : gf === ga ? ' - a draw.' : ' - the CPU wins.') + ' Score ' + final + (xp ? ' (+' + xp + ' XP)' : '') + '. Press Space to play again.';
    if (final > 0) askName('soccer', final);
  }

  // ---------- input actions ----------
  function nearBallDist(p) { return Math.hypot(ball.x - p.x, ball.y - p.y); }
  function pressShoot() { if (state === 'menu') { state = 'kickoff'; stT = 1.4; snd('whistle'); return; } if (state !== 'play') return; if (ball.owner === me) { charging = true; charge = 0; } else startTackle(me, 'lunge'); }
  function pressPass(type) { if (state !== 'play') return; if (ball.owner === me) humanPass(type); else switchPlayer(); }
  function pressSlide() { if (state === 'play' && ball.owner !== me) startTackle(me, 'slide'); }
  function switchPlayer() {
    let best = null, bs = 1e9; tm[0].forEach(q => { if (q === me || q.role === 'g') return; let s = Math.hypot(ball.x - q.x, ball.y - q.y); if (Math.hypot(aimX, aimY) > 0.1) { const dx = q.x - me.x, dy = q.y - me.y, dd = Math.hypot(dx, dy) || 1; s -= ((dx * aimX + dy * aimY) / dd) * 140; } if (s < bs) { bs = s; best = q; } });
    if (best) { me = best; switchLock = 0.4; charging = false; }
  }

  // ---------- AI ----------
  function steer(p, tx, ty, sp, dt) { const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy); let vx = 0, vy = 0; if (d > 6) { const s = Math.min(sp, d * 6); vx = dx / d * s; vy = dy / d * s; } p.vx += (vx - p.vx) * Math.min(1, dt * 8); p.vy += (vy - p.vy) * Math.min(1, dt * 8); }
  function nearestOpp(p) { let b = null, bd = 1e9; tm[1 - p.team].forEach(q => { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; b = q; } }); return { o: b, d: bd }; }
  function take(g) { ball.owner = g; ball.vx = ball.vy = ball.vz = 0; ball.z = 0; g.hold = 1.0; ball.last = g; ball.lastT = t; ball.setp = null; }
  function gkAI(p, dt) {
    const d = dirOf(p.team), D = DIFF[p.team === 1 ? diff : 1], gl = d > 0 ? L : R, o = ball.owner; p.dive = Math.max(0, p.dive - dt); p.cd -= dt;
    if (o === p) { p.vx = p.vy = 0; p.hold -= dt; if (p.hold <= 0 && ball.prot <= 0 && state === 'play') { const m = pickMate(p, d, rnd(-0.6, 0.6), 'lob') || pickMate(p, d, rnd(-0.6, 0.6), 'ground'); if (m) passTo(p, m, pickMate(p, d, 0, 'lob') === m ? 'lob' : 'ground'); else kickBall(p, d, rnd(-0.4, 0.4), 700, 330); } return; }
    const bx = (ball.x - gl) * d; let tx = gl + d * (30 + clamp((bx - 150) / 14, 0, 34)), ty = CY + clamp((ball.y - CY) * 0.5, -GM + 16, GM - 16), sp = 170 * D.gk;
    if (!o && ball.vx * d < -70 && ball.last && ball.last.team !== p.team) { const tt = (p.x - ball.x) / ball.vx; if (tt > 0 && tt < 1.5) { ty = clamp(ball.y + ball.vy * tt, CY - GM - 18, CY + GM + 18); sp = 380 * D.gk; if (Math.abs(ty - p.y) > 24 && p.dive <= 0 && tt < 0.5) { p.dive = 0.4; p.diveDir = ty > p.y ? 1 : -1; } } }
    else if (!o && state === 'play' && bx < 170 && Math.abs(ball.y - CY) < 150 && Math.hypot(ball.vx, ball.vy) < 120) { const od = nearestOpp(p), bd = Math.hypot(ball.x - p.x, ball.y - p.y); if (od.o && Math.hypot(od.o.x - ball.x, od.o.y - ball.y) > bd * 0.9) { tx = ball.x; ty = ball.y; sp = 200 * D.gk; } }
    steer(p, tx, ty, sp, dt);
  }
  function shootAI(p, D) { const gx = dirOf(p.team) > 0 ? R : L, ty = CY + (Math.random() < 0.5 ? -1 : 1) * rnd(22, GM - 12), aim = Math.atan2(ty - p.y, gx - p.x) + rnd(-1, 1) * (p.team === 1 ? D.err : 0.12); kickBall(p, Math.cos(aim), Math.sin(aim), rnd(560, 860), rnd(0, 170)); }
  function aiOwner(p, dt, D, mult) {
    const d = dirOf(p.team), gx = d > 0 ? R : L, goalD = Math.hypot(gx - p.x, CY - p.y), no = nearestOpp(p);
    if (ball.prot > 0) { steer(p, p.x, p.y, 0, dt); return; }
    if (p.think <= 0) {
      p.think = rnd(0.25, 0.55) / mult; const setp = ball.setp;
      if (!setp && goalD < D.range && Math.abs(p.y - CY) < goalD * 0.9 + 90 && (no.d > 40 || goalD < 220) && Math.random() < 0.85) { shootAI(p, D); return; }
      if (setp || no.d < 64 || (p.role === 'd' && goalD > 1050 && Math.random() < 0.5) || Math.random() < 0.2) {
        let best = null, bs = -999; tm[p.team].forEach(q => { if (q === p || q.role === 'g') return; const dx = q.x - p.x, dy = q.y - p.y, dist = Math.hypot(dx, dy); if (dist < 90 || dist > 900) return; const bl = laneBlocked(p, q), op = nearestOpp(q).d, s = d * dx * 0.6 + Math.min(op, 150) * 0.5 - dist * 0.15 - (bl ? 240 : 0) + rnd(0, 40) + (setp ? 100 : 0); if (s > bs) { bs = s; best = { q, bl, dist, gain: d * dx }; } });
        if (best && (bs > -20 || setp)) { const ty = best.bl || best.dist > 420 ? 'lob' : (best.q.role === 'f' && best.gain > 150 ? 'through' : 'ground'); passTo(p, best.q, ty === 'lob' && best.dist < 230 ? 'ground' : ty); return; }
      }
    }
    let tx = gx, ty = CY + Math.sin(t * 0.8 + p.i) * 60; if (no.o && no.d < 120 && no.o.x * d > p.x * d - 20) ty = p.y + (p.y > no.o.y ? 1 : -1) * 110; ty = clamp(ty, T + 40, B - 40);
    steer(p, tx, ty, 160 * mult, dt);
  }
  function aiPlayer(p, dt) {
    p.think -= dt; p.cd -= dt; p.recv -= dt; p.noBall -= dt; if (p.stun > 0 || p.slide > 0 || p.lunge > 0) return;
    if (p.role === 'g') return gkAI(p, dt);
    const D = DIFF[diff], cpu = p.team === 1, mult = cpu ? D.cpu : 1, d = dirOf(p.team), o = ball.owner; p.sprint = 0;
    if (o === p) return aiOwner(p, dt, D, mult);
    let tx, ty, sp = 150 * mult; const poss = possTeam(), h = homePos(p);
    if (p.recv > 0) { tx = p.runTo ? p.runTo.x : ball.x; ty = p.runTo ? p.runTo.y : ball.y; if (!o && Math.hypot(ball.x - p.x, ball.y - p.y) < 220) { tx = ball.x + ball.vx * 0.2; ty = ball.y + ball.vy * 0.2; } sp = 215 * mult; p.sprint = 1; }
    else if (poss !== p.team && chase[p.team].indexOf(p) >= 0 && state === 'play') {
      const rank = chase[p.team].indexOf(p), tgt = o || ball, dist = Math.hypot(tgt.x - p.x, tgt.y - p.y);
      if (rank === 0 || dist < 260) { tx = tgt.x + (o ? o.vx : ball.vx) * 0.25; ty = tgt.y + (o ? o.vy : ball.vy) * 0.25; sp = (rank === 0 ? 205 : 180) * mult; p.sprint = rank === 0 ? 1 : 0; if (o && o.team !== p.team && dist < 34 && p.cd <= 0 && ball.prot <= 0 && Math.random() < dt * 3.2 * D.tackle) startTackle(p, Math.random() < 0.18 ? 'slide' : 'lunge'); } else { tx = h.x; ty = h.y; }
    } else {
      tx = h.x; ty = h.y;
      if (poss === p.team && o) {
        if (p.role === 'f') { tx += d * 120; ty += Math.sin(t * 0.9 + p.i * 2) * 50; } else if (p.role === 'm') tx += d * 60;
        const dd = Math.hypot(o.x - p.x, o.y - p.y); if (p.role !== 'd' && dd < 330 && dd > 60 && sup(p, o)) { tx = o.x + d * 90; ty = o.y + (p.y > o.y ? 1 : -1) * 130; }
      } else if (poss !== p.team && (p.role === 'd' || p.role === 'm')) { const no = nearestOpp({ x: h.x, y: h.y, team: p.team }); if (no.o && no.d < 130) { tx = h.x + (no.o.x - h.x) * 0.5; ty = h.y + (no.o.y - h.y) * 0.5; } }
      sp = 140 * mult;
    }
    steer(p, clamp(tx, L - 10, R + 10), clamp(ty, T, B), sp, dt);
  }
  function sup(p, o) { let n = 0; const dp = Math.hypot(o.x - p.x, o.y - p.y); tm[p.team].forEach(q => { if (q !== p && q !== o && q.role !== 'g' && q.role !== 'd' && Math.hypot(o.x - q.x, o.y - q.y) < dp) n++; }); return n < 2; }
  function humanControl(dt) {
    const p = me; if (p.stun > 0 || p.slide > 0 || p.lunge > 0) return; p.cd -= dt; p.noBall -= dt;
    let dx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0), dy = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0);
    if (touchT) { const wx = cam.x + (touchT.x - W / 2) / zoom, wy = cam.y + (touchT.y - H / 2) / (zoom * S), tx = wx - p.x, ty = wy - p.y, dd = Math.hypot(tx, ty); if (dd > 18) { dx = tx / dd; dy = ty / dd; } }
    const m = Math.hypot(dx, dy), sprint = (keys.shift || btn.sprint) && stamina > 0.04 && m > 0, sp = (charging ? 120 : 175) * (sprint ? 1.33 : 1) * (ball.owner === p ? 0.95 : 1); p.sprint = sprint ? 1 : 0;
    stamina = clamp(stamina + (sprint ? -0.3 : 0.14) * dt, 0, 1);
    p.vx += ((m ? dx / m * sp : 0) - p.vx) * Math.min(1, dt * 9); p.vy += ((m ? dy / m * sp : 0) - p.vy) * Math.min(1, dt * 9);
    if (m) { aimX = dx / m; aimY = dy / m; } if (charging) charge = Math.min(1, charge + dt / 0.9);
  }

  // ---------- simulation ----------
  function ownerBall(dt) { const o = ball.owner, sp = Math.hypot(o.vx, o.vy), off = PR + BR - 2 + (sp > 20 ? Math.sin(o.run * 2) * 2.5 : 0); ball.x = o.x + Math.cos(o.face) * off; ball.y = o.y + Math.sin(o.face) * off; ball.z = 0; ball.vx = o.vx; ball.vy = o.vy; ball.vz = 0; ball.rot += sp * dt / BR * 0.8; }
  function stepBall(dt) {
    const b = ball; if (b.owner) { ownerBall(dt); trail.length = 0; return; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.z > 0 || b.vz > 0) { b.vz -= G * dt; b.z += b.vz * dt; if (b.z <= 0) { b.z = 0; if (b.vz < -140) { b.vz = -b.vz * 0.55; b.vx *= 0.82; b.vy *= 0.82; } else b.vz = 0; } const f = Math.exp(-0.28 * dt); b.vx *= f; b.vy *= f; } else { const f = Math.exp(-1.15 * dt); b.vx *= f; b.vy *= f; if (Math.hypot(b.vx, b.vy) < 4) { b.vx = b.vy = 0; } }
    const sp = Math.hypot(b.vx, b.vy); b.rot += sp * dt / BR * 0.9; if (sp > 450) { trail.push({ x: b.x, y: b.y, z: b.z }); if (trail.length > 9) trail.shift(); } else if (trail.length) trail.shift();
    [[L, CY - GM], [L, CY + GM], [R, CY - GM], [R, CY + GM]].forEach(([px, py]) => { const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy); if (d < BR + 4 && d > 0 && b.z < GH) { const nx = dx / d, ny = dy / d, dot = b.vx * nx + b.vy * ny; if (dot < 0) { b.vx -= 1.8 * dot * nx; b.vy -= 1.8 * dot * ny; if (Math.hypot(b.vx, b.vy) > 200 && state === 'play') { say('OFF THE POST!', '#ffd60a'); shake = 0.3; burst(px, py, 10, '#fff', 120, 20); } } b.x = px + nx * (BR + 4); b.y = py + ny * (BR + 4); } });
    if (state === 'goal') { const nb = ball.x < CX ? L - GD : R + GD; if (b.x < L - GD) { b.x = L - GD; b.vx = Math.abs(b.vx) * 0.12; } if (b.x > R + GD) { b.x = R + GD; b.vx = -Math.abs(b.vx) * 0.12; } b.y = clamp(b.y, CY - GM + BR, CY + GM - BR); }
  }
  function ballLogic(dt) {
    const b = ball;
    if (!b.owner) {
      tm.forEach(arr => { const g = arr[0]; if (b.owner || g.noBall > 0 || g.stun > 0 || b.z > GH + 14) return; if (Math.hypot(b.x - g.x, b.y - g.y) > PR + BR + 10) return;
        const sp = Math.hypot(b.vx, b.vy), own = b.last && b.last.team === g.team; if (own) { if (sp < 420) take(g); return; } if (b.beat) return; if (sp < 190) { take(g); return; }
        const D = DIFF[g.team === 1 ? diff : 1], edge = Math.min(1, Math.abs(b.y - CY) / GM), prob = D.save * (1 - 0.35 * edge) * (1 - 0.3 * Math.min(1, sp / 1000)) * (b.z > 26 ? 0.8 : 1), d = dirOf(g.team);
        if (b.roll < prob) { if (sp < 480 && Math.random() < 0.6) { take(g); say('SAFE HANDS!', '#4cc9f0'); } else { b.vx = d * Math.max(220, sp * 0.45); b.vy = (b.y > g.y ? 1 : -1) * rnd(60, 190); b.vz = rnd(60, 220); b.z = Math.max(b.z, 1); b.last = g; b.lastT = t; g.noBall = 0.35; say('SAVE!', '#4cc9f0'); } g.dive = 0.4; g.diveDir = b.y > g.y ? 1 : -1; shake = 0.3; burst(b.x, b.y, 14, '#fff', 160, 14); }
        else b.beat = true; });
    }
    if (!b.owner && b.z < 24) {
      let best = null, bd = 1e9; P.forEach(p => { if (p.role === 'g' || p.noBall > 0 || p.stun > 0 || p.slide > 0 && false) return; const d = Math.hypot(b.x - p.x, b.y - p.y), reach = PR + BR + 3 + (p.recv > 0 ? 4 : 0); if (d < reach && d < bd) { bd = d; best = p; } });
      if (best) { const sp = Math.hypot(b.vx, b.vy); if (sp > 650 && best.recv <= 0) { b.vx *= 0.5; b.vy *= 0.5; b.last = best; b.lastT = t; best.noBall = 0.2; } else { b.owner = best; b.last = best; b.lastT = t; best.recv = 0; best.runTo = null; b.vx = b.vy = 0; b.setp = null; if (best.team === 0 && best !== me && switchLock <= 0) { /* handled in update */ } } }
    }
    stepBall(dt); checkOut();
  }
  function update(dt) {
    t += dt; shake = Math.max(0, shake - dt * 1.6); flash = Math.max(0, flash - dt * 1.8); crowdEx = Math.max(0, crowdEx - dt * 0.28); switchLock = Math.max(0, switchLock - dt);
    parts.forEach(q => { q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vz -= 500 * dt; q.vx *= 0.97; q.vy *= 0.97; q.life -= dt; if (q.z < 0) { q.z = 0; q.vz = 0; } }); parts = parts.filter(q => q.life > 0);
    conf.forEach(c => { c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 30 * dt; c.r += c.vr * dt; }); conf = conf.filter(c => c.y < H + 20);
    msgs.forEach(m => m.life -= dt); msgs = msgs.filter(m => m.life > 0); netRip = netRip.map(v => Math.max(0, v - dt * 0.6));
    P.forEach(p => { p.kick = Math.max(0, p.kick - dt); p.stun = Math.max(0, p.stun - dt); p.cel = Math.max(0, p.cel - dt); });
    if (state === 'menu' || state === 'over') { P.forEach(p => { p.run += dt * 1.5; }); stepBall(dt); cameraUpdate(dt); return; }
    if (state === 'kickoff') { stT -= dt; P.forEach(p => { p.vx = p.vy = 0; }); stepBall(dt); if (stT <= 0) { state = 'play'; ball.prot = 0.5; say('PLAY!', '#80ed99'); } cameraUpdate(dt); return; }
    if (state === 'ht') { stT -= dt; if (stT <= 0) startKickoff(1); cameraUpdate(dt); return; }
    if (state === 'goal') { stT -= dt; if (stT < 2.6) slow = 1; if (stT <= 0) { slow = 1; if (clock <= 0) finish(); else startKickoff(1 - goalInfo.team); } stepBall(dt); P.forEach(p => { p.vx *= 0.92; p.vy *= 0.92; p.run += dt * (p.cel > 0 ? 7 : 2.5); }); cameraUpdate(dt); return; }
    // ---- play ----
    ball.prot = Math.max(0, ball.prot - dt); if (ball.setp) ball.setT += dt; const o = ball.owner;
    if (pending) { pending.t -= dt; if (pending.t <= 0) { me = pending.p; charging = false; switchLock = 0.3; pending = null; } }
    else if (o && o.team === 0 && o !== me && o.role !== 'g' && switchLock <= 0) { me = o; switchLock = 0.3; charging = false; }
    else if (!(o && o.team === 0) && switchLock <= 0 && !charging) { let nb = null, nd = 1e9; tm[0].forEach(q => { if (q.role === 'g' || q.stun > 0) return; const dd = Math.hypot(ball.x - q.x, ball.y - q.y); if (dd < nd) { nd = dd; nb = q; } }); if (nb && nb !== me && Math.hypot(ball.x - me.x, ball.y - me.y) > nd + 45) { me = nb; switchLock = 0.4; } }
    if (me.role === 'g') { me = tm[0][1]; }
    for (let k = 0; k < 2; k++) { const tgt = o && o.team !== k ? o : ball; chase[k] = tm[k].filter(p => p.role !== 'g' && p.stun <= 0 && p !== me && p.slide <= 0).map(p => ({ p, d: Math.hypot(tgt.x - p.x, tgt.y - p.y) })).sort((a, b) => a.d - b.d).slice(0, 2).map(e => e.p); }
    P.forEach(p => { if (p === me) humanControl(dt); else aiPlayer(p, dt); });
    if (ball.owner === me && ball.setp && ball.setT > 6 && ball.prot <= 0) { const a = aimVec(), m2 = pickMate(me, a[0], a[1], 'ground'); if (m2) passTo(me, m2, 'ground'); else kickBall(me, a[0], a[1], 500, 0); }
    // movement & tackles
    P.forEach(p => {
      if (p.stun > 0) { p.vx *= 0.8; p.vy *= 0.8; }
      if (p.slide > 0 || p.lunge > 0) {
        const sl = p.slide > 0; if (sl) p.slide -= dt; else p.lunge -= dt; const v = sl ? 400 : 300; p.vx = Math.cos(p.face) * v; p.vy = Math.sin(p.face) * v; if (sl && Math.random() < 0.7) burst(p.x, p.y, 1, 'rgba(160,210,130,.8)', 50, 2);
        const oo = ball.owner; if (!p.tkDone) { if (oo && oo.team !== p.team && ball.prot <= 0 && Math.hypot(oo.x - p.x, oo.y - p.y) < PR * 2.4 + (sl ? 8 : 0)) { p.tkDone = true; resolveTackle(p, oo, sl ? 'slide' : 'lunge'); } else if (!oo && Math.hypot(ball.x - p.x, ball.y - p.y) < PR + BR + 8 && ball.z < 20) { p.tkDone = true; ball.vx += Math.cos(p.face) * 240; ball.vy += Math.sin(p.face) * 240; ball.last = p; ball.lastT = t; } }
        if (sl ? p.slide <= 0 : p.lunge <= 0) { p.stun = Math.max(p.stun, 0.12); }
      }
      p.x = clamp(p.x + p.vx * dt, L - 30, R + 30); p.y = clamp(p.y + p.vy * dt, T - 8, B + 8);
      const sp = Math.hypot(p.vx, p.vy); if (sp > 14 && p.slide <= 0 && p.lunge <= 0 && p.stun <= 0) { const want = Math.atan2(p.vy, p.vx), df = angDiff(want, p.face); p.face += clamp(df, -dt * 12, dt * 12); p.run += dt * sp * 0.055; } else if (sp <= 14) { p.run += dt * 0.2; }
    });
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j]; if (a.role === 'g' && b.team === a.team) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = PR * 1.6; if (d > 0 && d < min) { const push = (min - d) / 2, nx = dx / d, ny = dy / d; a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push; } }
    ballLogic(dt);
    if (state === 'play') {
      clock -= dt; if (!htDone && clock <= REAL - HALF) { htDone = true; state = 'ht'; stT = 2.4; ball.owner = null; snd('whistle'); say('HALF TIME', '#ffd60a'); el('scstatus').textContent = 'Half time! CPU kicks off the second half.'; }
      else if (clock <= 0) { clock = 0; finish(); }
      const mins = Math.min(90, Math.floor((1 - clock / REAL) * 90)), secs = Math.floor(((1 - clock / REAL) * 5400) % 60); el('sctime').textContent = mins + ':' + String(secs).padStart(2, '0');
    }
    cameraUpdate(dt);
  }
  function cameraUpdate(dt) {
    const bx = ball.x, by = ball.y, tx = bx * 0.65 + me.x * 0.35 + (ball.vx * 0.2), ty = by * 0.65 + me.y * 0.35 + (ball.vy * 0.2);
    const zt = state === 'menu' ? 0.78 : state === 'goal' ? 1.12 : 0.95; zoom += (zt - zoom) * Math.min(1, dt * 2.5);
    const hw = W / 2 / zoom, hh = H / 2 / (zoom * S); cam.x += (clamp(tx, hw, WW - hw) - cam.x) * Math.min(1, dt * 4); cam.y += (clamp(ty, hh, WH - hh) - cam.y) * Math.min(1, dt * 4);
  }

  // ---------- drawing ----------
  function limb(x1, y1, x2, y2, w, c) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  function drawPlayer(p) {
    const kit = KIT[p.team], gk = p.role === 'g', shirt = gk ? GK[p.team] : kit.shirt, k = zoom * 1.15, x = sx(p.x), y = sy(p.y, 0), sp = Math.hypot(p.vx, p.vy), mv = Math.min(1, sp / 150), fx = Math.cos(p.face), fy = Math.sin(p.face), ph = p.run;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.fillStyle = 'rgba(0,0,0,.34)'; ctx.beginPath(); ctx.ellipse(0, 0, 11, 4.6, 0, 0, 7); ctx.fill();
    if (p === me && (state === 'play' || state === 'kickoff')) { ctx.strokeStyle = 'rgba(255,230,70,' + (0.65 + 0.3 * Math.sin(t * 6)) + ')'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(0, 0, 15, 6.5, 0, 0, 7); ctx.stroke(); }
    if (p.slide > 0 || (p.dive > 0 && gk)) {
      const dv = gk ? p.diveDir : 0, lift = gk ? Math.sin(Math.min(1, p.dive / 0.4) * Math.PI) * 14 : 0; ctx.translate(0, -3 - lift); ctx.scale(fx < 0 && !gk ? -1 : 1, 1); if (gk) ctx.rotate(dv * 1.2);
      limb(-4, -2, 20, -3, 5, kit.sock); limb(-4, -4, 17, -6, 5, kit.sock); ctx.fillStyle = '#16161e'; ctx.beginPath(); ctx.ellipse(22, -3, 3.4, 2.4, 0, 0, 7); ctx.fill();
      limb(-12, -4, 2, -3, 8, kit.shorts); limb(-24, -5, -8, -5, 9, shirt); ctx.fillStyle = p.skin; ctx.beginPath(); ctx.arc(-29, -7, 5.4, 0, 7); ctx.fill(); ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(-30, -8, 5.5, Math.PI * 0.6, Math.PI * 1.7); ctx.fill();
      if (gk) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-35, -3, 3, 0, 7); ctx.arc(4, -10, 3, 0, 7); ctx.fill(); }
      ctx.restore(); return;
    }
    const sw = Math.sin(ph) * mv, lean = fx * 1.8 * (0.4 + mv * 0.9) + (p.sprint ? fx * 1.5 : 0), bob = Math.abs(Math.cos(ph)) * 1.4 * mv;
    const foot = (sgn, kicking) => { let ox = fx * sgn * sw * 12, oy = fy * sgn * sw * 4; const lift = Math.max(0, sgn * Math.cos(ph)) * 4.5 * mv; if (kicking) { ox = fx * 15; oy = fy * 5 - 3; return [ox, oy - 1]; } return [ox, oy - lift]; };
    const fa = foot(1, p.kick > 0), fb = foot(-1, false), order = fy * (sw > 0 ? 1 : -1) >= 0 ? [fb, fa] : [fa, fb];
    [[-2.8, order[0]], [2.8, order[1]]].forEach(([hx, f]) => { const fxp = hx + f[0], fyp = f[1], kx = (hx + fxp) / 2 + fx * 1.5, ky = (-16 + fyp) / 2 - 1; limb(hx, -17 - bob, kx, ky, 5.6, kit.shorts); limb(kx, ky, fxp, fyp - 1, 4.2, kit.sock); ctx.fillStyle = '#14141c'; ctx.beginPath(); ctx.ellipse(fxp + fx * 1.8, fyp, 4, 2.4, 0, 0, 7); ctx.fill(); });
    const hw = 5.2 + 3.4 * Math.abs(fy), ty = -33 - bob;
    if (p.cel > 0) { limb(-hw + 1, ty + 2, -hw - 3, ty - 12 + Math.sin(t * 14) * 2, 3.4, shirt); limb(hw - 1, ty + 2, hw + 3, ty - 12 - Math.sin(t * 14) * 2, 3.4, shirt); }
    else { const as = -sw * 9; limb(-hw + 0.5, ty + 2, -hw + fx * as * 0.7 + lean * 0.3, ty + 11 + Math.abs(fy) * as * 0.2, 3.4, shirt); limb(hw - 0.5, ty + 2, hw - fx * as * 0.7 + lean * 0.3, ty + 11 - Math.abs(fy) * as * 0.2, 3.4, shirt); ctx.fillStyle = gk ? '#fff' : p.skin; ctx.beginPath(); ctx.arc(-hw + fx * as * 0.7 + lean * 0.3, ty + 12, 2.1, 0, 7); ctx.arc(hw - fx * as * 0.7 + lean * 0.3, ty + 12, 2.1, 0, 7); ctx.fill(); }
    ctx.fillStyle = shirt; ctx.beginPath(); ctx.moveTo(-hw + lean * 0.5, ty); ctx.lineTo(hw + lean * 0.5, ty); ctx.lineTo(hw - 1, -16.5 - bob); ctx.lineTo(-hw + 1, -16.5 - bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(-hw + 1 + lean * 0.4, -24 - bob, hw * 2 - 2, 7); ctx.fillStyle = kit.trim; ctx.fillRect(-hw + lean * 0.5, ty, hw * 2, 1.8);
    if (fy < -0.35) { ctx.fillStyle = kit.trim; ctx.font = 'bold 8px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.num, lean * 0.5, ty + 8); } else if (fy > 0.35) { ctx.fillStyle = kit.trim; ctx.beginPath(); ctx.arc(2 + lean * 0.5, ty + 5, 1.6, 0, 7); ctx.fill(); }
    const hx = lean * 0.9, hy = -41 - bob; ctx.fillStyle = p.skin; ctx.beginPath(); ctx.arc(hx, hy, 6, 0, 7); ctx.fill(); ctx.fillStyle = p.hair;
    if (fy < -0.2) { ctx.beginPath(); ctx.arc(hx, hy, 6.2, 0, 7); ctx.fill(); } else if (fy > 0.45) { ctx.beginPath(); ctx.arc(hx, hy - 0.5, 6.2, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); ctx.fillStyle = '#222'; ctx.fillRect(hx - 3, hy - 0.5, 1.6, 1.6); ctx.fillRect(hx + 1.6, hy - 0.5, 1.6, 1.6); } else { ctx.beginPath(); ctx.arc(hx, hy - 0.5, 6.2, fx > 0 ? Math.PI * 0.75 : Math.PI * 1.5 - Math.PI * 0.25 - 0.5, fx > 0 ? Math.PI * 1.85 : Math.PI * 2.25); ctx.fill(); ctx.fillStyle = '#222'; ctx.fillRect(hx + (fx > 0 ? 2.4 : -3.8), hy - 0.5, 1.6, 1.6); }
    ctx.restore();
    if (p.stun > 0.1 && p.slide <= 0) { for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; ctx.fillStyle = '#ffd60a'; ctx.fillRect(x + Math.cos(a) * 9 * k - 2, y - 52 * k + Math.sin(a) * 3, 3.5, 3.5); } }
    if (p === me && (state === 'play' || state === 'kickoff')) {
      const by = Math.sin(t * 7) * 2; ctx.fillStyle = '#ffd60a'; ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y - 60 * k + by); ctx.lineTo(x - 6, y - 70 * k + by); ctx.lineTo(x + 6, y - 70 * k + by); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (charging) { const cy = y - 24 * k; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(x, y, 24, 10, 0, 0, 7); ctx.stroke(); ctx.strokeStyle = 'hsl(' + (120 - charge * 120) + ',100%,55%)'; ctx.beginPath(); ctx.ellipse(x, y, 24, 10, 0, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2); ctx.stroke(); }
    }
  }
  function drawBall() {
    const b = ball, k = zoom * 1.25, x = sx(b.x), y = sy(b.y, b.z), gy = sy(b.y, 0);
    if (trail.length > 1) { ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = BR * 1.2 * k; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx(trail[0].x), sy(trail[0].y, trail[0].z)); trail.forEach(q => ctx.lineTo(sx(q.x), sy(q.y, q.z))); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,' + (0.32 - Math.min(0.2, b.z / 300)) + ')'; ctx.beginPath(); ctx.ellipse(sx(b.x) + 1, gy + 1, BR * k * (1 - Math.min(0.4, b.z / 200)), BR * k * 0.45, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(x, y - BR * k * 0.4); const g = ctx.createRadialGradient(-2, -2, 1, 0, 0, BR * k + 1); g.addColorStop(0, '#fff'); g.addColorStop(1, '#bcc3d2'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, BR * k, 0, 7); ctx.fill();
    ctx.fillStyle = '#1b1b24'; for (let i = 0; i < 3; i++) { const a = b.rot + i * 2.094; ctx.beginPath(); ctx.arc(Math.cos(a) * BR * k * 0.55, Math.sin(a) * BR * k * 0.55, BR * k * 0.28, 0, 7); ctx.fill(); }
    ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, BR * k, 0, 7); ctx.stroke(); ctx.restore();
  }
  function poly(pts, fill, stroke) { ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); } }
  function goalBack(gx, s, rip) {
    const wob = Math.sin(t * 26) * 9 * rip, xb = gx + s * (GD + wob * 0.3), y1 = CY - GM, y2 = CY + GM, Q = (x, y, z) => [sx(x), sy(y, z)];
    poly([Q(xb, y1, 0), Q(xb, y2, 0), Q(xb, y2, GH), Q(xb, y1, GH)], 'rgba(235,240,250,.08)', 'rgba(235,240,250,.45)'); poly([Q(gx, y1, 0), Q(xb, y1, 0), Q(xb, y1, GH), Q(gx, y1, GH)], 'rgba(235,240,250,.06)', 'rgba(235,240,250,.35)'); poly([Q(gx, y1, GH), Q(xb, y1, GH), Q(xb, y2, GH), Q(gx, y2, GH)], 'rgba(235,240,250,.05)', 'rgba(235,240,250,.3)');
    ctx.strokeStyle = 'rgba(235,240,250,.25)'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 1; i < 12; i++) { const yy = y1 + (y2 - y1) * i / 12; ctx.moveTo(sx(xb), sy(yy, 0)); ctx.lineTo(sx(xb), sy(yy, GH)); } for (let i = 1; i < 5; i++) { ctx.moveTo(sx(xb), sy(y1, GH * i / 5)); ctx.lineTo(sx(xb), sy(y2, GH * i / 5)); } ctx.stroke();
    ctx.strokeStyle = '#f4f4f8'; ctx.lineWidth = Math.max(2, 3.4 * zoom); ctx.beginPath(); ctx.moveTo(sx(gx), sy(y1, 0)); ctx.lineTo(sx(gx), sy(y1, GH)); ctx.stroke();
  }
  function goalFront(gx, s) { const y1 = CY - GM, y2 = CY + GM; ctx.strokeStyle = '#f4f4f8'; ctx.lineWidth = Math.max(2, 3.4 * zoom); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx(gx), sy(y1, GH)); ctx.lineTo(sx(gx), sy(y2, GH)); ctx.moveTo(sx(gx), sy(y2, 0)); ctx.lineTo(sx(gx), sy(y2, GH)); ctx.stroke(); poly([[sx(gx), sy(y2, 0)], [sx(gx + s * GD), sy(y2, 0)], [sx(gx + s * GD), sy(y2, GH)], [sx(gx), sy(y2, GH)]], 'rgba(235,240,250,.05)', 'rgba(235,240,250,.3)'); }
  function drawPassHints() {
    if (state !== 'play' || ball.owner !== me) return; const a = aimVec(), m = pickMate(me, a[0], a[1], 'ground'); if (!m) return;
    const x = sx(m.x), y = sy(m.y, 0); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.setLineDash([5, 5]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx(me.x), sy(me.y, 0)); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.7 + 0.3 * Math.sin(t * 9)) + ')'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x, y, 17, 7.5, 0, 0, 7); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x, y - 64 * zoom + 2); ctx.lineTo(x - 5, y - 72 * zoom); ctx.lineTo(x + 5, y - 72 * zoom); ctx.closePath(); ctx.fill();
  }
  function drawWorld() {
    const bob = Math.sin(t * 15) * crowdEx * 5 + Math.sin(t * 1.4) * 0.5;
    ctx.save(); ctx.translate(sx(0), sy(0, 0) + bob * zoom * S); ctx.scale(zoom, zoom * S); ctx.drawImage(stands, 0, 0); ctx.restore();
    ctx.save(); ctx.translate(sx(0), sy(0, 0)); ctx.scale(zoom, zoom * S); ctx.drawImage(turf, 0, 0); ctx.restore();
    for (let i = 0; i < 7; i++) { if (Math.sin(t * 23 + i * 3.7) > 0.9) { const fx = sx((Math.floor(t * 3 + i) * 311 + i * 413) % WW), fy = sy(i % 2 ? 60 : 1060, 0); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(fx, fy, 3, 3); } }
    goalBack(L, -1, netRip[0]); goalBack(R, 1, netRip[1]);
    const list = P.slice().sort((a, b) => a.y - b.y); let drew = false;
    list.forEach(p => { if (!drew && ball.y < p.y && !ball.owner) { drawBall(); drew = true; } drawPlayer(p); if (!drew && ball.owner === p) { drawBall(); drew = true; } }); if (!drew) drawBall();
    goalFront(L, -1); goalFront(R, 1); drawPassHints();
    parts.forEach(q => { ctx.globalAlpha = Math.max(0, q.life / q.max); ctx.fillStyle = q.c; ctx.fillRect(sx(q.x), sy(q.y, q.z), q.s, q.s); }); ctx.globalAlpha = 1;
  }
  function rr(x, y, w, h, r, fill) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
  function text(s, x, y, size, fill, align, stroke) { ctx.font = '900 ' + size + 'px "Arial Black", system-ui, sans-serif'; ctx.textAlign = align || 'center'; ctx.textBaseline = 'alphabetic'; if (stroke !== false) { ctx.lineWidth = Math.max(3, size / 7); ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); } ctx.fillStyle = fill; ctx.fillText(s, x, y); }
  function hud() {
    rr(12, 10, 262, 38, 8, 'rgba(8,10,26,.88)'); ctx.fillStyle = KIT[0].shirt; ctx.fillRect(12, 10, 6, 38); ctx.fillStyle = KIT[1].shirt; ctx.fillRect(268, 10, 6, 38);
    text('YOU', 40, 36, 15, '#fff', 'center', false); text(String(score[0]), 82, 38, 26, '#fff', 'center', false); text('-', 106, 36, 20, '#889', 'center', false); text(String(score[1]), 130, 38, 26, '#fff', 'center', false); text('CPU', 168, 36, 15, '#fff', 'center', false);
    const mins = Math.min(90, Math.floor((1 - clock / REAL) * 90)); text(mins + "'", 236, 36, 18, '#ffd60a', 'center', false); text(clock > REAL - HALF ? '1ST' : '2ND', 236, 22, 8, '#aab', 'center', false);
    rr(14, H - 30, 150, 13, 6, 'rgba(0,0,0,.55)'); const sg = ctx.createLinearGradient(14, 0, 164, 0); sg.addColorStop(0, '#4cc9f0'); sg.addColorStop(1, '#80ed99'); rr(16, H - 28, 146 * stamina, 9, 4, sg); ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.fillText('STAMINA (SHIFT)', 16, H - 36);
    const rx = W - 168, ry = H - 94, rw = 156, rh = 82; rr(rx, ry, rw, rh, 8, 'rgba(10,40,20,.72)'); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1; ctx.strokeRect(rx + 6, ry + 6, rw - 12, rh - 12); ctx.beginPath(); ctx.moveTo(rx + rw / 2, ry + 6); ctx.lineTo(rx + rw / 2, ry + rh - 6); ctx.stroke();
    const mx = x => rx + 6 + (x - L) / PL * (rw - 12), my = y => ry + 6 + (y - T) / (B - T) * (rh - 12);
    P.forEach(p => { ctx.fillStyle = KIT[p.team].shirt; ctx.beginPath(); ctx.arc(mx(p.x), my(p.y), p === me ? 3.4 : 2.2, 0, 7); ctx.fill(); if (p === me) { ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 1.4; ctx.stroke(); } }); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(mx(ball.x), my(ball.y), 2, 0, 7); ctx.fill();
    msgs.forEach((m, i) => { ctx.globalAlpha = Math.min(1, m.life * 2); text(m.s, W / 2, 104 + i * 24, 20, m.c, 'center'); }); ctx.globalAlpha = 1;
    if (state === 'menu') { ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 100, W, 230); text('SOCCER STARS', W / 2, 168, 58, '#fff', 'center'); text('11 v 11  ·  90 minutes  ·  ' + ['EASY', 'NORMAL', 'HARD'][diff], W / 2, 202, 20, '#ffd60a', 'center'); ctx.font = '600 15px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('Arrows / WASD move  ·  Shift sprint  ·  Hold SPACE shoot', W / 2, 238); ctx.fillText('E short pass  ·  Q through ball  ·  F lob  ·  C slide tackle  ·  SPACE tackle', W / 2, 262); ctx.fillText('Press SPACE or click the pitch to kick off!', W / 2, 296); }
    if (state === 'kickoff') { ctx.globalAlpha = Math.min(1, stT * 2); text(stT > 0.5 ? 'GET READY' : 'GO!', W / 2, H / 2 - 50, 54, '#fff', 'center'); ctx.globalAlpha = 1; }
    if (state === 'ht') text('HALF TIME', W / 2, H / 2 - 20, 70, '#ffd60a', 'center');
    if (state === 'goal') { const p = Math.min(1, (3.6 - stT) * 4), sc = 0.6 + 0.5 * Math.sin(p * Math.PI / 2) + (1 - p) * 0.3, col = goalInfo.team === 0 ? '#ffd60a' : '#ff6b6b'; ctx.save(); ctx.translate(W / 2, H / 2 - 50); ctx.scale(sc, sc); text('GOOOAL!', 0, 0, 84, col, 'center'); ctx.restore(); text(goalInfo.team === 0 ? 'YOU SCORE!' : 'THE CPU SCORES', W / 2, H / 2 + 14, 24, '#fff', 'center'); }
    if (state === 'over') { ctx.fillStyle = 'rgba(0,0,0,.62)'; ctx.fillRect(0, 100, W, 230); text('FULL TIME', W / 2, 162, 54, '#fff', 'center'); text(score[0] + '  -  ' + score[1], W / 2, 220, 48, '#ffd60a', 'center'); text(goalInfo.win > 0 ? 'YOU WIN!' : goalInfo.win === 0 ? 'A DRAW' : 'THE CPU WINS', W / 2, 258, 22, goalInfo.win > 0 ? '#80ed99' : '#fff', 'center'); ctx.font = '600 16px system-ui'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText('Score ' + goalInfo.final + '  ·  Press SPACE to play again', W / 2, 296); }
  }
  function render() {
    shx = rnd(-1, 1) * shake * 7; shy = rnd(-1, 1) * shake * 7; ctx.fillStyle = '#0a0c1a'; ctx.fillRect(0, 0, W, H);
    drawWorld();
    if (flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.4, flash) + ')'; ctx.fillRect(0, 0, W, H); }
    ctx.drawImage(vig, 0, 0);
    conf.forEach(c => { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); ctx.restore(); });
    hud();
  }
  function loop(now) { if (!open) return; const dt = Math.min(1 / 30, (now - last) / 1000); last = now; update(dt * slow); render(); raf = requestAnimationFrame(loop); }

  // ---------- input ----------
  const used = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', ' ', 'shift', 'e', 'q', 'f', 'c'];
  document.addEventListener('keydown', e => {
    if (!open || el('soccer').hidden) return; const k = e.key.toLowerCase(); if (!used.includes(k)) return; e.preventDefault();
    if (state === 'over') { if (k === ' ' && !e.repeat) reset(); return; }
    if (e.repeat) { keys[k] = true; return; } keys[k] = true;
    if (k === ' ') pressShoot(); else if (k === 'e') pressPass('ground'); else if (k === 'q') pressPass('through'); else if (k === 'f') pressPass('lob'); else if (k === 'c') pressSlide(); else if (state === 'menu' && k !== 'shift') pressShoot();
  });
  document.addEventListener('keyup', e => { const k = e.key.toLowerCase(); keys[k] = false; if (k === ' ' && open) releaseShot(); });
  const pos = q => { const r = cv.getBoundingClientRect(); return { x: (q.clientX - r.left) / r.width * W, y: (q.clientY - r.top) / r.height * H }; };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); if (state === 'over') { reset(); return; } if (state === 'menu') { pressShoot(); return; } touchT = pos(e); });
  cv.addEventListener('pointermove', e => { if (touchT) touchT = pos(e); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => cv.addEventListener(ev, () => { touchT = null; }));
  const hold = (id, down, up) => { const b = el(id); b.addEventListener('pointerdown', e => { e.preventDefault(); down(); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, up || (() => { }))); };
  hold('scshoot', pressShoot, releaseShot); hold('scsprint', () => { btn.sprint = true; }, () => { btn.sprint = false; });
  hold('scpass', () => pressPass('ground')); hold('scthru', () => pressPass('through')); hold('sclob', () => pressPass('lob')); hold('scslide', pressSlide);
})();
