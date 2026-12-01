// ============================================================
//  LOGIC GAME (không đụng tới DOM) — giao tiếp với giao diện qua "bus" sự kiện
// ============================================================
import { S, save, dist, newLocState, newEventState } from './state.js';
import { ITEMS, CHAIN, LOC, LOCATIONS, RECIPES, RECIPE, EVENTS, nextId, itemValue } from './registry.js';
import { PET } from './data/events.js';

// ---------------- bus ----------------
const bus = new EventTarget();
export const on = (t, f) => bus.addEventListener(t, (e) => f(e.detail));
export const emit = (t, d) => bus.dispatchEvent(new CustomEvent(t, { detail: d }));
const toast = (text, kind) => emit('toast', { text, kind });

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
function pickW(pairs) { const tot = pairs.reduce((s, p) => s + p[1], 0); let r = Math.random() * tot; for (const p of pairs) { r -= p[1]; if (r <= 0) return p[0]; } return pairs[0][0]; }

// ---------------- truy cập ----------------
export const boardOf = (key) => key === 'event' ? S.event.board : S.locs[S.current].board;
export const curLoc = () => S.locs[S.current];
export const curLocData = () => LOC[S.current];
export const localLevel = (locId = S.current) => Math.max(1, S.player.level - (S.locs[locId]?.arrival ?? 1) + 1);
export const xpNeed = (lv = S.player.level) => 8 + lv * 6;
export function changed(key) { save(); emit('board', { key }); }

// ---------------- khám phá ----------------
export function discover(id) {
  if (!S.discovered[id]) {
    S.discovered[id] = 1;
    const it = ITEMS[id];
    if (it && Object.keys(S.discovered).length > 3) emit('discover', { id });
  }
}

// ---------------- ô trống ----------------
export function emptyNear(b, idx) {
  let best = -1, bd = 1e9;
  for (let i = 0; i < b.cells.length; i++) if (!b.cells[i]) {
    const d = dist(b, i, idx) + Math.random() * 0.01;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
const centerIdx = (b) => Math.floor(b.rows / 2) * b.cols + Math.floor(b.cols / 2);
export const emptyCount = (b) => b.cells.filter(c => !c).length;

// Đặt vật phẩm vào ô trống gần nhất; nếu đầy → đưa vào hộp quà chờ
export function spawn(key, id, near, from = near, toGifts = true) {
  const b = boardOf(key);
  const i = emptyNear(b, near ?? centerIdx(b));
  if (i < 0) { if (toGifts) { S.gifts.push(id); emit('gifts'); } return -1; }
  b.cells[i] = { i: id };
  discover(id);
  emit('spawn', { key, from: from ?? i, to: i, id });
  return i;
}

// ---------------- máy tạo ----------------
export function tapGenerator(key, idx) {
  const b = boardOf(key), cell = b.cells[idx]; if (!cell) return;
  const g = ITEMS[cell.i]; if (g.kind !== 'gen') return;
  if (emptyCount(b) === 0) { toast('Bảng đầy rồi! Hãy ghép, bán hoặc cất đồ vào kho 📦', 'warn'); emit('sfx', 'error'); return; }
  const gen = CHAIN[g.chain];
  const chainId = pickW(gen.produces);
  const L = g.level;
  // cấp máy càng cao → xác suất ra cấp 2, 3 càng lớn
  const r = Math.random();
  let lv = 1;
  if (r < 0.04 * (L - 1)) lv = 3; else if (r < 0.04 * (L - 1) + 0.12 * (L - 1)) lv = 2;
  lv = Math.min(lv, CHAIN[chainId].items.length);
  const out = `${chainId}:${lv}`;
  spawn(key, out, idx, idx);
  S.stats.spawned++;
  emit('sfx', 'pop'); emit('buzz', 8);
  changed(key);
}

// ---------------- kéo thả ----------------
export function canMerge(a, b) {
  return a && b && a.i === b.i && !!nextId(a.i) && !(a.c && a.c.length) && !(b.c && b.c.length);
}

export function drop(key, from, to) {
  const b = boardOf(key);
  if (from === to) return 'none';
  const A = b.cells[from], B = b.cells[to];
  if (!A) return 'none';
  if (!B) { b.cells[to] = A; b.cells[from] = null; emit('sfx', 'tap'); changed(key); return 'move'; }
  if (canMerge(A, B)) { merge(key, from, to); return 'merge'; }
  if (ITEMS[B.i].kind === 'station' && stationAccepts(B, A.i)) {
    B.c = B.c || []; B.c.push(A.i); b.cells[from] = null;
    emit('fx', { key, type: 'insert', at: to }); emit('sfx', 'pop'); emit('buzz', 10);
    changed(key); return 'insert';
  }
  // đổi chỗ
  b.cells[to] = A; b.cells[from] = B;
  emit('swap', { key, from: to, to: from });
  emit('sfx', 'tap'); changed(key); return 'swap';
}

function clusterOf(b, idx, id, exclude) {
  const seen = new Set([idx]), q = [idx], out = [];
  while (q.length) {
    const i = q.shift(); out.push(i);
    const x = i % b.cols, y = Math.floor(i / b.cols);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= b.cols || ny >= b.rows) continue;
      const j = ny * b.cols + nx;
      if (seen.has(j) || j === exclude) continue;
      const c = b.cells[j];
      if (c && c.i === id && !(c.c && c.c.length)) { seen.add(j); q.push(j); }
    }
  }
  return out;
}

