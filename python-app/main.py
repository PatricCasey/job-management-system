#!/usr/bin/env python3
"""
ResumeAI - Desktop Application
A Python desktop app matching the React frontend exactly
"""

import sys
import os
import re
import tempfile
from datetime import datetime
from typing import Optional

import fitz  # PyMuPDF

from PyQt6.QtWidgets import (
    QApplication, QMainWindow, QWidget, QVBoxLayout, QHBoxLayout,
    QLabel, QLineEdit, QTextEdit, QPushButton, QStackedWidget,
    QScrollArea, QFrame, QMessageBox, QFileDialog, QSpacerItem,
    QSizePolicy, QGridLayout, QDateEdit, QGraphicsDropShadowEffect, QComboBox
)
from PyQt6.QtCore import Qt, QThread, pyqtSignal, QDate, QSize, QPropertyAnimation, QEasingCurve, QTimer
from PyQt6.QtGui import QFont, QPixmap, QPalette, QColor, QIcon, QPainter, QLinearGradient, QBrush

from api_client import api
from config import APP_NAME


# ============== Styles ==============
COLORS = {
    "primary": "#1565c0",
    "primary_light": "#5e92f3",
    "primary_dark": "#0d47a1",
    "primary_darker": "#002171",
    "secondary": "#0d47a1",
    "background": "#f0f4f8",
    "background_gradient_start": "#e8edf5",
    "background_gradient_mid": "#d6e0f0",
    "background_gradient_end": "#c9d6e8",
    "white": "#ffffff",
    "black": "#263238",
    "text_dark": "#1a237e",
    "text_gray": "#78909c",
    "text_light_gray": "#90a4ae",
    "text_muted": "#546e7a",
    "border_light": "#e3f2fd",
    "border": "#e0e0e0",
    "input_bg": "#f8fafc",
    "error": "#c62828",
    "error_bg": "#fce4ec",
    "error_border": "#ef9a9a",
    "success": "#2e7d32",
    "success_bg": "#e8f5e9",
    "success_border": "#a5d6a7",
    "card_hover": "#90caf9",
    "divider": "#b0bec5",
    "chip_bg": "#e3f2fd",
}


def create_shadow(blur=20, offset_y=8, color=QColor(0, 0, 0, 30)):
    """Create drop shadow effect"""
    shadow = QGraphicsDropShadowEffect()
    shadow.setBlurRadius(blur)
    shadow.setXOffset(0)
    shadow.setYOffset(offset_y)
    shadow.setColor(color)
    return shadow


class WorkerThread(QThread):
    """Generic worker thread for API calls"""
    finished = pyqtSignal(object)
    error = pyqtSignal(str)

    def __init__(self, func, *args, **kwargs):
        super().__init__()
        self.func = func
        self.args = args
        self.kwargs = kwargs

    def run(self):
        try:
            result = self.func(*self.args, **self.kwargs)
            self.finished.emit(result)
        except Exception as e:
            self.error.emit(str(e))


class GradientWidget(QWidget):
    """Widget with gradient background"""
    def __init__(self, parent=None):
        super().__init__(parent)

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        gradient = QLinearGradient(0, 0, self.width() * 0.6, self.height())
        gradient.setColorAt(0, QColor(COLORS["background_gradient_start"]))
        gradient.setColorAt(0.4, QColor(COLORS["background_gradient_mid"]))
        gradient.setColorAt(1, QColor(COLORS["background_gradient_end"]))
        painter.fillRect(self.rect(), QBrush(gradient))


class AccentBar(QFrame):
    """Gradient accent bar at top of cards"""
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setFixedHeight(6)

    def paintEvent(self, event):
        painter = QPainter(self)
        gradient = QLinearGradient(0, 0, self.width(), 0)
        gradient.setColorAt(0, QColor("#0d47a1"))
        gradient.setColorAt(0.33, QColor("#1565c0"))
        gradient.setColorAt(0.66, QColor("#1976d2"))
        gradient.setColorAt(1, QColor("#42a5f5"))
        painter.fillRect(self.rect(), QBrush(gradient))


class HeaderBar(QFrame):
    """Gradient header bar"""
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setFixedHeight(64)

    def paintEvent(self, event):
        painter = QPainter(self)
        gradient = QLinearGradient(0, 0, self.width(), 0)
        gradient.setColorAt(0, QColor("#0d47a1"))
        gradient.setColorAt(0.5, QColor("#1565c0"))
        gradient.setColorAt(1, QColor("#1976d2"))
        painter.fillRect(self.rect(), QBrush(gradient))


class StyledLineEdit(QLineEdit):
    """Styled input field matching React MUI TextField"""
    def __init__(self, placeholder="", parent=None):
        super().__init__(parent)
        self.setPlaceholderText(placeholder)
        self.setStyleSheet(f"""
            QLineEdit {{
                background-color: {COLORS['input_bg']};
                border: 1px solid {COLORS['border']};
                border-radius: 10px;
                padding: 12px 16px;
                font-size: 14px;
                color: {COLORS['black']};
            }}
            QLineEdit:hover {{
                border-color: {COLORS['card_hover']};
            }}
            QLineEdit:focus {{
                border: 2px solid {COLORS['primary']};
                padding: 11px 15px;
            }}
        """)


class StyledTextEdit(QTextEdit):
    """Styled text area matching React MUI TextField multiline"""
    def __init__(self, placeholder="", parent=None):
        super().__init__(parent)
        self.setPlaceholderText(placeholder)
        self.setStyleSheet(f"""
            QTextEdit {{
                background-color: {COLORS['input_bg']};
                border: 1px solid {COLORS['border']};
                border-radius: 10px;
                padding: 12px 16px;
                font-size: 14px;
                color: {COLORS['black']};
            }}
            QTextEdit:hover {{
                border-color: {COLORS['card_hover']};
            }}
            QTextEdit:focus {{
                border: 2px solid {COLORS['primary']};
            }}
        """)


class StyledDateEdit(QDateEdit):
    """Styled date picker"""
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setCalendarPopup(True)
        self.setDisplayFormat("yyyy-MM")
        self.setStyleSheet(f"""
            QDateEdit {{
                background-color: {COLORS['input_bg']};
                border: 1px solid {COLORS['border']};
                border-radius: 10px;
                padding: 12px 16px;
                font-size: 14px;
                color: {COLORS['black']};
            }}
            QDateEdit:hover {{
                border-color: {COLORS['card_hover']};
            }}
            QDateEdit:focus {{
                border: 2px solid {COLORS['primary']};
            }}
            QDateEdit::drop-down {{
                border: none;
                padding-right: 10px;
            }}
        """)


class PrimaryButton(QPushButton):
    """Primary gradient button matching React MUI Button"""
    def __init__(self, text="", parent=None):
        super().__init__(text, parent)
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.setStyleSheet(f"""
            QPushButton {{
                background: qlineargradient(x1:0, y1:0, x2:1, y2:1,
                    stop:0 #0d47a1, stop:0.5 #1565c0, stop:1 #1976d2);
                color: white;
                border: none;
                border-radius: 10px;
                padding: 14px 24px;
                font-size: 15px;
                font-weight: 600;
            }}
            QPushButton:hover {{
                background: qlineargradient(x1:0, y1:0, x2:1, y2:1,
                    stop:0 #002171, stop:0.5 #0d47a1, stop:1 #1565c0);
            }}
            QPushButton:pressed {{
                background: qlineargradient(x1:0, y1:0, x2:1, y2:1,
                    stop:0 #002171, stop:0.5 #0d47a1, stop:1 #0d47a1);
            }}
            QPushButton:disabled {{
                background: #b0bec5;
            }}
        """)


class SecondaryButton(QPushButton):
    """Secondary outlined button"""
    def __init__(self, text="", parent=None):
        super().__init__(text, parent)
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.setStyleSheet(f"""
            QPushButton {{
                background-color: transparent;
                color: {COLORS['primary']};
                border: 1px solid #bbdefb;
                border-radius: 10px;
                padding: 12px 24px;
                font-size: 14px;
                font-weight: 600;
            }}
            QPushButton:hover {{
                background-color: {COLORS['border_light']};
                border-color: {COLORS['primary']};
            }}
        """)


class NavButton(QPushButton):
    """Navigation button for header"""
    def __init__(self, text="", parent=None):
        super().__init__(text, parent)
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.setCheckable(True)
        self._update_style()

    def _update_style(self):
        if self.isChecked():
            self.setStyleSheet("""
                QPushButton {
                    background-color: rgba(255, 255, 255, 0.15);
                    color: white;
                    border: none;
                    border-radius: 8px;
                    padding: 10px 20px;
                    font-size: 14px;
                    font-weight: 700;
                }
                QPushButton:hover {
                    background-color: rgba(255, 255, 255, 0.2);
                }
            """)
        else:
            self.setStyleSheet("""
                QPushButton {
                    background-color: transparent;
                    color: rgba(255, 255, 255, 0.7);
                    border: none;
                    border-radius: 8px;
                    padding: 10px 20px;
                    font-size: 14px;
                    font-weight: 500;
                }
                QPushButton:hover {
                    background-color: rgba(255, 255, 255, 0.1);
                    color: white;
                }
            """)

    def setChecked(self, checked):
        super().setChecked(checked)
        self._update_style()


