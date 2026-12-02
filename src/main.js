import "./style.css";
import { TYPES, PACES, RULES, XA, XB, XC, DN, RACE_DAY, PLAN, dt, iso, idx, nice, todayIndex, planFor, effSlot } from "./plan.js";
import { $, esc, secs, fmtP, hms, yt, pref } from "./util.js";
import { store } from "./store.js";
import { voice } from "./voice.js";
import { chartsView, bindTips } from "./charts.js";
import { coachText } from "./coachText.js";

const now = new Date(); now.setHours(0, 0, 0, 0);
const TODAY = Math.max(1, Math.min(RACE_DAY, todayIndex()));
const LAST = PLAN.length - 1;

let page = "today", logTab = "log", moreTab = store.key ? "paces" : "set";
let sel = TODAY, wk = Math.floor(TODAY / 7), flash = "", resetArm = false, tick = null;
let speakOn = pref("r211speak"), autoNext = localStorage.getItem("r211auto") !== "0";
let run = null, hands = false, warned = -1;
try { run = JSON.parse(localStorage.getItem("r211run") || "null"); } catch (e) {}
if (run && run.date) { sel = idx(run.date); wk = Math.floor(sel / 7); }
const keepRun = () => { try { run ? localStorage.setItem("r211run", JSON.stringify(run)) : localStorage.removeItem("r211run"); } catch (e) {} };

const L = () => store.logs;
const eff = (i) => effSlot(i, L());
const plan = (i) => planFor(i, store.overrides);
const stepsFor = (i) => plan(eff(i)).steps || [];
const pill = (t) => `<span class="pill" style="background:${TYPES[t][1]}">${TYPES[t][0]}</span>`;
const say = (t, force) => { if (speakOn || hands || force) voice.say(t); };
function doneSlots(w, except) {
  const d = new Set();
  for (let i = w * 7; i < w * 7 + 7; i++) { if (i < 1 || i === except) continue; const l = L()[iso(i)]; if (l && l.done) d.add(eff(i)); }
  return d;
}
function header() {
  const d = Math.round((dt(RACE_DAY) - now) / 864e5);
  $("days").textContent = d > 0 ? d : d === 0 ? "Race" : "Done";
  $("dcap").textContent = d > 1 ? "days to go" : d === 1 ? "day to go" : d === 0 ? "day! Go get it" : "well run";
}

/* ---------- guided workout ---------- */
const stepStart = () => (run.marks.length ? run.marks[run.marks.length - 1] : run.start);
function announce() {
  if (!run) return;
  const st = stepsFor(idx(run.date)), c = run.marks.length;
  if (st[c]) { say(`Step ${c + 1} of ${st.length}. ${st[c].t}`); voice.setTitle(st[c].t); }
}
function doDone() {
  if (!run) return;
  const st = stepsFor(idx(run.date));
  run.marks.push(Date.now()); warned = -1; keepRun();
  if (run.marks.length >= st.length) finish(st); else { render(); announce(); }
}
function doUndo() { if (!run || !run.marks.length) return; run.marks.pop(); warned = -1; keepRun(); render(); announce(); }
function sayStatus() {
  if (!run) return;
  const st = stepsFor(idx(run.date)), c = run.marks.length, n = Date.now();
  const on = Math.round((n - stepStart()) / 1000), tot = Math.round((n - run.start) / 1000);
  const m = (s) => (Math.floor(s / 60) ? Math.floor(s / 60) + " minutes " : "") + (s % 60) + " seconds";
  say(`Step ${c + 1} of ${st.length}. ${m(on)} on this step. Total ${m(tot)}.`, true);
}
voice.onCommand = (cmd) => {
  if (!run) return;
  if (cmd === "next") doDone();
  else if (cmd === "back") doUndo();
  else if (cmd === "repeat") announce();
  else if (cmd === "status") sayStatus();
  else if (cmd === "finish") finish(stepsFor(idx(run.date)));
};
function setHands(on) {
  hands = on;
  voice.keepAwake(on);
  voice.earbuds(on);
  if (on) { voice.startListening(); announce(); } else voice.stopListening();
  render();
}

