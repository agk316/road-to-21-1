// Builds the plain-text coaching brief (coach link, "Copy for Claude", and the Ask coach button).
// No browser APIs here: the server uses it too.
import { dates, dayOf, effSlot, typeOf, flatten } from "./plan.js";
import { ZONES } from "./templates.js";
import { hms, fmtP, secs } from "./util.js";

const r1 = (n) => Math.round(n * 10) / 10;
const line = (s) => String(s ?? "").replace(/\s+/g, " ").trim();

export function coachText(plan, logs, now = new Date(), focus = "") {
  const D = dates(plan);
  const T = Math.max(0, Math.min(D.last, D.today(now)));
  const out = [];
  out.push(`# ${plan.name}: training log`);
  out.push(`Generated ${now.toISOString()}. Today is ${D.iso(T)} (day ${T} of ${D.last}). ${plan.event?.name || "Event"} on ${plan.event?.date || D.iso(D.last)}${plan.event?.goal ? `, goal: ${plan.event.goal}` : ""}.`);
  out.push("");
  if (focus) out.push(...review(plan, logs, D, focus));
  out.push("## How to use this");
  out.push("You are this athlete's running coach. Read the plan and logs below. Give short, direct feedback in plain words. Compare pace with the targets. If you see warning signs (pain, poor sleep, high effort on easy days), say what to change in the next sessions. Use only these plain names for paces: easy, steady-hard, race pace, fast. Never use words like interval, tempo or threshold.");
  out.push("");
  if (plan.about) { out.push("## Athlete (background only)"); out.push(line(plan.about)); out.push(""); }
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
  out.push("## Week by week");
  for (let w = 0; w * 7 <= T; w++) {
    let wp = 0, wl = 0, wd = 0, wn = 0;
    for (let i = Math.max(1, w * 7); i < w * 7 + 7 && i <= D.last; i++) {
      const p = dayOf(plan, effSlot(i, logs, D)), l = logs[D.iso(i)];
      if (p.type !== "R") { wn++; wp += +p.km || 0; }
      if (l && l.done) { wd++; wl += parseFloat(l.km) || 0; }
    }
    out.push(`- Week ${w + 1}${w * 7 + 6 >= T ? " (this week, full-week plan)" : ""}: ${wd} of ${wn} sessions, ${r1(wl)} of ${r1(wp)} km`);
  }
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


// Puts one session up front: plan vs actual, and the same kind of session before it.
function review(plan, logs, D, k) {
  const i = D.idx(k), out = [];
  if (!(i >= 1 && i <= D.last)) return out;
  const e = effSlot(i, logs, D), p = dayOf(plan, e), l = logs[k] || {};
  out.push(`## Session to review: ${k} (${D.nice(i)})`);
  out.push(`Planned: [${typeOf(plan, p.type)[0]}] ${line(p.text || p.title)}${p.km ? `, ${p.km} km` : ""}`);
  const steps = flatten(plan, p);
  if (steps.length) out.push("Planned steps (target pace in each): " + steps.map((x) => x.t).join("; "));
  const s = secs(l.time), km = parseFloat(l.km);
  const act = [];
  if (l.km) act.push(`${l.km} km${p.km ? ` (plan ${p.km}, ${km >= +p.km ? "+" : ""}${r1(km - p.km)})` : ""}`);
  if (l.time) act.push(`time ${l.time}`);
  if (km > 0 && s > 0) act.push(`avg pace ${fmtP(s / km)}/km`);
  if (l.hr) act.push(`avg HR ${l.hr}`);
  if (l.effort) act.push(`effort ${l.effort}/10`);
  out.push("Actual: " + (act.length ? act.join(", ") : "no numbers logged"));
  if (l.notes) out.push(`Notes: ${line(l.notes)}`);
  if (Array.isArray(l.steps) && l.steps.length) for (const x of l.steps) out.push(`- ${line(x.t)}: took ${hms(x.secs)}${x.d ? ` (${fmtP(x.secs / x.d)}/km)` : ""}`);
  const prev = [];
  for (let j = i - 1; j >= 1 && prev.length < 4; j--) {
    const q = dayOf(plan, effSlot(j, logs, D)), m = logs[D.iso(j)];
    if (!m || !m.done || q.type !== p.type) continue;
    const ms = secs(m.time), mk = parseFloat(m.km);
    prev.push(`- ${D.iso(j)}: ${m.km || "?"} km${m.time ? ` in ${m.time}` : ""}${mk > 0 && ms > 0 ? `, ${fmtP(ms / mk)}/km` : ""}${m.hr ? `, HR ${m.hr}` : ""}${m.effort ? `, effort ${m.effort}/10` : ""}`);
  }
  out.push(`Earlier sessions of the same kind (newest first): ${prev.length ? "" : "none logged yet"}`);
  out.push(...prev);
  const last7 = [];
  for (let j = Math.max(1, i - 7); j < i; j++) { const m = logs[D.iso(j)]; if (m && m.done) last7.push(`${D.iso(j)} ${m.type || ""} ${m.km || "?"} km${m.effort ? ` effort ${m.effort}` : ""}`.replace(/\s+/g, " ")); }
  out.push(`Last 7 days before it: ${last7.length ? last7.join("; ") : "nothing logged"}`);
  out.push(`Race: ${plan.event?.name || "event"} on ${plan.event?.date || D.iso(D.last)}, ${D.last - i} days after this session${plan.event?.goal ? `, goal ${plan.event.goal}` : ""}${plan.paces?.race ? `, race pace ${plan.paces.race}/km` : ""}.`);
  out.push("");
  return out;
}
