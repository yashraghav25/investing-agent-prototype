# Investment Decision Helper - ML Core

A sophisticated multi-agent system for investment decision support, combining qualitative analysis with quantitative predictions across multiple sectors.

## 🎯 Features

### Core Capabilities
- **Multi-Agent Architecture**: Specialized sector agents (IT, Real Estate, Energy, etc.)
- **Dual Analysis Pipeline**: Qualitative (LLM-based) + Quantitative (ML-based) analysis
- **RAG System**: Retrieval-Augmented Generation using FAISS vector search
- **Chat History**: Persistent conversation tracking with defensive analysis
- **Technical Indicators**: Comprehensive technical analysis (RSI, MACD, Bollinger Bands, etc.)
- **Confidence Scoring**: Multi-factor confidence assessment for predictions

### Sectors Covered
- **IT**: Technology services, software, digital transformation
- **Real Estate**: Property development, REITs, construction
- **Energy Oil Gas**: Oil & gas companies, renewable energy, utilities
- **Silver Gold**: Precious metals, commodities trading
- **Foreign Exchange**: Currency pairs, forex trading
- **Bond Interest Rates**: Government bonds, fixed income

## 🏗️ Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Master Agent  │────│  Sector Agents   │────│   Data Lake     │
│                 │    │                  │    │                 │
│ • Weightage     │    │ • Qualitative    │    │ • Structured    │
│ • Orchestration │    │ • Quantitative   │    │ • Unstructured  │
│ • Chat History  │    │ • Technical       │    │ • Metadata      │
└─────────────────┘    └──────────────────┘    └─────────────────┘
         │                       │                       │
         └───────────────────────┼───────────────────────┘
                                 │
                    ┌─────────────┴─────────────┐
                    │                           │
            ┌───────▼───────┐         ┌────────▼────────┐dont change 
            │ Vector Index   │         │ Reasoning Trace │
            │ (FAISS)       │         │ Repository     │
            │               │         │ (SQLite)       │
            └───────────────┘         └────────────────┘
```

## 🚀 Quick Start

### Prerequisites
- Python 3.8+
- OpenAI API key (optional, for enhanced analysis)

### Installation

#### Linux/Mac:
```bash
chmod +x setup.sh
./setup.sh
```

#### Windows:
```cmd
setup.bat
```

#### Manual Installation:
```bash
# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

### Running the System

#### Start the Server:
```bash
python run_ml_core.py --mode server
```

#### Test the System:
```bash
python run_ml_core.py --mode test
```

#### Initialize Vector Index Only:
```bash
python run_ml_core.py --mode init
```

## 📡 API Endpoints

### News Analysis
```bash
POST /analyze/news
{
    "text": "Apple announces new AI features for iPhone",
    "openai_api_key": "optional-key",
    "session_id": "optional-session-id"
}
```

### Query Analysis
```bash
POST /analyze/query
{
    "text": "What are the best IT stocks to invest in?",
    "openai_api_key": "optional-key",
    "session_id": "optional-session-id"
}
```

### Follow-up Questions
```bash
POST /chat/follow-up
{
    "session_id": "session-id-from-previous-analysis",
    "question": "Can you explain your reasoning for the IT sector recommendation?",
    "openai_api_key": "optional-key"
}
```

### Health Check
```bash
GET /health
```

### Available Sectors
```bash
GET /sectors
```

## 🔧 Configuration

### Environment Variables
```bash
export OPENAI_API_KEY="your-openai-api-key"  # Optional
```

### Data Lake Structure
```
data_lake/
├── structured/          # CSV files with OHLCV data
│   ├── TCS.csv
│   ├── INFY.csv
│   └── ...
├── unstructured/        # Text files with sector information
│   ├── IT.txt
│   ├── REAL_ESTATE_2025.txt
│   └── ...
└── meta/               # Metadata files
    └── stocks_meta.csv
```

## 🧠 How It Works

### 1. Input Processing
- **News**: Analyzed for sector relevance using LLM-based weightage assignment
- **Queries**: Broad analysis across all sectors with equal weighting

