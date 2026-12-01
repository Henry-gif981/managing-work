// Cài đặt: âm thanh, nhạc, rung, ghép 5, chơi lại, xuất/nhập save
import { S, save, resetAll, exportSave, importSave } from '../state.js';
import { modal, confirmBox, toast } from '../ui.js';
import { startMusic, stopMusic, sfx } from '../audio.js';

export function openSettings() {
  const row = (k, label, desc) => `<label class="set-row"><span><b>${label}</b><small>${desc}</small></span><input type="checkbox" data-k="${k}" ${S.settings[k] ? 'checked' : ''}><i class="sw"></i></label>`;
  const m = modal(`<h3>⚙️ Cài đặt</h3>
    ${row('sound', '🔊 Âm thanh', 'Tiếng ghép, giao đơn…')}
    ${row('music', '🎵 Nhạc nền', 'Giai điệu nhẹ nhàng')}
    ${row('vibrate', '📳 Rung', 'Rung nhẹ khi ghép (iPhone iOS 18+ / Android)')}
    ${row('merge5', '✋ Ghép 5 ra 2', 'Kéo 1 món vào nhóm 4 món giống nhau liền kề → 2 món cấp cao')}
    <div class="set-btns">
      <button class="btn ghost exp">💾 Xuất file save</button>
      <label class="btn ghost imp">📂 Nhập file save<input type="file" accept=".json,application/json" hidden></label>
      <button class="btn danger reset">🗑️ Chơi lại từ đầu</button>
    </div>
    <p class="muted center">Quán Mây • Năng lượng vô hạn • Không quảng cáo<br>Tiến trình tự lưu trên máy này.</p>`);
  m.querySelectorAll('input[data-k]').forEach(inp => inp.onchange = () => {
    S.settings[inp.dataset.k] = inp.checked; save(); sfx('tap');
    if (inp.dataset.k === 'music') inp.checked ? startMusic() : stopMusic();
  });
  m.querySelector('.exp').onclick = () => {
    const blob = new Blob([exportSave()], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `quan-may-save-${new Date().toISOString().slice(0, 10)}.json`; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Đã xuất file save 💾', 'good');
  };
  m.querySelector('.imp input').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { importSave(await f.text()); toast('Đã nhập save! Đang tải lại…', 'good'); setTimeout(() => location.reload(), 700); }
    catch (err) { toast('File không hợp lệ: ' + err.message, 'warn'); }
  };
  m.querySelector('.reset').onclick = async () => {
    if (await confirmBox('Xóa toàn bộ tiến trình và chơi lại từ đầu? Không thể hoàn tác (trừ khi bạn đã xuất file save).', 'Xóa & chơi lại')) {
      resetAll(); location.reload();
    }
  };
}
