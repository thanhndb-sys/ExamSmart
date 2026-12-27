{
// Đáp án KHÔNG nằm trong mã nguồn công khai: chúng chỉ lưu trong Google Sheet của chủ ứng dụng.
const LS = 'chamthi-gh-v1';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = x => (x ?? 0).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const S = { exams: {}, results: {}, cur: null, examId: null, tab: 'scan' };
const ex = () => S.exams[S.examId];
const res = () => (S.results[S.examId] ||= []);
// ---- mẫu phiếu ----
const TPLS = { [OMR.BUILTIN.id]: OMR.BUILTIN };
(window.MAU_CO_SAN || []).forEach(t => TPLS[t.id] = OMR.prep(t));
const tplOf = e => TPLS[e?.opts?.tpl] || OMR.BUILTIN;
const tpl = () => tplOf(ex());
const nQ = () => tpl().count, OPTS = () => tpl().opts, sbdLen = () => tpl().sbd?.xs.length || 0, madeLen = () => tpl().made?.xs.length || 0;
async function loadTemplates() {          // mẫu phiếu do người dùng thêm (lưu trên Drive)
  try { const L = await api('getDocs', 'mauphieu/'); (L || []).forEach(d => { if (d.data?.id && d.data.blocks) TPLS[d.data.id] = OMR.prep(d.data); }); } catch (e) { console.warn('mẫu phiếu', e); }
}
function defaultExam() { return { id: 'ck2026', name: 'CH2007 – Cuối kỳ 12/2026', date: today(), keys: {}, map: {}, opts: { tpl: OMR.BUILTIN.id }, roster: [], created: Date.now() }; }

// ====================== LƯU TRỮ (Google Sheets / Drive qua Apps Script) ======================
// ---- kết nối máy chủ Google Apps Script (lưu vào Google Drive của chủ ứng dụng) ----
let downloads = null, assets = true, SHEET_URL = '', FOLDER_URL = '';
function saveLocal() {
  try { localStorage.setItem(LS, JSON.stringify({ exams: S.exams, results: Object.fromEntries(Object.entries(S.results).map(([k, L]) => [k, L.map(r => ({ ...r, _img: undefined }))])), examId: S.examId })); } catch (e) {}
}
function loadLocal() { try { const d = JSON.parse(localStorage.getItem(LS) || 'null'); if (d) { S.exams = d.exams || {}; S.results = d.results || {}; S.examId = d.examId; } } catch (e) {} }
// hàng đợi ghi tuần tự lên máy chủ
let chain = Promise.resolve(), pending = 0;
function q(fn) { pending++; updSync(); chain = chain.then(fn).catch(err => { console.error(err); }).finally(() => { pending--; updSync(); }); return chain; }
function updSync() {
  const bad = Object.values(S.results).flat().filter(r => r.synced === false).length;
  const b = $('btnSync'); if (!b) return;
  b.hidden = !bad && !pending; b.textContent = pending ? `Đang lưu lên Drive… (${pending})` : `Lưu lại ${bad} bài chưa lên Drive`;
  b.disabled = !!pending;
}
function putExam(e) { saveLocal(); const { roster, ...x } = e; q(() => api('saveExam', x)); }
function putRoster(e) { saveLocal(); q(() => api('saveRoster', e.id, e.roster || [])); }
function putRes(r) {
  saveLocal(); r.synced = false; updSync();
  const { _img, synced, ...x } = r;
  q(() => api('saveResult', x, _img || null, S.exams[r.exam]?.name || r.exam).then(o => { if (o && o.imgId) r.img = o.imgId; r.synced = true; delete r._img; saveLocal(); updSync(); })
    .catch(e => { r.synced = false; flash('Chưa lưu được lên Google Drive (' + (e.message || e) + '). Bấm “Lưu lại” ở tab Kết quả.'); throw e; }));
}
const resId = r => 'res_' + r.exam + '_' + r.sbd;
function drop(id) {
  saveLocal();
  if (id.startsWith('exam_')) q(() => api('deleteExam', id.slice(5)));
  else if (id.startsWith('res_')) { const [, exam, sbd] = id.split('_'); q(() => api('deleteResult', exam, sbd)); }
}
async function initDb() {
  try {
    const [st] = await Promise.all([api('getState'), loadTemplates()]);
    SHEET_URL = st.sheetUrl; FOLDER_URL = st.folderUrl;
    const L = $('sheetLink'); if (L) { L.href = SHEET_URL; L.hidden = false; }
    const exams = Object.fromEntries(st.exams.map(e => [e.id, e])), results = st.results || {};
    // bài còn trên máy nhưng chưa lên Drive
    for (const [id, list] of Object.entries(S.results)) for (const r of list) {
      const Ls = (results[id] ||= []); if (!Ls.some(x => x.sbd === r.sbd) && r.synced === false && (exams[id] || S.exams[id])) { Ls.push(r); }
    }
    for (const [id, e] of Object.entries(S.exams)) if (!exams[id] && (results[id] || []).length) exams[id] = e;
    if (!Object.keys(exams).length) { const e = defaultExam(); exams[e.id] = e; S.exams = exams; putExam(e); }
    S.exams = exams; S.results = results;
    if (!S.exams[S.examId]) S.examId = Object.keys(S.exams)[0];
    saveLocal(); renderAll();
    Object.values(results).flat().filter(r => r.synced === false).forEach(putRes);
    note('camNote', '');
  } catch (e) { const m = e.message || String(e); note('camNote', 'Không kết nối được Google Drive: ' + m + '. Đang dùng dữ liệu tạm trên máy.'); if (/khoá/i.test(m)) showSetup('Khoá không đúng, hãy nhập lại.'); }
}

// ====================== ĐIỀU HƯỚNG ======================
function show(tab) {
  S.tab = tab;
  for (const t of ['scan', 'list', 'stat', 'exam']) { $('tab-' + t).setAttribute('aria-selected', t === tab); $('v-' + t).hidden = t !== tab; }
  if (tab !== 'scan') stopCam();
  if (tab === 'stat') renderStats();
}
['scan', 'list', 'stat', 'exam'].forEach(t => $('tab-' + t).addEventListener('click', () => show(t)));
$('examSel').addEventListener('change', e => { S.examId = e.target.value; saveLocal(); S.cur = null; $('res').hidden = true; $('stage').hidden = false; renderAll(); });
function renderExamSel() {
  const ids = Object.keys(S.exams).sort((a, b) => (S.exams[b].created || 0) - (S.exams[a].created || 0));
  $('examSel').innerHTML = ids.map(id => `<option value="${esc(id)}" ${id === S.examId ? 'selected' : ''}>${esc(S.exams[id].name)}</option>`).join('');
}
function note(id, msg) { $(id).textContent = msg; }

// ====================== ÂM BÁO, HỘP THOẠI ======================
let AC = null;
function beep(ok = true) {
  if (!$('optSound').checked) return;
  try {
    AC ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(); o.connect(g); g.connect(AC.destination);
    o.frequency.value = ok ? 1046 : 330; g.gain.setValueAtTime(0.2, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + (ok ? 0.18 : 0.45));
    o.start(); o.stop(AC.currentTime + (ok ? 0.2 : 0.5));
  } catch (e) {}
  try { navigator.vibrate?.(ok ? 60 : [80, 60, 80]); } catch (e) {}
}
function ask(msg, input) {
  return new Promise(ok => {
    $('dlgMsg').textContent = msg; $('dlgInp').hidden = input === undefined; if (input !== undefined) $('dlgInp').value = input;
    $('dlg').hidden = false; if (input !== undefined) $('dlgInp').focus();
    const done = v => { $('dlg').hidden = true; $('dlgYes').onclick = $('dlgNo').onclick = null; ok(v); };
    $('dlgYes').onclick = () => done(input !== undefined ? $('dlgInp').value : true); $('dlgNo').onclick = () => done(input !== undefined ? null : false);
  });
}
let flashT = null;
function flash(msg) { note('camNote', msg); clearTimeout(flashT); flashT = setTimeout(() => note('camNote', ''), 6000); }

// ====================== CHẤM ======================
const studentOf = sbd => ex()?.roster?.find(s => s.sbd === sbd);
function grade(answers, made) {
  const K = ex()?.keys || {}, codes = Object.keys(K);
  const key = K[made] ?? (!madeLen() && codes.length === 1 ? K[codes[0]] : undefined);
  if (!key || key.length !== nQ()) return null;
  let ok = 0, blank = 0; answers.forEach((a, i) => { if (!a) blank++; else if (a === key[i]) ok++; });
  return { ok, blank, wrong: nQ() - ok - blank, score: Math.round(ok * 10 / nQ() * 100) / 100, key };
}
function issues(c) {                       // các vấn đề khiến không tự lưu được
  const out = [];
  if (madeLen() && /\?/.test(c.made)) out.push('Mã đề tô thiếu hoặc tô nhiều ô.');
  else if (!grade(c.answers, c.made)) out.push(`Chưa có đáp án mã đề ${c.made}.`);
  if (!new RegExp(`^\\d{${sbdLen()}}$`).test(c.sbd)) out.push('Số báo danh tô thiếu hoặc tô nhiều ô.');
  else {
    if (ex().roster?.length && !studentOf(c.sbd)) out.push(`SBD ${c.sbd} không có trong danh sách sinh viên.`);
    if (res().some(r => r.sbd === c.sbd)) out.push(`SBD ${c.sbd} đã được chấm trước đó.`);
  }
  const multi = c.flags.map((f, i) => f === 'nhiều' ? i + 1 : 0).filter(Boolean), er = c.flags.map((f, i) => f === 'tẩy?' ? i + 1 : 0).filter(Boolean);
  if (multi.length) out.push('Tô nhiều đáp án: câu ' + multi.join(', ') + ' (tính sai).');
  if (er.length) out.push('Có vết tẩy, máy chọn ô đậm hơn: câu ' + er.join(', ') + '.');
  return out;
}
function readCanvas(canvas) { return OMR.read(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height), tpl()); }

