import "./style.css";
import { dates, dayOf, effSlot, typeOf, zoneLabel, flatten, DN } from "./plan.js";
import { TEMPLATES, ZONES, ARUN_ABOUT } from "./templates.js";
import { EXERCISES, exerciseFor, videoId } from "./exercises.js";
import { $, esc, secs, fmtP, hms, pref } from "./util.js";
import { store } from "./store.js";
import { voice } from "./voice.js";
import { chartsView, bindTips } from "./charts.js";
import { coachText } from "./coachText.js";

/* ---------- state ---------- */
let P = null, D = null, TODAY = 1;
let page = "today", moreTab = "plans", planTab = "week", authMode = "in";
let stopDictate = null, logOpen = false, optsOpen = false;
let sel = 1, wk = 0, flash = "", resetArm = false, tick = null, delArm = "";
let speakOn = pref("r211speak"), autoNext = localStorage.getItem("r211auto") !== "0";
let run = null, hands = false, warned = -1, lastCur = -1;
const coachBusy = {};
try { run = JSON.parse(localStorage.getItem("r211run") || "null"); } catch (e) {}
const keepRun = () => { try { run ? localStorage.setItem("r211run", JSON.stringify(run)) : localStorage.removeItem("r211run"); } catch (e) {} };

const L = () => store.logs;
const eff = (i) => effSlot(i, L(), D);
const day = (i) => dayOf(P, i);
const stepsFor = (i) => flatten(P, day(eff(i)));
const pill = (t) => { const [n, c] = typeOf(P, t); return `<span class="pill" style="background:${c}">${esc(n)}</span>`; };
const say = (t, force) => { if (speakOn || hands || force) voice.say(t); };
const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
const now0 = () => { const n = new Date(); n.setHours(0, 0, 0, 0); return n; };

const ACCENTS = { red: "#d8232a", blue: "#1e4bd8", green: "#1f7a4a", purple: "#6d3fc4", orange: "#c2410c" };
function applyProfile() {
  const pr = store.profile();
  voice.rate = +pr.voiceRate || 1; voice.voiceName = pr.voiceName || "";
  const c = ACCENTS[pr.accent] || "";
  document.documentElement.style.setProperty("--red", c || "");
  if (!c) document.documentElement.style.removeProperty("--red");
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = c || ACCENTS.red;
}
function greeting() {
  const n = store.profile().name; if (!n) return "";
  const h = new Date().getHours();
  return `${h < 12 ? "Morning" : h < 18 ? "Afternoon" : "Evening"}, ${esc(n)}`;
}

function setPlan() {
  P = store.plan;
  if (!P) return;
  D = dates(P);
  TODAY = Math.max(1, Math.min(D.last, D.today()));
  if (run && run.plan !== P.id) { run = null; keepRun(); }
  sel = run ? D.idx(run.date) : TODAY;
  wk = Math.floor(sel / 7);
}

function header() {
  const h = $("hdr");
  if (!P) { h.innerHTML = `<h1>Running Coach</h1>`; return; }
  const d = Math.round((D.dt(D.last) - now0()) / 864e5);
  const big = d > 0 ? d : d === 0 ? "Today" : "Done", cap = d > 1 ? "days to go" : d === 1 ? "day to go" : d === 0 ? "Go get it" : "well run";
  h.innerHTML = `<h1>${esc(P.name)}</h1><div class="dd"><b>${big}</b><span>${cap}</span></div>`;
}

/* ---------- workout blocks (symbolic) ---------- */
const ACT = { jog: "Jog", run: "Run", walk: "Walk", rest: "Rest" };
function stepRow(st, extra = "") {
  if (st.act === "ex") {
    const e = exerciseFor(st.ex, P);
    return `<div class="srow ex"${extra}><span class="act">💪</span><b>${esc(e.name)}</b><span class="zn">${esc(st.amt)}</span>${e.video ? `<button class="vbtn" data-vid="${e.video}" data-vname="${esc(e.name)}" aria-label="Watch ${esc(e.name)} demo">▶</button>` : ""}</div>`;
  }
  return `<div class="srow z-${esc(st.zone || "any")}"${extra}><span class="act">${ACT[st.act] || esc(st.act)}</span><b>${esc(st.amt)}</b><span class="zn">${esc(zoneLabel(P, st.zone))}</span></div>`;
}
function blocksView(d) {
  if (!d.blocks || !d.blocks.length) return "";
  return `<div class="blocks">${d.blocks.map((b) => b.reps > 1
    ? `<div class="blk rep"><div class="rx">${b.reps}×</div><div class="rows">${b.steps.map((s) => stepRow(s)).join("")}</div></div>`
    : `<div class="blk">${b.steps.map((s) => stepRow(s)).join("")}</div>`).join("")}</div><div id="vbox"></div>`;
}
function videoEmbed(id, name) {
  return `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1" title="${esc(name)} demo" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe>
  <div class="row sp"><span class="mute">${esc(name)}</span><span><a class="lnk" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener">Open on YouTube ↗</a> <button class="xbtn" id="vclose">Close</button></span></div></div>`;
}
function bindVideos() {
  document.querySelectorAll("[data-vid]").forEach((b) => (b.onclick = (e) => {
    e.stopPropagation();
    const box = b.closest(".vthumb") ? b.closest(".vthumb") : $("vbox");
    if (!box) return;
    box.innerHTML = videoEmbed(b.dataset.vid, b.dataset.vname);
    const c = $("vclose"); if (c) c.onclick = () => { box.innerHTML = box.classList.contains("vthumb") ? thumbInner(b.dataset.vid, b.dataset.vname) : ""; bindVideos(); };
    box.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }));
}
const thumbInner = (id, name) => `<button class="thumb" data-vid="${id}" data-vname="${esc(name)}"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy"><span>▶ ${esc(name)}</span></button>`;

