# 📈 Investing Agent Prototype

> A **full-stack, modular AI-powered investing assistant**.
> This repository demonstrates a modern architecture for **financial data analysis, news ingestion, and conversational query answering** using **React, Node.js, and Python ML microservices**.

---

![License](https://img.shields.io/badge/License-MIT-green.svg)
![Stack](https://img.shields.io/badge/Stack-React%2CNode.js%2CFastAPI-blue)

---

## 📑 Table of Contents

* [Overview](#-overview)
* [Architecture](#-architecture)
* [Features](#-features)
* [Quick Start](#-quick-start)
* [Setup & Installation](#-setup--installation)
* [Development Workflow](#-development-workflow)
* [API Endpoints](#-api-endpoints)
* [Data Lake Structure](#-data-lake-structure)
* [Extending the System](#-extending-the-system)
* [Environment Example](#-environment-example)
* [Troubleshooting](#-troubleshooting)
* [License](#-license)

---

## 🚀 Overview

The **Investing Agent Prototype** is an end-to-end system for **financial data analysis** and **conversational investing assistance**. It integrates:

* **Frontend** → React + TypeScript (Vite, TailwindCSS)
* **Backend** → Node.js (Express API Gateway)
* **ML Core** → Python (FastAPI, modular ML + RAG)
* **Data Lake** → Structured & unstructured financial data
* **MongoDB** → User & chat persistence
* **Docker** → Multi-service containerized orchestration

This README is intended to help contributors and developers get the project running locally, understand the architecture, and extend functionality.

---

## 🏗️ Architecture

```mermaid
flowchart TD
  A[Client (React)] --> B[Node.js API Gateway]
  B <--> C[MongoDB]
  B --> D[Python ML Core (FastAPI)]
  D <--> E[Data Lake]
```

**Top-level folders**

```
client/     → React app (UI, chat, analytics)
server/     → Node.js Express (API, auth, ML proxy)
ml_core/    → Python FastAPI (ML, RAG, vector search)
data_lake/  → CSVs, news, metadata for ML
docker/     → Compose configs and helper scripts
```

---

## ✨ Features

* 💬 Conversational **investing Q&A chatbot**
* 📰 **Financial news ingestion & analysis**
* 📚 **Retrieval-Augmented Generation (RAG)** over structured & unstructured data
* 🤖 Modular **ML agents** (sector, master, predictors)
* 🔐 User authentication (Google / Firebase)
* 📊 **Analytics dashboard**
* ✅ Strict **TypeScript + linting**

---

## ⚡ Quick Start (Recommended: Docker)

1. Clone the repo:

```bash
git clone https://github.com/yashraghav25/investing-agent-prototype.git
cd investing-agent-prototype
```

2. Build & start all services:

```bash
docker-compose up --build
```

3. Open the frontend (by default):

* `http://localhost:3000` (or the port configured in `docker-compose`)

---

## ⚙️ Setup & Installation (Manual / Dev)

### Prerequisites

* Node.js 18+
* Python 3.10+
* Docker & Docker Compose (optional but recommended)
* MongoDB (local or Docker)

### Install (frontend, backend, ML core)

```bash
# Frontend
cd client
npm install

# Backend
cd ../server
npm install

# ML Core
cd ../ml_core
pip install -r requirements.txt
```

### Running locally (no Docker)

```bash
# start mongo (example using docker)
docker run -d -p 27017:27017 --name investing-mongo mongo:6

# frontend
cd client && npm run dev

# backend
cd ../server && npm start

# ml core
cd ../ml_core && uvicorn app:app --reload
```

Adjust ports/URLs in `.env` files as needed.

---

## 🔄 Development Workflow

* **Frontend:** Vite dev server, hot reload, TailwindCSS. Lint with `npm run lint`.
* **Backend:** Express API, error middleware, ML proxy. Start with `npm start` or `npm run dev`.
* **ML Core:** FastAPI app with modular agents, RAG loader, and vector store. Develop with `uvicorn --reload`.
* **Data Loading:** Drop CSVs and unstructured files into `data_lake/` and update loaders.

Testing: Add unit and integration tests as you expand features.

---

## 🔌 API Endpoints

**Node.js Backend (Proxy + Auth + Persistence)**

```
POST /api/news       → Analyze news (proxies to ML)
POST /api/query      → Query analysis (proxies to ML)
POST /api/auth/*     → User authentication (Google / Firebase)
POST /api/chat/*     → Chat history (store / retrieve)
GET  /api/status     → Service health/status
```

**Python ML Core (FastAPI)**

```
POST /analyze/news   → News analysis (ingest, summarize, score)
POST /analyze/query  → Query handling (RAG + LLM responses)
GET  /health         → ML Core health
```

### Example: curl (query)

```bash
curl -X POST http://localhost:8000/analyze/query \
  -H "Content-Type: application/json" \
  -d '{"query":"Summarize recent news about NIFTY IT and suggest top 3 movers","context":{}}'
```

---

## 🗂️ Data Lake Structure

```
data_lake/
  ├── structured/     # CSVs (e.g., DLF.csv, NIFTYIT.csv)
  ├── unstructured/   # News articles, text files
  └── meta/           # Metadata (e.g., stocks_meta.csv)
```

Design notes:

* Keep raw ingested files immutable — store processed artifacts separately.
* Use consistent file naming and a small manifest CSV/JSON in `meta/` to track ingestion state.

---

## 🛠️ Extending the System

* **Add ML Endpoint**: Update `ml_core/app.py` and the Node.js proxy (`server/src/apiCaller.js`).
* **Add Frontend Mode**: Extend `client/src/App.tsx` and update `client/src/services/sendRequest.ts`.
* **Add Data**: Place new CSVs / articles into `data_lake/` and update `ml_core/loaders/`.
* **Add Vector Index**: Add a new vector store implementation or connector in `ml_core/vector_stores/`.

---

## 🔐 Environment Example

Create `.env` files under `server/`, `client/`, and `ml_core/`. Example keys:

**server/.env**

```
PORT=5000
MONGO_URI=mongodb://mongo:27017/investing
ML_CORE_URL=http://ml_core:8000
JWT_SECRET=your_jwt_secret
FIREBASE_PROJECT_ID=your_firebase_project_id
```

**client/.env**

```
VITE_API_BASE_URL=http://localhost:5000/api
VITE_FIREBASE_API_KEY=your_key
```

**ml_core/.env**

```
VECTOR_DB_PATH=./vectorstore
OPENAI_API_KEY=sk-xxxxxxxx
DATA_LAKE_PATH=../data_lake
```

> 🔒 Never commit secrets to the repository. Use `.env.local` or a secret manager for production.

---

## 🩺 Troubleshooting

* **Ports already in use:** Verify services in `docker-compose.yml` and change host ports.
* **Mongo connection refused:** Ensure MongoDB is running and the `MONGO_URI` is correct.
* **ML core errors:** Start with `uvicorn app:app --reload` and inspect logs. Confirm dependencies in `requirements.txt`.

If something still fails, open an issue with logs and the exact command you ran.

---

## 🧩 Contribution Guidelines (quick)

* Fork the repo → create a branch → open a PR
* Follow code style: TypeScript for frontend/server, black/flake8 for Python
* Add tests for new features
* Keep PRs focused and describe the changes clearly

---

## 📜 License

This project is licensed under the **MIT License**. See [LICENSE](./LICENSE) for details.

---

