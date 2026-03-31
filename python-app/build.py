#!/usr/bin/env python3
"""
Build script for ResumeAI desktop application
Works on both Windows and Linux
"""

import subprocess
import sys
import os


def main():
    print("=" * 50)
    print("ResumeAI Build Script")
    print("=" * 50)

    # Check if we're in the right directory
    if not os.path.exists("main.py"):
        print("Error: main.py not found. Run this script from the python-app directory.")
        sys.exit(1)

    # Install dependencies
    print("\n[1/3] Installing dependencies...")
    subprocess.run([sys.executable, "-m", "pip", "install", "-r", "requirements.txt"], check=True)

    # Determine path separator for --add-data
    sep = ";" if sys.platform == "win32" else ":"

    # Run PyInstaller
    print("\n[2/3] Building executable...")
    pyinstaller_args = [
        sys.executable, "-m", "PyInstaller",
        "--name=ResumeAI",
        "--onefile",
        "--windowed",
        "--clean",
        "--noconfirm",
        "--noupx",
        # Add data files
        f"--add-data=config.py{sep}.",
        f"--add-data=api_client.py{sep}.",
        # Collect all DLLs and plugins for PyQt6 and PyMuPDF
        "--collect-all=PyQt6",
        "--collect-all=pymupdf",
        # Hidden imports
        "--hidden-import=PyQt6",
        "--hidden-import=PyQt6.QtWidgets",
        "--hidden-import=PyQt6.QtCore",
        "--hidden-import=PyQt6.QtGui",
        "--hidden-import=fitz",
        "--hidden-import=pymupdf",
        "main.py"
    ]

    subprocess.run(pyinstaller_args, check=True)

    print("\n[3/3] Build complete!")
    print("=" * 50)

    # Show output location
    if sys.platform == "win32":
        exe_path = os.path.join("dist", "ResumeAI.exe")
    else:
        exe_path = os.path.join("dist", "ResumeAI")

    if os.path.exists(exe_path):
        print(f"Executable created at: {os.path.abspath(exe_path)}")
    else:
        print("Warning: Executable not found. Check for build errors above.")

    print("\nIMPORTANT: Before running the app, update the API_BASE_URL in config.py")
    print("to point to your server (e.g., http://your-server-ip:5000/api)")


if __name__ == "__main__":
    main()
