// Kết nối máy chủ Google Apps Script (dữ liệu nằm trong Google Drive của chủ ứng dụng). Dùng chung cho mọi trang.
const CFG = window.CHAMTHI_CONFIG || {};
const KEY_LS = 'chamthi-api-key';
const ID_LS = 'chamthi-api-id';
// Liên kết cài đặt: .../chamthi/#s=<mã triển khai Apps Script>&key=<32 ký tự>
function parseSetup(t) {
  t = String(t || '');
  const k = t.match(/key=([0-9a-f]{32})/i), d = t.match(/(?:s=|\/macros\/s\/)(AKfy[A-Za-z0-9_-]{20,})/);
  return { key: k ? k[1] : (/^[0-9a-f]{32}$/i.test(t.trim()) ? t.trim() : ''), id: d ? d[1] : '' };
}
(() => { const p = parseSetup(location.hash); if (p.key || p.id) { try { if (p.key) localStorage.setItem(KEY_LS, p.key); if (p.id) localStorage.setItem(ID_LS, p.id); } catch (e) {} history.replaceState(null, '', location.pathname); } })();
const apiKey = () => { try { return localStorage.getItem(KEY_LS) || ''; } catch (e) { return ''; } };
const apiId = () => { try { return localStorage.getItem(ID_LS) || ''; } catch (e) { return ''; } };
const apiUrl = () => CFG.apiUrl || (apiId() ? `https://script.google.com/macros/s/${apiId()}/exec` : '');
async function api(fn, ...args) {
  const key = apiKey(), url = apiUrl(); if (!key || !url) throw new Error('Chưa cài đặt liên kết truy cập');
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key, fn, args }) });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || 'Lỗi máy chủ');
  return j.data;
}
