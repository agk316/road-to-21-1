// Progress charts as plain SVG. Colors come from CSS tokens (--c-plan, --c-log).
import { dates, dayOf, effSlot } from "./plan.js";
import { esc, fmtP, secs } from "./util.js";

const W = 340, H = 180, PL = 36, PR = 8, PT = 12, PB = 26;

export function progressData(P, logs) {
  const D = dates(P);
  const T = Math.max(1, Math.min(D.last, D.today()));
  const weeks = [];
  for (let w = 0; w < D.weeks; w++) {
    let plan = 0, done = 0;
    for (let i = Math.max(1, w * 7); i < w * 7 + 7 && i <= D.last; i++) {
      plan += +dayOf(P, effSlot(i, logs, D)).km || 0;
      const l = logs[D.iso(i)];
      if (l && l.done) done += parseFloat(l.km) || 0;
    }
    weeks.push({ w: w + 1, plan: Math.round(plan * 10) / 10, done: Math.round(done * 10) / 10, past: w * 7 <= T });
  }
  const runs = [];
  for (let i = 1; i <= D.last; i++) {
    const l = logs[D.iso(i)];
    if (!l || !l.done) continue;
    const km = parseFloat(l.km), s = secs(l.time), hr = parseFloat(l.hr);
    const p = dayOf(P, effSlot(i, logs, D));
    // Skip impossible paces (e.g. a workout stopped early): keep 3:00 to 15:00 per km.
    if (km > 0 && s > 0 && s / km >= 180 && s / km <= 900) runs.push({ i, date: D.nice(i), km, pace: s / km, hr: hr > 0 ? hr : null, type: p.type });
  }
  let km = 0, n = 0;
  for (const wk of weeks) km += wk.done;
  for (const l of Object.values(logs)) if (l && l.done) n++;
  return { weeks, runs, totalKm: Math.round(km * 10) / 10, sessions: n, last: D.last };
}

function axis(yMax, fmt, ticks = 4) {
  let g = "";
  for (let t = 0; t <= ticks; t++) {
    const v = (yMax * t) / ticks, y = PT + (H - PT - PB) * (1 - t / ticks);
    g += `<line x1="${PL}" x2="${W - PR}" y1="${y}" y2="${y}" class="grid"/><text x="${PL - 6}" y="${y + 4}" class="tick" text-anchor="end">${fmt(v)}</text>`;
  }
  return g;
}

export function weeklyChart(weeks) {
  const max = Math.max(10, ...weeks.map((w) => Math.max(w.plan, w.done)));
  const yMax = Math.ceil(max / 20) * 20;
  const cw = (W - PL - PR) / weeks.length, bw = Math.min(14, (cw - 8) / 2);
  const y = (v) => PT + (H - PT - PB) * (1 - v / yMax);
  let bars = "";
  weeks.forEach((w, k) => {
    const x0 = PL + cw * k + cw / 2 - bw - 1;
    const bar = (x, v, cls) => {
      if (!v) return "";
      const top = y(v), h = y(0) - top, r = Math.min(4, h);
      return `<path class="${cls}" d="M${x},${y(0)} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${y(0)} Z"/>`;
    };
    bars += `<g class="hit" data-tip="Week ${w.w}: planned ${w.plan} km, logged ${w.done} km">${bar(x0, w.plan, "plan")}${bar(x0 + bw + 2, w.done, "log")}
      <rect x="${PL + cw * k}" y="${PT}" width="${cw}" height="${H - PT - PB}" fill="transparent"/>
      <text x="${PL + cw * k + cw / 2}" y="${H - 8}" class="tick" text-anchor="middle">W${w.w}</text></g>`;
  });
  return `<figure class="chart"><figcaption><b>Weekly km</b><span class="legend"><i class="sw plan"></i>Planned <i class="sw log"></i>Logged</span></figcaption>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Weekly kilometres, planned and logged">${axis(yMax, (v) => Math.round(v))}${bars}</svg><div class="tip" hidden></div></figure>`;
}

