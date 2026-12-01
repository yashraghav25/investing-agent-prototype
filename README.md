# Investing Agent Prototype (Macrowise)

AI-assisted market research: ask a question or paste news, and sector agents combine
technical indicators, TF-IDF retrieval over a local "data lake", and an OpenAI-compatible LLM (Groq free tier by default, xAI Grok supported) to
produce a sector-by-sector analysis with follow-up chat.

> Educational prototype. Output is not financial advice.

## Architecture

```
Browser (React/Vite, Vercel)
   |  Firebase Auth (email/password, Google) -> ID token
   v  Authorization: Bearer <Firebase ID token>
Node/Express API (Render)  -- verifies token with Google public keys (no service account)
   |   MongoDB Atlas: user records      -- Google Translate API (optional)
   v  X-ML-Service-Token (shared secret)
Python FastAPI ML service (Render) -- LLM API (Groq/xAI, key server-side only)
       SQLite: analysis traces + chat history  |  data_lake/ CSV + text files
```

| Folder | What |
|---|---|
| `client/` | React 19 + Vite + Tailwind frontend |
| `server/` | Node API gateway: auth, validation, translation, proxy to ML |
| `ml_core/` | FastAPI service: sector agents, predictors, LLM client (`llm.py`), SQLite traces |
| `data_lake/` | Sample market data used by both services |

## Local development

```bash
# 1. ML service (Python 3.11)
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r ml_core/requirements.txt
cp ml_core/.env.example ml_core/.env                    # set LLM_API_KEY, ML_SERVICE_TOKEN
set -a; source ml_core/.env; set +a
uvicorn ml_core.app:app --port 8000

# 2. Node API (Node 20+)
cd server && npm ci && cp .env.example .env             # set MONGODB_URI, FIREBASE_PROJECT_ID, same ML_SERVICE_TOKEN
npm start

# 3. Frontend
cd client && npm ci && cp .env.example .env             # set VITE_FIREBASE_*; leave VITE_API_URL empty
npm run dev                                             # http://localhost:5173 (proxies /api to :5000)
```

Without `LLM_API_KEY` the ML service still runs, using keyword heuristics instead of the LLM.

## Tests

```bash
cd server && npm test                       # Firebase token verification
pip install -r ml_core/requirements-dev.txt
python -m pytest ml_core/tests              # LLM client + ML API
cd client && npm run build                  # type-check + production build
```

## Environment variables

See `server/.env.example`, `ml_core/.env.example`, `client/.env.example`.
Only `VITE_*` variables are public (they are bundled into the browser). Everything else is server-private.

| Variable | Where | Public? | Purpose |
|---|---|---|---|
| `VITE_API_URL` | Vercel | public | Render API base URL |
| `VITE_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_APP_ID` | Vercel | public | Firebase web config |
| `MONGODB_URI` | Render API | **secret** | MongoDB Atlas connection string |
| `FIREBASE_PROJECT_ID` | Render API | private (not secret) | Token audience/issuer check |
| `CORS_ORIGINS` | Render API | private | Allowed browser origins (your Vercel URL) |
| `PYTHON_API_BASE` | Render API | private | URL of the ML service |
| `ML_SERVICE_TOKEN` | Render API **and** ML | **secret** | Shared secret between the two services |
| `GOOGLE_TRANSLATE_API_KEY` | Render API | **secret** (optional) | Translation |
| `LLM_API_KEY` (legacy name `XAI_API_KEY`) | Render ML | **secret** | LLM provider key (Groq or xAI) |
| `LLM_BASE_URL`, `LLM_MODEL`, `LLM_TIMEOUT_SECONDS`, `LLM_MAX_RETRIES` | Render ML | private (optional) | Provider/model tuning (defaults: Groq, `openai/gpt-oss-120b`) |
| `REASONING_DB_PATH` | Render ML | private | SQLite file path (persistent disk) |

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md). Security notes: [SECURITY.md](SECURITY.md).

## Data and persistence

* **MongoDB** (Atlas) stores user profiles only (`server/models/User.js`).
* **SQLite** (`ml_core/rtr.py`) stores analysis traces and chat history. It needs a persistent
  disk in production; see DEPLOYMENT.md. The browser also keeps chat history in `localStorage`.
