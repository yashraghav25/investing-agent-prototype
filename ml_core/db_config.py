#!/usr/bin/env python3
"""
Database Configuration and Management for Reasoning Traces
This module provides utilities to configure, inspect, and manage the reasoning_traces.db SQLite database.
"""

import sqlite3
import json
import os
from datetime import datetime
from typing import Dict, List, Optional, Any

try:
    import pandas as pd

    PANDAS_AVAILABLE = True
except ImportError:
    PANDAS_AVAILABLE = False


class ReasoningTracesDB:
    """Manages the reasoning traces SQLite database operations."""

    def __init__(self, db_path: str = "reasoning_traces.db"):
        """Initialize the database connection."""
        self.db_path = db_path
        self.ensure_db_exists()

    def ensure_db_exists(self):
        """Ensure the database and tables exist."""
        with sqlite3.connect(self.db_path) as conn:
            cursor = conn.cursor()

            # Create analysis_traces table
            cursor.execute(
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
                )
            """
            )

            # Create chat_history table
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS chat_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    session_id TEXT NOT NULL,
                    timestamp TEXT NOT NULL,
                    question TEXT NOT NULL,
                    answer TEXT NOT NULL,
                    trace_id INTEGER,
                    FOREIGN KEY (trace_id) REFERENCES analysis_traces (id)
                )
            """
            )

            # Create indexes for better performance
            cursor.execute(
                "CREATE INDEX IF NOT EXISTS idx_traces_session ON analysis_traces(session_id)"
            )
            cursor.execute(
                "CREATE INDEX IF NOT EXISTS idx_traces_timestamp ON analysis_traces(timestamp)"
            )
            cursor.execute(
                "CREATE INDEX IF NOT EXISTS idx_chat_session ON chat_history(session_id)"
            )

            conn.commit()

    def insert_analysis_trace(
        self,
        session_id: str,
        input_type: str,
        input_text: str,
        master_weights: Dict[str, float],
        sector_analyses: Dict[str, Any],
        final_response: str,
        confidence_scores: Dict[str, float],
    ) -> int:
        """Insert a new analysis trace and return the trace ID."""
        timestamp = datetime.now().isoformat()

        with sqlite3.connect(self.db_path) as conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                INSERT INTO analysis_traces
                (session_id, timestamp, input_type, input_text, master_weights,
                 sector_analyses, final_response, confidence_scores)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
                (
                    session_id,
                    timestamp,
                    input_type,
                    input_text,
                    json.dumps(master_weights),
                    json.dumps(sector_analyses),
                    final_response,
                    json.dumps(confidence_scores),
                ),
            )
            trace_id = cursor.lastrowid
            conn.commit()
            return trace_id

    def insert_chat_entry(
        self,
        session_id: str,
        question: str,
        answer: str,
        trace_id: Optional[int] = None,
    ) -> int:
        """Insert a new chat entry and return the entry ID."""
        timestamp = datetime.now().isoformat()

        with sqlite3.connect(self.db_path) as conn:
            cursor = conn.cursor()
            cursor.execute(
                """
                INSERT INTO chat_history
                (session_id, timestamp, question, answer, trace_id)
                VALUES (?, ?, ?, ?, ?)
            """,
                (session_id, timestamp, question, answer, trace_id),
            )
            entry_id = cursor.lastrowid
            conn.commit()
            return entry_id

    def get_analysis_traces(
        self, session_id: Optional[str] = None, limit: int = 100
    ) -> List[Dict]:
        """Retrieve analysis traces, optionally filtered by session_id."""
        with sqlite3.connect(self.db_path) as conn:
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()

            if session_id:
                cursor.execute(
                    """
                    SELECT * FROM analysis_traces
                    WHERE session_id = ?
                    ORDER BY timestamp DESC
                    LIMIT ?
                """,
                    (session_id, limit),
                )
            else:
                cursor.execute(
                    """
                    SELECT * FROM analysis_traces
                    ORDER BY timestamp DESC
                    LIMIT ?
                """,
                    (limit,),
                )

            rows = cursor.fetchall()
            return [dict(row) for row in rows]

    def get_chat_history(self, session_id: str, limit: int = 50) -> List[Dict]:
        """Retrieve chat history for a specific session."""
        with sqlite3.connect(self.db_path) as conn:
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()
            cursor.execute(
                """
                SELECT * FROM chat_history
                WHERE session_id = ?
                ORDER BY timestamp DESC
                LIMIT ?
            """,
                (session_id, limit),
            )

            rows = cursor.fetchall()
            return [dict(row) for row in rows]

    def get_session_summary(self, session_id: str) -> Dict[str, Any]:
        """Get a summary of a session including traces and chat history."""
        traces = self.get_analysis_traces(session_id)
        chat_history = self.get_chat_history(session_id)

        return {
            "session_id": session_id,
            "total_traces": len(traces),
            "total_chat_entries": len(chat_history),
            "first_activity": traces[-1]["timestamp"] if traces else None,
            "last_activity": traces[0]["timestamp"] if traces else None,
            "input_types": list(set(trace["input_type"] for trace in traces)),
            "traces": traces,
            "chat_history": chat_history,
        }

    def get_database_stats(self) -> Dict[str, Any]:
        """Get overall database statistics."""
        with sqlite3.connect(self.db_path) as conn:
            cursor = conn.cursor()

            # Get trace counts
            cursor.execute("SELECT COUNT(*) FROM analysis_traces")
            total_traces = cursor.fetchone()[0]

            cursor.execute("SELECT COUNT(DISTINCT session_id) FROM analysis_traces")
            unique_sessions = cursor.fetchone()[0]

            # Get chat counts
            cursor.execute("SELECT COUNT(*) FROM chat_history")
            total_chats = cursor.fetchone()[0]

            # Get input type distribution
            cursor.execute(
                """
                SELECT input_type, COUNT(*) as count
                FROM analysis_traces
                GROUP BY input_type
            """
            )
            input_type_dist = dict(cursor.fetchall())

            # Get recent activity (last 24 hours)
            cursor.execute(
                """
                SELECT COUNT(*) FROM analysis_traces
                WHERE datetime(timestamp) > datetime('now', '-1 day')
            """
            )
            recent_traces = cursor.fetchone()[0]

            return {
                "total_traces": total_traces,
                "unique_sessions": unique_sessions,
                "total_chat_entries": total_chats,
                "input_type_distribution": input_type_dist,
                "recent_traces_24h": recent_traces,
                "database_size_mb": (
                    os.path.getsize(self.db_path) / (1024 * 1024)
                    if os.path.exists(self.db_path)
                    else 0
                ),
            }

    def cleanup_old_data(self, days_to_keep: int = 30):
        """Remove data older than specified days."""
        cutoff_date = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
        cutoff_date = cutoff_date.replace(day=cutoff_date.day - days_to_keep)
        cutoff_str = cutoff_date.isoformat()

        with sqlite3.connect(self.db_path) as conn:
            cursor = conn.cursor()

            # Delete old traces
            cursor.execute(
                "DELETE FROM analysis_traces WHERE timestamp < ?", (cutoff_str,)
            )
            deleted_traces = cursor.rowcount

            # Delete old chat entries
            cursor.execute(
                "DELETE FROM chat_history WHERE timestamp < ?", (cutoff_str,)
            )
            deleted_chats = cursor.rowcount

            conn.commit()

            return {
                "deleted_traces": deleted_traces,
                "deleted_chat_entries": deleted_chats,
                "cutoff_date": cutoff_str,
            }

    def export_session_data(
        self, session_id: str, output_file: Optional[str] = None
    ) -> str:
        """Export session data to JSON file."""
        if not output_file:
            output_file = (
                f"session_{session_id}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
            )

        session_data = self.get_session_summary(session_id)

        with open(output_file, "w", encoding="utf-8") as f:
            json.dump(session_data, f, indent=2, ensure_ascii=False)

        return output_file

    def export_all_data(self, output_file: Optional[str] = None) -> str:
        """Export all database data to JSON file."""
        if not output_file:
            output_file = f"reasoning_traces_export_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"

        all_traces = self.get_analysis_traces(limit=10000)  # Large limit to get all

        # Get all unique sessions
        session_ids = list(set(trace["session_id"] for trace in all_traces))

        export_data = {
            "export_timestamp": datetime.now().isoformat(),
            "database_stats": self.get_database_stats(),
            "sessions": {},
        }

        for session_id in session_ids:
            export_data["sessions"][session_id] = self.get_session_summary(session_id)

        with open(output_file, "w", encoding="utf-8") as f:
            json.dump(export_data, f, indent=2, ensure_ascii=False)

        return output_file