function viewGuide() {
  const i = idx(run.date), steps = stepsFor(i), cur = run.marks.length, p = steps[cur] || { t: "Finish" }, nx = steps[cur + 1];
  let last = "";
  if (cur) {
    const d = (run.marks[cur - 1] - (cur > 1 ? run.marks[cur - 2] : run.start)) / 1000, q = steps[cur - 1];
    last = `<div class="last">Last: ${esc(q.t.split(":")[0])} · <b>${hms(d)}</b>${q.d ? " · " + fmtP(d / q.d) + "/km" : ""}</div>`;
  }
  return `<div class="row sp"><b>${esc(nice(i))}</b><span class="mute">Step ${cur + 1} of ${steps.length} · <span id="gTot"></span></span></div>
  <div class="prog"><i style="width:${(cur / steps.length) * 100}%"></i></div>
  <p class="gstep">${esc(p.t)}</p>
  ${p.v ? `<a href="${yt(p.v)}" target="_blank" rel="noopener" class="lnk">Watch a demo ↗</a>` : ""}
  <div class="gtime" id="gNow">0:00</div>
  ${p.s ? `<p class="mute" style="margin:0">Timed step: ${hms(p.s)}${autoNext ? ". Moves on by itself." : ""}</p>` : ""}
  ${last}
  <div class="push"></div>
  <button class="xl dark" id="gHands">Hands-free mode 🎧</button>
  <p class="mute" style="margin:0">Next: ${nx ? esc(nx.t) : "Finish"}</p>
  <button class="p xl" id="gDone">${cur === steps.length - 1 ? "Finish workout ✓" : "Done ✓"}</button>
  <div class="row"><button id="gUndo" style="flex:1"${cur ? "" : " disabled"}>Undo</button><button id="gStop" style="flex:1">Stop</button></div>`;
}
function viewPocket() {
  const i = idx(run.date), steps = stepsFor(i), cur = run.marks.length, p = steps[cur] || { t: "Finish" };
  return `<div class="pocket" id="pocket">
    <div class="mute2">Step ${cur + 1} of ${steps.length} · <span id="gTot"></span></div>
    <p class="gstep">${esc(p.t)}</p>
    <div class="gtime" id="gNow">0:00</div>
    <div class="mic ${voice.canListen ? "" : "off"}">${voice.canListen ? "🎙 Say “next”, “back”, “repeat” or “time”" : "Voice not available in this browser. Use your earbud button."}</div>
    <div class="mute2">Earbud play/pause = next</div>
    <div class="push"></div>
    <button id="unlock" class="unlock">Hold 2 seconds to unlock</button>
  </div>`;
}