/* ---------- guided workout ---------- */
const stepStart = () => (run.marks.length ? run.marks[run.marks.length - 1] : run.start);
function announce() {
  if (!run) return;
  const st = stepsFor(D.idx(run.date)), c = run.marks.length;
  if (st[c]) { say(st[c].t); voice.setTitle(st[c].t); }
}
function doDone() {
  if (!run) return;
  const st = stepsFor(D.idx(run.date));
  run.marks.push(Date.now()); warned = -1; keepRun();
  if (run.marks.length >= st.length) finish(st); else { render(); announce(); }
}
function doUndo() { if (!run || !run.marks.length) return; run.marks.pop(); warned = -1; keepRun(); render(); announce(); }
function sayStatus() {
  if (!run) return;
  const st = stepsFor(D.idx(run.date)), c = run.marks.length, n = Date.now();
  const onS = Math.round((n - stepStart()) / 1000), tot = Math.round((n - run.start) / 1000);
  const m = (s) => (Math.floor(s / 60) ? Math.floor(s / 60) + " minutes " : "") + (s % 60) + " seconds";
  say(`${m(onS)} on this step. Total ${m(tot)}. ${st.length - c - 1} steps after this one.`, true);
}
voice.onCommand = (cmd) => {
  if (!run) return;
  if (cmd === "next") doDone();
  else if (cmd === "back") doUndo();
  else if (cmd === "repeat") announce();
  else if (cmd === "status") sayStatus();
  else if (cmd === "finish") finish(stepsFor(D.idx(run.date)));
};
function setHands(v) {
  hands = v; voice.keepAwake(v); voice.earbuds(v);
  if (v) { voice.startListening(); announce(); } else voice.stopListening();
  lastCur = -1; render();
}
function guideList(steps, cur) {
  return steps.map((st, n) => {
    const done = n < cur, split = done ? (run.marks[n] - (n ? run.marks[n - 1] : run.start)) / 1000 : 0;
    const round = st.reps > 1 ? `<span class="rnd">${st.r}/${st.reps}</span>` : "";
    const meta = done ? `<span class="spl">${hms(split)}${st.d ? " · " + fmtP(split / st.d) + "/km" : ""}</span>` : "";
    return `<li class="g ${done ? "done" : n === cur ? "cur" : ""}" data-n="${n}">${round}${stepRow(st)}${meta}</li>`;
  }).join("");
}
function viewGuide(dark) {
  const i = D.idx(run.date), steps = stepsFor(i), cur = run.marks.length, p = steps[cur] || {};
  const vid = p.act === "ex" ? exerciseFor(p.ex, P) : null;
  return `<div class="gwrap ${dark ? "pocket" : ""}">
  <div class="gtop">
    <div class="prog"><i style="width:${(cur / steps.length) * 100}%"></i></div>
    <div class="row sp"><span class="mute2">${esc(D.nice(i))}</span><span class="mute2" id="gTot"></span></div>
    <div class="gtime" id="gNow">0:00</div>
    ${p.s ? `<div class="mute2">Counting down${autoNext ? " · moves on by itself" : ""}</div>` : ""}
    ${vid && vid.video && !dark ? `<button class="vbtn wide" data-vid="${vid.video}" data-vname="${esc(vid.name)}">▶ Watch ${esc(vid.name)}</button>` : ""}
    <div id="vbox"></div>
  </div>
  <ol class="glist" id="glist">${guideList(steps, cur)}</ol>
  ${dark ? `<div class="gbot"><div class="mic ${voice.canListen ? "" : "off"}">${voice.canListen ? "🎙 Say “next”, “back”, “repeat” or “time” · earbud button = next" : "Voice isn't available in this browser. Use your earbud button."}</div>
    <button id="unlock" class="unlock">Hold 2 seconds to unlock</button></div>`
    : `<div class="gbot"><div class="row"><button id="gUndo" style="flex:1"${cur ? "" : " disabled"}>Undo</button><button id="gHands" class="dark" style="flex:2">Hands-free 🎧</button><button id="gStop" style="flex:1">Stop</button></div>
    <button class="p xl" id="gDone">${cur === steps.length - 1 ? "Finish workout ✓" : "Done ✓"}</button></div>`}
  </div>`;
}

