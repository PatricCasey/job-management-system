const express = require('express');
const router = express.Router();
const axios = require('axios');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const User = require('../models/User');
require('dotenv').config();

// ===== Style Constants (Template 16) =====
const MAROON = "#7A0000";
const BLACK = "#2D2D2D";
const GRAY = "#555555";

const FONT_SIZE_NAME = 24;
const FONT_SIZE_SUBTITLE = 11;
const FONT_SIZE_CONTACT = 9;
const FONT_SIZE_SECTION = 11;
const FONT_SIZE_BODY = 10;

// ===== Job Title Cleaner =====
function cleanJobTitle(title) {
    if (!title) return "";

    let cleaned = title;

    // Remove parenthetical content: (Remote), (Hybrid), (On-site), (L5), (IC4), (Contract), etc.
    cleaned = cleaned.replace(/\s*\([^)]*\)\s*/g, " ");

    // Remove bracketed content: [Remote], [L5], etc.
    cleaned = cleaned.replace(/\s*\[[^\]]*\]\s*/g, " ");

    // Remove level codes at word boundaries: L1-L10, IC1-IC10, P1-P10, M1-M10, T1-T10
    cleaned = cleaned.replace(/\b[LICPMT]\d{1,2}\b/gi, "");

    // Remove roman numeral levels: I, II, III, IV, V, VI (when standalone or at end)
    cleaned = cleaned.replace(/\s+(I{1,3}|IV|VI?|VII?)(\s|$|,)/g, "$2");

    // Remove trailing level indicators after title: "Engineer II" -> "Engineer"
    cleaned = cleaned.replace(/\s+(I{1,3}|IV|VI?|VII?)\s*$/g, "");

    // Remove team/department names after dash or comma: "- Messaging", "- Platform", ", Growth Team"
    // Require a space before the dash so hyphenated titles like "Full-Stack Engineer" are preserved
    cleaned = cleaned.replace(/\s+[-–—]\s*[A-Za-z]+(\s+[A-Za-z]+)?\s*$/g, "");
    cleaned = cleaned.replace(/,\s*[A-Za-z]+\s+(Team|Org|Department|Division|Group)\s*$/gi, "");

    // Remove common suffixes: "- Remote", "- Hybrid", "- Contract", "- Full Time"
    cleaned = cleaned.replace(/\s*[-–—]\s*(Remote|Hybrid|On-?site|Contract|Full[- ]?Time|Part[- ]?Time)\s*$/gi, "");

    // Remove standalone location indicators
    cleaned = cleaned.replace(/\s*[-–—]\s*(US|USA|UK|EU|EMEA|APAC|Global)\s*$/gi, "");

    // Clean up multiple spaces and trim
    cleaned = cleaned.replace(/\s{2,}/g, " ").trim();

    // Remove trailing punctuation
    cleaned = cleaned.replace(/[,\-–—:;]\s*$/, "").trim();

    return cleaned;
}

// ===== Resume Text Parser =====
function parseResumeText(text) {
    const result = {
        summary: [],
        skills: [],
        experience: [],
        education: [],
        subtitle: ""
    };

    const lines = text.split("\n").map(l => l.trim()).filter(Boolean);
    let currentSection = null;
    let currentJob = null;
    let currentEdu = null;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const lower = line.toLowerCase().replace(/:$/, "");

        // Capture explicit SUBTITLE line from GPT output
        if (line.startsWith("SUBTITLE:")) {
            result.subtitle = cleanJobTitle(line.replace(/^SUBTITLE:\s*/, "").replace(/<<|>>/g, ""));
            continue;
        }

        // Detect section headers — use startsWith to handle "Summary:" or "Summary" with trailing text
        const lowerTrimmed = line.toLowerCase().replace(/[:\s]+$/g, "").trim();
        if (lowerTrimmed === "summary" || lowerTrimmed === "professional summary") {
            currentSection = "summary";
            currentJob = null;
            currentEdu = null;
            continue;
        }
        if (lowerTrimmed === "skills" || lowerTrimmed === "technical skills") {
            currentSection = "skills";
            currentJob = null;
            currentEdu = null;
            continue;
        }
        if (lowerTrimmed === "professional experience" || lowerTrimmed === "experience" || lowerTrimmed === "work experience") {
            currentSection = "experience";
            currentJob = null;
            currentEdu = null;
            continue;
        }
        if (lowerTrimmed === "education") {
            currentSection = "education";
            currentJob = null;
            currentEdu = null;
            continue;
        }
        if (lowerTrimmed === "certifications" || lowerTrimmed === "certification") {
            currentSection = "certifications";
            currentJob = null;
            currentEdu = null;
            continue;
        }

        // Skip certifications content entirely
        if (currentSection === "certifications") continue;

        if (currentSection === "summary") {
            result.summary.push(line);
        } else if (currentSection === "skills") {
            result.skills.push(line);
        } else if (currentSection === "experience") {
            // Structured format: COMPANY: ..., DATES: ..., DESCRIPTION: ..., TITLE: ...
            if (line.startsWith("COMPANY:")) {
                currentJob = {
                    companyAndLocation: line.replace(/^COMPANY:\s*/, "").replace(/<<|>>/g, ""),
                    dates: "",
                    description: "",
                    title: "",
                    bullets: []
                };
                result.experience.push(currentJob);
                continue;
            }
            if (line.startsWith("DATES:") && currentJob) {
                currentJob.dates = line.replace(/^DATES:\s*/, "").replace(/<<|>>/g, "");
                continue;
            }
            if (line.startsWith("DESCRIPTION:") && currentJob) {
                currentJob.description = line.replace(/^DESCRIPTION:\s*/, "").replace(/<<|>>/g, "");
                continue;
            }
            if (line.startsWith("TITLE:") && currentJob) {
                currentJob.title = line.replace(/^TITLE:\s*/, "").replace(/<<|>>/g, "");
                if (!result.subtitle) result.subtitle = cleanJobTitle(currentJob.title);
                continue;
            }

            // Fallback: old format "Title at Company (YYYY-MM – YYYY-MM)"
            const oldFmt = line.match(/^(.+?)\s+at\s+(.+?)\s*\((\d{4}-\d{2}\s*[–-]\s*\d{4}-\d{2})\)/i);
            if (oldFmt) {
                currentJob = {
                    companyAndLocation: oldFmt[2].trim().replace(/<<|>>/g, ""),
                    dates: oldFmt[3].trim(),
                    description: "",
                    title: oldFmt[1].trim().replace(/<<|>>/g, ""),
                    bullets: []
                };
                if (!result.subtitle) result.subtitle = cleanJobTitle(currentJob.title);
                result.experience.push(currentJob);
                continue;
            }

            // Bullet points
            if ((line.startsWith("-") || line.startsWith("•") || line.startsWith("●")) && currentJob) {
                currentJob.bullets.push(line.replace(/^[-•●]\s*/, ""));
            }
        } else if (currentSection === "education") {
            // Structured format: UNIVERSITY: ..., GRADUATION: ..., DEGREE: ..., COURSEWORK: ...
            if (line.startsWith("UNIVERSITY:")) {
                currentEdu = {
                    university: line.replace(/^UNIVERSITY:\s*/, "").replace(/<<|>>/g, ""),
                    graduation: "",
                    degree: "",
                    coursework: ""
                };
                result.education.push(currentEdu);
                continue;
            }
            if (line.startsWith("GRADUATION:") && currentEdu) {
                currentEdu.graduation = line.replace(/^GRADUATION:\s*/, "").replace(/<<|>>/g, "");
                continue;
            }
            if (line.startsWith("DEGREE:") && currentEdu) {
                currentEdu.degree = line.replace(/^DEGREE:\s*/, "").replace(/<<|>>/g, "");
                continue;
            }
            if (line.startsWith("COURSEWORK:") && currentEdu) {
                currentEdu.coursework = line.replace(/^COURSEWORK:\s*/, "").replace(/<<|>>/g, "");
                continue;
            }

            // Fallback: old format "Degree - University (Date)"
            const eduMatch = line.match(/^(Bachelor|Master|Associate|PhD|Doctor).+/i);
            if (eduMatch && !currentEdu) {
                currentEdu = {
                    university: "",
                    graduation: "",
                    degree: line,
                    coursework: ""
                };
                // Try to parse "Degree - University (Date)"
                const parts = line.match(/^(.+?)\s*-\s*(.+?)\s*\((.+?)\)/);
                if (parts) {
                    currentEdu.degree = parts[1].trim();
                    currentEdu.university = parts[2].trim();
                    currentEdu.graduation = parts[3].trim();
                }
                result.education.push(currentEdu);
                continue;
            }
            if (/Relevant Coursework/i.test(line) && currentEdu) {
                currentEdu.coursework = line.replace(/^Relevant Coursework[:\s]*/i, "");
                continue;
            }
        }
    }

    return result;
}

