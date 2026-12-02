// Builds the plain-text coaching brief that Claude reads (coach link and "Copy for Claude").
// No browser APIs here: the server uses it too.
import { ATHLETE, PACES, RULES, TYPES, PLAN, RACE_DAY, iso, nice, planFor, effSlot, todayIndex } from "./plan.js";
import { hms, fmtP, secs } from "./util.js";

const line = (s) => String(s ?? "").replace(/\s+/g, " ").trim();

export function coachText(logs, overrides = {}, now = new Date()) {
  const T = Math.max(0, Math.min(RACE_DAY, todayIndex(now)));
  const out = [];
  out.push(`# Road to 21.1: training log for ${ATHLETE.name}`);
  out.push(`Generated ${now.toISOString()}. Today is ${iso(T)} (day ${T} of the plan). Race day is ${iso(RACE_DAY)}.`);
  out.push("");
  out.push("## How to use this");
  out.push(`You are ${ATHLETE.name}'s running coach. Read the plan and logs below. Give short, direct feedback in plain words. Compare his pace with the targets. If you see warning signs (pain, poor sleep, high effort on easy days), say what to change in the next sessions. Use only these plain names for paces: easy, steady-hard, race pace, fast. Never use words like interval, tempo or threshold.`);
  out.push("");
  out.push("## Athlete");
  out.push(ATHLETE.about);
  out.push("");
  out.push("## Target paces (per km)");
  for (const [a, b] of PACES) out.push(`- ${a}: ${b}`);
  out.push("");
  out.push("## Coaching rules");
  for (const [a, b] of RULES) out.push(`- ${a}. ${b}.`);
  out.push("");

  let pk = 0, lk = 0, done = 0, due = 0;
  for (let i = 1; i <= T; i++) {
    const p = planFor(effSlot(i, logs), overrides), l = logs[iso(i)];
    if (p.type !== "R") { due++; pk += +p.km || 0; }
    if (l && l.done) { done++; lk += parseFloat(l.km) || 0; }
  }
  out.push("## So far");
  out.push(`Sessions done: ${done} of ${due} planned (rest days not counted). Km logged: ${Math.round(lk * 10) / 10} of ${Math.round(pk * 10) / 10} planned.`);
  out.push("");

  out.push("## Day by day (oldest first)");
  for (let i = 1; i <= RACE_DAY; i++) {
    const k = iso(i), e = effSlot(i, logs), p = planFor(e, overrides), l = logs[k];
    const when = i < T ? "past" : i === T ? "TODAY" : "upcoming";
    if (i > T + 7) break;
    out.push(`### ${k} (${nice(i)}), week ${Math.floor(i / 7) + 1}, ${when}`);
    out.push(`Plan: [${TYPES[p.type][0]}] ${line(p.text)}${e !== i ? ` (swapped in from ${iso(e)})` : ""}`);
    if (p.note) out.push(`Coach note: ${line(p.note)}`);
    if (!l) { if (i <= T) out.push("Log: nothing logged"); out.push(""); continue; }
    const s = secs(l.time), km = parseFloat(l.km);
    const bits = [`done: ${l.done ? "yes" : "no"}`];
    if (l.km) bits.push(`km: ${l.km}`);
    if (l.time) bits.push(`time: ${l.time}`);
    if (km > 0 && s > 0) bits.push(`avg pace: ${fmtP(s / km)}/km`);
    if (l.hr) bits.push(`avg HR: ${l.hr}`);
    if (l.effort) bits.push(`effort: ${l.effort}/10`);
    if (l.source === "watch") bits.push("from watch");
    out.push("Log: " + bits.join(", "));
    if (l.notes) out.push(`Notes: ${line(l.notes)}`);
    if (Array.isArray(l.steps) && l.steps.length) {
      out.push("Steps:");
      for (const x of l.steps) out.push(`- ${line(x.t)}: ${hms(x.secs)}${x.d ? ` (${fmtP(x.secs / x.d)}/km)` : ""}`);
    }
    out.push("");
  }
  return out.join("\n");
}

export const PLAN_LENGTH = PLAN.length;