/* ---------- pages ---------- */
function viewToday() {
  const k = iso(sel), p = plan(eff(sel)), l = L()[k] || {}, steps = stepsFor(sel), w = Math.floor(sel / 7), cur = eff(sel), dn = doneSlots(w, sel);
  const opts = Array.from({ length: 7 }, (_, j) => {
    const i = w * 7 + j; if (i < 1 || i > LAST) return "";
    const q = plan(i), off = dn.has(i) && i !== cur;
    return `<option value="${i}"${i === cur ? " selected" : ""}${off ? " disabled" : ""}>${DN[j]}'s plan: ${TYPES[q.type][0]}${q.km ? " · " + q.km + " km" : ""}${off ? " (done)" : ""}</option>`;
  }).join("");
  const tot = Array.isArray(l.steps) && l.steps.length ? l.steps.reduce((a, b) => a + b.secs, 0) : 0;
  const status = l.done ? `<div class="last">Done ✓${l.km ? " · " + esc(l.km) + " km" : ""}${l.time ? " · " + esc(l.time) : tot ? " · " + hms(tot) : ""}${l.source === "watch" ? " · from watch" : ""}</div>` : "";
  return `<div class="row sp"><button id="prev" aria-label="Previous day" class="sq">‹</button><div style="text-align:center"><b>${esc(nice(sel))}</b><div class="mute">Week ${w + 1} of 8</div></div><button id="next" aria-label="Next day" class="sq">›</button></div>
  <div class="row sp">${pill(p.type)}${sel !== TODAY ? '<button id="today" style="min-height:36px">Back to today</button>' : ""}</div>
  <label>Workout for this day<select id="pick">${opts}</select></label>
  <p class="title">${esc(p.text)}</p>
  ${p.note ? `<p class="mute" style="margin:0">Coach note: ${esc(p.note)}</p>` : ""}
  ${steps.length ? `<p class="mute" style="margin:0">${steps.length} steps${p.km ? " · " + p.km + " km" : ""}</p>` : ""}
  ${status}
  <div class="push"></div>
  ${steps.length ? `<button class="row-btn" id="tSpeak" aria-pressed="${speakOn}">Read steps aloud: ${speakOn ? "On" : "Off"}</button>` : ""}
  ${steps.length ? `<button class="p xl" id="gStart">${l.done ? "Do it again ▶" : "Start workout ▶"}</button>` : ""}
  <div class="row"><button id="toLog" style="flex:2">${l.done ? "Edit log" : "Log it without guide"}</button>${L()[k] ? `<button id="reset" style="flex:1${resetArm ? ";border-color:var(--red);color:var(--red)" : ""}">${resetArm ? "Tap again to clear" : "Reset day"}</button>` : ""}</div>
  ${flash ? `<p class="mute" style="margin:0">${esc(flash)}</p>` : ""}`;
}
function viewWeek() {
  let pk = 0, lk = 0;
  const rows = Array.from({ length: 7 }, (_, j) => {
    const i = wk * 7 + j; if (i < 1 || i > LAST) return "";
    const e = eff(i), p = plan(e), l = L()[iso(i)];
    pk += +p.km || 0; if (l && l.done) lk += parseFloat(l.km) || 0;
    return `<button class="wrow${i === sel ? " sel" : ""}${l && l.done ? " done" : ""}" data-i="${i}"><b>${DN[j]} ${dt(i).getDate()}</b><span class="s">${pill(p.type)} ${p.km ? p.km + " km" : ""}${e !== i ? " · swapped" : ""}</span><span>${l && l.done ? "✓" : ""}</span></button>`;
  }).join("");
  return `<div class="row sp"><button id="wPrev" class="sq"${wk ? "" : " disabled"}>‹</button><div style="text-align:center"><b>Week ${wk + 1} of 8</b><div class="mute">${esc(nice(Math.max(1, wk * 7)))} – ${esc(nice(Math.min(LAST, wk * 7 + 6)))}</div></div><button id="wNext" class="sq"${wk < 7 ? "" : " disabled"}>›</button></div>
  <div class="list">${rows}</div><p class="mute push" style="margin:0">Planned ${Math.round(pk * 10) / 10} km · Logged ${Math.round(lk * 10) / 10} km. Tap a day to open it.</p>`;
}
function viewLog() {
  const k = iso(sel), l = L()[k] || {}, st = Array.isArray(l.steps) ? l.steps : [];
  const tabs = `<div class="seg">${[["log", "Log"], ["splits", "Splits"], ["coach", "Coach"]].map(([a, b]) => `<button data-lt="${a}" aria-pressed="${logTab === a}">${b}</button>`).join("")}</div>`;
  let body = "";
  if (logTab === "log") body = `<div class="g3"><label>Km<input id="km" inputmode="decimal" value="${esc(l.km)}" placeholder="8.0"></label><label>Time<input id="time" value="${esc(l.time)}" placeholder="52:30"></label><label>Avg HR<input id="hr" inputmode="numeric" value="${esc(l.hr)}" placeholder="148"></label></div>
    <label>Effort (1 easy, 10 all-out)<span class="row"><input type="range" id="eff" min="1" max="10" value="${+l.effort || 5}" style="flex:1"><span class="eff" id="effV">${+l.effort || 5}</span></span></label>
    <label class="grow" style="grid-template-rows:auto minmax(0,1fr)">Notes<textarea id="notes" placeholder="How did it feel? Any pain? Sleep?">${esc(l.notes)}</textarea></label>
    <div class="row sp"><label class="chk"><input type="checkbox" id="done"${l.done ? " checked" : ""}> Done</label><span class="mute" id="pace"></span></div>
    <p class="mute" id="msg" style="margin:0">${esc(flash)}</p>
    ${store.key ? '<button id="watch">Fill from watch</button>' : ""}
    <button class="p xl" id="save">Save</button>`;
  else if (logTab === "splits") body = st.length
    ? `<div class="grow scroll">${st.map((x) => `<div class="split"><span>${esc(x.t)}</span><span>${hms(x.secs)}${x.d ? " · " + fmtP(x.secs / x.d) + "/km" : ""}</span></div>`).join("")}</div><p class="mute" style="margin:0">Total ${hms(st.reduce((a, b) => a + b.secs, 0))}</p>`
    : `<p class="mute">No splits yet. Use "Start workout" on the Today page and tap Done after each step.</p>`;
  else body = viewCoach();
  return `<div class="row sp"><b>${esc(nice(sel))}</b>${pill(plan(eff(sel)).type)}</div>${tabs}${body}`;
}
function viewCoach() {
  const link = store.coachUrl;
  const l = L()[iso(sel)] || {};
  const ai = store.key ? `<div class="fb" id="fb">${esc(l.feedback || "Save your log, then tap Ask coach.")}</div>
    <button class="p xl" id="ask">Ask coach</button>` : "";
  return `${ai}<div class="card"><b>Or ask Claude in a chat</b>
    <p class="mute" style="margin:6px 0 0">Paste your coach link into a Claude chat and ask “How did this week go?”. Claude reads your plan, every log and your splits.</p></div>
    ${link ? `<label>Your coach link<input id="clink" readonly value="${esc(link)}"></label><button id="cLink">Copy coach link</button>`
      : `<p class="mute" style="margin:0">Your coach link appears here once the app is connected to your account (More → Settings).</p>`}
    <button id="cCopy">Copy log for Claude</button>
    <p class="mute" id="cMsg" style="margin:0">Use this if a chat can't open the link. It copies the same text.</p>`;
}
const MORE = [["set", "⚙ Settings"], ["paces", "Paces"], ["a", "Strength A"], ["b", "Strength B"], ["c", "Circuit"], ["how", "How I coach"]];
function viewMore() {
  const tabs = `<div class="seg wrap">${MORE.map(([a, b]) => `<button data-mt="${a}" aria-pressed="${moreTab === a}">${b}</button>`).join("")}</div>`;
  const ex = (x) => `<div class="kt">${x.map((e) => `<div><a href="${yt(e[0])}" target="_blank" rel="noopener">${e[0]} ↗</a><span>${e[1]}</span></div>`).join("")}</div><p class="mute" style="margin:0">Tap an exercise for demo videos.</p>`;
  let b = "";
  if (moreTab === "paces") b = `<div class="kt">${PACES.map((p) => `<div><span>${p[0]}</span><span>${p[1]} per km</span></div>`).join("")}</div><p class="mute" style="margin:0">Estimates for a sub-2:00 finish. Sub-2:00 needs 5:41 per km or faster.</p>`;
  else if (moreTab === "a") b = `<p class="mute" style="margin:0">Monday. Heavy legs. Never the day before a long run.</p>` + ex(XA);
  else if (moreTab === "b") b = `<p class="mute" style="margin:0">After your easy run. Light legs.</p>` + ex(XB);
  else if (moreTab === "c") b = `<p class="mute" style="margin:0">No equipment. 3 rounds.</p>` + ex(XC);
  else if (moreTab === "how") b = `<div class="kt">${RULES.map((x) => `<div><b style="font-weight:600">${x[0]}</b><span style="text-align:right">${x[1]}</span></div>`).join("")}</div>`;
  else b = viewSettings();
  return tabs + b;
}
function viewSettings() {
  return `<div class="card"><b>Account</b><p class="mute" style="margin:6px 0">${esc(store.status)}</p>
    <label>App key<input id="akey" type="password" value="${esc(store.key)}" placeholder="From your Vercel settings"></label>
    <div class="row" style="margin-top:8px"><button id="aSave" class="p" style="flex:1">Save key</button>${store.key ? '<button id="aSync" style="flex:1">Sync watch now</button>' : ""}</div>
    <p class="mute" id="aMsg" style="margin:6px 0 0">${esc(flash)}</p></div>
    <div class="card"><b>Hands-free</b>
    <label class="chk" style="margin-top:8px"><input type="checkbox" id="autoN"${autoNext ? " checked" : ""}> Timed steps (jogs, warm-up) move on by themselves</label></div>
    <div class="card"><b>Backup</b><p class="mute" style="margin:6px 0">Download all your logs, or load a backup file.</p>
    <div class="row"><button id="exp" style="flex:1">Download backup</button><label class="btn" style="flex:1">Load backup<input id="imp" type="file" accept=".json,application/json" hidden></label></div></div>`;
}

