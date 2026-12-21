'use strict';
// Tiny Supabase helper (no libraries). Usage:
//   await db.insert('scores', { game: 'snake', name: 'Bob', score: 12 });
//   const rows = await db.select('scores', 'game=eq.snake&order=score.desc&limit=10');
const db = (() => {
  const base = () => window.SUPABASE_URL + '/rest/v1/';
  const headers = extra => Object.assign({
    apikey: window.SUPABASE_KEY,
    Authorization: 'Bearer ' + window.SUPABASE_KEY,
    'Content-Type': 'application/json'
  }, extra);
  async function call(path, opts) {
    if (!window.SUPABASE_KEY || window.SUPABASE_KEY.startsWith('PASTE_')) throw new Error('Supabase key not set in config.js');
    const r = await fetch(base() + path, opts);
    if (!r.ok) throw new Error('Supabase ' + r.status + ': ' + (await r.text()));
    const t = await r.text();
    return t ? JSON.parse(t) : null;
  }
  return {
    select: (table, query = '') => call(table + (query ? '?' + query : ''), { headers: headers() }),
    insert: (table, row) => call(table, { method: 'POST', headers: headers({ Prefer: 'return=representation' }), body: JSON.stringify(row) })  };
})();
