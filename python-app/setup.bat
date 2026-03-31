@echo off
REM ResumeAI Python App Setup Script for Windows

echo ========================================
echo ResumeAI Desktop App - Setup Script
echo ========================================

REM Check for Python
python --version >nul 2>&1
if errorlevel 1 (
    echo Error: Python is not installed or not in PATH.
    echo Please install Python from https://python.org
    pause
    exit /b 1
)

echo.
echo [1/4] Creating virtual environment...
python -m venv venv

echo [2/4] Activating virtual environment...
call venv\Scripts\activate.bat

echo [3/4] Upgrading pip...
python -m pip install --upgrade pip

echo [4/4] Installing dependencies...
pip install -r requirements.txt

echo.
echo ========================================
echo Setup complete!
echo ========================================
echo.
echo To run the app:
echo   venv\Scripts\activate.bat
echo   python main.py
echo.
echo To build executable:
echo   venv\Scripts\activate.bat
echo   python build.py
echo.
echo IMPORTANT: Update API_BASE_URL in config.py to your VPS address!
echo.
pause