/* ---------- render ---------- */
function render() {
  header(); clearInterval(tick);
  document.querySelectorAll("#nav button").forEach((b) => b.setAttribute("aria-current", b.dataset.p === page ? "page" : "false"));
  const active = run && run.date;
  document.body.classList.toggle("locked", !!(active && hands));
  let v;
  if (active && hands) v = viewPocket();
  else if (page === "today") v = active ? viewGuide() : viewToday();
  else if (page === "week") v = viewWeek();
  else if (page === "log") v = viewLog();
  else if (page === "progress") v = chartsView(L(), store.overrides);
  else v = viewMore();
  $("main").innerHTML = `<div class="page">${v}</div>`;
  bind();
}
function go(i) { sel = Math.max(1, Math.min(LAST, i)); wk = Math.floor(sel / 7); flash = ""; resetArm = false; render(); }
const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };

function bind() {
  on("prev", () => go(sel - 1)); on("next", () => go(sel + 1)); on("today", () => go(TODAY));
  on("toLog", () => { page = "log"; logTab = "log"; render(); });
  on("wPrev", () => { wk--; render(); }); on("wNext", () => { wk++; render(); });
  document.querySelectorAll("[data-i]").forEach((b) => (b.onclick = () => { sel = +b.dataset.i; page = "today"; render(); }));
  document.querySelectorAll("[data-lt]").forEach((b) => (b.onclick = () => { logTab = b.dataset.lt; render(); }));
  document.querySelectorAll("[data-mt]").forEach((b) => (b.onclick = () => { moreTab = b.dataset.mt; flash = ""; render(); }));
  if (page === "progress") bindTips($("main"));

  const pk = $("pick");
  if (pk) pk.onchange = async () => {
    const k = iso(sel), v = +pk.value, prev = L()[k] || { date: k, done: false };
    await store.put(k, { ...prev, slot: v, session: plan(v).text, type: TYPES[plan(v).type][0], updatedAt: new Date().toISOString() });
    render();
  };
  on("tSpeak", () => { speakOn = !speakOn; pref("r211speak", speakOn); if (!speakOn) voice.hush(); render(); });
  on("gStart", () => { run = { date: iso(sel), start: Date.now(), marks: [] }; warned = -1; keepRun(); render(); announce(); });
  on("reset", async () => {
    if (!resetArm) { resetArm = true; render(); setTimeout(() => { if (resetArm) { resetArm = false; if (page === "today" && !run) render(); } }, 4000); return; }
    resetArm = false; const k = iso(sel);
    if (run && run.date === k) { run = null; keepRun(); }
    await store.remove(k); flash = "Day cleared."; render();
  });

  if (run) {
    const steps = stepsFor(idx(run.date));
    on("gDone", doDone);
    on("gUndo", doUndo);
    on("gStop", () => { if (run.marks.length) finish(steps); else { run = null; keepRun(); setHands(false); } });
    on("gHands", () => setHands(true));
    const ul = $("unlock");
    if (ul) {
      let t = null;
      const down = (e) => { e.preventDefault(); ul.classList.add("hold"); t = setTimeout(() => { ul.classList.remove("hold"); setHands(false); }, 2000); };
      const up = () => { ul.classList.remove("hold"); clearTimeout(t); };
      ul.addEventListener("pointerdown", down); ul.addEventListener("pointerup", up); ul.addEventListener("pointerleave", up); ul.addEventListener("pointercancel", up);
    }
    const up = () => {
      if (!run) return;
      const n = Date.now(), c = run.marks.length, s = steps[c] && steps[c].s, el = (n - stepStart()) / 1000;
      const a = $("gNow"), b = $("gTot");
      if (a) a.textContent = s ? hms(Math.max(0, s - el)) : hms(el);
      if (b) b.textContent = "total " + hms((n - run.start) / 1000);
      if (s) {
        if (s >= 180 && el >= s - 60 && warned !== c * 2) { warned = c * 2; say("One minute left."); }
        if (el >= s && warned !== c * 2 + 1) {
          warned = c * 2 + 1;
          if (autoNext && (hands || speakOn)) doDone(); else say("Time is up. Tap done when ready.");
        }
      }
    };
    up(); tick = setInterval(up, 1000);
  }

  const ef = $("eff"); if (ef) ef.oninput = () => ($("effV").textContent = ef.value);
  const pc = () => { const p = $("pace"); if (!p) return; const k = parseFloat($("km").value), s = secs($("time").value); p.textContent = k > 0 && s > 0 ? "Pace " + fmtP(s / k) + "/km" : ""; };
  if ($("km")) { $("km").oninput = $("time").oninput = pc; pc(); }
  on("save", async () => {
    const k = iso(sel), prev = L()[k] || {}, e = eff(sel);
    const obj = { ...prev, date: k, slot: e, session: plan(e).text, type: TYPES[plan(e).type][0], km: $("km").value.trim(), time: $("time").value.trim(), hr: $("hr").value.trim(), effort: +$("eff").value, notes: $("notes").value.trim(), done: $("done").checked || !!$("km").value.trim(), updatedAt: new Date().toISOString() };
    $("msg").textContent = "Saving…";
    await store.put(k, obj);
    flash = "Saved. Tap Coach to get feedback from Claude."; render();
  });
  on("watch", fillFromWatch);
  on("ask", askCoach);
  on("cCopy", async () => { try { await navigator.clipboard.writeText(coachText(L(), store.overrides)); $("cMsg").textContent = "Copied. Paste it into a Claude chat."; } catch (e) { $("cMsg").textContent = "Couldn't copy. Try again."; } });
  on("cLink", async () => { try { await navigator.clipboard.writeText(store.coachUrl); $("cMsg").textContent = "Link copied. Paste it into a Claude chat."; } catch (e) { $("clink").select(); } });

  on("aSave", async () => { store.setKey($("akey").value); flash = "Checking…"; render(); await store.pull(); flash = store.status; render(); if (store.online) autoSync(true); });
  on("aSync", async () => { flash = "Checking your watch…"; render(); const n = await autoSync(true); flash = n === null ? "Couldn't reach your watch data. Check the intervals.icu settings." : n ? `Added ${n} run${n > 1 ? "s" : ""} from your watch.` : "Up to date. No new runs."; render(); });
  const an = $("autoN"); if (an) an.onchange = () => { autoNext = an.checked; try { localStorage.setItem("r211auto", autoNext ? "1" : "0"); } catch (e) {} };
  on("exp", () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([store.exportJSON()], { type: "application/json" })); a.download = "road-to-21-1-backup.json"; a.click(); });
  const im = $("imp"); if (im) im.onchange = async () => { const f = im.files[0]; if (!f) return; try { await store.importJSON(await f.text()); flash = "Backup loaded."; } catch (e) { flash = "That file didn't work."; } render(); };
}

