'use strict';
// ---------- Munch Money: eat food for coins, spend coins on fancier food ----------
(function () {
  const FOODS = [ // buying costs 'cost', eating pays 'val'
    { id: 'banana', e: '🍌', n: 'Banana', cost: 10, val: 18 },
    { id: 'hotdog', e: '🌭', n: 'Hot Dog', cost: 40, val: 75 },
    { id: 'burger', e: '🍔', n: 'Hamburger', cost: 150, val: 300 },
    { id: 'pizza', e: '🍕', n: 'Pizza Slice', cost: 500, val: 1100 },
    { id: 'taco', e: '🌮', n: 'Taco', cost: 1500, val: 3500 },
    { id: 'sushi', e: '🍣', n: 'Sushi', cost: 4000, val: 10000 },
    { id: 'steak', e: '🥩', n: 'Steak', cost: 10000, val: 27000 },
    { id: 'cake', e: '🍰', n: 'Fancy Cake', cost: 30000, val: 90000 },
    { id: 'lobster', e: '🦞', n: 'Lobster', cost: 100000, val: 330000 }
  ];
  const HELPERS = [{ ms: 0 }, { ms: 2000, cost: 500 }, { ms: 1000, cost: 3000 }, { ms: 500, cost: 15000 }];
  const el = id => document.getElementById(id);
  const fmt = n => Math.floor(n).toLocaleString();
  save.fd = save.fd || {};
  const fd = save.fd;
  const init = () => { fd.coins = fd.coins || 0; fd.total = fd.total || 0; fd.inv = fd.inv || {}; fd.helper = fd.helper || 0; fd.xp = fd.xp || 0; };
  init();
  let timer, acc = 0;

  document.querySelector('[data-game="food"]').onclick = () => {
    el('hub').hidden = true; el('food').hidden = false; render();
    timer = setInterval(helperTick, 250);
  };
  el('fback').onclick = () => { clearInterval(timer); el('food').hidden = true; el('hub').hidden = false; };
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
    const owed = Math.floor(fd.total / 500) - fd.xp; // 5 XP for every 500 coins earned
    if (owed > 0) { fd.xp += owed; addXP(owed * 5); }
    persist();
  }
  function eat(id) {
    const f = FOODS.find(x => x.id === id); if (!f || !(fd.inv[id] > 0)) return;
    fd.inv[id]--; earn(f.val); pop('+' + fmt(f.val)); el('fstatus').textContent = 'Yum! You ate a ' + f.n + ' ' + f.e + ' and earned ' + fmt(f.val) + ' coins.'; render();
  }
  function buy(id) {
    const f = FOODS.find(x => x.id === id); if (!f || fd.coins < f.cost) return;
    fd.coins -= f.cost; fd.inv[id] = (fd.inv[id] || 0) + 1; persist();
    el('fstatus').textContent = 'You bought a ' + f.n + ' ' + f.e + '. Eat it to earn ' + fmt(f.val) + ' coins!'; render();
  }
  function helperTick() {
    const h = HELPERS[fd.helper]; if (!h.ms) return;
    acc += 250; if (acc < h.ms) return; acc = 0;
    const best = FOODS.filter(f => fd.inv[f.id] > 0).sort((a, b) => b.val - a.val)[0];
    if (best) eat(best.id);
  }

  el('fplate').onclick = () => { earn(1); pop('+1'); el('fstatus').textContent = 'Crunch! +1 coin.'; render(); };

  function render() {
    el('fcoins').textContent = fmt(fd.coins); el('ftotal').textContent = fmt(fd.total);
    const shop = el('fshop'); shop.innerHTML = '';
    FOODS.forEach(f => {
      const c = document.createElement('div'); c.className = 'fcard';
      c.innerHTML = '<div class="fe">' + f.e + '</div><h4>' + f.n + '</h4><p>Costs 🪙 ' + fmt(f.cost) + '</p><p>Eat for +' + fmt(f.val) + '</p><p>In stock: <span class="stock">' + (fd.inv[f.id] || 0) + '</span></p>';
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