// ===== PDF Helper Functions =====
function drawSectionRule(doc) {
    const y = doc.y;
    doc.strokeColor(MAROON)
        .lineWidth(1)
        .moveTo(doc.page.margins.left, y)
        .lineTo(doc.page.width - doc.page.margins.right, y)
        .stroke();
    doc.y = y + 4;
}

function renderSectionHeader(doc, title) {
    doc.moveDown(0.4);
    doc.font("Bold")
        .fontSize(FONT_SIZE_SECTION)
        .fillColor(MAROON)
        .text(title.toUpperCase(), doc.page.margins.left, doc.y);
    doc.moveDown(0.1);
    drawSectionRule(doc);
    doc.moveDown(0.2);
}

function renderSplitLine(doc, leftText, leftFont, rightText, rightFont, fontSize) {
    const usable = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const savedY = doc.y;
    const leftX = doc.page.margins.left;
    const pageBefore = doc.bufferedPageRange().count;

    // Draw left text
    doc.font(leftFont).fontSize(fontSize).fillColor(BLACK);
    const leftHeight = doc.heightOfString(leftText, { width: usable * 0.7 });
    doc.text(leftText, leftX, savedY, { width: usable * 0.7 });

    // Draw right text at same Y (only if still on same page)
    doc.font(rightFont).fontSize(fontSize).fillColor(BLACK);
    const rightW = doc.widthOfString(rightText);
    const pageAfter = doc.bufferedPageRange().count;
    if (pageAfter === pageBefore) {
        doc.text(rightText, doc.page.width - doc.page.margins.right - rightW, savedY, {
            width: rightW + 2
        });
        doc.x = leftX;
        doc.y = savedY + Math.max(leftHeight, fontSize + 4);
    } else {
        // Page changed — just put right text on current page and let Y flow
        doc.text(rightText, doc.page.width - doc.page.margins.right - rightW, doc.page.margins.top, {
            width: rightW + 2
        });
        doc.x = leftX;
    }
}

function ensureSpace(doc, needed) {
    const remaining = doc.page.height - doc.page.margins.bottom - doc.y;
    if (remaining < needed) {
        doc.addPage();
    }
}

// ===== Template 2 Style Constants (Template 12 Style) =====
const T2_BLUE = "#5B7BD5";
const T2_SECTION_COLOR = "#C09060";
const T2_BLACK = "#3D3D3D";
const T2_GRAY = "#6B6B6B";
const T2_LINE_COLOR = "#CCCCCC";

// ===== Template 2 PDF Generator =====
function generateTemplate2PDF(doc, parsed, user, pageWidth) {
    // ===== HEADER =====
    // Name: large, bold, blue
    doc.font("Bold")
        .fontSize(30)
        .fillColor(T2_BLUE)
        .text(user.name, { align: "left" });

    // Subtitle (job title)
    if (parsed.subtitle) {
        doc.font("Regular")
            .fontSize(14)
            .fillColor(T2_BLACK)
            .text(parsed.subtitle, { align: "left" });
    }

    doc.moveDown(0.15);

    // Contact line with bullet separators
    doc.font("Regular")
        .fontSize(9)
        .fillColor(T2_GRAY)
        .text(`${user.address}  \u00B7  ${user.phone}  \u00B7  ${user.email}`, { align: "left" });

    doc.moveDown(0.5);

    // ===== SUMMARY (plain paragraph, no section header) =====
    if (parsed.summary.length > 0) {
        const summaryText = parsed.summary.join(" ").replace(/<<|>>/g, "");
        doc.font("Regular")
            .fontSize(10)
            .fillColor(T2_BLACK)
            .text(summaryText, doc.page.margins.left, doc.y, {
                width: pageWidth,
                align: "justify",
                lineGap: 2
            });
    }

    // Helper: Template 2 section header with thin gray line
    function t2SectionHeader(title) {
        doc.moveDown(0.6);
        doc.font("SemiBold")
            .fontSize(10.5)
            .fillColor(T2_BLUE)
            .text(title.toUpperCase(), doc.page.margins.left, doc.y);
        doc.moveDown(0.15);
        const lineY = doc.y;
        doc.strokeColor(T2_LINE_COLOR)
            .lineWidth(0.5)
            .moveTo(doc.page.margins.left, lineY)
            .lineTo(doc.page.width - doc.page.margins.right, lineY)
            .stroke();
        doc.y = lineY + 8;
    }

    // Helper: Split line (left-aligned + right-aligned on same row)
    function t2SplitLine(leftText, leftFont, rightText, rightFont, fontSize) {
        const usable = doc.page.width - doc.page.margins.left - doc.page.margins.right;
        const savedY = doc.y;
        const leftX = doc.page.margins.left;
        const pageBefore = doc.bufferedPageRange().count;

        doc.font(leftFont).fontSize(fontSize).fillColor(T2_BLACK);
        const leftHeight = doc.heightOfString(leftText, { width: usable * 0.7 });
        doc.text(leftText, leftX, savedY, { width: usable * 0.7 });

        doc.font(rightFont).fontSize(fontSize).fillColor(T2_BLACK);
        const rightW = doc.widthOfString(rightText);
        const pageAfter = doc.bufferedPageRange().count;
        if (pageAfter === pageBefore) {
            doc.text(rightText, doc.page.width - doc.page.margins.right - rightW, savedY, {
                width: rightW + 2
            });
            doc.x = leftX;
            doc.y = savedY + Math.max(leftHeight, fontSize + 4);
        } else {
            doc.text(rightText, doc.page.width - doc.page.margins.right - rightW, doc.page.margins.top, {
                width: rightW + 2
            });
            doc.x = leftX;
        }
    }

    // ===== WORK EXPERIENCE =====
    if (parsed.experience.length > 0) {
        t2SectionHeader("Work Experience");

        parsed.experience.forEach((job, idx) => {
            ensureSpace(doc, 100);
            if (idx > 0) doc.moveDown(0.4);

            // Job title (bold, left) | Dates (regular, right) — same line
            t2SplitLine(job.title || "", "Bold", job.dates, "Regular", 11);

            // Company name (regular, gray)
            if (job.companyAndLocation) {
                doc.font("Regular")
                    .fontSize(10)
                    .fillColor(T2_GRAY)
                    .text(job.companyAndLocation, doc.page.margins.left, doc.y, { width: pageWidth });
                doc.moveDown(0.25);
            }

            // Bullet points (plain text, no keyword bolding)
            const bulletIndent = 16;
            const leftX = doc.page.margins.left;
            job.bullets.forEach(bullet => {
                const plainBullet = bullet.replace(/<<|>>/g, "");
                doc.font("Regular").fontSize(10);
                const textH = doc.heightOfString(plainBullet, { width: pageWidth - bulletIndent });
                ensureSpace(doc, Math.min(textH + 4, 60));

                const bulletY = doc.y;
                const bulletPage = doc.bufferedPageRange().count;

                // Filled circle bullet marker (drawn as vector circle for font compatibility)
                doc.save();
                doc.circle(leftX + 4, bulletY + 7.5, 2.2).fill(T2_BLACK);
                doc.restore();

                // Bullet text
                doc.font("Regular")
                    .fontSize(10)
                    .fillColor(T2_BLACK)
                    .text(plainBullet, leftX + bulletIndent, bulletY, {
                        width: pageWidth - bulletIndent,
                        lineGap: 1
                    });

                const afterPage = doc.bufferedPageRange().count;
                doc.x = leftX;
                if (afterPage === bulletPage) {
                    doc.y = Math.max(doc.y, bulletY + textH + 2);
                }
            });

            doc.moveDown(0.2);
        });
    }

    // ===== EDUCATION =====
    if (parsed.education.length > 0) {
        t2SectionHeader("Education");

        parsed.education.forEach(edu => {
            ensureSpace(doc, 60);

            // University (bold, left) | Graduation date (regular, right)
            t2SplitLine(edu.university, "Bold", edu.graduation, "Regular", 10);

            // Degree
            if (edu.degree) {
                doc.font("Regular")
                    .fontSize(10)
                    .fillColor(T2_BLACK)
                    .text(edu.degree, doc.page.margins.left, doc.y, { width: pageWidth });
            }

            // Coursework
            if (edu.coursework) {
                doc.font("Italic")
                    .fontSize(10)
                    .fillColor(T2_GRAY)
                    .text(edu.coursework, doc.page.margins.left, doc.y, { width: pageWidth });
            }

            doc.moveDown(0.4);
        });
    }

    // ===== SKILLS & OTHER =====
    if (parsed.skills.length > 0) {
        t2SectionHeader("Skills & Other");

        const labelIndent = 170;
        const skillLeftX = doc.page.margins.left;
        parsed.skills.forEach(skillLine => {
            const colonIdx = skillLine.indexOf(":");
            if (colonIdx > -1) {
                const label = skillLine.substring(0, colonIdx + 1).replace(/<<|>>/g, "");
                const value = skillLine.substring(colonIdx + 1).trim().replace(/<<|>>/g, "");

                // Measure heights BEFORE capturing Y so ensureSpace can page-break first
                doc.font("Bold").fontSize(10);
                const labelHeight = doc.heightOfString(label, { width: labelIndent });

                doc.font("Regular").fontSize(10);
                const valueHeight = doc.heightOfString(value, { width: pageWidth - labelIndent });

                const rowHeight = Math.max(labelHeight, valueHeight, 12);
                ensureSpace(doc, rowHeight + 4);

                // NOW capture Y — after any page break
                const skillY = doc.y;

                doc.font("Bold")
                    .fontSize(10)
                    .fillColor(T2_BLACK)
                    .text(label, skillLeftX, skillY, { width: labelIndent });

                doc.font("Regular")
                    .fontSize(10)
                    .fillColor(T2_BLACK)
                    .text(value, skillLeftX + labelIndent, skillY, {
                        width: pageWidth - labelIndent
                    });

                doc.x = skillLeftX;
                doc.y = skillY + rowHeight;
            } else {
                ensureSpace(doc, 14);
                doc.font("Regular")
                    .fontSize(10)
                    .fillColor(T2_BLACK)
                    .text(skillLine.replace(/<<|>>/g, ""), skillLeftX, doc.y);
            }
            doc.moveDown(0.15);
        });
    }
}

