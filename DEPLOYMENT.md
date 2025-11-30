# Deployment Guide

## Overview

This repo is a prototype with three components:

- `client/` — React + Vite frontend (deploy to Vercel)
- `server/` — Node.js Express API (deploy to Render using `render.yaml`)
- `ml_core/` — Python FastAPI ML microservice (deploy to Render using `render.yaml`)
- `data_lake/` — shared structured data (CSV, text files) used by both `server` and `ml_core`
- `requirements.txt` — Python dependencies at repo root (used by ML service build)

## Goals

- Frontend: deploy to Vercel (free, automatic with GitHub integration)
- Backend & ML: deploy to Render (free web services) using `render.yaml` in repo root

## Quick steps — Frontend (Vercel)

1. Go to https://vercel.com and sign in with GitHub.
2. Import the repository `yashraghav25/investing-agent-prototype`.
3. In the Vercel import settings set `Root Directory` to `client`.
4. Framework Preset: `Vite` (detected automatically for most setups).
5. Build Command: `npm run build` (default) — Output Directory: `dist`.
6. Set any environment variables the frontend needs (if any). Deploy.

### Alternative CLI (optional)

```bash
# from repo root
cd client
npm i
npm run build
# then use vercel CLI if you prefer
vercel --prod --confirm
```

## Quick steps — Backend + ML (Render)

We included `render.yaml` to let Render create two services automatically when you connect the repo.

1. Sign into https://dashboard.render.com (or create an account) and connect GitHub.
2. Create a new service and choose "Deploy from a repository" and select this repository. Render will detect `render.yaml` and create services.
3. Ensure both services are created:
   - `investing-agent-server` (Node) — Root: `server`, Build: `npm ci`, Start: `npm start`
   - `investing-agent-ml-core` (Python) — Root: `ml_core`, Build: `pip install -r requirements.txt`, Start: `uvicorn app:app --host 0.0.0.0 --port $PORT`
4. Add required environment variables (see next section) in Render's service dashboard under "Environment" or "Secrets".
5. Trigger a deploy (Render will auto-deploy on push if `autoDeploy: true` is enabled).

### Render deployment details

- **Shared data_lake**: Both services need access to the `data_lake/` folder at repo root.

  - `server` serves it at `/data_lake` route (see `server/app.js`).
  - `ml_core` loads from it during initialization (see `ml_core/loader.py`).
  - Render automatically copies the entire repo to each service's workspace, so both will have access to `../data_lake` relative to their root.

- **Shared requirements.txt**: The Python service build references `requirements.txt` at repo root.
  - Render will find it because the entire repo is cloned to the deployment environment.
  - Build command: `pip install -r requirements.txt` (already in `render.yaml`).

## Required environment variables (suggested)

- `MONGODB_URI` — MongoDB connection string used by `server/config/db.js`.
- `FIREBASE_ADMIN_JSON` (or `FIREBASE_ADMIN_JSON_BASE64`) — the Firebase service account JSON (as raw JSON or base64 encoded). The server will prefer the env var; if missing it falls back to the committed JSON (not recommended for production).
- `OPENAI_API_KEY` — optional. The ML service accepts request-level OpenAI keys; you can set a default here if desired.
- Any other keys used by your environment (e.g., analytics or third-party integrations). Check `server/config` and `ml_core` code for additional settings.

## Notes on Firebase service account

- For secure deployments, do NOT commit the JSON file. Instead base64-encode it and set `FIREBASE_ADMIN_JSON_BASE64` in Render.

Example to create base64 env value locally:

```bash
cat path/to/serviceAccount.json | base64 | tr -d '\n'  # paste into Render secret
```

## Security & secrets

- Use Render's "Environment" / "Secrets" UI to add `MONGODB_URI` and the Firebase secret.
- For local development you can keep `.env` in project root or `server/.env` (the app loads both).

## Testing locally

- Run frontend locally:

  ```bash
  cd client && npm install && npm run dev
  ```

- Run server locally:

  ```bash
  # create server/.env with MONGODB_URI and optionally FIREBASE_ADMIN_JSON or have the JSON file in server/config/
  cd server && npm install && npm start
  ```

- Run ML core locally:
  ```bash
  cd ml_core && pip install -r ../requirements.txt && uvicorn app:app --reload --port 8000
  ```

## What's next?

If you want, I can:

- Add GitHub Actions to automatically create Render services via API on push
- Or add a small `Procfile` for Heroku-style deployments

Otherwise, proceed with your Vercel and Render setup. Let me know if you hit any errors during deployment!
