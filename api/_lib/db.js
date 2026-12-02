// Helpers shared by the API routes. Env vars are set in Vercel.
import { timingSafeEqual } from "node:crypto";

export const env = (k) => process.env[k] || "";
const base = () => env("SUPABASE_URL").trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");

export function same(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}

// Supabase REST with the service key (server only, never sent to the browser).
export async function sb(path, opts = {}) {
  const key = env("SUPABASE_SERVICE_KEY");
  if (!base() || !key) throw new Error("Supabase is not set up in Vercel");
  const r = await fetch(`${base()}/rest/v1/${path}`, {
    ...opts,
    headers: { apikey: key, ...(key.startsWith("sb_") ? {} : { authorization: `Bearer ${key}` }), "content-type": "application/json", ...(opts.headers || {}) },
  });
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${await r.text()}`);
  return r.status === 204 ? null : r.json().catch(() => null);
}

// Checks the signed-in person's token. Returns their user id, or sends 401.
export async function user(req, res) {
  const tok = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!tok) { res.status(401).json({ error: "Please sign in" }); return null; }
  try {
    const r = await fetch(`${base()}/auth/v1/user`, { headers: { apikey: env("SUPABASE_ANON_KEY") || env("SUPABASE_SERVICE_KEY"), authorization: `Bearer ${tok}` } });
    if (!r.ok) { res.status(401).json({ error: "Please sign in again" }); return null; }
    const u = await r.json();
    return u.id;
  } catch (e) { res.status(500).json({ error: "Couldn't check sign-in" }); return null; }
}

const enc = encodeURIComponent;
export async function planAndLogs(uid, planId) {
  const q = planId ? `&id=eq.${enc(planId)}` : "&order=updated_at.desc&limit=1";
  const plans = await sb(`plans?select=id,name,data&user_id=eq.${enc(uid)}${q}`);
  const p = plans && plans[0];
  if (!p) return null;
  const rows = await sb(`plan_logs?select=date,data&plan_id=eq.${enc(p.id)}&user_id=eq.${enc(uid)}`);
  const logs = {};
  for (const r of rows || []) logs[r.date] = r.data;
  return { plan: { ...p.data, name: p.name }, logs };
}

export async function settingsFor(uid) {
  const r = await sb(`user_settings?select=*&user_id=eq.${enc(uid)}`);
  return (r && r[0]) || {};
}

export const body = (req) => (typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {});