class Card(QFrame):
    """Card container with shadow"""
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setStyleSheet(f"""
            QFrame {{
                background-color: {COLORS['white']};
                border-radius: 16px;
                border: none;
            }}
        """)
        self.setGraphicsEffect(create_shadow(40, 12, QColor(0, 0, 0, 20)))


class SectionCard(QFrame):
    """Section card with light background"""
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setStyleSheet(f"""
            QFrame {{
                background-color: #fafcff;
                border: 1px solid {COLORS['border_light']};
                border-radius: 10px;
                padding: 12px;
            }}
            QFrame:hover {{
                border-color: {COLORS['card_hover']};
            }}
        """)


class Chip(QLabel):
    """Chip/badge component"""
    def __init__(self, text="", color="primary", parent=None):
        super().__init__(text, parent)
        if color == "primary":
            bg = COLORS['chip_bg']
            fg = COLORS['primary']
        elif color == "success":
            bg = COLORS['success_bg']
            fg = COLORS['success']
        elif color == "error":
            bg = COLORS['error_bg']
            fg = COLORS['error']
        else:
            bg = COLORS['chip_bg']
            fg = COLORS['primary']

        self.setStyleSheet(f"""
            QLabel {{
                background-color: {bg};
                color: {fg};
                padding: 6px 12px;
                border-radius: 12px;
                font-size: 12px;
                font-weight: 600;
            }}
        """)


class Avatar(QLabel):
    """User avatar"""
    def __init__(self, letter="U", parent=None):
        super().__init__(letter, parent)
        self.setFixedSize(34, 34)
        self.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.setStyleSheet(f"""
            QLabel {{
                background-color: {COLORS['border_light']};
                color: {COLORS['primary_dark']};
                border-radius: 17px;
                font-size: 14px;
                font-weight: 700;
            }}
        """)


class IconBox(QFrame):
    """Icon container box"""
    def __init__(self, icon_text="", size=56, parent=None):
        super().__init__(parent)
        self.setFixedSize(size, size)

        layout = QVBoxLayout(self)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.setAlignment(Qt.AlignmentFlag.AlignCenter)

        icon = QLabel(icon_text)
        icon.setStyleSheet("color: white; font-size: 24px;")
        icon.setAlignment(Qt.AlignmentFlag.AlignCenter)
        layout.addWidget(icon)

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        gradient = QLinearGradient(0, 0, self.width(), self.height())
        gradient.setColorAt(0, QColor("#0d47a1"))
        gradient.setColorAt(1, QColor("#1976d2"))
        painter.setBrush(QBrush(gradient))
        painter.setPen(Qt.PenStyle.NoPen)
        painter.drawRoundedRect(self.rect(), 12, 12)


# ============== Pages ==============

class LoginPage(GradientWidget):
    """Login page matching React frontend"""
    login_success = pyqtSignal(dict)
    go_register = pyqtSignal()

    def __init__(self):
        super().__init__()
        self.worker = None
        self.init_ui()

    def init_ui(self):
        layout = QVBoxLayout(self)
        layout.setAlignment(Qt.AlignmentFlag.AlignCenter)

        # Card
        card = Card()
        card.setFixedWidth(420)
        card_layout = QVBoxLayout(card)
        card_layout.setContentsMargins(0, 0, 0, 0)
        card_layout.setSpacing(0)

        # Accent bar
        card_layout.addWidget(AccentBar())

        # Content
        content = QWidget()
        content_layout = QVBoxLayout(content)
        content_layout.setContentsMargins(32, 32, 32, 32)
        content_layout.setSpacing(0)

        # Icon box
        icon_container = QHBoxLayout()
        icon_container.setAlignment(Qt.AlignmentFlag.AlignCenter)
        icon_box = IconBox("📄", 56)
        icon_box.setGraphicsEffect(create_shadow(14, 4, QColor(13, 71, 161, 76)))
        icon_container.addWidget(icon_box)
        content_layout.addLayout(icon_container)

        content_layout.addSpacing(16)

        # Title
        title = QLabel("Welcome Back")
        title.setFont(QFont("Segoe UI", 20, QFont.Weight.ExtraBold))
        title.setStyleSheet(f"color: {COLORS['text_dark']};")
        title.setAlignment(Qt.AlignmentFlag.AlignCenter)
        content_layout.addWidget(title)

        content_layout.addSpacing(4)

        # Subtitle
        subtitle = QLabel("Sign in to your ResumeAI account")
        subtitle.setStyleSheet(f"color: {COLORS['text_gray']}; font-size: 14px;")
        subtitle.setAlignment(Qt.AlignmentFlag.AlignCenter)
        content_layout.addWidget(subtitle)

        content_layout.addSpacing(32)

        # Email
        self.email_input = StyledLineEdit("Email")
        self.email_input.setMinimumHeight(48)
        content_layout.addWidget(self.email_input)

        content_layout.addSpacing(16)

        # Password
        self.password_input = StyledLineEdit("Password")
        self.password_input.setEchoMode(QLineEdit.EchoMode.Password)
        self.password_input.setMinimumHeight(48)
        self.password_input.returnPressed.connect(self.handle_login)
        content_layout.addWidget(self.password_input)

        content_layout.addSpacing(24)

        # Login button
        self.login_btn = PrimaryButton("Sign In")
        self.login_btn.setMinimumHeight(52)
        self.login_btn.clicked.connect(self.handle_login)
        content_layout.addWidget(self.login_btn)

        # Error label
        self.error_label = QLabel()
        self.error_label.setStyleSheet(f"""
            QLabel {{
                background-color: {COLORS['error_bg']};
                color: {COLORS['error']};
                padding: 12px;
                border-radius: 8px;
                border: 1px solid {COLORS['error_border']};
                font-size: 13px;
                font-weight: 500;
            }}
        """)
        self.error_label.setWordWrap(True)
        self.error_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.error_label.hide()
        content_layout.addSpacing(16)
        content_layout.addWidget(self.error_label)

        content_layout.addSpacing(24)

        # Divider
        divider_layout = QHBoxLayout()
        line1 = QFrame()
        line1.setFrameShape(QFrame.Shape.HLine)
        line1.setFixedHeight(1)
        line1.setStyleSheet(f"background-color: {COLORS['border']};")
        divider_layout.addWidget(line1)

        or_label = QLabel("or")
        or_label.setStyleSheet(f"color: {COLORS['divider']}; padding: 0 16px; font-size: 13px;")
        divider_layout.addWidget(or_label)

        line2 = QFrame()
        line2.setFrameShape(QFrame.Shape.HLine)
        line2.setFixedHeight(1)
        line2.setStyleSheet(f"background-color: {COLORS['border']};")
        divider_layout.addWidget(line2)
        content_layout.addLayout(divider_layout)

        content_layout.addSpacing(24)

        # No account text
        no_account = QLabel("Don't have an account?")
        no_account.setStyleSheet(f"color: {COLORS['text_gray']}; font-size: 14px;")
        no_account.setAlignment(Qt.AlignmentFlag.AlignCenter)
        content_layout.addWidget(no_account)

        content_layout.addSpacing(12)

        # Register button
        register_btn = SecondaryButton("Create Account")
        register_btn.setMinimumHeight(48)
        register_btn.clicked.connect(self.go_register.emit)
        content_layout.addWidget(register_btn)

        card_layout.addWidget(content)
        layout.addWidget(card)

    def handle_login(self):
        email = self.email_input.text().strip()
        password = self.password_input.text()

        if not email or not password:
            self.show_error("Please enter email and password")
            return

        self.login_btn.setEnabled(False)
        self.login_btn.setText("Signing in...")
        self.error_label.hide()

        self.worker = WorkerThread(api.login, email, password)
        self.worker.finished.connect(self.on_login_success)
        self.worker.error.connect(self.on_login_error)
        self.worker.start()

    def on_login_success(self, data):
        self.login_btn.setEnabled(True)
        self.login_btn.setText("Sign In")
        self.login_success.emit(data)

    def on_login_error(self, error):
        self.login_btn.setEnabled(True)
        self.login_btn.setText("Sign In")
        self.show_error("Login failed: " + error)

    def show_error(self, message):
        self.error_label.setText(message)
        self.error_label.show()


