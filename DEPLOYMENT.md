# Deployment Guide (fresh setup)

Order: **Firebase -> MongoDB Atlas -> Render (ML, then API) -> Vercel -> back to Firebase/Render to wire URLs.**

## 1. Firebase (Authentication only, no service account)
1. Console -> Add project (e.g. `macrowise`). Analytics is optional.
2. Build -> Authentication -> Get started -> Sign-in method: enable **Email/Password** and **Google**
   (set the support email for Google).
3. Project settings -> General -> Your apps -> **Web app** -> register; copy `apiKey`, `authDomain`,
   `projectId`, `appId`. These become the `VITE_FIREBASE_*` variables.
4. Authentication -> Settings -> **Authorized domains**: keep `localhost`, add your Vercel domain
   (`your-app.vercel.app` plus any custom domain). Google sign-in popups fail on unlisted domains.
5. Do **not** create or download a service account key. The backend only needs `FIREBASE_PROJECT_ID`.
6. Optional hardening: Google Cloud Console -> APIs & Services -> Credentials -> restrict the Firebase
   browser API key by HTTP referrer (Vercel domain + localhost).

## 2. MongoDB Atlas
Create a free cluster and a database user with a **new** password. Allow Render's outbound traffic
(simplest: Network Access `0.0.0.0/0` together with a strong password; tighten if you can).
Copy the `mongodb+srv://...` string into `MONGODB_URI`.

## 3. Render
Push the repo, then Render -> New -> Blueprint -> select the repo (`render.yaml`). Two services are created:

| Service | Start command | Notes |
|---|---|---|
| `investing-agent-ml` (Python) | `uvicorn ml_core.app:app --host 0.0.0.0 --port $PORT` | Health `/health`; needs a persistent disk for SQLite |
| `investing-agent-api` (Node) | `cd server && node server.js` | Health `/health` |

Generate the shared secret once (`openssl rand -hex 32`) and set the **same** `ML_SERVICE_TOKEN` on both.

* ML service env: `LLM_API_KEY`, `ML_SERVICE_TOKEN` (`REASONING_DB_PATH` and `PYTHON_VERSION` are preset).
* API env: `MONGODB_URI`, `FIREBASE_PROJECT_ID`, `ML_SERVICE_TOKEN`, `PYTHON_API_BASE` (the ML service's
  `https://...onrender.com` URL), `CORS_ORIGINS` (your Vercel URL, no trailing slash; comma-separate several),
  optional `GOOGLE_TRANSLATE_API_KEY`.

**SQLite on Render:** the filesystem is ephemeral. `render.yaml` attaches a 1 GB disk at `/var/data`,
which requires a paid instance (`starter`). On the free plan remove the `disk` block: the service works,
but analysis history is lost whenever the instance restarts or spins down (follow-up questions then answer
"No previous analysis found"). A disk also limits the service to one instance, which is fine here.

Free instances spin down when idle, so the first request can take about a minute. Analyses can take
minutes; the Node-to-ML timeout is 5 minutes.

## 4. Vercel
Import the repo with **Root Directory `client`**, framework Vite, build `npm run build`, output `dist`.
Environment variables (all public): `VITE_API_URL` (Render API URL, no trailing slash) and the four `VITE_FIREBASE_*`.
After the first deploy, add the final Vercel domain to Firebase Authorized domains and to `CORS_ORIGINS`
on Render (restart the API after changing env vars).

## 5. Verify
`GET https://<api>/health` returns `{"status":"ok"}`; sign in on the Vercel site; run a query.
