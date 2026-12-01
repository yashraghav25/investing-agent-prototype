import hmac
import logging
import os
import time

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from pydantic import BaseModel, Field
from ml_core.master_agent import MasterAgent
from typing import Optional
from fastapi.middleware.cors import CORSMiddleware

logger = logging.getLogger("ml_core.app")

app = FastAPI(title="Investment Decision Helper", version="1.0.0")

# The ML service is called server-to-server by the Node API, not by browsers, so no
# cross-origin access is needed by default. Set ML_CORS_ORIGINS (comma separated) to
# allow specific origins for local debugging.
_origins = [o.strip() for o in os.getenv("ML_CORS_ORIGINS", "").split(",") if o.strip()]
if _origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type", "X-ML-Service-Token"],
    )


def require_service_token(x_ml_service_token: Optional[str] = Header(default=None)):
    """Shared-secret check so only the Node API can call analysis endpoints.

    ML_SERVICE_TOKEN must be set to the same value on the Node and ML services.
    Fails closed: if the token is unset, requests are rejected unless
    ML_ALLOW_UNAUTHENTICATED=1 (local development only).
    """
    expected = os.getenv("ML_SERVICE_TOKEN", "")
    if not expected:
        if os.getenv("ML_ALLOW_UNAUTHENTICATED") == "1":
            return
        raise HTTPException(status_code=401, detail="Unauthorized")
    if not x_ml_service_token or not hmac.compare_digest(
        x_ml_service_token, expected
    ):
        raise HTTPException(status_code=401, detail="Unauthorized")


@app.middleware("http")
async def log_requests(request: Request, call_next):
    start_time = time.time()
    logger.info("request start %s %s", request.method, request.url.path)
    try:
        response = await call_next(request)
        process_time = time.time() - start_time
        logger.info("request end %s %s status=%s time=%.2fs", request.method, request.url.path, response.status_code, process_time)
        return response
    except Exception as e:
        logger.exception("request error %s %s", request.method, request.url.path)
        raise e

# Initialize master agent (will lazy-init TF-IDF vector index if missing)
master_agent = MasterAgent()


class Input(BaseModel):
    text: str = Field(min_length=1, max_length=8000)
    session_id: Optional[str] = Field(default=None, max_length=200)


class FollowUpInput(BaseModel):
    session_id: str = Field(min_length=1, max_length=200)
    question: str = Field(min_length=1, max_length=4000)


@app.on_event("startup")
def on_startup():
    if not os.getenv("ML_SERVICE_TOKEN"):
        logger.warning("ML_SERVICE_TOKEN is not set: analysis endpoints reject all requests unless ML_ALLOW_UNAUTHENTICATED=1")
    if not (os.getenv("LLM_API_KEY") or os.getenv("XAI_API_KEY")):
        logger.warning("LLM_API_KEY is not set: using keyword heuristic fallbacks")
    # Touch the agent once to ensure initialization; swallow non-critical errors
    try:
        _ = master_agent.sector_agents.keys()
    except Exception:
        pass


@app.get("/")
def root():
    return {
        "service": "investment-decision-helper",
        "docs": "/docs",
        "health": "/health",
    }


@app.post("/analyze/news", dependencies=[Depends(require_service_token)])
async def analyze_news_api(data: Input):
    """Analyze news impact across sectors"""
    try:
        result = await master_agent.analyze_news(
            data.text, session_id=data.session_id
        )
        return {"success": True, "data": result}
    except Exception as e:
        logger.exception("analysis failed")
        raise HTTPException(status_code=500, detail="Analysis failed")


@app.post("/analyze/query", dependencies=[Depends(require_service_token)])
async def analyze_query_api(data: Input):
    """Analyze investment queries across sectors"""
    try:
        result = await master_agent.analyze_query(
            data.text, session_id=data.session_id
        )
        return {"success": True, "data": result}
    except Exception as e:
        logger.exception("analysis failed")
        raise HTTPException(status_code=500, detail="Analysis failed")


@app.post("/chat/follow-up", dependencies=[Depends(require_service_token)])
async def handle_follow_up_api(data: FollowUpInput):
    """Handle follow-up questions with defensive analysis"""
    try:
        result = await master_agent.handle_follow_up(
            data.session_id, data.question
        )
        return {"success": True, "data": result}
    except Exception as e:
        logger.exception("analysis failed")
        raise HTTPException(status_code=500, detail="Analysis failed")


@app.get("/health")
def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "service": "investment-decision-helper"}


@app.get("/sectors")
def get_sectors():
    """Get available sectors"""
    from ml_core.master_agent import SECTORS

    return {"sectors": SECTORS}


# ---------------------------
# Summary-only endpoints
# ---------------------------
@app.post("/summarize/news", dependencies=[Depends(require_service_token)])
async def summarize_news_api(data: Input):
    """Return a comprehensive text-only summary for news input"""
    try:
        summary = await master_agent.summarize_news(
            data.text, session_id=data.session_id
        )
        return {
            "success": True,
            "summary": summary["text_report"],
            "analysis": summary["analysis"],
        }

    except Exception as e:
        logger.exception("analysis failed")
        raise HTTPException(status_code=500, detail="Analysis failed")


@app.post("/summarize/query", dependencies=[Depends(require_service_token)])
async def summarize_query_api(data: Input):
    """Return a comprehensive text-only summary for query input"""
    try:
        summary = await master_agent.summarize_query(
            data.text, session_id=data.session_id
        )
        return {
            "success": True,
            "summary": summary["text_report"],
            "analysis": summary["analysis"],
        }
    except Exception as e:
        logger.exception("analysis failed")
        raise HTTPException(status_code=500, detail="Analysis failed")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", "8000")))
