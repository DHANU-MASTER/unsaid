import hashlib
import os
import re
import secrets
import time
from collections import defaultdict, deque
from pathlib import Path
from typing import Dict, Optional, Tuple

from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException, Request

# ---------------------------------------------------------------------------
# Encryption at rest (Fernet AES-128-CBC + HMAC-SHA256)
# ---------------------------------------------------------------------------
_BASE_DIR = Path(__file__).resolve().parent
_DEV_KEY_PATH = _BASE_DIR / ".vesper_key"


def _load_fernet() -> Fernet:
    env_key = os.getenv("ENCRYPTION_KEY", "").strip()
    if env_key:
        return Fernet(env_key.encode("utf-8"))
    if _DEV_KEY_PATH.exists():
        return Fernet(_DEV_KEY_PATH.read_bytes().strip())
    key = Fernet.generate_key()
    try:
        _DEV_KEY_PATH.write_bytes(key)
        print("[Security] Generated local dev encryption key at backend/.vesper_key. Set ENCRYPTION_KEY in production.")
    except Exception:
        pass
    return Fernet(key)


_FERNET = _load_fernet()


def encrypt_text(plaintext: Optional[str]) -> Optional[str]:
    if not plaintext:
        return plaintext
    if plaintext.startswith("enc:v1:"):
        return plaintext
    token = _FERNET.encrypt(plaintext.encode("utf-8")).decode("utf-8")
    return f"enc:v1:{token}"


def decrypt_text(ciphertext: Optional[str]) -> Optional[str]:
    if not ciphertext:
        return ciphertext
    if not ciphertext.startswith("enc:v1:"):
        return ciphertext
    raw = ciphertext[len("enc:v1:"):]
    try:
        return _FERNET.decrypt(raw.encode("utf-8")).decode("utf-8")
    except InvalidToken:
        return "[Encrypted content unavailable]"


# ---------------------------------------------------------------------------
# Secure Session Tokens
# ---------------------------------------------------------------------------
def generate_session_token() -> Tuple[str, str]:
    """Returns (raw_token_for_client, sha256_hash_for_db)."""
    raw = secrets.token_urlsafe(32)
    return raw, hash_token(raw)


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


# ---------------------------------------------------------------------------
# Input Sanitization & Validation
# ---------------------------------------------------------------------------
_CONTROL_CHARS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_DANGEROUS_HTML = re.compile(r"<\s*(script|iframe|object|embed|svg|style)[^>]*>.*?<\s*/\s*\1\s*>|<\s*(script|iframe|object|embed)[^>]*>", re.IGNORECASE | re.DOTALL)


def sanitize_text(value: str, max_len: int = 4000) -> str:
    cleaned = _CONTROL_CHARS.sub("", value or "")
    cleaned = _DANGEROUS_HTML.sub("", cleaned)
    cleaned = cleaned.strip()
    if len(cleaned) > max_len:
        cleaned = cleaned[:max_len]
    return cleaned


def sanitize_nickname(value: Optional[str]) -> str:
    raw = sanitize_text(value or "", max_len=32)
    # Allow only letters, numbers, spaces, hyphens, underscores, apostrophes
    safe = re.sub(r"[^a-zA-Z0-9 '\-_]", "", raw).strip()
    return safe or "Wanderer"


# ---------------------------------------------------------------------------
# In-memory Sliding-Window Rate Limiter
# ---------------------------------------------------------------------------
class RateLimiter:
    def __init__(self, max_requests: int = 60, window_seconds: int = 60):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: Dict[str, deque] = defaultdict(deque)

    def check(self, key: str) -> None:
        now = time.monotonic()
        q = self._hits[key]
        while q and (now - q[0]) > self.window_seconds:
            q.popleft()
        if len(q) >= self.max_requests:
            raise HTTPException(
                status_code=429,
                detail="Too many requests. Please take a brief pause and try again.",
            )
        q.append(now)


api_limiter = RateLimiter(
    max_requests=int(os.getenv("RATE_LIMIT_REQUESTS", "60")),
    window_seconds=int(os.getenv("RATE_LIMIT_WINDOW_SECONDS", "60")),
)
chat_limiter = RateLimiter(max_requests=20, window_seconds=60)
upload_limiter = RateLimiter(max_requests=10, window_seconds=60)


def get_client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


# ---------------------------------------------------------------------------
# Secure File Upload Validation & Malware Signature Screening
# ---------------------------------------------------------------------------
MAX_IMAGE_BYTES = int(os.getenv("MAX_IMAGE_MB", "10")) * 1024 * 1024
MAX_VIDEO_BYTES = int(os.getenv("MAX_VIDEO_MB", "25")) * 1024 * 1024
MAX_AUDIO_BYTES = int(os.getenv("MAX_AUDIO_MB", "15")) * 1024 * 1024