class RegisterPage(GradientWidget):
    """Registration page matching React frontend"""
    register_success = pyqtSignal()
    go_login = pyqtSignal()

    def __init__(self):
        super().__init__()
        self.worker = None
        self.company_widgets = []
        self.init_ui()

    def init_ui(self):
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        scroll.setStyleSheet("QScrollArea { border: none; background: transparent; }")

        scroll_content = GradientWidget()
        scroll_layout = QVBoxLayout(scroll_content)
        scroll_layout.setAlignment(Qt.AlignmentFlag.AlignHCenter)
        scroll_layout.setContentsMargins(20, 20, 20, 40)

        # Card
        card = Card()
        card.setFixedWidth(680)
        card_layout = QVBoxLayout(card)
        card_layout.setContentsMargins(0, 0, 0, 0)
        card_layout.setSpacing(0)

        card_layout.addWidget(AccentBar())

        # Content
        content = QWidget()
        content_layout = QVBoxLayout(content)
        content_layout.setContentsMargins(32, 32, 32, 32)
        content_layout.setSpacing(0)

        # Icon
        icon_container = QHBoxLayout()
        icon_container.setAlignment(Qt.AlignmentFlag.AlignCenter)
        icon_box = IconBox("📄", 56)
        icon_box.setGraphicsEffect(create_shadow(14, 4, QColor(13, 71, 161, 76)))
        icon_container.addWidget(icon_box)
        content_layout.addLayout(icon_container)

        content_layout.addSpacing(16)

        # Title
        title = QLabel("Create Account")
        title.setFont(QFont("Segoe UI", 20, QFont.Weight.ExtraBold))
        title.setStyleSheet(f"color: {COLORS['text_dark']};")
        title.setAlignment(Qt.AlignmentFlag.AlignCenter)
        content_layout.addWidget(title)

        content_layout.addSpacing(4)

        subtitle = QLabel("Set up your profile to start generating resumes")
        subtitle.setStyleSheet(f"color: {COLORS['text_gray']}; font-size: 14px;")
        subtitle.setAlignment(Qt.AlignmentFlag.AlignCenter)
        content_layout.addWidget(subtitle)

        content_layout.addSpacing(24)

        # Personal Information Section
        section_label = QLabel("👤  Personal Information")
        section_label.setStyleSheet(f"color: {COLORS['primary']}; font-size: 14px; font-weight: 700;")
        content_layout.addWidget(section_label)

        content_layout.addSpacing(12)

        # Name and Birthday
        row1 = QHBoxLayout()
        row1.setSpacing(16)
        self.name_input = StyledLineEdit("Full Name")
        self.name_input.setMinimumHeight(44)
        row1.addWidget(self.name_input)

        self.birthday_input = StyledDateEdit()
        self.birthday_input.setMinimumHeight(44)
        self.birthday_input.setDate(QDate(1990, 1, 1))
        row1.addWidget(self.birthday_input)
        content_layout.addLayout(row1)

        content_layout.addSpacing(12)

        # Address
        self.address_input = StyledLineEdit("Address")
        self.address_input.setMinimumHeight(44)
        content_layout.addWidget(self.address_input)

        content_layout.addSpacing(12)

        # Email and Phone
        row2 = QHBoxLayout()
        row2.setSpacing(16)
        self.email_input = StyledLineEdit("Email")
        self.email_input.setMinimumHeight(44)
        row2.addWidget(self.email_input)

        self.phone_input = StyledLineEdit("Phone")
        self.phone_input.setMinimumHeight(44)
        row2.addWidget(self.phone_input)
        content_layout.addLayout(row2)

        content_layout.addSpacing(12)

        # Password
        row3 = QHBoxLayout()
        row3.setSpacing(16)
        self.password_input = StyledLineEdit("Password")
        self.password_input.setEchoMode(QLineEdit.EchoMode.Password)
        self.password_input.setMinimumHeight(44)
        row3.addWidget(self.password_input)

        self.password_confirm_input = StyledLineEdit("Confirm Password")
        self.password_confirm_input.setEchoMode(QLineEdit.EchoMode.Password)
        self.password_confirm_input.setMinimumHeight(44)
        row3.addWidget(self.password_confirm_input)
        content_layout.addLayout(row3)

        # Divider
        content_layout.addSpacing(24)
        divider = QFrame()
        divider.setFrameShape(QFrame.Shape.HLine)
        divider.setFixedHeight(1)
        divider.setStyleSheet(f"background-color: {COLORS['border']};")
        content_layout.addWidget(divider)
        content_layout.addSpacing(24)

        # Work Experience Section
        section_label2 = QLabel("🏢  Work Experience")
        section_label2.setStyleSheet(f"color: {COLORS['primary']}; font-size: 14px; font-weight: 700;")
        content_layout.addWidget(section_label2)

        content_layout.addSpacing(12)

        self.companies_container = QVBoxLayout()
        self.companies_container.setSpacing(12)
        content_layout.addLayout(self.companies_container)

        self.add_company()

        content_layout.addSpacing(8)

        add_company_btn = QPushButton("+ Add Company")
        add_company_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        add_company_btn.setStyleSheet(f"""
            QPushButton {{
                background: transparent;
                color: {COLORS['primary']};
                border: none;
                font-size: 14px;
                font-weight: 600;
                padding: 8px;
                text-align: left;
            }}
            QPushButton:hover {{
                background-color: {COLORS['border_light']};
                border-radius: 8px;
            }}
        """)
        add_company_btn.clicked.connect(self.add_company)
        content_layout.addWidget(add_company_btn)

        # Divider
        content_layout.addSpacing(24)
        divider2 = QFrame()
        divider2.setFrameShape(QFrame.Shape.HLine)
        divider2.setFixedHeight(1)
        divider2.setStyleSheet(f"background-color: {COLORS['border']};")
        content_layout.addWidget(divider2)
        content_layout.addSpacing(24)

        # Education Section
        section_label3 = QLabel("🎓  Education")
        section_label3.setStyleSheet(f"color: {COLORS['primary']}; font-size: 14px; font-weight: 700;")
        content_layout.addWidget(section_label3)

        content_layout.addSpacing(12)

        # Bachelor's
        bachelor_card = SectionCard()
        bachelor_layout = QVBoxLayout(bachelor_card)
        bachelor_layout.setSpacing(8)

        bachelor_title = QLabel("Bachelor's Degree")
        bachelor_title.setStyleSheet(f"color: {COLORS['text_muted']}; font-size: 12px; font-weight: 600;")
        bachelor_layout.addWidget(bachelor_title)

        bachelor_row = QHBoxLayout()
        bachelor_row.setSpacing(12)
        self.bachelor_uni = StyledLineEdit("University Name")
        self.bachelor_uni.setMinimumHeight(40)
        bachelor_row.addWidget(self.bachelor_uni, 2)

        self.bachelor_grad = StyledDateEdit()
        self.bachelor_grad.setMinimumHeight(40)
        self.bachelor_grad.setDate(QDate.currentDate())
        bachelor_row.addWidget(self.bachelor_grad, 1)
        bachelor_layout.addLayout(bachelor_row)

        content_layout.addWidget(bachelor_card)

        content_layout.addSpacing(12)

        # Master's
        master_card = SectionCard()
        master_layout = QVBoxLayout(master_card)
        master_layout.setSpacing(8)

        master_title = QLabel("Master's Degree (optional)")
        master_title.setStyleSheet(f"color: {COLORS['text_muted']}; font-size: 12px; font-weight: 600;")
        master_layout.addWidget(master_title)

        master_row = QHBoxLayout()
        master_row.setSpacing(12)
        self.master_uni = StyledLineEdit("University Name")
        self.master_uni.setMinimumHeight(40)
        master_row.addWidget(self.master_uni, 2)

        self.master_grad = StyledDateEdit()
        self.master_grad.setMinimumHeight(40)
        self.master_grad.setDate(QDate.currentDate())
        master_row.addWidget(self.master_grad, 1)
        master_layout.addLayout(master_row)

        content_layout.addWidget(master_card)

        # Resume Style Section
        content_layout.addSpacing(24)
        divider3 = QFrame()
        divider3.setFrameShape(QFrame.Shape.HLine)
        divider3.setFixedHeight(1)
        divider3.setStyleSheet(f"background-color: {COLORS['border']};")
        content_layout.addWidget(divider3)
        content_layout.addSpacing(24)

        section_label4 = QLabel("\U0001f4dd  Resume Style")
        section_label4.setStyleSheet(f"color: {COLORS['primary']}; font-size: 14px; font-weight: 700;")
        content_layout.addWidget(section_label4)

        content_layout.addSpacing(12)

        self.style_combo = QComboBox()
        self.style_combo.addItems(["1 - Classic (Maroon)", "2 - Modern (Blue)", "3 - Two-Column (Enhancv)"])
        self.style_combo.setMinimumHeight(44)
        self.style_combo.setStyleSheet(f"""
            QComboBox {{
                background-color: {COLORS['input_bg']};
                border: 1px solid {COLORS['border']};
                border-radius: 10px;
                padding: 12px 16px;
                font-size: 14px;
                color: {COLORS['black']};
            }}
            QComboBox:hover {{
                border-color: {COLORS['card_hover']};
            }}
            QComboBox:focus {{
                border: 2px solid {COLORS['primary']};
            }}
            QComboBox::drop-down {{
                border: none;
                padding-right: 10px;
            }}
        """)
        content_layout.addWidget(self.style_combo)

        content_layout.addSpacing(32)

        # Register button
        self.register_btn = PrimaryButton("Create Account")
        self.register_btn.setMinimumHeight(52)
        self.register_btn.clicked.connect(self.handle_register)
        content_layout.addWidget(self.register_btn)

        # Error label
        self.error_label = QLabel()
        self.error_label.setStyleSheet(f"""
            QLabel {{
                background-color: {COLORS['error_bg']};
                color: {COLORS['error']};
                padding: 12px;
                border-radius: 8px;
                border: 1px solid {COLORS['error_border']};
                font-size: 13px;
                font-weight: 500;
            }}
        """)
        self.error_label.setWordWrap(True)
        self.error_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.error_label.hide()
        content_layout.addSpacing(16)
        content_layout.addWidget(self.error_label)

        content_layout.addSpacing(16)

        # Back to login
        back_layout = QHBoxLayout()
        back_layout.setAlignment(Qt.AlignmentFlag.AlignCenter)
        back_label = QLabel("Already have an account?")
        back_label.setStyleSheet(f"color: {COLORS['text_muted']}; font-size: 14px;")
        back_layout.addWidget(back_label)

        login_link = QPushButton("Login")
        login_link.setCursor(Qt.CursorShape.PointingHandCursor)
        login_link.setStyleSheet(f"""
            QPushButton {{
                background: transparent;
                color: {COLORS['primary']};
                border: none;
                font-weight: 600;
                font-size: 14px;
            }}
            QPushButton:hover {{
                text-decoration: underline;
            }}
        """)
        login_link.clicked.connect(self.go_login.emit)
        back_layout.addWidget(login_link)
        content_layout.addLayout(back_layout)

        card_layout.addWidget(content)
        scroll_layout.addWidget(card)
        scroll.setWidget(scroll_content)

        main_layout = QVBoxLayout(self)
        main_layout.setContentsMargins(0, 0, 0, 0)
        main_layout.addWidget(scroll)

    def add_company(self):
        if len(self.company_widgets) >= 5:
            return

        idx = len(self.company_widgets)
        company_card = SectionCard()
        company_layout = QVBoxLayout(company_card)
        company_layout.setSpacing(8)

        header = QHBoxLayout()
        title = QLabel(f"Company #{idx + 1}")
        title.setStyleSheet(f"color: {COLORS['text_muted']}; font-size: 12px; font-weight: 600;")
        header.addWidget(title)

        if idx > 0:
            remove_btn = QPushButton("✕")
            remove_btn.setCursor(Qt.CursorShape.PointingHandCursor)
            remove_btn.setFixedSize(24, 24)
            remove_btn.setStyleSheet(f"""
                QPushButton {{
                    background: transparent;
                    color: #ef5350;
                    border: none;
                    font-size: 14px;
                    font-weight: bold;
                }}
                QPushButton:hover {{
                    background-color: {COLORS['error_bg']};
                    border-radius: 12px;
                }}
            """)
            remove_btn.clicked.connect(lambda: self.remove_company(company_card))
            header.addStretch()
            header.addWidget(remove_btn)

        company_layout.addLayout(header)

        row = QHBoxLayout()
        row.setSpacing(12)

        name_input = StyledLineEdit("Company Name")
        name_input.setObjectName("name")
        name_input.setMinimumHeight(40)
        row.addWidget(name_input, 2)

        start_input = StyledDateEdit()
        start_input.setObjectName("start")
        start_input.setMinimumHeight(40)
        start_input.setDate(QDate.currentDate().addYears(-2))
        row.addWidget(start_input, 1)

        end_input = StyledDateEdit()
        end_input.setObjectName("end")
        end_input.setMinimumHeight(40)
        end_input.setDate(QDate.currentDate())
        row.addWidget(end_input, 1)

        company_layout.addLayout(row)

        self.company_widgets.append(company_card)
        self.companies_container.addWidget(company_card)

    def remove_company(self, frame):
        if frame in self.company_widgets:
            self.company_widgets.remove(frame)
            frame.deleteLater()
            for i, widget in enumerate(self.company_widgets):
                title = widget.findChild(QLabel)
                if title:
                    title.setText(f"Company #{i + 1}")

    def handle_register(self):
        name = self.name_input.text().strip()
        birthday = self.birthday_input.date().toString("yyyy-MM")
        address = self.address_input.text().strip()
        email = self.email_input.text().strip()
        phone = self.phone_input.text().strip()
        password = self.password_input.text()
        password_confirm = self.password_confirm_input.text()

        if not all([name, address, email, phone, password]):
            self.show_error("Please fill in all required fields")
            return

        if password != password_confirm:
            self.show_error("Passwords do not match")
            return

        companies = []
        for widget in self.company_widgets:
            name_field = widget.findChild(QLineEdit, "name")
            start_field = widget.findChild(QDateEdit, "start")
            end_field = widget.findChild(QDateEdit, "end")
            if name_field and name_field.text().strip():
                companies.append({
                    "name": name_field.text().strip(),
                    "start": start_field.date().toString("yyyy-MM"),
                    "end": end_field.date().toString("yyyy-MM")
                })

        if not companies:
            self.show_error("Please add at least one company")
            return

        bachelor_uni = self.bachelor_uni.text().strip()
        if not bachelor_uni:
            self.show_error("Bachelor's degree information is required")
            return

        education = {
            "bachelor": {
                "university": bachelor_uni,
                "graduation": self.bachelor_grad.date().toString("yyyy-MM")
            }
        }

        master_uni = self.master_uni.text().strip()
        if master_uni:
            education["master"] = {
                "university": master_uni,
                "graduation": self.master_grad.date().toString("yyyy-MM")
            }

        data = {
            "name": name,
            "birthday": birthday,
            "address": address,
            "email": email,
            "phone": phone,
            "password": password,
            "companies": companies,
            "education": education,
            "resumeStyle": self.style_combo.currentIndex() + 1
        }

        self.register_btn.setEnabled(False)
        self.register_btn.setText("Creating account...")
        self.error_label.hide()

        self.worker = WorkerThread(api.register, data)
        self.worker.finished.connect(self.on_register_success)
        self.worker.error.connect(self.on_register_error)
        self.worker.start()

    def on_register_success(self, data):
        self.register_btn.setEnabled(True)
        self.register_btn.setText("Create Account")
        QMessageBox.information(self, "Success", "Account created successfully! Please login.")
        self.register_success.emit()

    def on_register_error(self, error):
        self.register_btn.setEnabled(True)
        self.register_btn.setText("Create Account")
        self.show_error("Registration failed: " + error)

    def show_error(self, message):
        self.error_label.setText(message)
        self.error_label.show()


