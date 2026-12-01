#!/usr/bin/env python3
"""
Investment Decision Helper - ML Core Runner

This script initializes and runs the ML core system with proper setup.
"""

import os
import sys
import argparse
from pathlib import Path

# Add the project root to Python path
project_root = Path(__file__).parent
sys.path.insert(0, str(project_root))

def setup_environment():
    """Setup environment variables and check dependencies"""
    print("🔧 Setting up environment...")
    
    # Load ml_core/.env if present (local development)
    try:
        from dotenv import load_dotenv

        load_dotenv(project_root / "ml_core" / ".env")
    except ImportError:
        pass

    # Check for xAI (Grok) API key
    if not os.getenv("XAI_API_KEY"):
        print("⚠️  Warning: XAI_API_KEY not set. LLM calls fall back to keyword heuristics.")
        print("   Set it in ml_core/.env (see ml_core/.env.example)")
    
    # Check data lake exists
    data_lake_path = project_root / "data_lake"
    if not data_lake_path.exists():
        print("❌ Error: data_lake directory not found!")
        print("   Please ensure the data_lake directory exists with structured and unstructured data.")
        return False
    
    print("✅ Environment setup complete")
    return True

def initialize_vector_index():
    """Initialize the vector index for RAG system"""
    print("🔍 Initializing vector index...")
    
    try:
        from ml_core.vector_index import build_vector_index
        from ml_core.master_agent import SECTORS
        
        build_vector_index(SECTORS)
        print("✅ Vector index initialized successfully")
        return True
    except Exception as e:
        print(f"❌ Error initializing vector index: {e}")
        return False

def run_server(host="0.0.0.0", port=8000, reload=False):
    """Run the FastAPI server"""
    print(f"🚀 Starting server on {host}:{port}")
    
    try:
        import uvicorn
        from ml_core.app import app
        
        uvicorn.run(
            app,
            host=host,
            port=port,
            reload=reload,
            log_level="info"
        )
    except Exception as e:
        print(f"❌ Error starting server: {e}")
        return False

def test_system():
    """Test the system with a sample query"""
    print("🧪 Testing system...")
    
    try:
        import asyncio
        from ml_core.master_agent import MasterAgent
        
        master_agent = MasterAgent()
        
        # Test news analysis
        test_news = "Apple announces new AI features for iPhone"
        print(f"Testing news analysis: '{test_news}'")
        
        result = asyncio.run(master_agent.analyze_news(test_news))
        print(f"✅ News analysis completed. Session ID: {result['session_id']}")
        
        # Test query analysis
        test_query = "What are the best IT stocks to invest in?"
        print(f"Testing query analysis: '{test_query}'")
        
        result = asyncio.run(master_agent.analyze_query(test_query))
        print(f"✅ Query analysis completed. Session ID: {result['session_id']}")
        
        print("✅ System test completed successfully")
        return True
        
    except Exception as e:
        print(f"❌ System test failed: {e}")
        return False

def main():
    parser = argparse.ArgumentParser(description="Investment Decision Helper ML Core")
    parser.add_argument("--mode", choices=["server", "test", "init"], default="server",
                       help="Mode to run: server, test, or init")
    parser.add_argument("--host", default="0.0.0.0", help="Host to bind server to")
    parser.add_argument("--port", type=int, default=8000, help="Port to bind server to")
    parser.add_argument("--reload", action="store_true", help="Enable auto-reload for development")
    
    args = parser.parse_args()
    
    print("🎯 Investment Decision Helper - ML Core")
    print("=" * 50)
    
    # Setup environment
    if not setup_environment():
        sys.exit(1)
    
    if args.mode == "init":
        print("🔧 Initialization mode")
        if initialize_vector_index():
            print("✅ Initialization completed successfully")
        else:
            sys.exit(1)
    
    elif args.mode == "test":
        print("🧪 Test mode")
        if initialize_vector_index() and test_system():
            print("✅ All tests passed")
        else:
            sys.exit(1)
    
    elif args.mode == "server":
        print("🚀 Server mode")
        if initialize_vector_index():
            run_server(args.host, args.port, args.reload)
        else:
            sys.exit(1)

if __name__ == "__main__":
    main()
