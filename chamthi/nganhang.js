{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rich = s => esc(s).replace(/_\{([^}]*)\}/g, '<sub>$1</sub>').replace(/\^\{([^}]*)\}/g, '<sup>$1</sup>');
const natural = TronDe.natural;
const today = () => new Date().toISOString().slice(0, 10);
const LV = ['NB', 'TH', 'VD'];
const S = { hps: {}, cur: null, mix: null, edit: null };
const hp = () => S.hps[S.cur];
const letters = () => 'ABCDE'.slice(0, hp()?.nopt || 4);
const parts = () => [...new Set(hp().qs.map(q => q.part))].sort(natural);

// ---------- mẫu phiếu (để chọn khi tạo kỳ thi) ----------
const TPLS = { [OMR.BUILTIN.id]: OMR.BUILTIN };
(window.MAU_CO_SAN || []).forEach(t => TPLS[t.id] = OMR.prep(t));

// ---------- lưu trữ ----------
let saveT = null, saving = Promise.resolve();
function save() {
  const h = hp(); if (!h) return; h.updated = Date.now();
  $('saveState').textContent = 'Đang lưu…'; clearTimeout(saveT);
  saveT = setTimeout(() => { saving = saving.then(() => api('putDoc', `nganhang/${h.id}.json`, h))
    .then(() => { $('saveState').textContent = `Đã lưu lên Google Drive lúc ${new Date().toLocaleTimeString('vi-VN')}.`; })
    .catch(e => { $('saveState').textContent = 'CHƯA LƯU ĐƯỢC: ' + (e.message || e) + '. Thử lại sau khi có mạng.'; }); }, 700);
}
async function load() {
  if (!apiKey() || !apiUrl()) { $('conn').innerHTML = 'Máy này chưa có liên kết truy cập. Mở trang <a href="index.html">Chấm bài</a> bằng liên kết cài đặt trước.'; render(); return; }
  $('conn').textContent = 'Đang tải ngân hàng từ Google Drive…';
  try {
    const [L, M] = await Promise.all([api('getDocs', 'nganhang/'), api('getDocs', 'mauphieu/').catch(() => [])]);
    (M || []).forEach(d => { if (d.data?.id && d.data.blocks) TPLS[d.data.id] = OMR.prep(d.data); });
    for (const d of L || []) if (d.data?.id) S.hps[d.data.id] = { nopt: 4, qs: [], ...d.data };
    $('conn').textContent = '';
  } catch (e) { $('conn').textContent = 'Không tải được ngân hàng: ' + (e.message || e); }
  S.cur = localStorage.getItem('nganhang-hp'); if (!S.hps[S.cur]) S.cur = Object.keys(S.hps).sort(natural)[0] || null;
  render();
}

