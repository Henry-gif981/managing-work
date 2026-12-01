// Tiện ích giao diện: ô vật phẩm, toast, modal, hội thoại, hiệu ứng hạt
import { ITEMS } from './registry.js';
import { CHARACTERS, DIALOGUES } from './data/story.js';
import { PET } from './data/events.js';
import { S, save } from './state.js';
import { sfx } from './audio.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
export const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const petName = () => PET.name;
export const fmt = (s) => String(s).replaceAll('{name}', petName());

// ---------- Ô vật phẩm ----------
export function tileHTML(id, { cls = '', badge = true, extra = '', hidden = false } = {}) {
  const it = ITEMS[id]; if (!it) return '';
  const kindCls = `k-${it.kind}` + (it.dark ? ' dark' : '') + (it.level === it.max && it.max > 1 ? ' maxed' : '');
  return `<div class="tile ${kindCls} ${cls} ${hidden ? 'unknown' : ''}" style="--c:${it.color}">
    <span class="emo">${it.e}</span>
    ${badge && it.max > 1 ? `<span class="lv">${it.level}</span>` : ''}
    ${extra}
  </div>`;
}

// ---------- Toast ----------
let toastBox;
export function toast(text, kind = '', action) {
  toastBox = toastBox || $('#toasts');
  const t = h(`<div class="toast ${kind}"><span>${esc(text)}</span></div>`);
  if (action) { const b = h(`<button>${action.label}</button>`); b.onclick = () => { action.fn(); t.remove(); }; t.append(b); }
  toastBox.append(t);
  while (toastBox.children.length > 3) toastBox.firstChild.remove();
  setTimeout(() => t.classList.add('out'), action ? 3800 : 2200);
  setTimeout(() => t.remove(), action ? 4300 : 2700);
}

// ---------- Modal ----------
export function modal(html, { cls = '', onClose, closable = true } = {}) {
  const wrap = h(`<div class="modal-wrap"><div class="modal ${cls}">${closable ? '<button class="x" aria-label="Đóng">✕</button>' : ''}${html}</div></div>`);
  const close = () => { wrap.classList.add('out'); setTimeout(() => wrap.remove(), 200); onClose && onClose(); };
  if (closable) {
    wrap.querySelector('.x').onclick = () => { sfx('tap'); close(); };
    wrap.addEventListener('pointerdown', (e) => { if (e.target === wrap) close(); });
  }
  $('#modals').append(wrap);
  wrap.close = close;
  return wrap;
}
export function confirmBox(text, okLabel = 'Đồng ý') {
  return new Promise(res => {
    const m = modal(`<h3>${esc(text)}</h3><div class="row gap"><button class="btn ghost no">Thôi</button><button class="btn ok">${okLabel}</button></div>`, { onClose: () => res(false) });
    m.querySelector('.no').onclick = () => { m.close(); };
    m.querySelector('.ok').onclick = () => { res(true); m.remove(); };
  });
}

