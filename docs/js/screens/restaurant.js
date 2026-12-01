// Màn hình nhà hàng: cảnh vẽ bằng CSS/emoji + nhiệm vụ trang trí bằng sao
import { S } from '../state.js';
import { LOC } from '../registry.js';
import * as G from '../game.js';
import { $, h, esc, modal, burst, confetti, playDialogue, toast } from '../ui.js';
import { sfx } from '../audio.js';

const FLOORS = {
  dust: 'repeating-linear-gradient(90deg,#B7A58F 0 14%,#AE9B85 14% 15%), #B7A58F',
  grass: 'radial-gradient(circle at 20% 30%,#9ED67A 0 6%,transparent 7%),radial-gradient(circle at 70% 60%,#8CCB6A 0 5%,transparent 6%),linear-gradient(#A8DC86,#86C463)',
  wood: 'repeating-linear-gradient(90deg,#D9A577 0 12%,#C99266 12% 12.6%,#DDAB7E 12.6% 25%,#C99266 25% 25.6%)',
  checker: 'repeating-conic-gradient(#FFF6E8 0 25%,#F2B8A2 0 50%) 0 0/16% 34%',
  tile: 'radial-gradient(circle,#7FB8D8 0 18%,transparent 19%) 0 0/12.5% 28%,radial-gradient(circle,#F6C66B 0 8%,transparent 9%) 0 0/12.5% 28%,#FBF1E0',
  stone: 'radial-gradient(ellipse at 30% 40%,#D9D4CC 0 30%,transparent 32%) 0 0/18% 36%,radial-gradient(ellipse at 70% 70%,#CFC8BD 0 28%,transparent 30%) 0 0/18% 36%,#BDB4A7',
  terracotta: 'repeating-conic-gradient(#E39A6B 0 25%,#D88A5B 0 50%) 0 0/14% 30%',
  tatami: 'repeating-linear-gradient(90deg,#D8D29A 0 1.2%,#CFC98E 1.2% 2.4%), linear-gradient(90deg,#3F5A3A 0 1%,transparent 1% 49%,#3F5A3A 49% 50%,transparent 50% 99%,#3F5A3A 99%)',
  path: 'radial-gradient(ellipse at 50% 50%,#E9DCC6 0 22%,transparent 23%) 0 0/20% 40%,linear-gradient(#A8DC86,#8CCB6A)',
  sand: 'repeating-radial-gradient(ellipse at 50% 120%,#EFE3C8 0 3%,#E4D5B4 3% 4%)',
};
function wallBg(w) {
  if (w === 'sky') return 'linear-gradient(#9FD8FF,#DDF2FF 80%,#F2FAFF)';
  if (w === 'night') return 'linear-gradient(#1E2752,#3F4E8C)';
  return `repeating-linear-gradient(90deg, ${w} 0 10%, color-mix(in srgb, ${w} 92%, #000) 10% 10.4%)`;
}

function sceneState(locId, z) {
  const L = LOC[locId], zone = L.zones[z], st = S.locs[locId];
  let wall = zone.wall, floor = zone.floor;
  const removed = new Set(); const objs = [];
  for (const t of zone.tasks) {
    if (st.tasks[t.id] === undefined) continue;
    const style = t.styles ? t.styles[st.tasks[t.id]] || t.styles[0] : null;
    (t.remove || []).forEach(id => removed.add(id));
    if (t.wall) wall = style?.wall || t.wall;
    if (t.floor) floor = style?.floor || t.floor;
    (t.add || []).forEach(o => objs.push({ ...o, e: style?.e || o.e, c: style?.c || o.c, task: t.id, styled: !!t.styles }));
  }
  zone.clutter.forEach(o => { if (!removed.has(o.id)) objs.push({ ...o, clutter: true }); });
  return { wall, floor, objs };
}

