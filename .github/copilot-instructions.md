# Copilot Instructions for Investing Agent Prototype

## Project Architecture

- **normalrepo Structure**: Three main components:
  - `client/`: React + TypeScript frontend (Vite, TailwindCSS)
  - `server/`: Node.js Express backend (API gateway, routes, controllers)
  - `ml_core/`: Python ML microservice (FastAPI endpoints)
- **Data Lake**: `data_lake/` holds structured CSVs, news text, and metadata for ML ingestion.
- **Integration**: Frontend calls `/api/news` and `/api/query` endpoints; backend proxies requests to Python ML service via HTTP (see `server/utils/apiCaller.js`).

## Developer Workflows

- **Frontend**:
  - Dev server: `npm run dev` in `client/`
  - Build: `npm run build` in `client/`
  - Lint: `npm run lint` in `client/`
  - Uses Vite, React 19, TailwindCSS, strict TypeScript config.
- **Backend**:
  - Start: `npm start` in `server/`
  - Main entry: `server/server.js` (loads `server/app.js`)
  - API routes: `/api/news`, `/api/query` (see `server/routes/`)
  - Calls Python ML endpoints via `callPythonAPI` utility.
- **ML Core**:
  - Python service exposes `/analyze/news` and `/analyze/query` endpoints (see `ml_core/app.py`).
  - Data loading, vector indexing, RAG, and prediction logic split across `ml_core/` modules.
- **Docker**:
  - Use `docker-compose.yml` to run Node, Python, and MongoDB together.

## Conventions & Patterns

- **Frontend**:
  - All API calls use `client/src/utils/api.ts` (`sendRequest` function).
  - UI switches from form to chat layout after first submit (see `App.tsx`).
  - Strict linting and type-checking enforced via ESLint and TypeScript configs.
- **Backend**:
  - Controllers handle request logic; routes are thin wrappers.
  - Error handling via middleware (`middlewares/errorMiddleware.js`).
  - All external ML calls use `callPythonAPI` (centralized error handling).
- **ML Core**:
  - Modular: loader, predictors, RAG, vector index, sector agent, master agent.
  - Endpoints are POST-only, expect `{ text: ... }` payload.

## Integration Points

- **API Flow**: `client` → `/api/news|query` (Node) → `/analyze/news|query` (Python ML)
- **Data Lake**: ML core loads from `data_lake/structured/`, `data_lake/news/`, and `data_lake/meta/`.
- **MongoDB**: Connection setup in `server/config/db.js` (details not shown).

## Examples

- To add a new ML endpoint, update `ml_core/app.py` and proxy in `server/utils/apiCaller.js`.
- To add a new frontend mode, extend `App.tsx` and update `sendRequest` logic.

## References

- Frontend: `client/src/App.tsx`, `client/src/utils/api.ts`, `client/vite.config.ts`
- Backend: `server/app.js`, `server/routes/`, `server/controllers/`, `server/utils/apiCaller.js`
- ML Core: `ml_core/app.py`, `ml_core/master_agent.py`, `ml_core/rag_retriever.py`
- Data: `data_lake/structured/`, `data_lake/news/`, `data_lake/meta/`
- Docker: `docker-compose.yml`, `Dockerfile.node`, `Dockerfile.python`

---

For unclear or missing conventions, ask the user for clarification before making changes.