// vẽ phần trả lời (cắt theo 4 ô góc) kèm vòng đúng/sai
function drawShot(target, canvas, r, answers, made, sbd) {
  const g = grade(answers, made);
  const xs = r.quad.map(p => p[0] / r.scale), ys = r.quad.map(p => p[1] / r.scale);
  const pad = 0.04 * (Math.max(...xs) - Math.min(...xs));
  const x0 = Math.max(0, Math.min(...xs) - pad), y0 = Math.max(0, Math.min(...ys) - pad);
  const x1 = Math.min(canvas.width, Math.max(...xs) + pad), y1 = Math.min(canvas.height, Math.max(...ys) + pad);
  target.width = Math.round(x1 - x0); target.height = Math.round(y1 - y0);
  const ctx = target.getContext('2d'); ctx.drawImage(canvas, x0, y0, target.width, target.height, 0, 0, target.width, target.height);
  const T = tpl(), O = T.opts, rad = OMR.radiusPx(r.H, r.scale, T) * 1.25; ctx.lineWidth = Math.max(2, rad / 3.5);
  const ring = (x, y, color, dash) => { ctx.setLineDash(dash ? [rad / 2, rad / 3] : []); ctx.strokeStyle = color; ctx.beginPath(); ctx.arc(x - x0, y - y0, rad, 0, 7); ctx.stroke(); };
  answers.forEach((a, q) => {
    const k = g ? O.indexOf(g.key[q]) : -1, m = a ? O.indexOf(a) : -1;
    if (m >= 0) { const [x, y] = OMR.bubble(r.H, r.scale, q, m, T); ring(x, y, !g ? '#3b4fd8' : m === k ? '#11a36b' : '#e8452c'); }
    if (g && m !== k && k >= 0) { const [x, y] = OMR.bubble(r.H, r.scale, q, k, T); ring(x, y, '#11a36b', true); }
  });
  for (const [which, str] of [['made', made], ['sbd', sbd]]) if (T[which]) [...str].slice(0, T[which].xs.length).forEach((d, col) => { if (/\d/.test(d)) { const [x, y] = OMR.digitBubble(r.H, r.scale, which, col, +d, T); ring(x, y, '#3b4fd8'); } });
  ctx.setLineDash([]);
}

async function thumb(canvas, r, answers, made, sbd) {   // ảnh bài làm (JPEG) để lưu vào Drive
  try {
    const c = document.createElement('canvas'); drawShot(c, canvas, r, answers, made, sbd);
    const s = Math.min(1, 1000 / c.width), t = document.createElement('canvas'); t.width = Math.round(c.width * s); t.height = Math.round(c.height * s);
    t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
    return t.toDataURL('image/jpeg', 0.72);
  } catch (e) { return null; }
}

async function commit(c) {
  const g = grade(c.answers, c.made), st = studentOf(c.sbd);
  const old = res().find(r => r.sbd === c.sbd);
  const rec = { exam: S.examId, sbd: c.sbd, made: c.made, ans: [...c.answers], ok: g.ok, blank: g.blank, score: g.score,
    note: c.flags.includes('nhiều') ? 'Có câu tô nhiều đáp án' : '', ts: Date.now(), img: old?.img || null };
  rec._img = await thumb(c.canvas, c.r, c.answers, c.made, c.sbd);
  if (old) res().splice(res().indexOf(old), 1);
  res().push(rec); renderList();
  putRes(rec);
  return { rec, st };
}

