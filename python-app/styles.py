# Color scheme matching the React frontend
COLORS = {
    "primary": "#1565c0",
    "primary_light": "#5e92f3",
    "primary_dark": "#0d47a1",
    "secondary": "#0d47a1",
    "background": "#f0f4f8",
    "white": "#ffffff",
    "black": "#263238",
    "gray": "#78909c",
    "light_gray": "#90a4ae",
    "error": "#c62828",
    "error_bg": "#fce4ec",
    "success": "#2e7d32",
    "success_bg": "#e8f5e9",
}

# Main stylesheet
STYLESHEET = """
QMainWindow, QWidget {
    background-color: #f0f4f8;
    font-family: "Segoe UI", "Inter", "Roboto", sans-serif;
}

QLabel {
    color: #263238;
}

QLineEdit, QTextEdit {
    background-color: #f8fafc;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 10px 12px;
    font-size: 14px;
    color: #263238;
}

QLineEdit:focus, QTextEdit:focus {
    border: 2px solid #1565c0;
}

QLineEdit:hover, QTextEdit:hover {
    border-color: #90caf9;
}

QPushButton {
    background-color: #1565c0;
    color: white;
    border: none;
    border-radius: 10px;
    padding: 12px 24px;
    font-size: 14px;
    font-weight: 600;
}

QPushButton:hover {
    background-color: #0d47a1;
}

QPushButton:pressed {
    background-color: #002171;
}

QPushButton:disabled {
    background-color: #b0bec5;
}

QPushButton#secondary {
    background-color: transparent;
    color: #1565c0;
    border: 1px solid #bbdefb;
}

QPushButton#secondary:hover {
    background-color: #e3f2fd;
    border-color: #1565c0;
}

QScrollArea {
    border: none;
    background-color: transparent;
}

QScrollBar:vertical {
    background-color: #f0f4f8;
    width: 10px;
    border-radius: 5px;
}

QScrollBar::handle:vertical {
    background-color: #b0bec5;
    border-radius: 5px;
    min-height: 30px;
}

QScrollBar::handle:vertical:hover {
    background-color: #90a4ae;
}

QTabWidget::pane {
    border: none;
    background-color: transparent;
}

QTabBar::tab {
    background-color: transparent;
    color: rgba(255, 255, 255, 0.7);
    padding: 10px 20px;
    border: none;
    font-weight: 500;
}

QTabBar::tab:selected {
    color: white;
    background-color: rgba(255, 255, 255, 0.15);
    border-radius: 8px;
    font-weight: 700;
}

QTabBar::tab:hover {
    background-color: rgba(255, 255, 255, 0.1);
    color: white;
}

QComboBox {
    background-color: #f8fafc;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 10px 12px;
    font-size: 14px;
}

QComboBox:focus {
    border: 2px solid #1565c0;
}

QComboBox::drop-down {
    border: none;
    padding-right: 10px;
}

QMessageBox {
    background-color: white;
}

QMessageBox QLabel {
    color: #263238;
}
"""

# Card style for panels
CARD_STYLE = """
    background-color: white;
    border-radius: 16px;
    border: 1px solid rgba(0, 0, 0, 0.06);
"""

# Header bar style
HEADER_STYLE = """
    background: qlineargradient(x1:0, y1:0, x2:1, y2:0,
        stop:0 #0d47a1, stop:0.5 #1565c0, stop:1 #1976d2);
"""

# Accent bar style
ACCENT_BAR_STYLE = """
    background: qlineargradient(x1:0, y1:0, x2:1, y2:0,
        stop:0 #0d47a1, stop:0.33 #1565c0, stop:0.66 #1976d2, stop:1 #42a5f5);
"""