export function lineChart({ title, label, points, get, fmt, cls, band, invert, last }) {
  const pts = points.filter((p) => get(p) != null);
  if (pts.length < 1) return `<figure class="chart"><figcaption><b>${title}</b></figcaption><p class="mute">No data yet. Log a few runs with ${label}.</p></figure>`;
  const vals = pts.map(get).concat(band ? band : []);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  // Round steps (like 0:15 or 5 bpm) so the axis reads cleanly.
  const span = Math.max(hi - lo, 1), step = [1, 2, 5, 10, 15, 20, 30, 60, 120, 300].find((s) => span / s <= 4) || 600;
  lo = Math.floor((lo - step * 0.3) / step) * step; hi = Math.ceil((hi + step * 0.3) / step) * step;
  const x = (i) => PL + ((W - PL - PR) * (i - 1)) / Math.max(1, last - 1);
  // invert: faster pace (smaller number) is drawn higher.
  const y = (v) => PT + (H - PT - PB) * (invert ? (v - lo) / (hi - lo) : 1 - (v - lo) / (hi - lo));
  let grid = "";
  for (let v = lo; v <= hi + 1e-9; v += step) {
    const yy = y(v);
    grid += `<line x1="${PL}" x2="${W - PR}" y1="${yy}" y2="${yy}" class="grid"/><text x="${PL - 6}" y="${yy + 4}" class="tick" text-anchor="end">${fmt(v)}</text>`;
  }
  for (let w = 0; w < Math.ceil((last + 1) / 7); w++) grid += `<text x="${x(Math.max(1, w * 7 + 3))}" y="${H - 8}" class="tick" text-anchor="middle">W${w + 1}</text>`;
  const bandR = band ? `<rect class="band" x="${PL}" width="${W - PL - PR}" y="${Math.min(y(band[0]), y(band[1]))}" height="${Math.abs(y(band[0]) - y(band[1]))}"/>` : "";
  const path = pts.map((p, k) => (k ? "L" : "M") + x(p.i).toFixed(1) + "," + y(get(p)).toFixed(1)).join(" ");
  const dots = pts.map((p) => `<g class="hit" data-tip="${esc(p.date)}: ${fmt(get(p))}${label === "pace" ? "/km" : " bpm"} · ${p.km} km"><circle class="${cls}" cx="${x(p.i)}" cy="${y(get(p))}" r="4"/><circle cx="${x(p.i)}" cy="${y(get(p))}" r="12" fill="transparent"/></g>`).join("");
  return `<figure class="chart"><figcaption><b>${title}</b>${band ? `<span class="legend"><i class="sw band"></i>Race pace</span>` : ""}</figcaption>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">${grid}${bandR}<path class="line ${cls}" d="${path}"/>${dots}</svg><div class="tip" hidden></div></figure>`;
}

const paceBand = (p) => { const m = /(\d+):(\d+)\D+(\d+):(\d+)/.exec(p || ""); return m ? [+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]] : null; };
export function chartsView(P, logs) {
  const d = progressData(P, logs);
  const rows = d.runs.map((r) => `<tr><td>${esc(r.date)}</td><td>${r.km}</td><td>${fmtP(r.pace)}</td><td>${r.hr ?? "–"}</td></tr>`).join("");
  return `<div class="tiles"><div class="tile"><span>Km logged</span><b>${d.totalKm}</b></div><div class="tile"><span>Sessions done</span><b>${d.sessions}</b></div></div>
  ${weeklyChart(d.weeks)}
  ${lineChart({ title: "Pace per run (min/km, faster is higher)", label: "pace", points: d.runs, get: (p) => p.pace, fmt: fmtP, cls: "log", band: paceBand(P.paces && P.paces.race), invert: true, last: d.last })}
  ${lineChart({ title: "Average heart rate (bpm)", label: "heart rate", points: d.runs, get: (p) => p.hr, fmt: (v) => Math.round(v), cls: "plan", last: d.last })}
  <details class="card"><summary>Show as a table</summary><table class="tbl"><thead><tr><th>Day</th><th>Km</th><th>Pace</th><th>HR</th></tr></thead><tbody>${rows || '<tr><td colspan="4">No runs yet</td></tr>'}</tbody></table></details>`;
}

// Tooltips: tap or hover a bar/dot.
export function bindTips(root) {
  root.querySelectorAll(".chart").forEach((fig) => {
    const tip = fig.querySelector(".tip");
    if (!tip) return;
    const show = (g, ev) => {
      tip.textContent = g.dataset.tip;
      tip.hidden = false;
      const r = fig.getBoundingClientRect();
      const x = Math.min(r.width - 10, Math.max(10, ev.clientX - r.left));
      tip.style.left = x + "px";
      tip.style.top = Math.max(0, ev.clientY - r.top - 44) + "px";
      fig.querySelectorAll(".hit").forEach((h) => h.classList.toggle("on", h === g));
    };
    fig.querySelectorAll(".hit").forEach((g) => { g.addEventListener("pointerenter", (e) => show(g, e)); g.addEventListener("click", (e) => show(g, e)); });
    fig.addEventListener("pointerleave", () => { tip.hidden = true; fig.querySelectorAll(".hit.on").forEach((h) => h.classList.remove("on")); });
  });
}