class DashboardPage(GradientWidget):
    """Dashboard page with job input and PDF preview"""
    resume_generated = pyqtSignal()

    def __init__(self, user: dict):
        super().__init__()
        self.user = user
        self.worker = None
        self.pdf_data = None
        self.init_ui()

    def init_ui(self):
        layout = QVBoxLayout(self)
        layout.setContentsMargins(24, 24, 24, 24)
        layout.setSpacing(24)

        # Main content - horizontal split
        content_layout = QHBoxLayout()
        content_layout.setSpacing(24)

        # Left side - Job input card
        left_card = Card()
        left_card.setMinimumWidth(420)
        left_card.setMaximumWidth(500)
        left_layout = QVBoxLayout(left_card)
        left_layout.setContentsMargins(28, 28, 28, 28)
        left_layout.setSpacing(16)

        # Section title
        title_layout = QHBoxLayout()
        title_layout.setSpacing(10)
        icon_label = QLabel("📋")
        icon_label.setStyleSheet("font-size: 22px;")
        title_layout.addWidget(icon_label)

        title = QLabel("Job Details")
        title.setStyleSheet(f"color: {COLORS['primary']}; font-size: 18px; font-weight: 700;")
        title_layout.addWidget(title)
        title_layout.addStretch()
        left_layout.addLayout(title_layout)

        left_layout.addSpacing(4)

        # Job URL
        url_label = QLabel("Job URL")
        url_label.setStyleSheet(f"color: {COLORS['text_gray']}; font-size: 12px; font-weight: 600;")
        left_layout.addWidget(url_label)

        self.job_url_input = StyledLineEdit("https://indeed.com/viewjob?jk=...")
        self.job_url_input.setMinimumHeight(44)
        left_layout.addWidget(self.job_url_input)

        left_layout.addSpacing(8)

        # Job Description
        desc_label = QLabel("Job Description")
        desc_label.setStyleSheet(f"color: {COLORS['text_gray']}; font-size: 12px; font-weight: 600;")
        left_layout.addWidget(desc_label)

        self.job_desc_input = StyledTextEdit("Paste the job description here...")
        self.job_desc_input.setMinimumHeight(280)
        left_layout.addWidget(self.job_desc_input, 1)

        left_layout.addSpacing(8)

        # Generate button
        self.generate_btn = PrimaryButton("✨ Generate Resume")
        self.generate_btn.setMinimumHeight(50)
        self.generate_btn.clicked.connect(self.handle_generate)
        left_layout.addWidget(self.generate_btn)

        # Error label
        self.error_label = QLabel()
        self.error_label.setWordWrap(True)
        self.error_label.hide()
        left_layout.addWidget(self.error_label)

        content_layout.addWidget(left_card)

        # Right side - PDF Preview card
        right_card = Card()
        right_layout = QVBoxLayout(right_card)
        right_layout.setContentsMargins(28, 28, 28, 28)
        right_layout.setSpacing(12)

        # Preview title row with buttons
        preview_title_layout = QHBoxLayout()
        preview_title_layout.setSpacing(10)
        preview_icon = QLabel("📄")
        preview_icon.setStyleSheet("font-size: 22px;")
        preview_title_layout.addWidget(preview_icon)

        preview_title = QLabel("Resume Preview")
        preview_title.setStyleSheet(f"color: {COLORS['primary']}; font-size: 18px; font-weight: 700;")
        preview_title_layout.addWidget(preview_title)
        preview_title_layout.addStretch()

        # Action buttons (hidden until PDF is generated)
        self.open_pdf_btn = PrimaryButton("Open PDF")
        self.open_pdf_btn.setMinimumHeight(34)
        self.open_pdf_btn.setFixedWidth(110)
        self.open_pdf_btn.setStyleSheet(f"""
            QPushButton {{
                background: qlineargradient(x1:0, y1:0, x2:1, y2:1,
                    stop:0 #0d47a1, stop:0.5 #1565c0, stop:1 #1976d2);
                color: white;
                border: none;
                border-radius: 8px;
                padding: 6px 14px;
                font-size: 12px;
                font-weight: 600;
            }}
            QPushButton:hover {{
                background: qlineargradient(x1:0, y1:0, x2:1, y2:1,
                    stop:0 #002171, stop:0.5 #0d47a1, stop:1 #1565c0);
            }}
        """)
        self.open_pdf_btn.clicked.connect(self.open_saved_pdf)
        self.open_pdf_btn.hide()
        preview_title_layout.addWidget(self.open_pdf_btn)

        self.open_folder_btn = SecondaryButton("Open Folder")
        self.open_folder_btn.setMinimumHeight(34)
        self.open_folder_btn.setFixedWidth(110)
        self.open_folder_btn.setStyleSheet(f"""
            QPushButton {{
                background-color: transparent;
                color: {COLORS['primary']};
                border: 1px solid #bbdefb;
                border-radius: 8px;
                padding: 6px 14px;
                font-size: 12px;
                font-weight: 600;
            }}
            QPushButton:hover {{
                background-color: {COLORS['border_light']};
                border-color: {COLORS['primary']};
            }}
        """)
        self.open_folder_btn.clicked.connect(self.open_folder)
        self.open_folder_btn.hide()
        preview_title_layout.addWidget(self.open_folder_btn)

        right_layout.addLayout(preview_title_layout)

        # Filepath label (hidden until PDF is generated)
        self.filepath_label = QLabel("")
        self.filepath_label.setStyleSheet(f"color: {COLORS['text_gray']}; font-size: 11px;")
        self.filepath_label.setWordWrap(True)
        self.filepath_label.hide()
        right_layout.addWidget(self.filepath_label)

        # Stacked widget for placeholder vs PDF preview
        self.preview_stack = QStackedWidget()

        # Placeholder
        self.preview_placeholder = QFrame()
        self.preview_placeholder.setStyleSheet(f"""
            QFrame {{
                background-color: #f5f5f5;
                border: 2px dashed #e0e0e0;
                border-radius: 12px;
            }}
        """)
        placeholder_inner = QVBoxLayout(self.preview_placeholder)
        placeholder_inner.setAlignment(Qt.AlignmentFlag.AlignCenter)
        placeholder_inner.setSpacing(16)

        placeholder_icon = QLabel("📝")
        placeholder_icon.setStyleSheet("font-size: 48px;")
        placeholder_icon.setAlignment(Qt.AlignmentFlag.AlignCenter)
        placeholder_inner.addWidget(placeholder_icon)

        placeholder_text = QLabel("Your generated resume\nwill appear here")
        placeholder_text.setStyleSheet(f"color: {COLORS['text_gray']}; font-size: 15px; font-weight: 500;")
        placeholder_text.setAlignment(Qt.AlignmentFlag.AlignCenter)
        placeholder_inner.addWidget(placeholder_text)

        placeholder_hint = QLabel("Fill in the job details and click Generate")
        placeholder_hint.setStyleSheet(f"color: {COLORS['text_light_gray']}; font-size: 13px;")
        placeholder_hint.setAlignment(Qt.AlignmentFlag.AlignCenter)
        placeholder_inner.addWidget(placeholder_hint)

        self.preview_stack.addWidget(self.preview_placeholder)

        # PDF preview scroll area
        self.pdf_scroll = QScrollArea()
        self.pdf_scroll.setWidgetResizable(True)
        self.pdf_scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        self.pdf_scroll.setStyleSheet("""
            QScrollArea {
                border: 1px solid #e0e0e0;
                border-radius: 10px;
                background-color: #525659;
            }
            QScrollBar:vertical {
                background: #404040;
                width: 8px;
                border-radius: 4px;
            }
            QScrollBar::handle:vertical {
                background: #888;
                border-radius: 4px;
                min-height: 30px;
            }
            QScrollBar::handle:vertical:hover {
                background: #aaa;
            }
        """)

        self.pdf_pages_widget = QWidget()
        self.pdf_pages_widget.setStyleSheet("background-color: #525659;")
        self.pdf_pages_layout = QVBoxLayout(self.pdf_pages_widget)
        self.pdf_pages_layout.setAlignment(Qt.AlignmentFlag.AlignHCenter)
        self.pdf_pages_layout.setContentsMargins(16, 16, 16, 16)
        self.pdf_pages_layout.setSpacing(12)
        self.pdf_scroll.setWidget(self.pdf_pages_widget)

        self.preview_stack.addWidget(self.pdf_scroll)

        right_layout.addWidget(self.preview_stack, 1)

        content_layout.addWidget(right_card, 1)

        layout.addLayout(content_layout, 1)

    def handle_generate(self):
        job_url = self.job_url_input.text().strip()
        job_desc = self.job_desc_input.toPlainText().strip()

        if not job_desc:
            self.show_error("Please enter a job description")
            return

        lower_desc = job_desc.lower()
        blocked_words = []
        if "clearance" in lower_desc:
            blocked_words.append("clearance")
        if "federal" in lower_desc:
            blocked_words.append("federal")

        if blocked_words:
            QMessageBox.warning(
                self,
                "Clearance / Federal Detected",
                f"The job description contains restricted keywords:\n\n• {', '.join(blocked_words)}\n\n"
                "Resume generation has been stopped.\nThis position requires clearance or federal qualification."
            )
            return

        self.generate_btn.setEnabled(False)
        self.generate_btn.setText("Generating...")
        self.error_label.hide()

        self.worker = WorkerThread(api.generate_resume, self.user["id"], job_url, job_desc)
        self.worker.finished.connect(self.on_generate_success)
        self.worker.error.connect(self.on_generate_error)
        self.worker.start()

    def on_generate_success(self, pdf_data):
        self.generate_btn.setEnabled(True)
        self.generate_btn.setText("✨ Generate Resume")
        self.pdf_data = pdf_data

        # Auto-save PDF
        job_url = self.job_url_input.text().strip()
        match = re.search(r'jk=([^&]+)', job_url)
        jk_value = match.group(1) if match else (job_url[:20] if job_url else "resume")

        # Save to Downloads folder
        downloads_dir = os.path.join(os.path.expanduser("~"), "Downloads")
        if not os.path.exists(downloads_dir):
            downloads_dir = tempfile.gettempdir()

        filename = f"{self.user['name']}-{jk_value}.pdf"
        self.saved_filepath = os.path.join(downloads_dir, filename)

        with open(self.saved_filepath, "wb") as f:
            f.write(self.pdf_data)

        # Show filepath and action buttons
        self.filepath_label.setText(f"Saved to: {self.saved_filepath}")
        self.filepath_label.show()
        self.open_pdf_btn.show()
        self.open_folder_btn.show()

        # Render PDF pages in preview
        self.render_pdf_preview(self.saved_filepath)

        # Switch to PDF preview
        self.preview_stack.setCurrentWidget(self.pdf_scroll)

        # Auto-open the PDF
        self.open_saved_pdf()

        self.resume_generated.emit()

    def render_pdf_preview(self, filepath):
        """Render PDF pages as images in the preview scroll area"""
        # Clear existing pages
        while self.pdf_pages_layout.count():
            item = self.pdf_pages_layout.takeAt(0)
            if item.widget():
                item.widget().deleteLater()

        try:
            doc = fitz.open(filepath)
            preview_width = max(self.pdf_scroll.viewport().width() - 40, 400)

            for page_num in range(len(doc)):
                page = doc[page_num]
                # Scale to fit preview width
                zoom = preview_width / page.rect.width
                mat = fitz.Matrix(zoom, zoom)
                pix = page.get_pixmap(matrix=mat)

                # Convert to QPixmap
                img_data = pix.tobytes("ppm")
                qpixmap = QPixmap()
                qpixmap.loadFromData(img_data)

                # Page container with white background and shadow
                page_label = QLabel()
                page_label.setPixmap(qpixmap)
                page_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
                page_label.setStyleSheet("""
                    QLabel {
                        background-color: white;
                        border: 1px solid #999;
                        padding: 0px;
                    }
                """)
                page_label.setGraphicsEffect(create_shadow(20, 6, QColor(0, 0, 0, 80)))
                self.pdf_pages_layout.addWidget(page_label)

            doc.close()
        except Exception as e:
            error_label = QLabel(f"Could not render PDF preview: {e}")
            error_label.setStyleSheet(f"color: #ff8a80; font-size: 13px; padding: 20px;")
            error_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
            error_label.setWordWrap(True)
            self.pdf_pages_layout.addWidget(error_label)

    def on_generate_error(self, error):
        self.generate_btn.setEnabled(True)
        self.generate_btn.setText("✨ Generate Resume")
        self.show_error(f"Failed to generate resume: {error}")

    def open_saved_pdf(self):
        if not hasattr(self, 'saved_filepath') or not self.saved_filepath:
            return

        if sys.platform == "win32":
            os.startfile(self.saved_filepath)
        elif sys.platform == "darwin":
            os.system(f'open "{self.saved_filepath}"')
        else:
            os.system(f'xdg-open "{self.saved_filepath}"')

    def open_folder(self):
        if not hasattr(self, 'saved_filepath') or not self.saved_filepath:
            return

        folder = os.path.dirname(self.saved_filepath)
        if sys.platform == "win32":
            os.startfile(folder)
        elif sys.platform == "darwin":
            os.system(f'open "{folder}"')
        else:
            os.system(f'xdg-open "{folder}"')

    def show_error(self, message):
        self.error_label.setStyleSheet(f"""
            QLabel {{
                background-color: {COLORS['error_bg']};
                color: {COLORS['error']};
                padding: 12px;
                border-radius: 8px;
                border: 1px solid {COLORS['error_border']};
                font-size: 13px;
                font-weight: 500;
            }}
        """)
        self.error_label.setText("⚠️ " + message)
        self.error_label.show()


