from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from ml_core.master_agent import MasterAgent
from typing import Optional
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Investment Decision Helper", version="1.0.0")

# Allow local dev origins by default
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize master agent (will lazy-init TF-IDF vector index if missing)
master_agent = MasterAgent()


class Input(BaseModel):
    text: str
    openai_api_key: Optional[str] = None
    session_id: Optional[str] = None


class FollowUpInput(BaseModel):
    session_id: str
    question: str
    openai_api_key: Optional[str] = None


@app.on_event("startup")
def on_startup():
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


@app.post("/analyze/news")
def analyze_news_api(data: Input):
    """Analyze news impact across sectors"""
    try:
        result = master_agent.analyze_news(
            data.text, openai_api_key=data.openai_api_key, session_id=data.session_id
        )
        return {"success": True, "data": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/analyze/query")
def analyze_query_api(data: Input):
    """Analyze investment queries across sectors"""
    try:
        result = master_agent.analyze_query(
            data.text, openai_api_key=data.openai_api_key, session_id=data.session_id
        )
        return {"success": True, "data": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/chat/follow-up")
def handle_follow_up_api(data: FollowUpInput):
    """Handle follow-up questions with defensive analysis"""
    try:
        result = master_agent.handle_follow_up(
            data.session_id, data.question, openai_api_key=data.openai_api_key
        )
        return {"success": True, "data": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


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
@app.post("/summarize/news")
def summarize_news_api(data: Input):
    """Return a comprehensive text-only summary for news input"""
    try:
        print(f"[PYTHON API] summarize_news called with text: '{data.text}'")
        print(f"[PYTHON API] session_id: {data.session_id}")
        print(f"[PYTHON API] openai_api_key received: {bool(data.openai_api_key)}")
        print(
            f"[PYTHON API] openai_api_key length: {len(data.openai_api_key) if data.openai_api_key else 0}"
        )
        print(
            f"[PYTHON API] openai_api_key preview: {data.openai_api_key[:20] if data.openai_api_key else 'None'}..."
        )
        print(f"[PYTHON API] Full data object: {data}")
        print(f"[PYTHON API] Data dict: {data.__dict__}")
        summary = master_agent.summarize_news(
            data.text, openai_api_key=data.openai_api_key, session_id=data.session_id
        )
        print(
            f"[PYTHON API] Generated summary length: {len(summary) if summary else 0}"
        )
        print(f"[PYTHON API] Summary preview: {summary if summary else 'None'}")
        return {
            "success": True,
            "summary": summary["text_report"],
            "analysis": summary["analysis"],
        }

    except Exception as e:
        print(f"[PYTHON API] Error in summarize_news: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/summarize/query")
def summarize_query_api(data: Input):
    """Return a comprehensive text-only summary for query input"""
    try:
        summary = master_agent.summarize_query(
            data.text, openai_api_key=data.openai_api_key, session_id=data.session_id
        )
        return {
            "success": True,
            "summary": summary["text_report"],
            "analysis": summary["analysis"],
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
