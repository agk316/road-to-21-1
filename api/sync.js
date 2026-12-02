// Runs from the watch, read from intervals.icu (where Zepp sends them).
import { authed, env } from "./_lib/db.js";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function simplify(a) {
  return {
    id: String(a.id ?? ""),
    date: String(a.start_date_local || a.start_date || "").slice(0, 10),
    name: a.name || "",
    sport: a.type || "",
    km: a.distance ? a.distance / 1000 : 0,
    secs: a.moving_time || a.elapsed_time || 0,
    hr: a.average_heartrate || a.icu_average_hr || null,
  };
}

export default async function handler(req, res) {
  if (!authed(req, res)) return;
  const { oldest, newest } = req.query;
  if (!DATE.test(oldest || "") || !DATE.test(newest || "")) return res.status(400).json({ error: "Bad dates" });
  const id = env("INTERVALS_ATHLETE_ID"), key = env("INTERVALS_API_KEY");
  if (!id || !key) return res.status(500).json({ error: "intervals.icu is not set up in Vercel" });
  try {
    const r = await fetch(`https://intervals.icu/api/v1/athlete/${encodeURIComponent(id)}/activities?oldest=${oldest}&newest=${newest}`, {
      headers: { authorization: "Basic " + Buffer.from("API_KEY:" + key).toString("base64") },
    });
    if (!r.ok) return res.status(502).json({ error: `intervals.icu ${r.status}` });
    const list = await r.json();
    res.status(200).json({ activities: (Array.isArray(list) ? list : []).map(simplify) });
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
}
