# ml_core/rtr.py
import sqlite3
import json
import os
import threading
from datetime import datetime
from typing import Dict, List, Optional, Any
from dataclasses import dataclass, asdict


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
            # Configurable so a persistent disk (e.g. Render disk at /var/data) can be used.
            db_path = os.getenv("REASONING_DB_PATH") or os.path.join(
                os.path.dirname(__file__), "reasoning_traces.db"
            )
        self.db_path = db_path
        # ensure folder exists
        os.makedirs(os.path.dirname(self.db_path), exist_ok=True)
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

    def get_recent_traces_for_session(self, session_id, limit=3):
        """Get recent traces for a specific session."""
        return self.get_session_traces(session_id)[:limit]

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
