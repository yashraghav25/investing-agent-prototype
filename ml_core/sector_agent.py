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
		You are a senior sector analyst writing a comprehensive market analysis. Create a detailed, professional report that is AT LEAST 500 words long.

		Sector: {self.sector_name}
		Input: {news_text}
		Input Type: {input_type}

		Retrieved Market Context:
		{context}

{quantitative_section}

		Write a comprehensive analysis that includes:

		1. EXECUTIVE SUMMARY (2-3 paragraphs)
		   - Overall sector outlook and key implications
		   - Primary market drivers and their expected impact
		   - Summary of price predictions and confidence levels

		2. QUANTITATIVE ANALYSIS
		   - Detailed technical analysis with specific price levels
		   - Market sentiment indicators (RSI, MACD, support/resistance)
		   - Price predictions with clear explanation of methodology
		   - Confidence assessment based on technical factors

		3. QUALITATIVE ASSESSMENT
		   - Market context from retrieved information
		   - Key catalysts and their expected timeline
		   - Risk factors with potential impact assessment
		   - Cross-sector implications and second-order effects

		4. INVESTMENT IMPLICATIONS
		   - Specific recommendations with clear rationale
		   - Entry/exit strategies with price targets
		   - Risk management considerations
		   - Timeline expectations

		5. MONITORING & NEXT STEPS
		   - Key metrics to track
		   - Upcoming catalysts or events
		   - Scenario analysis and contingency plans

		Requirements:
		- Write AT LEAST 500 words
		- Be specific about price levels, percentages, and timeframes
		- Combine quantitative data with qualitative insights seamlessly
		- Provide actionable investment advice
		- Use professional financial analysis language
		- Reference specific technical indicators and their implications

		Return ONLY the comprehensive analysis text - no bullet points, no separate sections, just one flowing narrative.
		"""

        result = openai_qualitative_analysis(prompt, openai_api_key)

        # Extract the analysis text
        analysis_text = ""
        if isinstance(result, dict):
            for k in ("impact", "text", "response", "result"):
                if k in result and isinstance(result[k], str):
                    analysis_text = result[k]
                    break
        elif isinstance(result, str):
            analysis_text = result

        # If no analysis generated, create a fallback
        if not analysis_text or len(analysis_text.strip()) < 100:
            analysis_text = f"""
Sector Analysis: {self.sector_name}

Based on the current market conditions and available data, the {self.sector_name} sector shows {sentiment_score.get('direction', 'neutral')} sentiment with a confidence level of {conf:.2f}.

Technical indicators suggest {f'a baseline price prediction of {baseline_price:.2f}' if baseline_price else 'mixed technical signals'}{f' with a news-adjusted prediction of {news_impacted_price:.2f} representing a {price_change_percent:+.2f}% change' if input_type == 'news' and news_impacted_price and price_change_percent else ''}.

The RSI at {technical_indicators.get('rsi', 50):.1f} indicates {f'overbought conditions' if technical_indicators.get('rsi', 50) > 70 else f'oversold conditions' if technical_indicators.get('rsi', 50) < 30 else 'neutral momentum'}. Support and resistance levels are identified at {technical_indicators.get('support', 0):.2f} and {technical_indicators.get('resistance', 0):.2f} respectively.

Market context suggests {context[:200] if context else 'limited additional information available'}. Key considerations include {f'potential price volatility due to news impact' if input_type == 'news' else 'technical momentum factors'} and overall market sentiment trends.

Investment implications center around {f'taking advantage of news-driven price movements' if input_type == 'news' and price_change_percent else 'positioning based on technical levels'}. Risk management should focus on the identified support/resistance levels with appropriate stop-loss positioning.

Continued monitoring of technical indicators, market sentiment, and {f'news flow impact' if input_type == 'news' else 'sector-specific developments'} is recommended for optimal positioning.
"""

        return analysis_text
