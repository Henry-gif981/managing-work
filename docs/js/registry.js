// Tổng hợp mọi vật phẩm từ các file dữ liệu thành 1 bảng tra cứu ITEMS.
import { CHAINS, CHESTS, STATIONS } from './data/chains.js';
import { GENERATORS } from './data/generators.js';
import { RECIPES } from './data/recipes.js';
import { LOCATIONS } from './data/locations.js';
import { EVENTS } from './data/events.js';

export const ITEMS = {};
export const CHAIN = {}; // id chuỗi -> { ...chain, kind, ids: [] }

function register(chain, kind, extra = {}) {
  const ids = [];
  chain.items.forEach(([e, name], i) => {
    const id = `${chain.id}:${i + 1}`;
    ids.push(id);
    ITEMS[id] = { id, chain: chain.id, level: i + 1, max: chain.items.length, e, name, kind, color: chain.color, dark: !!chain.dark, ...extra };
  });
  CHAIN[chain.id] = { ...chain, kind, ids };
}

CHAINS.forEach(c => register(c, c.loc === 'event' ? 'item' : 'item'));
GENERATORS.forEach(g => register(g, 'gen'));
CHESTS.forEach(c => register(c, 'chest'));
STATIONS.forEach(c => register(c, 'station'));
RECIPES.forEach(r => register({ id: 'dish_' + r.id, name: r.name, color: '#FFF1C9', loc: r.loc, items: [[r.e, r.name]] }, 'dish', { recipe: r.id }));

export const LOC = Object.fromEntries(LOCATIONS.map(l => [l.id, l]));
export const RECIPE = Object.fromEntries(RECIPES.map(r => [r.id, r]));
export { LOCATIONS, RECIPES, EVENTS, GENERATORS, CHAINS };

export const item = (id) => ITEMS[id];
export const nextId = (id) => { const it = ITEMS[id]; return it && it.level < it.max ? `${it.chain}:${it.level + 1}` : null; };

// Giá trị xu của 1 vật phẩm (dùng cho bán & thưởng đơn)
export function itemValue(id) {
  const it = ITEMS[id]; if (!it) return 1;
  if (it.kind === 'dish') return 40;
  return Math.max(1, Math.round(Math.pow(1.75, it.level - 1) * 1.5));
}
