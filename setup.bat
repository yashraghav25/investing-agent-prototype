@echo off
REM Investment Decision Helper - Setup Script for Windows

echo 🎯 Investment Decision Helper - Setup
echo =====================================

REM Check Python version
python --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Python not found. Please install Python 3.8+
    exit /b 1
)

echo ✅ Python detected

REM Create virtual environment if it doesn't exist
if not exist "venv" (
    echo 🔧 Creating virtual environment...
    python -m venv venv
)

REM Activate virtual environment
echo 🔧 Activating virtual environment...
call venv\Scripts\activate.bat

REM Upgrade pip
echo 🔧 Upgrading pip...
python -m pip install --upgrade pip

REM Install dependencies
echo 🔧 Installing dependencies...
pip install -r ml_core/requirements.txt

REM Check if data lake exists
if not exist "data_lake" (
    echo ❌ Error: data_lake directory not found!
    echo    Please ensure the data_lake directory exists with structured and unstructured data.
    exit /b 1
)

echo ✅ Setup completed successfully!
echo.
echo 🚀 To run the system:
echo    python run_ml_core.py --mode server
echo.
echo 🧪 To test the system:
echo    python run_ml_core.py --mode test
echo.
echo 🔧 To initialize vector index only:
echo    python run_ml_core.py --mode init
