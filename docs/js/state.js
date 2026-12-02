// Trạng thái game + lưu/tải localStorage
import { LOC, EVENTS } from './registry.js';

const KEY = 'quanmay_save_v1';
export const VERSION = 1;

// S là 1 object cố định; khi tải/đặt lại thì thay nội dung bên trong (giữ nguyên tham chiếu)
export const S = {};
function setS(obj) { for (const k of Object.keys(S)) delete S[k]; Object.assign(S, obj); return S; }

export function newBoard(cols, rows) {
  return { cols, rows, cells: new Array(cols * rows).fill(null) };
}

function placeStart(b, ids) {
  // đặt máy tạo / đồ khởi đầu quanh giữa bảng
  const center = Math.floor(b.rows / 2) * b.cols + Math.floor(b.cols / 2);
  const order = [...b.cells.keys()].sort((a, c) => dist(b, a, center) - dist(b, c, center));
  let k = 0;
  for (const id of ids) { while (k < order.length && b.cells[order[k]]) k++; if (k < order.length) b.cells[order[k]] = { i: id }; }
}
export function dist(b, a, c) {
  const ax = a % b.cols, ay = Math.floor(a / b.cols), cx = c % b.cols, cy = Math.floor(c / b.cols);
  return Math.hypot(ax - cx, (ay - cy) * 1.05);
}

export function newLocState(locId, playerLevel) {
  const L = LOC[locId];
  const board = newBoard(L.board.cols, L.board.rows);
  placeStart(board, [...L.startGens.map(g => g + ':1'), ...L.startItems]);
  return {
    board, orders: [], arrival: playerLevel, unlockedLv: 0, chains: [], customers: [...L.customers],
    station: false, tasks: {}, zone: 0, done: false, ordersDone: 0, seenStart: {},
  };
}

export function newEventState(ev) {
  const board = newBoard(ev.board.cols, ev.board.rows);
  placeStart(board, ev.startItems);
  return { id: ev.id, board, points: 0, claimed: [], seen: false, round: 1 };
}

export function defaultState() {
  return {
    v: VERSION,
    created: Date.now(),
    player: { level: 1, xp: 0, coins: 20, stars: 0 },
    settings: { sound: true, music: false, vibrate: true, merge5: true },
    discovered: {},
    inventory: { slots: 6, items: [] },
    gifts: [],
    current: 'home',
    locs: { home: newLocState('home', 1) },
    pet: { aff: 0, level: 1, hat: 'none', hats: ['none'], fed: 0, strokes: 0, seen: false },
    event: newEventState(EVENTS[0]),
    seen: {}, // hội thoại đã xem
    stats: { merges: 0, orders: 0, cooked: 0, spawned: 0 },
    mapSeen: false,
  };
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return setS(migrate(JSON.parse(raw)));
  } catch (e) { console.warn('Không đọc được save', e); }
  return setS(defaultState());
}

function migrate(s) {
  const d = defaultState();
  // điền các khóa còn thiếu (khi cập nhật game)
  for (const k of Object.keys(d)) if (s[k] === undefined) s[k] = d[k];
  for (const k of Object.keys(d.settings)) if (s.settings[k] === undefined) s.settings[k] = d.settings[k];
  for (const k of Object.keys(d.pet)) if (s.pet[k] === undefined) s.pet[k] = d.pet[k];
  for (const k of Object.keys(d.stats)) if (s.stats[k] === undefined) s.stats[k] = d.stats[k];
  s.v = VERSION;
  return s;
}

let saveTimer = null;
export function save() {
  // lưu ngay sau mỗi thao tác (gộp các lệnh lưu trong cùng 1 nhịp)
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { console.warn('Lưu thất bại', e); }
  }, 0);
}
export function saveNow() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

export function resetAll() { try { localStorage.removeItem(KEY); } catch (e) {} setS(defaultState()); saveNow(); return S; }

export function exportSave() { return JSON.stringify(S, null, 0); }
export function importSave(text) {
  const obj = JSON.parse(text);
  if (!obj || !obj.player || !obj.locs) throw new Error('File save không hợp lệ');
  setS(migrate(obj)); saveNow(); return S;
}