function merge(key, from, to) {
  const b = boardOf(key);
  const id = b.cells[to].i, nid = nextId(id);
  let results = [to];
  const cluster = S.settings.merge5 ? clusterOf(b, to, id, from) : [to];
  if (cluster.length >= 4) {
    // 5 → 2: món đang kéo + 4 món liền kề
    const used = cluster.slice(0, 4);
    used.forEach(i => b.cells[i] = null);
    b.cells[from] = null;
    b.cells[used[0]] = { i: nid }; b.cells[used[1]] = { i: nid };
    results = [used[0], used[1]];
    emit('fx', { key, type: 'merge5', at: used, from });
  } else {
    b.cells[from] = null;
    b.cells[to] = { i: nid };
  }
  discover(nid);
  const lv = ITEMS[nid].level;
  S.stats.merges++;
  emit('merge', { key, at: results, id: nid, big: results.length > 1 });
  emit('sfx', results.length > 1 ? 'bigmerge' : 'merge', lv);
  emit('buzz', results.length > 1 ? 30 : 15);

  if (key === 'event') addEventPoints(lv * results.length);
  // rơi quà khi ghép đồ cấp cao
  const it = ITEMS[nid];
  if (it.kind === 'item') {
    if (lv >= 7 && Math.random() < 0.1) { spawn(key, 'mystery:1', to); toast('Hộp bí ẩn rơi ra! 🔮'); }
    else if (lv >= 5 && Math.random() < 0.14) { spawn(key, 'chest:1', to); toast('Một hộp quà rơi ra! 🎁'); }
  }
  if (it.level === it.max && it.kind === 'item') toast(`Tuyệt đỉnh! Bạn đã đạt cấp tối đa: ${it.name} ✨`, 'good');
  changed(key);
}

