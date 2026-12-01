// Bản đồ thế giới
import { S } from '../state.js';
import { LOCATIONS, LOC } from '../registry.js';
import * as G from '../game.js';
import { esc, playDialogue, toast } from '../ui.js';
import { sfx } from '../audio.js';

export function createMap(root) {
  root.classList.add('map-screen');
  function render() {
    const pins = LOCATIONS.map(L => {
      const st = S.locs[L.id];
      const state = L.comingSoon ? 'soon' : !G.locUnlocked(L.id) ? 'locked' : S.current === L.id ? 'here' : st?.done ? 'done' : 'open';
      return { L, st, state };
    });
    root.innerHTML = `
      <h2>🗺️ Bản đồ của bà</h2>
      <div class="world">
        <svg class="land" viewBox="0 0 100 70" preserveAspectRatio="none">
          <path d="M5 20 Q12 8 26 12 Q34 18 30 30 Q26 44 18 52 Q10 50 8 40 Q2 30 5 20Z"/>
          <path d="M36 14 Q46 6 58 10 Q62 18 56 24 Q60 34 52 44 Q44 40 42 30 Q34 24 36 14Z"/>
          <path d="M62 14 Q76 6 92 14 Q98 24 90 34 Q82 44 74 56 Q66 52 66 40 Q60 28 62 14Z"/>
        </svg>
        <svg class="route" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${pins.map(p => p.L.mapPos.join(',')).join(' ')}"/></svg>
        ${pins.map(p => `<button class="pin ${p.state}" data-id="${p.L.id}" style="left:${p.L.mapPos[0]}%;top:${p.L.mapPos[1]}%"><span>${p.L.flag}</span>${p.state === 'here' ? '<i>📍</i>' : ''}</button>`).join('')}
      </div>
      <div class="loc-list">${pins.map(p => `
        <div class="loc-card ${p.state}" data-id="${p.L.id}">
          <div class="flag">${p.L.flag}</div>
          <div class="lc-text"><b>${esc(p.L.name)}</b> <small>${esc(p.L.country)}</small><div class="muted">${esc(p.L.desc)}</div>
            <small>${p.state === 'soon' ? '⏳ Sắp ra mắt' : p.state === 'locked' ? `🔒 Hoàn thành ${esc(LOC[p.L.requires].name)} để mở` : p.state === 'here' ? '📍 Bạn đang ở đây' : p.state === 'done' ? '✅ Đã hoàn thành' : '✈️ Có thể đến'}
            ${p.st ? ` • Khu ${Math.min(p.st.zone + 1, p.L.zones.length)}/${p.L.zones.length}` : ''}</small></div>
          ${p.state === 'open' || p.state === 'done' ? '<button class="btn sm go">Đi</button>' : ''}
        </div>`).join('')}</div>`;
    root.querySelectorAll('.loc-card .go, .pin.open, .pin.done').forEach(b => b.onclick = () => {
      const id = b.dataset.id || b.closest('.loc-card').dataset.id;
      sfx('levelup'); G.travel(id); toast(`Đã đến ${LOC[id].name} ${LOC[id].flag}`, 'good'); window.__go('board');
    });
    root.querySelectorAll('.pin.locked, .pin.soon').forEach(b => b.onclick = () => toast(LOC[b.dataset.id].comingSoon ? 'Địa điểm này sắp ra mắt!' : 'Chưa mở khóa'));
  }
  function onShow() { if (!S.mapSeen) { S.mapSeen = true; playDialogue('mapIntro'); } render(); }
  return { render, onShow };
}