### 2. Sector Analysis
Each sector agent performs:
- **RAG Retrieval**: Finds relevant context from unstructured data
- **Technical Analysis**: Calculates 20+ technical indicators
- **Price Prediction**: ML-based price forecasting using ensemble methods
- **Confidence Scoring**: Multi-factor confidence assessment
- **Sentiment Analysis**: Market sentiment scoring

### 3. Response Generation
- **Synthesis**: Master agent combines sector analyses
- **Recommendation**: Generates investment recommendations
- **Trace Storage**: Stores complete analysis trace for follow-ups

### 4. Follow-up Handling
- **Defensive Analysis**: References previous analysis
- **Context Awareness**: Uses chat history for consistency
- **Evidence-Based**: Defends recommendations with data

## 📊 Technical Indicators

The system calculates comprehensive technical indicators:
- **Moving Averages**: SMA (5, 20, 50), EMA (12, 26)
- **Momentum**: RSI, MACD, Price Momentum
- **Volatility**: Bollinger Bands, Volatility measures
- **Volume**: Volume ratios, Volume SMA
- **Support/Resistance**: Dynamic levels based on recent highs/lows

## 🔍 Confidence Scoring

Confidence is calculated using multiple factors:
- **Data Quality**: Amount of historical data available
- **Volatility**: Lower volatility = higher confidence
- **RSI Position**: Extreme RSI values reduce confidence
- **Volume Patterns**: Normal volume patterns increase confidence
- **Trend Consistency**: Consistency between short and long-term trends
- **Bollinger Position**: Position within Bollinger Bands

## 🛠️ Development

### Project Structure
```
ml_core/
├── app.py              # FastAPI application
├── master_agent.py     # Master orchestration agent
├── sector_agent.py    # Individual sector agents
├── predictors.py       # Technical analysis and ML models
├── vector_index.py     # FAISS vector search
├── rag_retriever.py    # Legacy RAG (deprecated)
├── rtr.py             # Reasoning Trace Repository
├── loader.py          # Data loading utilities
└── __init__.py
```

### Adding New Sectors
1. Add sector to `SECTORS` list in `master_agent.py`
2. Update `SECTOR_FILES` mapping in `loader.py`
3. Add sector-specific data files to `data_lake/`
4. Rebuild vector index: `python run_ml_core.py --mode init`

### Customizing Technical Indicators
Modify `calculate_technical_indicators()` in `predictors.py` to add new indicators.

## 🚀 Deployment

### Docker Deployment
```bash
# Build image
docker build -t investment-helper .

# Run container
docker run -p 8000:8000 -e OPENAI_API_KEY=your-key investment-helper
```

### Production Deployment
```bash
# Using Gunicorn
gunicorn ml_core.app:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```

## 🧪 Testing

### Unit Tests
```bash
pytest tests/
```

### Integration Tests
```bash
python run_ml_core.py --mode test
```

### Manual Testing
```bash
# Test news analysis
curl -X POST "http://localhost:8000/analyze/news" \
     -H "Content-Type: application/json" \
     -d '{"text": "Tesla announces new battery technology"}'

# Test query analysis
curl -X POST "http://localhost:8000/analyze/query" \
     -H "Content-Type: application/json" \
     -d '{"text": "What are the best renewable energy stocks?"}'
```

## 📈 Performance

### Optimization Features
- **Lazy Loading**: Vector index loaded only when needed
- **Caching**: Technical indicators cached per session
- **Parallel Processing**: Sector analyses can run in parallel
- **Efficient Storage**: SQLite for fast trace retrieval

### Scalability
- **Horizontal Scaling**: Stateless design allows multiple instances
- **Database Scaling**: SQLite can be replaced with PostgreSQL
- **Vector Search**: FAISS supports millions of documents
- **Model Optimization**: Lightweight models for fast inference

## 🔒 Security

- **API Key Management**: Secure handling of OpenAI API keys
- **Input Validation**: Pydantic models for request validation
- **Error Handling**: Comprehensive error handling and logging
- **Rate Limiting**: Built-in rate limiting capabilities

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📞 Support

For questions and support:
- Create an issue in the repository
- Check the documentation
- Review the test cases for examples

---

**Built with ❤️ for intelligent investment decision support**