// ---------------- rương / hộp bí ẩn ----------------
function chainsForKey(key) {
  if (key === 'event') return ['ev_moon', 'ev_lantern'];
  const c = curLoc().chains.filter(id => CHAIN[id] && CHAIN[id].kind === 'item');
  return c.length ? c : ['veg', 'grain'];
}
export function openChest(key, idx) {
  const b = boardOf(key), cell = b.cells[idx]; const it = ITEMS[cell.i];
  b.cells[idx] = null;
  const chains = chainsForKey(key);
  const out = [];
  let coins = 0;
  if (it.chain === 'mystery') {
    const c = pick(chains), max = Math.min(CHAIN[c].items.length, 6);
    out.push(`${c}:${rnd(3, max)}`);
    if (Math.random() < 0.5) out.push(`${pick(chains)}:${rnd(2, 4)}`);
  } else {
    const n = [3, 5, 7][it.level - 1], top = [3, 4, 5][it.level - 1];
    for (let k = 0; k < n; k++) { const c = pick(chains); out.push(`${c}:${Math.min(rnd(1, top), CHAIN[c].items.length)}`); }
    coins = [10, 30, 80][it.level - 1];
    // rương xịn có thể có mảnh máy tạo để ghép lên cấp
    if (it.level >= 2 && key === 'main' && Math.random() < 0.5) {
      const gens = ownedGens(); if (gens.length) out.push(pick(gens) + ':1');
    }
  }
  out.forEach(id => spawn(key, id, idx, idx));
  if (coins) addCoins(coins);
  emit('fx', { key, type: 'chest', at: idx });
  emit('sfx', 'chest'); emit('buzz', 25);
  toast(`Mở ${it.name}: ${out.length} món${coins ? ` + ${coins} 🪙` : ''}!`, 'good');
  changed(key);
}
function ownedGens() {
  const L = curLocData(); const set = new Set();
  L.unlocks.forEach(u => { if (u.lv <= curLoc().unlockedLv) (u.gens || []).forEach(g => set.add(g)); });
  return [...set];
}

// ---------------- bán / thùng rác ----------------
let lastSold = null;
export function canSell(id) { const k = ITEMS[id].kind; return k !== 'gen' && k !== 'station'; }
export function sellPrice(id) { return Math.max(1, Math.floor(itemValue(id) / 2)); }
export function sell(key, idx) {
  const b = boardOf(key), cell = b.cells[idx]; if (!cell || !canSell(cell.i)) return;
  const p = sellPrice(cell.i);
  lastSold = { key, idx, cell, p };
  b.cells[idx] = null; addCoins(p);
  emit('sfx', 'coin'); toast(`Đã bán ${ITEMS[cell.i].name} +${p} 🪙`, 'undo');
  changed(key);
}
export function undoSell() {
  if (!lastSold) return;
  const { key, idx, cell, p } = lastSold; const b = boardOf(key);
  if (b.cells[idx]) { const j = emptyNear(b, idx); if (j < 0) return; b.cells[j] = cell; } else b.cells[idx] = cell;
  S.player.coins -= p; lastSold = null; emit('hud'); changed(key);
}

// ---------------- kho chứa ----------------
export const slotPrice = () => 25 * S.inventory.slots;
export function store(key, idx) {
  const b = boardOf(key), cell = b.cells[idx]; if (!cell) return false;
  if (cell.c && cell.c.length) { toast('Hãy lấy nguyên liệu ra khỏi bếp trước khi cất!', 'warn'); return false; }
  if (S.inventory.items.length >= S.inventory.slots) { toast('Kho đầy! Mở rộng kho bằng xu nhé.', 'warn'); emit('sfx', 'error'); return false; }
  S.inventory.items.push(cell.i); b.cells[idx] = null;
  emit('sfx', 'pop'); emit('inv'); changed(key); return true;
}
export function takeOut(slot, key = 'main') {
  const id = S.inventory.items[slot]; if (!id) return;
  const b = boardOf(key);
  if (emptyCount(b) === 0) { toast('Bảng đầy rồi!', 'warn'); return; }
  S.inventory.items.splice(slot, 1);
  spawn(key, id, centerIdx(b), null);
  emit('sfx', 'pop'); emit('inv'); changed(key);
}
export function buySlot() {
  const p = slotPrice();
  if (S.inventory.slots >= 40) return toast('Kho đã tối đa!');
  if (S.player.coins < p) { emit('sfx', 'error'); return toast(`Cần ${p} 🪙 để mở thêm ô`, 'warn'); }
  S.player.coins -= p; S.inventory.slots++; emit('sfx', 'coin'); emit('hud'); emit('inv'); save();
}

// ---------------- quà chờ ----------------
export function popGift(key = 'main') {
  if (!S.gifts.length) return;
  const b = boardOf(key);
  if (emptyCount(b) === 0) { toast('Bảng đầy rồi!', 'warn'); return; }
  const id = S.gifts.shift();
  spawn(key, id, centerIdx(b), null, false);
  emit('sfx', 'pop'); emit('gifts'); changed(key);
}

