// Small helpers shared by the API routes. Env vars are set in Vercel.
import { timingSafeEqual } from "node:crypto";

export const env = (k) => process.env[k] || "";

export function same(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}

// Only requests carrying the app key (APP_KEY) get in.
export function authed(req, res) {
  if (!env("APP_KEY")) { res.status(500).json({ error: "APP_KEY is not set in Vercel" }); return false; }
  if (!same(req.headers["x-app-key"] || "", env("APP_KEY"))) { res.status(401).json({ error: "Wrong app key" }); return false; }
  return true;
}

// Supabase REST, using the service key (server only, never sent to the browser).
export async function sb(path, opts = {}) {
  const url = env("SUPABASE_URL"), key = env("SUPABASE_SERVICE_KEY");
  if (!url || !key) throw new Error("Supabase is not set up in Vercel");
  const r = await fetch(`${url.trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "")}/rest/v1/${path}`, {
    ...opts,
    // New-style secret keys (sb_secret_...) go in the apikey header only; legacy service_role keys also as a Bearer token.
    headers: { apikey: key, ...(key.startsWith("sb_") ? {} : { authorization: `Bearer ${key}` }), "content-type": "application/json", ...(opts.headers || {}) },
  });
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${await r.text()}`);
  return r.status === 204 ? null : r.json().catch(() => null);
}

export async function allData() {
  const [logs, ovr] = await Promise.all([sb("logs?select=date,data"), sb("overrides?select=date,data")]);
  const L = {}, O = {};
  for (const r of logs || []) L[r.date] = r.data;
  for (const r of ovr || []) O[r.date] = r.data;
  return { logs: L, overrides: O };
}
