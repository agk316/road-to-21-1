// GET all logs, PUT one day's log, DELETE one day's log.
import { authed, sb, allData, env } from "./_lib/db.js";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export default async function handler(req, res) {
  if (!authed(req, res)) return;
  try {
    if (req.method === "GET") {
      const d = await allData();
      return res.status(200).json({ ...d, coachToken: env("COACH_TOKEN") });
    }
    if (req.method === "PUT") {
      const { date, log } = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      if (!DATE.test(date || "") || !log || typeof log !== "object") return res.status(400).json({ error: "Bad log" });
      await sb("logs?on_conflict=date", {
        method: "POST",
        headers: { prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ date, data: log, updated_at: new Date().toISOString() }),
      });
      return res.status(204).end();
    }
    if (req.method === "DELETE") {
      const date = String(req.query.date || "");
      if (!DATE.test(date)) return res.status(400).json({ error: "Bad date" });
      await sb(`logs?date=eq.${date}`, { method: "DELETE" });
      return res.status(204).end();
    }
    res.status(405).end();
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