class BarChartWidget(QWidget):
    """Simple bar chart drawn with QPainter (no matplotlib dependency)"""

    def __init__(self, parent=None):
        super().__init__(parent)
        self.data = []
        self.setMinimumHeight(320)

    def set_data(self, data):
        self.data = data or []
        self.update()

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)

        w = self.width()
        h = self.height()
        margin_left = 50
        margin_right = 20
        margin_top = 20
        margin_bottom = 60

        # Background
        painter.fillRect(self.rect(), QColor("#ffffff"))

        if not self.data:
            painter.setPen(QColor("#90a4ae"))
            painter.setFont(QFont("Segoe UI", 14))
            painter.drawText(self.rect(), Qt.AlignmentFlag.AlignCenter, "No data available")
            return

        dates = [item.get("date", "") for item in self.data]
        counts = [item.get("count", 0) for item in self.data]
        max_count = max(counts) if counts else 1
        if max_count == 0:
            max_count = 1

        chart_w = w - margin_left - margin_right
        chart_h = h - margin_top - margin_bottom
        bar_count = len(dates)
        bar_width = max(chart_w / (bar_count * 1.6), 8)
        spacing = chart_w / bar_count if bar_count > 0 else chart_w

        # Grid lines
        painter.setPen(QColor("#eceff1"))
        grid_steps = 5
        for i in range(grid_steps + 1):
            y = margin_top + chart_h - (chart_h * i / grid_steps)
            painter.drawLine(int(margin_left), int(y), int(w - margin_right), int(y))
            # Y-axis labels
            val = int(max_count * i / grid_steps)
            painter.setPen(QColor("#78909c"))
            painter.setFont(QFont("Segoe UI", 9))
            painter.drawText(0, int(y - 8), margin_left - 8, 16,
                             Qt.AlignmentFlag.AlignRight | Qt.AlignmentFlag.AlignVCenter, str(val))
            painter.setPen(QColor("#eceff1"))

        # Bars
        for i, (date, count) in enumerate(zip(dates, counts)):
            bar_h = (count / max_count) * chart_h if max_count > 0 else 0
            x = margin_left + i * spacing + (spacing - bar_width) / 2
            y = margin_top + chart_h - bar_h

            # Bar with slight transparency
            bar_color = QColor("#1565c0")
            bar_color.setAlpha(217)  # ~0.85 opacity
            painter.setBrush(QBrush(bar_color))
            painter.setPen(Qt.PenStyle.NoPen)
            painter.drawRoundedRect(int(x), int(y), int(bar_width), int(bar_h), 3, 3)

            # X-axis labels
            painter.setPen(QColor("#78909c"))
            painter.setFont(QFont("Segoe UI", 8))
            label = date[-5:] if len(date) > 5 else date  # Show MM-DD or short form
            label_rect = painter.fontMetrics().boundingRect(label)
            label_x = int(x + bar_width / 2 - label_rect.width() / 2)
            painter.save()
            painter.translate(label_x + label_rect.width() / 2, margin_top + chart_h + 8)
            if bar_count > 7:
                painter.rotate(45)
            painter.drawText(int(-label_rect.width() / 2), 0, int(label_rect.width()), 20,
                             Qt.AlignmentFlag.AlignTop | Qt.AlignmentFlag.AlignHCenter, label)
            painter.restore()

        # Bottom axis line
        painter.setPen(QColor("#eceff1"))
        painter.drawLine(margin_left, margin_top + chart_h, w - margin_right, margin_top + chart_h)

        painter.end()