def main():
    """CLI interface for database management."""
    import argparse

    parser = argparse.ArgumentParser(description="Manage Reasoning Traces Database")
    parser.add_argument(
        "--db-path", default="reasoning_traces.db", help="Database file path"
    )

    subparsers = parser.add_subparsers(dest="command", help="Available commands")

    # Stats command
    subparsers.add_parser("stats", help="Show database statistics")

    # Session command
    session_parser = subparsers.add_parser("session", help="Show session details")
    session_parser.add_argument("session_id", help="Session ID to inspect")

    # Export commands
    subparsers.add_parser("export-all", help="Export all data to JSON")
    export_session_parser = subparsers.add_parser(
        "export-session", help="Export session data"
    )
    export_session_parser.add_argument("session_id", help="Session ID to export")

    # Cleanup command
    cleanup_parser = subparsers.add_parser("cleanup", help="Clean up old data")
    cleanup_parser.add_argument("--days", type=int, default=30, help="Days to keep")

    args = parser.parse_args()

    if not args.command:
        parser.print_help()
        return

    db = ReasoningTracesDB(args.db_path)

    if args.command == "stats":
        stats = db.get_database_stats()
        print("Database Statistics:")
        print(f"Total Traces: {stats['total_traces']}")
        print(f"Unique Sessions: {stats['unique_sessions']}")
        print(f"Total Chat Entries: {stats['total_chat_entries']}")
        print(f"Database Size: {stats['database_size_mb']:.2f} MB")
        print(f"Recent Traces (24h): {stats['recent_traces_24h']}")
        print("\nInput Type Distribution:")
        for input_type, count in stats["input_type_distribution"].items():
            print(f"  {input_type}: {count}")

    elif args.command == "session":
        session_data = db.get_session_summary(args.session_id)
        print(f"Session: {args.session_id}")
        print(f"Total Traces: {session_data['total_traces']}")
        print(f"Total Chat Entries: {session_data['total_chat_entries']}")
        print(f"First Activity: {session_data['first_activity']}")
        print(f"Last Activity: {session_data['last_activity']}")
        print(f"Input Types: {session_data['input_types']}")

    elif args.command == "export-all":
        output_file = db.export_all_data()
        print(f"Exported all data to: {output_file}")

    elif args.command == "export-session":
        output_file = db.export_session_data(args.session_id)
        print(f"Exported session data to: {output_file}")

    elif args.command == "cleanup":
        result = db.cleanup_old_data(args.days)
        print(f"Cleanup completed:")
        print(f"Deleted traces: {result['deleted_traces']}")
        print(f"Deleted chat entries: {result['deleted_chat_entries']}")
        print(f"Cutoff date: {result['cutoff_date']}")


if __name__ == "__main__":
    main()
