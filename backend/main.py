import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv

_ENV_PATH = Path(__file__).resolve().parent / ".env"
load_dotenv(_ENV_PATH, override=True)
print(
    f"[ENV] loaded={_ENV_PATH.exists()} "
    f"gemini={bool(os.getenv('GEMINI_API_KEY', '').strip())} "
    f"nvidia={bool(os.getenv('NVIDIA_API_KEY', '').strip())} "
    f"openrouter={bool(os.getenv('OPENROUTER_API_KEY', '').strip())} "
    f"openai={bool(os.getenv('OPENAI_API_KEY', '').strip())}"
)

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ai_cluster import generate_clustered_reply, get_cluster_status
from database import Base, DB_BACKEND, engine, get_db
from face_emotion import HAS_OPENCV, analyze_face_bytes
from models import MemoryItem, Message, MoodRecord, UploadedFile, UserSession
from security import (
    api_limiter,
    chat_limiter,
    crisis_support_response,
    decrypt_text,
    detect_crisis,
    encrypt_text,
    generate_session_token,
    get_client_ip,
    hash_token,
    sanitize_nickname,
    sanitize_text,
    upload_limiter,
    validate_uploaded_file,
)

Base.metadata.create_all(bind=engine)

UPLOAD_DIR = (Path(__file__).resolve().parent / "uploads").resolve()
UPLOAD_DIR.mkdir(exist_ok=True)

ENFORCE_HTTPS = os.getenv("ENFORCE_HTTPS", "false").lower() == "true"

app = FastAPI(
    title="Unsaid Emotional Support API",
    version="2.0.0",
    docs_url="/api/docs" if os.getenv("ENV", "dev") != "prod" else None,
    redoc_url=None,
)

origins = [
    o.strip()
    for o in os.getenv("FRONTEND_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if o.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def security_headers_and_rate_limit(request: Request, call_next):
    # Global per-IP rate limit (skip health probe)
    if request.url.path != "/api/health":
        try:
            api_limiter.check(f"ip:{get_client_ip(request)}")
        except HTTPException as exc:
            return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})

    try:
        response = await call_next(request)
    except Exception:
        # Secure error handling: never leak stack traces or internal secrets
        return JSONResponse(status_code=500, content={"detail": "An internal error occurred."})

    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(self), microphone=(self), geolocation=()"
    response.headers["Content-Security-Policy"] = "default-src 'self'; frame-ancestors 'none';"
    if ENFORCE_HTTPS:
        response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains; preload"
    return response


# ---------------------------------------------------------------------------
# Auth Dependency
# ---------------------------------------------------------------------------
def get_current_session(
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
) -> UserSession:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Authentication required.")
    raw_token = authorization.split(" ", 1)[1].strip()
    if not raw_token:
        raise HTTPException(status_code=401, detail="Authentication required.")
    token_h = hash_token(raw_token)
    session = db.query(UserSession).filter(UserSession.token_hash == token_h).first()
    if not session:
        raise HTTPException(status_code=401, detail="Invalid or expired session.")
    session.last_active_at = datetime.now(timezone.utc)
    return session


def _delete_session_files(session: UserSession) -> None:
    for f in list(session.files):
        safe_path = (UPLOAD_DIR / f.stored_filename).resolve()
        if str(safe_path).startswith(str(UPLOAD_DIR)) and safe_path.exists():
            try:
                safe_path.unlink()
            except Exception:
                pass


# ---------------------------------------------------------------------------
# Request Schemas
# ---------------------------------------------------------------------------
class SessionCreate(BaseModel):
    nickname: Optional[str] = Field(default="Wanderer", max_length=64)
    is_anonymous: bool = True
    consent_privacy: bool = True
    consent_mood: bool = True
    consent_camera: bool = False
    consent_mic: bool = False


class PrivacyUpdate(BaseModel):
    consent_mood: Optional[bool] = None
    consent_camera: Optional[bool] = None
    consent_mic: Optional[bool] = None
    consent_memory: Optional[bool] = None