/* ---------- pages ---------- */
function viewToday() {
  const k = D.iso(sel), p = day(eff(sel)), l = L()[k] || {}, steps = stepsFor(sel), w = Math.floor(sel / 7), cur = eff(sel);
  const doneSlots = new Set();
  for (let i = w * 7; i < w * 7 + 7; i++) { if (i < 1 || i === sel || i > D.last) continue; const x = L()[D.iso(i)]; if (x && x.done) doneSlots.add(eff(i)); }
  const opts = Array.from({ length: 7 }, (_, j) => {
    const i = w * 7 + j; if (i < 1 || i > D.last) return "";
    const q = day(i), off = doneSlots.has(i) && i !== cur;
    return `<option value="${i}"${i === cur ? " selected" : ""}${off ? " disabled" : ""}>${D.dow(i)}'s plan: ${esc(typeOf(P, q.type)[0])}${q.km ? " · " + q.km + " km" : ""}${off ? " (done)" : ""}</option>`;
  }).join("");
  const g = sel === TODAY ? greeting() : "";
  const done = !!l.done, future = D.dt(sel) > now0();
  const open = logOpen || (!done && !steps.length && p.type !== "R" && !future);
  const top = `${g ? `<p class="greet">${g}. ${done ? "Today's session is done." : p.type === "R" ? "Rest day today." : "Here's today's session."}</p>` : ""}
  <div class="row sp"><button id="prev" aria-label="Previous day" class="sq">‹</button><div style="text-align:center"><b>${esc(D.nice(sel))}</b><div class="mute">Week ${w + 1} of ${D.weeks}</div></div><button id="next" aria-label="Next day" class="sq">›</button></div>
  <div class="row sp">${pill(p.type)}${sel !== TODAY ? '<button id="today" class="sm">Back to today</button>' : ""}</div>
  <p class="title">${esc(p.title)}</p>`;
  const options = `<details class="opts" id="opts"${optsOpen ? " open" : ""}><summary>Options: swap day, read aloud${L()[k] ? ", reset" : ""}</summary>
    <label>Swap with another day this week<select id="pick">${opts}</select></label>
    ${steps.length ? `<button class="row-btn" id="tSpeak" aria-pressed="${speakOn}">Read steps aloud during the workout: ${speakOn ? "On" : "Off"}</button>` : ""}
    ${L()[k] ? `<button id="reset" class="row-btn"${resetArm ? ' style="border-color:var(--red);color:var(--red)"' : ""}>${resetArm ? "Tap again to clear this day" : "Reset this day"}</button>` : ""}
  </details>`;
  if (done) {
    // After the session: result first, then the coach, then the plan for reference.
    return `${top}${resultCard(l)}${feedbackCard(k)}
    <details class="card logbox"${open ? " open" : ""} id="logbox"><summary>Edit your log</summary>${logForm(k, l)}</details>
    ${p.note || steps.length ? `<details class="card"><summary>The plan for this session</summary>${p.note ? `<p class="mute">${esc(p.note)}</p>` : ""}${blocksView(p)}</details>` : ""}
    ${steps.length ? `<button id="gStart">Do it again ▶</button>` : ""}
    ${flash && !open ? `<p class="mute" style="margin:0">${esc(flash)}</p>` : ""}${options}`;
  }
  return `${top}
  ${p.note ? `<p class="mute" style="margin:0">${esc(p.note)}</p>` : ""}
  ${steps.length && !future ? `<button class="p xl" id="gStart">Start workout ▶</button>` : ""}
  ${blocksView(p)}
  ${feedbackCard(k)}
  ${p.type === "R" && !open ? "" : future ? `<p class="mute" style="margin:0">You can start or log this on the day.</p>` : `<details class="card logbox"${open ? " open" : ""} id="logbox"><summary>${steps.length ? "Did it without the guide? Log it here" : "Log this session"}</summary>${logForm(k, l)}</details>`}
  ${flash && !open ? `<p class="mute" style="margin:0">${esc(flash)}</p>` : ""}${options}`;
}
function resultCard(l) {
  const s = secs(l.time), km = parseFloat(l.km), st = Array.isArray(l.steps) ? l.steps : [];
  const tile = (a, b) => (b ? `<div><span>${a}</span><b>${esc(b)}</b></div>` : "");
  return `<div class="card res"><div class="row sp"><b>Done ✓</b>${l.source === "watch" ? '<span class="mute">from watch</span>' : ""}</div>
    <div class="rtiles">${tile("Km", l.km)}${tile("Time", l.time)}${tile("Pace /km", km > 0 && s > 0 ? fmtP(s / km) : "")}${tile("HR", l.hr)}${tile("Effort", l.effort ? l.effort + "/10" : "")}</div>
    ${l.notes ? `<p class="rnote">“${esc(l.notes)}”</p>` : ""}
    ${st.length ? `<details><summary>Splits (${st.length} steps)</summary>${st.map((x) => `<div class="split"><span>${esc(x.t)}</span><span>${hms(x.secs)}${x.d ? " · " + fmtP(x.secs / x.d) + "/km" : ""}</span></div>`).join("")}<p class="mute" style="margin:6px 0 0">Total ${hms(st.reduce((a, b) => a + b.secs, 0))}</p></details>` : ""}</div>`;
}
function viewWeek() {
  let pk = 0, lk = 0;
  const rows = Array.from({ length: 7 }, (_, j) => {
    const i = wk * 7 + j; if (i < 1 || i > D.last) return "";
    const e = eff(i), p = day(e), l = L()[D.iso(i)];
    pk += +p.km || 0; if (l && l.done) lk += parseFloat(l.km) || 0;
    return `<button class="wrow${i === sel ? " sel" : ""}${l && l.done ? " done" : ""}" data-i="${i}"><b>${D.dow(i)} ${D.dt(i).getDate()}</b><span class="s">${pill(p.type)} ${p.km ? p.km + " km" : ""}${e !== i ? " · swapped" : ""}</span><span>${l && l.done ? "✓" : ""}</span></button>`;
  }).join("");
  return `<div class="row sp"><button id="wPrev" class="sq"${wk ? "" : " disabled"}>‹</button><div style="text-align:center"><b>Week ${wk + 1} of ${D.weeks}</b><div class="mute">${esc(D.nice(Math.max(1, wk * 7)))} – ${esc(D.nice(Math.min(D.last, wk * 7 + 6)))}</div></div><button id="wNext" class="sq"${wk < D.weeks - 1 ? "" : " disabled"}>›</button></div>
  <div class="list">${rows}</div><p class="mute push" style="margin:0">Planned ${Math.round(pk * 10) / 10} km · Logged ${Math.round(lk * 10) / 10} km. Tap a day to open it.</p>`;
}
// The whole plan, week by week, so you can study it.
function phaseOf(w, kms) {
  const peak = kms.indexOf(Math.max(...kms));
  if (w === kms.length - 1) return ["Race week", "Short and sharp. Arrive fresh."];
  if (w > peak) return ["Taper", "Less running so your legs recover before the race."];
  if (w === peak) return ["Peak", "Your biggest week. The long run is at its longest."];
  if (w === 0) return ["Start", "Settle in. Easy paces matter more than speed."];
  return ["Build", "Distance goes up a little each week."];
}
function viewWhole() {
  const kms = [], rows = [];
  for (let w = 0; w < D.weeks; w++) {
    let km = 0; const ds = [];
    for (let j = 0; j < 7; j++) { const i = w * 7 + j; if (i < 1 || i > D.last) continue; const p = day(eff(i)); km += +p.km || 0; ds.push(i); }
    kms.push(Math.round(km * 10) / 10); rows.push(ds);
  }
  const max = Math.max(...kms, 1), cw = Math.floor(TODAY / 7);
  let total = 0, runs = 0; kms.forEach((k) => (total += k));
  for (let i = 1; i <= D.last; i++) if (day(i).type !== "R") runs++;
  const head = `<div class="card"><b>${esc(P.event?.name || P.name)}${P.event?.goal ? ` · goal ${esc(P.event.goal)}` : ""}</b>
    <p class="mute" style="margin:6px 0 0">${D.weeks} weeks · ${esc(D.nice(1))} to ${esc(D.nice(D.last))} · ${Math.round(total)} km over ${runs} sessions. Tap a day to open it.</p></div>`;
  return head + rows.map((ds, w) => {
    const [ph, why] = phaseOf(w, kms);
    let done = 0, due = 0;
    const items = ds.map((i) => {
      const p = day(eff(i)), l = L()[D.iso(i)];
      if (p.type !== "R") due++; if (l && l.done) done++;
      return `<button class="wday${i === TODAY ? " now" : ""}${l && l.done ? " done" : ""}" data-i="${i}"><span class="d">${D.dow(i)}</span>${pill(p.type)}<span class="t">${esc(p.title || "")}</span><span class="k">${p.km ? p.km + " km" : ""}${l && l.done ? " ✓" : ""}</span></button>`;
    }).join("");
    return `<details class="card wk${w === cw ? " cur" : ""}"${w === cw ? " open" : ""}><summary><div class="wh"><b>Week ${w + 1}</b><span class="ph">${ph}</span><span class="mute">${kms[w]} km${done ? ` · ${done}/${due} done` : ""}</span></div><div class="kbar"><i style="width:${(kms[w] / max) * 100}%"></i></div></summary>
      <p class="mute" style="margin:8px 0">${why}</p><div class="wdays">${items}</div></details>`;
  }).join("");
}
function viewPlanPage() {
  const tabs = `<div class="seg">${[["week", "This week"], ["all", "Whole plan"], ["paces", "Paces"], ["how", "Rules"]].map(([a, b]) => `<button data-pt="${a}" aria-pressed="${planTab === a}">${b}</button>`).join("")}</div>`;
  let b;
  if (planTab === "all") b = viewWhole();
  else if (planTab === "paces") b = `<div class="kt">${Object.entries(P.paces || {}).filter(([z, p]) => p && ZONES[z]).map(([z, p]) => `<div><span>${ZONES[z]}</span><span>${esc(p)} per km</span></div>`).join("")}</div>${P.event?.goal ? `<p class="mute" style="margin:0">Goal: ${esc(P.event.goal)}.</p>` : ""}`;
  else if (planTab === "how") b = `<div class="kt">${(P.rules || []).map((x) => `<div><b style="font-weight:600">${esc(x[0])}</b><span style="text-align:right">${esc(x[1])}</span></div>`).join("")}</div>`;
  else b = viewWeek();
  return tabs + b;
}
function feedbackCard(k) {
  const l = L()[k] || {};
  if (coachBusy[k]) return `<div class="fb"><b>Coach</b>\nReading your workout…</div>`;
  if (l.feedback) return `<div class="fb"><b>Coach</b>\n${esc(l.feedback)}</div>`;
  if (l.coachError) return `<div class="fb"><b>Coach</b>\n${esc(l.coachError)}\n<button class="btn" data-retry="${k}">Try again</button></div>`;
  return "";
}
function logForm(k, l) {
  return `<div class="lform"><div class="g3"><label>Km<input id="km" inputmode="decimal" value="${esc(l.km)}" placeholder="8.0"></label><label>Time<input id="time" value="${esc(l.time)}" placeholder="52:30"></label><label>Avg HR<input id="hr" inputmode="numeric" value="${esc(l.hr)}" placeholder="148"></label></div>
    <label>Effort (1 easy, 10 all-out)<span class="row"><input type="range" id="eff" min="1" max="10" value="${+l.effort || 5}" style="flex:1"><span class="eff" id="effV">${+l.effort || 5}</span></span></label>
    <div class="notes"><div class="row sp"><span class="lbl">Notes</span>${voice.canListen ? `<button class="sm" id="dict" aria-pressed="false">🎙 Dictate</button>` : ""}</div><textarea id="notes" aria-label="Notes" placeholder="How did it feel? Any pain? Sleep?">${esc(l.notes)}</textarea></div>
    <div class="row sp"><label class="chk"><input type="checkbox" id="done"${l.done || !l.date ? " checked" : ""}> Done</label><span class="mute" id="pace"></span></div>
    <p class="mute" id="msg" style="margin:0">${logOpen ? esc(flash) : ""}</p>
    ${store.settings.intervals_id ? '<button id="watch">Fill from watch</button>' : ""}
    <button class="p xl" id="save">Save${store.coachOn ? " and ask coach" : ""}</button></div>`;
}
const MORE = [["plans", "Plans"], ["me", "Profile"], ["ex", "Exercises"], ["set", "Settings"]];
function viewMore() {
  const tabs = `<div class="seg wrap">${MORE.map(([a, b]) => `<button data-mt="${a}" aria-pressed="${moreTab === a}">${b}</button>`).join("")}</div>`;
  let b = "";
  if (moreTab === "plans") b = viewPlans();
  else if (moreTab === "ex") b = `<p class="mute" style="margin:0">Tap a video to play it here.</p><div class="vgrid">${Object.keys(EXERCISES).map((k) => { const e = exerciseFor(k, P); return `<div class="vthumb">${thumbInner(e.video, e.name)}</div>`; }).join("")}</div>`;
  else if (moreTab === "me") b = viewProfile();
  else b = viewSettings();
  return tabs + b;
}
function viewProfile() {
  const pr = store.profile(), vs = voice.voices();
  const style = pr.coachStyle || "direct", acc = pr.accent || "red";
  return `<div class="card"><label>Your name<input id="prName" value="${esc(pr.name || "")}" placeholder="Shown on Today, used by the coach" autocomplete="given-name"></label></div>
  <div class="card"><b>Coach style</b><div class="seg" style="margin-top:8px">${[["direct", "Straight talk"], ["encouraging", "Encouraging"], ["detailed", "Detailed"]].map(([a, b]) => `<button data-cs="${a}" aria-pressed="${style === a}">${b}</button>`).join("")}</div></div>
  <div class="card"><b>Voice in workouts</b>
    ${vs.length ? `<label style="margin-top:8px">Voice<select id="prVoice"><option value="">Phone default</option>${vs.map((v) => `<option${v.name === pr.voiceName ? " selected" : ""}>${esc(v.name)}</option>`).join("")}</select></label>` : ""}
    <label style="margin-top:8px">Speed<span class="row"><input type="range" id="prRate" min="0.7" max="1.4" step="0.1" value="${+pr.voiceRate || 1}" style="flex:1"><span class="eff" id="prRateV">${(+pr.voiceRate || 1).toFixed(1)}×</span></span></label>
    <button id="prTest" class="sm" style="margin-top:6px">Test voice</button></div>
  <div class="card"><b>Colour</b><div class="sw-row" style="margin-top:8px">${Object.entries(ACCENTS).map(([k, c]) => `<button class="swatch" data-acc="${k}" aria-pressed="${acc === k}" aria-label="${k}" style="background:${c}"></button>`).join("")}</div></div>
  <p class="mute" id="prMsg" style="margin:0">${esc(flash) || "Saved to your account, so it follows you to any device."}</p>`;
}
function viewPlans() {
  return `<div class="list">${store.plans.map((p) => `<div class="card prow${p.id === P.id ? " sel" : ""}"><div><b>${esc(p.name)}</b><div class="mute">${esc(p.data.start)} → ${esc(p.data.event?.date || "")}</div></div>
    <div class="row">${p.id === P.id ? '<span class="mute">Active</span>' : `<button class="sm" data-use="${p.id}">Use</button>`}<button class="sm" data-del="${p.id}"${delArm === p.id ? ' style="border-color:var(--red);color:var(--red)"' : ""}>${delArm === p.id ? "Tap to delete" : "Delete"}</button></div></div>`).join("")}</div>
  <div class="card"><b>Rename this plan</b><div class="row" style="margin-top:8px"><input id="pname" value="${esc(P.name)}" style="flex:1"><button id="pRename" class="sm">Save</button></div>
  <label style="margin-top:10px">About you (the coach reads this)<textarea id="pabout" placeholder="Age, experience, goal, injuries…">${esc(P.about || "")}</textarea></label><button id="pAbout" class="sm" style="margin-top:6px">Save</button></div>
  <button class="p xl" id="pNew">+ New plan</button>
  <p class="mute" style="margin:0">${esc(flash)}</p>`;
}
function viewSettings() {
  const s = store.settings, link = store.coachUrl();
  return `<div class="card"><b>Account</b><p class="mute" style="margin:6px 0">${esc(store.user?.email || "")}</p><button id="sOut" class="sm">Sign out</button></div>
  <div class="card"><b>Coach</b>
    <p class="mute" style="margin:6px 0">${store.coachOn ? "After each workout the coach reads your log and gives feedback on the Log screen." : "In-app coach isn't set up (GEMINI_API_KEY in Vercel)."} You can also paste your private coach link into a Claude chat.</p>
    ${link ? `<input id="clink" readonly value="${esc(link)}"><div class="row" style="margin-top:6px"><button id="cLink" class="sm" style="flex:1">Copy coach link</button><button id="cCopy" class="sm" style="flex:1">Copy log text</button></div>` : ""}</div>
  <div class="card"><b>Watch (intervals.icu)</b><p class="mute" style="margin:6px 0">Optional. Runs sync into your log by themselves.</p>
    <div class="g2"><label>Athlete ID<input id="iid" value="${esc(s.intervals_id || "")}" placeholder="i12345"></label><label>API key<input id="ikey" type="password" value="${esc(s.intervals_key || "")}" placeholder="Paste key"></label></div>
    <div class="row" style="margin-top:8px"><button id="iSave" class="sm" style="flex:1">Save</button>${s.intervals_id ? '<button id="iSync" class="sm" style="flex:1">Sync now</button>' : ""}</div></div>
  <div class="card"><b>Hands-free</b><label class="chk" style="margin-top:8px"><input type="checkbox" id="autoN"${autoNext ? " checked" : ""}> Timed steps move on by themselves</label></div>
  <div class="card"><b>Backup</b><p class="mute" style="margin:6px 0">Download this plan's logs, or load a backup file into it.</p>
    <div class="row"><button id="exp" class="sm" style="flex:1">Download</button><label class="btn sm" style="flex:1">Load<input id="imp" type="file" accept=".json,application/json" hidden></label></div></div>
  <p class="mute" id="sMsg" style="margin:0">${esc(flash)}</p>`;
}