ALLOWED_EXTENSIONS = {
    ".jpg": "image",
    ".jpeg": "image",
    ".png": "image",
    ".webp": "image",
    ".gif": "image",
    ".mp4": "video",
    ".webm": "video",
    ".mov": "video",
    ".wav": "audio",
    ".mp3": "audio",
    ".ogg": "audio",
    ".m4a": "audio",
}

_MALICIOUS_SIGNATURES = [
    b"MZ",            # Windows PE executable
    b"\x7fELF",       # Linux ELF binary
    b"<?php",         # PHP webshell
    b"<script",       # Embedded HTML/JS
    b"#!/bin/",       # Shell script
]


def _check_magic_bytes(raw: bytes, ext: str) -> bool:
    if len(raw) < 12:
        return False
    if ext in {".jpg", ".jpeg"}:
        return raw.startswith(b"\xff\xd8\xff")
    if ext == ".png":
        return raw.startswith(b"\x89PNG\r\n\x1a\n")
    if ext == ".gif":
        return raw.startswith((b"GIF87a", b"GIF89a"))
    if ext == ".webp":
        return raw.startswith(b"RIFF") and raw[8:12] == b"WEBP"
    if ext in {".mp4", ".mov", ".m4a"}:
        return b"ftyp" in raw[:16]
    if ext == ".webm":
        return raw.startswith(b"\x1a\x45\xdf\xa3")
    if ext == ".wav":
        return raw.startswith(b"RIFF") and raw[8:12] == b"WAVE"
    if ext == ".mp3":
        return raw.startswith(b"ID3") or (raw[0] == 0xFF and (raw[1] & 0xE0) == 0xE0)
    if ext == ".ogg":
        return raw.startswith(b"OggS")
    return False


def validate_uploaded_file(filename: str, raw: bytes) -> Tuple[str, str]:
    """
    Validates file extension, size limit, malicious binary/script signatures,
    and magic bytes. Returns (safe_ext, media_type) or raises HTTPException.
    """
    ext = Path(filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file type. Allowed: JPG, PNG, WEBP, GIF, MP4, WEBM, MOV, WAV, MP3, OGG, M4A.",
        )

    media_type = ALLOWED_EXTENSIONS[ext]
    max_bytes = (
        MAX_IMAGE_BYTES if media_type == "image"
        else MAX_VIDEO_BYTES if media_type == "video"
        else MAX_AUDIO_BYTES
    )
    if len(raw) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds the maximum allowed size ({max_bytes // (1024 * 1024)} MB).",
        )

    head = raw[:512].lower()
    for sig in _MALICIOUS_SIGNATURES:
        if raw.startswith(sig) or (sig.startswith(b"<") and sig in head):
            raise HTTPException(
                status_code=400,
                detail="File rejected by security scan.",
            )

    if not _check_magic_bytes(raw, ext):
        raise HTTPException(
            status_code=400,
            detail="File content does not match its declared format.",
        )

    return ext, media_type


# ---------------------------------------------------------------------------
# AI Safety & Crisis Detection
# ---------------------------------------------------------------------------
_CRISIS_PATTERNS = [
    r"\bkill myself\b",
    r"\bend my life\b",
    r"\bsuicid(e|al)\b",
    r"\bself[- ]?harm\b",
    r"\bhurt myself\b",
    r"\bdon'?t want to live\b",
    r"\bno reason to live\b",
]
_CRISIS_RE = re.compile("|".join(_CRISIS_PATTERNS), re.IGNORECASE)


def detect_crisis(text: str) -> bool:
    return bool(_CRISIS_RE.search(text or ""))


def crisis_support_response(nickname: str) -> str:
    return (
        f"I'm really glad you told me this, {nickname}. It sounds like you're in a lot of pain right now, "
        "and I want you to be safe. I'm an AI companion, not a human therapist or crisis service, "
        "so please consider reaching out to someone who can sit with you in real life right now:\n\n"
        "• India: Tele-MANAS 14416 / 1-800-891-4416 (free, 24/7) or AASRA +91-9820466726\n"
        "• Call or text 988 (US & Canada) — free, confidential, 24/7\n"
        "• Text HOME to 741741 (Crisis Text Line)\n"
        "• Worldwide: findahelpline.com connects you with free local support\n\n"
        "You don't have to carry tonight alone."
    )