class MemoryCreate(BaseModel):
    category: str = Field(default="fact", max_length=32)
    content: str = Field(min_length=1, max_length=500)


class MemoryUpdate(BaseModel):
    category: Optional[str] = Field(default=None, max_length=32)
    content: Optional[str] = Field(default=None, min_length=1, max_length=500)


class ChatRequest(BaseModel):
    session_id: Optional[str] = None
    content: str = Field(min_length=1, max_length=4000)
    media_url: Optional[str] = None
    media_type: Optional[str] = None
    mode: Optional[str] = Field(default="listening", max_length=32)
    language: Optional[str] = Field(default="en", max_length=8)


class MoodCorrectionRequest(BaseModel):
    corrected_emotion: str = Field(min_length=2, max_length=32)
    note: Optional[str] = Field(default=None, max_length=400)


# ---------------------------------------------------------------------------
# Public Routes
# ---------------------------------------------------------------------------
@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "unsaid-api",
        "database": DB_BACKEND,
        "opencv_enabled": HAS_OPENCV,
        "encryption_at_rest": "fernet-aes128-hmac",
        "ai_cluster": get_cluster_status(),
    }


@app.post("/api/sessions")
def create_session(payload: SessionCreate, db: Session = Depends(get_db)):
    if not payload.consent_privacy:
        raise HTTPException(status_code=400, detail="Privacy policy acknowledgement is required.")

    nickname = sanitize_nickname(payload.nickname)
    raw_token, token_h = generate_session_token()

    session = UserSession(
        token_hash=token_h,
        nickname=nickname,
        is_anonymous=1 if payload.is_anonymous else 0,
        consent_privacy=1,
        consent_mood=1 if payload.consent_mood else 0,
        consent_camera=1 if payload.consent_camera else 0,
        consent_mic=1 if payload.consent_mic else 0,
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    greeting_text = (
        f"Hi {nickname}. I'm Unsaid, an AI companion — not a human therapist, "
        "but a quiet, judgment-free space whenever you need to be heard. What's on your mind tonight?"
    )
    greeting = Message(
        session_id=session.id,
        role="assistant",
        content=encrypt_text(greeting_text),
        provider_used="unsaid-system",
        detected_emotion="calm",
        emotion_confidence=0.9,
    )
    db.add(greeting)
    db.commit()

    return {
        "id": session.id,
        "access_token": raw_token,
        "nickname": session.nickname,
        "is_anonymous": bool(session.is_anonymous),
        "consent": {
            "privacy": bool(session.consent_privacy),
            "mood": bool(session.consent_mood),
            "camera": bool(session.consent_camera),
            "mic": bool(session.consent_mic),
        },
        "created_at": session.created_at.isoformat(),
    }


# ---------------------------------------------------------------------------
# Privacy & Consent Endpoints (Authenticated)
# ---------------------------------------------------------------------------
@app.get("/api/sessions/me/privacy")
def get_privacy_settings(
    session: UserSession = Depends(get_current_session),
    db: Session = Depends(get_db),
):
    msg_count = db.query(Message).filter(Message.session_id == session.id).count()
    file_count = db.query(UploadedFile).filter(UploadedFile.session_id == session.id).count()
    memory_count = db.query(MemoryItem).filter(MemoryItem.session_id == session.id).count()
    return {
        "nickname": session.nickname,
        "is_anonymous": bool(session.is_anonymous),
        "consent_privacy": bool(session.consent_privacy),
        "consent_mood": bool(session.consent_mood),
        "consent_camera": bool(session.consent_camera),
        "consent_mic": bool(session.consent_mic),
        "consent_memory": bool(session.consent_memory),
        "message_count": msg_count,
        "file_count": file_count,
        "memory_count": memory_count,
    }


@app.patch("/api/sessions/me/privacy")
def update_privacy_settings(
    payload: PrivacyUpdate,
    session: UserSession = Depends(get_current_session),
    db: Session = Depends(get_db),
):
    if payload.consent_mood is not None:
        session.consent_mood = 1 if payload.consent_mood else 0
    if payload.consent_camera is not None:
        session.consent_camera = 1 if payload.consent_camera else 0
    if payload.consent_mic is not None:
        session.consent_mic = 1 if payload.consent_mic else 0
    if payload.consent_memory is not None:
        session.consent_memory = 1 if payload.consent_memory else 0
    db.commit()
    return {
        "consent_mood": bool(session.consent_mood),
        "consent_camera": bool(session.consent_camera),
        "consent_mic": bool(session.consent_mic),
        "consent_memory": bool(session.consent_memory),
    }


# ---------------------------------------------------------------------------
# Persistent AI Memory (Opt-in, Encrypted at Rest, User-Isolated CRUD)
# ---------------------------------------------------------------------------
@app.get("/api/sessions/me/memories")
def list_memories(
    session: UserSession = Depends(get_current_session),
    db: Session = Depends(get_db),
):
    items = (
        db.query(MemoryItem)
        .filter(MemoryItem.session_id == session.id)
        .order_by(MemoryItem.updated_at.desc())
        .all()
    )
    return [
        {
            "id": m.id,
            "category": m.category,
            "content": decrypt_text(m.content),
            "created_at": m.created_at.isoformat(),
            "updated_at": m.updated_at.isoformat(),
        }
        for m in items
    ]


@app.post("/api/sessions/me/memories")
def create_memory(
    payload: MemoryCreate,
    session: UserSession = Depends(get_current_session),
    db: Session = Depends(get_db),
):
    if not session.consent_memory:
        raise HTTPException(
            status_code=403,
            detail="Enable Persistent Memory consent in Privacy Settings before saving memories.",
        )
    cat = payload.category.lower().strip()
    if cat not in {"preference", "fact", "summary"}:
        cat = "fact"
    clean = sanitize_text(payload.content, max_len=500)
    if not clean:
        raise HTTPException(status_code=400, detail="Memory content cannot be empty.")

    item = MemoryItem(
        session_id=session.id,
        category=cat,
        content=encrypt_text(clean),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return {
        "id": item.id,
        "category": item.category,
        "content": clean,
        "created_at": item.created_at.isoformat(),
        "updated_at": item.updated_at.isoformat(),
    }


@app.patch("/api/memories/{memory_id}")
def update_memory(
    memory_id: str,
    payload: MemoryUpdate,
    session: UserSession = Depends(get_current_session),
    db: Session = Depends(get_db),
):
    item = db.query(MemoryItem).filter(MemoryItem.id == memory_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Memory not found.")
    if item.session_id != session.id:
        raise HTTPException(status_code=403, detail="Access denied.")

    if payload.category is not None:
        cat = payload.category.lower().strip()
        item.category = cat if cat in {"preference", "fact", "summary"} else "fact"
    if payload.content is not None:
        clean = sanitize_text(payload.content, max_len=500)
        if not clean:
            raise HTTPException(status_code=400, detail="Memory content cannot be empty.")
        item.content = encrypt_text(clean)
    item.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(item)
    return {
        "id": item.id,
        "category": item.category,
        "content": decrypt_text(item.content),
        "updated_at": item.updated_at.isoformat(),
    }


@app.delete("/api/memories/{memory_id}")
def delete_memory(
    memory_id: str,
    session: UserSession = Depends(get_current_session),
    db: Session = Depends(get_db),
):
    item = db.query(MemoryItem).filter(MemoryItem.id == memory_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Memory not found.")
    if item.session_id != session.id:
        raise HTTPException(status_code=403, detail="Access denied.")
    db.delete(item)
    db.commit()
    return {"status": "deleted", "id": memory_id}


@app.delete("/api/sessions/me/memories")
def clear_all_memories(
    session: UserSession = Depends(get_current_session),
    db: Session = Depends(get_db),
):
    db.query(MemoryItem).filter(MemoryItem.session_id == session.id).delete()
    db.commit()
    return {"status": "deleted", "detail": "All saved memories permanently deleted."}


@app.delete("/api/sessions/me/messages")
def delete_chat_history(
    session: UserSession = Depends(get_current_session),
    db: Session = Depends(get_db),
):
    db.query(Message).filter(Message.session_id == session.id).delete()
    db.query(MoodRecord).filter(MoodRecord.session_id == session.id).delete()
    db.commit()
    return {"status": "deleted", "detail": "Chat history and mood records deleted."}


@app.post("/api/sessions/me/logout")
def logout_session(
    session: UserSession = Depends(get_current_session),
    db: Session = Depends(get_db),
):
    # Rotate token hash so the old bearer token is permanently invalidated
    _, new_hash = generate_session_token()
    session.token_hash = new_hash
    db.commit()
    return {"status": "logged_out"}


@app.delete("/api/sessions/me")
def delete_all_data(
    session: UserSession = Depends(get_current_session),
    db: Session = Depends(get_db),
):
    _delete_session_files(session)
    db.delete(session)
    db.commit()
    return {"status": "deleted", "detail": "All session data, messages, moods, and files permanently erased."}


# ---------------------------------------------------------------------------
# Messages & Chat (Authenticated + Ownership Verified)
# ---------------------------------------------------------------------------
@app.get("/api/sessions/{session_id}/messages")
def get_messages(
    session_id: str,
    session: UserSession = Depends(get_current_session),
    db: Session = Depends(get_db),
):
    if session.id != session_id:
        raise HTTPException(status_code=403, detail="Access denied.")

    msgs = (
        db.query(Message)
        .filter(Message.session_id == session.id)
        .order_by(Message.created_at.asc())
        .all()
    )
    return [
        {
            "id": m.id,
            "role": m.role,
            "content": decrypt_text(m.content),
            "media_url": m.media_url,
            "media_type": m.media_type,
            "provider_used": m.provider_used,
            "detected_emotion": m.detected_emotion,
            "emotion_confidence": m.emotion_confidence,
            "created_at": m.created_at.isoformat(),
        }
        for m in msgs
    ]


@app.post("/api/chat")
async def chat(
    payload: ChatRequest,
    session: UserSession = Depends(get_current_session),
    db: Session = Depends(get_db),
):
    chat_limiter.check(f"chat:{session.id}")
    if payload.session_id and payload.session_id != session.id:
        raise HTTPException(status_code=403, detail="Access denied.")

    clean_content = sanitize_text(payload.content, max_len=4000)
    if not clean_content:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    user_msg = Message(
        session_id=session.id,
        role="user",
        content=encrypt_text(clean_content),
        media_url=payload.media_url,
        media_type=payload.media_type,
    )
    db.add(user_msg)
    session.last_active_at = datetime.now(timezone.utc)
    db.commit()

    # AI Safety Layer: immediate crisis detection
    if detect_crisis(clean_content):
        reply_text = crisis_support_response(session.nickname)
        provider_used = "unsaid-safety"
        emotion = "overwhelmed"
        confidence = 0.95
    else:
        recent = (
            db.query(Message)
            .filter(Message.session_id == session.id)
            .order_by(Message.created_at.asc())
            .limit(16)
            .all()
        )
        history = [{"role": m.role, "content": decrypt_text(m.content) or ""} for m in recent]
        saved_memories = []
        if session.consent_memory:
            mem_rows = (
                db.query(MemoryItem)
                .filter(MemoryItem.session_id == session.id)
                .order_by(MemoryItem.updated_at.desc())
                .limit(8)
                .all()
            )
            saved_memories = [f"[{m.category}] {decrypt_text(m.content)}" for m in mem_rows if m.content]
        media_disk_path = None
        media_mime = None
        if payload.media_url and payload.media_type in {"image", "video"}:
            fname = Path(payload.media_url).name
            candidate = (UPLOAD_DIR / fname).resolve()
            if str(candidate).startswith(str(UPLOAD_DIR)) and candidate.exists():
                media_disk_path = str(candidate)

        try:
            reply_text, provider_used, emotion, confidence = await generate_clustered_reply(
                history=history,
                nickname=session.nickname,
                user_message=clean_content,
                memories=saved_memories,
                mode=payload.mode or "listening",
                language=payload.language or "en",
                media_path=media_disk_path,
                media_mime=media_mime,
            )
        except RuntimeError as exc:
            raise HTTPException(status_code=502, detail=str(exc))

    mood_payload = None
    if session.consent_mood:
        user_msg.detected_emotion = emotion
        user_msg.emotion_confidence = confidence
        mood = MoodRecord(
            session_id=session.id,
            emotion=emotion,
            confidence=confidence,
            source="text",
            note=encrypt_text(clean_content[:180]),
        )
        db.add(mood)
        db.commit()
        db.refresh(mood)
        mood_payload = {
            "id": mood.id,
            "emotion": mood.emotion,
            "user_corrected_emotion": mood.user_corrected_emotion,
            "confidence": mood.confidence,
            "source": mood.source,
            "created_at": mood.created_at.isoformat(),
        }

    ai_msg = Message(
        session_id=session.id,
        role="assistant",
        content=encrypt_text(reply_text),
        provider_used=provider_used,
        detected_emotion=emotion if session.consent_mood else None,
        emotion_confidence=confidence if session.consent_mood else None,
    )
    db.add(ai_msg)
    db.commit()
    db.refresh(ai_msg)

    return {
        "reply": {
            "id": ai_msg.id,
            "role": ai_msg.role,
            "content": reply_text,
            "provider_used": ai_msg.provider_used,
            "detected_emotion": ai_msg.detected_emotion,
            "emotion_confidence": ai_msg.emotion_confidence,
            "created_at": ai_msg.created_at.isoformat(),
        },
        "mood": mood_payload,
    }


# ---------------------------------------------------------------------------
# Moods (Authenticated + Ownership Verified)
# ---------------------------------------------------------------------------
@app.get("/api/sessions/{session_id}/moods")
def get_moods(
    session_id: str,
    session: UserSession = Depends(get_current_session),
    db: Session = Depends(get_db),
):
    if session.id != session_id:
        raise HTTPException(status_code=403, detail="Access denied.")

    records = (
        db.query(MoodRecord)
        .filter(MoodRecord.session_id == session.id)
        .order_by(MoodRecord.created_at.desc())
        .limit(20)
        .all()
    )
    return [
        {
            "id": r.id,
            "emotion": r.emotion,
            "user_corrected_emotion": r.user_corrected_emotion,
            "confidence": r.confidence,
            "source": r.source,
            "note": decrypt_text(r.note),
            "created_at": r.created_at.isoformat(),
        }
        for r in records
    ]


@app.patch("/api/moods/{mood_id}")
def correct_mood(
    mood_id: str,
    payload: MoodCorrectionRequest,
    session: UserSession = Depends(get_current_session),
    db: Session = Depends(get_db),
):
    record = db.query(MoodRecord).filter(MoodRecord.id == mood_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Mood record not found.")
    if record.session_id != session.id:
        raise HTTPException(status_code=403, detail="Access denied.")

    record.user_corrected_emotion = sanitize_text(payload.corrected_emotion.lower(), max_len=32)
    if payload.note is not None:
        record.note = encrypt_text(sanitize_text(payload.note, max_len=400))
    record.source = "user"
    db.commit()
    db.refresh(record)
    return {
        "id": record.id,
        "emotion": record.emotion,
        "user_corrected_emotion": record.user_corrected_emotion,
        "confidence": record.confidence,
        "source": record.source,
    }


# ---------------------------------------------------------------------------
# Secure File Uploads (Validated, Scanned, Authenticated, Deletable)
# ---------------------------------------------------------------------------
@app.post("/api/media/upload")
async def upload_media(
    session_id: str = Form(...),
    file: UploadFile = File(...),
    session: UserSession = Depends(get_current_session),
    db: Session = Depends(get_db),
):
    upload_limiter.check(f"upload:{session.id}")
    if session_id != session.id:
        raise HTTPException(status_code=403, detail="Access denied.")

    raw = await file.read()
    safe_ext, media_type = validate_uploaded_file(file.filename or "", raw)

    stored_name = f"{uuid.uuid4().hex}{safe_ext}"
    out_path = (UPLOAD_DIR / stored_name).resolve()
    if not str(out_path).startswith(str(UPLOAD_DIR)):
        raise HTTPException(status_code=400, detail="Invalid upload path.")
    out_path.write_bytes(raw)

    record = UploadedFile(
        session_id=session.id,
        stored_filename=stored_name,
        original_filename=sanitize_text(Path(file.filename or "upload").name, max_len=120),
        media_type=media_type,
        size_bytes=len(raw),
    )
    db.add(record)
    db.commit()

    # Only run OpenCV facial analysis if user explicitly consented to BOTH mood & camera
    face_result = None
    mood_data = None
    if media_type == "image" and session.consent_mood and session.consent_camera:
        face_result = analyze_face_bytes(raw)
        if face_result.get("face_detected"):
            mood = MoodRecord(
                session_id=session.id,
                emotion=face_result["suggested_emotion"],
                confidence=face_result["confidence"],
                source="face_cv",
                note=encrypt_text(face_result.get("note", "")),
            )
            db.add(mood)
            db.commit()
            db.refresh(mood)
            mood_data = {
                "id": mood.id,
                "emotion": mood.emotion,
                "user_corrected_emotion": mood.user_corrected_emotion,
                "confidence": mood.confidence,
                "source": mood.source,
                "created_at": mood.created_at.isoformat(),
            }

    return {
        "media_url": f"/api/media/{stored_name}",
        "stored_filename": stored_name,
        "media_type": media_type,
        "filename": record.original_filename,
        "face_analysis": face_result,
        "mood": mood_data,
    }


@app.get("/api/media/{stored_filename}")
def get_media(
    stored_filename: str,
    token: Optional[str] = None,
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    raw_token = None
    if authorization and authorization.lower().startswith("bearer "):
        raw_token = authorization.split(" ", 1)[1].strip()
    elif token:
        raw_token = token.strip()
    if not raw_token:
        raise HTTPException(status_code=401, detail="Authentication required.")

    session = db.query(UserSession).filter(UserSession.token_hash == hash_token(raw_token)).first()
    if not session:
        raise HTTPException(status_code=401, detail="Invalid or expired session.")

    safe_name = Path(stored_filename).name
    record = db.query(UploadedFile).filter(UploadedFile.stored_filename == safe_name).first()
    if not record:
        raise HTTPException(status_code=404, detail="File not found.")
    if record.session_id != session.id:
        raise HTTPException(status_code=403, detail="Access denied.")

    file_path = (UPLOAD_DIR / safe_name).resolve()
    if not str(file_path).startswith(str(UPLOAD_DIR)) or not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found.")
    return FileResponse(file_path)


@app.delete("/api/media/{stored_filename}")
def delete_media(
    stored_filename: str,
    session: UserSession = Depends(get_current_session),
    db: Session = Depends(get_db),
):
    safe_name = Path(stored_filename).name
    record = db.query(UploadedFile).filter(UploadedFile.stored_filename == safe_name).first()
    if not record:
        raise HTTPException(status_code=404, detail="File not found.")
    if record.session_id != session.id:
        raise HTTPException(status_code=403, detail="Access denied.")

    file_path = (UPLOAD_DIR / safe_name).resolve()
    if str(file_path).startswith(str(UPLOAD_DIR)) and file_path.exists():
        file_path.unlink()
    db.delete(record)
    db.commit()
    return {"status": "deleted", "stored_filename": safe_name}
