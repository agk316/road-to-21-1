// Builds the plain-text coaching brief (coach link, "Copy for Claude", and the Ask coach button).
// No browser APIs here: the server uses it too.
import { dates, dayOf, effSlot, typeOf, flatten } from "./plan.js";
import { ZONES } from "./templates.js";
import { hms, fmtP, secs } from "./util.js";

const line = (s) => String(s ?? "").replace(/\s+/g, " ").trim();

export function coachText(plan, logs, now = new Date()) {
  const D = dates(plan);
  const T = Math.max(0, Math.min(D.last, D.today(now)));
  const out = [];
  out.push(`# ${plan.name}: training log`);
  out.push(`Generated ${now.toISOString()}. Today is ${D.iso(T)} (day ${T} of ${D.last}). ${plan.event?.name || "Event"} on ${plan.event?.date || D.iso(D.last)}${plan.event?.goal ? `, goal: ${plan.event.goal}` : ""}.`);
  out.push("");
  out.push("## How to use this");
  out.push("You are this athlete's running coach. Read the plan and logs below. Give short, direct feedback in plain words. Compare pace with the targets. If you see warning signs (pain, poor sleep, high effort on easy days), say what to change in the next sessions. Use only these plain names for paces: easy, steady-hard, race pace, fast. Never use words like interval, tempo or threshold.");
  out.push("");
  if (plan.about) { out.push("## Athlete"); out.push(line(plan.about)); out.push(""); }
  out.push("## Target paces (per km)");
  for (const [z, p] of Object.entries(plan.paces || {})) if (p && ZONES[z]) out.push(`- ${ZONES[z]}: ${p}`);
  out.push("");
  if (plan.rules?.length) { out.push("## Coaching rules"); for (const [a, b] of plan.rules) out.push(`- ${a}. ${b}.`); out.push(""); }

  let pk = 0, lk = 0, done = 0, due = 0;
  for (let i = 1; i <= T; i++) {
    const p = dayOf(plan, effSlot(i, logs, D)), l = logs[D.iso(i)];
    if (p.type !== "R") { due++; pk += +p.km || 0; }
    if (l && l.done) { done++; lk += parseFloat(l.km) || 0; }
  }
  out.push("## So far");
  out.push(`Sessions done: ${done} of ${due} planned (rest days not counted). Km logged: ${Math.round(lk * 10) / 10} of ${Math.round(pk * 10) / 10} planned.`);
  out.push("");
  out.push("## Day by day (oldest first)");
  for (let i = 1; i <= Math.min(D.last, T + 7); i++) {
    const k = D.iso(i), e = effSlot(i, logs, D), p = dayOf(plan, e), l = logs[k];
    out.push(`### ${k} (${D.nice(i)}), week ${Math.floor(i / 7) + 1}, ${i < T ? "past" : i === T ? "TODAY" : "upcoming"}`);
    out.push(`Plan: [${typeOf(plan, p.type)[0]}] ${line(p.text || p.title)}${e !== i ? ` (swapped in from ${D.iso(e)})` : ""}`);
    const steps = flatten(plan, p);
    if (steps.length && i >= T) out.push("Steps: " + steps.map((s) => s.t).join("; "));
    if (p.note) out.push(`Note: ${line(p.note)}`);
    if (!l) { if (i <= T) out.push("Log: nothing logged"); out.push(""); continue; }
    const s = secs(l.time), km = parseFloat(l.km), bits = [`done: ${l.done ? "yes" : "no"}`];
    if (l.km) bits.push(`km: ${l.km}`);
    if (l.time) bits.push(`time: ${l.time}`);
    if (km > 0 && s > 0) bits.push(`avg pace: ${fmtP(s / km)}/km`);
    if (l.hr) bits.push(`avg HR: ${l.hr}`);
    if (l.effort) bits.push(`effort: ${l.effort}/10`);
    if (l.source === "watch") bits.push("from watch");
    out.push("Log: " + bits.join(", "));
    if (l.notes) out.push(`Notes: ${line(l.notes)}`);
    if (Array.isArray(l.steps) && l.steps.length) {
      out.push("Step times:");
      for (const x of l.steps) out.push(`- ${line(x.t)}: ${hms(x.secs)}${x.d ? ` (${fmtP(x.secs / x.d)}/km)` : ""}`);
    }
    out.push("");
  }
  return out.join("\n");
}
