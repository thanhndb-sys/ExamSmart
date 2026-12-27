// Nhận dạng phiếu trả lời trắc nghiệm theo MẪU PHIẾU (template).
// Mỗi mẫu mô tả toạ độ chuẩn trên trang (đơn vị tuỳ ý, thường là point 1/72 inch, gốc góc trên trái):
//   corners: 4 ô vuông định vị [TL, TR, BR, BL]; inner: các ô vuông nhỏ khác (tuỳ chọn, giúp nắn ảnh chính xác hơn)
//   r: bán kính ô tròn; opts: chữ cái phương án ('ABCD' hoặc 'ABCDE')
//   blocks: [{xs:[x từng phương án], ys:[y từng câu]}] — câu đánh số lần lượt theo khối, từ trên xuống
//   made, sbd: {xs:[x từng chữ số], ys:[y của 0..9]} (tuỳ chọn)
const OMR = (() => {
  const BUILTIN = {
    id: 'a4-40-ngang', name: 'Phiếu A4-40-Ngang (CH2007)', page: [595.28, 841.89], r: 4.4, opts: 'ABCD',
    corners: [[74.75, 301.2], [519.96, 301.2], [519.96, 607.8], [74.75, 607.8]],
    inner: [84.0, 149.76, 254.99, 320.76, 386.63, 452.28].flatMap(x => [[x, 391.69], [x, 536.52]]),
    made: { xs: [97.34, 110.4, 123.5], ys: null }, sbd: { xs: [163.01, 176.14, 189.24, 202.44, 215.64, 228.7], ys: null },
    blocks: [[268.2, 281.4, 294.6, 307.75], [333.96, 347.16, 360.31, 373.32], [399.72, 412.92, 426.12, 439.3], [465.48, 478.68, 491.86, 504.84]].map(xs => ({ xs, ys: null }))
  };
  { const ROWS = [404.92, 417.96, 431.16, 444.35, 457.47, 470.55, 483.72, 496.92, 510.11, 523.32];
    BUILTIN.made.ys = ROWS; BUILTIN.sbd.ys = ROWS; BUILTIN.blocks.forEach(b => b.ys = ROWS); }

  // chuẩn hoá mẫu: tính các đại lượng dẫn xuất
  function prep(T) {
    if (T._p) return T;
    const qs = []; (T.blocks || []).forEach(b => b.ys.forEach(y => qs.push({ xs: b.xs, y })));
    let gap = Infinity;                   // khoảng cách nhỏ nhất giữa hai ô kề nhau trong cùng một khối
    for (const g of [...(T.blocks || []), T.made, T.sbd].filter(Boolean)) for (const arr of [g.xs, g.ys]) {
      const v = [...arr].sort((p, q) => p - q); for (let i = 1; i < v.length; i++) gap = Math.min(gap, v[i] - v[i - 1]); }
    if (!isFinite(gap)) gap = T.r * 3;
    const cx = T.corners.reduce((s, c) => s + c[0], 0) / 4;
    const sq = T.sqOut || Math.max(T.r * 2, 6);
    return Object.assign(T, { _p: true, qs, count: qs.length, rIn: T.rIn || T.r * 0.66, rRing: T.rRing || Math.min(T.r * 1.45, gap - T.r * 1.15),
      _ref: (T.inner?.length ? T.inner : T.corners).map(([x, y]) => [x, y, x < cx ? sq : -sq]) });
  }
  prep(BUILTIN);

  // ---------- đại số: homography ----------
  function solve(A, b) {               // Gauss, A n×n
    const n = b.length, M = A.map((r, i) => [...r, b[i]]);
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      [M[c], M[p]] = [M[p], M[c]];
      if (Math.abs(M[c][c]) < 1e-12) return null;
      for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    return M.map((r, i) => r[n] / r[i]);
  }
  function homography(src, dst) {      // least squares, ≥4 cặp điểm
    const N = Array.from({ length: 8 }, () => new Array(8).fill(0)), v = new Array(8).fill(0);
    src.forEach(([x, y], i) => {
      const [u, w] = dst[i];
      const rows = [[x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -w * x, -w * y, w]];
      for (const r of rows) for (let a = 0; a < 8; a++) { v[a] += r[a] * r[8]; for (let b = 0; b < 8; b++) N[a][b] += r[a] * r[b]; }
    });
    const h = solve(N, v); return h ? [...h, 1] : null;
  }
  const proj = (H, x, y) => { const d = H[6] * x + H[7] * y + 1; return [(H[0] * x + H[1] * y + H[2]) / d, (H[3] * x + H[4] * y + H[5]) / d]; };

  // ---------- ảnh ----------
  function toGray(img, maxSide = 1600) {   // img: {width,height,data RGBA}
    const s = Math.min(1, maxSide / Math.max(img.width, img.height));
    const W = Math.round(img.width * s), Hh = Math.round(img.height * s), g = new Float32Array(W * Hh);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const i = (Math.min(img.height - 1, Math.floor(y / s)) * img.width + Math.min(img.width - 1, Math.floor(x / s))) * 4;
      g[y * W + x] = 0.299 * img.data[i] + 0.587 * img.data[i + 1] + 0.114 * img.data[i + 2];
    }
    return { w: W, h: Hh, g, scale: s };
  }
  function darkMask(G) {                   // ngưỡng thích nghi theo trung bình cục bộ
    const { w, h, g } = G, I = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; } }
    const r = Math.max(8, Math.round(Math.max(w, h) / 40)), m = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
        const mean = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((y1 - y0) * (x1 - x0));
        m[y * w + x] = g[y * w + x] < mean * 0.72 ? 1 : 0;
      }
    }
    return m;
  }
  function components(m, w, h) {          // gán nhãn 2 lượt + union-find
    const lab = new Int32Array(w * h), par = [0];
    const find = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!m[i]) continue;
      const a = x ? lab[i - 1] : 0, b = y ? lab[i - w] : 0;
      if (!a && !b) { par.push(par.length); lab[i] = par.length - 1; }
      else if (a && b) { const ra = find(a), rb = find(b); lab[i] = Math.min(ra, rb); par[Math.max(ra, rb)] = Math.min(ra, rb); }
      else lab[i] = a || b;
    }
    const st = new Map();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const l = lab[y * w + x]; if (!l) continue;
      const r = find(l); let s = st.get(r);
      if (!s) st.set(r, s = { n: 0, sx: 0, sy: 0, x0: x, x1: x, y0: y, y1: y });
      s.n++; s.sx += x; s.sy += y; if (x < s.x0) s.x0 = x; if (x > s.x1) s.x1 = x; if (y < s.y0) s.y0 = y; if (y > s.y1) s.y1 = y;
    }
    return [...st.values()].map(s => ({ n: s.n, cx: s.sx / s.n, cy: s.sy / s.n, bw: s.x1 - s.x0 + 1, bh: s.y1 - s.y0 + 1 }));
  }
  function squares(comps, w, h) {
    const lo = Math.max(w, h) * 0.006, hi = Math.max(w, h) * 0.06;
    return comps.filter(c => c.bw >= lo && c.bh >= lo && c.bw <= hi && c.bh <= hi &&
      Math.abs(c.bw - c.bh) <= 0.35 * Math.max(c.bw, c.bh) && c.n >= 0.7 * c.bw * c.bh);
  }
  function sampler(G) {
    const { w, h, g } = G;
    return (x, y) => { const xi = Math.max(0, Math.min(w - 2, x)), yi = Math.max(0, Math.min(h - 2, y)), x0 = xi | 0, y0 = yi | 0, fx = xi - x0, fy = yi - y0, i = y0 * w + x0;
      return g[i] * (1 - fx) * (1 - fy) + g[i + 1] * fx * (1 - fy) + g[i + w] * (1 - fx) * fy + g[i + w + 1] * fx * fy; };
  }
  function darkness(T, H, at, x, y) {
    const R_IN = T.rIn, R_RING = T.rRing;        // 1 − (độ sáng lòng ô / độ sáng giấy xung quanh)
    let si = 0, ni = 0, ring = [];
    for (let r = 0.4; r <= R_IN; r += 0.6) for (let a = 0; a < 6.283; a += 0.5 / Math.max(r, 0.5)) { const [u, v] = proj(H, x + r * Math.cos(a), y + r * Math.sin(a)); si += at(u, v); ni++; }
    for (let a = 0; a < 6.283; a += 0.2) { const [u, v] = proj(H, x + R_RING * Math.cos(a), y + R_RING * Math.sin(a)); ring.push(at(u, v)); }
    ring.sort((p, q) => q - p); const paper = ring.slice(0, Math.ceil(ring.length * 0.5)).reduce((s, v) => s + v, 0) / Math.ceil(ring.length * 0.5);
    return Math.max(0, 1 - (si / ni) / Math.max(paper, 1));
  }
  function squareScore(T, H, at) {        // các ô vuông phải đen, giấy cạnh đó phải sáng
    let s = 0; for (const [x, y, dx] of T._ref) { const inn = at(...proj(H, x, y)), out = at(...proj(H, x + dx, y)); s += out > 1 ? 1 - inn / out : 0; } return s / T._ref.length;
  }

  // ---------- tìm 4 ô góc ----------
  function locate(T, G) {
    const CORNERS = T.corners, INNER = T.inner || [];
    const m = darkMask(G), sq = squares(components(m, G.w, G.h), G.w, G.h);
    if (sq.length < 4) return null;
    const at = sampler(G);
    const pick = (list) => {
      const tl = list.reduce((a, b) => (b.cx + b.cy < a.cx + a.cy ? b : a)), br = list.reduce((a, b) => (b.cx + b.cy > a.cx + a.cy ? b : a));
      const tr = list.reduce((a, b) => (b.cx - b.cy > a.cx - a.cy ? b : a)), bl = list.reduce((a, b) => (b.cx - b.cy < a.cx - a.cy ? b : a));
      return [tl, tr, br, bl];
    };
    const tryQuad = q => { if (new Set(q).size < 4) return null; const H = homography(CORNERS, q.map(c => [c.cx, c.cy])); if (!H) return null; return { H, score: squareScore(T, H, at), q }; };
    let best = tryQuad(pick(sq));
    if (!best || best.score < 0.45) {     // dự phòng: thử các ô lớn nhất
      const big = [...sq].sort((a, b) => b.n - a.n).slice(0, 10);
      for (let i = 0; i < big.length; i++) for (let j = 0; j < big.length; j++) for (let k = 0; k < big.length; k++) for (let l = 0; l < big.length; l++) {
        const q = [big[i], big[j], big[k], big[l]];
        if (!(q[0].cx < q[1].cx && q[3].cx < q[2].cx && q[0].cy < q[3].cy && q[1].cy < q[2].cy)) continue;
        const r = tryQuad(q); if (r && (!best || r.score > best.score)) best = r;
      }
    }
    if (!best || best.score < 0.35) return null;
    // tinh chỉnh bằng 12 ô vuông nhỏ bên trong
    const src = [...CORNERS], dst = best.q.map(c => [c.cx, c.cy]);
    for (const [x, y] of INNER) {
      const [u, v] = proj(best.H, x, y);
      const c = sq.find(s => Math.hypot(s.cx - u, s.cy - v) < Math.max(s.bw, 4) * 1.2);
      if (c) { src.push([x, y]); dst.push([c.cx, c.cy]); }
    }
    const H = src.length >= 6 ? homography(src, dst) || best.H : best.H;
    return { H, at, quad: dst.slice(0, 4), score: squareScore(T, H, at) };
  }

  function threshold(vals) {              // Otsu trên mức đen, kẹp trong [0.3, 0.55]
    const s = [...vals].sort((a, b) => a - b); let bestT = 0.4, bestV = -1;
    for (let t = 0.2; t <= 0.7; t += 0.01) {
      const a = s.filter(v => v < t), b = s.filter(v => v >= t); if (!a.length || !b.length) continue;
      const ma = a.reduce((x, y) => x + y, 0) / a.length, mb = b.reduce((x, y) => x + y, 0) / b.length, v = a.length * b.length * (ma - mb) ** 2;
      if (v > bestV) { bestV = v; bestT = t; }
    }
    const gap = s.length ? s[s.length - 1] - s[0] : 0;
    return gap < 0.25 ? 0.42 : Math.min(0.55, Math.max(0.34, bestT));
  }
  function pickOne(d, thr) {              // → {v: chỉ số | null, flag}
    const marked = d.map((x, i) => [x, i]).filter(([x]) => x >= thr).sort((a, b) => b[0] - a[0]);
    if (!marked.length) return { v: null, flag: 'trống' };
    if (marked.length === 1) return { v: marked[0][1], flag: '' };
    if (marked[0][0] - marked[1][0] > 0.22) return { v: marked[0][1], flag: 'tẩy?' };
    return { v: null, flag: 'nhiều', all: marked.map(m => m[1]) };
  }

  function read(img, T = BUILTIN) {
    T = prep(T);
    const G = toGray(img), L = locate(T, G);
    if (!L) return { ok: false, error: 'Không tìm thấy đủ 4 ô vuông định vị ở góc phiếu.' };
    const { H, at } = L, d = (x, y) => darkness(T, H, at, x, y);
    const ansD = T.qs.map(q => q.xs.map(x => d(x, q.y)));
    const digD = g => g ? g.xs.map(x => g.ys.map(y => d(x, y))) : [];
    const madeD = digD(T.made), sbdD = digD(T.sbd);
    const thr = threshold([...ansD.flat(), ...madeD.flat(), ...sbdD.flat()]);
    const ans = ansD.map(r => pickOne(r, thr));
    const digits = D => D.map(c => pickOne(c, thr));
    const made = digits(madeD), sbd = digits(sbdD);
    const str = arr => arr.map(p => p.v === null ? '?' : String(p.v)).join('');
    return { ok: true, H, scale: G.scale, quad: L.quad, quality: L.score, thr, tpl: T.id, count: T.count,
      made: str(made), madeFlags: made.map(p => p.flag), sbd: str(sbd), sbdFlags: sbd.map(p => p.flag),
      answers: ans.map(p => p.v === null ? '' : T.opts[p.v]), flags: ans.map(p => p.flag), dark: ansD };
  }
  // vị trí ô (để vẽ kết quả lên ảnh)
  const bubble = (H, scale, q, k, T = BUILTIN) => { const Q = prep(T).qs[q]; const [u, v] = proj(H, Q.xs[k], Q.y); return [u / scale, v / scale]; };
  const digitBubble = (H, scale, which, col, dgt, T = BUILTIN) => { const g = T[which]; const [u, v] = proj(H, g.xs[col], g.ys[dgt]); return [u / scale, v / scale]; };
  const radiusPx = (H, scale, T = BUILTIN) => { const c = T.corners[0], a = proj(H, c[0], c[1]), b = proj(H, c[0] + T.r, c[1]); return Math.hypot(a[0] - b[0], a[1] - b[1]) / scale; };
  // công cụ cho trang tạo mẫu
  const tools = { toGray, darkMask, components, squares, homography, proj, prep };
  return { read, bubble, digitBubble, radiusPx, prep, BUILTIN, tools };
})();
if (typeof module !== 'undefined') module.exports = OMR;
