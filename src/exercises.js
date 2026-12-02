// Exercise library with a YouTube demo for each. A plan can override any video
// (plan.videos[key] = "<YouTube id or link>").
export const EXERCISES = {
  squat:      { name: "Back squat or goblet squat", video: "xIU3-8WqasQ" },
  rdl:        { name: "Romanian deadlift", video: "KN5vN3JskqI" },
  walkLunge:  { name: "Walking lunges", video: "ZTNF17oFJKo" },
  calfRaise:  { name: "Calf raises", video: "SorIB5_zO9A" },
  plank:      { name: "Plank", video: "6LqqeBtFn9M" },
  stepUp:     { name: "Step-ups", video: "koADA9taZv0" },
  hipThrust:  { name: "Hip thrust", video: "z8WwUC_UA4w" },
  dbRow:      { name: "Dumbbell row", video: "9kbvlaLSTpE" },
  pushUp:     { name: "Push-ups", video: "zF0jbubK_jU" },
  sidePlank:  { name: "Side plank", video: "rCxF2nG9vQ0" },
  deadBug:    { name: "Dead bug", video: "g_BYB0R-4Ws" },
  bwSquat:    { name: "Squats", video: "ZLJBfYF_oO0" },
  lunge:      { name: "Lunges", video: "WzONHuAe6BY" },
  gluteBridge:{ name: "Glute bridges", video: "KI6fjDqGZh4" },
};

// Accepts a bare id or any YouTube link; returns the 11-character id or "".
export function videoId(v) {
  if (!v) return "";
  const s = String(v).trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/);
  return m ? m[1] : "";
}

export function exerciseFor(key, plan) {
  const e = EXERCISES[key] || { name: key, video: "" };
  const own = plan && plan.videos && plan.videos[key];
  return { key, name: e.name, video: videoId(own) || e.video };
}
