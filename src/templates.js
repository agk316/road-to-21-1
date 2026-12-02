// Plan templates. A plan is plain JSON, so new templates (10K, marathon, Hyrox...)
// are just new functions here that return the same shape.
//
// Plan shape:
// { template, name, start: "YYYY-MM-DD" (day 0), event: {name, date, goal}, about,
//   paces: {easy, steady, race, fast}, rules: [[title, detail]], types: {code: [label, color]},
//   videos: {exerciseKey: youtubeId}, days: [{type, km, title, text, note, blocks}] }
// Block: {reps, steps}. Step: {act: jog|run|walk|rest|ex, amt, zone, d (km), s (seconds), ex (exercise key)}

export const ZONES = {
  easy: "Easy", steady: "Steady-hard", race: "Race pace", fast: "Fast", hold: "Hold back", all: "All out", any: "",
};

const T = {
  S: ["Strength", "#c9b6f2"], Q: ["Speed run", "#f8bd86"], E: ["Easy run", "#a6dcb9"],
  M: ["Long run 1", "#f2a9cc"], L: ["Long run 2", "#a9c0f6"], R: ["Rest", "#d6d8dd"],
  C: ["Cricket", "#9fdcdc"], V: ["Holiday", "#f3dc8a"], X: ["Race", "#f59a9d"],
};

const jog = (min, zone = "easy") => ({ act: "jog", amt: `${min} min`, zone, s: min * 60 });
const jogFor = (amt, zone = "easy") => ({ act: "jog", amt, zone, s: secsOf(amt) });
const run = (km, zone) => ({ act: "run", amt: km < 1 ? `${Math.round(km * 1000)} m` : `${km} km`, zone, d: km });
const ex = (key, amt) => ({ act: "ex", ex: key, amt });
const one = (...steps) => ({ reps: 1, steps });
const rep = (n, ...steps) => ({ reps: n, steps });
function secsOf(a) { const m = /^(\d+)\s*(min|s)$/.exec(a); return m ? +m[1] * (m[2] === "min" ? 60 : 1) : 0; }

const A = (light) => [
  ex("squat", light ? "2 × 6, lighter" : "4 × 6"), ex("rdl", light ? "2 × 8, lighter" : "3 × 8"),
  ex("walkLunge", light ? "2 × 10 each leg" : "3 × 10 each leg"), ex("calfRaise", light ? "2 × 15" : "3 × 15"), ex("plank", light ? "2 × 45 s" : "3 × 45 s"),
];
const B = (light) => [
  ex("stepUp", light ? "2 × 8 each leg" : "3 × 8 each leg"), ex("hipThrust", light ? "2 × 10" : "3 × 10"), ex("dbRow", light ? "2 × 10" : "3 × 10"),
  ex("pushUp", light ? "2 × 12" : "3 × 12"), ex("sidePlank", light ? "2 × 30 s each side" : "3 × 30 s each side"), ex("deadBug", light ? "2 × 10" : "3 × 10"),
];
const CIRC = rep(3, ex("bwSquat", "15"), ex("lunge", "10 each leg"), ex("pushUp", "15"), ex("gluteBridge", "20"), ex("plank", "40 s"));

const strengthA = (light) => ({ type: "S", km: 0, title: light ? "Strength A, light" : "Strength A: heavy legs", text: light ? "Strength A, light: 2 sets each, lighter weights" : "Strength A: heavy legs", blocks: [one(...A(light))] });
const strengthB = () => ({ type: "S", km: 0, title: "Strength B, light", text: "Strength B, light. No heavy legs this week", blocks: [one(...B(true))] });
const fast = (km, n, dist, j) => ({ type: "Q", km, title: `Fast repeats · ${n} × ${dist < 1 ? dist * 1000 + " m" : dist + " km"}`,
  text: `Fast repeats, about ${km} km. Jog 10 min to warm up. Then ${n} times: run ${dist < 1 ? dist * 1000 + " m" : dist + " km"} fast, jog ${j}. Jog 10 min to finish`,
  blocks: [one(jog(10)), rep(n, run(dist, "fast"), jogFor(j)), one(jog(10))] });
