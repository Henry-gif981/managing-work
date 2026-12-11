#!/usr/bin/env node
/*
 Kiểm thử bản web v3 (web/kiem_tra_trich_dan_v3.html) bằng Playwright + Chrome headless.

   node tests/check_web_v3.js [thư_mục_kết_quả] [--pdfjs <thư mục build của pdfjs-dist@3.11.174>]
   node tests/check_web_v3.js ket_qua --file Đề_án_1.pdf --report link_report.json   (chạy trên khóa luận thật)

 Không có --file: chạy bộ kiểm thử trên các file mẫu trong tests/ và in ĐẠT/LỖI cho từng mục.
 Có --file: đọc khóa luận, lưu links.json; nếu có --report thì nạp kết quả, chụp tab Link và mục
 "Chỗ cần sửa" đang lọc "Link hỏng", lưu ảnh cắt và file Excel.
*/
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
const pdfjsDir = opt('--pdfjs'), realFile = opt('--file'), realReport = opt('--report');
const OUT = path.resolve(args[0] || 'web_v3_check');
const T = path.resolve(__dirname), PAGE = 'file://' + path.resolve(T, '..', 'web', 'kiem_tra_trich_dan_v3.html');
fs.mkdirSync(OUT, { recursive: true });
let bad = 0;
const check = (ok, label, extra = '') => { if (!ok) bad++; console.log(`${ok ? 'ĐẠT' : 'LỖI'}  ${label}${extra ? ' – ' + extra : ''}`); };
const norm = s => s.replace(/[\s\u200b]+/g, ' ').trim();

async function open(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 960 }, acceptDownloads: true });
  if (pdfjsDir) await ctx.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(pdfjsDir, path.basename(new URL(r.request().url()).pathname))) }));
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const page = await ctx.newPage(); page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|fonts\.g/.test(m.text())) page.errors.push(m.text()); });
  await page.goto(PAGE);
  await page.waitForFunction(() => window.CheckCitations && window.CheckCitations.rep && window.CheckCitations.rep.issues, null, { timeout: 30000 });
  return { ctx, page };
}
async function load(page, file) {
  await page.setInputFiles('#file', file);
  await page.waitForFunction(n => { const r = window.CheckCitations.rep; return (r && r.fileName === n && r.issues) || document.querySelector('#status.err'); }, path.basename(file), { timeout: 300000 });
  const err = await page.$eval('#status', s => s.classList.contains('err') ? s.textContent : '');
  if (err) throw new Error(err);
}
async function download(page, sel, to) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click(sel)]);
  const f = path.join(OUT, to || dl.suggestedFilename()); await dl.saveAs(f); return f;
}
async function loadReport(page, file) {
  await page.setInputFiles('#linkFile', file);
  await page.waitForFunction(() => /Đã nạp|không khớp|không phải/.test(document.querySelector('#status').textContent));
  return page.$eval('#status', s => s.textContent);
}
const issueStats = page => page.evaluate(() => {
  const C = window.CheckCitations, r = C.rep, iss = r.issues;
  return { nos: iss.map(x => x.no), types: iss.reduce((o, x) => (o[x.type] = (o[x.type] || 0) + 1, o), {}),
    noCoord: r.src.kind === 'pdf' ? iss.filter(x => !C.issueBoxes(x).length).map(x => `#${x.no} ${x.type}`) : [],
    linkIssues: iss.filter(x => x.type === 'link').map(x => ({ no: x.no, ref: x.r.no, status: x.status, pages: C.issueBoxes(x).map(b => b.p) })) };
});
async function shotFixes(page, filter, name) {
  await page.click(`#fixFilter [data-f="${filter}"]`);
  await page.evaluate(() => document.querySelector('#fixes').scrollIntoView());
  for (let i = 0; i < 30; i++) {
    const left = await page.$$eval('#fixList .fx:not([hidden]) .shot:not([data-done])', e => e.length);
    if (!left) break;
    await page.$$eval('#fixList .fx:not([hidden]) .shot:not([data-done])', e => e[0].scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(350);
  }
  await page.evaluate(() => document.querySelector('#fixes').scrollIntoView()); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, name + '.png') });
  const shots = await page.$$eval('#fixList .fx:not([hidden])', cs => cs.map(c => ({ no: c.dataset.no, png: c.querySelector('.shot canvas') && c.querySelector('.shot canvas').toDataURL('image/png') })));
  for (const s of shots) if (s.png) fs.writeFileSync(path.join(OUT, `${name}_anh_cat_${s.no}.png`), Buffer.from(s.png.split(',')[1], 'base64'));
  return shots;
}
async function shotLinkTab(page, name) {
  await page.click('[data-tab="links"]');
  await page.evaluate(() => document.querySelector('#tabs').scrollIntoView()); await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(OUT, name + '.png') });
  return page.$$eval('#tbl tbody tr', rs => rs.map(r => ({ cls: r.className, cells: [...r.cells].map(c => c.innerText.trim()) })));
}

