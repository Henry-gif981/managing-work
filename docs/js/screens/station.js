// Bếp nấu: xem công thức, nguyên liệu bên trong, bấm Nấu (vài giây animation)
import { S } from '../state.js';
import { ITEMS, RECIPES } from '../registry.js';
import * as G from '../game.js';
import { modal, tileHTML, esc } from '../ui.js';
import { sfx } from '../audio.js';

export function openStation(key, idx) {
  const m = modal('<div class="station"></div>', { cls: 'wide' });
  const box = m.querySelector('.station');
  let cooking = false;
  function render() {
    const cell = G.boardOf(key).cells[idx];
    if (!cell || ITEMS[cell.i].kind !== 'station') { m.close(); return; }
    const st = ITEMS[cell.i];
    const rs = G.stationRecipes(cell.i);
    const locked = RECIPES.filter(r => r.loc === S.current && r.station > st.level);
    const inside = cell.c || [];
    box.innerHTML = `
      <h3>${st.e} ${esc(st.name)} <small>cấp ${st.level}/${st.max}</small></h3>
      <div class="inside-row">${inside.length ? inside.map(id => tileHTML(id, { cls: 'sm' })).join('') : '<span class="muted">Bếp trống – kéo nguyên liệu từ bảng vào bếp nhé!</span>'}
        ${inside.length ? '<button class="mini eject">Lấy ra</button>' : ''}</div>
      <div class="recipes">${rs.map(r => {
        const ok = G.canCook(cell, r);
        return `<div class="recipe ${ok ? 'ok' : ''}">
          <div class="r-out">${tileHTML('dish_' + r.id + ':1', { badge: false, hidden: !S.discovered['dish_' + r.id + ':1'] })}<b>${esc(r.name)}</b></div>
          <div class="r-needs">${r.needs.map(id => `<div class="need-it ${inside.includes(id) ? 'have' : ''}">${tileHTML(id, { cls: 'sm', hidden: !S.discovered[id] })}</div>`).join('')}</div>
          <button class="btn cook" data-r="${r.id}" ${ok ? '' : 'disabled'}>Nấu</button>
          <div class="cookbar"><i></i></div>
        </div>`; }).join('')}
      ${locked.length ? `<div class="muted">🔒 ${locked.length} công thức nữa – ghép 2 ${esc(st.name)} để nâng cấp bếp.</div>` : ''}
      </div>`;
    const ej = box.querySelector('.eject'); if (ej) ej.onclick = () => { G.ejectStation(key, idx); render(); };
    box.querySelectorAll('.cook').forEach(b => b.onclick = () => {
      if (cooking) return; cooking = true;
      const rec = b.closest('.recipe'); rec.classList.add('cooking');
      sfx('cook');
      setTimeout(() => { cooking = false; G.cook(key, idx, b.dataset.r); render(); }, 1400);
    });
  }
  render();
}