const racePace = (km, n, j) => ({ type: "Q", km, title: `Race pace practice · ${n} × 1 km`,
  text: `Race pace practice, about ${km} km. Jog 10 min to warm up. Then ${n} times: run 1 km at race pace, jog ${j}. Jog 10 min to finish`,
  blocks: [one(jog(10)), rep(n, run(1, "race"), jogFor(j)), one(jog(10))] });
const easyB = (km, light) => ({ type: "E", km, title: `${km} km easy + Strength B${light ? ", light" : ""}`, text: `${km} km easy. Then Strength B${light ? ", light" : ""}`, blocks: [one(run(km, "easy")), one(...B(light))] });
const lr1 = (a, b, c, mid, note = "") => ({ type: "M", km: a + b + c, title: `${a + b + c} km with ${b} km ${mid === "race" ? "at race pace" : "steady-hard"}`,
  text: `${a + b + c} km: ${a} km easy, ${b} km ${mid === "race" ? "at race pace" : "steady-hard"}, ${c} km easy${note}`, note: note.replace(/^\. /, ""),
  blocks: [one(run(a, "easy"), run(b, mid === "race" ? "race" : "steady"), run(c, "easy"))] });
const lr2 = (km, note = "") => ({ type: "L", km, title: `${km} km easy`, text: `${km} km easy${note}`, note: note.replace(/^\. /, ""), blocks: [one(run(km, "easy"))] });
const lr2f = (a, b) => ({ type: "L", km: a + b, title: `${a + b} km, fast finish`, text: `${a + b} km: ${a} km easy, then the last ${b} km at race pace`, blocks: [one(run(a, "easy"), run(b, "race"))] });
const R = { type: "R", km: 0, title: "Rest", text: "Rest. Some stretching if you like", blocks: [] };
const C = { type: "C", km: 0, title: "Cricket", text: "Cricket. No run", blocks: [] };
const CE = { type: "C", km: 0, title: "Cricket. Go easy", text: "Cricket. Go easy", blocks: [] };
const V = (title, km = 0, blocks = []) => ({ type: "V", km, title, text: title, blocks });

export function halfMarathon({ start = "2026-11-30", name = "Half Marathon", about = "" } = {}) {
  const days = [
    { type: "R", km: 0, title: "Plan starts tomorrow", text: "Plan starts tomorrow", blocks: [] },
    fast(5, 6, 0.4, "90 s"), easyB(5), lr1(3, 3, 2), R, lr2(10), C,
    strengthA(), fast(6, 5, 0.8, "2 min"), easyB(5), lr1(3, 4, 3), R, lr2(12), C,
    strengthA(), fast(6.5, 4, 1, "2 min"), easyB(6), lr1(3, 5, 3), R, lr2f(12, 3), C,
    strengthA(), fast(5, 6, 0.4, "90 s"), V("Optional: travel circuit", 0, [CIRC]), V("Optional: easy jog, 30–40 min", 5, [one(jogFor("30–40 min"))]), V("Rest"), V("Easy run, 45–60 min", 7, [one(jogFor("45–60 min"))]), V("Rest or a long walk"),
    V("Optional: travel circuit", 0, [CIRC]), V("Optional: easy jog, 30 min", 4, [one(jog(30))]), V("Travel day. Rest"), lr1(3, 4, 3, "steady", ". Ease back in"), R, lr2(14), C,
    strengthA(), fast(7.5, 5, 1, "2 min"), easyB(6), lr1(3, 6, 3), R, lr2(18, ". Your longest run. Practise your race-day drink and gel"), CE,
    strengthA(true), racePace(7, 5, "1 min"), easyB(6, true), lr1(3, 5, 2, "race"), R, lr2f(8, 6), CE,
    strengthB(), racePace(6, 4, "2 min"), { type: "E", km: 5, title: "5 km easy", text: "5 km easy", blocks: [one(run(5, "easy"))] },
    { type: "E", km: 4, title: "4 km easy + 4 short bursts", text: "4 km easy, then 4 short bursts: 20 s fast, walk back", blocks: [one(run(4, "easy")), rep(4, { act: "run", amt: "20 s", zone: "fast", s: 20 }, { act: "walk", amt: "back to start", zone: "any" })] },
    { type: "R", km: 0, title: "Rest", text: "Rest", blocks: [] },
    { type: "E", km: 2.5, title: "Shakeout jog", text: "Shakeout: 15–20 min very easy jog", blocks: [one(jogFor("15–20 min"))] },
    { type: "X", km: 21.1, title: "RACE DAY: 21.1 km", text: "RACE DAY: 21.1 km. First 3 km at 5:45 per km, then settle at 5:35–5:40.", note: "No cricket today!",
      blocks: [one({ act: "run", amt: "Km 1–3", zone: "hold", d: 3 }, { act: "run", amt: "Km 4–10", zone: "race", d: 7 }, { act: "run", amt: "Km 11–16", zone: "race", d: 6 }, { act: "run", amt: "Km 17–21.1", zone: "all", d: 5.1 })] },
  ];
  return {
    template: "half-marathon", name, start,
    event: { name: "Half marathon", date: addDays(start, days.length - 1), goal: "Under 2:00" },
    about,
    paces: { easy: "6:45–7:15", steady: "5:15–5:25", race: "5:35–5:40", fast: "4:50–5:00", hold: "5:45", all: "" },
    rules: [
      ["Running comes first", "Strength supports it"], ["Most running is easy", "Fast on Tue, long on Thu and Sat"],
      ["Consistency beats heroics", "Missed it? Skip it. Never double up"], ["Adjust, don't rewrite", "Nudge the next sessions from the logs"],
      ["Push, with brakes", "Pain or bad sleep means back off"],
    ],
    types: T, videos: {}, days,
  };
}

