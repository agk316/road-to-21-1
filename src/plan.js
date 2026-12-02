// The 8-week plan, ported from the "Road to 21.1" artifact.
// Each day: [type, km, description, steps]. Each step: {t: text, d: km, v: video search name, s: seconds if timed}.

export const START = new Date(2026, 10, 30); // Mon 30 Nov 2026 = day 0
export const RACE_DAY = 55; // Sun 24 Jan 2027
export const ATHLETE = {
  name: "Arun",
  about: "41 years old. Finished a Hyrox men's doubles in 1:38. Training for a first half marathon on 24 Jan 2027, goal under 2:00.",
};

export const TYPES = {
  S: ["Strength", "#c9b6f2"], Q: ["Speed run", "#f8bd86"], E: ["Easy run", "#a6dcb9"],
  M: ["Long run 1", "#f2a9cc"], L: ["Long run 2", "#a9c0f6"], R: ["Rest", "#d6d8dd"],
  C: ["Cricket", "#9fdcdc"], V: ["Holiday", "#f3dc8a"], X: ["Race", "#f59a9d"],
};

export const PACES = [
  ["Easy (chatty)", "6:45–7:15"], ["Steady-hard", "5:15–5:25"],
  ["Race pace", "5:35–5:40"], ["Fast", "4:50–5:00"],
];

export const RULES = [
  ["Running comes first", "Strength supports it"],
  ["Most running is easy", "Fast on Tue, long on Thu and Sat"],
  ["Consistency beats heroics", "Missed it? Skip it. Never double up"],
  ["Adjust, don't rewrite", "Nudge the next sessions from the logs"],
  ["Push, with brakes", "Pain or bad sleep means back off"],
];

const st = (t, d = 0, v = "", s = 0) => ({ t, d, v, s });
const EZ = "easy (chatty pace, 6:45–7:15 per km)", SH = "steady-hard (5:15–5:25 per km)", RP = "race pace (5:35–5:40 per km)";
export const XA = [["Back squat or goblet squat", "4 x 6"], ["Romanian deadlift", "3 x 8"], ["Walking lunges", "3 x 10 each leg"], ["Calf raises", "3 x 15"], ["Plank", "3 x 45 s"]];
export const XB = [["Step-ups", "3 x 8 each leg"], ["Hip thrust", "3 x 10"], ["Dumbbell row", "3 x 10"], ["Push-ups", "3 x 12"], ["Side plank", "3 x 30 s each side"], ["Dead bug", "3 x 10"]];
export const XC = [["Squats", "15"], ["Lunges", "10 each leg"], ["Push-ups", "15"], ["Glute bridges", "20"], ["Plank", "40 s"]];
const exs = (x, light) => x.map((e) => st(e[0] + ": " + (light ? "2 sets, lighter weight" : e[1]), 0, e[0]));
const CIRC = [st("Round 1: 15 squats, 10 lunges each leg, 15 push-ups, 20 glute bridges, 40 s plank"), st("Round 2: same again"), st("Round 3: same again")];
const SAh = ["S", 0, "Strength A: heavy legs", exs(XA)];
const secsOf = (j) => { const m = /^(\d+)\s*(min|s)$/.exec(j); return m ? +m[1] * (m[2] === "min" ? 60 : 1) : 0; };
const WU = () => st("Jog 10 min to warm up", 0, "", 600), CD = () => st("Jog 10 min to finish", 0, "", 600);
const fast = (km, n, lab, dist, j) => {
  const z = [WU()];
  for (let k = 1; k <= n; k++) { z.push(st(`Rep ${k} of ${n}: run ${lab} fast (4:50–5:00 per km)`, dist)); if (k < n) z.push(st("Jog " + j, 0, "", secsOf(j))); }
  z.push(CD());
  return ["Q", km, `Fast repeats, about ${km} km. Jog 10 min to warm up. Then ${n} times: run ${lab} fast (4:50–5:00 per km), jog ${j}. Jog 10 min to finish`, z];
};
const race = (km, n, j) => {
  const z = [WU()];
  for (let k = 1; k <= n; k++) { z.push(st(`Rep ${k} of ${n}: run 1 km at ${RP}`, 1)); if (k < n) z.push(st("Jog " + j, 0, "", secsOf(j))); }
  z.push(CD());
  return ["Q", km, `Race pace practice, about ${km} km. Jog 10 min to warm up. Then ${n} times: run 1 km at ${RP}, jog ${j}. Jog 10 min to finish`, z];
};
const easyB = (km, light) => ["E", km, `${km} km ${EZ}. Then Strength B${light ? ", light" : ""}`, [st(`Run ${km} km ${EZ}`, km), ...exs(XB, light)]];
const lr1 = (a, b, c, mid, end = "") => { const m = mid === "race" ? "at " + RP : SH; return ["M", a + b + c, `${a + b + c} km: ${a} km easy, ${b} km ${m}, ${c} km easy${end}`, [st(`Run ${a} km easy`, a), st(`Run ${b} km ${m}`, b), st(`Run ${c} km easy`, c)]]; };
const lr2 = (km, end = "") => ["L", km, `${km} km ${EZ}${end}`, [st(`Run ${km} km ${EZ}`, km)]];
const lr2f = (a, b) => ["L", a + b, `${a + b} km: ${a} km easy, then the last ${b} km at ${RP}`, [st(`Run ${a} km easy`, a), st(`Run the last ${b} km at ${RP}`, b)]];
const R = ["R", 0, "Rest. Some stretching if you like", []], C = ["C", 0, "Cricket. No run", []], CE = ["C", 0, "Cricket. Go easy", []];

