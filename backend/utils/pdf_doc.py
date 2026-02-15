"""Generate PDF and DOCX from text with justify alignment and proper paragraph breaks."""
import io
import re
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import inch
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.enums import TA_JUSTIFY
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from docx import Document
from docx.shared import Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH


def _sanitize(s: str) -> str:
    return (s or "").replace("\r\n", "\n").strip()


def _escape_xml(s: str) -> str:
    """Escape XML special chars for ReportLab Paragraph."""
    return (
        s.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
        .replace("'", "&apos;")
    )


def _split_paragraphs(text: str) -> list[str]:
    """Split text into paragraphs. Double newlines = paragraph break, single = line within same para."""
    text = _sanitize(text)
    if not text:
        return []
    # Split by double or more newlines
    blocks = re.split(r"\n\s*\n", text)
    return [b.strip() for b in blocks if b.strip()]


def text_to_pdf_bytes(text: str, title: str = "Document") -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=inch, rightMargin=inch, topMargin=inch, bottomMargin=inch)
    styles = getSampleStyleSheet()
    para_style = ParagraphStyle(
        name="JustifiedPara",
        parent=styles["Normal"],
        alignment=TA_JUSTIFY,
        fontSize=11,
        leading=16,
        spaceAfter=18,
    )
    title_style = ParagraphStyle(
        name="TitlePara",
        parent=styles["Heading1"],
        fontSize=16,
        spaceAfter=24,
    )
    story = [Paragraph(_escape_xml(title), title_style), Spacer(1, 12)]
    for para_text in _split_paragraphs(text):
        para_text = " ".join(para_text.split())  # normalize internal spaces
        if para_text:
            story.append(Paragraph(_escape_xml(para_text), para_style))
            story.append(Spacer(1, 10))  # extra space between paragraphs for clarity
    doc.build(story)
    buf.seek(0)
    return buf.read()


def text_to_docx_bytes(text: str, title: str = "Document") -> bytes:
    doc = Document()
    doc.add_heading(title, 0)
    text = _sanitize(text)
    for para_text in _split_paragraphs(text):
        para_text = " ".join(para_text.split())
        if not para_text:
            continue
        p = doc.add_paragraph(para_text)
        p.paragraph_format.space_after = Pt(14)
        p.paragraph_format.space_before = Pt(6)
        for run in p.runs:
            run.font.size = Pt(11)
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)
    return buf.read()
