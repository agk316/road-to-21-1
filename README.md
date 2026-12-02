# Running Coach

Running training app for several people. Each person signs in and can keep several training plans. Guided workouts with a hands-free voice mode, logs, progress charts, exercise demo videos, watch sync from intervals.icu, and an in-app coach.

Plain HTML, CSS and JavaScript, built with Vite. The server parts are three small Vercel functions in `api/`.

## Run it on your computer

```
npm install
npm run dev     # app at http://localhost:5173 (logs save in the browser only)
npm test        # unit tests
```

## Free setup (one time)

1. **Supabase** (accounts and data): create a free project at supabase.com. Open SQL Editor, paste `supabase/schema.sql`, press Run.
   - Project Settings → API Keys: copy the Project URL, the **publishable** (or legacy **anon**) key, and the **secret** (or legacy **service_role**) key.
   - Authentication → URL Configuration: set **Site URL** to your Vercel link, so sign-up emails link back to the app.
2. **Vercel** (hosting): import the repo and add these Environment Variables, then redeploy:

| Name | Value |
|---|---|
| `SUPABASE_URL` | Project URL from step 1 |
| `SUPABASE_ANON_KEY` | Publishable / anon key (safe in the browser) |
| `SUPABASE_SERVICE_KEY` | Secret / service_role key (server only) |
| `GEMINI_API_KEY` | Free key from aistudio.google.com/apikey, for the in-app coach |
| `GEMINI_MODEL` | Optional. Defaults to `gemini-flash-latest` |

3. Open the app, create an account, and create a plan. Each person adds their own intervals.icu keys in More → Settings if they want watch sync.

The coach link (More → Settings) is private to each person. Anyone with the link can read that person's log, so share it only with Claude.

## Where things are

- `src/templates.js`: plan templates (add new ones here)
- `src/plan.js`: dates, steps and labels for any plan
- `src/exercises.js`: exercise list and demo videos
- `src/store.js`: sign-in, plans and logs (Supabase)
- `src/main.js`: the pages and guided workout
- `src/voice.js`: read aloud, voice commands, screen awake, earbud button
- `src/charts.js`: progress charts
- `src/coachText.js`: the text Claude reads
- `api/config.js`, `api/ask.js`, `api/sync.js`, `api/coach.js`: server routes