export const PLAN = [
  ["R", 0, "Plan starts tomorrow", []], fast(5, 6, "400 m", 0.4, "90 s"), easyB(5), lr1(3, 3, 2), R, lr2(10), C,
  SAh, fast(6, 5, "800 m", 0.8, "2 min"), easyB(5), lr1(3, 4, 3), R, lr2(12), C,
  SAh, fast(6.5, 4, "1 km", 1, "2 min"), easyB(6), lr1(3, 5, 3), R, lr2f(12, 3), C,
  SAh, fast(5, 6, "400 m", 0.4, "90 s"), ["V", 0, "Optional: travel circuit (no equipment)", CIRC], ["V", 5, "Optional: easy jog, 30–40 min", [st("Jog 30–40 min, easy")]], ["V", 0, "Rest", []], ["V", 7, "Easy run, 45–60 min, as long as you can manage", [st("Run 45–60 min, easy")]], ["V", 0, "Rest or a long walk", []],
  ["V", 0, "Optional: travel circuit (no equipment)", CIRC], ["V", 4, "Optional: easy jog, 30 min", [st("Jog 30 min, easy", 0, "", 1800)]], ["V", 0, "Travel day. Rest", []], lr1(3, 4, 3, "steady", ". Ease back in"), R, lr2(14), C,
  SAh, fast(7.5, 5, "1 km", 1, "2 min"), easyB(6), lr1(3, 6, 3), R, lr2(18, ". Your longest run. Practise your race-day drink and gel"), CE,
  ["S", 0, "Strength A, light: 2 sets each, lighter weights", exs(XA, 1)], race(7, 5, "1 min"), easyB(6, 1), lr1(3, 5, 2, "race"), R, lr2f(8, 6), CE,
  ["S", 0, "Strength B, light. No heavy legs this week", exs(XB, 1)], race(6, 4, "2 min"), ["E", 5, "5 km " + EZ, [st("Run 5 km " + EZ, 5)]], ["E", 4, "4 km easy, then 4 short bursts: 20 s fast, walk back", [st("Run 4 km easy", 4), st("Burst 1 of 4: 20 s fast, walk back"), st("Burst 2 of 4"), st("Burst 3 of 4"), st("Burst 4 of 4")]], ["R", 0, "Rest", []], ["E", 2.5, "Shakeout: 15–20 min very easy jog", [st("Jog 15–20 min, very easy")]],
  ["X", 21.1, "RACE DAY: 21.1 km. First 3 km at 5:45 per km, then settle at 5:35–5:40. No cricket today!", [st("Km 1–3 at 5:45 per km. Hold back", 3), st("Km 4–10 at 5:35–5:40 per km", 7), st("Km 11–16: hold race pace", 6), st("Km 17–21.1: give what's left", 5.1)]],
];

export const DN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const dt = (i) => new Date(START.getFullYear(), START.getMonth(), START.getDate() + i);
export const iso = (i) => { const d = dt(i); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
export const idx = (k) => { const [y, m, d] = k.split("-").map(Number); return Math.round((new Date(y, m - 1, d) - START) / 864e5); };
export const nice = (i) => dt(i).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
export const todayIndex = (now = new Date()) => { const n = new Date(now); n.setHours(0, 0, 0, 0); return Math.round((n - START) / 864e5); };

// Plan for a day, with optional override {type, km, text, note, steps}.
export function planFor(i, overrides = {}) {
  const b = PLAN[i], o = overrides[iso(i)];
  if (!b) return null;
  if (!o) return { type: b[0], km: b[1], text: b[2], note: "", steps: b[3] };
  return { type: o.type || b[0], km: o.km ?? b[1], text: o.text || b[2], note: o.note || "", steps: o.text ? o.steps || [] : b[3] };
}

// Which plan slot a logged day used (days can be swapped within a week).
export function effSlot(i, logs) {
  const l = logs[iso(i)];
  const s = l && Number.isInteger(l.slot) ? l.slot : i;
  return Math.floor(s / 7) === Math.floor(i / 7) && s >= 1 ? s : i;
}
