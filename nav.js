'use strict';
// Browser Back button returns to the hub instead of leaving the site.
(function () {
  const secs = Array.from(document.querySelectorAll('section[id]')).filter(s => s.querySelector('.back'));
  let pushed = false;
  const visible = () => secs.find(s => !s.hidden);
  new MutationObserver(() => {
    const cur = visible();
    if (cur && !pushed) { history.pushState({ game: cur.id }, ''); pushed = true; }
    else if (!cur && pushed) { pushed = false; if (history.state && history.state.game) history.back(); }
  }).observe(document.body, { attributes: true, attributeFilter: ['hidden'], subtree: true });
  window.addEventListener('popstate', () => {
    const cur = visible(); if (!cur) return;
    pushed = false; const b = cur.querySelector('.back'); if (b) b.click();
  });
})();