// ===== Template 3 Style Constants (Enhancv-style two-column) =====
const T3_BLUE = "#2079C7";
const T3_BLACK = "#2D2D2D";
const T3_GRAY = "#888888";
const T3_LIGHT_GRAY = "#CCCCCC";

// ===== Template 3 Icon Helpers =====
// All icons are ~10pt bounding box with visual center at (x+5, y+5).
// To align with text, call at y = textY + (fontSize*0.5 - 5).
function t3PhoneIcon(doc, x, y, color) {
    doc.save().fillColor(color);
    // Phone body: 6.5w x 9h
    doc.roundedRect(x + 1.5, y + 0.5, 6.5, 9, 1.2).fill();
    doc.fillColor('white');
    doc.roundedRect(x + 2.8, y + 2, 3.9, 4.5, 0.4).fill();
    doc.circle(x + 4.75, y + 7.8, 0.65).fill();
    doc.restore();
}

function t3EmailIcon(doc, x, y, color) {
    doc.save();
    doc.strokeColor(color).lineWidth(0.7).lineJoin('round');
    // Envelope: 9w x 6.5h, centered in 10pt box
    doc.rect(x + 0.5, y + 1.8, 9, 6.5).stroke();
    doc.moveTo(x + 0.5, y + 1.8).lineTo(x + 5, y + 5.5).lineTo(x + 9.5, y + 1.8).stroke();
    doc.restore();
}

function t3LocationIcon(doc, x, y, color) {
    doc.save().fillColor(color);
    // Pin: circle r=2.8 at y+3, tip at y+9.5
    doc.circle(x + 4, y + 3, 2.8).fill();
    doc.moveTo(x + 1.5, y + 3.5).lineTo(x + 4, y + 9.5).lineTo(x + 6.5, y + 3.5).fill();
    doc.fillColor('white');
    doc.circle(x + 4, y + 3, 1.1).fill();
    doc.restore();
}

function t3CalendarIcon(doc, x, y, color) {
    doc.save();
    doc.strokeColor(color).fillColor(color).lineWidth(0.6);
    // Calendar body: 9w x 7h
    doc.roundedRect(x + 0.5, y + 2, 9, 7, 0.5).stroke();
    doc.roundedRect(x + 0.5, y + 2, 9, 2.2, 0.5).fill();
    doc.strokeColor(color).lineWidth(0.8).lineCap('round');
    doc.moveTo(x + 3, y + 0.5).lineTo(x + 3, y + 3.2).stroke();
    doc.moveTo(x + 7, y + 0.5).lineTo(x + 7, y + 3.2).stroke();
    doc.restore();
}

// ===== Template 3 Section Header with thick blue underline =====
function t3SectionHeader(doc, title, x, y, width) {
    doc.font("Bold").fontSize(12).fillColor(T3_BLACK);
    doc.text(title.toUpperCase(), x, y, { width: width });
    const lineY = doc.y + 2;
    doc.strokeColor(T3_BLUE).lineWidth(2.5);
    doc.moveTo(x, lineY).lineTo(x + width, lineY).stroke();
    return lineY + 8;
}

// ===== Template 3 Dotted Separator =====
function t3DottedSep(doc, x, y, width) {
    doc.save();
    doc.strokeColor(T3_LIGHT_GRAY).lineWidth(0.5);
    doc.dash(2, { space: 2 });
    doc.moveTo(x, y).lineTo(x + width, y).stroke();
    doc.undash();
    doc.restore();
}