// ====================== CAMERA ======================
let stream = null, video = null, live = null, loopT = null, good = 0, busy = false, waitClear = null, lost = 0;
async function startCam() {
  if (stream) return;
  $('stage').hidden = false; $('res').hidden = true; S.cur = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
  } catch (e) {
    stream = null;
    note('camNote', e && e.name === 'NotFoundError' ? 'Không tìm thấy camera trên thiết bị này.' :
      'Trình duyệt không cho Web App dùng camera trực tiếp. Hãy dùng nút “Chụp / chọn ảnh” (điện thoại sẽ mở camera để chụp từng phiếu).');
    return;
  }
  note('camNote', '');
  const st = $('stage'); st.innerHTML = '';
  video = document.createElement('video'); video.playsInline = true; video.muted = true; video.setAttribute('playsinline', ''); video.srcObject = stream;
  video.style.cssText = 'position:absolute;width:2px;height:2px;opacity:0';
  live = document.createElement('canvas'); live.className = 'live';
  const guide = document.createElement('div'); guide.className = 'guide'; guide.innerHTML = '<i></i><i></i><i></i><i></i>';
  const hint = document.createElement('div'); hint.className = 'hint'; hint.id = 'hint'; hint.textContent = 'Đang tìm 4 ô vuông định vị…';
  const toast = document.createElement('div'); toast.className = 'toast'; toast.id = 'toast'; toast.hidden = true;
  st.append(video, live, guide, hint, toast);
  await video.play().catch(() => {});
  $('btnCam').textContent = 'Tắt camera'; good = 0; loop();
}
function stopCam() {
  clearTimeout(loopT); loopT = null;
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  $('btnCam').textContent = 'Mở camera';
}
function frameCanvas(maxSide) {
  const w = video.videoWidth, h = video.videoHeight, s = Math.min(1, maxSide / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
  c.getContext('2d').drawImage(video, 0, 0, c.width, c.height); return c;
}
let toastT = null;
function toast(msg, color) { const t = $('toast'); if (!t) return; t.textContent = msg; t.style.background = color || 'rgba(17,163,107,.95)'; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600); }
function loop() {
  if (!stream) return;
  loopT = setTimeout(loop, 280);
  if (busy || !video.videoWidth) return;
  const small = frameCanvas(960), r = readCanvas(small);
  live.width = small.width; live.height = small.height;
  const lc = live.getContext('2d'); lc.drawImage(small, 0, 0);
  if (r.ok) {
    lc.strokeStyle = r.quality > 0.75 ? '#4fc1c6' : '#f7e463'; lc.lineWidth = 4; lc.beginPath();
    r.quad.forEach(([x, y], i) => (i ? lc.lineTo(x / r.scale, y / r.scale) : lc.moveTo(x / r.scale, y / r.scale))); lc.closePath(); lc.stroke();
  }
  const hint = $('hint');
  if (waitClear) {                         // chờ đổi sang tờ khác
    if (!r.ok) lost++; else lost = 0;
    if (lost >= 2 || (r.ok && new RegExp(`^\\d{${sbdLen()}}$`).test(r.sbd) && r.sbd !== waitClear)) { waitClear = null; lost = 0; }
    else { hint.textContent = `Đã lưu SBD ${waitClear}. Đặt tờ tiếp theo…`; good = 0; return; }
  }
  if (r.ok && r.quality > 0.75) { good++; hint.textContent = 'Giữ yên…'; }
  else { good = 0; hint.textContent = r.ok ? 'Chưa rõ nét, giữ máy song song với phiếu' : 'Đang tìm 4 ô vuông định vị…'; }
  if (good >= 2) { busy = true; good = 0; process(frameCanvas(2000), true).finally(() => { busy = false; }); }
}
$('btnCam').addEventListener('click', () => (stream ? stopCam() : startCam()));

// ====================== ẢNH CHỤP / CHỌN ======================
async function fileCanvas(f) {
  let src;
  try { src = await createImageBitmap(f, { imageOrientation: 'from-image' }); }
  catch (_) { src = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = URL.createObjectURL(f); }); }
  const s = Math.min(1, 2400 / Math.max(src.width, src.height)), c = document.createElement('canvas');
  c.width = Math.round(src.width * s); c.height = Math.round(src.height * s); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c;
}
$('btnPhoto').addEventListener('click', () => $('file').click());
function showQuick(msg) {
  $('quickMsg').textContent = msg; $('quick').hidden = false; $('stage').hidden = true;
  window.scrollTo({ top: 0 });
}
$('btnNext').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  stopCam(); $('quick').hidden = true; note('camNote', 'Đang đọc phiếu…');
  await process(await fileCanvas(f), false);
});

