#!/usr/bin/env python3
"""
Initialize the database with proper tables
"""

from ml_core.rtr import get_rtr


def main():
    print("Initializing database...")
    rtr = get_rtr()
    print("Database initialized successfully!")
    print(f"Database path: {rtr.db_path}")


if __name__ == "__main__":
    main()
