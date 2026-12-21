'use strict';
// ---------- Rock Paper Scissors+ ----------
(function () {
  const E = { rock: '✊', paper: '✋', scissors: '✌️' };
  const beats = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
  const keys = ['rock', 'paper', 'scissors'];
  const counterTo = m => keys.find(k => beats[k] === m); // the move that beats m
  let me, cpu, target, over, armed, pw, last, counts, trans;
  const el = id => document.getElementById(id);

  document.querySelector('[data-game="rps"]').onclick = () => { el('hub').hidden = true; el('rps').hidden = false; newMatch(); };
  el('rback').onclick = () => { el('rps').hidden = true; el('hub').hidden = false; };
  ['ropp', 'rlen', 'rpow'].forEach(id => el(id).addEventListener('change', newMatch));
  el('rnew').onclick = newMatch;

  const choices = el('rchoices');
  keys.forEach(k => { const b = document.createElement('button'); b.textContent = E[k]; b.title = k; b.onclick = () => play(k); choices.appendChild(b); });

  function newMatch() {
    me = 0; cpu = 0; over = false; armed = null;
    target = (+el('rlen').value + 1) / 2;
    const p = el('rpow').checked ? 1 : 0;
    pw = { shield: p, double: p };
    last = null; counts = { rock: 0, paper: 0, scissors: 0 };
    trans = { rock: { rock: 0, paper: 0, scissors: 0 }, paper: { rock: 0, paper: 0, scissors: 0 }, scissors: { rock: 0, paper: 0, scissors: 0 } };
    el('r-me').textContent = '?'; el('r-cpu').textContent = '?';
    el('r-me').className = 'rhand'; el('r-cpu').className = 'rhand';
    el('rstatus').textContent = 'First to ' + target + ' round wins. Pick your move!';
    hideName('rps'); renderLB('rps');
    render();
  }

  function cpuPick() {
    const total = counts.rock + counts.paper + counts.scissors;
    if (el('ropp').value === 'random' || !total || Math.random() < 0.15) return keys[Math.floor(Math.random() * 3)];
    const table = last && trans[last][keys.reduce((a, b) => trans[last][a] >= trans[last][b] ? a : b)] > 0 ? trans[last] : counts;
    const predicted = keys.reduce((a, b) => table[a] >= table[b] ? a : b); // the move you're most likely to play next
    return counterTo(predicted);
  }

  function play(choice) {
    if (over) return;
    const c = cpuPick();
    if (last) trans[last][choice]++;
    counts[choice]++; last = choice;
    let result = choice === c ? 'tie' : (beats[choice] === c ? 'win' : 'lose');
    let note = '';
    if (result === 'lose' && armed === 'shield') { result = 'tie'; pw.shield--; armed = null; note = ' Shield blocked the loss!'; }
    let pts = 1;
    if (result === 'win' && armed === 'double') { pts = 2; pw.double--; armed = null; note = ' Double: that round counts twice!'; }
    if (result === 'win') me += pts; else if (result === 'lose') cpu += 1;
    el('r-me').textContent = E[choice]; el('r-cpu').textContent = E[c];
    el('r-me').className = 'rhand' + (result === 'win' ? ' win' : result === 'lose' ? ' lose' : '');
    el('r-cpu').className = 'rhand' + (result === 'lose' ? ' win' : result === 'win' ? ' lose' : '');
    el('rstatus').textContent = (result === 'win' ? 'You win the round!' : result === 'lose' ? 'Computer wins the round.' : "It's a tie.") + note;
    if (me >= target || cpu >= target) finish();
    render();
  }

  function finish() {
    over = true; armed = null;
    const smart = el('ropp').value === 'smart';
    if (me >= target) {
      const xp = smart ? 60 : 25; save.rpsW = (save.rpsW || 0) + 1; save.rpsStreak = (save.rpsStreak || 0) + 1; persist(); addXP(xp);
      askName('rps', save.rpsStreak);
      el('rstatus').textContent = 'You won the match ' + me + '-' + cpu + '! +' + xp + ' XP';
    } else {
      const prev = save.rpsStreak || 0;
      save.rpsL = (save.rpsL || 0) + 1; save.rpsStreak = 0; persist(); addXP(5);
      if (prev > 0) askName('rps', prev);
      el('rstatus').textContent = 'Computer won the match ' + cpu + '-' + me + '. +5 XP. Try again!';
    }
  }

  function render() {
    el('rs-me').textContent = me; el('rs-cpu').textContent = cpu;
    el('rw').textContent = save.rpsW || 0; el('rl').textContent = save.rpsL || 0; el('rstreak').textContent = save.rpsStreak || 0;
    choices.querySelectorAll('button').forEach(b => { b.disabled = over; });
    const P = el('rpowers'); P.innerHTML = '';
    if (el('rpow').checked) {
      for (const [key, label] of [['shield', 'Shield'], ['double', 'Double']]) {
        const b = document.createElement('button');
        b.className = 'pbtn' + (armed === key ? ' armed' : '');
        b.textContent = label + ' x' + pw[key];
        b.disabled = over || pw[key] < 1;
        b.onclick = () => { armed = armed === key ? null : key; render(); };
        P.appendChild(b);
      }
    }
  }
})();