async function realRun(browser) {
  const { ctx, page } = await open(browser);
  await load(page, realFile);
  await download(page, '#linksJson', 'links.json');
  const m = await page.evaluate(() => { const r = window.CheckCitations.rep; return { refs: r.refs.length, missing: r.cits.filter(c => c.status === 'missing').length, unused: r.refs.filter(x => !x.citeCount).length, links: window.CheckCitations.linkRows(r).length }; });
  console.log(`Khóa luận: ${m.refs} tài liệu · ${m.missing} trích dẫn thiếu · ${m.unused} tài liệu không dùng · ${m.links} link → ${path.join(OUT, 'links.json')}`);
  if (realReport) {
    console.log(await loadReport(page, path.resolve(realReport)));
    await shotLinkTab(page, 'tab_link');
    const st = await issueStats(page);
    console.log('Chỗ cần sửa theo loại:', JSON.stringify(st.types), '| không tìm được toạ độ:', st.noCoord.length, st.noCoord.join(', '));
    if (st.linkIssues.length) await shotFixes(page, 'link', 'cho_can_sua_link_hong');
    await download(page, '#xlsx');
  }
  console.log('Lỗi JavaScript:', page.errors.length ? page.errors : 'không có');
  await ctx.close();
}

async function testSuite(browser) {
  // 1. Hồi quy: PDF mẫu của v2 vẫn ghép đoạn đúng, không còn gì về văn phong AI
  let { ctx, page } = await open(browser);
  await load(page, path.join(T, 'sample_thesis.pdf'));
  const exp = JSON.parse(fs.readFileSync(path.join(T, 'sample_thesis_pdf_expected.json'), 'utf8'));
  const g = await page.evaluate(() => { const r = window.CheckCitations.rep; return { blocks: r.blocks.map(b => b.text), refs: r.refs.map(x => x.text), cits: r.cits.map(c => [c.authors, c.year, c.status]) }; });
  const B = new Set(g.blocks.map(norm)), R = new Set(g.refs.map(norm));
  for (const [k, S] of [['paragraphs', B], ['references', R], ['headings', B]]) { const ok = exp[k].filter(x => S.has(norm(x))).length; check(ok === exp[k].length, `Ghép ${k} của sample_thesis.pdf`, `${ok}/${exp[k].length}`); }
  let st = await issueStats(page);
  check(st.nos.every((n, i) => n === i + 1), 'Số thứ tự "Chỗ cần sửa" liên tục', `1..${st.nos.length}`);
  check(JSON.stringify(st.types) === JSON.stringify({ missing: 5, review: 1, ref: 10 }) || (st.types.missing === 5 && st.types.review === 1 && st.types.ref === 10 && !st.types.ai), 'Các loại chỗ cần sửa (không còn loại AI)', JSON.stringify(st.types));
  check(st.noCoord.length === 0, 'Mọi chỗ cần sửa đều có toạ độ', String(st.noCoord.length));
  check(!(await page.$('#aisec')) && !(await page.$('#fixFilter [data-f="ai"]')), 'Không còn mục/nút "Văn phong giống AI"');
  await ctx.close();
  ({ ctx, page } = await open(browser));
  await load(page, path.join(T, 'sample_thesis_pdf.docx'));
  const gd = await page.evaluate(() => window.CheckCitations.rep.cits.map(c => [c.authors, c.year, c.status]));
  check(JSON.stringify(gd) === JSON.stringify(g.cits), 'Trích dẫn đọc từ PDF giống hệt đọc từ .docx', `${g.cits.length} lượt`);
  await ctx.close();

  // 2. Danh sách link
  ({ ctx, page } = await open(browser));
  await load(page, path.join(T, 'sample_thesis_links.pdf'));
  const lj = JSON.parse(fs.readFileSync(await download(page, '#linksJson', 'links.json'), 'utf8'));
  const want = JSON.parse(fs.readFileSync(path.join(T, 'sample_thesis_links_links.json'), 'utf8'));
  const strip = d => d.references.map(r => [r.no, r.apa, r.links.map(l => [l.url, l.from]), r.cited_at.map(c => c.location)]);
  check(JSON.stringify(strip(lj)) === JSON.stringify(strip(want)), 'links.json xuất từ PDF đúng như mong đợi', `${lj.references.reduce((s, r) => s + r.links.length, 0)} link`);
  const hidden = lj.references.find(r => r.no === 29), wrapped = lj.references.find(r => r.no === 23), dup = lj.references.find(r => r.no === 21);
  check(hidden.links[0] && hidden.links[0].from === 'hyperlink', 'Link ẩn sau chữ lấy từ chú thích Link của PDF', hidden.links[0] && hidden.links[0].url);
  check(wrapped.links[0].url.endsWith('-evidence-from-enterprise-census-data.pdf'), 'URL dài bị xuống dòng được nối lại');
  check(dup.links.length === 1, 'DOI vừa trong chữ vừa là link ẩn: bỏ trùng');
  check(lj.references.every(r => r.links.every(l => !/[.,;)]$/.test(l.url))), 'Không còn dấu câu dính cuối URL');
  let rows = await shotLinkTab(page, 'tab_link_chua_kiem_tra');
  check(rows.length === 11 && rows.every(r => r.cells[3] === 'Chưa kiểm tra' && r.cls === 'g'), 'Chưa nạp kết quả: tab Link hiện "Chưa kiểm tra" (xám)');
  check(await page.$eval('#tabNote', n => !n.hidden && /Tải danh sách link/.test(n.textContent)), 'Có hướng dẫn ngắn khi chưa kiểm tra');

  // 3. Nạp kết quả
  const msg = await loadReport(page, path.join(T, 'sample_thesis_links_report.json'));
  check(/khớp 30\/30/.test(msg), 'Nạp link_report.json', msg);
  rows = await shotLinkTab(page, 'tab_link');
  const cls = Object.fromEntries(rows.map(r => [r.cells[2].split('\n')[0], [r.cells[3], r.cls]]));
  check(cls['https://mpi.example.gov.vn/reports/fdi-2021'][0] === 'Hỏng' && cls['https://mpi.example.gov.vn/reports/fdi-2021'][1] === 'e', 'Link hỏng tô đỏ');
  check(cls['https://data.example.org/dataset/fdi-provinces'][1] === 'w', 'Link cần xem lại tô cam');
  check(cls['https://doi.org/10.1016/S0022-1996(97)00033-0'][1] === '', 'Link sống không tô màu');
  const mpi = rows.find(r => r.cells[2].startsWith('https://mpi.example.gov.vn'));
  check(/web\.archive\.org/.test(mpi.cells[5]) && /web\.archive\.org/.test(mpi.cells[6]), 'Có nguồn thay thế và mục APA mới', mpi.cells[6]);
  st = await issueStats(page);
  check(st.nos.every((n, i) => n === i + 1), 'Số thứ tự liên tục sau khi thêm loại Link hỏng', `1..${st.nos.length}`);
  check(st.types.link === 6 && st.linkIssues.every(x => x.pages.length), 'Loại "Link hỏng": 6 chỗ (3 hỏng + 3 cần xem lại), đều có toạ độ', JSON.stringify(st.types));
  check(st.noCoord.length === 0, 'Chỗ không tìm được toạ độ = 0');
  const shots = await shotFixes(page, 'link', 'cho_can_sua_link_hong');
  check(shots.length === 6 && shots.every(s => s.png), 'Nút lọc "Link hỏng": 6 thẻ, đủ ảnh cắt');
  const card = await page.$eval('#fixList .fx[data-type="link"]', c => c.innerText);
  check(/Trạng thái:/.test(card) && /Nguồn thay thế:/.test(card) && /Chỗ trong bài cần sửa theo:/.test(card), 'Thẻ ghi trạng thái, nguồn thay thế, mục APA, trang cần sửa');
  const xl = await download(page, '#xlsx', 'v3_links.xlsx');
  // 4. kết quả có link "Không kiểm tra được" (chạy trong sandbox) -> xám
  const sandbox = path.join(OUT, '..', 'v3', 'link_report_sandbox.json');
  if (fs.existsSync(sandbox)) {
    await loadReport(page, sandbox);
    rows = await shotLinkTab(page, 'tab_link_sandbox');
    check(rows.filter(r => r.cells[3] === 'Không kiểm tra được').every(r => r.cls === 'g') && rows.some(r => r.cells[3] === 'Không kiểm tra được'), '"Không kiểm tra được" tô xám');
  }
  check(page.errors.length === 0, 'Console không có lỗi', page.errors.join(' | '));
  await ctx.close();
  // 5. đường .docx: hyperlink của Word
  ({ ctx, page } = await open(browser));
  await load(page, path.join(T, 'sample_thesis_links.docx'));
  const dj = await page.evaluate(() => window.CheckCitations.linksJson(window.CheckCitations.rep));
  check(JSON.stringify(dj.references.map(r => r.links.map(l => l.url))) === JSON.stringify(lj.references.map(r => r.links.map(l => l.url))), 'Link đọc từ .docx giống hệt đọc từ PDF');
  check(page.errors.length === 0, 'Console không có lỗi (đường .docx)');
  await ctx.close();
  console.log(`Excel: ${xl}`);
}

(async () => {
  const browser = await chromium.launch();
  try { await (realFile ? realRun(browser) : testSuite(browser)); }
  finally { await browser.close(); }
  if (!realFile) console.log(bad ? `\n${bad} mục LỖI` : '\nTất cả ĐẠT');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
