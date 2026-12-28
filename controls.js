'use strict';
// On-screen controls below the game canvas (touch devices / small screens). They send the same key presses the keyboard would.
(function () {
  const D4 = (up, left, down, right, mode) => ({ type: 'dpad', up, left, down, right, mode });
  const A = (key, label, mode, cls) => ({ type: 'btn', key, label, mode, cls });
  const ARR = ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'];
  const CFG = {
    snake: [D4(...ARR, 'tap'), A(' ', 'Restart', 'tap')],
    dodge: [{ type: 'stick' }],
    hockey: [D4(...ARR, 'hold'), A(' ', 'Start', 'tap')],
    egg: [D4(...ARR, 'hold'), A(' ', 'Start / Again', 'tap')],
    bounce: [D4(...ARR, 'hold'), A(' ', 'Start / Again', 'tap')],
    tag: [D4('w', 'a', 's', 'd', 'hold'), A(' ', 'Start', 'tap'), D4(...ARR, 'hold')],
    flappy: [A(' ', 'HOP!', 'tap', 'big')],
    potato: [A('ArrowLeft', '◀', 'repeat'), A(' ', 'DROP', 'tap', 'big'), A('ArrowRight', '▶', 'repeat')],
    dino: [D4(...ARR, 'tap'), A(' ', 'Start / Again', 'tap')],
    redlight: [A('ArrowLeft', '◀', 'hold'), A('ArrowUp', 'RUN', 'hold', 'big'), A('ArrowRight', '▶', 'hold'), A('ArrowDown', 'Back', 'hold')],
    hunt: [A('ArrowLeft', '◀', 'hold'), A('ArrowRight', '▶', 'hold'), A('ArrowDown', '▼', 'hold'), A(' ', 'JUMP', 'hold', 'big')],
    snowman: [A('ArrowLeft', '◀', 'hold'), A('ArrowRight', '▶', 'hold'), A('ArrowDown', 'Duck', 'hold'), A(' ', 'JUMP', 'hold', 'big')],
    baseball: [A('ArrowUp', '▲', 'hold'), A('ArrowDown', '▼', 'hold'), A(' ', 'SWING', 'tap', 'big')]
  };
  const fire = (type, key) => { try { document.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true })); } catch (e) { } };
  function bind(b, key, mode) {
    let timer = null, down = false;
    const on = e => { e.preventDefault(); if (down) return; down = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (x) { } fire('keydown', key); if (mode === 'tap') { setTimeout(() => fire('keyup', key), 60); } else if (mode === 'repeat') { timer = setInterval(() => fire('keydown', key), 65); } };
    const off = e => { if (!down) return; down = false; b.classList.remove('on'); if (timer) { clearInterval(timer); timer = null; } if (mode !== 'tap') fire('keyup', key); };
    b.addEventListener('pointerdown', on); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, off));
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  const mkBtn = (label, cls) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'tp-btn ' + (cls || ''); b.textContent = label; b.onmousedown = e => e.preventDefault(); return b; };
  function makeStick() {
    const base = document.createElement('div'); base.className = 'tp-stick'; const knob = document.createElement('div'); knob.className = 'tp-knob'; base.appendChild(knob);
    const R = 52; let active = false;
    const set = (x, y) => { window.bbStick = { x, y }; };
    const move = e => { const r = base.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy); if (d > R) { dx = dx / d * R; dy = dy / d * R; } knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; const k = Math.hypot(dx, dy) / R; set(k < 0.12 ? 0 : dx / R, k < 0.12 ? 0 : dy / R); };
    const end = () => { if (!active) return; active = false; knob.style.transform = 'translate(0,0)'; knob.classList.remove('on'); set(0, 0); };
    base.addEventListener('pointerdown', e => { e.preventDefault(); active = true; knob.classList.add('on'); try { base.setPointerCapture(e.pointerId); } catch (x) { } fire('keydown', ' '); setTimeout(() => fire('keyup', ' '), 60); move(e); });
    base.addEventListener('pointermove', e => { if (active) { e.preventDefault(); move(e); } });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => base.addEventListener(ev, end)); base.addEventListener('contextmenu', e => e.preventDefault());
    return base;
  }
  Object.keys(CFG).forEach(id => {
    const sec = document.getElementById(id), cv = sec && sec.querySelector('canvas'); if (!cv) return;
    const pad = document.createElement('div'); pad.className = 'touchpad';
    CFG[id].forEach(c => {
      if (c.type === 'stick') { pad.appendChild(makeStick()); } else if (c.type === 'dpad') {
        const g = document.createElement('div'); g.className = 'tp-dpad';
        [['▲', c.up, 'tp-u'], ['◀', c.left, 'tp-l'], ['▼', c.down, 'tp-d'], ['▶', c.right, 'tp-r']].forEach(([lab, key, cl]) => { const b = mkBtn(lab, cl); bind(b, key, c.mode); g.appendChild(b); });
        pad.appendChild(g);
      } else { const b = mkBtn(c.label, c.cls); bind(b, c.key, c.mode); pad.appendChild(b); }
    });
    cv.insertAdjacentElement('afterend', pad);
  });
})();
