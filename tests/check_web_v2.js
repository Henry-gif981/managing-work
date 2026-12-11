#!/usr/bin/env node
/*
 Kiểm thử bản web v2 (kiem_tra_trich_dan_v2.html) bằng Playwright + Chrome headless.

   node tests/check_web_v2.js <khoa_luan.pdf|.docx> [thư_mục_kết_quả] [--pdfjs <thư mục build của pdfjs-dist@3.11.174>]

 In ra: số tài liệu, số trích dẫn thiếu, số tài liệu không dùng, số chỗ đánh dấu theo loại,
 số chỗ không tìm được toạ độ (phải bằng 0), phân bố điểm văn phong AI, lỗi JavaScript.
 Lưu: ảnh chụp mục "Chỗ cần sửa", vài ảnh cắt khoanh đỏ, ảnh khung xem trang, file Excel tải về.
 --pdfjs: trả pdf.min.js / pdf.worker.min.js từ thư mục này thay cho cdnjs (khi máy không vào được cdnjs).
*/
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const pj = args.indexOf('--pdfjs');
const pdfjsDir = pj >= 0 ? args.splice(pj, 2)[1] : null;
const input = path.resolve(args[0] || path.join(__dirname, 'sample_thesis.pdf'));
const out = path.resolve(args[1] || 'web_v2_check');
const page_url = 'file://' + path.resolve(__dirname, '..', 'web', 'kiem_tra_trich_dan_v2.html');
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 960 }, acceptDownloads: true });
  if (pdfjsDir) await ctx.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/*', route => {
    const f = path.join(pdfjsDir, path.basename(new URL(route.request().url()).pathname));
    route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f) });
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto(page_url);
  await page.waitForFunction(() => window.CheckCitations && window.CheckCitations.rep, null, { timeout: 30000 });
  const t0 = Date.now();
  await page.setInputFiles('#file', input);
  await page.waitForFunction(name => { const r = window.CheckCitations.rep; return (r && r.fileName === name && r.issues) || document.querySelector('#status.err'); }, path.basename(input), { timeout: 300000 });
  const err = await page.$eval('#status', s => s.classList.contains('err') ? s.textContent : '');
  if (err) { console.log('LỖI TRÊN TRANG:', err); await browser.close(); process.exit(1); }
  const secs = ((Date.now() - t0) / 1000).toFixed(1);

  const m = await page.evaluate(() => {
    const C = window.CheckCitations, r = C.rep, iss = r.issues;
    const byType = {}; for (const x of iss) byType[x.type] = (byType[x.type] || 0) + 1;
    const noCoord = r.src.kind === 'pdf' ? iss.filter(x => !C.issueBoxes(x).length).map(x => `#${x.no} ${x.type} ${x.block.location}: ${x.what.slice(0, 60)}`) : [];
    const ai = r.ai, lv = l => ai.paras.filter(p => p.level === l).length;
    const hist = [0, 0, 0, 0, 0]; for (const p of ai.paras) hist[Math.min(4, Math.floor(p.score / 20))]++;
    return {
      kind: r.src.kind, pages: r.src.pages ? r.src.pages.length : null,
      printed: r.src.pages ? r.src.pages.map(p => p.printed || '-').join(' ') : null,
      blocks: r.blocks.length, refs: r.refs.length, cits: r.cits.length,
      missing: r.cits.filter(c => c.status === 'missing').map(c => `${c.authors} (${c.year}) – ${c.block.location}`),
      unused: r.refs.filter(x => x.citeCount === 0).map(x => `#${x.no} ${x.firstAuthor} (${x.year || 'không năm'})`),
      byType, total: iss.length, noCoord,
      ai: { paras: ai.paras.length, high: lv('high'), medium: lv('medium'), low: lv('low'), pctHigh: ai.pctHigh, hist, scores: ai.paras.map(p => `${p.score}${p.level[0]} ${p.block.location}`) },
      refsText: r.refs.map(x => x.text), blocksText: r.blocks.map(b => b.text),
      citsList: r.cits.map(c => [c.authors, c.year, c.status]),
    };
  });
  console.log(`File: ${path.basename(input)} (${m.kind}${m.pages ? `, ${m.pages} trang, số in: ${m.printed}` : ''}) – đọc trong ${secs} giây`);
  console.log(`Khối văn bản: ${m.blocks} · tài liệu tham khảo: ${m.refs} · lượt trích dẫn: ${m.cits}`);
  console.log(`Trích dẫn thiếu: ${m.missing.length}`); m.missing.forEach(x => console.log('   - ' + x));
  console.log(`Tài liệu không dùng: ${m.unused.length}`); m.unused.forEach(x => console.log('   - ' + x));
  console.log(`Chỗ cần sửa: ${m.total} · theo loại: ${JSON.stringify(m.byType)}`);
  console.log(`Chỗ không tìm được toạ độ: ${m.noCoord.length}`); m.noCoord.forEach(x => console.log('   - ' + x));
  console.log(`Văn phong AI: ${m.ai.paras} đoạn được chấm · cao ${m.ai.high} · trung bình ${m.ai.medium} · thấp ${m.ai.low} · ${m.ai.pctHigh}% số từ ở mức cao`);
  console.log(`   phân bố điểm [0-19, 20-39, 40-59, 60-79, 80-100]: ${JSON.stringify(m.ai.hist)}`);
  console.log(`   ${m.ai.scores.join(' | ')}`);
  fs.writeFileSync(path.join(out, 'metrics.json'), JSON.stringify(m, null, 1));

  // ảnh mục "Chỗ cần sửa" và vài ảnh cắt
  const fixes = await page.$('#fixes');
  await fixes.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  for (let i = 0; i < 40; i++) {  // cuộn để ảnh tạo chậm (lazy) được vẽ
    const pending = await page.$$eval('#fixList .shot:not([data-done])', els => els.length);
    if (!pending) break;
    await page.$$eval('#fixList .shot:not([data-done])', els => els[0] && els[0].scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(400);
  }
  await fixes.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(out, 'cho_can_sua_man_hinh.png') });
  await fixes.screenshot({ path: path.join(out, 'cho_can_sua_toan_bo.png') });
  const shots = await page.$$eval('#fixList .fx', cards => cards.map(c => ({ no: c.dataset.no, type: c.dataset.type, png: c.querySelector('.shot canvas') ? c.querySelector('.shot canvas').toDataURL('image/png') : null })));
  const pick = {}; for (const s of shots) if (s.png && (pick[s.type] || []).length < 3) (pick[s.type] = pick[s.type] || []).push(s);
  for (const list of Object.values(pick)) for (const s of list) fs.writeFileSync(path.join(out, `anh_cat_${s.no}_${s.type}.png`), Buffer.from(s.png.split(',')[1], 'base64'));
  console.log(`Ảnh cắt đã vẽ: ${shots.filter(s => s.png).length}/${shots.length}; đã lưu ${Object.values(pick).flat().length} ảnh vào ${out}`);
  const vpng = await page.$eval('#vCanvas', c => c.toDataURL('image/png'));
  fs.writeFileSync(path.join(out, 'khung_xem_trang.png'), Buffer.from(vpng.split(',')[1], 'base64'));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#xlsx')]);
  await dl.saveAs(path.join(out, dl.suggestedFilename()));
  console.log('Excel:', dl.suggestedFilename());
  console.log('Lỗi JavaScript:', errors.length ? errors : 'không có');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
