# ml_core/rtr.py
import sqlite3
import json
import os
import threading
from datetime import datetime
from typing import Dict, List, Optional, Any
from dataclasses import dataclass


@dataclass
class AnalysisTrace:
    """Represents a complete analysis trace for chat history and defensive analysis"""

    session_id: str
    timestamp: str
    input_type: str  # 'news' or 'query'
    input_text: str
    master_weights: Dict[str, float]
    sector_analyses: Dict[str, Dict[str, Any]]
    final_response: str
    confidence_scores: Dict[str, float]
    trace_id: Optional[int] = None  # filled after storage


class ReasoningTraceRepository:
    """
    SQLite-backed repository for storing analysis traces and chat history.
    Each method opens and closes its own connection (safe for simple multi-threading).
    """

    def __init__(self, db_path: Optional[str] = None):
        if db_path is None:
            db_path = os.path.join(os.path.dirname(__file__), "reasoning_traces.db")
        self.db_path = db_path
        # ensure folder exists (handle when dirname is empty -> use current dir)
        dirpath = os.path.dirname(self.db_path) or "."
        os.makedirs(dirpath, exist_ok=True)
        self._init_db()

    def _init_db(self) -> None:
        """Initialize SQLite database with required tables and indexes."""
        with sqlite3.connect(self.db_path) as conn:
            cur = conn.cursor()
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS analysis_traces (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    session_id TEXT NOT NULL,
                    timestamp TEXT NOT NULL,
                    input_type TEXT NOT NULL,
                    input_text TEXT NOT NULL,
                    master_weights TEXT NOT NULL,
                    sector_analyses TEXT NOT NULL,
                    final_response TEXT NOT NULL,
                    confidence_scores TEXT NOT NULL
                );
            """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS chat_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    session_id TEXT NOT NULL,
                    timestamp TEXT NOT NULL,
                    question TEXT NOT NULL,
                    answer TEXT NOT NULL,
                    trace_id INTEGER,
                    FOREIGN KEY (trace_id) REFERENCES analysis_traces (id)
                );
            """
            )
            # indexes
            cur.execute(
                "CREATE INDEX IF NOT EXISTS idx_traces_session ON analysis_traces(session_id);"
            )
            cur.execute(
                "CREATE INDEX IF NOT EXISTS idx_traces_timestamp ON analysis_traces(timestamp);"
            )
            cur.execute(
                "CREATE INDEX IF NOT EXISTS idx_chat_session ON chat_history(session_id);"
            )
            conn.commit()

    # -------------------------
    # Storage
    # -------------------------
    def store_analysis_trace(self, trace: AnalysisTrace) -> int:
        """Store AnalysisTrace and return the new trace id."""
        with sqlite3.connect(self.db_path) as conn:
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO analysis_traces
                  (session_id, timestamp, input_type, input_text, master_weights,
                   sector_analyses, final_response, confidence_scores)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
                (
                    trace.session_id,
                    trace.timestamp,
                    trace.input_type,
                    trace.input_text,
                    json.dumps(trace.master_weights, ensure_ascii=False),
                    json.dumps(trace.sector_analyses, ensure_ascii=False),
                    trace.final_response,
                    json.dumps(trace.confidence_scores, ensure_ascii=False),
                ),
            )
            trace_id = cur.lastrowid
            conn.commit()
            trace.trace_id = trace_id
            return trace_id

    def store_chat_interaction(
        self,
        session_id: str,
        question: str,
        answer: str,
        trace_id: Optional[int] = None,
    ) -> int:
        """Store a follow-up chat interaction. Returns chat_history id."""
        timestamp = datetime.utcnow().isoformat()
        with sqlite3.connect(self.db_path) as conn:
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO chat_history (session_id, timestamp, question, answer, trace_id)
                VALUES (?, ?, ?, ?, ?)
            """,
                (session_id, timestamp, question, answer, trace_id),
            )
            cid = cur.lastrowid
            conn.commit()
            return cid

    # -------------------------
    # Retrieval
    # -------------------------
    def _row_to_trace(self, row: sqlite3.Row) -> AnalysisTrace:
        """Convert a DB row to AnalysisTrace dataclass."""
        return AnalysisTrace(
            session_id=row["session_id"],
            timestamp=row["timestamp"],
            input_type=row["input_type"],
            input_text=row["input_text"],
            master_weights=json.loads(row["master_weights"]),
            sector_analyses=json.loads(row["sector_analyses"]),
            final_response=row["final_response"],
            confidence_scores=json.loads(row["confidence_scores"]),
            trace_id=row["id"],
        )

    def get_session_traces(self, session_id: str) -> List[AnalysisTrace]:
        """Return all traces for a given session_id ordered by newest first."""
        with sqlite3.connect(self.db_path) as conn:
            conn.row_factory = sqlite3.Row
            cur = conn.cursor()
            cur.execute(
                """
                SELECT * FROM analysis_traces WHERE session_id = ? ORDER BY timestamp DESC
            """,
                (session_id,),
            )
            rows = cur.fetchall()
            return [self._row_to_trace(row) for row in rows]

    def get_recent_traces(self, limit: int = 10) -> List[AnalysisTrace]:
        """Return most recent traces across all sessions."""
        with sqlite3.connect(self.db_path) as conn:
            conn.row_factory = sqlite3.Row
            cur = conn.cursor()
            cur.execute(
                "SELECT * FROM analysis_traces ORDER BY timestamp DESC LIMIT ?",
                (limit,),
            )
            rows = cur.fetchall()
            return [self._row_to_trace(row) for row in rows]

    def get_trace_by_id(self, trace_id: int) -> Optional[AnalysisTrace]:
        """Retrieve a single trace by its id."""
        with sqlite3.connect(self.db_path) as conn:
            conn.row_factory = sqlite3.Row
            cur = conn.cursor()
            cur.execute("SELECT * FROM analysis_traces WHERE id = ?", (trace_id,))
            row = cur.fetchone()
            return self._row_to_trace(row) if row else None

    def get_session_chat_history(self, session_id: str) -> List[Dict[str, Any]]:
        """Get chat history for a session ordered by time asc."""
        with sqlite3.connect(self.db_path) as conn:
            conn.row_factory = sqlite3.Row
            cur = conn.cursor()
            cur.execute(
                """
                SELECT timestamp, question, answer, trace_id FROM chat_history
                WHERE session_id = ? ORDER BY timestamp ASC
            """,
                (session_id,),
            )
            rows = cur.fetchall()
            return [
                {
                    "timestamp": r["timestamp"],
                    "question": r["question"],
                    "answer": r["answer"],
                    "trace_id": r["trace_id"],
                }
                for r in rows
            ]

    def search_traces_by_content(
        self, search_text: str, limit: int = 5
    ) -> List[AnalysisTrace]:
        """Simple LIKE-based search across input_text and final_response. Not full-text-search."""
        pattern = f"%{search_text}%"
        with sqlite3.connect(self.db_path) as conn:
            conn.row_factory = sqlite3.Row
            cur = conn.cursor()
            cur.execute(
                """
                SELECT * FROM analysis_traces
                WHERE input_text LIKE ? OR final_response LIKE ?
                ORDER BY timestamp DESC LIMIT ?
            """,
                (pattern, pattern, limit),
            )
            rows = cur.fetchall()
            return [self._row_to_trace(row) for row in rows]


# -------------------------
# Singleton accessor
# -------------------------
_rtr_lock = threading.Lock()
_rtr_instance: Optional[ReasoningTraceRepository] = None


def get_rtr() -> ReasoningTraceRepository:
    """Return a single global RTR instance (lazy init, thread-safe)."""
    global _rtr_instance
    if _rtr_instance is None:
        with _rtr_lock:
            if _rtr_instance is None:
                _rtr_instance = ReasoningTraceRepository()
    return _rtr_instance


from ml_core.loader import load_sector_data
from ml_core.predictors import (
    openai_qualitative_analysis,
    predict_price,
    predict_news_impact_price,
    confidence_score,
    get_market_sentiment_score,
)
from ml_core.vector_index import get_vector_index


class SectorAgent:
    def __init__(self, sector_name: str):
        self.sector_name = sector_name
        self.data = load_sector_data(sector_name)

    def qualitative_analysis(
        self, news_text: str, openai_api_key: str = None, input_type: str = "news"
    ):
        """
        Enhanced analysis combining qualitative and quantitative insights.
        Uses TF-IDF retriever for RAG over unstructured sector docs and
        basic predictors for quantitative signals.

        Args:
            news_text: The input text (news or query)
            openai_api_key: OpenAI API key for LLM calls
            input_type: "news" or "query" - determines if news impact should be applied
        """
        # RAG context using TF-IDF vector index
        vector_index = get_vector_index()
        rag_results = vector_index.search(
            news_text, top_k=5, sector_filter=self.sector_name
        )
        context_chunks = [r.get("text", "") for r in rag_results]
        context = "\n---\n".join(context_chunks) if context_chunks else ""

        # Quantitative signals from first available structured DF
        dfs = self.data.get("structured", {})
        baseline_price = 0.0
        news_impacted_price = 0.0
        conf = 0.5
        technical_indicators = {}
        sentiment_score = {"sentiment": 0.5, "strength": 0.5, "direction": "neutral"}

        if dfs:
            # Use the first available DataFrame
            first_df_key = list(dfs.keys())[0]
            first_df = dfs[first_df_key]

            if input_type == "news":
                # For news: get both baseline and news-impacted prices
                baseline_price, news_impacted_price, technical_indicators = (
                    predict_news_impact_price(
                        first_df, news_text, self.sector_name, openai_api_key
                    )
                )
            else:
                # For queries: get only baseline price (no news impact)
                baseline_price, technical_indicators = predict_price(first_df)
                news_impacted_price = baseline_price  # Same as baseline for queries

            conf = confidence_score(first_df, technical_indicators)
            sentiment_score = get_market_sentiment_score(technical_indicators)

        # Guard against NaNs
        if baseline_price is None or (
            isinstance(baseline_price, float) and baseline_price != baseline_price
        ):
            baseline_price = 0.0
        if news_impacted_price is None or (
            isinstance(news_impacted_price, float)
            and news_impacted_price != news_impacted_price
        ):
            news_impacted_price = baseline_price
        if conf is None or (isinstance(conf, float) and conf != conf):
            conf = 0.5

        # Calculate price change due to news
        price_change_percent = 0.0
        if baseline_price > 0:
            price_change_percent = (
                (news_impacted_price - baseline_price) / baseline_price
            ) * 100

        # Build quantitative analysis section based on input type
        if input_type == "news":
            quantitative_section = f"""
		Quantitative Analysis:
		- Baseline Price (no news): {baseline_price:.2f}
		- News-Impacted Price: {news_impacted_price:.2f}
		- Price Change from News: {price_change_percent:+.2f}%
		- Confidence Score: {conf:.2f}
		- Market Sentiment: {sentiment_score['direction']} ({sentiment_score['sentiment']:.2f})
		- RSI: {technical_indicators.get('rsi', 50):.1f}
		- MACD: {technical_indicators.get('macd', 0):.2f}
		- Support: {technical_indicators.get('support', 0):.2f}
		- Resistance: {technical_indicators.get('resistance', 0):.2f}
		- News Impact Confidence: {technical_indicators.get('news_impact_confidence', 0.5):.2f}
            """
        else:
            quantitative_section = f"""
		Quantitative Analysis:
		- Predicted Price: {baseline_price:.2f}
		- Confidence Score: {conf:.2f}
		- Market Sentiment: {sentiment_score['direction']} ({sentiment_score['sentiment']:.2f})
		- RSI: {technical_indicators.get('rsi', 50):.1f}
		- MACD: {technical_indicators.get('macd', 0):.2f}
		- Support: {technical_indicators.get('support', 0):.2f}
		- Resistance: {technical_indicators.get('resistance', 0):.2f}
            """

        prompt = f"""
		Sector: {self.sector_name}
		User question/news: {news_text}

		Retrieved context (RAG):
		{context}
{quantitative_section}

		Please provide:
		1) A brief, optimistic summary of upside impact (2-3 bullets)
		2) Key positive catalysts (2 bullets)
		3) Risks to monitor (1-2 bullets, concise)
		4) Suggested positioning or next step (1 short line)
		5) Confidence assessment based on technical indicators{f" and news impact" if input_type == "news" else ""}
		"""

        result = openai_qualitative_analysis(prompt, openai_api_key)

        return {
            "impact": result.get("impact", ""),
            "reasoning": result.get("reasoning", ""),
            "baseline_price": baseline_price,
            "news_impacted_price": news_impacted_price,
            "price_change_percent": price_change_percent,
            "confidence": conf,
            "technical_indicators": technical_indicators,
            "sentiment_score": sentiment_score,
            "rag_context": context_chunks,
            "rag_similarity_scores": [
                r.get("similarity_score", 0) for r in rag_results
            ],
        }
