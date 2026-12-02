// "Ask coach": sends one person's plan and logs to Gemini and returns short feedback on one day.
import { user, env, planAndLogs, body } from "./_lib/db.js";
import { coachText } from "../src/coachText.js";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  const uid = await user(req, res); if (!uid) return;
  const key = env("GEMINI_API_KEY");
  if (!key) return res.status(500).json({ error: "GEMINI_API_KEY is not set in Vercel" });
  const { planId, date, style, name } = body(req);
  if (!DATE.test(date || "")) return res.status(400).json({ error: "Bad date" });
  try {
    const d = await planAndLogs(uid, planId);
    if (!d) return res.status(404).json({ error: "Plan not found" });
    const ask = `Review the session of ${date} (see "Session to review"). 4 to 6 short lines. Plain words, short sentences, direct, no preamble, no markdown. Quote real numbers. Most weight on: 1) the athlete's notes for this session: answer them directly; 2) actual vs this session's targets: distance, and pace per step vs its target pace. Then, briefly: 3) vs earlier sessions of the same kind and the last 7 days: better, same or worse; 4) what it means for the race goal. The "Athlete" section is background only: do not repeat general beginner advice or basic running tips. If something is missing from the log, say what to log next time. End with one line on what to focus on next.`;
    const STYLES = { encouraging: "Tone: warm and encouraging, but still honest about problems.", detailed: "Tone: detailed. You may use up to 8 lines and explain the why.", direct: "Tone: blunt and direct. No praise unless earned." };
    const who = typeof name === "string" && name.trim() ? `The athlete's name is ${name.trim().slice(0, 40)}. ` : "";
    const ask2 = ask + " " + who + (STYLES[style] || "");
    const prompt = coachText(d.plan, d.logs, new Date(), date) + "\n\n## Question\n" + ask2;
    // Busy models (503/500/429) are common on the free tier: retry once, then try backup models.
    const models = [...new Set([env("GEMINI_MODEL") || "gemini-flash-latest", "gemini-flash-lite-latest", "gemini-2.5-flash"])];
    let r, j, last = "";
    outer: for (const model of models) {
      for (let t = 0; t < 2; t++) {
        r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }),
        });
        j = await r.json().catch(() => ({}));
        if (r.ok) break outer;
        last = `Gemini ${r.status}: ${j.error?.message || "error"}`;
        if (![429, 500, 503, 404].includes(r.status)) break outer;
        if (r.status === 404) break; // model name not available: go to the next one
        if (t === 0) await new Promise((ok) => setTimeout(ok, 1500));
      }
    }
    if (!r.ok) return res.status(r.status === 429 ? 429 : 502).json({ error: [429, 500, 503].includes(r.status) ? "The coach is busy right now. Tap Ask coach again in a minute." : last });
    const text = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
    if (!text) return res.status(502).json({ error: "Gemini gave no answer" });
    res.status(200).json({ text });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
