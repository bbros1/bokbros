'use strict';
// ---------- Munch Money: eat food for coins, spend coins on fancier food ----------
(function () {
  const FOODS = [ // buying costs 'cost', eating pays 'val'
    { id: 'banana', e: '🍌', n: 'Banana', cost: 10, val: 14 },
    { id: 'hotdog', e: '🌭', n: 'Hot Dog', cost: 40, val: 56 },
    { id: 'mystery1', e: '🎁', n: 'Mystery Box', cost: 2000, val: 3000, mystery: true },
    { id: 'burger', e: '🍔', n: 'Hamburger', cost: 150, val: 200 },
    { id: 'pizza', e: '🍕', n: 'Pizza Slice', cost: 500, val: 680 },
    { id: 'taco', e: '🌮', n: 'Taco', cost: 1500, val: 2000 },
    { id: 'sushi', e: '🍣', n: 'Sushi', cost: 4000, val: 5400 },
    { id: 'steak', e: '🥩', n: 'Steak', cost: 10000, val: 13500 },
    { id: 'cake', e: '🍰', n: 'Fancy Cake', cost: 30000, val: 40000 },
    { id: 'mystery2', e: '🎁', n: 'Mystery Feast', cost: 50000, val: 90000, mystery: true },
    { id: 'lobster', e: '🦞', n: 'Lobster', cost: 100000, val: 135000 }
  ];
  const BAD_CHANCE = 0.7, PENALTY = 100000; // mystery foods: 70% chance of a RED piece that costs 100,000 coins; a good piece pays double
  const BAD_REGULAR = 0.1, REGULAR_PENALTY_X = 10; // regular foods: 10% chance of a bad piece that costs 10x the food's price
  const HELPERS = [{ ms: 0 }, { ms: 2000, cost: 500 }, { ms: 1000, cost: 3000 }, { ms: 500, cost: 15000 }];
  const el = id => document.getElementById(id);
  const fmt = n => Math.floor(n).toLocaleString();
  save.fd = save.fd || {};
  const fd = save.fd;
  const init = () => { fd.coins = fd.coins || 0; fd.total = fd.total || 0; fd.inv = fd.inv || {}; fd.helper = fd.helper || 0; fd.xp = fd.xp || 0; fd.eaten = fd.eaten || 0; };
  init();
  let timer, acc = 0;

  document.querySelector('[data-game="food"]').onclick = () => {
    el('hub').hidden = true; el('food').hidden = false; render(); hideName('food'); renderLB('food');
    timer = setInterval(helperTick, 250);
  };
  el('fback').onclick = () => { // leaving to the hub starts the next run fresh
    clearInterval(timer); acc = 0;
    Object.keys(fd).forEach(k => delete fd[k]); init(); persist();
    el('fstatus').style.color = ''; el('fstatus').textContent = 'Click the apple to take a bite and earn a coin!';
    el('food').hidden = true; el('hub').hidden = false;
  };
  el('freset').onclick = () => {
    if (!confirm('Reset all Munch Money progress? This cannot be undone.')) return;
    Object.keys(fd).forEach(k => delete fd[k]); init(); persist(); render();
  };

  function pop(text) {
    const s = document.createElement('span'); s.textContent = text; s.style.left = (Math.random() * 60 - 30) + 'px';
    el('fpop').appendChild(s); setTimeout(() => s.remove(), 900);
    const p = el('fplate'); p.classList.add('chew'); setTimeout(() => p.classList.remove('chew'), 90);
  }
  function earn(n) {
    fd.coins += n; fd.total += n;
    persist();
  }
  function bite() { // 1 XP for every 50 foods eaten (not tied to coins, so big payouts don't inflate XP)
    fd.eaten++;
    const owed = Math.floor(fd.eaten / 50) - fd.xp;
    if (owed > 0) { fd.xp += owed; addXP(owed); }
  }
  function eat(id) {
    const f = FOODS.find(x => x.id === id); if (!f || !(fd.inv[id] > 0)) return;
    if (f.mystery) { // gamble: good piece pays x2, the red piece takes 100,000 coins (never below 0)
      fd.inv[id]--; bite();
      if (Math.random() < BAD_CHANCE) {
        const loss = Math.min(fd.coins, PENALTY); fd.coins -= loss; persist();
        pop('-' + fmt(loss)); el('fstatus').style.color = '#ff4a4a';
        el('fstatus').textContent = '🔴 You ate the RED one! You lost ' + fmt(loss) + ' coins.';
      } else {
        const gain = f.val * 2; earn(gain); pop('x2! +' + fmt(gain)); el('fstatus').style.color = '#5cf07a';
        el('fstatus').textContent = '✨ Good piece! Coins times two: +' + fmt(gain) + ' coins.';
      }
      render(); return;
    }
    if (Math.random() < BAD_REGULAR) { // a bad piece hiding in regular food
      fd.inv[id]--; bite();
      const loss = Math.min(fd.coins, f.cost * REGULAR_PENALTY_X); fd.coins -= loss; persist();
      pop('-' + fmt(loss)); el('fstatus').style.color = '#ff4a4a';
      el('fstatus').textContent = '🔴 Yuck, a bad ' + f.n + '! You lost ' + fmt(loss) + ' coins.';
      render(); return;
    }
    el('fstatus').style.color = '';
    fd.inv[id]--; bite(); earn(f.val); pop('+' + fmt(f.val)); el('fstatus').textContent = 'Yum! You ate a ' + f.n + ' ' + f.e + ' and earned ' + fmt(f.val) + ' coins.'; render();
  }
  function buy(id) {
    const f = FOODS.find(x => x.id === id); if (!f || fd.coins < f.cost) return;
    fd.coins -= f.cost; fd.inv[id] = (fd.inv[id] || 0) + 1; persist();
    el('fstatus').textContent = 'You bought a ' + f.n + ' ' + f.e + '. Eat it to earn ' + fmt(f.val) + ' coins!'; render();
  }
  function helperTick() {
    const h = HELPERS[fd.helper]; if (!h.ms) return;
    acc += 250; if (acc < h.ms) return; acc = 0;
    const best = FOODS.filter(f => !f.mystery && fd.inv[f.id] > 0).sort((a, b) => b.val - a.val)[0];
    if (best) eat(best.id);
  }

  el('fsubmit').onclick = () => {
    if (!(fd.eaten > 0)) { el('fstatus').textContent = 'Eat something first, then save your score!'; return; }
    askName('food', fd.eaten, 'You have eaten ' + fmt(fd.eaten) + ' foods! Enter your name to save it to the leaderboard:');
  };
  el('fplate').onclick = () => { bite(); earn(1); pop('+1'); el('fstatus').textContent = 'Crunch! +1 coin.'; render(); };

  function render() {
    el('fcoins').textContent = fmt(fd.coins); el('ftotal').textContent = fmt(fd.total); el('featen').textContent = fmt(fd.eaten);
    const shop = el('fshop'); shop.innerHTML = '';
    FOODS.forEach(f => {
      const c = document.createElement('div'); c.className = 'fcard';
      c.innerHTML = '<div class="fe">' + f.e + '</div><h4>' + f.n + '</h4><p>Costs 🪙 ' + fmt(f.cost) + '</p><p>' + (f.mystery ? 'Good piece: +' + fmt(f.val * 2) + ' (x2)<br><b style="color:#ff6b6b">' + Math.round(BAD_CHANCE * 100) + '% RED: -' + fmt(PENALTY) + '</b>' : 'Eat for +' + fmt(f.val) + '<br><span style="color:#ff6b6b">' + Math.round(BAD_REGULAR * 100) + '% bad: -' + fmt(f.cost * REGULAR_PENALTY_X) + '</span>') + '</p><p>In stock: <span class="stock">' + (fd.inv[f.id] || 0) + '</span></p>';
      const b = document.createElement('button'); b.textContent = 'Buy'; b.disabled = fd.coins < f.cost; b.onclick = () => buy(f.id);
      const e = document.createElement('button'); e.textContent = 'Eat'; e.disabled = !(fd.inv[f.id] > 0); e.onclick = () => eat(f.id);
      c.appendChild(b); c.appendChild(e); shop.appendChild(c);
    });
    const hb = el('fhelper'), next = HELPERS[fd.helper + 1];
    hb.innerHTML = '<b>Helper</b>: ' + (fd.helper ? 'eats a food every ' + HELPERS[fd.helper].ms / 1000 + 's (level ' + fd.helper + ')' : 'none yet') + '<br>';
    if (next) { const b = document.createElement('button'); b.textContent = (fd.helper ? 'Upgrade' : 'Hire') + ' for 🪙 ' + fmt(next.cost) + ' (eats every ' + next.ms / 1000 + 's)'; b.disabled = fd.coins < next.cost;
      b.onclick = () => { fd.coins -= next.cost; fd.helper++; persist(); render(); }; hb.appendChild(b); }
    else hb.appendChild(document.createTextNode('Max level!'));
  }
})();
