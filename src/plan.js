// Working with a plan object (see templates.js for its shape). No browser APIs: the server uses this too.
import { ZONES } from "./templates.js";
import { exerciseFor } from "./exercises.js";

export const DN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const fmt = (t) => t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");

export function dates(plan) {
  const s = parse(plan.start);
  const dt = (i) => new Date(s.getFullYear(), s.getMonth(), s.getDate() + i);
  return {
    last: plan.days.length - 1,
    weeks: Math.ceil(plan.days.length / 7),
    dt,
    iso: (i) => fmt(dt(i)),
    idx: (k) => Math.round((parse(k) - s) / 864e5),
    nice: (i) => dt(i).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }),
    dow: (i) => DN[(dt(i).getDay() + 6) % 7],
    today: (now = new Date()) => { const n = new Date(now); n.setHours(0, 0, 0, 0); return Math.round((n - s) / 864e5); },
  };
}

export const typeOf = (plan, t) => plan.types[t] || [t, "#d6d8dd"];
export const zoneLabel = (plan, z) => {
  const name = ZONES[z] ?? z, p = plan.paces && plan.paces[z];
  return name + (p ? ` · ${p}/km` : "");
};

// Which plan day a logged day used (days can be swapped within a week).
export function effSlot(i, logs, D) {
  const l = logs[D.iso(i)];
  const s = l && Number.isInteger(l.slot) ? l.slot : i;
  return Math.floor(s / 7) === Math.floor(i / 7) && s >= 1 && s <= D.last ? s : i;
}

export const dayOf = (plan, i) => plan.days[i] || { type: "R", km: 0, title: "", text: "", blocks: [] };

const ACT = { jog: "Jog", run: "Run", walk: "Walk", rest: "Rest" };
const spokenZone = (plan, z) => {
  const p = plan.paces && plan.paces[z];
  return (ZONES[z] || "").toLowerCase() + (p ? `, ${p} per km` : "");
};
// One line for a step, used for speech and the coach.
export function stepText(plan, st) {
  if (st.act === "ex") { const e = exerciseFor(st.ex, plan); return `${e.name}: ${st.amt}`; }
  const z = spokenZone(plan, st.zone);
  return `${ACT[st.act] || st.act} ${st.amt}${z ? ", " + z : ""}`;
}

// Turns blocks into the flat list of guided steps.
export function flatten(plan, day) {
  const out = [];
  (day.blocks || []).forEach((b, bi) => {
    for (let r = 1; r <= (b.reps || 1); r++) {
      b.steps.forEach((st, si) => {
        const pre = b.reps > 1 ? `Round ${r} of ${b.reps}. ` : "";
        out.push({ ...st, bi, si, r, reps: b.reps || 1, t: pre + stepText(plan, st), d: st.d || 0, s: st.s || 0 });
      });
    }
  });
  return out;
}