// ---------------- tiền tệ & cấp ----------------
export function addCoins(n) { S.player.coins += n; emit('hud'); }
export function addStars(n) { S.player.stars += n; emit('hud'); }
export function addXP(n) {
  S.player.xp += n;
  while (S.player.xp >= xpNeed()) {
    S.player.xp -= xpNeed(); S.player.level++;
    const lv = S.player.level;
    const reward = { coins: 10 + lv * 5, gifts: ['chest:1'] };
    if (lv % 3 === 0) { const g = ownedGens(); if (g.length) reward.gifts.push(pick(g) + ':1'); }
    addCoins(reward.coins); S.gifts.push(...reward.gifts);
    const news = checkUnlocks(S.current);
    emit('levelup', { level: lv, reward, news });
    emit('gifts');
  }
  emit('hud');
}

// Mở khóa theo cấp địa phương. Trả về danh sách mô tả mới.
export function checkUnlocks(locId, silentGifts = false) {
  const st = S.locs[locId], L = LOC[locId], lv = localLevel(locId);
  const news = [];
  for (const u of L.unlocks) {
    if (u.lv <= st.unlockedLv || u.lv > lv) continue;
    (u.gens || []).forEach(g => {
      CHAIN[g].produces.forEach(([c]) => { if (!st.chains.includes(c)) st.chains.push(c); });
      if (u.lv > 1 && !silentGifts) S.gifts.push(g + ':1');
    });
    if (u.station) { st.station = true; if (!silentGifts) S.gifts.push('station:1'); }
    (u.customers || []).forEach(c => st.customers.push(c));
    if (u.text) news.push(u.text);
    st.unlockedLv = u.lv;
  }
  save();
  return news;
}

// ---------------- ĐƠN HÀNG ----------------
let orderSeq = Date.now() % 100000;
export function orderSlots(locId = S.current) { const L = localLevel(locId); return L < 2 ? 2 : L < 5 ? 3 : 4; }

export function genOrder(locId = S.current) {
  const st = S.locs[locId], L = localLevel(locId);
  const chains = st.chains.filter(c => CHAIN[c] && CHAIN[c].kind === 'item');
  const n = L < 3 ? 1 : L < 6 ? rnd(1, 2) : rnd(1, 3);
  const maxLv = 3 + Math.floor((L - 1) / 1.5);
  const needs = [];
  const existing = new Set(st.orders.flatMap(o => o.needs));
  // món nấu
  if (st.station && Math.random() < 0.3) {
    const rs = RECIPES.filter(r => r.loc === locId && r.station <= 2 && r.needs.every(id => chains.includes(ITEMS[id].chain)));
    if (rs.length) needs.push('dish_' + pick(rs).id + ':1');
  }
  let tries = 0;
  while (needs.length < n && tries++ < 40) {
    const c = pick(chains); const len = CHAIN[c].items.length;
    const hi = Math.min(len, maxLv), lo = Math.max(2, Math.ceil(hi * 0.45));
    const id = `${c}:${rnd(lo, hi)}`;
    if (!needs.includes(id) && (!existing.has(id) || tries > 20)) needs.push(id);
  }
  const sumLv = needs.reduce((s, id) => s + (ITEMS[id].kind === 'dish' ? 5 : ITEMS[id].level), 0);
  const coins = needs.reduce((s, id) => s + itemValue(id), 0) * 2 + 3;
  const cust = pick(st.customers);
  return {
    id: ++orderSeq, who: cust, needs,
    reward: { coins, xp: sumLv + 1, stars: Math.max(1, Math.round(sumLv / 4)) },
  };
}
export function ensureOrders(locId = S.current) {
  const st = S.locs[locId]; let ch = false;
  while (st.orders.length < orderSlots(locId)) { st.orders.push(genOrder(locId)); ch = true; }
  if (ch) { save(); emit('orders'); }
}
export function boardCounts(key = 'main') {
  const m = {}; for (const c of boardOf(key).cells) if (c) m[c.i] = (m[c.i] || 0) + 1; return m;
}
export function orderReady(o, counts = boardCounts()) { return o.needs.every(id => counts[id] > 0); }
export function neededSet() { return new Set(curLoc().orders.flatMap(o => o.needs)); }

