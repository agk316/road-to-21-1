// The coach link: plain text of a person's plan and logs, for Claude to read.
// Open to anyone with the link, so the link carries that person's long random token.
import { sb, planAndLogs } from "./_lib/db.js";
import { coachText } from "../src/coachText.js";

export default async function handler(req, res) {
  const t = String(req.query.t || "");
  if (!/^[a-f0-9]{32,128}$/.test(t)) return res.status(404).send("Not found");
  try {
    const s = await sb(`user_settings?select=user_id&coach_token=eq.${t}`);
    if (!s || !s[0]) return res.status(404).send("Not found");
    const plan = /^[0-9a-f-]{36}$/.test(String(req.query.plan || "")) ? req.query.plan : null;
    const d = await planAndLogs(s[0].user_id, plan);
    if (!d) return res.status(404).send("No plan yet");
    res.setHeader("content-type", "text/plain; charset=utf-8");
    res.setHeader("cache-control", "no-store");
    res.setHeader("x-robots-tag", "noindex, nofollow");
    res.status(200).send(coachText(d.plan, d.logs, new Date()));
  } catch (e) {
    res.status(500).send("Couldn't load the logs.");
  }
}
