#!/bin/bash
# Investment Decision Helper - Setup Script

echo "🎯 Investment Decision Helper - Setup"
echo "====================================="

# Check Python version
python_version=$(python3 --version 2>&1 | cut -d' ' -f2 | cut -d'.' -f1,2)
required_version="3.8"

if [ "$(printf '%s\n' "$required_version" "$python_version" | sort -V | head -n1)" = "$required_version" ]; then
    echo "✅ Python $python_version detected"
else
    echo "❌ Python 3.8+ required. Found: $python_version"
    exit 1
fi

# Create virtual environment if it doesn't exist
if [ ! -d "venv" ]; then
    echo "🔧 Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
echo "🔧 Activating virtual environment..."
source venv/bin/activate

# Upgrade pip
echo "🔧 Upgrading pip..."
pip install --upgrade pip

# Install dependencies
echo "🔧 Installing dependencies..."
pip install -r ml_core/requirements.txt

# Check if data lake exists
if [ ! -d "data_lake" ]; then
    echo "❌ Error: data_lake directory not found!"
    echo "   Please ensure the data_lake directory exists with structured and unstructured data."
    exit 1
fi

echo "✅ Setup completed successfully!"
echo ""
echo "🚀 To run the system:"
echo "   python run_ml_core.py --mode server"
echo ""
echo "🧪 To test the system:"
echo "   python run_ml_core.py --mode test"
echo ""
echo "🔧 To initialize vector index only:"
echo "   python run_ml_core.py --mode init"
