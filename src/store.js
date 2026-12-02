// Logs live in this browser, and also on the server (Supabase, through /api/logs)
// once the app key is set in Settings. The browser copy keeps the app working offline.

const LK = "r211", KK = "r211key";
let key = "";
try { key = localStorage.getItem(KK) || ""; } catch (e) {}

export const store = {
  logs: {},
  overrides: {},
  online: false, // true once the server answered
  coachUrl: "",
  status: "Saved on this phone only",

  get key() { return key; },
  setKey(k) { key = k.trim(); try { localStorage.setItem(KK, key); } catch (e) {} },

  loadLocal() {
    try { this.logs = JSON.parse(localStorage.getItem(LK) || "{}"); } catch (e) { this.logs = {}; }
  },
  saveLocal() { try { localStorage.setItem(LK, JSON.stringify(this.logs)); } catch (e) {} },

  async api(path, opts = {}) {
    const r = await fetch(path, { ...opts, headers: { "content-type": "application/json", "x-app-key": key, ...(opts.headers || {}) } });
    if (!r.ok) {
      let msg = ""; try { msg = (await r.json()).error || ""; } catch (x) {}
      const e = new Error(msg || "HTTP " + r.status); e.status = r.status; throw e;
    }
    return r.status === 204 ? null : r.json();
  },

  // Pull from the server. Local changes not yet on the server get pushed up.
  async pull() {
    if (!key) { this.online = false; this.status = "Saved on this phone only"; return; }
    try {
      const { logs, overrides, coachToken } = await this.api("/api/logs");
      this.coachUrl = coachToken ? location.origin + "/api/coach?t=" + encodeURIComponent(coachToken) : "";
      const merged = { ...logs };
      for (const [d, l] of Object.entries(this.logs)) {
        const s = logs[d];
        if (!s || (l.updatedAt || "") > (s.updatedAt || "")) { merged[d] = l; this.api("/api/logs", { method: "PUT", body: JSON.stringify({ date: d, log: l }) }).catch(() => {}); }
      }
      this.logs = merged;
      this.overrides = overrides || {};
      this.saveLocal();
      this.online = true;
      this.status = "Synced with your account";
    } catch (e) {
      this.online = false;
      this.status = e.status === 401 ? "App key is wrong. Check Settings." : `Can't reach the server (${e.status || "offline"}${e.message && !/^HTTP/.test(e.message) ? ": " + e.message : ""}). Saved on this phone.`;
    }
  },

  async put(date, log) {
    this.logs[date] = log;
    this.saveLocal();
    if (key) {
      try { await this.api("/api/logs", { method: "PUT", body: JSON.stringify({ date, log }) }); this.online = true; }
      catch (e) { this.online = false; this.status = "Saved on this phone. Will sync later."; }
    }
  },

  async remove(date) {
    delete this.logs[date];
    this.saveLocal();
    if (key) { try { await this.api("/api/logs?date=" + encodeURIComponent(date), { method: "DELETE" }); } catch (e) {} }
  },

  // Runs from the watch, through /api/sync (intervals.icu).
  async watchRuns(oldest, newest) {
    return this.api(`/api/sync?oldest=${oldest}&newest=${newest}`);
  },

  exportJSON() { return JSON.stringify({ logs: this.logs, overrides: this.overrides }, null, 2); },
  async importJSON(text) {
    const o = JSON.parse(text);
    const logs = o.logs || o;
    for (const [d, l] of Object.entries(logs)) if (/^\d{4}-\d{2}-\d{2}$/.test(d)) await this.put(d, l);
  },
};