// ---------- học phần ----------
function render() {
  const ids = Object.keys(S.hps).sort(natural);
  $('hpSel').innerHTML = ids.map(id => `<option value="${esc(id)}" ${id === S.cur ? 'selected' : ''}>${esc(S.hps[id].ma)} – ${esc(S.hps[id].ten)}</option>`).join('');
  $('empty').hidden = !!ids.length; $('body').hidden = !ids.length; $('btnHpEdit').disabled = !ids.length;
  if (!ids.length) return;
  renderQ(); renderMix();
}
$('hpSel').addEventListener('change', e => { S.cur = e.target.value; localStorage.setItem('nganhang-hp', S.cur); S.mix = null; render(); });
function openHp(isNew) {
  const h = isNew ? { ma: '', ten: '', truong: 'Trường Hoá & KHSS', khoa: 'Khoa KT Hóa học', nopt: 4 } : hp();
  $('hpDlg').dataset.new = isNew ? 1 : ''; $('hpDlgT').textContent = isNew ? 'Thêm học phần' : 'Thông tin học phần';
  $('hMa').value = h.ma; $('hTen').value = h.ten; $('hTruong').value = h.truong || ''; $('hKhoa').value = h.khoa || ''; $('hNopt').value = String(h.nopt || 4);
  $('hMa').disabled = !isNew; $('hDel').hidden = isNew; $('hErr').textContent = ''; $('hpDlg').hidden = false; $(isNew ? 'hMa' : 'hTen').focus();
}
$('btnHpNew').addEventListener('click', () => openHp(true));
$('btnHpEdit').addEventListener('click', () => openHp(false));
$('hCancel').addEventListener('click', () => { $('hpDlg').hidden = true; });
$('hOk').addEventListener('click', () => {
  const ma = $('hMa').value.trim().toUpperCase(), ten = $('hTen').value.trim();
  if (!/^[A-Z0-9._-]{2,20}$/.test(ma)) return $('hErr').textContent = 'Mã học phần gồm chữ không dấu và số, ví dụ CH2007.';
  if (!ten) return $('hErr').textContent = 'Nhập tên học phần.';
  if ($('hpDlg').dataset.new) {
    if (S.hps[ma]) return $('hErr').textContent = 'Đã có học phần mã này.';
    S.hps[ma] = { id: ma, ma, qs: [], created: Date.now() }; S.cur = ma; localStorage.setItem('nganhang-hp', ma);
  }
  Object.assign(hp(), { ten, truong: $('hTruong').value.trim(), khoa: $('hKhoa').value.trim(), nopt: +$('hNopt').value });
  $('hpDlg').hidden = true; save(); render();
});
$('hDel').addEventListener('click', async () => {
  const h = hp(); if (!confirm(`Xoá học phần ${h.ma} cùng ${h.qs.length} câu hỏi? Nên xuất Excel để lưu trữ trước.`)) return;
  try { await api('delDoc', `nganhang/${h.id}.json`); delete S.hps[h.id]; S.cur = Object.keys(S.hps)[0] || null; $('hpDlg').hidden = true; render(); }
  catch (e) { $('hErr').textContent = 'Không xoá được: ' + (e.message || e); }
});

// ---------- tab ----------
for (const t of ['q', 'm']) $('tab-' + t).addEventListener('click', () => { for (const u of ['q', 'm']) { $('tab-' + u).setAttribute('aria-selected', u === t); $('v-' + u).hidden = u !== t; } });

// ---------- danh sách câu hỏi ----------
function renderQ() {
  const h = hp(), P = parts();
  $('qCount').textContent = `(${h.qs.length})`;
  const fp = $('fPart').value;
  $('fPart').innerHTML = '<option value="">Tất cả</option>' + P.map(p => `<option ${p === fp ? 'selected' : ''}>${esc(p)}</option>`).join('');
  $('partList').innerHTML = P.map(p => `<option value="${esc(p)}">`).join('');
  const cnt = (f) => h.qs.filter(f).length;
  $('qStats').innerHTML = P.length ? P.map(p => `<span class="pill">${esc(p)}: ${cnt(q => q.part === p)}</span>`).join('') + ' · ' + LV.map(l => `${l} ${cnt(q => q.lvl === l)}`).join(' · ') + ` · ${cnt(q => q.typ === 'BT')} bài tập` : 'Ngân hàng trống.';
  const fl = $('fLvl').value, ft = $('fText').value.trim().toLowerCase();
  const L = h.qs.filter(q => (!fp || q.part === fp) && (!fl || q.lvl === fl) && (!ft || (q.text + ' ' + q.opts.join(' ')).toLowerCase().includes(ft)))
    .sort((a, b) => natural(a.part, b.part) || natural(a.id, b.id));
  $('qBody').innerHTML = L.map(q => `<tr><td><b>${esc(q.id)}</b></td><td>${esc(q.part)}</td><td><span class="tag">${esc(q.lvl)}</span><span class="tag">${esc(q.typ)}</span>${q.fixed ? '<span class="tag">không đảo</span>' : ''}</td>
    <td class="txt">${rich(q.text)}<div class="o">${q.opts.map((o, i) => `<b>${letters()[i]}.</b> ${rich(o)}`).join(' &nbsp; ')}</div>${q.img ? `<img src="${q.img}" alt="Hình câu ${esc(q.id)}">` : ''}</td>
    <td><b>${esc(q.ans)}</b></td><td><button class="sm" data-ed="${esc(q.id)}">Sửa</button> <button class="sm warn" data-rm="${esc(q.id)}">Xoá</button></td></tr>`).join('')
    || `<tr><td colspan="6" class="mute">${h.qs.length ? 'Không có câu nào khớp bộ lọc.' : 'Chưa có câu hỏi. Bấm “Thêm câu hỏi” hoặc “Nhập từ Excel”.'}</td></tr>`;
}
['fPart', 'fLvl'].forEach(id => $(id).addEventListener('change', renderQ));
$('fText').addEventListener('input', renderQ);
$('qBody').addEventListener('click', e => {
  const ed = e.target.dataset.ed, rm = e.target.dataset.rm;
  if (ed) openQ(hp().qs.find(q => q.id === ed));
  if (rm && confirm(`Xoá câu ${rm}?`)) { hp().qs = hp().qs.filter(q => q.id !== rm); save(); renderQ(); renderMix(); }
});