function shapeHTML(o) {
  switch (o.shape) {
    case 'table': return '<i class="top"></i><i class="leg"></i>';
    case 'counter': return '<i class="top"></i><i class="body"></i>';
    case 'window': return '<i class="glass"></i><i class="cur l"></i><i class="cur r"></i>';
    case 'shelf': return '<i class="pl a"></i><i class="pl b"></i>';
    case 'stove': return '<i class="chim"></i><i class="box"></i><i class="door"></i>';
    case 'pond': return '<i class="in"></i>';
    case 'lights': return '<i class="wire"></i>' + Array.from({ length: 11 }, (_, k) => `<b style="left:${k * 9 + 4}%;background:${['#FFD36E', '#FF8FA3', '#8EE3C8', '#9FC4FF'][k % 4]}"></b>`).join('');
    case 'awning': return '<i class="stripes"></i>';
    case 'fence': return '<i class="pickets"></i><i class="rail"></i>';
    case 'bench': return '<i class="seat"></i><i class="legs"></i>';
    case 'lantern': return '<i class="str"></i><i class="cap t"></i><i class="ball"></i><i class="cap b"></i>';
    default: return '';
  }
}

export function sceneHTML(locId, z, fresh = new Set()) {
  const { wall, floor, objs } = sceneState(locId, z);
  objs.sort((a, b) => a.y - b.y);
  return `<div class="scene">
    <div class="wall" style="background:${wallBg(wall)}"></div>
    <div class="floor" style="background:${FLOORS[floor] || FLOORS.dust}"></div>
    ${objs.map(o => {
      const pos = `left:${o.x}%;top:${o.y}%;z-index:${Math.round(o.y)};`;
      const cls = `obj ${o.clutter ? 'clutter' : ''} ${o.styled ? 'styled' : ''} ${fresh.has(o.task) ? 'appear' : ''}`;
      const data = o.task ? `data-task="${o.task}"` : '';
      if (o.shape) return `<div class="${cls} shape ${o.shape}" ${data} style="${pos}width:${o.w}cqw;height:${o.h}cqw;--c:${o.c}">${shapeHTML(o)}</div>`;
      return `<div class="${cls}" ${data} style="${pos}font-size:${o.s * 2.5}cqw">${o.e}${o.label ? `<span class="label">${esc(o.label)}</span>` : ''}</div>`;
    }).join('')}
  </div>`;
}

