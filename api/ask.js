// "Ask coach": sends the training log to Gemini and returns short feedback for one day.
// Needs GEMINI_API_KEY in Vercel. GEMINI_MODEL is optional.
import { authed, env, allData } from "./_lib/db.js";
import { coachText } from "../src/coachText.js";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export default async function handler(req, res) {
  if (!authed(req, res)) return;
  if (req.method !== "POST") return res.status(405).end();
  const key = env("GEMINI_API_KEY");
  if (!key) return res.status(500).json({ error: "GEMINI_API_KEY is not set in Vercel" });
  const { date } = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
  if (!DATE.test(date || "")) return res.status(400).json({ error: "Bad date" });
  try {
    const { logs, overrides } = await allData();
    const brief = coachText(logs, overrides, new Date());
    const ask = `Give feedback on the session of ${date}. 3 to 5 short lines. Plain words, short sentences, direct, no preamble. Work out his pace and compare it with the target. If you see warning signs, say what to change in the next sessions. End with one line on what to focus on next.`;
    const model = env("GEMINI_MODEL") || "gemini-flash-latest";
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: brief + "\n\n## Question\n" + ask }] }] }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(502).json({ error: `Gemini ${r.status}: ${j.error?.message || "error"}` });
    const text = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
    if (!text) return res.status(502).json({ error: "Gemini gave no answer" });
    res.status(200).json({ text });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