// ===== Template 3 PDF Generator (Enhancv-style two-column) =====
function generateTemplate3PDF(doc, parsed, user, pageWidth) {
    const leftMargin = doc.page.margins.left;
    const pageW = doc.page.width;
    const pageH = doc.page.height;
    const usableW = pageW - leftMargin - doc.page.margins.right;
    const usableBottom = pageH - doc.page.margins.bottom;
    const topMargin = doc.page.margins.top;

    // Two-column dimensions
    const gap = 22;
    const leftColW = Math.round(usableW * 0.585);
    const rightColW = usableW - leftColW - gap;
    const leftColX = leftMargin;
    const rightColX = leftMargin + leftColW + gap;

    let y = topMargin;

    // ===== HEADER (full width) =====
    doc.font("Bold").fontSize(24).fillColor(T3_BLACK);
    doc.text(user.name, leftMargin, y, { width: usableW });
    y = doc.y;

    if (parsed.subtitle) {
        doc.font("Regular").fontSize(12).fillColor(T3_BLUE);
        doc.text(parsed.subtitle, leftMargin, y, { width: usableW });
        y = doc.y;
    }

    y += 6;

    // Contact line with icons
    const contactY = y;
    let cx = leftMargin;

    doc.font("Regular").fontSize(9).fillColor(T3_GRAY);
    const contactTextY = contactY;
    // OpenSans has tall ascenders — visible glyphs start ~1.5pt below textY.
    // Align icon tops with visible glyph tops by adding offset.
    const contactIconY = contactTextY + 1.5;

    t3PhoneIcon(doc, cx, contactIconY, T3_GRAY);
    cx += 13;
    const phoneStr = user.phone || "";
    doc.text(phoneStr, cx, contactTextY, { lineBreak: false });
    cx += doc.widthOfString(phoneStr) + 16;

    t3EmailIcon(doc, cx, contactIconY, T3_GRAY);
    cx += 13;
    const emailStr = user.email || "";
    doc.text(emailStr, cx, contactTextY, { lineBreak: false });
    cx += doc.widthOfString(emailStr) + 16;

    t3LocationIcon(doc, cx, contactIconY, T3_GRAY);
    cx += 13;
    const addressStr = user.address || "";
    doc.text(addressStr, cx, contactTextY, { lineBreak: false });

    y = contactY + 16;
    const contentStartY = y;

    // ===== RIGHT COLUMN: SUMMARY + SKILLS (page 1 only) =====
    // IMPORTANT: Right column must NOT overflow page 1, otherwise the left
    // column Experience would be pushed to page 2 leaving page 1 empty.
    let rightY = contentStartY;

    rightY = t3SectionHeader(doc, "Summary", rightColX, rightY, rightColW);

    if (parsed.summary.length > 0) {
        const summaryText = parsed.summary.join(" ").replace(/<<|>>/g, "");
        doc.font("Regular").fontSize(9).fillColor(T3_BLACK);
        const summaryH = doc.heightOfString(summaryText, { width: rightColW, lineGap: 2 });
        if (rightY + summaryH < usableBottom) {
            doc.text(summaryText, rightColX, rightY, {
                width: rightColW,
                lineGap: 2,
                align: "left"
            });
            rightY = doc.y + 12;
        }
    }

    if (rightY + 25 < usableBottom) {
        rightY = t3SectionHeader(doc, "Skills", rightColX, rightY, rightColW);
    }

    if (parsed.skills.length > 0) {
        parsed.skills.forEach(skillLine => {
            if (rightY + 30 > usableBottom) return; // skip if no space on page 1
            const colonIdx = skillLine.indexOf(":");
            if (colonIdx > -1) {
                const label = skillLine.substring(0, colonIdx).replace(/<<|>>/g, "").trim();
                const fullText = skillLine.replace(/<<|>>/g, "");

                // Pre-check total height for this skill block
                doc.font("Bold").fontSize(10);
                const labelH = doc.heightOfString(label, { width: rightColW });
                doc.font("Regular").fontSize(9);
                const textH = doc.heightOfString(fullText, { width: rightColW - 12, lineGap: 1.5 });
                if (rightY + labelH + 10 + textH + 8 > usableBottom) return;

                doc.font("Bold").fontSize(10).fillColor(T3_BLUE);
                doc.text(label, rightColX, rightY, { width: rightColW });
                rightY = doc.y + 4;

                t3DottedSep(doc, rightColX, rightY, rightColW);
                rightY += 6;

                doc.font("Regular").fontSize(9).fillColor(T3_BLACK);
                doc.text(fullText, rightColX + 12, rightY, {
                    width: rightColW - 12,
                    lineGap: 1.5
                });
                rightY = doc.y + 8;
            } else {
                doc.font("Regular").fontSize(9);
                const lineH = doc.heightOfString(skillLine, { width: rightColW });
                if (rightY + lineH > usableBottom) return;
                doc.font("Regular").fontSize(9).fillColor(T3_BLACK);
                doc.text(skillLine.replace(/<<|>>/g, ""), rightColX, rightY, { width: rightColW });
                rightY = doc.y + 4;
            }
        });
    }

    // ===== LEFT COLUMN: EXPERIENCE (left column on page 1, full width on page 2+) =====
    let leftY = contentStartY;
    let currentPage = 0; // track page for width switching

    // Helper: experience always stays in the left column (two-column on all pages)
    function getColW() { return leftColW; }
    function getColX() { return leftColX; }

    // Education in the right column (rendered once when page 2 is created)
    let educationRendered = false;
    function renderEducationRight(startY) {
        if (educationRendered || parsed.education.length === 0) return;
        educationRendered = true;

        let ry = startY;
        const ew = rightColW;
        const ex = rightColX;

        ry = t3SectionHeader(doc, "Education", ex, ry, ew);

        parsed.education.forEach((edu, idx) => {
            if (idx > 0) {
                t3DottedSep(doc, ex, ry, ew);
                ry += 8;
            }

            // Degree (bold, black)
            if (edu.degree) {
                doc.font("Bold").fontSize(10.5).fillColor(T3_BLACK);
                doc.text(edu.degree, ex, ry, { width: ew });
                ry = doc.y;
            }

            // University (bold, blue)
            if (edu.university) {
                doc.font("Bold").fontSize(10).fillColor(T3_BLUE);
                const uniName = edu.university.split(",")[0].trim();
                doc.text(uniName, ex, ry, { width: ew });
                ry = doc.y + 1;
            }

            // Date + Location with icons
            let elx = ex;
            const eduTextY = ry;
            const eduIconY = eduTextY + 1;

            if (edu.graduation) {
                t3CalendarIcon(doc, elx, eduIconY, T3_GRAY);
                elx += 12;
                doc.font("Regular").fontSize(8.5).fillColor(T3_GRAY);
                doc.text(edu.graduation, elx, eduTextY, { lineBreak: false });
                elx += doc.widthOfString(edu.graduation) + 12;
            }

            const eduLoc = edu.university && edu.university.includes(",")
                ? edu.university.split(",").slice(1).join(",").trim()
                : "";
            if (eduLoc) {
                t3LocationIcon(doc, elx, eduIconY, T3_GRAY);
                elx += 12;
                doc.font("Regular").fontSize(8.5).fillColor(T3_GRAY);
                doc.text(eduLoc, elx, eduTextY, { lineBreak: false });
            }

            ry = eduTextY + 14;

            // Coursework as bullet points
            if (edu.coursework) {
                const courses = edu.coursework.split(/[•]/).map(c => c.trim()).filter(Boolean);
                courses.forEach(course => {
                    doc.save();
                    doc.circle(ex + 4, ry + 5, 1.5).fill(T3_BLACK);
                    doc.restore();

                    doc.font("Regular").fontSize(9).fillColor(T3_BLACK);
                    doc.text(course, ex + 12, ry, { width: ew - 12 });
                    ry = doc.y + 2;
                });
            }

            ry += 6;
        });
    }

    if (parsed.experience.length > 0) {
        leftY = t3SectionHeader(doc, "Experience", getColX(), leftY, getColW());

        parsed.experience.forEach((job, idx) => {
            if (leftY + 80 > usableBottom) {
                doc.addPage();
                currentPage++;
                leftY = topMargin;
                if (currentPage === 1) renderEducationRight(topMargin);
            }

            let w = getColW();
            let sx = getColX();

            if (idx > 0) {
                t3DottedSep(doc, sx, leftY, w);
                leftY += 8;
            }

            // Job title (bold, black)
            doc.font("Bold").fontSize(10.5).fillColor(T3_BLACK);
            doc.text(job.title || "", sx, leftY, { width: w });
            leftY = doc.y;

            // Company name (bold, blue)
            if (job.companyAndLocation) {
                doc.font("Bold").fontSize(10).fillColor(T3_BLUE);
                const companyName = job.companyAndLocation.split(",")[0].trim();
                doc.text(companyName, sx, leftY, { width: w });
                leftY = doc.y + 1;
            }

            // Date + Location with icons
            let dlx = sx;
            const dateTextY = leftY;
            const dateIconY = dateTextY + 1;

            if (job.dates) {
                t3CalendarIcon(doc, dlx, dateIconY, T3_GRAY);
                dlx += 12;
                doc.font("Regular").fontSize(8.5).fillColor(T3_GRAY);
                doc.text(job.dates, dlx, dateTextY, { lineBreak: false });
                dlx += doc.widthOfString(job.dates) + 12;
            }

            const locText = job.companyAndLocation && job.companyAndLocation.includes(",")
                ? job.companyAndLocation.split(",").slice(1).join(",").trim()
                : "Remote";
            t3LocationIcon(doc, dlx, dateIconY, T3_GRAY);
            dlx += 12;
            doc.font("Regular").fontSize(8.5).fillColor(T3_GRAY);
            doc.text(locText, dlx, dateTextY, { lineBreak: false });

            leftY = dateTextY + 14;

            // Company description
            w = getColW();
            sx = getColX();
            if (job.description) {
                doc.font("Regular").fontSize(9).fillColor(T3_BLACK);
                doc.text(job.description, sx, leftY, { width: w, lineGap: 1 });
                leftY = doc.y + 4;
            }

            // Bullet points
            const bulletIndent = 12;
            job.bullets.forEach(bullet => {
                const plainBullet = bullet.replace(/<<|>>/g, "");
                w = getColW();
                sx = getColX();
                doc.font("Regular").fontSize(9);
                const bH = doc.heightOfString(plainBullet, { width: w - bulletIndent });

                if (leftY + bH + 4 > usableBottom) {
                    doc.addPage();
                    currentPage++;
                    leftY = topMargin;
                    if (currentPage === 1) renderEducationRight(topMargin);
                    w = getColW();
                    sx = getColX();
                }

                doc.save();
                doc.circle(sx + 4, leftY + 5, 1.5).fill(T3_BLACK);
                doc.restore();

                doc.font("Regular").fontSize(9).fillColor(T3_BLACK);
                doc.text(plainBullet, sx + bulletIndent, leftY, {
                    width: w - bulletIndent,
                    lineGap: 1
                });
                leftY = doc.y + 2;
            });

            leftY += 4;
        });
    }

    // ===== EDUCATION (only if not already rendered in right column on page 2) =====
    if (parsed.education.length > 0 && !educationRendered) {
        if (leftY + 50 > usableBottom) {
            doc.addPage();
            currentPage++;
            leftY = topMargin;
        }

        let w = getColW();
        let sx = getColX();
        leftY = t3SectionHeader(doc, "Education", sx, leftY, w);

        parsed.education.forEach((edu, idx) => {
            if (leftY + 50 > usableBottom) {
                doc.addPage();
                currentPage++;
                leftY = topMargin;
            }

            w = getColW();
            sx = getColX();

            if (idx > 0) {
                t3DottedSep(doc, sx, leftY, w);
                leftY += 8;
            }

            // Degree (bold, black)
            if (edu.degree) {
                doc.font("Bold").fontSize(10.5).fillColor(T3_BLACK);
                doc.text(edu.degree, sx, leftY, { width: w });
                leftY = doc.y;
            }

            // University (bold, blue)
            if (edu.university) {
                doc.font("Bold").fontSize(10).fillColor(T3_BLUE);
                const uniName = edu.university.split(",")[0].trim();
                doc.text(uniName, sx, leftY, { width: w });
                leftY = doc.y + 1;
            }

            // Date + Location with icons
            let elx = sx;
            const eduTextY = leftY;
            const eduIconY = eduTextY + 1;

            if (edu.graduation) {
                t3CalendarIcon(doc, elx, eduIconY, T3_GRAY);
                elx += 12;
                doc.font("Regular").fontSize(8.5).fillColor(T3_GRAY);
                doc.text(edu.graduation, elx, eduTextY, { lineBreak: false });
                elx += doc.widthOfString(edu.graduation) + 12;
            }

            const eduLoc = edu.university && edu.university.includes(",")
                ? edu.university.split(",").slice(1).join(",").trim()
                : "";
            if (eduLoc) {
                t3LocationIcon(doc, elx, eduIconY, T3_GRAY);
                elx += 12;
                doc.font("Regular").fontSize(8.5).fillColor(T3_GRAY);
                doc.text(eduLoc, elx, eduTextY, { lineBreak: false });
            }

            leftY = eduTextY + 14;

            // Coursework as bullet points
            if (edu.coursework) {
                w = getColW();
                sx = getColX();
                const courses = edu.coursework.split(/[•]/).map(c => c.trim()).filter(Boolean);
                courses.forEach(course => {
                    doc.save();
                    doc.circle(sx + 4, leftY + 5, 1.5).fill(T3_BLACK);
                    doc.restore();

                    doc.font("Regular").fontSize(9).fillColor(T3_BLACK);
                    doc.text(course, sx + 12, leftY, { width: w - 12 });
                    leftY = doc.y + 2;
                });
            }

            leftY += 6;
        });
    }
}