async function process(canvas, fromCam) {
  const r = readCanvas(canvas);
  if (!r.ok) {
    if (fromCam) return;                   // camera: thử lại ở khung hình sau
    note('camNote', r.error + ' Hãy chụp lại: đủ 4 ô vuông đen ở góc phần trả lời, đủ sáng, không bị bóng che.'); beep(false); return;
  }
  const c = { canvas, r, answers: [...r.answers], flags: [...r.flags], made: r.made, sbd: r.sbd, fromCam };
  if (fromCam && waitClear === null) {
    const same = res().find(x => x.sbd === c.sbd && x.made === c.made && x.ans.join() === c.answers.join());
    if (same) { waitClear = c.sbd; lost = 0; toast(`SBD ${c.sbd} đã chấm rồi (${fmt(same.score)} điểm), bỏ qua.`, 'rgba(59,79,216,.95)'); return; }
  }
  if (!fromCam && $('optAuto').checked && !issues(c).length) {
    const { rec, st } = await commit(c);
    beep(true); S.cur = null; $('res').hidden = true;
    showQuick(`Đã lưu SBD ${rec.sbd}${st ? ' · ' + st.name : ''}: ${fmt(rec.score)} điểm (${rec.ok}/${nQ()} câu đúng).`);
    return;
  }
  if (fromCam && $('optAuto').checked && !issues(c).length) {
    const { rec, st } = await commit(c);
    beep(true); waitClear = rec.sbd; lost = 0;
    toast(`${rec.sbd}${st ? ' · ' + st.name : ''} — ${fmt(rec.score)} điểm (${rec.ok}/${nQ()})`);
    return;
  }
  if (fromCam) { stopCam(); beep(false); }
  S.cur = c; $('fMade').value = c.made; $('fSbd').value = c.sbd;
  $('res').hidden = false; $('stage').hidden = true; renderCur();
  $('res').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function renderCur() {
  const c = S.cur; if (!c) return;
  c.made = $('fMade').value.trim(); c.sbd = $('fSbd').value.trim();
  const g = grade(c.answers, c.made), st = studentOf(c.sbd);
  $('sScore').textContent = g ? fmt(g.score) : '–';
  $('sDetail').textContent = g ? `Đúng ${g.ok}/${nQ()} · Sai ${g.wrong} · Bỏ trống ${g.blank}` : '';
  $('sWho').textContent = st ? `${st.name}${st.lop ? ' · ' + st.lop : ''}${st.mssv ? ' · MSSV ' + st.mssv : ''}` : '';
  $('sFlags').textContent = issues(c).join(' ');
  $('qgrid').innerHTML = gridHtml(c.answers, c.flags, g);
  drawShot($('shot'), c.canvas, c.r, c.answers, c.made, c.sbd);
}
function gridHtml(answers, flags, g) {
  return answers.map((a, i) => {
    const k = g?.key[i], cls = !a ? 'bl' : !g ? '' : a === k ? 'ok' : 'no';
    return `<button class="q ${cls} ${flags[i] && flags[i] !== 'trống' ? 'fl' : ''}" data-i="${i}"><span>${i + 1}</span><b>${a || '–'}</b>${g && a !== k ? `<span>${k}</span>` : ''}</button>`;
  }).join('');
}
const cycle = a => { const seq = [...OPTS(), '']; return seq[(seq.indexOf(a) + 1) % seq.length]; };
$('qgrid').addEventListener('click', e => {
  const b = e.target.closest('.q'); if (!b) return; const i = +b.dataset.i;
  S.cur.answers[i] = cycle(S.cur.answers[i]); S.cur.flags[i] = ''; renderCur();
});
['fMade', 'fSbd'].forEach(id => $(id).addEventListener('input', renderCur));
$('btnDrop').addEventListener('click', () => { const cam = S.cur?.fromCam; S.cur = null; $('res').hidden = true; $('stage').hidden = false; if (cam) startCam(); });
$('btnSave').addEventListener('click', async () => {
  const c = S.cur; if (!c) return; renderCur();
  if (!grade(c.answers, c.made)) return note('sFlags', `Chưa lưu: mã đề chưa có đáp án đủ ${nQ()} câu.`);
  if (!new RegExp(`^\\d{${sbdLen()}}$`).test(c.sbd)) { note('sFlags', `Chưa lưu: số báo danh cần đủ ${sbdLen()} chữ số.`); return $('fSbd').focus(); }
  const dup = res().find(x => x.sbd === c.sbd);
  if (dup && !(await ask(`SBD ${c.sbd} đã có kết quả ${fmt(dup.score)} điểm. Thay bằng kết quả mới?`))) return;
  const { rec } = await commit(c);
  S.cur = null; $('res').hidden = true; $('stage').hidden = false;
  flash(`Đã lưu SBD ${rec.sbd}: ${fmt(rec.score)} điểm.`); beep(true);
  if (c.fromCam) { waitClear = rec.sbd; startCam(); }
  else { showQuick(`Đã lưu SBD ${rec.sbd}: ${fmt(rec.score)} điểm.`); $('file').click(); }
});

// ====================== KẾT QUẢ ======================
function rowsView() {
  const q = $('q').value.trim().toLowerCase(), sort = $('sort').value;
  let L = res().map(r => ({ r, s: studentOf(r.sbd) }));
  if (q) L = L.filter(({ r, s }) => [r.sbd, s?.name, s?.lop, s?.mssv, r.made].join(' ').toLowerCase().includes(q));
  const flag = ({ r, s }) => (r.note ? 2 : 0) + (ex().roster?.length && !s ? 1 : 0);
  L.sort(sort === 'sbd' ? (a, b) => a.r.sbd.localeCompare(b.r.sbd) : sort === 'score' ? (a, b) => b.r.score - a.r.score :
    sort === 'flag' ? (a, b) => flag(b) - flag(a) || b.r.ts - a.r.ts : (a, b) => b.r.ts - a.r.ts);
  return L;
}
function stats(list) {
  const sc = list.map(r => r.score).sort((a, b) => a - b), n = sc.length;
  if (!n) return null;
  const mean = sc.reduce((a, b) => a + b, 0) / n, med = n % 2 ? sc[n >> 1] : (sc[n / 2 - 1] + sc[n / 2]) / 2;
  const sd = Math.sqrt(sc.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
  return { n, mean, med, sd, max: sc[n - 1], min: sc[0], pass: sc.filter(x => x >= 4).length };
}
function renderList() {
  const R = res(), e = ex();
  $('cnt').textContent = R.length ? `(${R.length})` : '';
  $('listTitle').textContent = 'Kết quả · ' + (e?.name || '');
  const s = stats(R), roster = e?.roster || [];
  $('kpis').innerHTML = s ? `<div><b>${s.n}</b>bài đã chấm${roster.length ? ' / ' + roster.length + ' SV' : ''}</div><div><b>${fmt(s.mean)}</b>điểm trung bình</div><div><b>${s.pass}</b>bài từ 4 điểm (${Math.round(100 * s.pass / s.n)}%)</div>` : '<div>Chưa có bài nào.</div>';
  $('tbody').innerHTML = rowsView().map(({ r, s }) => {
    const tags = [r.note ? '<span class="tag w">tô nhiều</span>' : '', r.blank ? `<span class="tag">${r.blank} trống</span>` : '', roster.length && !s ? '<span class="tag r">ngoài DS</span>' : ''].join('');
    return `<tr class="click" data-sbd="${esc(r.sbd)}"><td class="num" style="text-align:left">${esc(r.sbd)}</td><td>${esc(s?.name || '')}${s?.lop ? `<div class="mute">${esc(s.lop)}</div>` : ''}</td><td>${esc(r.made)}</td><td class="num">${r.ok}/${nQ()}</td><td class="num"><b>${fmt(r.score)}</b></td><td>${tags}</td></tr>`;
  }).join('');
  const done = new Set(R.map(r => r.sbd)), miss = roster.filter(x => !done.has(x.sbd));
  $('missH').hidden = !roster.length || !miss.length;
  $('miss').textContent = roster.length && miss.length ? miss.map(x => `${x.sbd} ${x.name}`).join(' · ') : '';
}
$('q').addEventListener('input', renderList); $('sort').addEventListener('change', renderList);
$('btnClear').addEventListener('click', async () => {
  const R = res(); if (!R.length) return;
  if (!(await ask(`Xoá toàn bộ ${R.length} kết quả của “${ex().name}”? Nên tải Excel trước.`))) return;
  S.results[S.examId] = []; renderList(); saveLocal(); const id = S.examId; q(() => api('clearResults', id));
});

// chi tiết một bài: xem ảnh, sửa, xoá
let D = null;
$('tbody').addEventListener('click', e => {
  const tr = e.target.closest('tr[data-sbd]'); if (!tr) return;
  const r = res().find(x => x.sbd === tr.dataset.sbd); if (!r) return;
  D = { r, ans: [...r.ans] }; renderDetail(); $('detail').hidden = false;
});
function renderDetail() {
  const { r, ans } = D, s = studentOf(r.sbd), g = grade(ans, r.made);
  $('dTitle').textContent = `SBD ${r.sbd}${s ? ' · ' + s.name : ''}`;
  if (r._img) $('dImgBox').innerHTML = `<img class="shot" alt="Ảnh phần trả lời" src="${r._img}">`;
  else if (r.img) {
    if (D.imgFor !== r.img) { D.imgFor = r.img; $('dImgBox').innerHTML = '<p class="mute">Đang tải ảnh từ Drive…</p>';
      api('getImage', r.img).then(u => { if (D && D.r === r && /^data:image\//.test(u)) $('dImgBox').innerHTML = `<img class="shot" alt="Ảnh phần trả lời của SBD ${esc(r.sbd)}" src="${u}">`; })
        .catch(() => { if (D && D.r === r) $('dImgBox').innerHTML = '<p class="mute">Không tải được ảnh.</p>'; }); }
  } else $('dImgBox').innerHTML = '<p class="mute">Không có ảnh lưu kèm bài này.</p>';
  $('dInfo').textContent = `Mã đề ${r.made} · ${g ? `Đúng ${g.ok}/${nQ()} · ${fmt(g.score)} điểm` : 'chưa có đáp án'} · chấm lúc ${new Date(r.ts).toLocaleString('vi-VN')}. Chạm vào câu để sửa.`;
  $('dGrid').innerHTML = gridHtml(ans, [], g);
}
$('dGrid').addEventListener('click', e => { const b = e.target.closest('.q'); if (!b) return; D.ans[+b.dataset.i] = cycle(D.ans[+b.dataset.i]); renderDetail(); });
$('dClose').addEventListener('click', () => { $('detail').hidden = true; D = null; });
$('dSave').addEventListener('click', () => {
  const g = grade(D.ans, D.r.made); if (!g) return;
  Object.assign(D.r, { ans: [...D.ans], ok: g.ok, blank: g.blank, score: g.score, note: D.r.note && D.ans.join('') !== D.r.ans.join('') ? '' : D.r.note, edited: true });
  putRes(D.r); renderList(); $('detail').hidden = true; D = null;
});
$('dDel').addEventListener('click', async () => {
  if (!(await ask(`Xoá bài của SBD ${D.r.sbd}?`))) return;
  S.results[S.examId] = res().filter(x => x !== D.r); drop(resId(D.r)); renderList(); $('detail').hidden = true; D = null;
});

// ====================== THỐNG KÊ ======================
function itemAnalysis(mode) {
  // mode: 'bank' gộp theo mã câu ngân hàng; hoặc một mã đề
  const R = res(), e = ex(), byScore = [...R].sort((a, b) => b.score - a.score), k = Math.max(1, Math.round(R.length * 0.27));
  const up = new Set(byScore.slice(0, k)), lo = new Set(byScore.slice(-k));
  const items = new Map();
  for (const r of R) {
    const key = e.keys[r.made]; if (!key) continue;
    if (mode !== 'bank' && r.made !== mode) continue;
    r.ans.forEach((a, i) => {
      const id = mode === 'bank' ? (e.map?.[r.made]?.[i] || `${r.made}-${i + 1}`) : String(i + 1);
      let it = items.get(id); if (!it) items.set(id, it = { id, n: 0, ok: 0, cnt: Object.fromEntries([...OPTS(), ''].map(o => [o, 0])), uN: 0, uOk: 0, lN: 0, lOk: 0, ord: i });
      const right = a === key[i];
      it.n++; it.ok += right; it.cnt[a || ''] = (it.cnt[a || ''] || 0) + 1;
      if (up.has(r)) { it.uN++; it.uOk += right; } if (lo.has(r)) { it.lN++; it.lOk += right; }
      // phương án theo vị trí của đáp án đúng (khi gộp nhiều mã đề, vị trí đúng khác nhau)
      it.right = (it.right || 0) + right; it.blank = it.cnt[''];
    });
  }
  return [...items.values()].map(it => ({ ...it, p: it.n ? it.ok / it.n : 0, d: (it.uN ? it.uOk / it.uN : 0) - (it.lN ? it.lOk / it.lN : 0) }));
}
function renderStats() {
  const R = res(), e = ex();
  $('statTitle').textContent = 'Thống kê · ' + (e?.name || '');
  $('statEmpty').hidden = !!R.length; $('statBody').hidden = !R.length;
  if (!R.length) return;
  const s = stats(R);
  $('skpis').innerHTML = `<div><b>${s.n}</b>bài</div><div><b>${fmt(s.mean)}</b>trung bình</div><div><b>${fmt(s.med)}</b>trung vị</div><div><b>${fmt(s.sd)}</b>độ lệch chuẩn</div><div><b>${fmt(s.max)}</b>cao nhất</div><div><b>${fmt(s.min)}</b>thấp nhất</div><div><b>${Math.round(100 * s.pass / s.n)}%</b>từ 4 điểm</div>`;
  const bins = new Array(10).fill(0); R.forEach(r => bins[Math.min(9, Math.floor(r.score))]++);
  const mx = Math.max(...bins, 1);
  $('hist').innerHTML = bins.map(b => `<div style="height:${(100 * b / mx).toFixed(1)}%"><span>${b || ''}</span></div>`).join('');
  const codes = [...new Set(R.map(r => r.made))].sort();
  $('byCode').innerHTML = codes.map(c => { const t = stats(R.filter(r => r.made === c)); return `<tr><td>${esc(c)}</td><td class="num">${t.n}</td><td class="num">${fmt(t.mean)}</td><td class="num">${fmt(t.max)}</td><td class="num">${fmt(t.min)}</td></tr>`; }).join('');
  const hasMap = codes.some(c => e.map?.[c]?.length === nQ());
  const sel = $('itemMode'), prev = sel.value;
  sel.innerHTML = (hasMap ? '<option value="bank">Gộp theo câu hỏi ngân hàng (mọi mã đề)</option>' : '') + codes.map(c => `<option value="${esc(c)}">Mã đề ${esc(c)} – theo số câu</option>`).join('');
  if ([...sel.options].some(o => o.value === prev)) sel.value = prev;
  renderItems();
}
function renderItems() {
  const mode = $('itemMode').value; if (!mode) return;
  const e = ex(), list = itemAnalysis(mode);
  list.sort(mode === 'bank' ? (a, b) => a.id.localeCompare(b.id, 'vi', { numeric: true }) : (a, b) => a.ord - b.ord);
  $('items').innerHTML = list.map(it => {
    let distHtml;
    if (mode === 'bank') {   // vị trí đáp án đúng khác nhau giữa các mã đề: hiện đúng / sai / trống
      const wrong = it.n - it.ok - it.cnt[''];
      distHtml = [[it.ok, '#4fc1c6', 'đúng'], [wrong, '#7d8bd1', 'sai'], [it.cnt[''], '#3a4677', 'trống']].filter(x => x[0]).map(([v, c, t]) => `<i style="width:${(100 * v / it.n).toFixed(1)}%;background:${c}" title="${t}: ${v}">${v}</i>`).join('');
    } else {
      const key = e.keys[mode][it.ord];
      distHtml = [...OPTS(), ''].filter(o => it.cnt[o]).map(o => `<i style="width:${(100 * it.cnt[o] / it.n).toFixed(1)}%;background:${o === key ? '#4fc1c6' : o ? '#7d8bd1' : '#3a4677'}" title="${o || 'trống'}: ${it.cnt[o]}">${o || '–'}${it.cnt[o]}</i>`).join('');
    }
    const tags = [it.p < 0.3 ? '<span class="tag r">khó</span>' : '', it.p > 0.9 ? '<span class="tag">dễ</span>' : '', it.n >= 10 && it.d < 0 ? '<span class="tag r">D âm</span>' : it.n >= 10 && it.d < 0.2 ? '<span class="tag w">PB kém</span>' : ''].join('');
    return `<tr><td>${esc(it.id)}</td><td class="num">${it.n}</td><td><div style="display:flex;gap:8px;align-items:center"><div class="bar" style="flex:1"><i style="width:${(100 * it.p).toFixed(0)}%"></i></div><span>${Math.round(100 * it.p)}%</span></div></td><td class="num">${it.d.toFixed(2).replace('.', ',')}</td><td><div class="dist">${distHtml}</div></td><td>${tags}</td></tr>`;
  }).join('');
}
$('itemMode').addEventListener('change', renderItems);

// ====================== XUẤT FILE ======================
function sheetRows() {
  const head = ['STT', 'Số báo danh', 'MSSV', 'Họ và tên', 'Lớp', 'Mã đề', 'Số câu đúng', 'Điểm', 'Số câu bỏ trống', 'Ghi chú', 'Thời gian chấm'];
  const L = [...res()].sort((a, b) => a.sbd.localeCompare(b.sbd));
  return [head, ...L.map((r, i) => { const s = studentOf(r.sbd); return [i + 1, r.sbd, s?.mssv || '', s?.name || '', s?.lop || '', r.made, r.ok, r.score, r.blank, [r.note, r.edited ? 'Đã sửa tay' : '', ex().roster?.length && !s ? 'Không có trong danh sách' : ''].filter(Boolean).join('; '), new Date(r.ts).toLocaleString('vi-VN')]; })];
}
function reportSheets() {
  const L = [...res()].sort((a, b) => a.sbd.localeCompare(b.sbd));
  const hasMap = Object.values(ex().map || {}).some(m => m?.length === nQ());
  const items = itemAnalysis(hasMap ? 'bank' : (L[0]?.made || '')).sort((a, b) => String(a.id).localeCompare(String(b.id), 'vi', { numeric: true }));
  const done = new Set(L.map(r => r.sbd)), miss = (ex().roster || []).filter(x => !done.has(x.sbd));
  const sheets = [
    { name: 'Ket qua', rows: sheetRows(), numCols: [1, 7, 8, 9] },
    { name: 'Bai lam', rows: [['Số báo danh', 'Mã đề', ...Array.from({ length: nQ() }, (_, i) => String(i + 1))], ...L.map(r => [r.sbd, r.made, ...r.ans.map(a => a || '')])] },
    { name: 'Thong ke cau hoi', rows: [[hasMap ? 'Mã câu (ngân hàng)' : 'Câu', 'Số bài', 'Số đúng', 'Tỷ lệ đúng', 'Độ phân biệt D', 'Số bỏ trống'], ...items.map(it => [it.id, it.n, it.ok, Math.round(it.p * 1000) / 1000, Math.round(it.d * 100) / 100, it.cnt['']])], numCols: [2, 3, 4, 5, 6] }
  ];
  if (miss.length) sheets.push({ name: 'Chua cham', rows: [['Số báo danh', 'MSSV', 'Họ và tên', 'Lớp'], ...miss.map(x => [x.sbd, x.mssv, x.name, x.lop])] });
  return sheets;
}
$('btnReport').addEventListener('click', async () => {
  if (!res().length) return note('listNote', 'Chưa có kết quả để xuất.');
  const b = $('btnReport'); b.disabled = true; note('listNote', 'Đang tạo báo cáo trên Google Sheets…');
  try {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const url = await api('exportReport', `${ex().name} - Bao cao ${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`, reportSheets());
    $('listNote').innerHTML = `Đã tạo báo cáo trong thư mục “Cham trac nghiem CH2007”. <a href="${esc(url)}" target="_blank" rel="noopener">Mở báo cáo</a> (trong Google Sheets: Tệp → Tải xuống → Microsoft Excel).`;
  } catch (e) { note('listNote', 'Không tạo được báo cáo: ' + (e.message || e)); }
  b.disabled = false;
});
$('btnSync').addEventListener('click', () => { Object.values(S.results).flat().filter(r => r.synced === false).forEach(putRes); });
$('btnCopy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(sheetRows().map(r => r.join('\t')).join('\n')); note('listNote', 'Đã sao chép. Dán vào Excel bằng Ctrl+V.'); }
  catch (e) { note('listNote', 'Trình duyệt không cho sao chép tự động.'); }
});

// ====================== KỲ THI ======================
function renderExams() {
  const ids = Object.keys(S.exams).sort((a, b) => (S.exams[b].created || 0) - (S.exams[a].created || 0));
  $('exams').innerHTML = ids.map(id => { const e = S.exams[id], n = (S.results[id] || []).length;
    return `<div class="ex ${id === S.examId ? 'on' : ''}"><div><b>${esc(e.name)}</b><div class="mute">${esc(e.date || '')} · ${Object.keys(e.keys || {}).length} mã đề · ${(e.roster || []).length} SV · ${n} bài đã chấm</div></div>${id === S.examId ? '<span class="tag">đang chọn</span>' : `<button data-pick="${esc(id)}">Chọn</button>`}</div>`; }).join('');
  const e = ex(); if (!e) return;
  $('exName').value = e.name; $('exDate').value = e.date || '';
  const T = tplOf(e);
  $('exTpl').innerHTML = Object.values(TPLS).map(t => `<option value="${esc(t.id)}" ${t.id === T.id ? 'selected' : ''}>${esc(t.name)} – ${t.count} câu</option>`).join('');
  note('tplInfo', `${T.count} câu, phương án ${T.opts.split('').join('/')}, số báo danh ${T.sbd?.xs.length || 0} chữ số${T.made ? `, mã đề ${T.made.xs.length} chữ số` : ', không có ô mã đề'}.`);
  renderKeys(); renderRoster(); applyTplUi();
}
function applyTplUi() {
  $('fSbd').maxLength = sbdLen() || 12; $('fMade').maxLength = madeLen() || 3;
  $('keyHelp').textContent = `Mỗi mã đề: ${nQ()} chữ cái ${OPTS()[0]}–${OPTS().slice(-1)} theo thứ tự câu 1 → ${nQ()}.`;
}
$('exTpl').addEventListener('change', async ev => {
  const e = ex(), T = TPLS[ev.target.value], bad = Object.values(e.keys || {}).some(k => k.length && k.length !== T.count);
  if (res().length && !(await ask(`Kỳ thi đã có ${res().length} bài chấm theo mẫu cũ. Vẫn đổi sang “${T.name}”?`))) return renderExams();
  if (bad && !(await ask(`Đáp án hiện có không đủ ${T.count} câu của mẫu mới; sẽ phải nhập lại. Tiếp tục?`))) return renderExams();
  e.opts = { ...(e.opts || {}), tpl: T.id }; putExam(e); renderAll();
});
$('exams').addEventListener('click', e => { const id = e.target.dataset?.pick; if (id) { S.examId = id; saveLocal(); renderAll(); } });
$('btnNewExam').addEventListener('click', async () => {
  const name = await ask('Tên kỳ thi mới:', 'CH2007 – ' + today()); if (!name) return;
  const e = { id: uid(), name: name.trim(), date: today(), keys: {}, map: {}, opts: { tpl: tpl().id }, roster: [], created: Date.now() };
  S.exams[e.id] = e; S.examId = e.id; putExam(e); renderAll();
  note('keyNote', 'Kỳ thi mới chưa có đáp án: nhập Excel, chụp phiếu đáp án hoặc gõ tay.');
});
$('btnDelExam').addEventListener('click', async () => {
  const e = ex(), n = res().length;
  if (Object.keys(S.exams).length < 2) return note('keyNote', 'Cần giữ ít nhất một kỳ thi.');
  if (!(await ask(`Xoá kỳ thi “${e.name}” cùng ${n} kết quả? Không thể hoàn tác.`))) return;
  const old = res(); delete S.exams[e.id]; delete S.results[e.id];
  drop('exam_' + e.id);
  S.examId = Object.keys(S.exams)[0]; saveLocal(); renderAll();
});
let exT = null;
['exName', 'exDate'].forEach(id => $(id).addEventListener('input', () => {
  const e = ex(); e.name = $('exName').value || 'Kỳ thi'; e.date = $('exDate').value;
  clearTimeout(exT); exT = setTimeout(() => { putExam(e); renderExamSel(); renderExams(); renderList(); }, 700);
}));

function renderKeys() {
  const K = ex().keys;
  $('keys').innerHTML = Object.keys(K).sort().map(k => `<div class="keyrow">
    <input class="code" data-code="${esc(k)}" value="${esc(k)}" maxlength="3" inputmode="numeric" aria-label="Mã đề">
    <input class="ans" data-key="${esc(k)}" value="${esc(K[k])}" maxlength="${nQ()}" aria-label="Đáp án mã ${esc(k)}" autocapitalize="characters">
    <span class="mute" data-len="${esc(k)}">${K[k].length}/${nQ()}</span><button data-rm="${esc(k)}">Xoá</button></div>`).join('') || '<p class="mute">Chưa có mã đề nào.</p>';
}
let keyT = null; const saveKeys = () => { clearTimeout(keyT); keyT = setTimeout(() => putExam(ex()), 600); };
$('keys').addEventListener('input', e => {
  const t = e.target; if (t.dataset.key === undefined) return;
  const v = t.value.toUpperCase().replace(new RegExp(`[^${OPTS()}]`, 'g'), '').slice(0, nQ()); if (v !== t.value) t.value = v;
  ex().keys[t.dataset.key] = v; document.querySelector(`[data-len="${t.dataset.key}"]`).textContent = v.length + '/' + nQ();
  note('keyNote', v.length === nQ() ? '' : `Mã ${t.dataset.key} mới có ${v.length}/${nQ()} đáp án.`); saveKeys();
});
$('keys').addEventListener('change', e => {
  const t = e.target; if (t.dataset.code === undefined) return;
  const K = ex().keys, old = t.dataset.code, nw = t.value.trim();
  if (!/^\d{3}$/.test(nw) || (nw !== old && K[nw] !== undefined)) { t.value = old; return note('keyNote', 'Mã đề phải gồm 3 chữ số và không trùng.'); }
  if (nw !== old) { K[nw] = K[old]; delete K[old]; if (ex().map?.[old]) { ex().map[nw] = ex().map[old]; delete ex().map[old]; } }
  renderKeys(); saveKeys();
});
$('keys').addEventListener('click', async e => {
  const k = e.target.dataset?.rm; if (!k) return;
  if (await ask(`Xoá đáp án mã đề ${k}?`)) { delete ex().keys[k]; renderKeys(); saveKeys(); }
});
$('btnAddKey').addEventListener('click', () => {
  const K = ex().keys; let c = 101; while (K[String(c)] !== undefined) c++; K[String(c)] = ''; renderKeys(); saveKeys();
  document.querySelector(`[data-key="${c}"]`)?.focus();
});
$('btnImport').addEventListener('click', () => $('xfile').click());
$('xfile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (!window.XLSX) return note('keyNote', 'Chưa tải được thư viện đọc Excel.');
  try {
    const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
    const grid = name => XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: false });
    let n = 0;
    for (const row of grid(wb.SheetNames[0])) {
      const code = String(row[0] ?? '').trim(); if (!/^\d{3}$/.test(code)) continue;
      const ans = row.slice(1, nQ() + 1).map(v => String(v ?? '').trim().toUpperCase()).join('');
      if (new RegExp(`^[${OPTS()}]{${nQ()}}$`).test(ans)) { ex().keys[code] = ans; n++; }
    }
    const mapSheet = wb.SheetNames.find(s => /ngu[oồ]n/i.test(s.normalize('NFC')) || /nguon/i.test(s));
    let m = 0;
    if (mapSheet) for (const row of grid(mapSheet)) {
      const code = String(row[0] ?? '').trim(); if (!/^\d{3}$/.test(code)) continue;
      const ids = row.slice(1, nQ() + 1).map(v => String(v ?? '').trim()); if (ids.filter(Boolean).length === nQ()) { (ex().map ||= {})[code] = ids; m++; }
    }
    renderKeys(); putExam(ex());
    note('keyNote', n ? `Đã nhập đáp án ${n} mã đề${m ? `, kèm nguồn câu hỏi của ${m} mã đề` : ''}.` : `Không tìm thấy dòng hợp lệ (cột A: mã đề 3 chữ số, ${nQ()} cột tiếp theo: ${OPTS()}).`);
  } catch (err) { note('keyNote', 'Không đọc được file này.'); }
});
$('btnScanKey').addEventListener('click', () => $('kfile').click());
$('kfile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const r = readCanvas(await fileCanvas(f));
  if (!r.ok) return note('keyNote', 'Không đọc được phiếu đáp án: ' + r.error);
  if (madeLen() && !/^\d+$/.test(r.made)) return note('keyNote', 'Phiếu đáp án chưa tô rõ mã đề (đọc được: ' + r.made + ').');
  const ans = r.answers.join(''), missing = r.answers.map((a, i) => a ? 0 : i + 1).filter(Boolean);
  if (missing.length) return note('keyNote', `Phiếu đáp án mã ${r.made} còn câu chưa tô hoặc tô nhiều ô: ${missing.join(', ')}.`);
  if (ex().keys[r.made] && ex().keys[r.made] !== ans && !(await ask(`Thay đáp án hiện có của mã ${r.made} bằng đáp án vừa chụp?`))) return;
  ex().keys[r.made] = ans; renderKeys(); putExam(ex()); note('keyNote', `Đã nhận đáp án mã ${r.made} từ ảnh. Kiểm tra lại chuỗi trước khi chấm.`);
});

