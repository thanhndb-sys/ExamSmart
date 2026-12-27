// Trộn đề từ ngân hàng câu hỏi và xuất đề thi Word (theo mẫu đề CH2000/CH2007 năm 2025).
// Câu hỏi: {id, part, lvl:'NB'|'TH'|'VD', typ:'LT'|'BT', text, opts:[...], ans:'A'.., img?:dataURL, imgW?, imgH?, fixed?:bool, sol?}
const TronDe = (() => {
  const natural = (a, b) => String(a).localeCompare(String(b), 'vi', { numeric: true });
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  const shuffle = (a, R) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // chọn câu cho một mã đề theo khung; use: số lần mỗi câu đã dùng (để dùng đều ngân hàng)
  function pick(bank, cfg, use, R) {
    const byPart = {};
    for (const q of bank) (byPart[q.part] ||= []).push(q);
    const lv = cfg.levels || {}, want = ['NB', 'TH', 'VD'].filter(l => Number.isFinite(lv[l]));
    let best = null, bestErr = Infinity;
    for (let t = 0; t < (want.length ? 3000 : 1); t++) {
      const sel = [];
      for (const [part, n] of Object.entries(cfg.parts)) {
        if (!n) continue;
        const pool = byPart[part] || [];
        // ưu tiên câu ít được dùng, ngẫu nhiên trong cùng mức dùng
        const order = shuffle(pool, R).sort((a, b) => (use[a.id] || 0) - (use[b.id] || 0) + (t ? (R() - 0.5) * Math.min(1, t / 300) * 2 : 0));
        sel.push(...order.slice(0, n));
      }
      if (!want.length) return sel;
      const err = want.reduce((s, l) => s + Math.abs(sel.filter(q => q.lvl === l).length - lv[l]), 0);
      if (err < bestErr) { best = sel; bestErr = err; if (!err) break; }
    }
    return best;
  }

  // cfg: {parts:{part:n}, levels:{NB,TH,VD}, n, start, mode:'diff'|'same', order:'part'|'random'|'none', shuffleOpts, balance, seed, partOrder:[...]}
  function mix(bank, cfg) {
    const R = rng(cfg.seed || Date.now()), use = {}, exams = [];
    const L = 'ABCDEFGH'.slice(0, Math.max(...bank.map(q => q.opts.length)));
    const partIdx = p => { const i = (cfg.partOrder || []).indexOf(p); return i < 0 ? 999 : i; };
    let shared = null;
    for (let e = 0; e < cfg.n; e++) {
      let sel = cfg.mode === 'same' ? (shared ||= pick(bank, cfg, use, R)) : pick(bank, cfg, use, R);
      sel.forEach(q => use[q.id] = (use[q.id] || 0) + 1);
      if (cfg.order === 'random') sel = shuffle(sel, R);
      else if (cfg.order === 'part') { const sh = shuffle(sel, R); sel = sh.sort((a, b) => partIdx(a.part) - partIdx(b.part) || natural(a.part, b.part)); }
      else sel = [...sel].sort((a, b) => partIdx(a.part) - partIdx(b.part) || natural(a.part, b.part) || natural(a.id, b.id));
      const cnt = Object.fromEntries([...L].map(c => [c, 0])), prev = [];
      const items = sel.map(q => {
        const n = q.opts.length, k0 = L.indexOf(q.ans);
        let perm = [...Array(n).keys()];
        if (cfg.shuffleOpts && !q.fixed) {
          perm = shuffle(perm, R);
          if (cfg.balance) {               // đưa đáp án đúng vào vị trí đang ít nhất
            const cap = Math.ceil(sel.length / n), all = [...Array(n).keys()];       // như bốc thăm không hoàn lại: đều mà không lặp mẫu
            let cand = all.filter(i => cnt[L[i]] < cap); if (!cand.length) cand = all;
            const run = cand.filter(i => !(prev[0] === L[i] && prev[1] === L[i])); if (run.length) cand = run;   // tránh 3 câu liền cùng đáp án
            const target = cand[Math.floor(R() * cand.length)], cur = perm.indexOf(k0);
            [perm[cur], perm[target]] = [perm[target], perm[cur]];
          }
        }
        const opts = perm.map(i => q.opts[i]), ans = L[perm.indexOf(k0)];
        cnt[ans]++; prev.unshift(ans); prev.length = 2;
        return { id: q.id, part: q.part, lvl: q.lvl, text: q.text, opts, ans, img: q.img, imgW: q.imgW, imgH: q.imgH };
      });
      if (cfg.shuffleOpts && cfg.balance) {  // sửa các chuỗi 3 câu liền cùng đáp án bằng cách đổi chéo đáp án giữa hai câu
        const fixedIds = new Set(sel.filter(q => q.fixed).map(q => q.id));
        const swapAns = (it, a, b) => { const ia = L.indexOf(a), ib = L.indexOf(b); [it.opts[ia], it.opts[ib]] = [it.opts[ib], it.opts[ia]]; it.ans = b; };
        const bad = () => items.findIndex((x, i) => i >= 2 && x.ans === items[i - 1].ans && x.ans === items[i - 2].ans);
        const ok3 = i => !(i >= 2 && items[i].ans === items[i - 1].ans && items[i].ans === items[i - 2].ans) && !(i >= 1 && i + 1 < items.length && items[i].ans === items[i - 1].ans && items[i].ans === items[i + 1].ans) && !(i + 2 < items.length && items[i].ans === items[i + 1].ans && items[i].ans === items[i + 2].ans);
        for (let t = 0, k; t < 300 && (k = bad()) >= 0; t++) {
          const i = fixedIds.has(items[k].id) ? k - 1 : k; if (fixedIds.has(items[i].id)) break;
          const js = shuffle([...items.keys()], R).filter(j => Math.abs(j - i) > 2 && !fixedIds.has(items[j].id) && items[j].ans !== items[i].ans && items[j].opts.length > L.indexOf(items[i].ans) && items[i].opts.length > L.indexOf(items[j].ans));
          for (const j of js) { const a = items[i].ans, b = items[j].ans; swapAns(items[i], a, b); swapAns(items[j], b, a); if (ok3(i) && ok3(j)) break; swapAns(items[i], b, a); swapAns(items[j], a, b); }
        }
      }
      exams.push({ code: String(Number(cfg.start) + e).padStart(3, '0'), items, key: items.map(i => i.ans).join(''), cnt });
    }
    return exams;
  }

  // ---------------- xuất Word (cần thư viện docx toàn cục) ----------------
  function dataUrlBytes(u) { const b = atob(u.split(',')[1]); const a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function splitTitle(s) {                 // tên học phần dài: tách 2 dòng gần giữa
    const w = String(s).split(' '); if (s.length <= 18 || w.length < 2) return [s];
    let best = 1, bd = Infinity; for (let i = 1; i < w.length; i++) { const d = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length); if (d < bd) { bd = d; best = i; } }
    return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
  }
  function docxFor(ex, info) {
    const D = window.docx, { ImageRun, Document, Paragraph, TextRun, Table, TableRow, TableCell, AlignmentType, WidthType, BorderStyle, TabStopType, Footer, PageNumber, HeightRule, VerticalAlign } = D;
    const FONT = 'Times New Roman', TW = 10090, QIND = 227, OIND = 510;
    const t = (text, o = {}) => new TextRun({ text, font: FONT, size: 24, ...o });
    const rich = (text, o = {}) => String(text).split(/(_\{[^}]*\}|\^\{[^}]*\})/).filter(x => x !== '').map(seg =>
      seg.startsWith('_{') ? t(seg.slice(2, -1), { ...o, subScript: true }) : seg.startsWith('^{') ? t(seg.slice(2, -1), { ...o, superScript: true }) : t(seg, o));
    const plainLen = s => String(s).replace(/[_^]\{([^}]*)\}/g, '$1').length;
    const MK = (children, o = {}) => new Paragraph({ children, spacing: { before: 0, after: 0, line: 240 }, ...o });
    const line = { style: BorderStyle.SINGLE, size: 6, color: '000000' };
    const W = [2500, 2450, 2570, 2570];
    const col = (lines, w) => new TableCell({ width: { size: w, type: WidthType.DXA }, verticalAlign: VerticalAlign.TOP, borders: { top: line, bottom: line, left: line, right: line },
      margins: { top: 60, bottom: 60, left: 80, right: 80 }, children: lines.map(([s, o]) => MK([t(s, { size: 22, ...o })], { alignment: AlignmentType.CENTER })) });
    const head = new Table({ width: { size: TW, type: WidthType.DXA }, columnWidths: W, rows: [new TableRow({ height: { value: 1620, rule: HeightRule.ATLEAST }, children: [
      col([[info.truong || '', { bold: true }], [info.khoa || '', { bold: true }]], W[0]),
      col([[`Học phần [${info.ma || ''}]`, { bold: true }], ...splitTitle(info.ten || '').map(s => [s, { bold: true }])], W[1]),
      col([['Cán bộ ra đề thi', { bold: true }], ['(Ký, ghi rõ họ tên)', { italics: true }]], W[2]),
      col([['Cán bộ duyệt đề thi', { bold: true }], ['(Ký, ghi rõ họ tên)', { italics: true }]], W[3])] })] });
    const L = 'ABCDEFGH', ch = [head];
    ch.push(MK([t('')], { spacing: { before: 120, after: 0 } }));
    ch.push(MK([t(`Mã đề thi: ${ex.code}`, { bold: true }), t('\t'), t('ĐỀ THI TRẮC NGHIỆM', { bold: true, size: 30 })], { tabStops: [{ type: TabStopType.CENTER, position: 4700 }], spacing: { before: 0, after: 80 } }));
    const ck = info.loai !== 'gk';
    ch.push(MK([t('\t'), t('Giữa kỳ ', { bold: true }), t(ck ? '☐' : '☒', { bold: true, font: 'MS Gothic' }), t('\t'), t('Cuối kỳ ', { bold: true }), t(ck ? '☒' : '☐', { bold: true, font: 'MS Gothic' }),
      t('\t'), t(`Thời gian làm bài: ${info.thoigian || 60} phút`, { bold: true })],
      { tabStops: [{ type: TabStopType.LEFT, position: 3600 }, { type: TabStopType.LEFT, position: 5900 }, { type: TabStopType.RIGHT, position: TW }] }));
    ch.push(MK([t('')], { spacing: { before: 120, after: 0 } }));
    ch.push(MK([t('Chú ý:', { bold: true, italics: true, underline: {} })]));
    ch.push(MK([t('(1) Sinh viên tuyệt đối không được ghi hoặc đánh dấu bất kỳ dấu hiệu nào trên đề thi.', { italics: true })], { indent: { left: 284 } }));
    ch.push(MK([t('(2) Sinh viên tuyệt đối không được sử dụng điện thoại và tài liệu trong thời gian thi.', { italics: true })], { indent: { left: 284 } }));
    ch.push(MK([t('')], { border: { bottom: line }, spacing: { before: 0, after: 200 } }));
    const sp = { line: 276, sb: 100 };
    ex.items.forEach((q, n) => {
      ch.push(MK([t(`Câu ${n + 1}. `, { bold: true }), ...rich(q.text)], { indent: { firstLine: QIND }, keepNext: true, keepLines: true, alignment: AlignmentType.JUSTIFIED, spacing: { before: sp.sb, after: 0, line: sp.line } }));
      if (q.img) {
        const type = /^data:image\/png/.test(q.img) ? 'png' : 'jpg', w = Math.min(340, q.imgW || 340), h = Math.round(w * (q.imgH || 200) / (q.imgW || 340));
        ch.push(new Paragraph({ keepNext: true, alignment: AlignmentType.CENTER, spacing: { before: 40, after: 40 }, children: [new ImageRun({ type, data: dataUrlBytes(q.img), transformation: { width: w, height: h } })] }));
      }
      const lab = i => t(`${L[i]}. `, { bold: true }), m = Math.max(...q.opts.map(plainLen)), last = n === ex.items.length - 1, out = [];
      if (m <= 17 && q.opts.length <= 4) {
        const runs = []; q.opts.forEach((o, i) => { if (i) runs.push(t('\t')); runs.push(lab(i), ...rich(o)); });
        out.push([runs, { indent: { firstLine: OIND }, tabStops: [1, 2, 3].map(k => ({ type: TabStopType.LEFT, position: OIND + k * 2390 })) }]);
      } else if (m <= 38) {
        for (let k = 0; k < q.opts.length; k += 2) out.push([[lab(k), ...rich(q.opts[k]), ...(q.opts[k + 1] !== undefined ? [t('\t'), lab(k + 1), ...rich(q.opts[k + 1])] : [])], { indent: { firstLine: OIND }, tabStops: [{ type: TabStopType.LEFT, position: 5300 }] }]);
      } else q.opts.forEach((o, i) => out.push([[lab(i), ...rich(o)], { indent: { firstLine: OIND } }]));
      out.forEach(([runs, o], i) => ch.push(MK(runs, { ...o, spacing: { before: 0, after: 0, line: sp.line }, ...((i < out.length - 1 || last) ? { keepNext: true } : {}) })));
    });
    ch.push(MK([t('------ HẾT ------', { bold: true })], { alignment: AlignmentType.CENTER, spacing: { before: 360, after: 0 } }));
    const footer = new Footer({ children: [MK([t(`Mã đề ${ex.code}`, { size: 20 }), t('\tTrang ', { size: 20 }), new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 20 }), t('/', { size: 20 }),
      new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT, size: 20 })], { border: { top: line }, tabStops: [{ type: TabStopType.RIGHT, position: TW }] })] });
    return new Document({ styles: { default: { document: { run: { font: FONT, size: 24 }, paragraph: { spacing: { before: 0, after: 0 } } } } },
      sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 794, bottom: 1021, left: 908, right: 908, footer: 454 } } }, footers: { default: footer }, children: ch }] });
  }

  // ma trận đáp án (giống file Dap_an_CH2000_2025.xlsx) + sheet nguồn câu hỏi
  function answerBook(exams) {
    const N = exams[0].items.length, X = window.XLSX, wb = X.utils.book_new();
    const hdr = ['Đề\\câu', ...Array.from({ length: N }, (_, i) => i + 1)];
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([hdr, ...exams.map(e => [e.code, ...e.items.map(i => i.ans)])]), 'Sheet1');
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([hdr, ...exams.map(e => [e.code, ...e.items.map(i => i.id)])]), 'Nguon cau hoi');
    return X.write(wb, { bookType: 'xlsx', type: 'array' });
  }
  return { mix, docxFor, answerBook, natural };
})();
if (typeof module !== 'undefined') module.exports = TronDe;
