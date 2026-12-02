// Accounts, plans and logs, stored in Supabase. Row level security keeps each person's data private.
// A copy of the current plan's logs is kept in this browser so the app still opens offline.
import { createClient } from "@supabase/supabase-js";

let sb = null;
const cacheKey = (pid) => "r211:logs:" + pid;

export const store = {
  ready: false,
  coachOn: false,
  user: null,
  plans: [], // [{id, name, data, updated_at}]
  plan: null, // the active plan (data + id + name)
  logs: {},
  settings: {},
  error: "",

  async init() {
    const cfg = await fetch("/api/config").then((r) => r.json()).catch(() => ({}));
    this.coachOn = !!cfg.coach;
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) { this.error = "The app isn't set up yet (SUPABASE_ANON_KEY missing in Vercel)."; return; }
    sb = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true } });
    const { data } = await sb.auth.getSession();
    this.user = data.session ? data.session.user : null;
    this.ready = true;
  },
  onAuth(fn) { if (sb) sb.auth.onAuthStateChange((_e, s) => { this.user = s ? s.user : null; fn(); }); },

  async signIn(email, password) { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error; },
  async signUp(email, password) {
    const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } });
    if (error) throw error;
    return !data.session; // true: check your email
  },
  async resetPassword(email) { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin }); if (error) throw error; },
  async setPassword(password) { const { error } = await sb.auth.updateUser({ password }); if (error) throw error; },
  async signOut() { await sb.auth.signOut(); this.user = null; this.plans = []; this.plan = null; this.logs = {}; },

  async token() { const { data } = await sb.auth.getSession(); return data.session ? data.session.access_token : ""; },
  async api(path, opts = {}) {
    const r = await fetch(path, { ...opts, headers: { "content-type": "application/json", authorization: "Bearer " + (await this.token()), ...(opts.headers || {}) } });
    if (!r.ok) { let m = ""; try { m = (await r.json()).error || ""; } catch (x) {} const e = new Error(m || "HTTP " + r.status); e.status = r.status; throw e; }
    return r.json();
  },

  async loadPlans() {
    const { data, error } = await sb.from("plans").select("id,name,data,updated_at").order("updated_at", { ascending: false });
    if (error) throw error;
    this.plans = data || [];
    let want = ""; try { want = localStorage.getItem("r211:plan") || ""; } catch (e) {}
    const p = this.plans.find((x) => x.id === want) || this.plans[0];
    if (p) await this.usePlan(p.id); else { this.plan = null; this.logs = {}; }
    this.loadSettings();
  },
  async usePlan(id) {
    const p = this.plans.find((x) => x.id === id);
    if (!p) return;
    this.plan = { ...p.data, id: p.id, name: p.name };
    try { localStorage.setItem("r211:plan", id); this.logs = JSON.parse(localStorage.getItem(cacheKey(id)) || "{}"); } catch (e) { this.logs = {}; }
    const { data, error } = await sb.from("plan_logs").select("date,data").eq("plan_id", id);
    if (!error) {
      this.logs = {};
      for (const r of data || []) this.logs[r.date] = r.data;
      this.saveCache();
    }
  },
  saveCache() { try { localStorage.setItem(cacheKey(this.plan.id), JSON.stringify(this.logs)); } catch (e) {} },

  async createPlan(planData) {
    const { data, error } = await sb.from("plans").insert({ name: planData.name, data: planData }).select("id,name,data,updated_at").single();
    if (error) throw error;
    this.plans.unshift(data);
    await this.usePlan(data.id);
    return data;
  },
  async savePlan(changes) {
    const p = this.plan, data = { ...p, ...changes };
    delete data.id;
    const { error } = await sb.from("plans").update({ name: data.name, data, updated_at: new Date().toISOString() }).eq("id", p.id);
    if (error) throw error;
    this.plan = { ...data, id: p.id };
    const row = this.plans.find((x) => x.id === p.id); if (row) { row.name = data.name; row.data = data; }
  },
  async deletePlan(id) {
    const { error } = await sb.from("plans").delete().eq("id", id);
    if (error) throw error;
    this.plans = this.plans.filter((x) => x.id !== id);
    try { localStorage.removeItem(cacheKey(id)); } catch (e) {}
    if (this.plan && this.plan.id === id) { if (this.plans[0]) await this.usePlan(this.plans[0].id); else { this.plan = null; this.logs = {}; } }
  },

  async put(date, log) {
    this.logs[date] = log; this.saveCache();
    const { error } = await sb.from("plan_logs").upsert({ plan_id: this.plan.id, date, data: log, updated_at: new Date().toISOString() });
    if (error) throw error;
  },
  async remove(date) {
    delete this.logs[date]; this.saveCache();
    await sb.from("plan_logs").delete().eq("plan_id", this.plan.id).eq("date", date);
  },

  async loadSettings() {
    const { data } = await sb.from("user_settings").select("*").maybeSingle();
    if (data) { this.settings = data; return; }
    const r = await sb.from("user_settings").insert({}).select("*").single();
    if (!r.error) this.settings = r.data;
  },
  async saveSettings(ch) {
    const { data, error } = await sb.from("user_settings").update({ ...ch, updated_at: new Date().toISOString() }).eq("user_id", this.user.id).select("*").single();
    if (error) throw error;
    this.settings = data;
  },
  coachUrl() { return this.settings.coach_token && this.plan ? `${location.origin}/api/coach?t=${this.settings.coach_token}&plan=${this.plan.id}` : ""; },

  watchRuns(oldest, newest) { return this.api(`/api/sync?oldest=${oldest}&newest=${newest}`); },
  askCoach(date) { const p = this.profile(); return this.api("/api/ask", { method: "POST", body: JSON.stringify({ planId: this.plan.id, date, style: p.coachStyle || "", name: p.name || "" }) }); },

  // Personal settings live on the account (Supabase user metadata), so they follow you to any device.
  profile() { return (this.user && this.user.user_metadata && this.user.user_metadata.profile) || {}; },
  async saveProfile(patch) {
    const profile = { ...this.profile(), ...patch };
    const { data, error } = await sb.auth.updateUser({ data: { profile } });
    if (error) throw error;
    this.user = data.user;
    return profile;
  },

  exportJSON() { return JSON.stringify({ plan: this.plan, logs: this.logs }, null, 2); },
  async importLogs(obj) {
    const logs = obj.logs || obj;
    let n = 0;
    for (const [d, l] of Object.entries(logs)) if (/^\d{4}-\d{2}-\d{2}$/.test(d) && l && typeof l === "object") { await this.put(d, l); n++; }
    return n;
  },
};
