import { test } from "node:test";
import assert from "node:assert/strict";
import { PLAN, RACE_DAY, iso, idx, planFor } from "../src/plan.js";
import { coachText } from "../src/coachText.js";
import { simplify } from "../api/sync.js";

test("plan runs from 30 Nov 2026 to race day 24 Jan 2027", () => {
  assert.equal(iso(0), "2026-11-30");
  assert.equal(iso(RACE_DAY), "2027-01-24");
  assert.equal(PLAN.length, RACE_DAY + 1);
  assert.equal(idx("2027-01-24"), RACE_DAY);
  assert.equal(planFor(RACE_DAY).type, "X");
});

test("timed jog steps carry seconds", () => {
  const steps = planFor(1).steps;
  assert.equal(steps[0].s, 600);
  assert.equal(steps.find((s) => s.t === "Jog 90 s").s, 90);
});

test("coach text includes logs, pace and steps", () => {
  const logs = { "2026-12-01": { done: true, km: "5", time: "33:00", hr: "118", effort: 10, notes: "Twisted my ankle", steps: [{ t: "Jog 10 min to warm up", d: 0, secs: 120 }] } };
  const t = coachText(logs, {}, new Date(2026, 11, 2, 9));
  assert.match(t, /2026-12-01/);
  assert.match(t, /avg pace: 6:36\/km/);
  assert.match(t, /Twisted my ankle/);
  assert.match(t, /TODAY/);
});

test("intervals.icu activity is simplified", () => {
  const a = simplify({ id: "i1", start_date_local: "2026-12-02T07:10:00", type: "Run", distance: 5230, moving_time: 1900, average_heartrate: 141.4, name: "Morning run" });
  assert.deepEqual(a, { id: "i1", date: "2026-12-02", name: "Morning run", sport: "Run", km: 5.23, secs: 1900, hr: 141.4 });
});
