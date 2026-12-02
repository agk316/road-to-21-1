export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const secs = (s) => {
  if (!s) return 0;
  const a = String(s).trim().split(":").map(Number);
  if (a.some(isNaN)) return 0;
  return a.length === 3 ? a[0] * 3600 + a[1] * 60 + a[2] : a.length === 2 ? a[0] * 60 + a[1] : a[0] * 60;
};
export const fmtP = (x) => { x = Math.round(x); return Math.floor(x / 60) + ":" + String(x % 60).padStart(2, "0"); };
export const hms = (x) => {
  x = Math.max(0, Math.round(x));
  const h = Math.floor(x / 3600), m = Math.floor((x % 3600) / 60), c = String(x % 60).padStart(2, "0");
  return h ? h + ":" + String(m).padStart(2, "0") + ":" + c : m + ":" + c;
};
export const yt = (n) => "https://www.youtube.com/results?search_query=" + encodeURIComponent(n + " exercise proper form");
export const pref = (k, v) => {
  try {
    if (v === undefined) return localStorage.getItem(k) === "1";
    localStorage.setItem(k, v ? "1" : "0");
  } catch (e) { return false; }
};
