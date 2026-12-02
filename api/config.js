// Public settings the browser needs to sign people in. The anon key is safe to share:
// row level security keeps each person's data private.
import { env } from "./_lib/db.js";

export default function handler(req, res) {
  res.setHeader("cache-control", "no-store");
  res.status(200).json({
    supabaseUrl: env("SUPABASE_URL").trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, ""),
    supabaseAnonKey: env("SUPABASE_ANON_KEY"),
    coach: !!env("GEMINI_API_KEY"),
  });
}
