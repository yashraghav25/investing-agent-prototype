#!/usr/bin/env python3
"""
Test script for the Reasoning Traces Database Configuration
This script demonstrates how to use the db_config.py module.
"""

import sys
import os

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from db_config import ReasoningTracesDB
import json


def test_database_operations():
    """Test various database operations."""
    print("Testing Reasoning Traces Database Operations")
    print("=" * 50)

    # Initialize database
    db = ReasoningTracesDB("reasoning_traces.db")
    print("Database initialized")

    # Get current stats
    stats = db.get_database_stats()
    print(f"\nCurrent Database Statistics:")
    print(f"   Total Traces: {stats['total_traces']}")
    print(f"   Unique Sessions: {stats['unique_sessions']}")
    print(f"   Total Chat Entries: {stats['total_chat_entries']}")
    print(f"   Database Size: {stats['database_size_mb']:.2f} MB")
    print(f"   Recent Traces (24h): {stats['recent_traces_24h']}")

    if stats["input_type_distribution"]:
        print(f"\nInput Type Distribution:")
        for input_type, count in stats["input_type_distribution"].items():
            print(f"   {input_type}: {count}")

    # Get recent traces
    recent_traces = db.get_analysis_traces(limit=5)
    if recent_traces:
        print(f"\nRecent Analysis Traces:")
        for i, trace in enumerate(recent_traces, 1):
            print(f"   {i}. Session: {trace['session_id'][:8]}...")
            print(f"      Type: {trace['input_type']}")
            print(f"      Text: {trace['input_text'][:50]}...")
            print(f"      Time: {trace['timestamp']}")
            print()

    # Get unique sessions
    if stats["unique_sessions"] > 0:
        print(f"\nAvailable Sessions:")
        all_traces = db.get_analysis_traces(limit=1000)
        session_ids = list(set(trace["session_id"] for trace in all_traces))

        for i, session_id in enumerate(session_ids[:5], 1):  # Show first 5
            session_data = db.get_session_summary(session_id)
            print(f"   {i}. {session_id[:8]}...")
            print(f"      Traces: {session_data['total_traces']}")
            print(f"      Chat Entries: {session_data['total_chat_entries']}")
            print(f"      Input Types: {', '.join(session_data['input_types'])}")
            print(f"      Last Activity: {session_data['last_activity']}")
            print()

    print("Database operations test completed!")


def export_sample_data():
    """Export sample data for inspection."""
    print("\nExporting Sample Data")
    print("=" * 30)

    db = ReasoningTracesDB("reasoning_traces.db")

    # Export all data
    try:
        export_file = db.export_all_data()
        print(f"Exported all data to: {export_file}")

        # Show file size
        file_size = os.path.getsize(export_file) / 1024  # KB
        print(f"   File size: {file_size:.2f} KB")

    except Exception as e:
        print(f"Export failed: {e}")


def cleanup_demo():
    """Demonstrate cleanup functionality."""
    print("\nCleanup Demo")
    print("=" * 20)

    db = ReasoningTracesDB("reasoning_traces.db")

    # Show stats before cleanup
    stats_before = db.get_database_stats()
    print(f"Before cleanup: {stats_before['total_traces']} traces")

    # Cleanup data older than 1 day (for demo purposes)
    try:
        result = db.cleanup_old_data(days_to_keep=1)
        print(f"Cleanup completed:")
        print(f"   Deleted traces: {result['deleted_traces']}")
        print(f"   Deleted chat entries: {result['deleted_chat_entries']}")
        print(f"   Cutoff date: {result['cutoff_date']}")

        # Show stats after cleanup
        stats_after = db.get_database_stats()
        print(f"After cleanup: {stats_after['total_traces']} traces")

    except Exception as e:
        print(f"Cleanup failed: {e}")


if __name__ == "__main__":
    print("Reasoning Traces Database Configuration Test")
    print("=" * 60)

    try:
        # Test basic operations
        test_database_operations()

        # Export data
        export_sample_data()

        # Demo cleanup (commented out to preserve data)
        # cleanup_demo()

        print("\nAll tests completed successfully!")

    except Exception as e:
        print(f"\nTest failed: {e}")
        import traceback

        traceback.print_exc()