/* ---------- sign in and new plan ---------- */
function viewAuth() {
  const t = { in: "Sign in", up: "Create account", reset: "Reset password", newpw: "Set a new password" }[authMode];
  return `<div class="auth"><h2>${t}</h2>
    ${authMode !== "newpw" ? `<label>Email<input id="aEmail" type="email" autocomplete="email"></label>` : ""}
    ${authMode !== "reset" ? `<label>Password<input id="aPw" type="password" autocomplete="${authMode === "in" ? "current-password" : "new-password"}" minlength="6"></label>` : ""}
    <button class="p xl" id="aGo">${t}</button>
    <p class="mute" id="aMsg" style="margin:0">${esc(flash)}</p>
    ${authMode === "in" ? `<button class="link" id="aUp">New here? Create an account</button><button class="link" id="aReset">Forgot password?</button>` : authMode !== "newpw" ? `<button class="link" id="aIn">Back to sign in</button>` : ""}
  </div>`;
}
function nextMonday() { const d = now0(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return d.toISOString().slice(0, 10); }
const legacy = () => { try { return JSON.parse(localStorage.getItem("r211") || "null"); } catch (e) { return null; } };
const TPL_NAMES = { "5k": "5K", "10k": "10K", half: "Half Marathon", "half-marathon": "Half Marathon" };
function viewNewPlan() {
  const leg = legacy() && Object.keys(legacy()).length;
  const tid = newTpl || (leg ? "half-marathon" : "5k"), t = TEMPLATES.find((x) => x.id === tid);
  return `<div class="auth"><h2>${store.plans.length ? "New plan" : "Your first plan"}</h2>
    <label>Plan<select id="nTpl">${TEMPLATES.map((x) => `<option value="${x.id}"${x.id === tid ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>
    ${t.goal ? `<label>Goal finish time (h:mm:ss or mm:ss)<input id="nGoal" value="${t.goal}" inputmode="numeric"></label><p class="mute" style="margin:-6px 0 0">Your training paces are worked out from this.</p>` : ""}
    <label>Plan name<input id="nName" value="${esc(TPL_NAMES[tid] || "My plan")}"></label>
    <label>Start date (a Monday works best)<input id="nStart" type="date" value="${tid === "half-marathon" && leg ? "2026-11-30" : nextMonday()}"></label>
    <label>About you (the coach reads this)<textarea id="nAbout" placeholder="Age, experience, goal, injuries…">${tid === "half-marathon" && leg ? esc(ARUN_ABOUT) : ""}</textarea></label>
    ${leg ? `<label class="chk"><input type="checkbox" id="nImp" checked> Bring in the logs saved on this phone</label>` : ""}
    <button class="p xl" id="nGo">Create plan</button>
    ${store.plans.length ? '<button class="link" id="nCancel">Cancel</button>' : ""}
    <p class="mute" id="nMsg" style="margin:0">${esc(flash)}</p></div>`;
}
let newTpl = "";

/* ---------- render ---------- */
let screen = "app"; // auth | newplan | app | error
function render() {
  clearInterval(tick);
  if (stopDictate) { stopDictate(); stopDictate = null; }
  const nav = $("nav");
  document.body.classList.toggle("locked", !!(run && hands));
  if (screen !== "app") {
    nav.hidden = true; P = store.plan; header();
    $("main").innerHTML = `<div class="page">${screen === "auth" ? viewAuth() : screen === "newplan" ? viewNewPlan() : `<p>${esc(store.error)}</p>`}</div>`;
    bindAuth(); return;
  }
  nav.hidden = false; header();
  nav.querySelectorAll("button").forEach((b) => b.setAttribute("aria-current", b.dataset.p === page ? "page" : "false"));
  const active = run && run.date;
  let v;
  if (active && (hands || page === "today")) v = viewGuide(hands);
  else if (page === "today") v = viewToday();
  else if (page === "week") v = viewPlanPage();
  else if (page === "progress") v = chartsView(P, L());
  else v = viewMore();
  $("main").innerHTML = `<div class="page${active && (hands || page === "today") ? " guide" : ""}">${v}</div>`;
  bind();
}
function go(i) { sel = Math.max(1, Math.min(D.last, i)); wk = Math.floor(sel / 7); flash = ""; resetArm = false; logOpen = false; optsOpen = false; render(); }

function bindAuth() {
  const msg = (t) => { const m = $("aMsg") || $("nMsg"); if (m) m.textContent = t; };
  on("aUp", () => { authMode = "up"; flash = ""; render(); });
  on("aIn", () => { authMode = "in"; flash = ""; render(); });
  on("aReset", () => { authMode = "reset"; flash = ""; render(); });
  on("aGo", async () => {
    const email = ($("aEmail") || {}).value, pw = ($("aPw") || {}).value;
    msg("One moment…");
    try {
      if (authMode === "in") { await store.signIn(email, pw); await afterSignIn(); }
      else if (authMode === "up") { const confirm = await store.signUp(email, pw); if (confirm) { authMode = "in"; flash = "Check your email to confirm your account, then sign in."; render(); } else await afterSignIn(); }
      else if (authMode === "reset") { await store.resetPassword(email); flash = "Check your email for a reset link."; authMode = "in"; render(); }
      else { await store.setPassword(pw); flash = ""; await afterSignIn(); }
    } catch (e) { msg(e.message || "That didn't work. Try again."); }
  });
  on("nCancel", () => { screen = "app"; flash = ""; newTpl = ""; render(); });
  const nt = $("nTpl"); if (nt) nt.onchange = () => { newTpl = nt.value; render(); };
  on("nGo", async () => {
    const t = TEMPLATES.find((x) => x.id === $("nTpl").value), start = $("nStart").value;
    if (!start) { msg("Pick a start date."); return; }
    const goalSecs = $("nGoal") ? secs($("nGoal").value.split(":").length === 2 ? "0:" + $("nGoal").value : $("nGoal").value) : 0;
    if ($("nGoal") && !(goalSecs > 600)) { msg("Enter a goal time, like 30:00 or 2:00:00."); return; }
    msg("Creating…");
    try {
      await store.createPlan(t.make({ start, goalSecs, name: $("nName").value.trim() || "My plan", about: $("nAbout").value.trim() }));
      newTpl = "";
      if ($("nImp") && $("nImp").checked) { const n = await store.importLogs(legacy()); try { localStorage.setItem("r211:imported", localStorage.getItem("r211")); localStorage.removeItem("r211"); } catch (e) {} flash = `Plan created. Brought in ${n} log${n === 1 ? "" : "s"}.`; }
      setPlan(); screen = "app"; page = "today"; render(); autoSync(true);
    } catch (e) { msg(e.message || "Couldn't create the plan."); }
  });
}

function bind() {
  on("prev", () => go(sel - 1)); on("next", () => go(sel + 1)); on("today", () => go(TODAY));
  const lb = $("logbox"); if (lb) lb.ontoggle = () => { logOpen = lb.open; };
  const op = $("opts"); if (op) op.ontoggle = () => { optsOpen = op.open; };
  on("wPrev", () => { wk--; render(); }); on("wNext", () => { wk++; render(); });
  document.querySelectorAll("[data-i]").forEach((b) => (b.onclick = () => { sel = +b.dataset.i; page = "today"; logOpen = false; flash = ""; render(); }));
  document.querySelectorAll("[data-retry]").forEach((b) => (b.onclick = () => autoCoach(b.dataset.retry)));
  document.querySelectorAll("[data-pt]").forEach((b) => (b.onclick = () => { planTab = b.dataset.pt; render(); }));
  document.querySelectorAll("[data-mt]").forEach((b) => (b.onclick = () => { moreTab = b.dataset.mt; flash = ""; delArm = ""; render(); }));
  if (page === "progress") bindTips($("main"));
  bindVideos();

  const pk = $("pick");
  if (pk) pk.onchange = async () => {
    const k = D.iso(sel), v = +pk.value, prev = L()[k] || { date: k, done: false };
    try { await store.put(k, { ...prev, slot: v, session: day(v).text, type: typeOf(P, day(v).type)[0], updatedAt: new Date().toISOString() }); } catch (e) { flash = "Couldn't save the swap."; }
    render();
  };
  on("tSpeak", () => { speakOn = !speakOn; pref("r211speak", speakOn); if (!speakOn) voice.hush(); render(); });
  on("gStart", () => { run = { plan: P.id, date: D.iso(sel), start: Date.now(), marks: [] }; warned = -1; lastCur = -1; keepRun(); page = "today"; render(); announce(); });
  on("reset", async () => {
    if (!resetArm) { resetArm = true; render(); setTimeout(() => { if (resetArm) { resetArm = false; if (page === "today" && !run) render(); } }, 4000); return; }
    resetArm = false; const k = D.iso(sel);
    if (run && run.date === k) { run = null; keepRun(); }
    await store.remove(k); flash = "Day cleared."; render();
  });

  if (run) {
    const steps = stepsFor(D.idx(run.date)), c = run.marks.length;
    on("gDone", doDone); on("gUndo", doUndo); on("gHands", () => setHands(true));
    on("gStop", () => { if (run.marks.length) finish(steps); else { run = null; keepRun(); if (hands) setHands(false); else render(); } });
    const cur = document.querySelector("#glist .cur");
    const gl = $("glist");
    if (cur && gl && lastCur !== c) {
      // Scroll only the list, so the timer and buttons stay put.
      const top = cur.offsetTop - gl.clientHeight / 2 + cur.offsetHeight / 2;
      gl.scrollTo({ top, behavior: lastCur < 0 ? "auto" : "smooth" });
      lastCur = c;
    } else if (cur && gl) gl.scrollTop = cur.offsetTop - gl.clientHeight / 2 + cur.offsetHeight / 2;
    const ul = $("unlock");
    if (ul) {
      let t = null;
      const down = (e) => { e.preventDefault(); ul.classList.add("hold"); t = setTimeout(() => { ul.classList.remove("hold"); setHands(false); }, 2000); };
      const up = () => { ul.classList.remove("hold"); clearTimeout(t); };
      ul.addEventListener("pointerdown", down); ul.addEventListener("pointerup", up); ul.addEventListener("pointerleave", up); ul.addEventListener("pointercancel", up);
    }
    const upd = () => {
      if (!run) return;
      const n = Date.now(), cc = run.marks.length, s = steps[cc] && steps[cc].s, el = (n - stepStart()) / 1000;
      const a = $("gNow"), b = $("gTot");
      if (a) a.textContent = s ? hms(Math.max(0, s - el)) : hms(el);
      if (b) b.textContent = "total " + hms((n - run.start) / 1000);
      if (s) {
        if (s >= 180 && el >= s - 60 && warned !== cc * 2) { warned = cc * 2; say("One minute left."); }
        if (el >= s && warned !== cc * 2 + 1) { warned = cc * 2 + 1; if (autoNext && (hands || speakOn)) doDone(); else say("Time is up. Tap done when ready."); }
      }
    };
    upd(); tick = setInterval(upd, 1000);
  }

  const ef = $("eff"); if (ef) ef.oninput = () => ($("effV").textContent = ef.value);
  const pc = () => { const p = $("pace"); if (!p) return; const k = parseFloat($("km").value), s = secs($("time").value); p.textContent = k > 0 && s > 0 ? "Pace " + fmtP(s / k) + "/km" : ""; };
  if ($("km")) { $("km").oninput = $("time").oninput = pc; pc(); }
  on("save", async () => {
    const k = D.iso(sel), prev = L()[k] || {}, e = eff(sel);
    const obj = { ...prev, date: k, slot: e, session: day(e).text, type: typeOf(P, day(e).type)[0], km: $("km").value.trim(), time: $("time").value.trim(), hr: $("hr").value.trim(), effort: +$("eff").value, notes: $("notes").value.trim(), done: $("done").checked || !!$("km").value.trim(), updatedAt: new Date().toISOString() };
    $("msg").textContent = "Saving…";
    try { await store.put(k, obj); flash = "Saved."; logOpen = false; } catch (x) { flash = "Couldn't save. Check your connection and try again."; render(); return; }
    render(); autoCoach(k);
  });
  on("watch", fillFromWatch);
  on("dict", () => {
    const b = $("dict"), ta = $("notes");
    if (stopDictate) { stopDictate(); return; }
    const done = (err) => { stopDictate = null; const x = $("dict"); if (x) { x.textContent = "🎙 Dictate"; x.setAttribute("aria-pressed", "false"); } if (err && err !== "aborted" && err !== "no-speech") { const m = $("msg"); if (m) m.textContent = err === "not-allowed" ? "Allow the microphone to dictate." : "Dictation stopped."; } };
    stopDictate = voice.dictate((t) => { const x = $("notes"); if (!x || !t) return; const v = x.value.trim(); x.value = (v ? v + (/[.!?]$/.test(v) ? " " : ". ") : "") + t.charAt(0).toUpperCase() + t.slice(1); }, done);
    if (stopDictate) { b.textContent = "■ Stop"; b.setAttribute("aria-pressed", "true"); ta.focus(); }
  });

  // profile
  const prSave = async (patch, msg) => { try { await store.saveProfile(patch); applyProfile(); flash = msg || "Saved."; } catch (e) { flash = "Couldn't save: " + (e.message || e); } render(); };
  const pn = $("prName"); if (pn) pn.onchange = () => prSave({ name: pn.value.trim().slice(0, 40) });
  document.querySelectorAll("[data-cs]").forEach((b) => (b.onclick = () => prSave({ coachStyle: b.dataset.cs })));
  document.querySelectorAll("[data-acc]").forEach((b) => (b.onclick = () => prSave({ accent: b.dataset.acc })));
  const pv = $("prVoice"); if (pv) pv.onchange = () => prSave({ voiceName: pv.value });
  const prr = $("prRate"); if (prr) { prr.oninput = () => ($("prRateV").textContent = (+prr.value).toFixed(1) + "×"); prr.onchange = () => prSave({ voiceRate: +prr.value }); }
  on("prTest", () => voice.say("Run 800 metres, fast, 4:50 to 5:00 per km."));

  // plans
  document.querySelectorAll("[data-use]").forEach((b) => (b.onclick = async () => { await store.usePlan(b.dataset.use); run = null; keepRun(); setPlan(); flash = ""; page = "today"; render(); }));
  document.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => {
    const id = b.dataset.del;
    if (delArm !== id) { delArm = id; render(); return; }
    delArm = ""; await store.deletePlan(id);
    if (!store.plan) { screen = "newplan"; render(); return; }
    setPlan(); flash = "Plan deleted."; render();
  }));
  on("pRename", async () => { try { await store.savePlan({ name: $("pname").value.trim() || P.name }); setPlan(); flash = "Saved."; } catch (e) { flash = "Couldn't save."; } render(); });
  on("pAbout", async () => { try { await store.savePlan({ about: $("pabout").value.trim() }); setPlan(); flash = "Saved."; } catch (e) { flash = "Couldn't save."; } render(); });
  on("pNew", () => { screen = "newplan"; flash = ""; render(); });

  // settings
  on("sOut", async () => { if (hands) setHands(false); run = null; keepRun(); await store.signOut(); screen = "auth"; authMode = "in"; flash = ""; render(); });
  on("cCopy", async () => { try { await navigator.clipboard.writeText(coachText(P, L())); flash = "Copied. Paste it into a Claude chat."; } catch (e) { flash = "Couldn't copy."; } render(); });
  on("cLink", async () => { try { await navigator.clipboard.writeText(store.coachUrl()); flash = "Link copied. Paste it into a Claude chat."; } catch (e) { $("clink").select(); } render(); });
  on("iSave", async () => { try { await store.saveSettings({ intervals_id: $("iid").value.trim() || null, intervals_key: $("ikey").value.trim() || null }); flash = "Saved."; } catch (e) { flash = "Couldn't save."; } render(); });
  on("iSync", async () => { flash = "Checking your watch…"; render(); const n = await autoSync(true); flash = typeof n === "string" ? n : n ? `Added ${n} run${n > 1 ? "s" : ""} from your watch.` : "Up to date. No new runs."; render(); });
  const an = $("autoN"); if (an) an.onchange = () => { autoNext = an.checked; try { localStorage.setItem("r211auto", autoNext ? "1" : "0"); } catch (e) {} };
  on("exp", () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([store.exportJSON()], { type: "application/json" })); a.download = P.name.replace(/\W+/g, "-").toLowerCase() + "-backup.json"; a.click(); });
  const im = $("imp"); if (im) im.onchange = async () => { const f = im.files[0]; if (!f) return; try { const n = await store.importLogs(JSON.parse(await f.text())); flash = `Loaded ${n} log${n === 1 ? "" : "s"}.`; } catch (e) { flash = "That file didn't work."; } render(); };
}

async function finish(steps) {
  const k = run.date, m = run.marks, i = D.idx(k), e = eff(i), pl = day(e);
  const out = m.map((x, n) => ({ t: steps[n].t, d: steps[n].d, secs: Math.round((x - (n ? m[n - 1] : run.start)) / 1000) }));
  const tot = out.reduce((a, b) => a + b.secs, 0), prev = L()[k] || { date: k };
  run = null; keepRun(); sel = i; wk = Math.floor(i / 7);
  say("Workout complete. Total time " + hms(tot).replace(":", " minutes ") + " seconds.");
  if (hands) setTimeout(() => setHands(false), 50);
  try { await store.put(k, { ...prev, date: k, slot: e, session: pl.text, type: typeOf(P, pl.type)[0], steps: out, time: prev.time || hms(tot), km: prev.km || (pl.km ? String(pl.km) : ""), done: true, updatedAt: new Date().toISOString() }); }
  catch (x) { flash = "Couldn't save the workout. Check your connection."; }
  flash = flash || "Workout saved: " + hms(tot) + ". Add heart rate and effort, then Save.";
  page = "today"; logOpen = true; render();
  autoCoach(k);
}

// Sends the log to the coach and shows the reply on the Log screen.
async function autoCoach(k) {
  if (!store.coachOn || coachBusy[k]) return;
  coachBusy[k] = true; if (page === "today" && !run) render();
  try {
    const { text } = await store.askCoach(k);
    const l = { ...(L()[k] || {}), feedback: text, updatedAt: new Date().toISOString() }; delete l.coachError;
    await store.put(k, l);
  } catch (e) {
    store.logs[k] = { ...(L()[k] || {}), coachError: /busy/.test(e.message) ? e.message : e.status === 429 ? "The coach has used today's free limit. Try again tomorrow." : "Couldn't reach the coach: " + e.message };
  }
  coachBusy[k] = false;
  if (page === "today" && !run) { const a = document.activeElement; if (!(a && /INPUT|TEXTAREA/.test(a.tagName))) render(); else { const f = document.querySelector(".fb"); if (f) { f.outerHTML = feedbackCard(k); const b = document.querySelector("[data-retry]"); if (b) b.onclick = () => autoCoach(k); } } }
}

/* ---------- watch sync ---------- */
const isRun = (s) => /run/i.test(s || "");
async function fetchRuns(fromI, toI) {
  const r = await store.watchRuns(D.iso(fromI), D.iso(toI));
  const by = {};
  for (const a of r.activities || []) if (isRun(a.sport) && a.km > 0) { if (!by[a.date] || a.km > by[a.date].km) by[a.date] = a; }
  return by;
}
const fromAct = (a) => ({ km: String(Math.round(a.km * 100) / 100), time: a.secs ? hms(a.secs) : "", hr: a.hr ? String(Math.round(a.hr)) : "" });
// Adds watch runs to days with no log, and fills blanks in existing logs. Never overwrites what you typed.
async function autoSync(force) {
  if (!P || !store.settings.intervals_id) return 0;
  const key = "r211synced:" + P.id;
  let last = 0; try { last = +localStorage.getItem(key) || 0; } catch (e) {}
  if (!force && Date.now() - last < 30 * 60e3) return 0;
  const T = Math.min(D.last, D.today());
  if (T < 1) return 0;
  let by;
  try { by = await fetchRuns(Math.max(1, T - 21), T); } catch (e) { return "Couldn't reach your watch data: " + e.message; }
  let n = 0;
  for (const [d, a] of Object.entries(by)) {
    const i = D.idx(d); if (i < 1 || i > D.last) continue;
    const l = L()[d], f = fromAct(a);
    try {
      if (!l) { const e = eff(i), p = day(e); await store.put(d, { date: d, slot: e, session: p.text, type: typeOf(P, p.type)[0], ...f, done: true, source: "watch", activityId: a.id, updatedAt: new Date().toISOString() }); n++; }
      else if (!l.activityId && (!l.km || !l.hr || !l.time)) { await store.put(d, { ...l, km: l.km || f.km, time: l.time || f.time, hr: l.hr || f.hr, done: true, activityId: a.id, updatedAt: new Date().toISOString() }); n++; }
    } catch (e) {}
  }
  try { localStorage.setItem(key, String(Date.now())); } catch (e) {}
  if (n && !run) render();
  return n;
}
async function fillFromWatch() {
  const m = $("msg"), k = D.iso(sel);
  if (D.dt(sel) > now0()) { m.textContent = "This day hasn't happened yet."; return; }
  m.textContent = "Checking your watch data…";
  try {
    const a = (await fetchRuns(sel, sel))[k];
    if (!a) { m.textContent = "No watch run found for this day yet."; return; }
    const f = fromAct(a);
    $("km").value = f.km; if (f.time) $("time").value = f.time; if (f.hr) $("hr").value = f.hr;
    $("done").checked = true; $("km").dispatchEvent(new Event("input"));
    m.textContent = `Filled from “${a.name || "your run"}”. Check it, add effort, then Save.`;
  } catch (e) { m.textContent = "Couldn't reach your watch data: " + e.message; }
}

/* ---------- start ---------- */
let loadingPlans = false;
async function afterSignIn() {
  if (loadingPlans) return;
  loadingPlans = true;
  try { await store.loadPlans(); } catch (e) { store.error = "Couldn't load your plans: " + (e.message || e); screen = "error"; loadingPlans = false; render(); return; }
  loadingPlans = false;
  if (!store.plan) { screen = "newplan"; render(); return; }
  applyProfile(); setPlan(); screen = "app"; flash = ""; render(); autoSync(false);
}
$("nav").onclick = (e) => {
  const b = e.target.closest("[data-p]"); if (!b) return;
  page = b.dataset.p; if (page === "week") wk = Math.floor(sel / 7); flash = ""; delArm = ""; render();
};
try { speechSynthesis.onvoiceschanged = () => { if (page === "more" && moreTab === "me") render(); }; } catch (e) {}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && hands) voice.keepAwake(true); });

(async () => {
  await store.init();
  if (!store.ready) { screen = "error"; render(); return; }
  if (/type=recovery/.test(location.hash)) { authMode = "newpw"; screen = "auth"; render(); store.onAuth(() => {}); return; }
  store.onAuth(() => {
    if (!store.user && screen === "app") { screen = "auth"; render(); }
    else if (store.user && screen === "auth" && authMode !== "newpw") afterSignIn();
  });
  if (!store.user) { screen = "auth"; render(); return; }
  await afterSignIn();
})();
