// Điểm khởi động: dựng giao diện, nối các màn hình, đăng ký service worker
import { S, load } from './state.js';
import { ITEMS, LOC } from './registry.js';
import * as G from './game.js';
import { $, $$, h, esc, toast, modal, playDialogue, confetti, tileHTML } from './ui.js';
import { sfx, buzz, unlockAudio } from './audio.js';
import { createBoardView } from './screens/board.js';
import { createOrders } from './screens/orders.js';
import { createRestaurant } from './screens/restaurant.js';
import { createPet } from './screens/pet.js';
import { createEvent } from './screens/event.js';
import { createMap } from './screens/map.js';
import { createCodex } from './screens/codex.js';
import { openSettings } from './screens/settings.js';

load();

// ---------- HUD ----------
function renderHUD() {
  const p = S.player, need = G.xpNeed();
  $('#hud-level').innerHTML = `<b>${p.level}</b><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5" class="trk"/><circle cx="18" cy="18" r="15.5" class="val" style="stroke-dasharray:${(p.xp / need) * 97.4} 97.4"/></svg>`;
  $('#hud-level').title = `Kinh nghiệm ${p.xp}/${need}`;
  $('#hud-coins span').textContent = p.coins;
  $('#hud-stars span').textContent = p.stars;
  const L = LOC[S.current]; $('#hud-loc').innerHTML = `${L.flag} <span>${esc(L.name)}</span>`;
  // khóa/mở nav
  $('[data-go=map]').classList.toggle('locked', !S.locs.home.done);
  $('[data-go=event]').classList.toggle('locked', S.player.level < G.eventData().unlockLevel);
  const ev = G.eventData(); const claimable = ev.milestones.some((m, k) => S.event.points >= m.pts && !S.event.claimed.includes(k));
  $('[data-go=event]').classList.toggle('dot', claimable);
  const z = G.zoneData(); const canTask = !S.locs[S.current].done && z.tasks.some(t => G.taskAvailable(S.current, t) && S.player.stars >= t.stars);
  $('[data-go=restaurant]').classList.toggle('dot', canTask);
}

// ---------- Màn hình ----------
const screens = {};
let current = 'board';
function go(name) {
  if (name === 'map' && !S.locs.home.done) { toast('Hoàn thành Quán Mây ở Làng Gió để mở bản đồ thế giới 🗺️'); sfx('error'); return; }
  if (name === 'event' && S.player.level < G.eventData().unlockLevel) { toast(`Sự kiện mở ở cấp ${G.eventData().unlockLevel} 🏮`); sfx('error'); return; }
  current = name;
  $$('.screen').forEach(s => s.classList.toggle('on', s.id === 'scr-' + name));
  $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.go === name));
  sfx('tap');
  screens[name]?.onShow?.();
  if (name === 'board') { mainBoard.layout(); mainBoard.render(); }
}
window.__go = go;

const mainBoard = createBoardView($('#main-board'), 'main');
const orders = createOrders($('#orders'));
screens.restaurant = createRestaurant($('#scr-restaurant'));
screens.pet = createPet($('#scr-pet'));
screens.event = createEvent($('#scr-event'));
screens.map = createMap($('#scr-map'));
screens.codex = createCodex($('#scr-codex'));

$$('#nav button').forEach(b => b.onclick = () => go(b.dataset.go));
$('#hud-gear').onclick = () => { sfx('tap'); openSettings(); };
$('#hud-loc').onclick = () => go('map');
$('#hud-level').onclick = () => toast(`Cấp ${S.player.level} • Kinh nghiệm ${S.player.xp}/${G.xpNeed()} — giao đơn để lên cấp!`);
$('#hud-stars').onclick = () => toast('⭐ Sao dùng để sửa sang nhà hàng. Nhận sao khi giao đơn!');

// ---------- Kết nối sự kiện game → giao diện ----------
G.on('hud', renderHUD);
G.on('toast', (d) => d.kind === 'undo' ? toast(d.text, '', { label: 'Hoàn tác', fn: G.undoSell }) : toast(d.text, d.kind));
G.on('sfx', (n) => sfx(n));
G.on('buzz', (ms) => buzz(ms));
G.on('dialogue', (id) => setTimeout(() => playDialogue(id), 300));
G.on('discover', ({ id }) => toast(`✨ Khám phá mới: ${ITEMS[id].e} ${ITEMS[id].name}`, 'disc'));
// gộp nhiều lần lên cấp liên tiếp thành 1 bảng
let lvPending = null;
G.on('levelup', ({ level, reward, news }) => {
  if (!lvPending) {
    lvPending = { level, coins: 0, gifts: [], news: [] };
    sfx('levelup'); confetti(); buzz(40);
    setTimeout(showLevelUp, 450);
  }
  lvPending.level = level; lvPending.coins += reward.coins; lvPending.gifts.push(...reward.gifts); lvPending.news.push(...news);
  renderHUD();
});
function showLevelUp() {
  const { level, coins, gifts, news } = lvPending; lvPending = null;
  const ev = G.eventData();
  const m = modal(`<div class="center lvup"><div class="big-num">${level}</div><h3>Lên cấp ${level}!</h3>
    <p>+${coins} 🪙 • ${gifts.map(id => ITEMS[id].e).join(' ')} vào hộp quà chờ 🎁</p>
    ${news.length ? `<div class="news">${news.map(n => `<div>🔓 ${esc(n)}</div>`).join('')}</div><p class="muted">Máy tạo mới nằm trong hộp quà 🎁 dưới bảng!</p>` : ''}
    ${level >= ev.unlockLevel && !S.event.seen ? `<div class="news">${ev.icon} Sự kiện ${esc(ev.name)} đã mở!</div>` : ''}
    <button class="btn ok-btn">Tuyệt!</button></div>`);
  m.querySelector('.ok-btn').onclick = () => m.close();
}
G.on('locationDone', ({ locId }) => {
  setTimeout(() => { confetti(); toast(`🎉 Hoàn thành ${LOC[locId].restaurant}! Bản đồ thế giới có điểm đến mới.`, 'good'); renderHUD(); }, 1200);
});
G.on('travel', () => { renderHUD(); mainBoard.render(); orders.render(); });
G.on('board', renderHUD);

// ---------- Khởi động ----------
// đánh dấu "đã khám phá" mọi thứ đang có sẵn trên bảng
for (const b of [...Object.values(S.locs).map(l => l.board), S.event.board]) b.cells.forEach(c => { if (c) S.discovered[c.i] = 1; });
G.checkUnlocks(S.current);
G.ensureOrders();
renderHUD();
go('board');
if (!S.seen.intro) setTimeout(() => playDialogue('intro'), 400);

// mở khóa âm thanh iOS ở lần chạm đầu
document.addEventListener('pointerdown', function once() { unlockAudio(); document.removeEventListener('pointerdown', once); }, { once: true });
// chặn zoom bằng 2 ngón / double-tap trên iOS
document.addEventListener('gesturestart', (e) => e.preventDefault());

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