// Search resumes by user and keyword
router.get('/search', async (req, res) => {
    const { userId, keyword, page = 1 } = req.query;

    if (!userId) return res.status(400).json({ error: 'userId required' });
    const query = { user: userId };
    if (keyword && keyword.trim()) {
        query.$or = [
            { jobDesc: { $regex: keyword, $options: 'i' } },
            { resumeText: { $regex: keyword, $options: 'i' } }
        ];
    }
    try {
        const Resume = require('../models/Resume');
        const limit = 10;
        const pageNum = Math.max(parseInt(page, 10) || 1, 1);
        const skip = (pageNum - 1) * limit;

        const [total, resumes] = await Promise.all([
            Resume.countDocuments(query),
            Resume.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit)
        ]);

        const pages = Math.ceil(total / limit) || 1;
        res.json({ resumes, total, page: pageNum, pages });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post('/generate', async (req, res) => {
    const { userId, jobUrl, jobDesc } = req.body;

    try {
        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });

        const educationText = user.education
            ? Object.entries(user.education)
                .map(([type, degree]) =>
                    `Degree: ${type.charAt(0).toUpperCase() + type.slice(1)}
Institution: ${degree.university}
Graduation Date: ${degree.graduation}`)
                .join('\n\n')
            : '';

        const companiesText = user.companies
            .map(c => `Company: ${c.name} From:${c.start} To:${c.end}`)
            .join('\n\n');

        const prompt = `
        Please make resume with perfect match with "${jobDesc}".

        CRITICAL — Job title and seniority matching:
        - Read the job description carefully. Identify the core job role and seniority level.
        - The FIRST line of your output must be: SUBTITLE: <a realistic, clean job title based on the job description>
        - IMPORTANT: The SUBTITLE and TITLE fields must be realistic job titles that a real company would use. Strip out any internal level codes (like "L5", "L6", "IC4", "P3"), team/department names (like "- Messaging", "- Platform", "- Growth"), and company-specific jargon. For example:
          * JD says "Data Engineer (L5) - Messaging" → use "Senior Data Engineer"
          * JD says "Software Engineer II - Payments" → use "Software Engineer"
          * JD says "Staff SWE, Infrastructure" → use "Staff Software Engineer"
          * JD says "Frontend Engineer (L4) - Growth" → use "Frontend Engineer"
          Keep only the standard industry job title that would appear on LinkedIn or a real offer letter.
        - The Summary must match the seniority level. If the job says "Junior", do NOT say "9 years of experience as a senior engineer". Instead say something appropriate like "A motivated developer with hands-on experience in..." matching the tone and level of the job description.
        - For TITLE in each company: make each job title closely related to the job description role. Use variations that show career progression toward that role. For example if the job is for a Senior Data Engineer, use titles like "Senior Data Engineer", "Data Engineer", "Junior Data Engineer", "Data Analyst" — NOT "Senior Architect" or "Lead Platform Engineer". The most recent company title should be the closest match to the target role. NEVER include level codes, team names, or internal designations in any TITLE field.

        Using the style of professional resume (clear headers, concise summary, bullet-pointed achievements with quantified results), generate a complete resume for this candidate.
        Format requirements:
        - Clear section headers: Summary, Skills, Professional Experience, Education.
        - Do NOT include a Certifications section at all.
        - Skills: Organize into 4-6 categories that make sense for THIS specific job. Choose category names that logically group the skills required in the job description. Each category label must accurately describe its contents — do NOT force unrelated skills into a mismatched category.
          Rules for skill categories:
          1. Read the job description and identify the major skill areas it requires.
          2. Create category names that genuinely fit those areas (e.g., for a Jira consultant role use "Project Management Tools", "Scripting & Automation", "Data Management" — NOT "Cloud, DevOps & Tools").
          3. Every skill listed under a category must logically belong there. "Microsoft Office Suite" is NOT a Cloud/DevOps tool. "API integrations" is NOT a Cloud/DevOps tool.
          4. Only list actual technologies, tools, platforms, languages, and frameworks — not vague concepts like "Data structures" or "Information Technology".
          5. Include all relevant technologies mentioned in the job description.
          Format: one category per line as "Category Name: skill1, skill2, skill3"
        Do NOT use markdown, asterisks, or special characters like ** or ##. Use plain text only.
        Do NOT include placeholder lines like [Candidate's Name] or [Phone Number].
        Remove all blank lines between skill categories.

        Writing style:
        - Use clear, professional language with easy-to-read sentences.
        - Avoid using asterisks (*) or markdown symbols; use plain text.
        - Focus on achievements, impact, and technical depth to attract client's focus.
        - SPELLING & GRAMMAR: Your output must be 100% free of spelling errors, grammatical mistakes, and typos. Double-check every word before finalizing. Use correct verb tenses (past tense for previous roles, present tense only for current role). Ensure subject-verb agreement, correct prepositions, and proper punctuation throughout. Common mistakes to avoid: "it's" vs "its", "effect" vs "affect", "insure" vs "ensure", run-on sentences, comma splices, and sentence fragments.
        - IMPACT-FIRST writing: Every bullet and every sentence in the Summary must demonstrate measurable impact. Do NOT describe what you were "responsible for" — describe what you ACHIEVED and the result. Recruiters scan for impact numbers within the first 3 words after the verb. Structure: [Verb] [thing] → [result with number]. Example: "Reduced API response time from 4s to 200ms by refactoring query logic and adding <<Redis>> caching layer, serving 15K daily active users."
        - Do NOT use any percentage numbers like "30 percent", "20 percent", "by 40%", "by 25%". Senior engineers describe impact with absolute numbers instead (e.g., "from 12s to 800ms", "processing 3M records daily", "across 40 microservices", "serving 10K concurrent users"). Use counts, durations, throughputs, or scale — never percentages.
        - Every bullet MUST mention specific technologies, tools, or frameworks by name.
        - Every bullet MUST include a measurable outcome with absolute numbers (not percentages).
        - Write like a senior engineer describing real project work, not generic responsibilities.
        - IMPORTANT: In the Summary section AND in bullet points, wrap every technical keyword (technology name, framework, tool, protocol, service name, language) inside double angle brackets like <<Kafka>>, <<React>>, <<PostgreSQL>>, <<Kubernetes>>, <<REST API>>, <<CI/CD>>. This is used for formatting only. Example: "Built a streaming pipeline with <<Apache Kafka>> and <<Spark Structured Streaming>>, processing 3M events daily."
        - Do NOT use <<>> in the SUBTITLE, COMPANY, DATES, DESCRIPTION, or TITLE fields. Only use <<>> inside the Summary text and the dash (-) bullet point lines.

        CRITICAL — Avoid buzzwords and repetition:
        - Do NOT use these overused cliché words/phrases ANYWHERE in the resume (Summary, bullets, descriptions — nowhere): "synergy", "leverage", "utilize", "spearheaded", "dynamic", "innovative", "cutting-edge", "best-in-class", "robust", "scalable solutions", "strategic", "proactive", "fast-paced environment", "go-to person", "think outside the box", "team player", "results-driven", "self-starter", "detail-oriented", "passion", "thrive", "adept at", "proven track record", "presentation skills", "strong communication skills", "highly skilled", "extensive experience", "seasoned professional", "committed to", "dedicated to", "responsible for", "in charge of", "various", "numerous", "several projects", "advanced knowledge", "expert in".
        - The Summary must contain ZERO vague phrases. Every sentence must state a specific technology, a concrete number, or a measurable domain scope — never generic self-descriptions like "proven track record" or "adept at problem-solving".
        - Instead use direct, concrete language. Say exactly what you did and what happened.
        - ABSOLUTE RULE — ZERO repeated action verbs: Every single bullet point across the ENTIRE resume must start with a UNIQUE action verb. No verb may appear more than ONCE in the entire document — not even across different companies. Before writing each bullet, check every previous bullet to make sure you have not already used that verb.
        - BANNED frequently-overused verbs (do NOT use these AT ALL): "Enhanced", "Improved", "Contributed", "Managed", "Assisted", "Helped", "Worked", "Handled", "Supported", "Utilized", "Developed". These are weak, generic verbs that ATS scanners and resume reviewers penalize.
        - Instead, use strong, specific action verbs. Here is a bank of 50+ verbs — pick each one ONLY ONCE:
          Architected, Engineered, Constructed, Formulated, Created, Configured, Established, Assembled, Deployed, Orchestrated, Migrated, Automated, Redesigned, Refactored, Streamlined, Consolidated, Integrated, Pioneered, Implemented, Executed, Transformed, Accelerated, Parallelized, Optimized, Eliminated, Reduced, Resolved, Diagnosed, Overhauled, Modernized, Decoupled, Provisioned, Instrumented, Benchmarked, Standardized, Documented, Authored, Directed, Mentored, Coordinated, Negotiated, Presented, Delivered, Launched, Scaled, Built, Programmed, Coded, Prototyped, Containerized, Virtualized, Partitioned, Indexed, Normalized, Catalogued, Secured, Hardened, Audited, Monitored, Tested, Validated, Certified.
        - NEVER repeat the same phrase or sentence structure more than once. Vary sentence length and pattern.
        - Do NOT start more than one bullet with the same word across all companies combined.
        - In the Summary, avoid generic filler phrases. Every sentence must state a concrete skill, domain, or accomplishment.

        CRITICAL — Strong accomplishment-driven bullets with HARD DATA:
        - Hiring managers at the senior level look for hard data above everything else. Every bullet MUST contain at least one concrete number. Not vague words like "significantly" or "greatly" — actual numbers.
        - Every bullet must follow this formula: [Action verb] + [what you built/did] + [with what technology] + [measurable result with a number].
        - Types of hard data to include: record counts (3M rows, 500K events/day), latency (from 12s to 800ms), user counts (serving 10K concurrent users), system scale (across 40 microservices, 15 data sources), time saved (reduced from 3 hours to 10 minutes), team/project scope (led team of 6, across 4 squads), SLA targets (99.9% uptime), data volume (processing 2TB daily), infrastructure (deployed to 8-node cluster).
        - BAD (no data): "Managed data pipelines" or "Contributed to system improvements" or "Improved system performance significantly"
        - GOOD (hard data): "Architected a real-time ingestion pipeline using <<Apache Kafka>> and <<Spark Structured Streaming>>, processing 5M events daily across 12 partitioned topics with sub-second latency"
        - BAD (vague): "Enhanced data quality across the organization"
        - GOOD (specific): "Built an automated data validation framework using <<Great Expectations>> and <<Python>>, catching 150+ schema violations per week across 30 production tables"
        - Every role must demonstrate IMPACT. For senior roles: show leadership, architecture decisions, scale. For mid roles: show ownership, technical depth, team contributions. For junior roles: show learning speed, hands-on delivery, initiative.
        - Each company section should read as a compelling narrative of accomplishments — not a list of generic duties or responsibilities.

        ATS (Applicant Tracking System) Optimization — this resume WILL be scored by AI resume scanners. You MUST maximize keyword match score:

        STEP 1 — Keyword extraction (do this mentally before writing):
        Read the entire job description and extract EVERY keyword, phrase, and term into these categories:
        a) Job title variations (e.g., "Software Engineer", "SWE", "Developer")
        b) Hard skills & technologies (e.g., "Python", "AWS", "Docker", "Kubernetes")
        c) Methodologies & processes (e.g., "Agile", "Scrum", "Kanban", "SDLC", "DevOps", "TDD", "BDD", "CI/CD")
        d) Domain/industry terms (e.g., "data pipeline", "ETL", "microservices", "cloud migration", "distributed systems", "machine learning")
        e) Certifications & standards mentioned (e.g., "AWS Certified", "ISO 27001", "SOC 2", "PCI DSS", "HIPAA")
        f) Soft skill phrases the JD uses (e.g., "cross-functional collaboration", "stakeholder communication", "technical mentorship", "code review")
        g) Business context terms (e.g., "SaaS", "B2B", "e-commerce", "fintech", "healthcare", "supply chain")
        h) Action/responsibility phrases (e.g., "troubleshoot", "root cause analysis", "capacity planning", "incident response", "performance tuning")

        STEP 2 — Keyword placement rules:
        - Use a realistic, clean version of the job title (without internal level codes, team names, or company-specific jargon) in the SUBTITLE and the most recent company TITLE.
        - EVERY keyword from categories (a) through (h) must appear at least ONCE somewhere in the resume — in Summary, Skills, bullet points, or company descriptions.
        - Use the EXACT phrasing from the job description. If the JD says "RESTful APIs", write "RESTful APIs" — not "REST services" or "API development". If the JD says "cross-functional teams", write "cross-functional teams" — not "working with other teams".
        - Include both the spelled-out form AND abbreviation where applicable (e.g., "Continuous Integration/Continuous Deployment (CI/CD)", "Amazon Web Services (AWS)", "Software Development Life Cycle (SDLC)").
        - Front-load the most important keywords in the Summary (first 2-3 sentences). The Summary should contain at least 60% of the JD's key terms.
        - In Skills, list every technology, tool, methodology, framework, and platform mentioned in the job description. Also include closely related industry-standard tools that someone in this role would use, even if not explicitly listed.
        - Distribute keywords across ALL sections — do not cluster them only in Skills. Bullet points should naturally embed 2-4 JD keywords each.
        - Use standard section headers: Summary, Skills, Professional Experience, Education.

        STEP 3 — Industry keyword coverage:
        - Beyond what the JD explicitly lists, include standard industry keywords that hiring managers in this field expect. For example, a backend engineer role should mention "API design", "database optimization", "system design", "load balancing", "caching", "logging and monitoring" even if the JD doesn't spell out every one.
        - If the JD mentions a cloud provider (AWS/Azure/GCP), include 3-5 specific services from that provider in your bullets (e.g., for AWS: "EC2", "S3", "Lambda", "RDS", "CloudWatch").
        - If the JD mentions "Agile" or "Scrum", reference sprint planning, retrospectives, or iterative development in at least one bullet.
        - If the JD mentions collaboration or leadership, include bullets about code reviews, mentoring junior developers, or leading technical discussions.

        Summary:
        Write 4-6 impactful sentences. Match the tone to the job description seniority:
        - If the job is senior/staff level: mention years of experience (use the number 9) and deep expertise.
        - If the job is mid-level: mention solid experience and growing expertise.
        - If the job is junior/entry level: focus on enthusiasm, hands-on skills, and foundational knowledge — do NOT mention "9 years of experience" for a junior role.
        Always mention the specific tech skills required in the job description.
        Wrap technical keywords in <<>> in the Summary too, e.g., "Experienced in <<Python>>, <<Jira>>, and <<REST API>> integrations."

        Skills:

        Professional Experience:
        For each company, use this EXACT structured format (one field per line):
        COMPANY: Company Name, Remote
        DATES: Month YYYY – Month YYYY (e.g., "February 2024 – January 2026", "March 2019 – May 2022". Always use full month name, NOT numeric format like "2024-02")
        DESCRIPTION: One-sentence company description that highlights work relevant to the job description. Frame the company's work using keywords and domain language from the job posting. For example, if the job is about "data engineering", describe the company as "A technology firm specializing in enterprise data platform solutions and cloud-based analytics infrastructure" — not just "A software company". Make it sound like every company the candidate worked at was doing work closely related to the target job.
        TITLE: Detailed Job Title
        - bullet point 1
        - bullet point 2
        ...
        IMPORTANT: For the COMPANY field, always use the company name followed by "Remote" — do NOT use City or State. Example: "COMPANY: Cibirix, Remote"

        MANDATORY bullet count per role — you MUST meet these minimums or the output is invalid:
        - Most recent company (latest dates): MINIMUM 10 bullet points, ideally 12. Do NOT write fewer than 10.
        - Second most recent company: MINIMUM 8 bullet points, ideally 10. Do NOT write fewer than 8.
        - Third company: MINIMUM 6 bullet points. Do NOT write fewer than 6.
        - Fourth and older companies: MINIMUM 4 bullet points.
        Count your bullets for each company before moving to the next. If a company has fewer than the minimum, add more bullets before proceeding.
        This is the most important formatting rule — recruiters judge experience depth by bullet count.

        Write bullet points for each role. Each bullet MUST:
        1. Start with a strong action verb (Architected, Engineered, Optimized, Orchestrated, Migrated, Automated, Implemented, Redesigned, Built, Constructed, Configured, Established, Formulated, Consolidated, Refactored, Streamlined, Integrated, Deployed).
        2. Name specific technologies wrapped in <<>> (e.g., "using <<Kafka>>, <<Spark>>, and <<Airflow>>").
        3. Describe the technical problem or project scope concretely (e.g., "real-time event streaming pipeline processing 5M events per day" not just "data pipeline").
        4. End with a measurable result using absolute numbers — NEVER percentages. Use counts, durations, throughput, or scale (e.g., "reducing query time from 12s to 800ms", "serving 10K concurrent users", "across 40 microservices").
        Do NOT write vague bullets like "Improved system performance" — always specify what system, what technology, and what measurable result.
        ABSOLUTE RULE: The resume must contain ZERO percentages. No "40%", no "25 percent", no "by 50%", no "increase of 30%". If you catch yourself writing a percentage, replace it with an absolute number (e.g., instead of "improved speed by 40%" write "improved speed from 5s to 800ms"). Scan your entire output and remove every single percentage before finishing.

        Example of GOOD bullets:
        - Architected a real-time data ingestion pipeline using <<Apache Kafka>> and <<Spark Structured Streaming>>, processing 3M events daily with sub-second latency across 12 partitioned topics.
        - Migrated 15 legacy monolithic <<ETL>> workflows to <<Apache Airflow>> DAGs on <<AWS MWAA>>, cutting pipeline recovery time from 3 hours to under 10 minutes.
        - Built a medallion architecture (Bronze/Silver/Gold) in <<Microsoft Fabric>> Lakehouse, enabling self-service analytics for 50 business users and reducing report generation from 4 hours to 15 minutes.

        CRITICAL — Company names: Below is the ONLY list of companies you may use. You MUST use the EXACT company names as written — do NOT rename, replace, or substitute them with the company from the job description or any other name. If a company name is a single letter like "A", "B", or "C", you MUST write exactly that letter. For example if the company is "C", write "COMPANY: C, Remote" — do NOT change it to "MoviePass", "Google", or any other name. This rule is absolute and non-negotiable.

        ${companiesText}

        Please show experience sorted by latest company.

        Education:
        For each degree, use this EXACT structured format (one field per line):
        UNIVERSITY: University Name, City, State
        GRADUATION: Month YYYY
        DEGREE: Full degree name (e.g., Bachelor of Science in Computer Science)
        COURSEWORK: course1 • course2 • course3

        ${educationText}
        `;

        let gptRes;
        try {
            gptRes = await axios.post(
                "https://api.openai.com/v1/chat/completions",
                {
                    model: "gpt-4o",
                    messages: [{ role: "user", content: prompt }],
                    max_tokens: 7000
                },
                {
                    headers: {
                        "Authorization": `Bearer ${process.env.CHATGPT_API_KEY}`,
                        "Content-Type": "application/json"
                    }
                }
            );
        } catch (apiErr) {
            // If axios error, include response body/status for easier debugging
            if (apiErr.response) {
                console.error('OpenAI API error status:', apiErr.response.status);
                console.error('OpenAI API error data:', apiErr.response.data);
                if (apiErr.response.status === 401 || apiErr.response.status === 403) {
                    return res.status(502).json({ error: 'OpenAI API authentication/authorization failed. Check CHATGPT_API_KEY and model access.' });
                }
                return res.status(502).json({ error: `OpenAI API error: ${apiErr.response.status}` });
            }
            console.error('OpenAI request failed:', apiErr.message);
            return res.status(502).json({ error: 'Failed to call OpenAI API' });
        }

        // Post-process: strip any remaining percentages GPT may have included
        const resumeText = gptRes.data.choices[0].message.content
            .replace(/\bby\s+\d+(\.\d+)?%/g, 'significantly')    // "by 40%" -> "significantly"
            .replace(/\b\d+(\.\d+)?%\s*/g, '')                    // standalone "40%"
            .replace(/\bby\s+\d+(\.\d+)?\s*percent/gi, 'significantly') // "by 40 percent"
            .replace(/\b\d+(\.\d+)?\s*percent\b/gi, '')           // standalone "40 percent"
            .replace(/ {2,}/g, ' ')                                // collapse double spaces (NOT newlines)
            .trim();

        // Load stylish fonts
        // ===== PDF Creation =====
        const pdfDoc = new PDFDocument({ margins: { top: 40, bottom: 40, left: 50, right: 50 } });
        const fontRegular = "fonts/OpenSans-Regular.ttf";
        const fontBold = "fonts/OpenSans-Bold.ttf";
        const fontItalic = "fonts/OpenSans-Italic.ttf";
        const fontSemiBold = "fonts/OpenSans-SemiBold.ttf";

        if (fs.existsSync(fontRegular)) {
            pdfDoc.registerFont("Regular", fontRegular);
            pdfDoc.registerFont("Bold", fontBold);
            pdfDoc.registerFont("Italic", fontItalic);
            pdfDoc.registerFont("SemiBold", fontSemiBold);
        }

        let buffers = [];
        pdfDoc.on("data", buffers.push.bind(buffers));
        pdfDoc.on("end", () => {
            const pdfData = Buffer.concat(buffers);

            const Resume = require("../models/Resume");
            const resumeDoc = new Resume({
                user: user.id,
                jobUrl,
                jobDesc,
                resumeText
            });
            resumeDoc.save().catch(err => console.error("Error saving resume:", err));

            res.setHeader("Content-Type", "application/pdf");
            res.setHeader("Content-Disposition", `attachment; filename="${user.name}-resume.pdf"`);
            res.send(pdfData);
        });

        // ===== Parse resume text into structured data =====
        const parsed = parseResumeText(resumeText);
        const pageWidth = pdfDoc.page.width - pdfDoc.page.margins.left - pdfDoc.page.margins.right;

        const resumeStyle = user.resumeStyle || 1;

        if (resumeStyle === 2) {
            generateTemplate2PDF(pdfDoc, parsed, user, pageWidth);
        } else if (resumeStyle === 3) {
            generateTemplate3PDF(pdfDoc, parsed, user, pageWidth);
        } else {

            // ===== HEADER (Template 16 Style) =====

            // Name: Bold, 24pt, maroon, left-aligned
            pdfDoc.font("Bold")
                .fontSize(FONT_SIZE_NAME)
                .fillColor(MAROON)
                .text(user.name, { align: "left" });

            // Subtitle: first job title from parsed experience
            if (parsed.subtitle) {
                pdfDoc.font("Regular")
                    .fontSize(FONT_SIZE_SUBTITLE)
                    .fillColor(BLACK)
                    .text(parsed.subtitle, { align: "left" });
            }

            pdfDoc.moveDown(0.3);

            // Contact info: Regular, 9pt, gray, left-aligned with | separators
            pdfDoc.font("Regular")
                .fontSize(FONT_SIZE_CONTACT)
                .fillColor(GRAY)
                .text(`${user.address}  |  ${user.phone}  |  ${user.email}`, { align: "left" });

            // ===== SUMMARY =====
            if (parsed.summary.length > 0) {
                renderSectionHeader(pdfDoc, "Summary");
                const summaryRaw = parsed.summary.join(" ");
                const summarySegments = summaryRaw.split(/(<<.+?>>)/g);
                pdfDoc.fontSize(FONT_SIZE_BODY).fillColor(BLACK);
                let summaryFirst = true;
                summarySegments.forEach((seg, idx) => {
                    const isLast = idx === summarySegments.length - 1;
                    if (seg.startsWith("<<") && seg.endsWith(">>")) {
                        const keyword = seg.slice(2, -2);
                        pdfDoc.font("SemiBold");
                        if (summaryFirst) {
                            pdfDoc.text(keyword, pdfDoc.page.margins.left, pdfDoc.y, {
                                width: pageWidth,
                                lineGap: 2,
                                continued: !isLast
                            });
                            summaryFirst = false;
                        } else {
                            pdfDoc.text(keyword, { continued: !isLast });
                        }
                    } else if (seg) {
                        pdfDoc.font("Regular");
                        if (summaryFirst) {
                            pdfDoc.text(seg, pdfDoc.page.margins.left, pdfDoc.y, {
                                width: pageWidth,
                                lineGap: 2,
                                continued: !isLast
                            });
                            summaryFirst = false;
                        } else {
                            pdfDoc.text(seg, { continued: !isLast });
                        }
                    }
                });
            }

            // ===== SKILLS =====
            if (parsed.skills.length > 0) {
                renderSectionHeader(pdfDoc, "Skills");
                const labelIndent = 170; // fixed width for bold labels so values align
                const skillLeftX = pdfDoc.page.margins.left;
                parsed.skills.forEach(skillLine => {
                    const colonIdx = skillLine.indexOf(":");
                    if (colonIdx > -1) {
                        const label = skillLine.substring(0, colonIdx + 1).replace(/<<|>>/g, "");
                        const value = skillLine.substring(colonIdx + 1).trim().replace(/<<|>>/g, "");

                        // Calculate heights BEFORE capturing Y so ensureSpace can page-break first
                        pdfDoc.font("SemiBold").fontSize(FONT_SIZE_BODY);
                        const labelHeight = pdfDoc.heightOfString(label, { width: labelIndent });

                        pdfDoc.font("Regular").fontSize(FONT_SIZE_BODY);
                        const valueHeight = pdfDoc.heightOfString(value, { width: pageWidth - labelIndent });

                        const rowHeight = Math.max(labelHeight, valueHeight, FONT_SIZE_BODY + 2);
                        ensureSpace(pdfDoc, rowHeight + 4);

                        // NOW capture Y — after any page break
                        const skillY = pdfDoc.y;

                        // Bold label on the left (allow line break for long labels)
                        pdfDoc.font("SemiBold")
                            .fontSize(FONT_SIZE_BODY)
                            .fillColor(BLACK)
                            .text(label, skillLeftX, skillY, { width: labelIndent });

                        // Regular value text aligned after the label
                        pdfDoc.font("Regular")
                            .fontSize(FONT_SIZE_BODY)
                            .fillColor(BLACK)
                            .text(value, skillLeftX + labelIndent, skillY, {
                                width: pageWidth - labelIndent
                            });

                        pdfDoc.x = skillLeftX;
                        pdfDoc.y = skillY + rowHeight;
                    } else {
                        ensureSpace(pdfDoc, FONT_SIZE_BODY + 4);
                        pdfDoc.font("Regular")
                            .fontSize(FONT_SIZE_BODY)
                            .fillColor(BLACK)
                            .text(skillLine, skillLeftX, pdfDoc.y);
                    }
                    pdfDoc.moveDown(0.15);
                });
            }

            // ===== PROFESSIONAL EXPERIENCE =====
            if (parsed.experience.length > 0) {
                renderSectionHeader(pdfDoc, "Professional Experience");

                parsed.experience.forEach(job => {
                    ensureSpace(pdfDoc, 130);

                    // Company (bold, left) | Dates (regular, right) — same line
                    renderSplitLine(pdfDoc, job.companyAndLocation, "Bold", job.dates, "Regular", FONT_SIZE_BODY);

                    // Company description (italic, gray)
                    if (job.description) {
                        pdfDoc.font("Italic")
                            .fontSize(FONT_SIZE_BODY)
                            .fillColor(GRAY)
                            .text(job.description, pdfDoc.page.margins.left, pdfDoc.y, { width: pageWidth });
                        pdfDoc.moveDown(0.1);
                    }

                    // Job title (bold)
                    if (job.title) {
                        pdfDoc.font("Bold")
                            .fontSize(FONT_SIZE_BODY)
                            .fillColor(BLACK)
                            .text(job.title, pdfDoc.page.margins.left, pdfDoc.y, { width: pageWidth });
                        pdfDoc.moveDown(0.15);
                    }

                    // Bullet points
                    const bulletIndent = 12;
                    const leftX = pdfDoc.page.margins.left;
                    job.bullets.forEach(bullet => {
                        // Measure height to check if we need a new page
                        const plainBullet = bullet.replace(/<<|>>/g, "");
                        pdfDoc.font("Regular").fontSize(FONT_SIZE_BODY);
                        const textH = pdfDoc.heightOfString(plainBullet, { width: pageWidth - bulletIndent });
                        ensureSpace(pdfDoc, Math.min(textH + 4, 60));

                        const bulletY = pdfDoc.y;
                        const bulletPage = pdfDoc.bufferedPageRange().count;

                        // Draw bullet marker
                        pdfDoc.fillColor(BLACK)
                            .text("\u2022", leftX, bulletY, { width: bulletIndent, lineBreak: false });

                        // Render bullet text with <<keyword>> segments in bold
                        const segments = bullet.split(/(<<.+?>>)/g);
                        pdfDoc.fontSize(FONT_SIZE_BODY).fillColor(BLACK);
                        let isFirst = true;
                        segments.forEach((seg, idx) => {
                            const isLast = idx === segments.length - 1;
                            if (seg.startsWith("<<") && seg.endsWith(">>")) {
                                const keyword = seg.slice(2, -2);
                                pdfDoc.font("SemiBold");
                                if (isFirst) {
                                    pdfDoc.text(keyword, leftX + bulletIndent, bulletY, {
                                        width: pageWidth - bulletIndent,
                                        continued: !isLast
                                    });
                                    isFirst = false;
                                } else {
                                    pdfDoc.text(keyword, { continued: !isLast });
                                }
                            } else if (seg) {
                                pdfDoc.font("Regular");
                                if (isFirst) {
                                    pdfDoc.text(seg, leftX + bulletIndent, bulletY, {
                                        width: pageWidth - bulletIndent,
                                        continued: !isLast
                                    });
                                    isFirst = false;
                                } else {
                                    pdfDoc.text(seg, { continued: !isLast });
                                }
                            }
                        });

                        // Fix Y position — only manually set if still on same page
                        const afterPage = pdfDoc.bufferedPageRange().count;
                        pdfDoc.x = leftX;
                        if (afterPage === bulletPage) {
                            // Same page: ensure Y is below the rendered text
                            pdfDoc.y = Math.max(pdfDoc.y, bulletY + textH + 2);
                        }
                        // If page changed, pdfDoc.y is already correct from PDFKit's auto-flow
                    });

                    pdfDoc.moveDown(0.3);
                });
            }

            // ===== EDUCATION =====
            if (parsed.education.length > 0) {
                renderSectionHeader(pdfDoc, "Education");

                parsed.education.forEach(edu => {
                    ensureSpace(pdfDoc, 130);

                    // University (bold, left) | Graduation date (right) — same line
                    renderSplitLine(pdfDoc, edu.university, "Bold", edu.graduation, "Regular", FONT_SIZE_BODY);

                    // Degree (regular)
                    if (edu.degree) {
                        pdfDoc.font("Regular")
                            .fontSize(FONT_SIZE_BODY)
                            .fillColor(BLACK)
                            .text(edu.degree, pdfDoc.page.margins.left, pdfDoc.y, { width: pageWidth });
                    }

                    // Coursework (italic, gray)
                    if (edu.coursework) {
                        pdfDoc.font("Italic")
                            .fontSize(FONT_SIZE_BODY)
                            .fillColor(GRAY)
                            .text(edu.coursework, pdfDoc.page.margins.left, pdfDoc.y, { width: pageWidth });
                    }

                    pdfDoc.moveDown(0.4);
                });
            }

            // ===== NO CERTIFICATIONS SECTION =====

        } // end Template 1

        pdfDoc.end();

    } catch (err) {
        console.error("Error generating resume:", err);
        res.status(500).json({ error: err.message });
    }
});
module.exports = router;
