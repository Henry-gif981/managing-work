// Bảng ghép: hiển thị + kéo thả cảm ứng + bảng thông tin vật phẩm
import { S } from '../state.js';
import { ITEMS, CHAIN } from '../registry.js';
import * as G from '../game.js';
import { $, h, esc, tileHTML, burst, modal, toast } from '../ui.js';
import { sfx } from '../audio.js';
import { openStation } from './station.js';
import { openInventory } from './inventory.js';

export function createBoardView(root, key) {
  root.classList.add('board-view');
  root.innerHTML = `
    <div class="board-area"><div class="board"></div></div>
    <div class="board-tools">
      <div class="infobar"></div>
      <div class="tool-btns">
        <button class="tbtn gift-btn" title="Quà chờ">🎁<span class="badge"></span></button>
        ${key === 'main' ? '<button class="tbtn inv-btn" data-drop="inv" title="Kho chứa">📦<span class="badge"></span></button>' : ''}
      </div>
    </div>`;
  const area = $('.board-area', root), grid = $('.board', root), info = $('.infobar', root);
  const giftBtn = $('.gift-btn', root), invBtn = $('.inv-btn', root);
  let selected = -1;
  const pending = {}; // hiệu ứng chờ áp dụng ở lần vẽ tiếp theo
  const postFx = [];

  // ----- kích thước ô -----
  function layout() {
    const b = G.boardOf(key);
    const w = area.clientWidth, hh = area.clientHeight;
    if (!w || !hh) return;
    const cell = Math.floor(Math.min((w - 10) / b.cols, (hh - 10) / b.rows));
    grid.style.setProperty('--cell', Math.max(30, Math.min(cell, 92)) + 'px');
    grid.style.setProperty('--cols', b.cols);
  }
  new ResizeObserver(layout).observe(area);

  // ----- vẽ -----
  function render() {
    const b = G.boardOf(key);
    const needed = key === 'main' ? G.neededSet() : new Set();
    if (grid.children.length !== b.cells.length) {
      grid.innerHTML = b.cells.map((_, i) => `<div class="cell ${((i % b.cols) + Math.floor(i / b.cols)) % 2 ? 'alt' : ''}" data-i="${i}"></div>`).join('');
      layout();
    }
    b.cells.forEach((c, i) => {
      const el = grid.children[i];
      let html = '';
      if (c) {
        const it = ITEMS[c.i];
        let extra = '';
        if (needed.has(c.i)) extra += '<span class="need">✓</span>';
        if (it.kind === 'station' && c.c && c.c.length) extra += `<span class="inside">${c.c.length}</span>`;
        html = tileHTML(c.i, { extra });
      }
      if (el._html !== html) { el.innerHTML = html; el._html = html; }
      el.classList.toggle('sel', i === selected && !!c);
      const p = pending[i];
      if (p && el.firstElementChild) {
        const t = el.firstElementChild;
        if (p.fx !== undefined) { t.style.setProperty('--fx', p.fx); t.style.setProperty('--fy', p.fy); }
        t.classList.add(p.cls);
        t.addEventListener('animationend', () => t.classList.remove(p.cls), { once: true });
      }
      delete pending[i];
    });
    if (selected >= 0 && !b.cells[selected]) selected = -1;
    renderInfo();
    const g = S.gifts.length;
    giftBtn.querySelector('.badge').textContent = g || '';
    giftBtn.classList.toggle('has', g > 0);
    if (invBtn) invBtn.querySelector('.badge').textContent = `${S.inventory.items.length}/${S.inventory.slots}`;
    postFx.splice(0).forEach(f => f());
  }

  function cellCenter(i) {
    const r = grid.children[i]?.getBoundingClientRect();
    return r ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2, innerHeight / 2];
  }

  function renderInfo() {
    const b = G.boardOf(key);
    const c = selected >= 0 ? b.cells[selected] : null;
    if (!c) {
      info.innerHTML = `<div class="hint">${key === 'event' ? 'Ghép trên bảng sự kiện để tích điểm hội 🏮' : 'Chạm máy tạo ✨ • Kéo 2 món giống nhau để ghép'}</div>`;
      return;
    }
    const it = ITEMS[c.i], ch = CHAIN[it.chain];
    let desc = '';
    if (it.kind === 'gen') desc = 'Chạm để tạo: ' + ch.produces.map(([cid]) => CHAIN[cid].name).join(', ');
    else if (it.kind === 'chest') desc = 'Chạm để mở quà!';
    else if (it.kind === 'station') desc = 'Chạm để xem công thức • Kéo nguyên liệu vào bếp';
    else if (it.kind === 'dish') desc = 'Món nấu – dùng để giao đơn hoặc cho thú cưng ăn';
    else desc = it.level < it.max ? `Ghép 2 cái → ${ITEMS[G.nextIdOf(c.i)]?.name || '?'}` : 'Cấp tối đa! ✨';
    info.innerHTML = `
      <button class="info-tile">${tileHTML(c.i, { badge: false })}</button>
      <div class="info-text"><b>${esc(it.name)}</b> <small>${it.max > 1 ? `Cấp ${it.level}/${it.max}` : ''}</small><div class="desc">${esc(desc)}</div></div>
      <div class="info-acts">
        ${G.canSell(c.i) ? `<button class="mini sell">Bán<br>+${G.sellPrice(c.i)}🪙</button>` : ''}
        ${key === 'main' ? '<button class="mini store">Cất<br>📦</button>' : ''}
      </div>`;
    info.querySelector('.info-tile').onclick = () => showChain(it.chain);
    const sb = info.querySelector('.sell'); if (sb) sb.onclick = () => { const idx = selected; G.sell(key, idx); };
    const st = info.querySelector('.store'); if (st) st.onclick = () => G.store(key, selected);
  }

  // ----- sự kiện từ game -----
  G.on('spawn', (d) => {
    if (d.key !== key) return;
    const b = G.boardOf(key);
    pending[d.to] = { cls: 'spawn', fx: (d.from % b.cols) - (d.to % b.cols), fy: Math.floor(d.from / b.cols) - Math.floor(d.to / b.cols) };
  });
  G.on('swap', (d) => {
    if (d.key !== key) return; const b = G.boardOf(key);
    pending[d.to] = { cls: 'slide', fx: (d.from % b.cols) - (d.to % b.cols), fy: Math.floor(d.from / b.cols) - Math.floor(d.to / b.cols) };
  });
  G.on('merge', (d) => {
    if (d.key !== key) return;
    d.at.forEach(i => { pending[i] = { cls: 'merged' }; postFx.push(() => { const [x, y] = cellCenter(i); burst(x, y, { n: d.big ? 16 : 9 }); }); });
    selected = d.at[0];
  });
  G.on('fx', (d) => {
    if (d.key !== key) return;
    if (d.type === 'insert') pending[d.at] = { cls: 'gulp' };
    if (d.type === 'chest') postFx.push(() => { const [x, y] = cellCenter(d.at); burst(x, y, { n: 14, chars: ['🎉', '✨', '🪙'] }); });
  });
  G.on('delivered', (d) => {
    if (key !== 'main') return;
    d.at.forEach(i => { const [x, y] = cellCenter(i); burst(x, y, { n: 8, chars: ['💖', '✨'] }); });
  });
  G.on('board', (d) => { if (d.key === key) render(); });
  G.on('gifts', render); G.on('inv', render); G.on('orders', () => key === 'main' && render());

  // ----- chạm & kéo -----
  let drag = null;
  grid.addEventListener('pointerdown', (e) => {
    const cellEl = e.target.closest('.cell'); if (!cellEl || drag) return;
    const i = +cellEl.dataset.i; const b = G.boardOf(key);
    if (!b.cells[i]) { selected = -1; render(); return; }
    drag = { i, x0: e.clientX, y0: e.clientY, started: false, id: e.pointerId, el: cellEl };
    try { grid.setPointerCapture(e.pointerId); } catch (_) {}
  });
  grid.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.started) {
      if (Math.hypot(dx, dy) < 9) return;
      drag.started = true;
      const b = G.boardOf(key);
      const tile = drag.el.firstElementChild;
      const r = tile.getBoundingClientRect();
      drag.ghost = h(`<div class="drag-ghost" style="width:${r.width}px;height:${r.height}px;--cell:${r.width}px">${tileHTML(b.cells[drag.i].i)}</div>`);
      drag.offX = r.width / 2; drag.offY = r.height * 0.8;
      document.body.append(drag.ghost);
      drag.el.classList.add('dragging');
      selected = drag.i; renderInfo();
      $$cells().forEach(el => el.classList.toggle('match', +el.dataset.i !== drag.i && G.canMerge(b.cells[drag.i], b.cells[+el.dataset.i])));
    }
    drag.ghost.style.transform = `translate(${e.clientX - drag.offX}px, ${e.clientY - drag.offY}px) scale(1.12)`;
    const t = targetAt(e.clientX, e.clientY);
    if (t !== drag.hover) {
      if (drag.hover >= 0 && grid.children[drag.hover]) grid.children[drag.hover].classList.remove('hover');
      drag.hover = t; if (t >= 0) grid.children[t].classList.add('hover');
    }
    if (invBtn) invBtn.classList.toggle('hover', overInv(e.clientX, e.clientY));
  });
  const $$cells = () => [...grid.children];
  function targetAt(x, y, d = drag) {
    // trừ đi phần nâng ghost lên trên ngón tay
    const r = grid.getBoundingClientRect(); const b = G.boardOf(key);
    const cy = y - d.offY + (d.ghost ? d.ghost.offsetHeight / 2 : 0);
    const cw = r.width / b.cols, chh = r.height / b.rows;
    const col = Math.floor((x - r.left) / cw), row = Math.floor((cy - r.top) / chh);
    if (col < 0 || row < 0 || col >= b.cols || row >= b.rows) return -1;
    return row * b.cols + col;
  }
  function overInv(x, y) {
    if (!invBtn) return false; const r = invBtn.getBoundingClientRect();
    return x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6;
  }
  function endDrag(e, cancel) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.started) { if (!cancel) tap(d.i); return; }
    d.el.classList.remove('dragging');
    $$cells().forEach(el => el.classList.remove('match', 'hover'));
    if (invBtn) invBtn.classList.remove('hover');
    if (!cancel && overInv(e.clientX, e.clientY)) { d.ghost.remove(); G.store(key, d.i); return; }
    const t = cancel ? -1 : targetAt(e.clientX, e.clientY, d);
    if (t < 0 || t === d.i) {
      // bay về chỗ cũ
      const r = d.el.getBoundingClientRect();
      d.ghost.style.transition = 'transform .18s ease-out';
      d.ghost.style.transform = `translate(${r.left + (r.width - d.ghost.offsetWidth) / 2}px, ${r.top + (r.height - d.ghost.offsetHeight) / 2}px)`;
      setTimeout(() => d.ghost.remove(), 190);
      return;
    }
    d.ghost.remove();
    const res = G.drop(key, d.i, t);
    if (res === 'move' || res === 'swap') { selected = t; render(); }
  }
  grid.addEventListener('pointerup', (e) => endDrag(e, false));
  grid.addEventListener('pointercancel', (e) => endDrag(e, true));

  function tap(i) {
    const b = G.boardOf(key), c = b.cells[i]; if (!c) return;
    const it = ITEMS[c.i];
    selected = i;
    if (it.kind === 'gen') { G.tapGenerator(key, i); const t = grid.children[i].firstElementChild; t && t.classList.remove('press'); void t?.offsetWidth; t && t.classList.add('press'); return; }
    if (it.kind === 'chest') { G.openChest(key, i); return; }
    if (it.kind === 'station') { render(); openStation(key, i); return; }
    sfx('tap');
    const t = grid.children[i].firstElementChild; if (t) { t.classList.remove('wiggle'); void t.offsetWidth; t.classList.add('wiggle'); }
    render();
  }

  giftBtn.onclick = () => { if (!S.gifts.length) { toast('Chưa có quà chờ. Lên cấp, hoàn thành khu và sự kiện để nhận quà!'); return; } G.popGift(key); };
  if (invBtn) invBtn.onclick = () => openInventory();

  render();
  return { render, layout, deselect() { selected = -1; render(); } };
}

export function showChain(chainId) {
  const ch = CHAIN[chainId];
  const html = ch.ids.map((id, k) => `${k ? '<span class="arrow">›</span>' : ''}<div class="chain-it">${tileHTML(id, { hidden: !S.discovered[id] })}<small>${S.discovered[id] ? esc(ITEMS[id].name) : '???'}</small></div>`).join('');
  modal(`<h3>${esc(ch.name)}</h3><div class="chain-row">${html}</div>`, { cls: 'wide' });
}
