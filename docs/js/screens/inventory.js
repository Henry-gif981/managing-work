// Kho chứa: cất đồ khi bảng đầy, lấy ra, mở rộng kho bằng xu
import { S } from '../state.js';
import * as G from '../game.js';
import { modal, tileHTML } from '../ui.js';

export function openInventory() {
  const m = modal('<h3>📦 Kho chứa</h3><p class="muted">Kéo món vào nút 📦 hoặc bấm "Cất" để cất. Chạm món trong kho để lấy ra bảng.</p><div class="inv-grid"></div><button class="btn buy"></button>', { cls: 'wide' });
  const grid = m.querySelector('.inv-grid'), buy = m.querySelector('.buy');
  function render() {
    let html = '';
    for (let i = 0; i < S.inventory.slots; i++) {
      const id = S.inventory.items[i];
      html += `<button class="slot" data-i="${i}">${id ? tileHTML(id) : ''}</button>`;
    }
    grid.innerHTML = html;
    buy.textContent = S.inventory.slots >= 40 ? 'Kho đã tối đa' : `➕ Mở thêm 1 ô (${G.slotPrice()} 🪙)`;
    grid.querySelectorAll('.slot').forEach(b => b.onclick = () => { if (S.inventory.items[+b.dataset.i]) { G.takeOut(+b.dataset.i); render(); } });
  }
  buy.onclick = () => { G.buySlot(); render(); };
  render();
}
