// Thanh đơn hàng phía trên bảng
import { S } from '../state.js';
import * as G from '../game.js';
import { tileHTML, esc, flyTo, $, h } from '../ui.js';
import { sfx } from '../audio.js';

export function createOrders(root) {
  root.classList.add('orders');
  function render() {
    const st = G.curLoc(); const counts = G.boardCounts('main');
    const sorted = [...st.orders].sort((a, b) => G.orderReady(b, counts) - G.orderReady(a, counts));
    root.innerHTML = sorted.map(o => {
      const ready = G.orderReady(o, counts);
      return `<div class="order ${ready ? 'ready' : ''}" data-id="${o.id}">
        <div class="o-who"><span class="o-ava">${o.who[0]}</span><small>${esc(o.who[1])}</small></div>
        <div class="o-needs">${o.needs.map(id => `<div class="o-need ${counts[id] ? 'have' : ''}">${tileHTML(id, { cls: 'sm', hidden: !S.discovered[id] })}${counts[id] ? '<i>✓</i>' : ''}</div>`).join('')}</div>
        <div class="o-foot">
          <span class="o-rew">🪙${o.reward.coins} ⭐${o.reward.stars}</span>
          ${ready ? '<button class="btn sm go">Giao</button>' : '<button class="skip" title="Đổi đơn khác">↻</button>'}
        </div>
      </div>`;
    }).join('');
    root.querySelectorAll('.order').forEach(card => {
      const id = +card.dataset.id;
      const go = card.querySelector('.go');
      if (go) go.onclick = () => {
        card.classList.add('leaving');
        flyTo(card, $('#hud-coins'), '🪙', 5); flyTo(card, $('#hud-stars'), '⭐', 3);
        setTimeout(() => G.deliver(id), 260);
      };
      const sk = card.querySelector('.skip');
      if (sk) sk.onclick = () => { sfx('page'); G.skipOrder(id); };
      card.querySelectorAll('.o-need').forEach((n, k) => n.onclick = () => {
        // chạm vào món cần → hiện tên
        const o = st.orders.find(x => x.id === id); const iid = o.needs[k];
        import('./board.js').then(m => m.showChain(iid.split(':')[0]));
      });
    });
  }
  G.on('orders', render); G.on('board', (d) => d.key === 'main' && render()); G.on('travel', render);
  render();
  return { render };
}
