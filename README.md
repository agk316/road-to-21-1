# Road to 21.1

Half marathon training app: the 8-week plan to 24 Jan 2027, guided workouts with a hands-free voice mode, logs, progress charts, watch sync from intervals.icu, and a coach link for Claude.

Plain HTML, CSS and JavaScript, built with Vite. The server parts are three small Vercel functions in `api/`.

## Run it on your computer

```
npm install
npm run dev     # app at http://localhost:5173 (logs save in the browser only)
npm test        # unit tests
```

## Free setup (one time)

1. **Supabase** (stores logs): create a free project at supabase.com. Open SQL Editor, paste `supabase/schema.sql`, press Run. From Project Settings → API, copy the Project URL and the `service_role` key.
2. **intervals.icu** (watch runs): Settings → Developer Settings. Copy your Athlete ID and API key.
3. **Vercel** (hosting): sign in with GitHub at vercel.com, Add New → Project → import `road-to-21-1`, keep the defaults. Before deploying, add these Environment Variables:

| Name | Value |
|---|---|
| `APP_KEY` | Any long password you make up. You type it once into the app. |
| `COACH_TOKEN` | Another long random string. It goes in your coach link. |
| `SUPABASE_URL` | From step 1 |
| `SUPABASE_SERVICE_KEY` | The `service_role` key from step 1 |
| `INTERVALS_ATHLETE_ID` | From step 2, like `i12345` |
| `INTERVALS_API_KEY` | From step 2 |
| `GEMINI_API_KEY` | Free key from aistudio.google.com/apikey, for "Ask coach" |
| `GEMINI_MODEL` | Optional. Defaults to `gemini-flash-latest` |

4. Open the Vercel link on your phone. More → Settings → paste your `APP_KEY` → Save key.

To reset the coach link, change `COACH_TOKEN` in Vercel and redeploy.

## Where things are

- `src/plan.js`: the plan, paces and exercises
- `src/main.js`: the pages and guided workout
- `src/voice.js`: read aloud, voice commands, screen awake, earbud button
- `src/charts.js`: progress charts
- `src/coachText.js`: the text Claude reads
- `api/logs.js`, `api/sync.js`, `api/coach.js`, `api/ask.js`: server routes
