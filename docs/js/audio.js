// Âm thanh tổng hợp bằng WebAudio (không cần file) + rung.
import { S } from './state.js';

let ctx = null, master = null, musicGain = null, musicTimer = null;

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.12; musicGain.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// iOS cần mở khóa audio bằng thao tác chạm đầu tiên
export function unlockAudio() { ac(); if (S.settings.music) startMusic(); }

function tone(freq, dur = 0.12, type = 'sine', vol = 1, when = 0, dest) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + when;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || master);
  o.start(t); o.stop(t + dur + 0.02);
}
function slide(f1, f2, dur, type = 'sine', vol = 1) {
  const c = ac(); if (!c) return;
  const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}

const SFX = {
  pop: () => slide(500, 900, 0.09, 'triangle', 0.6),
  tap: () => tone(700, 0.05, 'triangle', 0.3),
  merge: (lv = 1) => { const base = 440 * Math.pow(1.06, Math.min(lv, 12)); [0, 4, 7].forEach((s, i) => tone(base * Math.pow(2, s / 12), 0.16, 'triangle', 0.55, i * 0.05)); },
  bigmerge: () => [0, 4, 7, 12, 16].forEach((s, i) => tone(523 * Math.pow(2, s / 12), 0.2, 'triangle', 0.5, i * 0.06)),
  coin: () => { tone(988, 0.07, 'square', 0.18); tone(1319, 0.18, 'square', 0.18, 0.07); },
  deliver: () => [0, 2, 4, 7, 12].forEach((s, i) => tone(659 * Math.pow(2, s / 12), 0.14, 'sine', 0.5, i * 0.07)),
  levelup: () => [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => tone(523 * Math.pow(2, s / 12), 0.22, 'triangle', 0.45, i * 0.09)),
  error: () => { tone(220, 0.12, 'sawtooth', 0.15); tone(180, 0.15, 'sawtooth', 0.15, 0.1); },
  chest: () => { slide(300, 1200, 0.3, 'triangle', 0.4); tone(1568, 0.3, 'sine', 0.3, 0.25); },
  cook: () => { for (let i = 0; i < 6; i++) tone(200 + Math.random() * 200, 0.05, 'sawtooth', 0.06, i * 0.08); },
  build: () => { tone(330, 0.08, 'square', 0.15); tone(330, 0.08, 'square', 0.15, 0.12); tone(660, 0.25, 'triangle', 0.4, 0.26); },
  woof: () => { slide(600, 300, 0.12, 'sawtooth', 0.12); slide(650, 320, 0.12, 'sawtooth', 0.1); },
  heart: () => tone(1046 + Math.random() * 300, 0.12, 'sine', 0.3),
  page: () => slide(1200, 600, 0.06, 'triangle', 0.15),
};

export function sfx(name, arg) { if (!S.settings.sound) return; try { SFX[name] && SFX[name](arg); } catch (e) {} }

// ---------- Nhạc nền nhẹ nhàng (tự sinh) ----------
const MELODY = [0, 4, 7, 9, 7, 4, 2, 4, 0, 2, 4, 7, 9, 12, 9, 7];
const BASS = [0, 0, 5, 5, 7, 7, 5, 5];
export function startMusic() {
  const c = ac(); if (!c || musicTimer) return;
  let step = 0;
  const tick = () => {
    if (!S.settings.music) { stopMusic(); return; }
    const root = 392; // G4, ngũ cung vui
    const n = MELODY[step % MELODY.length];
    if (step % 2 === 0 || Math.random() < 0.5) tone(root * Math.pow(2, n / 12), 0.35, 'sine', 0.5, 0, musicGain);
    if (step % 2 === 0) tone(root / 2 * Math.pow(2, BASS[(step / 2) % BASS.length] / 12), 0.6, 'triangle', 0.5, 0, musicGain);
    step++;
  };
  musicTimer = setInterval(tick, 330);
}
export function stopMusic() { clearInterval(musicTimer); musicTimer = null; }

// ---------- Rung ----------
// Android: navigator.vibrate. iPhone (Safari iOS 18+): mẹo bấm vào công tắc <input switch> ẩn tạo rung nhẹ.
let hapticLabel = null;
function iosHaptic() {
  if (!hapticLabel) {
    const id = 'haptic-switch';
    const input = document.createElement('input');
    input.type = 'checkbox'; input.id = id; input.setAttribute('switch', '');
    input.style.cssText = 'position:fixed;left:-100px;top:-100px;opacity:0;pointer-events:none';
    hapticLabel = document.createElement('label'); hapticLabel.htmlFor = id;
    hapticLabel.style.cssText = 'position:fixed;left:-100px;top:-100px;opacity:0;pointer-events:none';
    document.body.append(input, hapticLabel);
  }
  hapticLabel.click();
}
export function buzz(ms = 15) {
  if (!S.settings.vibrate) return;
  try {
    if (navigator.vibrate) navigator.vibrate(ms);
    else iosHaptic();
  } catch (e) {}
}