class AnalyticsPage(GradientWidget):
    """Analytics page with chart"""

    def __init__(self):
        super().__init__()
        self.worker = None
        self.init_ui()
        self.load_data()

    def init_ui(self):
        layout = QVBoxLayout(self)
        layout.setContentsMargins(32, 32, 32, 32)
        layout.setSpacing(24)

        # Header
        header = QHBoxLayout()
        header.setSpacing(12)

        icon_box = IconBox("📊", 40)
        header.addWidget(icon_box)

        title = QLabel("Analytics")
        title.setStyleSheet(f"color: {COLORS['black']}; font-size: 20px; font-weight: 700;")
        header.addWidget(title)
        header.addStretch()

        refresh_btn = SecondaryButton("Refresh")
        refresh_btn.setMinimumHeight(40)
        refresh_btn.clicked.connect(self.load_data)
        header.addWidget(refresh_btn)
        layout.addLayout(header)

        # Chart card
        chart_card = Card()
        chart_layout = QVBoxLayout(chart_card)
        chart_layout.setContentsMargins(24, 24, 24, 24)
        chart_layout.setSpacing(16)

        chart_title = QLabel("Resume Generation Over Time")
        chart_title.setStyleSheet(f"color: #455a64; font-size: 14px; font-weight: 600;")
        chart_layout.addWidget(chart_title)

        self.chart_widget = BarChartWidget()
        chart_layout.addWidget(self.chart_widget)

        self.status_label = QLabel("Loading...")
        self.status_label.setStyleSheet(f"color: {COLORS['text_gray']}; font-size: 14px;")
        self.status_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        chart_layout.addWidget(self.status_label)

        layout.addWidget(chart_card)
        layout.addStretch()

    def load_data(self):
        self.status_label.setText("Loading...")
        self.status_label.show()
        self.chart_widget.hide()

        self.worker = WorkerThread(api.get_resume_counts)
        self.worker.finished.connect(self.on_data_loaded)
        self.worker.error.connect(self.on_load_error)
        self.worker.start()

    def on_data_loaded(self, data):
        self.status_label.hide()
        self.chart_widget.show()
        self.chart_widget.set_data(data)

    def on_load_error(self, error):
        self.status_label.setText(f"Failed to load analytics: {error}")
        self.status_label.setStyleSheet(f"color: {COLORS['error']}; font-size: 14px;")


