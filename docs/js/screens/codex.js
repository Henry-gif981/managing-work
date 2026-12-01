// Bách khoa công thức (sổ sưu tập) + nhật ký cốt truyện
import { S } from '../state.js';
import { ITEMS, CHAIN, LOC } from '../registry.js';
import { DIALOGUES } from '../data/story.js';
import { esc, tileHTML, playDialogue, modal, fmt } from '../ui.js';

const GROUPS = [
  ['home', '🇻🇳 Làng Gió'], ['italy', '🇮🇹 Toscana'], ['japan', '🇯🇵 Kyoto'], ['event', '🏮 Sự kiện'], ['special', '✨ Máy tạo, bếp & quà'], ['dish', '🍜 Món nấu'],
];
function groupOf(ch) {
  if (ch.kind === 'dish') return 'dish';
  if (ch.kind === 'gen' && ch.loc !== 'event') return 'special';
  if (ch.kind === 'chest' || ch.kind === 'station') return 'special';
  return ch.loc;
}

export function createCodex(root) {
  root.classList.add('codex');
  let tab = 'items', group = 'home';
  function render() {
    const all = Object.keys(ITEMS), got = all.filter(id => S.discovered[id]).length;
    let body = '';
    if (tab === 'items') {
      const chains = Object.values(CHAIN).filter(c => groupOf(c) === group);
      body = `<div class="chips">${GROUPS.map(([g, n]) => `<button class="chip ${g === group ? 'on' : ''}" data-g="${g}">${n}</button>`).join('')}</div>` +
        chains.map(c => {
          const n = c.ids.filter(id => S.discovered[id]).length;
          return `<div class="cx-chain"><div class="cx-name">${esc(c.name)} <small>${n}/${c.ids.length}</small></div>
          <div class="cx-row">${c.ids.map(id => `<button class="cx-it" data-id="${id}">${tileHTML(id, { cls: 'sm', hidden: !S.discovered[id] })}</button>`).join('')}</div></div>`;
        }).join('');
    } else if (tab === 'story') {
      const list = Object.entries(DIALOGUES).filter(([id]) => S.seen[id]);
      body = list.length ? list.map(([id, d]) => `<button class="story-row" data-d="${id}"><span>📖</span><b>${esc(fmt(d.title))}</b>${d.chapter ? `<small>Chương ${d.chapter}</small>` : ''}</button>`).join('') : '<p class="muted">Chưa có hồi ức nào.</p>';
    } else {
      const s = S.stats;
      body = `<div class="stats">
        <div><b>${S.player.level}</b><small>Cấp</small></div><div><b>${s.merges}</b><small>Lần ghép</small></div>
        <div><b>${s.orders}</b><small>Đơn đã giao</small></div><div><b>${s.cooked}</b><small>Món đã nấu</small></div>
        <div><b>${s.spawned}</b><small>Lần bấm máy</small></div><div><b>${got}</b><small>Vật phẩm khám phá</small></div></div>`;
    }
    root.innerHTML = `<h2>📖 Bách khoa công thức</h2>
      <div class="progress-line"><div class="bar"><i style="width:${got / all.length * 100}%"></i></div><small>${got}/${all.length} vật phẩm</small></div>
      <div class="tabs"><button class="tab ${tab === 'items' ? 'on' : ''}" data-t="items">Vật phẩm</button><button class="tab ${tab === 'story' ? 'on' : ''}" data-t="story">Cốt truyện</button><button class="tab ${tab === 'stats' ? 'on' : ''}" data-t="stats">Thống kê</button></div>
      <div class="cx-body">${body}</div>`;
    root.querySelectorAll('.tab').forEach(b => b.onclick = () => { tab = b.dataset.t; render(); });
    root.querySelectorAll('.chip').forEach(b => b.onclick = () => { group = b.dataset.g; render(); });
    root.querySelectorAll('.story-row').forEach(b => b.onclick = () => playDialogue(b.dataset.d, { force: true }));
    root.querySelectorAll('.cx-it').forEach(b => b.onclick = () => {
      const it = ITEMS[b.dataset.id]; const known = S.discovered[it.id];
      modal(`<div class="center">${tileHTML(it.id, { cls: 'big', hidden: !known })}<h3>${known ? esc(it.name) : '???'}</h3><p class="muted">${esc(CHAIN[it.chain].name)}${it.max > 1 ? ` • Cấp ${it.level}/${it.max}` : ''}</p>${known ? '' : '<p>Hãy ghép để khám phá!</p>'}</div>`);
    });
  }
  return { render, onShow: render };
}