function renderRoster() {
  const R = ex().roster || [];
  note('rosterNote', R.length ? `${R.length} sinh viên.` : 'Chưa có danh sách (vẫn chấm được, kết quả chỉ có SBD).');
  $('rosterBox').innerHTML = R.length ? `<table><thead><tr><th>SBD</th><th>MSSV</th><th>Họ và tên</th><th>Lớp</th></tr></thead><tbody>${R.slice(0, 300).map(s => `<tr><td>${esc(s.sbd)}</td><td>${esc(s.mssv)}</td><td>${esc(s.name)}</td><td>${esc(s.lop)}</td></tr>`).join('')}</tbody></table>${R.length > 300 ? `<p class="mute">… và ${R.length - 300} sinh viên khác.</p>` : ''}` : '';
}
$('btnRoster').addEventListener('click', () => $('rfile').click());
$('rfile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (!window.XLSX) return note('rosterNote', 'Chưa tải được thư viện đọc Excel.');
  try {
    const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }), rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false });
    const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
    let hi = rows.findIndex(r => r.some(c => /^(sbd|so bao danh)/.test(norm(c))));
    let col = { sbd: 0, mssv: 1, name: 2, lop: 3 };
    if (hi >= 0) {
      const h = rows[hi].map(norm), find = re => h.findIndex(c => re.test(c));
      col = { sbd: find(/^(sbd|so bao danh)/), mssv: find(/mssv|ma so|ma sinh vien|ma sv/), name: find(/ho va ten|ho ten|^ten|name/), lop: find(/^lop|class/) };
      const ho = find(/^ho( |$)|^ho dem|^ho lot/), ten = find(/^ten$/);
      if (col.name < 0 && ho >= 0 && ten >= 0) col.split = [ho, ten];
    }
    const out = [], seen = new Set();
    for (const r of rows.slice(hi + 1)) {
      let sbd = String(r[col.sbd] ?? '').replace(/\D/g, ''); if (!sbd) continue;
      sbd = sbd.padStart(6, '0').slice(-6); if (seen.has(sbd)) continue; seen.add(sbd);
      const name = col.split ? `${r[col.split[0]] ?? ''} ${r[col.split[1]] ?? ''}`.trim() : String(r[col.name] ?? '').trim();
      out.push({ sbd, mssv: col.mssv >= 0 ? String(r[col.mssv] ?? '').trim() : '', name, lop: col.lop >= 0 ? String(r[col.lop] ?? '').trim() : '' });
    }
    if (!out.length) return note('rosterNote', 'Không tìm thấy cột SBD trong file.');
    ex().roster = out.sort((a, b) => a.sbd.localeCompare(b.sbd)); putRoster(ex()); renderRoster(); renderList();
  } catch (err) { note('rosterNote', 'Không đọc được file này.'); }
});
$('btnRosterClear').addEventListener('click', async () => {
  if (!(ex().roster || []).length) return;
  if (await ask('Xoá danh sách sinh viên của kỳ thi này? Kết quả đã chấm vẫn giữ nguyên.')) { ex().roster = []; putRoster(ex()); renderRoster(); renderList(); }
});