class SearchPage(GradientWidget):
    """Search page with clean UI"""

    def __init__(self, user: dict):
        super().__init__()
        self.user = user
        self.worker = None
        self.current_page = 1
        self.total_pages = 1
        self.search_timer = None
        self.init_ui()
        self.search()

    def init_ui(self):
        layout = QVBoxLayout(self)
        layout.setContentsMargins(32, 32, 32, 32)
        layout.setSpacing(24)

        # Header with title and search
        header_card = Card()
        header_layout = QVBoxLayout(header_card)
        header_layout.setContentsMargins(24, 24, 24, 24)
        header_layout.setSpacing(20)

        # Title row
        title_row = QHBoxLayout()
        title_row.setSpacing(12)

        icon_box = IconBox("🔍", 44)
        title_row.addWidget(icon_box)

        title_col = QVBoxLayout()
        title_col.setSpacing(4)
        title = QLabel("Search Resumes")
        title.setStyleSheet(f"color: {COLORS['black']}; font-size: 22px; font-weight: 700;")
        title_col.addWidget(title)

        subtitle = QLabel("Find your previously generated resumes")
        subtitle.setStyleSheet(f"color: {COLORS['text_gray']}; font-size: 14px;")
        title_col.addWidget(subtitle)
        title_row.addLayout(title_col)

        title_row.addStretch()

        self.results_chip = Chip("0 results")
        self.results_chip.setStyleSheet(f"""
            QLabel {{
                background-color: {COLORS['primary']};
                color: white;
                padding: 6px 14px;
                border-radius: 16px;
                font-size: 13px;
                font-weight: 600;
            }}
        """)
        self.results_chip.hide()
        title_row.addWidget(self.results_chip)

        header_layout.addLayout(title_row)

        # Search input with icon
        search_container = QHBoxLayout()
        search_container.setSpacing(0)

        search_frame = QFrame()
        search_frame.setStyleSheet(f"""
            QFrame {{
                background-color: {COLORS['input_bg']};
                border: 2px solid #e8e8e8;
                border-radius: 12px;
            }}
            QFrame:focus-within {{
                border-color: {COLORS['primary']};
            }}
        """)
        search_inner = QHBoxLayout(search_frame)
        search_inner.setContentsMargins(16, 0, 16, 0)
        search_inner.setSpacing(12)

        search_icon = QLabel("🔎")
        search_icon.setStyleSheet("font-size: 18px;")
        search_inner.addWidget(search_icon)

        self.search_input = QLineEdit()
        self.search_input.setPlaceholderText("Type to search by keyword, job title, or company...")
        self.search_input.setMinimumHeight(48)
        self.search_input.setStyleSheet(f"""
            QLineEdit {{
                background: transparent;
                border: none;
                font-size: 15px;
                color: {COLORS['black']};
            }}
        """)
        self.search_input.textChanged.connect(self.on_text_changed)
        search_inner.addWidget(self.search_input, 1)

        search_container.addWidget(search_frame)
        header_layout.addLayout(search_container)

        layout.addWidget(header_card)

        # Results area
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        scroll.setStyleSheet("""
            QScrollArea {
                border: none;
                background: transparent;
            }
            QScrollBar:vertical {
                background: #f5f5f5;
                width: 8px;
                border-radius: 4px;
            }
            QScrollBar::handle:vertical {
                background: #ccc;
                border-radius: 4px;
                min-height: 30px;
            }
            QScrollBar::handle:vertical:hover {
                background: #bbb;
            }
        """)

        self.results_container = QWidget()
        self.results_container.setStyleSheet("background: transparent;")
        self.results_layout = QVBoxLayout(self.results_container)
        self.results_layout.setAlignment(Qt.AlignmentFlag.AlignTop)
        self.results_layout.setSpacing(12)
        self.results_layout.setContentsMargins(0, 0, 8, 0)
        scroll.setWidget(self.results_container)

        layout.addWidget(scroll, 1)

        # Pagination
        pagination_card = Card()
        pagination_card.setMaximumHeight(70)
        pagination_layout = QHBoxLayout(pagination_card)
        pagination_layout.setContentsMargins(20, 12, 20, 12)
        pagination_layout.setAlignment(Qt.AlignmentFlag.AlignCenter)
        pagination_layout.setSpacing(16)

        self.prev_btn = SecondaryButton("← Previous")
        self.prev_btn.setMinimumHeight(38)
        self.prev_btn.setMinimumWidth(100)
        self.prev_btn.clicked.connect(self.prev_page)
        pagination_layout.addWidget(self.prev_btn)

        self.page_chip = QLabel("1 / 1")
        self.page_chip.setStyleSheet(f"""
            color: {COLORS['text_gray']};
            font-size: 14px;
            font-weight: 600;
            padding: 0 20px;
        """)
        pagination_layout.addWidget(self.page_chip)

        self.next_btn = SecondaryButton("Next →")
        self.next_btn.setMinimumHeight(38)
        self.next_btn.setMinimumWidth(100)
        self.next_btn.clicked.connect(self.next_page)
        pagination_layout.addWidget(self.next_btn)

        layout.addWidget(pagination_card)

    def on_text_changed(self):
        """Debounced search - waits 300ms after typing stops"""
        if self.search_timer:
            self.search_timer.stop()
        self.search_timer = QTimer()
        self.search_timer.setSingleShot(True)
        self.search_timer.timeout.connect(self.search)
        self.search_timer.start(300)

    def search(self):
        keyword = self.search_input.text().strip()
        self.current_page = 1

        self.worker = WorkerThread(api.search_resumes, self.user["id"], keyword, self.current_page)
        self.worker.finished.connect(self.on_search_complete)
        self.worker.error.connect(self.on_search_error)
        self.worker.start()

    def on_search_complete(self, data):
        while self.results_layout.count():
            item = self.results_layout.takeAt(0)
            if item.widget():
                item.widget().deleteLater()

        resumes = data.get("resumes", [])
        total = data.get("total", 0)
        self.total_pages = data.get("pages", 1)
        self.current_page = data.get("page", 1)

        if total > 0:
            self.results_chip.setText(f"{total} result{'s' if total != 1 else ''}")
            self.results_chip.show()
        else:
            self.results_chip.hide()

        self.page_chip.setText(f"{self.current_page} / {self.total_pages}")
        self.prev_btn.setEnabled(self.current_page > 1)
        self.next_btn.setEnabled(self.current_page < self.total_pages)

        if not resumes:
            no_results = Card()
            no_results.setMinimumHeight(200)
            no_layout = QVBoxLayout(no_results)
            no_layout.setAlignment(Qt.AlignmentFlag.AlignCenter)
            no_layout.setContentsMargins(40, 60, 40, 60)
            no_layout.setSpacing(12)

            icon = QLabel("📭")
            icon.setStyleSheet("font-size: 52px;")
            icon.setAlignment(Qt.AlignmentFlag.AlignCenter)
            no_layout.addWidget(icon)

            text = QLabel("No resumes found")
            text.setStyleSheet(f"color: {COLORS['text_gray']}; font-size: 18px; font-weight: 600;")
            text.setAlignment(Qt.AlignmentFlag.AlignCenter)
            no_layout.addWidget(text)

            hint = QLabel("Try a different search term or generate a new resume")
            hint.setStyleSheet(f"color: {COLORS['text_light_gray']}; font-size: 14px;")
            hint.setAlignment(Qt.AlignmentFlag.AlignCenter)
            no_layout.addWidget(hint)

            self.results_layout.addWidget(no_results)
            return

        for resume in resumes:
            card = self.create_resume_card(resume)
            self.results_layout.addWidget(card)

    def on_search_error(self, error):
        while self.results_layout.count():
            item = self.results_layout.takeAt(0)
            if item.widget():
                item.widget().deleteLater()

        error_card = Card()
        error_layout = QVBoxLayout(error_card)
        error_layout.setAlignment(Qt.AlignmentFlag.AlignCenter)
        error_layout.setContentsMargins(40, 40, 40, 40)

        text = QLabel(f"Search failed: {error}")
        text.setStyleSheet(f"color: {COLORS['error']}; font-size: 14px;")
        text.setAlignment(Qt.AlignmentFlag.AlignCenter)
        error_layout.addWidget(text)

        self.results_layout.addWidget(error_card)

    def create_resume_card(self, resume):
        """Create compact resume card with copy button"""
        card = Card()
        card.setStyleSheet(f"""
            QFrame {{
                background-color: {COLORS['white']};
                border: 1px solid #e8e8e8;
                border-radius: 8px;
            }}
            QFrame:hover {{
                border-color: {COLORS['primary']};
            }}
        """)

        layout = QVBoxLayout(card)
        layout.setContentsMargins(12, 10, 12, 10)
        layout.setSpacing(6)

        # Top row: filename + date
        top_row = QHBoxLayout()
        top_row.setSpacing(8)

        job_url = resume.get("jobUrl", "Unknown")
        title = QLabel(f"📄 {job_url[:50]}{'...' if len(job_url) > 50 else ''}")
        title.setStyleSheet(f"color: {COLORS['black']}; font-size: 12px; font-weight: 600;")
        top_row.addWidget(title)

        copy_name_btn = QPushButton("📋")
        copy_name_btn.setToolTip("Copy resume name")
        copy_name_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        copy_name_btn.setFixedSize(26, 26)
        copy_name_btn.setStyleSheet(f"""
            QPushButton {{
                background: transparent;
                border: 1px solid #e0e0e0;
                border-radius: 6px;
                font-size: 12px;
                padding: 0px;
            }}
            QPushButton:hover {{
                background-color: {COLORS['border_light']};
                border-color: {COLORS['primary']};
            }}
        """)
        copy_name_btn.clicked.connect(lambda: self.copy_resume_name(job_url, copy_name_btn))
        top_row.addWidget(copy_name_btn)

        top_row.addStretch()

        # Date
        created_at = resume.get("createdAt", "")
        if created_at:
            try:
                dt = datetime.fromisoformat(created_at.replace("Z", "+00:00"))
                date_str = dt.strftime("%Y-%m-%d %H:%M")
            except:
                date_str = created_at[:16]
        else:
            date_str = "--"

        date_label = QLabel(date_str)
        date_label.setStyleSheet(f"color: {COLORS['text_light_gray']}; font-size: 11px;")
        top_row.addWidget(date_label)

        layout.addLayout(top_row)

        # Job description - main focus
        job_desc = resume.get("jobDesc", "")
        if job_desc:
            desc_text = QTextEdit()
            desc_text.setPlainText(job_desc)
            desc_text.setReadOnly(True)
            desc_text.setMinimumHeight(180)
            desc_text.setMaximumHeight(250)
            desc_text.setStyleSheet(f"""
                QTextEdit {{
                    background-color: #f8f9fa;
                    border: 1px solid #eee;
                    border-radius: 6px;
                    color: #333;
                    font-size: 11px;
                    padding: 8px;
                    font-family: monospace;
                }}
            """)
            layout.addWidget(desc_text)

            # Copy button
            copy_btn = QPushButton("📋 Copy Job Description")
            copy_btn.setCursor(Qt.CursorShape.PointingHandCursor)
            copy_btn.setMinimumHeight(32)
            copy_btn.setStyleSheet(f"""
                QPushButton {{
                    background-color: {COLORS['primary']};
                    color: white;
                    border: none;
                    border-radius: 6px;
                    font-size: 12px;
                    font-weight: 600;
                    padding: 6px 16px;
                }}
                QPushButton:hover {{
                    background-color: #1565c0;
                }}
                QPushButton:pressed {{
                    background-color: #0d47a1;
                }}
            """)
            copy_btn.clicked.connect(lambda: self.copy_job_desc(job_desc, copy_btn))
            layout.addWidget(copy_btn)

        return card

    def copy_resume_name(self, text, btn):
        """Copy resume name/URL to clipboard"""
        clipboard = QApplication.clipboard()
        clipboard.setText(text)
        btn.setText("✓")
        btn.setStyleSheet(f"""
            QPushButton {{
                background-color: {COLORS['success']};
                color: white;
                border: none;
                border-radius: 6px;
                font-size: 12px;
                padding: 0px;
            }}
        """)
        QTimer.singleShot(1500, lambda: self.reset_name_btn(btn))

    def reset_name_btn(self, btn):
        """Reset copy name button to original state"""
        btn.setText("📋")
        btn.setStyleSheet(f"""
            QPushButton {{
                background: transparent;
                border: 1px solid #e0e0e0;
                border-radius: 6px;
                font-size: 12px;
                padding: 0px;
            }}
            QPushButton:hover {{
                background-color: {COLORS['border_light']};
                border-color: {COLORS['primary']};
            }}
        """)

    def copy_job_desc(self, text, btn):
        """Copy job description to clipboard"""
        clipboard = QApplication.clipboard()
        clipboard.setText(text)
        original_text = btn.text()
        btn.setText("✓ Copied!")
        btn.setStyleSheet(f"""
            QPushButton {{
                background-color: {COLORS['success']};
                color: white;
                border: none;
                border-radius: 6px;
                font-size: 12px;
                font-weight: 600;
                padding: 6px 16px;
            }}
        """)
        QTimer.singleShot(1500, lambda: self.reset_copy_btn(btn, original_text))

    def reset_copy_btn(self, btn, text):
        """Reset copy button to original state"""
        btn.setText(text)
        btn.setStyleSheet(f"""
            QPushButton {{
                background-color: {COLORS['primary']};
                color: white;
                border: none;
                border-radius: 6px;
                font-size: 12px;
                font-weight: 600;
                padding: 6px 16px;
            }}
            QPushButton:hover {{
                background-color: #1565c0;
            }}
            QPushButton:pressed {{
                background-color: #0d47a1;
            }}
        """)

    def prev_page(self):
        if self.current_page > 1:
            self.current_page -= 1
            keyword = self.search_input.text().strip()
            self.worker = WorkerThread(api.search_resumes, self.user["id"], keyword, self.current_page)
            self.worker.finished.connect(self.on_search_complete)
            self.worker.error.connect(self.on_search_error)
            self.worker.start()

    def next_page(self):
        if self.current_page < self.total_pages:
            self.current_page += 1
            keyword = self.search_input.text().strip()
            self.worker = WorkerThread(api.search_resumes, self.user["id"], keyword, self.current_page)
            self.worker.finished.connect(self.on_search_complete)
            self.worker.error.connect(self.on_search_error)
            self.worker.start()