// ---------- Hiệu ứng ----------
export function burst(x, y, { n = 10, chars = ['✨', '⭐', '💫'], spread = 70, cls = '' } = {}) {
  const fx = $('#fx');
  for (let i = 0; i < n; i++) {
    const p = h(`<span class="particle ${cls}">${chars[i % chars.length]}</span>`);
    const a = Math.random() * Math.PI * 2, d = spread * (0.5 + Math.random() * 0.7);
    p.style.left = x + 'px'; p.style.top = y + 'px';
    p.style.setProperty('--dx', Math.cos(a) * d + 'px'); p.style.setProperty('--dy', Math.sin(a) * d - 20 + 'px');
    p.style.animationDelay = (Math.random() * 0.08) + 's';
    fx.append(p); setTimeout(() => p.remove(), 1000);
  }
}
export function flyTo(fromEl, toEl, char, n = 5) {
  if (!fromEl || !toEl) return;
  const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const p = h(`<span class="flyer">${char}</span>`);
    const sx = a.left + a.width / 2 + (Math.random() - 0.5) * 40, sy = a.top + a.height / 2 + (Math.random() - 0.5) * 30;
    p.style.left = sx + 'px'; p.style.top = sy + 'px';
    p.style.setProperty('--tx', (b.left + b.width / 2 - sx) + 'px'); p.style.setProperty('--ty', (b.top + b.height / 2 - sy) + 'px');
    p.style.animationDelay = i * 0.07 + 's';
    $('#fx').append(p); setTimeout(() => p.remove(), 1200 + i * 70);
  }
  setTimeout(() => { toEl.classList.remove('bump'); void toEl.offsetWidth; toEl.classList.add('bump'); }, 700);
}
export function floatText(x, y, text) {
  const p = h(`<span class="float-text">${esc(text)}</span>`);
  p.style.left = x + 'px'; p.style.top = y + 'px'; $('#fx').append(p); setTimeout(() => p.remove(), 1300);
}
export function confetti() {
  const W = innerWidth;
  for (let i = 0; i < 40; i++) {
    const p = h(`<span class="confetti"></span>`);
    p.style.left = Math.random() * W + 'px';
    p.style.background = ['#FF8A65', '#FFD54F', '#81C784', '#64B5F6', '#F06292', '#BA68C8'][i % 6];
    p.style.animationDuration = 1.6 + Math.random() * 1.4 + 's'; p.style.animationDelay = Math.random() * 0.4 + 's';
    p.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
    $('#fx').append(p); setTimeout(() => p.remove(), 3500);
  }
}

// ---------- Thú cưng (SVG tự vẽ: chó mây Bánh Bao) ----------
export function petSVG({ mood = 'idle', hat = 'none', size = 100 } = {}) {
  const eyes = mood === 'happy' || mood === 'eat'
    ? `<path d="M38 52 q6 -7 12 0" class="pe"/><path d="M70 52 q6 -7 12 0" class="pe"/>`
    : `<g class="blink"><ellipse cx="44" cy="52" rx="4.6" ry="5.6" fill="#3B2A2A"/><ellipse cx="76" cy="52" rx="4.6" ry="5.6" fill="#3B2A2A"/>
       <circle cx="45.6" cy="50" r="1.6" fill="#fff"/><circle cx="77.6" cy="50" r="1.6" fill="#fff"/></g>`;
  const mouth = mood === 'eat'
    ? `<ellipse cx="60" cy="68" rx="7" ry="6" fill="#B84A5A"/>`
    : mood === 'happy' ? `<path d="M52 64 q8 10 16 0" fill="#B84A5A" stroke="#3B2A2A" stroke-width="2"/>`
    : `<path d="M54 65 q3 4 6 0 q3 4 6 0" fill="none" stroke="#3B2A2A" stroke-width="2.2" stroke-linecap="round"/>`;
  const hatE = PET.hats[hat]?.e || '';
  const hatSVG = hat === 'chef'
    ? `<g transform="translate(60 14)"><rect x="-14" y="2" width="28" height="9" rx="3" fill="#fff" stroke="#E2D6C8" stroke-width="2"/>
        <circle cx="-9" cy="-3" r="8" fill="#fff" stroke="#E2D6C8" stroke-width="2"/><circle cx="0" cy="-7" r="9" fill="#fff" stroke="#E2D6C8" stroke-width="2"/><circle cx="9" cy="-3" r="8" fill="#fff" stroke="#E2D6C8" stroke-width="2"/></g>`
    : hatE ? `<text x="60" y="26" font-size="26" text-anchor="middle">${hatE}</text>` : '';
  return `<svg class="pet-svg mood-${mood}" viewBox="0 0 120 120" width="${size}" height="${size}" aria-label="${petName()}">
    <defs><radialGradient id="pg" cx="45%" cy="35%" r="70%"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#F1E7E1"/></radialGradient></defs>
    <ellipse cx="60" cy="110" rx="34" ry="6" fill="#000" opacity=".08"/>
    <g class="pet-tail"><circle cx="98" cy="82" r="10" fill="url(#pg)" stroke="#E6D8CF" stroke-width="2"/><circle cx="104" cy="74" r="7" fill="url(#pg)" stroke="#E6D8CF" stroke-width="2"/></g>
    <g class="pet-body">
      <path d="M22 70 C14 58 20 40 32 36 C34 22 50 16 60 22 C70 16 86 22 88 36 C100 40 106 58 98 70 C104 84 92 104 74 102 C68 108 52 108 46 102 C28 104 16 84 22 70Z" fill="url(#pg)" stroke="#E6D8CF" stroke-width="2.4"/>
      <g class="pet-ears"><path d="M30 38 C18 40 14 60 22 66 C30 64 36 52 36 42Z" fill="#F7D9C8" stroke="#E6C6B3" stroke-width="2"/>
      <path d="M90 38 C102 40 106 60 98 66 C90 64 84 52 84 42Z" fill="#F7D9C8" stroke="#E6C6B3" stroke-width="2"/></g>
      ${eyes}
      <ellipse cx="34" cy="62" rx="6" ry="4" fill="#FFB3B3" opacity=".7"/><ellipse cx="86" cy="62" rx="6" ry="4" fill="#FFB3B3" opacity=".7"/>
      <ellipse cx="60" cy="60" rx="4.5" ry="3.4" fill="#3B2A2A"/>
      ${mouth}
      <ellipse cx="44" cy="100" rx="8" ry="5" fill="#fff" stroke="#E6D8CF" stroke-width="2"/><ellipse cx="76" cy="100" rx="8" ry="5" fill="#fff" stroke="#E6D8CF" stroke-width="2"/>
    </g>
    ${hatSVG}
  </svg>`;
}