async function finish(steps) {
  const k = run.date, m = run.marks, i = idx(k), e = eff(i), pl = plan(e);
  const out = m.map((x, n) => ({ t: steps[n].t, d: steps[n].d, secs: Math.round((x - (n ? m[n - 1] : run.start)) / 1000) }));
  const tot = out.reduce((a, b) => a + b.secs, 0), prev = L()[k] || { date: k };
  run = null; keepRun(); sel = i; wk = Math.floor(i / 7);
  if (hands) { say("Workout complete. Total time " + hms(tot).replace(":", " minutes ") + " seconds."); setTimeout(() => setHands(false), 50); }
  else say("Workout complete. Total time " + hms(tot).replace(":", " minutes ") + " seconds.");
  await store.put(k, { ...prev, date: k, slot: e, session: pl.text, type: TYPES[pl.type][0], steps: out, time: prev.time || hms(tot), km: prev.km || (pl.km ? String(pl.km) : ""), done: true, updatedAt: new Date().toISOString() });
  flash = "Workout saved: " + hms(tot) + ". Add heart rate and effort, then Save.";
  page = "log"; logTab = "log"; render();
}

let asking = false;
async function askCoach() {
  const fb = $("fb"), k = iso(sel), l = L()[k];
  if (asking) return;
  if (!l || !l.done) { fb.textContent = "Log this session first, then ask."; return; }
  asking = true; fb.textContent = "Thinking…";
  try {
    const { text } = await store.api("/api/ask", { method: "POST", body: JSON.stringify({ date: k }) });
    await store.put(k, { ...L()[k], feedback: text, updatedAt: new Date().toISOString() });
    const f = $("fb"); if (f) f.textContent = text;
  } catch (e) {
    const f = $("fb"); if (f) f.textContent = e.status === 429 ? "Coach has hit today's free limit. Try again tomorrow." : "Couldn't get feedback: " + e.message;
  }
  asking = false;
}

