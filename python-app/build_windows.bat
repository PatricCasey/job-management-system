@echo off
echo ==================================================
echo  ResumeAI - Windows Build Script
echo ==================================================
echo.

:: Try Python 3.12 first, then fall back to generic python
set PYTHON_CMD=
where py >nul 2>&1
if not errorlevel 1 (
    py -3.12 --version >nul 2>&1
    if not errorlevel 1 (
        set PYTHON_CMD=py -3.12
        echo Using Python 3.12 via py launcher
    )
)
if "%PYTHON_CMD%"=="" (
    python --version >nul 2>&1
    if errorlevel 1 (
        echo ERROR: Python is not installed or not in PATH.
        echo Please install Python 3.12 from https://www.python.org/downloads/
        echo Make sure to check "Add Python to PATH" during installation.
        pause
        exit /b 1
    )
    set PYTHON_CMD=python
    echo Using default Python
)

%PYTHON_CMD% --version

:: Clean previous build artifacts
echo.
echo [1/5] Cleaning previous build...
if exist venv rmdir /s /q venv
if exist build rmdir /s /q build
if exist dist rmdir /s /q dist

echo [2/5] Creating virtual environment...
%PYTHON_CMD% -m venv venv
call venv\Scripts\activate.bat

echo [3/5] Installing dependencies...
pip install --upgrade pip
pip install PyQt6==6.7.1 PyQt6-Qt6==6.7.3 requests>=2.31.0 pyinstaller>=6.0.0 PyMuPDF>=1.24.0

echo [4/5] Building ResumeAI.exe...
echo NOTE: If antivirus blocks the build, add this folder as an exclusion in Windows Security.
echo.
pyinstaller --name=ResumeAI --onefile --windowed --clean --noconfirm --noupx ^
    --add-data "config.py;." ^
    --add-data "api_client.py;." ^
    --collect-all PyQt6 ^
    --collect-all pymupdf ^
    --hidden-import=PyQt6 ^
    --hidden-import=PyQt6.QtWidgets ^
    --hidden-import=PyQt6.QtCore ^
    --hidden-import=PyQt6.QtGui ^
    --hidden-import=fitz ^
    --hidden-import=pymupdf ^
    main.py

echo [5/5] Build complete!
echo ==================================================

if exist dist\ResumeAI.exe (
    echo.
    echo SUCCESS! ResumeAI.exe created at:
    echo   %cd%\dist\ResumeAI.exe
    echo.
    echo You can copy dist\ResumeAI.exe anywhere and run it.
) else (
    echo.
    echo BUILD FAILED. Common fixes:
    echo   1. Add this folder as a Windows Defender exclusion
    echo   2. Close any open ResumeAI.exe instances
    echo   3. Close File Explorer windows pointing to the dist folder
    echo   4. Install Python 3.12 instead of 3.13
)

echo.
pause