export function deliver(orderId) {
  const st = curLoc(); const o = st.orders.find(x => x.id === orderId); if (!o) return;
  const b = boardOf('main');
  if (!orderReady(o)) return;
  const at = [];
  for (const id of o.needs) {
    // ưu tiên lấy món không đang được chọn / ở xa máy tạo — đơn giản: món đầu tiên tìm thấy
    const i = b.cells.findIndex(c => c && c.i === id && !(c.c && c.c.length));
    if (i >= 0) { at.push(i); b.cells[i] = null; }
  }
  st.orders = st.orders.filter(x => x.id !== orderId);
  st.ordersDone++; S.stats.orders++;
  emit('delivered', { order: o, at });
  addCoins(o.reward.coins); addStars(o.reward.stars);
  emit('sfx', 'deliver'); emit('buzz', 30);
  addXP(o.reward.xp);
  if (st.ordersDone === 1 && S.current === 'home') emit('dialogue', 'firstOrder');
  ensureOrders();
  changed('main'); emit('orders');
}
export function skipOrder(orderId) {
  const st = curLoc(); const i = st.orders.findIndex(x => x.id === orderId); if (i < 0) return;
  st.orders[i] = genOrder(); save(); emit('orders');
}

// ---------------- BẾP NẤU ----------------
export function stationRecipes(stationId, locId = S.current) {
  const lv = ITEMS[stationId].level;
  return RECIPES.filter(r => r.loc === locId && r.station <= lv);
}
export function stationAccepts(cell, id) {
  const rs = stationRecipes(cell.i);
  const c = cell.c || [];
  return rs.some(r => r.needs.includes(id)) && !c.includes(id);
}
export function canCook(cell, r) { const c = cell.c || []; return r.needs.every(id => c.includes(id)); }
export function cook(key, idx, recipeId) {
  const b = boardOf(key), cell = b.cells[idx]; const r = RECIPE[recipeId];
  if (!cell || !canCook(cell, r)) return false;
  if (emptyCount(b) === 0) { toast('Bảng đầy, cần 1 ô trống để đặt món!', 'warn'); return false; }
  r.needs.forEach(id => cell.c.splice(cell.c.indexOf(id), 1));
  const out = 'dish_' + r.id + ':1';
  spawn(key, out, idx, idx);
  S.stats.cooked++;
  emit('sfx', 'deliver'); emit('buzz', 20);
  toast(`Đã nấu xong ${r.name}! ${r.e}`, 'good');
  changed(key); return true;
}
export function ejectStation(key, idx) {
  const b = boardOf(key), cell = b.cells[idx]; if (!cell || !cell.c) return;
  while (cell.c.length) {
    const j = emptyNear(b, idx); if (j < 0) { toast('Không đủ ô trống!', 'warn'); break; }
    const id = cell.c.pop(); b.cells[j] = { i: id }; emit('spawn', { key, from: idx, to: j, id });
  }
  changed(key);
}

// ---------------- NHÀ HÀNG ----------------
export function zoneData(locId = S.current, z = S.locs[locId].zone) { return LOC[locId].zones[z]; }
export function isTaskDone(locId, tid) { return S.locs[locId].tasks[tid] !== undefined; }
export function taskAvailable(locId, t) { return !isTaskDone(locId, t.id) && (t.req || []).every(r => isTaskDone(locId, r)); }
export function doTask(locId, tid, style = 0) {
  const st = S.locs[locId], z = zoneData(locId);
  const t = z.tasks.find(x => x.id === tid); if (!t || !taskAvailable(locId, t)) return false;
  if (S.player.stars < t.stars) { emit('sfx', 'error'); toast(`Cần ${t.stars} ⭐ – hãy giao thêm đơn hàng!`, 'warn'); return false; }
  S.player.stars -= t.stars; st.tasks[tid] = style;
  addXP(t.stars * 2);
  emit('sfx', 'build'); emit('buzz', 25); emit('hud');
  emit('taskDone', { locId, task: t });
  if (t.dialogue) emit('dialogue', t.dialogue);
  if (z.tasks.every(x => isTaskDone(locId, x.id))) {
    if (z.endDialogue) emit('dialogue', z.endDialogue);
    addCoins(50 + st.zone * 30); S.gifts.push('chest:2'); emit('gifts');
    emit('zoneDone', { locId, zone: z });
    if (st.zone < LOC[locId].zones.length - 1) st.zone++;
    else { st.done = true; emit('locationDone', { locId }); }
  }
  save(); return true;
}
export function setStyle(locId, tid, style) { S.locs[locId].tasks[tid] = style; save(); }

