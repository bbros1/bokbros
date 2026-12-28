'use strict';
// On-screen controls below the game canvas (touch devices / small screens). They send the same key presses the keyboard would.
(function () {
  const ARR = ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'], WASD = ['w', 'a', 's', 'd'];
  const S = (mode, keys, o) => Object.assign({ type: 'stick', mode, keys }, o || {});
  const A = (key, label, mode, cls) => ({ type: 'btn', key, label, mode, cls });
  const CFG = {
    snake: [S('4', ARR), A(' ', 'Restart', 'tap')],
    dodge: [S('analog', null, { start: true })],
    hockey: [S('8', ARR, { start: true })],
    egg: [S('8', ARR, { start: true })],
    bounce: [S('8', ARR, { start: true })],
    tag: [S('8', WASD, { small: true }), A(' ', 'Start', 'tap'), S('8', ARR, { small: true })],
    flappy: [A(' ', 'HOP!', 'tap', 'big')],
    potato: [A('ArrowLeft', '◀', 'repeat'), A(' ', 'DROP', 'tap', 'big'), A('ArrowRight', '▶', 'repeat')],
    dino: [S('4', ARR), A(' ', 'Start / Again', 'tap')],
    redlight: [S('8', ARR), A('ArrowUp', 'RUN', 'hold', 'big')],
    hunt: [S('8', ARR), A(' ', 'JUMP', 'hold', 'big')],
    snowman: [S('8', ARR), A(' ', 'JUMP', 'hold', 'big')],
    baseball: [S('8', ARR), A(' ', 'SWING', 'tap', 'big')]
  };
  const fire = (type, key) => { try { document.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true })); } catch (e) { } };
  function bind(b, key, mode) {
    let timer = null, down = false;
    const on = e => { e.preventDefault(); if (down) return; down = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (x) { } fire('keydown', key); if (mode === 'tap') { setTimeout(() => fire('keyup', key), 60); } else if (mode === 'repeat') { timer = setInterval(() => fire('keydown', key), 65); } };
    const off = e => { if (!down) return; down = false; b.classList.remove('on'); if (timer) { clearInterval(timer); timer = null; } if (mode !== 'tap') fire('keyup', key); };
    b.addEventListener('pointerdown', on); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, off));
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  function makeStick(c) {
    const base = document.createElement('div'); base.className = 'tp-stick' + (c.small ? ' small' : ''); const knob = document.createElement('div'); knob.className = 'tp-knob'; base.appendChild(knob);
    const R = c.small ? 40 : 52; let active = false; const held = { up: false, left: false, down: false, right: false }, names = ['up', 'left', 'down', 'right'];
    const setKeys = want => names.forEach((n, i) => { if (want[n] !== held[n]) { held[n] = want[n]; fire(want[n] ? 'keydown' : 'keyup', c.keys[i]); } });
    const apply = (x, y) => {
      if (c.mode === 'analog') { window.bbStick = { x, y }; return; }
      const w = { up: false, left: false, down: false, right: false };
      if (c.mode === '8') { w.right = x > 0.38; w.left = x < -0.38; w.down = y > 0.38; w.up = y < -0.38; }
      else if (Math.hypot(x, y) > 0.45) { if (Math.abs(x) > Math.abs(y)) { w.right = x > 0; w.left = x < 0; } else { w.down = y > 0; w.up = y < 0; } }
      setKeys(w);
    };
    const move = e => { const r = base.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy); if (d > R) { dx = dx / d * R; dy = dy / d * R; } knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; const k = Math.hypot(dx, dy) / R; apply(k < 0.12 ? 0 : dx / R, k < 0.12 ? 0 : dy / R); };
    const end = () => { if (!active) return; active = false; knob.style.transform = 'translate(0,0)'; knob.classList.remove('on'); apply(0, 0); };
    base.addEventListener('pointerdown', e => { e.preventDefault(); active = true; knob.classList.add('on'); try { base.setPointerCapture(e.pointerId); } catch (x) { } if (c.start) { fire('keydown', ' '); setTimeout(() => fire('keyup', ' '), 60); } move(e); });
    base.addEventListener('pointermove', e => { if (active) { e.preventDefault(); move(e); } });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => base.addEventListener(ev, end)); base.addEventListener('contextmenu', e => e.preventDefault());
    return base;
  }
  const mkBtn = (label, cls) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'tp-btn ' + (cls || ''); b.textContent = label; b.onmousedown = e => e.preventDefault(); return b; };
  Object.keys(CFG).forEach(id => {
    const sec = document.getElementById(id), cv = sec && sec.querySelector('canvas'); if (!cv) return;
    const pad = document.createElement('div'); pad.className = 'touchpad';
    CFG[id].forEach(c => { if (c.type === 'stick') pad.appendChild(makeStick(c)); else { const b = mkBtn(c.label, c.cls); bind(b, c.key, c.mode); pad.appendChild(b); } });
    cv.insertAdjacentElement('afterend', pad);
  });
})();
