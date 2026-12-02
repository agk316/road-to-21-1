// The coach link: plain text of the plan and every log, for Claude to read.
// Open to anyone with the link, so the link carries a long random token (COACH_TOKEN).
import { same, env, allData } from "./_lib/db.js";
import { coachText } from "../src/coachText.js";

export default async function handler(req, res) {
  if (!same(req.query.t || "", env("COACH_TOKEN"))) return res.status(404).send("Not found");
  try {
    const { logs, overrides } = await allData();
    res.setHeader("content-type", "text/plain; charset=utf-8");
    res.setHeader("cache-control", "no-store");
    res.setHeader("x-robots-tag", "noindex, nofollow");
    res.status(200).send(coachText(logs, overrides, new Date()));
  } catch (e) {
    res.status(500).send("Couldn't load the logs.");
  }
}
