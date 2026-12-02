import { test } from "node:test";
import assert from "node:assert/strict";
import { halfMarathon } from "../src/templates.js";
import { dates, flatten, dayOf } from "../src/plan.js";
import { coachText } from "../src/coachText.js";
import { simplify } from "../api/sync.js";
import { videoId } from "../src/exercises.js";

const P = halfMarathon({ start: "2026-11-30", about: "Test runner" });
const D = dates(P);

test("half marathon runs 30 Nov 2026 to race day 24 Jan 2027", () => {
  assert.equal(D.iso(0), "2026-11-30");
  assert.equal(D.iso(D.last), "2027-01-24");
  assert.equal(P.event.date, "2027-01-24");
  assert.equal(dayOf(P, D.last).type, "X");
  assert.equal(D.weeks, 8);
});

test("speed run is warm-up, 6 repeats of 400 m fast + 90 s jog, cool-down", () => {
  const d = dayOf(P, 1);
  assert.equal(d.blocks.length, 3);
  assert.equal(d.blocks[1].reps, 6);
  assert.deepEqual(d.blocks[1].steps.map((s) => [s.act, s.amt, s.zone]), [["run", "400 m", "fast"], ["jog", "90 s", "easy"]]);
  const steps = flatten(P, d);
  assert.equal(steps.length, 1 + 12 + 1);
  assert.equal(steps[0].s, 600);
  assert.match(steps[1].t, /^Round 1 of 6\. Run 400 m, fast, 4:50–5:00 per km$/);
  assert.equal(steps[2].s, 90);
});

test("coach text includes logs, pace and steps", () => {
  const logs = { "2026-12-01": { done: true, km: "5", time: "33:00", hr: "118", effort: 10, notes: "Twisted my ankle", steps: [{ t: "Jog 10 min", d: 0, secs: 120 }] } };
  const t = coachText({ ...P, name: "Half Marathon" }, logs, new Date(2026, 11, 2, 9));
  assert.match(t, /# Half Marathon/);
  assert.match(t, /avg pace: 6:36\/km/);
  assert.match(t, /Twisted my ankle/);
  assert.match(t, /Test runner/);
  assert.match(t, /TODAY/);
});

test("intervals.icu activity is simplified", () => {
  const a = simplify({ id: "i1", start_date_local: "2026-12-02T07:10:00", type: "Run", distance: 5230, moving_time: 1900, average_heartrate: 141.4, name: "Morning run" });
  assert.deepEqual(a, { id: "i1", date: "2026-12-02", name: "Morning run", sport: "Run", km: 5.23, secs: 1900, hr: 141.4 });
});

test("video ids come from links or bare ids", () => {
  assert.equal(videoId("https://www.youtube.com/watch?v=KN5vN3JskqI"), "KN5vN3JskqI");
  assert.equal(videoId("https://youtu.be/KN5vN3JskqI"), "KN5vN3JskqI");
  assert.equal(videoId("KN5vN3JskqI"), "KN5vN3JskqI");
  assert.equal(videoId("nope"), "");
});

import { TEMPLATES, pacesFromGoal } from "../src/templates.js";
test("generic plans end on a Sunday race, with paces from the goal", () => {
  for (const t of TEMPLATES.filter((x) => x.goal)) {
    const p = t.make({ start: "2026-12-07", name: "x", about: "", goalSecs: 3600 });
    const d = dates(p);
    assert.equal(d.dow(d.last), "Sun", t.id);
    assert.equal(dayOf(p, d.last).type, "X", t.id);
    for (let i = 0; i <= d.last; i++) for (const s of flatten(p, dayOf(p, i))) assert.ok(s.t && !/NaN|undefined/.test(s.t), `${t.id} day ${i}: ${s.t}`);
  }
  assert.equal(pacesFromGoal(5, 1500).race, "4:57–5:03");
});

test("coach review compares a session with its plan and earlier ones", () => {
  const logs = {
    "2026-12-01": { done: true, km: "5", time: "33:00", hr: "130", effort: 4 },
    "2026-12-02": { done: true, km: "6", time: "39:00", hr: "140", effort: 6, notes: "Legs heavy" },
  };
  const t = coachText({ ...P, name: "Half Marathon" }, logs, new Date(2026, 11, 2, 9), "2026-12-02");
  assert.match(t, /## Session to review: 2026-12-02/);
  assert.match(t, /Actual: 6 km/);
  assert.match(t, /Notes: Legs heavy/);
  assert.match(t, /Last 7 days before it: 2026-12-01/);
  assert.match(t, /## Week by week/);
  assert.ok(t.indexOf("Session to review") < t.indexOf("## Athlete"));
});
