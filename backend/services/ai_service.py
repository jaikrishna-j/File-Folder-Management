"""AI service using OpenRouter: grammar, plagiarism, formatting, folder/file naming."""
import json
import re
import requests

from config import OPENROUTER_API_KEY, OPENROUTER_URL


def _chat(system: str, user: str, max_tokens: int = 1500) -> str:
    if not OPENROUTER_API_KEY:
        return ""
    payload = {
        "model": "openai/gpt-3.5-turbo",
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        "max_tokens": max_tokens,
    }
    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:5000",
    }
    try:
        r = requests.post(OPENROUTER_URL, json=payload, headers=headers, timeout=60)
        r.raise_for_status()
        data = r.json()
        return (data.get("choices") or [{}])[0].get("message", {}).get("content", "").strip()
    except Exception as e:
        return f"Error: {str(e)}"


def analyze_passage(text: str) -> dict:
    """Returns grammar feedback, plagiarism note, formatted text, suggested folder and file names."""
    if not text or len(text.strip()) < 10:
        return {
            "grammar_feedback": "Text too short to analyze.",
            "plagiarism_note": "Add more content for a meaningful check.",
            "formatted_text": text,
            "suggested_file_name": "document",
            "suggested_folder_name": "New Folder",
        }
    system = """You are a writing assistant. For the user's passage:
1. Give brief grammar and style feedback (2-4 sentences).
2. Note that you cannot actually detect plagiarism (you have no database); suggest they use a dedicated plagiarism tool. One short sentence.
3. Return a cleaned/formatted version of the text (fix obvious typos, punctuation). Use double line breaks between paragraphs so each paragraph is clearly separated. Keep the same length and meaning.
Reply in this exact JSON only, no other text:
{"grammar_feedback": "...", "plagiarism_note": "...", "formatted_text": "..."}"""
    raw = _chat(system, text, max_tokens=2000)
    try:
        json_str = raw
        m = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", raw)
        if m:
            json_str = m.group(1).strip()
        obj = json.loads(json_str)
        formatted = obj.get("formatted_text", text)
        obj["suggested_file_name"] = suggest_short_filename(formatted)
        obj["suggested_folder_name"] = suggest_folder_name(text)
        return obj
    except (json.JSONDecodeError, KeyError):
        return {
            "grammar_feedback": raw or "Analysis unavailable.",
            "plagiarism_note": "Use a dedicated plagiarism checker for accuracy.",
            "formatted_text": text,
            "suggested_file_name": suggest_short_filename(text),
            "suggested_folder_name": suggest_folder_name(text),
        }


def suggest_folder_name(passage: str) -> str:
    """Suggest a short, clear folder name (no special chars, one line)."""
    if not passage or len(passage.strip()) < 3:
        return "New Folder"
    system = """You suggest a single short folder name (2-5 words) for a folder that will store a document with this content. Use only letters, numbers, and spaces. No quotes or special characters. Reply with ONLY the folder name, nothing else."""
    name = _chat(system, passage[:1500], max_tokens=30)
    name = re.sub(r"[^\w\s-]", "", name).strip() or "New Folder"
    return name[:80]


def suggest_short_filename(passage: str) -> str:
    """Suggest a short filename (no extension) for the content."""
    if not passage or len(passage.strip()) < 3:
        return "document"
    system = """Suggest a very short file name (1-4 words, no extension) for a file containing this text. Letters, numbers, spaces/hyphens only. Reply with ONLY the name."""
    name = _chat(system, passage[:800], max_tokens=20)
    name = re.sub(r"[^\w\s-]", "", name).strip() or "document"
    return name[:60].strip()