/* ---------- generic plans: paces worked out from a goal time ---------- */
// Riegel's formula estimates the time for another distance from one result.
const riegel = (t, d1, d2) => t * Math.pow(d2 / d1, 1.06);
const mss = (x) => { x = Math.round(x); return Math.floor(x / 60) + ":" + String(x % 60).padStart(2, "0"); };
const band = (p, lo, hi) => `${mss(p + lo)}–${mss(p + hi)}`;
export function pacesFromGoal(distKm, goalSecs) {
  const per = (d) => riegel(goalSecs, distKm, d) / d; // seconds per km at distance d
  return {
    easy: band(per(42.2) * 1.12, 0, 30),
    steady: band(per(15), -5, 5),
    race: band(goalSecs / distKm, -3, 3),
    fast: band(per(3), -5, 5),
  };
}
const lerp = (a, b, t) => Math.round((a + (b - a) * t) * 2) / 2;

// A Monday-to-Sunday week: rest, speed, easy + strength, steady or race pace, rest, long, easy. Race on the last Sunday.
function generic({ distKm, weeks, longStart, longPeak, easyKm, label, start, name, about, goalSecs }) {
  const days = [];
  for (let w = 0; w < weeks; w++) {
    const last = w === weeks - 1, taper = w === weeks - 2, t = Math.min(1, w / Math.max(1, weeks - 3));
    const easy = lerp(easyKm, easyKm + 2, t);
    const longKm = taper ? Math.round(longPeak * 0.6) : lerp(longStart, longPeak, t);
    const reps = w % 3 === 0 ? [6, 0.4, "90 s"] : w % 3 === 1 ? [5, 0.8, "2 min"] : [4, 1, "2 min"];
    const steadyKm = lerp(2, Math.min(8, Math.round(distKm * 0.4)), t);
    days.push({ type: "R", km: 0, title: w === 0 ? "Rest. Plan starts tomorrow" : "Rest", text: "Rest", blocks: [] });
    if (last) {
      days.push(racePace(4, 3, "2 min"));
      days.push({ type: "E", km: 4, title: "4 km easy", text: "4 km easy", blocks: [one(run(4, "easy"))] });
      days.push({ type: "E", km: 3, title: "3 km easy + 4 short bursts", text: "3 km easy, then 4 short bursts", blocks: [one(run(3, "easy")), rep(4, { act: "run", amt: "20 s", zone: "fast", s: 20 }, { act: "walk", amt: "back to start", zone: "any" })] });
      days.push({ type: "R", km: 0, title: "Rest", text: "Rest", blocks: [] });
      days.push({ type: "E", km: 2, title: "Shakeout jog", text: "Shakeout: 15 min very easy", blocks: [one(jog(15))] });
      days.push({ type: "X", km: distKm, title: `RACE DAY: ${label}`, text: `Race day: ${label}. Start a little slower than race pace, then settle in.`, note: "Trust the training.",
        blocks: [one({ act: "run", amt: `First ${Math.max(1, Math.round(distKm / 7))} km`, zone: "hold", d: Math.max(1, Math.round(distKm / 7)) }, { act: "run", amt: "Middle", zone: "race", d: distKm - Math.max(1, Math.round(distKm / 7)) - Math.min(3, Math.round(distKm / 5)) }, { act: "run", amt: `Last ${Math.min(3, Math.round(distKm / 5))} km`, zone: "all", d: Math.min(3, Math.round(distKm / 5)) })] });
      break;
    }
    const km = Math.round((reps[0] * reps[1] + 4) * 2) / 2;
    days.push(fast(km, reps[0], reps[1], reps[2]));
    days.push(easyB(easy, taper));
    days.push(w >= weeks - 4 ? racePace(Math.round(steadyKm + 4), Math.max(2, Math.round(steadyKm)), "1 min")
      : { type: "M", km: steadyKm + 3, title: `${steadyKm + 3} km with ${steadyKm} km steady-hard`, text: `${steadyKm + 3} km: 2 km easy, ${steadyKm} km steady-hard, 1 km easy`, blocks: [one(run(2, "easy"), run(steadyKm, "steady"), run(1, "easy"))] });
    days.push({ type: "R", km: 0, title: "Rest", text: "Rest", blocks: [] });
    days.push(lr2(longKm, w === weeks - 3 ? ". Your longest run. Practise your race-day drink" : ""));
    days.push(w % 2 ? strengthA(taper) : { type: "E", km: easyKm, title: `${easyKm} km easy (optional)`, text: `${easyKm} km easy, optional`, blocks: [one(run(easyKm, "easy"))] });
  }
  const paces = pacesFromGoal(distKm, goalSecs);
  return {
    template: `generic-${label}`, name, start,
    event: { name: label, date: addDays(start, days.length - 1), goal: goalSecs ? `${mss(goalSecs / 60)}`.replace(/^(\d+):(\d+)$/, (m, h, mm) => `${h}:${mm}`) : "" },
    about,
    paces: { ...paces, hold: band(goalSecs / distKm, 8, 12), all: "" },
    rules: [
      ["Most running is easy", "Easy days at a chatty pace"], ["One hard run at a time", "Never two hard days in a row"],
      ["Missed a run?", "Skip it. Never double up"], ["Pain or bad sleep", "Back off or rest"], ["Build slowly", "Long runs grow a little each week"],
    ],
    types: T, videos: {}, days,
  };
}
const hm = (s) => { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h}:${String(m).padStart(2, "0")}` : `${m} min`; };
export const fiveK = (o) => ({ ...generic({ distKm: 5, weeks: 8, longStart: 5, longPeak: 8, easyKm: 4, label: "5K", ...o }), event: { name: "5K", date: addDays(o.start, 8 * 7 - 1), goal: hm(o.goalSecs) } });
export const tenK = (o) => ({ ...generic({ distKm: 10, weeks: 8, longStart: 7, longPeak: 13, easyKm: 5, label: "10K", ...o }), event: { name: "10K", date: addDays(o.start, 8 * 7 - 1), goal: hm(o.goalSecs) } });
export const halfGeneric = (o) => ({ ...generic({ distKm: 21.1, weeks: 12, longStart: 10, longPeak: 19, easyKm: 6, label: "Half marathon", ...o }), event: { name: "Half marathon", date: addDays(o.start, 12 * 7 - 1), goal: hm(o.goalSecs) } });

export const TEMPLATES = [
  { id: "5k", name: "5K · 8 weeks", make: fiveK, goal: "30:00" },
  { id: "10k", name: "10K · 8 weeks", make: tenK, goal: "1:00:00" },
  { id: "half", name: "Half marathon · 12 weeks", make: halfGeneric, goal: "2:00:00" },
  { id: "half-marathon", name: "Half marathon · 8 weeks · Arun's plan (sub-2:00)", make: halfMarathon },
];

export const ARUN_ABOUT = "41 years old. Finished a Hyrox men's doubles in 1:38. First half marathon, goal under 2:00.";

export function addDays(isoDate, n) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const t = new Date(y, m - 1, d + n);
  return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
}
