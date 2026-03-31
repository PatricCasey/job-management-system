#!/bin/bash
# ResumeAI Python App Setup Script

set -e

echo "========================================"
echo "ResumeAI Desktop App - Setup Script"
echo "========================================"

# Check for Python
if ! command -v python3 &> /dev/null; then
    echo "Error: Python 3 is not installed."
    exit 1
fi

echo "Python version: $(python3 --version)"

# Install python3-venv if needed (Ubuntu/Debian)
if ! python3 -m venv --help &> /dev/null 2>&1; then
    echo ""
    echo "python3-venv is required. Please install it with:"
    echo "  sudo apt install python3-venv python3-full"
    echo ""
    exit 1
fi

# Create virtual environment
echo ""
echo "[1/4] Creating virtual environment..."
python3 -m venv venv

# Activate venv
echo "[2/4] Activating virtual environment..."
source venv/bin/activate

# Upgrade pip
echo "[3/4] Upgrading pip..."
pip install --upgrade pip

# Install dependencies
echo "[4/4] Installing dependencies..."
pip install -r requirements.txt

echo ""
echo "========================================"
echo "Setup complete!"
echo "========================================"
echo ""
echo "To run the app:"
echo "  source venv/bin/activate"
echo "  python main.py"
echo ""
echo "To build executable:"
echo "  source venv/bin/activate"
echo "  python build.py"
echo ""
echo "IMPORTANT: Update API_BASE_URL in config.py to your VPS address!"
