// Góc thú cưng: vuốt ve, chơi, cho ăn bằng món trên bảng
import { S, save } from '../state.js';
import { ITEMS } from '../registry.js';
import { PET } from '../data/events.js';
import * as G from '../game.js';
import { $, h, esc, modal, tileHTML, petSVG, burst, confetti, playDialogue, toast } from '../ui.js';
import { sfx, buzz } from '../audio.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function createPet(root) {
  root.classList.add('pet-screen');
  let mood = 'idle', moodTimer = null, say = '';
  function setMood(m, ms = 1200) {
    mood = m; drawPet(); clearTimeout(moodTimer);
    if (m !== 'idle') moodTimer = setTimeout(() => { mood = 'idle'; drawPet(); }, ms);
  }
  function render() {
    const p = S.pet, need = PET.levelNeed(p.level);
    root.innerHTML = `
      <div class="pet-head"><h2>${esc(PET.name)} <small>• ${PET.species}</small></h2>
        <div class="pet-lv">Thân thiết cấp ${p.level}</div>
        <div class="bar pink"><i style="width:${Math.min(100, p.aff / need * 100)}%"></i></div><small class="muted">${p.aff}/${need} 💗 • Lên cấp để nhận quà & mũ mới</small>
      </div>
      <div class="pet-stage"><div class="bubble ${say ? 'on' : ''}">${esc(say)}</div><div class="pet-holder"></div><div class="pet-bed"></div></div>
      <p class="muted center">Vuốt qua lại để vuốt ve • Chạm để chơi</p>
      <div class="row gap center">
        <button class="btn feed">🍖 Cho ăn</button>
        <button class="btn ghost hat">🎀 Đổi mũ</button>
      </div>
      <div class="pet-stats muted center">Đã cho ăn ${p.fed} lần • Được vuốt ve ${p.strokes} lần</div>`;
    drawPet();
    $('.feed', root).onclick = openFeed;
    $('.hat', root).onclick = openHats;
    bindStroke($('.pet-stage', root));
  }
  function drawPet() { const hd = $('.pet-holder', root); if (hd) hd.innerHTML = petSVG({ mood, hat: S.pet.hat, size: Math.min(240, innerWidth * 0.6) }); }
  function speak(t) { say = t; const b = $('.bubble', root); if (b) { b.textContent = t; b.classList.add('on'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('on'), 1800); } }
  function refreshBars() { const p = S.pet, need = PET.levelNeed(p.level); const bar = $('.pet-head .bar i', root); if (bar) bar.style.width = Math.min(100, p.aff / need * 100) + '%'; const sm = $('.pet-head small.muted', root); if (sm) sm.textContent = `${p.aff}/${need} 💗 • Lên cấp để nhận quà & mũ mới`; }

  function bindStroke(stage) {
    let last = null, acc = 0, moved = 0, downAt = 0;
    stage.onpointerdown = (e) => { last = [e.clientX, e.clientY]; acc = 0; moved = 0; downAt = Date.now(); try { stage.setPointerCapture(e.pointerId); } catch (_) {} };
    stage.onpointermove = (e) => {
      if (!last) return;
      const d = Math.hypot(e.clientX - last[0], e.clientY - last[1]); last = [e.clientX, e.clientY];
      acc += d; moved += d;
      if (acc > 110) {
        acc = 0; sfx('heart'); buzz(6);
        burst(e.clientX, e.clientY, { n: 3, chars: ['💗', '💕', '💖'], spread: 50 });
        if (mood !== 'happy') setMood('happy', 1400); else { clearTimeout(moodTimer); moodTimer = setTimeout(() => setMood('idle'), 1400); }
        if (Math.random() < 0.25) speak(pick(PET.lines.pet));
        G.petStroke(); refreshBars();
      }
    };
    stage.onpointerup = (e) => {
      if (last && moved < 10 && Date.now() - downAt < 400) {
        const holder = $('.pet-holder', root); holder.classList.remove('jump'); void holder.offsetWidth; holder.classList.add('jump');
        sfx('woof'); buzz(10); speak(pick(PET.lines.tap)); setMood('happy', 900);
      }
      last = null;
    };
    stage.onpointercancel = () => { last = null; };
  }

  function openFeed() {
    const b = G.boardOf('main');
    const foods = b.cells.map((c, i) => ({ c, i })).filter(x => x.c && ['item', 'dish'].includes(ITEMS[x.c.i].kind));
    foods.sort((a, b2) => ITEMS[b2.c.i].level - ITEMS[a.c.i].level);
    const m = modal(`<h3>🍖 Cho ${esc(PET.name)} ăn</h3><p class="muted">Chọn món trên bảng ghép (${esc(G.curLocData().name)}). Món khoái khẩu & món nấu được x2 thân thiết!</p>
      <div class="inv-grid">${foods.length ? foods.map(f => `<button class="slot" data-i="${f.i}">${tileHTML(f.c.i, { extra: PET.favorite.includes(ITEMS[f.c.i].chain) || ITEMS[f.c.i].kind === 'dish' ? '<span class="fav">💗</span>' : '' })}</button>`).join('') : '<p class="muted">Bảng chưa có món nào. Ra bảng ghép tạo vài món nhé!</p>'}</div>`, { cls: 'wide' });
    m.querySelectorAll('.slot').forEach(s => s.onclick = () => {
      m.close();
      const r = G.petFeed(+s.dataset.i); if (!r) return;
      setMood('eat', 1500); sfx('cook'); buzz(15);
      const holder = $('.pet-holder', root); const rr = holder.getBoundingClientRect();
      const food = h(`<span class="food-drop">${r.item.e}</span>`); food.style.left = rr.left + rr.width / 2 + 'px'; food.style.top = rr.top + 'px'; $('#fx').append(food); setTimeout(() => food.remove(), 900);
      setTimeout(() => { speak(pick(r.fav ? PET.lines.fav : PET.lines.eat)); burst(rr.left + rr.width / 2, rr.top + rr.height / 2, { n: r.fav ? 12 : 6, chars: ['💗', '✨', '😋'] }); sfx('heart'); }, 600);
      setTimeout(() => render(), 1600);
    });
  }
  function openHats() {
    const m = modal(`<h3>🎀 Tủ mũ của ${esc(PET.name)}</h3><div class="styles">${Object.entries(PET.hats).map(([k, v]) => {
      const own = S.pet.hats.includes(k);
      return `<button class="style-opt ${S.pet.hat === k ? 'on' : ''}" data-k="${k}" ${own ? '' : 'disabled'}><span class="sw">${own ? (k === 'chef' ? '👨‍🍳' : v.e || '🚫') : '🔒'}</span>${esc(v.name)}</button>`; }).join('')}</div>
      <p class="muted">Nhận mũ mới khi lên cấp thân thiết hoặc từ sự kiện.</p>`);
    m.querySelectorAll('.style-opt:not([disabled])').forEach(b => b.onclick = () => { S.pet.hat = b.dataset.k; save(); m.close(); sfx('pop'); setMood('happy'); render(); });
  }

  G.on('petLevel', (d) => { confetti(); sfx('levelup'); toast(`${PET.name} lên cấp thân thiết ${d.level}! 💗`, 'good'); });
  function onShow() { if (!S.pet.seen) { S.pet.seen = true; save(); playDialogue('petIntro'); } render(); }
  return { render, onShow };
}