export function createRestaurant(root) {
  root.classList.add('restaurant');
  let viewZone = null;
  const fresh = new Set();

  function render() {
    const locId = S.current, L = LOC[locId], st = S.locs[locId];
    if (viewZone === null || viewZone > st.zone) viewZone = st.zone;
    const zone = L.zones[viewZone];
    const done = zone.tasks.filter(t => G.isTaskDone(locId, t.id)).length;
    const avail = zone.tasks.filter(t => G.taskAvailable(locId, t));
    const locked = zone.tasks.filter(t => !G.isTaskDone(locId, t.id) && !G.taskAvailable(locId, t));
    root.innerHTML = `
      <div class="r-head"><h2>${L.flag} ${esc(L.restaurant)}</h2>
        <div class="zone-tabs">${L.zones.map((zz, k) => `<button class="ztab ${k === viewZone ? 'on' : ''}" data-z="${k}" ${k > st.zone ? 'disabled' : ''}>${k > st.zone ? '🔒 ' : (k < st.zone || st.done ? '✓ ' : '')}${esc(zz.name)}</button>`).join('')}</div>
      </div>
      <div class="scene-box">${sceneHTML(locId, viewZone, fresh)}</div>
      <div class="r-progress"><div class="bar"><i style="width:${done / zone.tasks.length * 100}%"></i></div><span>${done}/${zone.tasks.length}</span></div>
      ${st.done ? `<div class="banner">🎉 Đã hoàn thành ${esc(L.restaurant)}! <button class="btn sm to-map">Mở bản đồ 🗺️</button></div>` : ''}
      <div class="tasks">
        ${avail.map(t => `<div class="task"><span class="t-ico">${taskIcon(t)}</span><span class="t-name">${esc(t.name)}${t.styles ? ' <small>🎨 chọn kiểu</small>' : ''}</span>
          <button class="btn sm do ${S.player.stars >= t.stars ? '' : 'poor'}" data-t="${t.id}">⭐ ${t.stars}</button></div>`).join('')}
        ${locked.length ? `<div class="task locked"><span class="t-ico">🔒</span><span class="t-name">${locked.length} việc khác (làm việc trước để mở)</span></div>` : ''}
        ${!avail.length && !locked.length ? '<div class="muted center">Khu này đã hoàn thiện! Chạm vào đồ có 🎨 để đổi kiểu.</div>' : ''}
      </div>`;
    fresh.clear();
    root.querySelectorAll('.ztab').forEach(b => b.onclick = () => { viewZone = +b.dataset.z; sfx('tap'); render(); });
    root.querySelectorAll('.do').forEach(b => b.onclick = () => startTask(b.dataset.t));
    root.querySelectorAll('.obj.styled').forEach(o => o.onclick = () => pickStyle(o.dataset.task, true));
    const tm = root.querySelector('.to-map'); if (tm) tm.onclick = () => window.__go('map');
  }
  function taskIcon(t) {
    if (t.add && t.add[0]) return t.add[0].e || (t.styles && t.styles[0].e) || '🔨';
    if (t.wall) return '🖌️'; if (t.floor) return '🧱'; return '🧹';
  }
  function findTask(tid) { for (const z of LOC[S.current].zones) { const t = z.tasks.find(x => x.id === tid); if (t) return t; } }

  function startTask(tid) {
    const t = findTask(tid);
    if (S.player.stars < t.stars) { sfx('error'); toast(`Cần ${t.stars} ⭐ – giao thêm đơn hàng ở bảng ghép nhé!`, 'warn'); return; }
    if (t.styles) pickStyle(tid, false); else complete(tid, 0);
  }
  function complete(tid, style) {
    const locId = S.current;
    const t = findTask(tid);
    // hiệu ứng "phụt" ở đồ bừa bộn bị dọn
    const sc = root.querySelector('.scene').getBoundingClientRect();
    const zone = LOC[locId].zones[viewZone];
    (t.remove || []).forEach(id => { const o = zone.clutter.find(c => c.id === id); if (o) burst(sc.left + sc.width * o.x / 100, sc.top + sc.height * o.y / 100 - 10, { n: 8, chars: ['💨', '✨'] }); });
    if (G.doTask(locId, tid, style)) {
      fresh.add(tid);
      (t.add || []).forEach(o => burst(sc.left + sc.width * o.x / 100, sc.top + sc.height * o.y / 100 - 20, { n: 10 }));
      render();
    }
  }
  function pickStyle(tid, change) {
    const t = findTask(tid); const cur = S.locs[S.current].tasks[tid] ?? 0;
    const m = modal(`<h3>🎨 ${esc(t.name)}</h3><p class="muted">${change ? 'Đổi kiểu miễn phí bất cứ lúc nào.' : `Chọn kiểu bạn thích (⭐ ${t.stars})`}</p>
      <div class="styles">${t.styles.map((s, k) => `<button class="style-opt ${change && k === cur ? 'on' : ''}" data-k="${k}">
        <span class="sw" style="${s.wall ? `background:${wallBg(s.wall)}` : s.floor ? `background:${FLOORS[s.floor]}` : s.c ? `background:${s.c}` : ''}">${s.e || ''}</span>${esc(s.name)}</button>`).join('')}</div>`);
    m.querySelectorAll('.style-opt').forEach(b => b.onclick = () => {
      const k = +b.dataset.k; m.close();
      if (change) { G.setStyle(S.current, tid, k); sfx('build'); fresh.add(tid); render(); }
      else complete(tid, k);
    });
  }

  function onShow() {
    const st = S.locs[S.current], zone = LOC[S.current].zones[st.zone];
    viewZone = st.zone;
    if (zone.startDialogue && !st.seenStart[zone.id]) { st.seenStart[zone.id] = 1; playDialogue(zone.startDialogue); }
    render();
  }
  G.on('hud', () => root.offsetParent && render());
  G.on('zoneDone', (d) => {
    confetti(); sfx('levelup');
    const st = S.locs[d.locId];
    setTimeout(() => { viewZone = st.zone; const nz = LOC[d.locId].zones[st.zone];
      if (!st.done && nz.startDialogue && !st.seenStart[nz.id]) { st.seenStart[nz.id] = 1; playDialogue(nz.startDialogue); }
      render(); }, 900);
  });
  G.on('travel', () => { viewZone = null; });
  return { render, onShow };
}
