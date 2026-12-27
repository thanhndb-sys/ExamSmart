// Tự nhận dạng bố cục phiếu trắc nghiệm từ ảnh phiếu TRẮNG (render từ PDF hoặc bản quét phẳng).
// Trả về bản nháp mẫu phiếu: 4 ô góc, các ô vuông phụ, các khối ô tròn kèm vai trò gợi ý.
const MauTool = (() => {
  const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
  function cluster(vals, tol) {           // gom giá trị 1 chiều thành cụm → mảng tâm cụm (tăng dần)
    const s = [...vals].sort((a, b) => a - b), out = [];
    let cur = [];
    for (const v of s) { if (cur.length && v - cur[cur.length - 1] > tol) { out.push(cur.reduce((a, b) => a + b, 0) / cur.length); cur = []; } cur.push(v); }
    if (cur.length) out.push(cur.reduce((a, b) => a + b, 0) / cur.length);
    return out;
  }

  // img: {width,height,data RGBA}; pageW: bề rộng trang theo đơn vị muốn dùng (mặc định A4 = 595.28 pt)
  function detect(img, pageW = 595.28) {
    const T = OMR.tools, G = T.toGray(img, 2400), m = T.darkMask(G), comps = T.components(m, G.w, G.h);
    const k = pageW / G.w, toPt = c => [c.cx * k, c.cy * k];

    // ---- ô vuông đặc ----
    const sq = T.squares(comps, G.w, G.h);
    if (sq.length < 4) return { ok: false, error: 'Không thấy đủ 4 ô vuông đen định vị ở các góc phiếu.' };
    const ext = f => sq.reduce((a, b) => (f(b) > f(a) ? b : a));
    const corners = [ext(c => -c.cx - c.cy), ext(c => c.cx - c.cy), ext(c => c.cx + c.cy), ext(c => -c.cx + c.cy)];
    if (new Set(corners).size < 4) return { ok: false, error: 'Bốn ô vuông góc trùng nhau: ảnh không giống một phiếu có 4 ô định vị.' };
    const cs = med(corners.map(c => c.bw));
    const inner = sq.filter(c => !corners.includes(c) && c.bw >= cs * 0.45 && c.bw <= cs * 1.4 && c.n >= 0.93 * c.bw * c.bh &&
      c.cx > Math.min(...corners.map(q => q.cx)) && c.cx < Math.max(...corners.map(q => q.cx)) &&
      c.cy > Math.min(...corners.map(q => q.cy)) && c.cy < Math.max(...corners.map(q => q.cy)))
      .filter((c, _, a) => a.filter(o => o !== c && Math.hypot(o.cx - c.cx, o.cy - c.cy) < cs * 3).length < 2);   // bỏ các ô của mã QR
    // ---- ô tròn rỗng ----
    const px = (x, y) => m[Math.max(0, Math.min(G.h - 1, Math.round(y))) * G.w + Math.max(0, Math.min(G.w - 1, Math.round(x)))];
    const roundish = c => {                // góc khung bao phải trống (ô tròn), khác ô vuông rỗng
      const x0 = c.cx - c.bw / 2, y0 = c.cy - c.bh / 2, e = Math.max(1, c.bw * 0.06);
      let dark = 0; for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const x = x0 + (fx ? c.bw - 1 - e : e), y = y0 + (fy ? c.bh - 1 - e : e); dark += px(x, y); }
      return dark <= 1;
    };
    let rings = comps.filter(c => c.bw >= 6 && Math.abs(c.bw - c.bh) <= 0.22 * Math.max(c.bw, c.bh) && c.n / (c.bw * c.bh) > 0.12 && c.n / (c.bw * c.bh) < 0.55 && roundish(c));
    if (rings.length < 10) return { ok: false, error: 'Không nhận ra các ô tròn tô đáp án.' };
    const d0 = med(rings.map(c => c.bw));
    rings = rings.filter(c => Math.abs(c.bw - d0) <= d0 * 0.2);
    const r = d0 / 2;
    // khoảng cách lân cận điển hình
    const nx = [], ny = [];
    for (const a of rings) {
      let bx = Infinity, by = Infinity;
      for (const b of rings) { if (a === b) continue;
        if (Math.abs(a.cy - b.cy) < r * 0.6 && b.cx > a.cx) bx = Math.min(bx, b.cx - a.cx);
        if (Math.abs(a.cx - b.cx) < r * 0.6 && b.cy > a.cy) by = Math.min(by, b.cy - a.cy); }
      if (isFinite(bx)) nx.push(bx); if (isFinite(by)) ny.push(by);
    }
    const sx = med(nx) || d0 * 2, sy = med(ny) || d0 * 2;
    // gom khối liên thông
    const par = rings.map((_, i) => i), find = i => (par[i] === i ? i : (par[i] = find(par[i])));
    for (let i = 0; i < rings.length; i++) for (let j = i + 1; j < rings.length; j++) {
      const a = rings[i], b = rings[j], dx = Math.abs(a.cx - b.cx), dy = Math.abs(a.cy - b.cy);
      if ((dy < r * 0.6 && dx <= sx * 1.5) || (dx < r * 0.6 && dy <= sy * 1.5)) par[find(i)] = find(j);
    }
    const groups = new Map();
    rings.forEach((c, i) => { const g = find(i); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(c); });
    let blocks = [...groups.values()].filter(g => g.length >= 4).map(g => {
      const xs = cluster(g.map(c => c.cx), r * 0.8), ys = cluster(g.map(c => c.cy), r * 0.8);
      return { xs: xs.map(v => +(v * k).toFixed(2)), ys: ys.map(v => +(v * k).toFixed(2)), n: g.length, full: g.length === xs.length * ys.length };
    });
    blocks = blocks.filter(b => b.xs.length >= 2 && b.ys.length >= 2 && b.full);
    // vai trò gợi ý
    blocks.forEach(b => { b.role = (b.ys.length === 10 && b.xs.length !== 4 && b.xs.length !== 5) ? 'digits' : (b.xs.length >= 2 && b.xs.length <= 6 ? 'answers' : 'bo'); });
    const digs = blocks.filter(b => b.role === 'digits').sort((a, b) => b.xs.length - a.xs.length);
    if (digs[0]) digs[0].role = 'sbd';
    if (digs[1]) digs[1].role = 'made';
    digs.slice(2).forEach(b => b.role = 'bo');
    const ans = blocks.filter(b => b.role === 'answers');
    const colTol = sx * k * 2;
    ans.sort((a, b) => (Math.abs(a.xs[0] - b.xs[0]) > colTol ? a.xs[0] - b.xs[0] : a.ys[0] - b.ys[0]));
    blocks = [...blocks.filter(b => b.role !== 'answers'), ...ans];
    const ratio = img.height / img.width;
    return { ok: true, draft: {
      page: [+pageW.toFixed(2), +(pageW * ratio).toFixed(2)], r: +(r * k).toFixed(2),
      corners: corners.map(c => toPt(c).map(v => +v.toFixed(2))), inner: inner.map(c => toPt(c).map(v => +v.toFixed(2))),
      blocks }, scale: k };
  }

  // bản nháp + vai trò đã chọn → mẫu phiếu dùng được cho OMR.read
  function build(draft, meta) {
    const T = { id: meta.id, name: meta.name, page: draft.page, r: draft.r, opts: meta.opts || 'ABCD', corners: draft.corners, inner: draft.inner, blocks: [] };
    for (const b of draft.blocks) {
      if (b.role === 'sbd') T.sbd = { xs: b.xs, ys: b.ys };
      else if (b.role === 'made') T.made = { xs: b.xs, ys: b.ys };
      else if (b.role === 'answers') T.blocks.push({ xs: b.xs, ys: b.ys });
    }
    const L = Math.max(0, ...T.blocks.map(b => b.xs.length));
    if (T.opts.length < L) T.opts = 'ABCDEFGH'.slice(0, L);
    return T;
  }
  function check(T) {
    const err = [];
    if (!T.blocks.length) err.push('Chưa có khối câu trả lời nào.');
    if (T.blocks.some(b => b.xs.length !== T.opts.length)) err.push(`Mọi khối câu trả lời phải có ${T.opts.length} phương án (${T.opts}).`);
    if (T.sbd && T.sbd.ys.length !== 10) err.push('Khối số báo danh phải có đủ 10 hàng (0–9).');
    if (T.made && T.made.ys.length !== 10) err.push('Khối mã đề phải có đủ 10 hàng (0–9).');
    if (!T.sbd) err.push('Chưa chọn khối số báo danh.');
    return err;
  }
  return { detect, build, check };
})();
if (typeof module !== 'undefined') module.exports = MauTool;