// ---------- sửa câu hỏi ----------
function nextId(part) {
  const used = new Set(hp().qs.map(q => q.id)); let n = 1;
  while (used.has(`${part}-${String(n).padStart(2, '0')}`)) n++; return `${part}-${String(n).padStart(2, '0')}`;
}
function openQ(q) {
  S.edit = q ? { ...q, opts: [...q.opts] } : { id: '', part: $('fPart').value || parts()[0] || '1', lvl: 'NB', typ: 'LT', text: '', opts: Array(letters().length).fill(''), ans: 'A', fixed: false, sol: '' };
  S.edit._orig = q ? q.id : null;
  const E = S.edit; while (E.opts.length < letters().length) E.opts.push('');
  $('qDlgT').textContent = q ? `Sửa câu ${q.id}` : 'Thêm câu hỏi';
  $('qId').value = E.id || nextId(E.part); $('qPart').value = E.part; $('qLvl').value = E.lvl; $('qTyp').value = E.typ; $('qText').value = E.text;
  $('qOpts').innerHTML = [...letters()].map((L, i) => `<div class="opt"><b>${L}.</b><input data-o="${i}" value="${esc(E.opts[i] || '')}" aria-label="Phương án ${L}"></div>`).join('');
  $('qAns').innerHTML = [...letters()].map(L => `<option ${L === E.ans ? 'selected' : ''}>${L}</option>`).join('');
  $('qFixed').checked = !!E.fixed; $('qSol').value = E.sol || ''; $('qErr').textContent = ''; $('qImgF').value = '';
  renderImg(); prevQ(); $('qDlg').hidden = false; $('qText').focus();
}
$('btnAdd').addEventListener('click', () => openQ(null));
function renderImg() { const E = S.edit; $('qImgBox').innerHTML = E.img ? `<div class="row"><img src="${E.img}" alt="Hình minh hoạ" style="max-width:260px;background:#fff;border-radius:6px"><button class="sm warn" id="qImgDel">Bỏ hình</button></div>` : ''; }
$('qImgBox').addEventListener('click', e => { if (e.target.id === 'qImgDel') { delete S.edit.img; delete S.edit.imgW; delete S.edit.imgH; renderImg(); prevQ(); } });
$('qImgF').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  const bmp = await createImageBitmap(f), s = Math.min(1, 1000 / bmp.width), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
  const png = c.toDataURL('image/png'), jpg = c.toDataURL('image/jpeg', 0.88);
  Object.assign(S.edit, { img: png.length < jpg.length * 1.3 ? png : jpg, imgW: Math.round(Math.min(340, c.width)), imgH: Math.round(Math.min(340, c.width) * c.height / c.width) });
  renderImg(); prevQ();
});
function readQ() {
  const E = S.edit; E.id = $('qId').value.trim(); E.part = $('qPart').value.trim(); E.lvl = $('qLvl').value; E.typ = $('qTyp').value; E.text = $('qText').value.trim();
  E.opts = [...document.querySelectorAll('#qOpts input')].map(i => i.value.trim()); E.ans = $('qAns').value; E.fixed = $('qFixed').checked; E.sol = $('qSol').value.trim();
  return E;
}
function prevQ() { const E = readQ(); $('qPrev').innerHTML = `<b>Câu …</b> ${rich(E.text)}${E.img ? `<div style="text-align:center"><img src="${E.img}" style="max-width:300px" alt=""></div>` : ''}<div>${E.opts.map((o, i) => `<span style="display:inline-block;min-width:45%;margin:2px 0"><b>${letters()[i]}.</b> ${rich(o)}${letters()[i] === E.ans ? ' ✓' : ''}</span>`).join(' ')}</div>`; }
$('qDlg').addEventListener('input', prevQ); $('qDlg').addEventListener('change', prevQ);
$('qPart').addEventListener('change', () => { if (!S.edit._orig) $('qId').value = nextId($('qPart').value.trim() || '1'); });
$('qCancel').addEventListener('click', () => { $('qDlg').hidden = true; S.edit = null; });
$('qOk').addEventListener('click', () => {
  const E = readQ(), h = hp();
  if (!E.id || !E.part) return $('qErr').textContent = 'Cần có mã câu và phần/chương.';
  if (!E.text) return $('qErr').textContent = 'Chưa nhập nội dung câu hỏi.';
  if (E.opts.some(o => !o)) return $('qErr').textContent = 'Nhập đủ các phương án.';
  if (new Set(E.opts).size < E.opts.length) return $('qErr').textContent = 'Có hai phương án trùng nhau.';
  if (E.id !== E._orig && h.qs.some(q => q.id === E.id)) return $('qErr').textContent = 'Mã câu đã tồn tại.';
  const { _orig, ...q } = E;
  h.qs = h.qs.filter(x => x.id !== _orig).concat(q);
  $('qDlg').hidden = true; S.edit = null; save(); renderQ(); renderMix();
});