// ---------------- DU LỊCH ----------------
export function locUnlocked(id) {
  const L = LOC[id]; if (L.comingSoon) return false;
  return !L.requires || (S.locs[L.requires] && S.locs[L.requires].done);
}
export function travel(id) {
  if (!locUnlocked(id)) return;
  let first = false;
  if (!S.locs[id]) { S.locs[id] = newLocState(id, S.player.level); first = true; }
  S.current = id;
  const news = checkUnlocks(id);
  if (news.length) emit("toast", { text: "Mở khóa: " + news.join(", "), kind: "good" });
  ensureOrders(id);
  save();
  emit('travel', { id, first });
  if (first && LOC[id].arriveDialogue) emit('dialogue', LOC[id].arriveDialogue);
}

// ---------------- SỰ KIỆN ----------------
export const eventData = () => EVENTS.find(e => e.id === S.event.id) || EVENTS[0];
function addEventPoints(n) { S.event.points += n; emit('eventPts', { n }); }
export function claimMilestone(i) {
  const ev = eventData(), m = ev.milestones[i];
  if (!m || S.event.claimed.includes(i) || S.event.points < m.pts) return;
  S.event.claimed.push(i);
  grantReward(m.reward);
  emit('sfx', 'chest'); save(); emit('event');
}
export function grantReward(r) {
  if (r.coins) addCoins(r.coins);
  if (r.stars) addStars(r.stars);
  if (r.gift) { S.gifts.push(...r.gift); emit('gifts'); }
  if (r.hat && !S.pet.hats.includes(r.hat)) { S.pet.hats.push(r.hat); toast(`Mũ mới cho ${PET.name}: ${PET.hats[r.hat].name} ${PET.hats[r.hat].e}`, 'good'); }
  const parts = [];
  if (r.coins) parts.push(`+${r.coins} 🪙`); if (r.stars) parts.push(`+${r.stars} ⭐`); if (r.gift) parts.push(`${r.gift.length} quà 🎁`);
  if (parts.length) toast('Nhận: ' + parts.join(' '), 'good');
}
export function restartEvent() {
  const round = S.event.round + 1;
  S.event = newEventState(eventData()); S.event.round = round; S.event.seen = true;
  save(); emit('event'); emit('board', { key: 'event' });
}

// ---------------- THÚ CƯNG ----------------
export function petGain(n) {
  const p = S.pet; p.aff += n;
  let up = false;
  while (p.aff >= PET.levelNeed(p.level)) {
    p.aff -= PET.levelNeed(p.level); p.level++; up = true;
    const r = PET.levelReward(p.level);
    grantReward({ coins: r.coins, gift: r.gift.length ? r.gift : undefined, hat: r.hat });
    emit('petLevel', { level: p.level });
  }
  save(); emit('pet');
  return up;
}
export function petFeed(idx) {
  const b = boardOf('main'), cell = b.cells[idx]; if (!cell) return null;
  const it = ITEMS[cell.i];
  if (!['item', 'dish'].includes(it.kind)) return null;
  b.cells[idx] = null;
  const fav = PET.favorite.includes(it.chain) || it.kind === 'dish';
  const n = (it.kind === 'dish' ? 12 : it.level * 2) * (fav ? 2 : 1);
  S.pet.fed++;
  petGain(n);
  changed('main');
  return { fav, n, item: it };
}
export function petStroke() { S.pet.strokes++; return petGain(1); }
export const nextIdOf = nextId;