class MainWindow(QMainWindow):
    """Main application window"""

    def __init__(self):
        super().__init__()
        self.user = None
        self.init_ui()

    def init_ui(self):
        self.setWindowTitle(APP_NAME)
        self.setMinimumSize(1200, 800)

        self.stack = QStackedWidget()
        self.setCentralWidget(self.stack)

        # Login page
        self.login_page = LoginPage()
        self.login_page.login_success.connect(self.on_login)
        self.login_page.go_register.connect(self.show_register)
        self.stack.addWidget(self.login_page)

        # Register page
        self.register_page = RegisterPage()
        self.register_page.register_success.connect(self.show_login)
        self.register_page.go_login.connect(self.show_login)
        self.stack.addWidget(self.register_page)

        self.main_container = None

    def on_login(self, data):
        self.user = data.get("user", data)
        self.setup_main_app()
        self.stack.setCurrentWidget(self.main_container)

    def setup_main_app(self):
        if self.main_container:
            self.stack.removeWidget(self.main_container)
            self.main_container.deleteLater()

        self.main_container = QWidget()
        main_layout = QVBoxLayout(self.main_container)
        main_layout.setContentsMargins(0, 0, 0, 0)
        main_layout.setSpacing(0)

        # Header bar
        header = HeaderBar()
        header_layout = QHBoxLayout(header)
        header_layout.setContentsMargins(20, 0, 20, 0)

        # Logo
        logo_layout = QHBoxLayout()
        logo_layout.setSpacing(8)
        logo_icon = QLabel("📄")
        logo_icon.setStyleSheet("font-size: 22px;")
        logo_layout.addWidget(logo_icon)

        logo_text = QLabel(APP_NAME)
        logo_text.setStyleSheet("""
            color: #bbdefb;
            font-size: 18px;
            font-weight: 800;
        """)
        logo_layout.addWidget(logo_text)
        header_layout.addLayout(logo_layout)

        header_layout.addStretch()

        # Navigation
        nav_layout = QHBoxLayout()
        nav_layout.setSpacing(4)
        self.nav_buttons = {}

        for name in ["Dashboard", "Analytics", "Search"]:
            btn = NavButton(name)
            btn.clicked.connect(lambda checked, n=name: self.switch_page(n))
            self.nav_buttons[name] = btn
            nav_layout.addWidget(btn)

        header_layout.addLayout(nav_layout)
        header_layout.addStretch()

        # User
        user_layout = QHBoxLayout()
        user_layout.setSpacing(12)

        user_name = self.user.get("name", "User") if self.user else "User"
        avatar = Avatar(user_name[0].upper() if user_name else "U")
        user_layout.addWidget(avatar)

        name_label = QLabel(user_name)
        name_label.setStyleSheet("color: rgba(255, 255, 255, 0.85); font-weight: 500;")
        user_layout.addWidget(name_label)

        logout_btn = QPushButton("Logout")
        logout_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        logout_btn.setStyleSheet("""
            QPushButton {
                background: transparent;
                color: rgba(255, 255, 255, 0.7);
                border: none;
                padding: 8px 12px;
                font-size: 13px;
            }
            QPushButton:hover {
                color: white;
                background-color: rgba(255, 255, 255, 0.1);
                border-radius: 6px;
            }
        """)
        logout_btn.clicked.connect(self.logout)
        user_layout.addWidget(logout_btn)

        header_layout.addLayout(user_layout)
        main_layout.addWidget(header)

        # Content
        self.content_stack = QStackedWidget()

        self.dashboard = DashboardPage(self.user)
        self.analytics = AnalyticsPage()
        self.search = SearchPage(self.user)

        self.content_stack.addWidget(self.dashboard)
        self.content_stack.addWidget(self.analytics)
        self.content_stack.addWidget(self.search)

        main_layout.addWidget(self.content_stack, 1)
        self.stack.addWidget(self.main_container)

        self.switch_page("Dashboard")

    def switch_page(self, name):
        for btn_name, btn in self.nav_buttons.items():
            btn.setChecked(btn_name == name)

        if name == "Dashboard":
            self.content_stack.setCurrentWidget(self.dashboard)
        elif name == "Analytics":
            self.content_stack.setCurrentWidget(self.analytics)
            self.analytics.load_data()
        elif name == "Search":
            self.content_stack.setCurrentWidget(self.search)

    def show_login(self):
        self.stack.setCurrentWidget(self.login_page)

    def show_register(self):
        self.stack.setCurrentWidget(self.register_page)

    def logout(self):
        self.user = None
        self.show_login()


def main():
    app = QApplication(sys.argv)
    app.setStyle("Fusion")

    palette = QPalette()
    palette.setColor(QPalette.ColorRole.Window, QColor(COLORS["background"]))
    app.setPalette(palette)

    window = MainWindow()
    window.show()

    sys.exit(app.exec())


if __name__ == "__main__":
    main()
