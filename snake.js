'use strict';
// ---------- Snake: 24x24, walls and self are deadly ----------
(function () {
  const G = 24, CELL = 20;
  const cv = document.getElementById('scanvas'), ctx = cv.getContext('2d');
  let snake, dir, queue, fruit, score, alive, started, timer, level, lives;
  const speed = lv => Math.max(60, Math.round(200 - (lv - 1) * 15.5)); // ms per step: 200 (slow) down to ~60 (fast) at level 10
  const hud = () => {
    document.getElementById('slevel').textContent = level;
    document.getElementById('slives').textContent = '❤'.repeat(lives) || '-';
    document.getElementById('sscore').textContent = score;
  };
  const startPos = () => { snake = [{ x: 12, y: 12 }, { x: 11, y: 12 }, { x: 10, y: 12 }]; dir = { x: 1, y: 0 }; queue = []; started = false; };

  document.querySelector('[data-game="snake"]').onclick = () => {
    document.getElementById('hub').hidden = true;
    document.getElementById('snake').hidden = false;
    reset();
  };
  document.getElementById('sback').onclick = () => {
    clearInterval(timer);
    document.getElementById('snake').hidden = true;
    document.getElementById('hub').hidden = false;
  };

  function reset() {
    clearInterval(timer);
    startPos(); score = 0; level = 1; lives = 2; alive = true;
    placeFruit(); hud(); renderLB('snake'); hideName('snake');
    document.getElementById('sbest').textContent = save.snakeBest || 0;
    document.getElementById('sstatus').textContent = 'Press an arrow key or WASD to start';
    draw();
  }

  function placeFruit() {
    const free = [];
    for (let x = 0; x < G; x++) for (let y = 0; y < G; y++)
      if (!snake.some(s => s.x === x && s.y === y)) free.push({ x, y });
    fruit = free.length ? free[Math.floor(Math.random() * free.length)] : null;
  }

  function steer(dx, dy) {
    if (!alive) return;
    const last = queue.length ? queue[queue.length - 1] : dir;
    if (dx === -last.x && dy === -last.y) return; // no 180-degree turns
    if (dx === last.x && dy === last.y) return;
    if (queue.length < 3) queue.push({ x: dx, y: dy });
    if (!started) { started = true; document.getElementById('sstatus').textContent = 'Go!'; timer = setInterval(tick, speed(level)); }
  }

  function tick() {
    if (queue.length) dir = queue.shift();
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    const eating = fruit && head.x === fruit.x && head.y === fruit.y;
    // tail moves away this tick unless we eat, so it's safe to step onto it
    const body = eating ? snake : snake.slice(0, -1);
    const hitWall = head.x < 0 || head.y < 0 || head.x >= G || head.y >= G;
    const hitSelf = body.some(s => s.x === head.x && s.y === head.y);
    if (hitWall || hitSelf) return die(hitWall ? 'You hit the wall!' : 'You ran into yourself!');
    snake.unshift(head);
    if (eating) {
      score++;
      const newLevel = 1 + Math.floor(score / 5);
      if (newLevel > level) { level = newLevel; clearInterval(timer); timer = setInterval(tick, speed(level)); document.getElementById('sstatus').textContent = 'Level ' + level + '! Faster...'; }
      hud();
      placeFruit();
      if (!fruit) return die('You filled the whole board. Perfect!');
    } else snake.pop();
    draw();
  }

  function die(msg) {
    clearInterval(timer);
    lives--;
    if (lives > 0) { // lose a life, respawn, keep score and level
      startPos();
      if (fruit && snake.some(s => s.x === fruit.x && s.y === fruit.y)) placeFruit();
      hud();
      document.getElementById('sstatus').textContent = msg + ' ' + lives + (lives === 1 ? ' life' : ' lives') + ' left. Press a key to continue.';
      draw();
      return;
    }
    alive = false; hud();
    const xp = score * 2;
    if (score > (save.snakeBest || 0)) { save.snakeBest = score; document.getElementById('sbest').textContent = score; }
    persist();
    if (score > 0) askName('snake', score);
    if (xp) addXP(xp);
    document.getElementById('sstatus').textContent = msg + ' Score ' + score + (xp ? ' (+' + xp + ' XP)' : '') + '. Press Space to retry.';
    draw();
  }

  function draw() {
    ctx.fillStyle = '#0e0e1e'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = '#16162e';
    for (let x = 0; x < G; x++) for (let y = 0; y < G; y++) if ((x + y) % 2) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
    if (fruit) { ctx.fillStyle = '#ff4a4a'; ctx.beginPath(); ctx.arc(fruit.x * CELL + CELL / 2, fruit.y * CELL + CELL / 2, CELL / 2 - 3, 0, 7); ctx.fill(); }
    // body: thick rounded segments with alternating scale bands, tapering toward the tail
    const n = snake.length, ctr = s => [s.x * CELL + CELL / 2, s.y * CELL + CELL / 2];
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = n - 1; i > 0; i--) {
      const [x1, y1] = ctr(snake[i]), [x2, y2] = ctr(snake[i - 1]);
      ctx.strokeStyle = alive ? (i % 2 ? '#2fbf4a' : '#3ddc5a') : (i % 2 ? '#555' : '#666');
      ctx.lineWidth = CELL * (0.5 + 0.35 * (1 - i / n));
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    // head with eyes and a flicking tongue
    const [hx, hy] = ctr(snake[0]), px = -dir.y, py = dir.x;
    if (alive) {
      ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 2;
      const tx = hx + dir.x * 14, ty = hy + dir.y * 14;
      ctx.beginPath(); ctx.moveTo(hx + dir.x * 8, hy + dir.y * 8); ctx.lineTo(tx, ty);
      ctx.moveTo(tx, ty); ctx.lineTo(tx + dir.x * 4 + px * 3, ty + dir.y * 4 + py * 3);
      ctx.moveTo(tx, ty); ctx.lineTo(tx + dir.x * 4 - px * 3, ty + dir.y * 4 - py * 3);
      ctx.stroke();
    }
    ctx.fillStyle = alive ? '#5cf07a' : '#777';
    ctx.beginPath(); ctx.arc(hx, hy, CELL * 0.6, 0, 7); ctx.fill();
    for (const side of [1, -1]) {
      const ex = hx + dir.x * 3 + px * 5 * side, ey = hy + dir.y * 3 + py * 5 * side;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey, 3.2, 0, 7); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(ex + dir.x * 1, ey + dir.y * 1, 1.6, 0, 7); ctx.fill();
    }
  }

  document.addEventListener('keydown', e => {
    if (document.getElementById('snake').hidden) return;
    const k = e.key.toLowerCase();
    const map = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
    if (map[k]) { e.preventDefault(); steer(...map[k]); }
    else if (k === ' ') { e.preventDefault(); reset(); }
  });

  let t0;
  cv.addEventListener('touchstart', e => { t0 = e.touches[0]; }, { passive: true });
  cv.addEventListener('touchend', e => {
    if (!t0) return;
    const t = e.changedTouches[0], dx = t.clientX - t0.clientX, dy = t.clientY - t0.clientY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) { if (!alive) reset(); return; }
    Math.abs(dx) > Math.abs(dy) ? steer(Math.sign(dx), 0) : steer(0, Math.sign(dy));
  });
})();
