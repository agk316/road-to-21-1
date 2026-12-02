// Runs from the watch, read from intervals.icu with the person's own keys (Settings).
import { user, settingsFor } from "./_lib/db.js";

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
  const uid = await user(req, res); if (!uid) return;
  const { oldest, newest } = req.query;
  if (!DATE.test(oldest || "") || !DATE.test(newest || "")) return res.status(400).json({ error: "Bad dates" });
  try {
    const s = await settingsFor(uid);
    if (!s.intervals_id || !s.intervals_key) return res.status(400).json({ error: "Add your intervals.icu ID and key in Settings" });
    const r = await fetch(`https://intervals.icu/api/v1/athlete/${encodeURIComponent(s.intervals_id)}/activities?oldest=${oldest}&newest=${newest}`, {
      headers: { authorization: "Basic " + Buffer.from("API_KEY:" + s.intervals_key).toString("base64") },
    });
    if (!r.ok) return res.status(502).json({ error: `intervals.icu ${r.status}` });
    const list = await r.json();
    res.status(200).json({ activities: (Array.isArray(list) ? list : []).map(simplify) });
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
}