// ====================== KHỞI ĐỘNG ======================
function renderAll() { renderExamSel(); renderList(); renderExams(); if (S.tab === 'stat') renderStats(); if (S.cur) renderCur(); }
loadLocal();
if (!Object.keys(S.exams).length) { const e = defaultExam(); S.exams[e.id] = e; S.results[e.id] = []; }
if (!S.exams[S.examId]) S.examId = Object.keys(S.exams)[0];
renderAll();
if (!navigator.mediaDevices?.getUserMedia) $('btnCam').hidden = true;
function showSetup(msg) { $('setup').hidden = false; note('setupNote', msg || ''); }
$('btnKey').addEventListener('click', () => {
  const p = parseSetup($('keyInp').value);
  if (!p.key) return note('setupNote', 'Hãy dán nguyên liên kết cài đặt (có chứa key=…).');
  if (!p.id && !apiUrl()) return note('setupNote', 'Liên kết thiếu phần địa chỉ máy chủ (s=…). Hãy dán nguyên liên kết cài đặt.');
  try { localStorage.setItem(KEY_LS, p.key); if (p.id) localStorage.setItem(ID_LS, p.id); } catch (e) {}
  $('setup').hidden = true; $('keyInp').value = ''; note('camNote', 'Đang kết nối Google Drive…'); initDb();
});
$('btnForget').addEventListener('click', async () => { if (await ask('Xoá khoá truy cập trên máy này? Sau đó phải nhập lại khoá mới dùng được.')) { try { localStorage.removeItem(KEY_LS); localStorage.removeItem(ID_LS); } catch (e) {} showSetup('Đã xoá liên kết truy cập trên máy này.'); } });
if (!apiKey() || !apiUrl()) showSetup();
else { note('camNote', 'Đang kết nối Google Drive…'); initDb(); }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}