/* ---------- watch sync ---------- */
const isRun = (s) => /run/i.test(s || "");
async function fetchRuns(fromI, toI) {
  const r = await store.watchRuns(iso(fromI), iso(toI));
  const by = {};
  for (const a of r.activities || []) if (isRun(a.sport) && a.km > 0) { if (!by[a.date] || a.km > by[a.date].km) by[a.date] = a; }
  return by;
}
const fromAct = (a) => ({ km: String(Math.round(a.km * 100) / 100), time: a.secs ? hms(a.secs) : "", hr: a.hr ? String(Math.round(a.hr)) : "" });
// Adds watch runs to days with no log, and fills blanks in existing logs. Never overwrites what you typed.
async function autoSync(force) {
  if (!store.key) return 0;
  let last = 0; try { last = +localStorage.getItem("r211synced") || 0; } catch (e) {}
  if (!force && Date.now() - last < 30 * 60e3) return 0;
  const T = Math.min(LAST, todayIndex());
  if (T < 1) return 0;
  let by;
  try { by = await fetchRuns(Math.max(1, T - 21), T); } catch (e) { return null; }
  let n = 0;
  for (const [d, a] of Object.entries(by)) {
    const i = idx(d); if (i < 1 || i > LAST) continue;
    const l = L()[d], f = fromAct(a);
    if (!l) {
      const e = eff(i), p = plan(e);
      await store.put(d, { date: d, slot: e, session: p.text, type: TYPES[p.type][0], ...f, done: true, source: "watch", activityId: a.id, updatedAt: new Date().toISOString() }); n++;
    } else if (!l.activityId && (!l.km || !l.hr || !l.time)) {
      await store.put(d, { ...l, km: l.km || f.km, time: l.time || f.time, hr: l.hr || f.hr, done: true, activityId: a.id, updatedAt: new Date().toISOString() }); n++;
    }
  }
  try { localStorage.setItem("r211synced", String(Date.now())); } catch (e) {}
  if (n && !run) render();
  return n;
}
async function fillFromWatch() {
  const m = $("msg"), k = iso(sel);
  if (dt(sel) > now) { m.textContent = "This day hasn't happened yet."; return; }
  m.textContent = "Checking your watch data…";
  try {
    const by = await fetchRuns(sel, sel), a = by[k];
    if (!a) { m.textContent = "No watch run found for this day yet. Sync your watch, then try again."; return; }
    const f = fromAct(a);
    $("km").value = f.km; if (f.time) $("time").value = f.time; if (f.hr) $("hr").value = f.hr;
    $("done").checked = true; $("km").dispatchEvent(new Event("input"));
    m.textContent = `Filled from “${a.name || "your run"}”. Check it, add effort, then Save.`;
  } catch (e) { m.textContent = "Couldn't reach your watch data right now."; }
}

/* ---------- start ---------- */
$("nav").onclick = (e) => {
  const b = e.target.closest("[data-p]"); if (!b) return;
  page = b.dataset.p; if (page === "week") wk = Math.floor(sel / 7); flash = ""; render();
};
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && hands) voice.keepAwake(true); });
store.loadLocal();
render();
store.pull().then(() => { render(); autoSync(false); });