// ---------- Excel ----------
const XHEAD = ['Mã câu', 'Phần/chương', 'Mức độ (NB/TH/VD)', 'Loại (LT/BT)', 'Nội dung câu hỏi', 'A', 'B', 'C', 'D', 'E', 'Đáp án', 'Không đảo (x)', 'Lời giải / ghi chú'];
function dl(data, name, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
const XT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
$('btnTpl').addEventListener('click', () => {
  const ws = XLSX.utils.aoa_to_sheet([XHEAD,
    ['1-01', '1', 'NB', 'LT', 'Đơn vị cơ bản của nhiệt độ trong hệ SI là:', 'Kelvin (K)', 'Độ Rankine (R)', 'Độ Fahrenheit (°F)', 'Độ Celsius (°C)', '', 'A', '', 'Ví dụ, xoá dòng này'],
    ['1-02', '1', 'TH', 'BT', 'Khối lượng riêng của nước là 1000 kg/m^{3}. Thể tích của 2 kg nước là:', '0,2 m^{3}', '2.10^{-3} m^{3}', '2 m^{3}', '0,02 m^{3}', '', 'B', '', '^{…} là chỉ số trên, _{…} là chỉ số dưới']]);
  ws['!cols'] = [8, 8, 9, 8, 60, 18, 18, 18, 18, 10, 8, 10, 30].map(w => ({ wch: w }));
  const guide = XLSX.utils.aoa_to_sheet([['HƯỚNG DẪN'], ['Mỗi dòng ở sheet "Cau hoi" là một câu. Cột E (phương án E) để trống nếu học phần dùng 4 phương án.'], ['Mã câu: duy nhất trong học phần, nên đặt theo phần, ví dụ 4.1-01. Để trống thì ứng dụng tự đặt.'],
    ['Phần/chương: dùng để chia khung đề khi trộn (ví dụ 4.1, 4.2, 5…).'], ['Mức độ: NB (nhận biết), TH (thông hiểu), VD (vận dụng). Loại: LT (lý thuyết), BT (bài tập).'],
    ['Chỉ số dưới viết m_{r}, chỉ số trên viết m^{3}.'], ['Không đảo: ghi x cho câu có phương án như "Cả A và B đều đúng".'], ['Hình minh hoạ: thêm trong ứng dụng sau khi nhập (nút Sửa).'], ['Câu trùng mã với câu đã có sẽ được thay bằng nội dung mới.']]);
  guide['!cols'] = [{ wch: 110 }];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Cau hoi'); XLSX.utils.book_append_sheet(wb, guide, 'Huong dan');
  dl(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), 'Mau_ngan_hang_cau_hoi.xlsx', XT);
});
$('btnExp').addEventListener('click', () => {
  const h = hp(), L = [...h.qs].sort((a, b) => natural(a.part, b.part) || natural(a.id, b.id));
  const ws = XLSX.utils.aoa_to_sheet([XHEAD, ...L.map(q => [q.id, q.part, q.lvl, q.typ, q.text, ...[0, 1, 2, 3, 4].map(i => q.opts[i] || ''), q.ans, q.fixed ? 'x' : '', (q.img ? '[có hình] ' : '') + (q.sol || '')])]);
  ws['!cols'] = [8, 8, 9, 8, 60, 18, 18, 18, 18, 10, 8, 10, 30].map(w => ({ wch: w }));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Cau hoi');
  dl(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Ngan_hang_${h.ma}_${today()}.xlsx`, XT);
});
$('btnImp').addEventListener('click', () => $('impFile').click());
$('impFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }), rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' });
    const h = hp(), nL = letters().length, add = [], bad = [];
    rows.forEach((r, i) => {
      if (i === 0 && /m[aã]/i.test(String(r[0])) && /n[oộ]i/i.test(String(r[4]))) return;
      const c = r.map(v => String(v ?? '').trim()); if (!c[4]) return;
      const opts = c.slice(5, 5 + nL), ans = c[10].toUpperCase(), part = c[1] || '1', lvl = (c[2] || 'NB').toUpperCase(), typ = (c[3] || 'LT').toUpperCase();
      if (opts.some(o => !o) || !letters().includes(ans) || !LV.includes(lvl)) { bad.push(i + 1); return; }
      add.push({ id: c[0], part, lvl, typ: typ === 'BT' ? 'BT' : 'LT', text: c[4], opts, ans, fixed: /^(x|có|co|1|yes)$/i.test(c[11]), sol: c[12].replace(/^\[có hình\]\s*/, '') });
    });
    if (!add.length) return $('qNote').textContent = 'Không có dòng hợp lệ. Hãy dùng đúng file Excel mẫu.' + (bad.length ? ` Dòng lỗi: ${bad.slice(0, 15).join(', ')}.` : '');
    let rep = 0;
    for (const q of add) {
      if (!q.id) q.id = nextId(q.part);
      const old = h.qs.find(x => x.id === q.id);
      if (old) { rep++; if (old.img && !q.img) Object.assign(q, { img: old.img, imgW: old.imgW, imgH: old.imgH }); }
      h.qs = h.qs.filter(x => x.id !== q.id).concat(q);
    }
    save(); renderQ(); renderMix();
    $('qNote').textContent = `Đã nhập ${add.length} câu (${rep} câu thay thế câu cùng mã).` + (bad.length ? ` Bỏ qua dòng thiếu phương án/đáp án/mức độ: ${bad.slice(0, 20).join(', ')}${bad.length > 20 ? '…' : ''}.` : '');
  } catch (err) { $('qNote').textContent = 'Không đọc được file: ' + (err.message || err); }
});

// ---------- trộn đề ----------
function khung() { return hp().khung || {}; }
function renderMix() {
  const h = hp(), P = parts(), K = khung();
  $('khBody').innerHTML = P.map(p => { const Q = h.qs.filter(q => q.part === p);
    return `<tr><td><b>${esc(p)}</b></td><td class="num">${Q.length} <span class="mute">(${LV.map(l => Q.filter(q => q.lvl === l).length).join('/')})</span></td><td><input type="number" min="0" max="${Q.length}" data-kh="${esc(p)}" value="${K.parts?.[p] ?? ''}" aria-label="Số câu phần ${esc(p)}"></td></tr>`; }).join('')
    || '<tr><td colspan="3" class="mute">Ngân hàng chưa có câu hỏi.</td></tr>';
  for (const l of LV) $('lv' + l).value = K.levels?.[l] ?? '';
  if (K.n) $('mN').value = K.n; if (K.start) $('mStart').value = K.start;
  if (K.mode) $('mMode').value = K.mode; if (K.order) $('mOrder').value = K.order;
  if (K.thoigian) $('eTime').value = K.thoigian; if (K.loai) $('eType').value = K.loai;
  if (!$('eName').value || $('eName').dataset.auto) { $('eName').value = `${h.ma} – ${$('eType').value === 'gk' ? 'Giữa kỳ' : 'Cuối kỳ'} ${today().slice(5, 7)}/${today().slice(0, 4)}`; $('eName').dataset.auto = 1; }
  if (!$('eDate').value) $('eDate').value = today();
  khTotal();
}
function khTotal() {
  const n = [...document.querySelectorAll('[data-kh]')].reduce((s, i) => s + (+i.value || 0), 0); $('khTotal').textContent = n + ' câu';
  const cur = $('eTpl').value;
  const fits = Object.values(TPLS).filter(t => t.count === n), other = Object.values(TPLS).filter(t => t.count !== n);
  $('eTpl').innerHTML = fits.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('') + (fits.length ? '' : `<option value="">(chưa có mẫu phiếu ${n} câu – thêm ở trang Mẫu phiếu)</option>`) +
    other.map(t => `<option value="${esc(t.id)}" disabled>${esc(t.name)} – ${t.count} câu</option>`).join('');
  if (fits.some(t => t.id === cur)) $('eTpl').value = cur; else if (fits.some(t => t.id === khung().tpl)) $('eTpl').value = khung().tpl;
  return n;
}
$('khBody').addEventListener('input', khTotal);
$('eType').addEventListener('change', () => { if ($('eName').dataset.auto) { delete $('eName').dataset.auto; $('eName').value = ''; renderMix(); } });
$('eName').addEventListener('input', () => { delete $('eName').dataset.auto; });
function readCfg() {
  const P = {}; document.querySelectorAll('[data-kh]').forEach(i => { if (+i.value > 0) P[i.dataset.kh] = +i.value; });
  const levels = {}; for (const l of LV) { const v = $('lv' + l).value; if (v !== '') levels[l] = +v; }
  return { parts: P, levels, n: +$('mN').value || 1, start: $('mStart').value.trim(), mode: $('mMode').value, order: $('mOrder').value,
    shuffleOpts: $('mShuf').checked, balance: $('mBal').checked, thoigian: +$('eTime').value || 60, loai: $('eType').value, tpl: $('eTpl').value, partOrder: parts() };
}
$('btnMix').addEventListener('click', () => {
  const h = hp(), c = readCfg(), total = Object.values(c.parts).reduce((s, v) => s + v, 0);
  const err = [];
  if (!total) err.push('Chưa nhập số câu cho phần nào.');
  for (const [p, n] of Object.entries(c.parts)) { const have = h.qs.filter(q => q.part === p).length; if (n > have) err.push(`Phần ${p} chỉ có ${have} câu, không lấy được ${n}.`); }
  const ls = Object.values(c.levels); if (ls.length === 3 && ls.reduce((s, v) => s + v, 0) !== total) err.push(`Tổng NB+TH+VD phải bằng ${total}.`);
  if (!/^\d{1,3}$/.test(c.start) || +c.start + c.n - 1 > 999) err.push('Mã đề bắt đầu không hợp lệ.');
  if (h.qs.some(q => q.opts.length !== letters().length)) err.push(`Có câu không đủ ${letters().length} phương án; sửa lại trước khi trộn.`);
  if (err.length) { $('mixNote').textContent = err.join(' '); $('mixOut').hidden = true; return; }
  const { thoigian, loai, tpl, partOrder, ...keep } = c;
  h.khung = { ...keep, thoigian, loai, tpl }; save();
  S.mix = { exams: TronDe.mix(h.qs, { ...c, seed: (Math.random() * 2 ** 31) | 0 }), cfg: c, info: { ma: h.ma, ten: h.ten, truong: h.truong, khoa: h.khoa, thoigian, loai } };
  const E = S.mix.exams;
  // kiểm tra mức độ đạt được
  const lvMiss = E.some(e => Object.entries(c.levels).some(([l, v]) => e.items.filter(i => i.lvl === l).length !== v));
  $('mixNote').textContent = lvMiss ? 'Lưu ý: ngân hàng không đủ câu để đạt đúng số câu theo mức độ ở mọi mã đề; ứng dụng đã chọn phương án gần nhất.' : '';
  $('mixBody').innerHTML = E.map(e => `<tr><td><b>${e.code}</b></td><td class="mono">${e.key}</td><td>${Object.values(e.cnt).join('/')}</td><td>${LV.map(l => e.items.filter(i => i.lvl === l).length).join('/')}</td></tr>`).join('');
  let mx = 0; for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) { const s = new Set(E[i].items.map(x => x.id)); mx = Math.max(mx, E[j].items.filter(x => s.has(x.id)).length); }
  const used = new Set(E.flatMap(e => e.items.map(i => i.id))).size;
  $('mixOverlap').textContent = E.length > 1 ? `Dùng ${used}/${h.qs.length} câu của ngân hàng. Hai mã đề bất kỳ trùng nhau tối đa ${mx}/${total} câu.` : `Dùng ${used}/${h.qs.length} câu của ngân hàng.`;
  $('mixOut').hidden = false; $('outNote').textContent = '';
  $('btnExam').disabled = !$('eTpl').value;
});
function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('không tải được ' + src)); document.head.appendChild(s); }); }
$('btnZip').addEventListener('click', async () => {
  const M = S.mix; if (!M) return; $('btnZip').disabled = true; $('outNote').textContent = 'Đang tạo file Word…';
  try {
    if (!window.docx) await loadScript('https://cdn.jsdelivr.net/npm/docx@9.21.0/dist/index.iife.js');
    if (!window.JSZip) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');
    const zip = new JSZip(), ma = M.info.ma;
    for (const e of M.exams) zip.file(`De thi ${ma} - Ma de ${e.code}.docx`, await docx.Packer.toBlob(TronDe.docxFor(e, M.info)));
    zip.file(`Dap_an_${ma}_${today()}.xlsx`, TronDe.answerBook(M.exams));
    dl(await zip.generateAsync({ type: 'blob' }), `Bo de ${ma} ${today()}.zip`, 'application/zip');
    $('outNote').textContent = `Đã tạo ${M.exams.length} đề Word và ma trận đáp án. Mở từng đề kiểm tra lại trình bày trước khi in.`;
  } catch (e) { $('outNote').textContent = 'Không tạo được file: ' + (e.message || e); }
  $('btnZip').disabled = false;
});
$('btnExam').addEventListener('click', async () => {
  const M = S.mix, T = TPLS[$('eTpl').value]; if (!M || !T) return;
  const name = $('eName').value.trim() || `${M.info.ma} – ${today()}`;
  if (T.count !== M.exams[0].items.length) return $('outNote').textContent = 'Mẫu phiếu không khớp số câu của đề.';
  if (!confirm(`Tạo kỳ thi “${name}” ở trang chấm bài với ${M.exams.length} mã đề, phiếu “${T.name}”?`)) return;
  const e = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, date: $('eDate').value || today(),
    keys: Object.fromEntries(M.exams.map(x => [x.code, x.key])), map: Object.fromEntries(M.exams.map(x => [x.code, x.items.map(i => i.id)])),
    opts: { tpl: T.id, hp: M.info.ma }, created: Date.now() };
  $('btnExam').disabled = true;
  try { await api('saveExam', e); $('outNote').innerHTML = `Đã tạo kỳ thi “${esc(name)}”. Mở <a href="index.html">trang chấm bài</a>, chọn kỳ thi này để chấm.`; }
  catch (err) { $('outNote').textContent = 'Không tạo được kỳ thi: ' + (err.message || err); $('btnExam').disabled = false; }
});
load();
}