// ---------- Hội thoại ----------
const queue = [];
let showing = false;
export function playDialogue(id, { force = false, onDone } = {}) {
  const d = DIALOGUES[id]; if (!d) return;
  if (S.seen[id] && !force) return;
  queue.push({ id, d, onDone });
  if (!showing) nextDialogue();
}
function avatarHTML(c) {
  return c.avatar === 'pet' ? `<div class="ava pet">${petSVG({ mood: 'happy', size: 56, hat: S.pet.hat })}</div>` : `<div class="ava" style="--c:${c.color}">${c.avatar}</div>`;
}
function nextDialogue() {
  const job = queue.shift(); if (!job) { showing = false; return; }
  showing = true;
  S.seen[job.id] = 1; save();
  let i = 0;
  const wrap = h(`<div class="dlg-wrap"><div class="dlg-title">${esc(fmt(job.d.title))}</div><div class="dlg"><div class="dlg-ava"></div><div class="dlg-body"><div class="dlg-name"></div><div class="dlg-text"></div><div class="dlg-next">Chạm để tiếp ▸</div></div></div><button class="dlg-skip">Bỏ qua ⏭</button></div>`);
  $('#modals').append(wrap);
  let typing = null, full = '';
  const show = () => {
    const [who, text] = job.d.lines[i];
    const c = CHARACTERS[who] || CHARACTERS.narr;
    wrap.querySelector('.dlg').className = 'dlg ' + (who === 'narr' ? 'narr' : who === 'an' ? 'left' : 'right');
    wrap.querySelector('.dlg-ava').innerHTML = who === 'narr' ? '' : avatarHTML(c);
    wrap.querySelector('.dlg-name').textContent = c.name === 'Bánh Bao' ? petName() : c.name;
    full = fmt(text);
    const tEl = wrap.querySelector('.dlg-text'); tEl.textContent = '';
    let k = 0; clearInterval(typing);
    typing = setInterval(() => { k += 2; tEl.textContent = full.slice(0, k); if (k >= full.length) { clearInterval(typing); typing = null; } }, 18);
    sfx('page');
  };
  const end = () => { clearInterval(typing); wrap.remove(); job.onDone && job.onDone(); setTimeout(nextDialogue, 150); };
  wrap.addEventListener('click', (e) => {
    if (e.target.closest('.dlg-skip')) { end(); return; }
    if (typing) { clearInterval(typing); typing = null; wrap.querySelector('.dlg-text').textContent = full; return; }
    i++; if (i >= job.d.lines.length) end(); else show();
  });
  show();
}
export const dialogueShowing = () => showing;
