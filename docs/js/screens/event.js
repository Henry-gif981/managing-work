// Sự kiện: bảng ghép riêng + thanh mốc phần thưởng
import { S, save } from '../state.js';
import { ITEMS } from '../registry.js';
import { PET } from '../data/events.js';
import * as G from '../game.js';
import { $, esc, playDialogue, confetti, confirmBox } from '../ui.js';
import { createBoardView } from './board.js';

function rewardIcon(r) {
  const p = [];
  if (r.coins) p.push(`🪙${r.coins}`); if (r.stars) p.push(`⭐${r.stars}`);
  if (r.gift) p.push(r.gift.map(id => ITEMS[id].e).join(''));
  if (r.hat) p.push(PET.hats[r.hat].e || '🎩');
  return p.join(' ');
}

export function createEvent(root) {
  root.classList.add('event-screen');
  root.innerHTML = `<div class="ev-head"></div><div class="ev-track"></div><div class="ev-board"></div>`;
  const head = $('.ev-head', root), track = $('.ev-track', root);
  let view = null;
  function renderHead() {
    const ev = G.eventData(), pts = S.event.points, ms = ev.milestones;
    const allDone = S.event.claimed.length === ms.length;
    const next = ms.find(m => m.pts > pts);
    head.innerHTML = `<div class="ev-title">${ev.icon} ${esc(ev.name)} <small>${S.event.round > 1 ? `• vòng ${S.event.round}` : ''}</small></div>
      <div class="ev-pts"><b>${pts}</b> điểm hội ${next ? `<small>• mốc tiếp: ${next.pts}</small>` : '<small>• đã qua mọi mốc!</small>'}</div>
      ${allDone ? '<button class="btn sm again">Chơi lại vòng mới 🔁</button>' : ''}`;
    const top = ms[ms.length - 1].pts;
    track.innerHTML = `<div class="track-line"><i style="width:${Math.min(100, pts / top * 100)}%"></i></div>
      <div class="ms-row">${ms.map((m, k) => {
        const reached = pts >= m.pts, claimed = S.event.claimed.includes(k);
        return `<button class="ms ${reached ? 'reached' : ''} ${claimed ? 'claimed' : ''}" data-k="${k}" ${reached && !claimed ? '' : 'disabled'}>
          <span class="ms-r">${claimed ? '✅' : rewardIcon(m.reward)}</span><small>${m.pts}</small></button>`; }).join('')}</div>`;
    track.querySelectorAll('.ms:not([disabled])').forEach(b => b.onclick = () => { G.claimMilestone(+b.dataset.k); if (S.event.claimed.length === ms.length) confetti(); renderHead(); });
    const again = head.querySelector('.again');
    if (again) again.onclick = async () => { if (await confirmBox('Bắt đầu vòng sự kiện mới? Bảng sự kiện sẽ làm lại từ đầu (quà đã nhận vẫn giữ).', 'Chơi lại')) { G.restartEvent(); renderHead(); } };
  }
  G.on('eventPts', renderHead); G.on('event', renderHead);
  function onShow() {
    if (!view) view = createBoardView($('.ev-board', root), 'event');
    if (!S.event.seen) { S.event.seen = true; save(); playDialogue(G.eventData().intro); }
    renderHead(); view.render(); view.layout();
  }
  return { onShow, render: () => { renderHead(); view && view.render(); } };
}
