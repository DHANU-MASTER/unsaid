import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Text, Float, DateTime, ForeignKey, Integer
from sqlalchemy.orm import relationship
from database import Base


def _now():
    return datetime.now(timezone.utc)


def _uuid():
    return str(uuid.uuid4())


class UserSession(Base):
    __tablename__ = "user_sessions"

    id = Column(String(36), primary_key=True, default=_uuid)
    token_hash = Column(String(64), nullable=False, unique=True, index=True)
    nickname = Column(String(64), nullable=False, default="Wanderer")
    is_anonymous = Column(Integer, nullable=False, default=1)
    consent_privacy = Column(Integer, nullable=False, default=1)
    consent_mood = Column(Integer, nullable=False, default=1)
    consent_camera = Column(Integer, nullable=False, default=0)
    consent_mic = Column(Integer, nullable=False, default=0)
    consent_memory = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), default=_now)
    last_active_at = Column(DateTime(timezone=True), default=_now)

    messages = relationship("Message", back_populates="session", cascade="all, delete-orphan")
    moods = relationship("MoodRecord", back_populates="session", cascade="all, delete-orphan")
    files = relationship("UploadedFile", back_populates="session", cascade="all, delete-orphan")
    memories = relationship("MemoryItem", back_populates="session", cascade="all, delete-orphan")


class Message(Base):
    __tablename__ = "messages"

    id = Column(String(36), primary_key=True, default=_uuid)
    session_id = Column(String(36), ForeignKey("user_sessions.id"), nullable=False, index=True)
    role = Column(String(16), nullable=False)  # "user" | "assistant"
    content = Column(Text, nullable=False)  # Encrypted at rest (enc:v1:...)
    media_url = Column(String(512), nullable=True)
    media_type = Column(String(32), nullable=True)  # "image" | "video" | "audio"
    provider_used = Column(String(64), nullable=True)
    detected_emotion = Column(String(32), nullable=True)
    emotion_confidence = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_now)

    session = relationship("UserSession", back_populates="messages")


class MoodRecord(Base):
    __tablename__ = "mood_records"

    id = Column(String(36), primary_key=True, default=_uuid)
    session_id = Column(String(36), ForeignKey("user_sessions.id"), nullable=False, index=True)
    emotion = Column(String(32), nullable=False)
    user_corrected_emotion = Column(String(32), nullable=True)
    confidence = Column(Float, nullable=False, default=0.5)
    source = Column(String(32), nullable=False, default="text")  # "text" | "face_cv" | "user"
    note = Column(Text, nullable=True)  # Encrypted at rest (enc:v1:...)
    created_at = Column(DateTime(timezone=True), default=_now)

    session = relationship("UserSession", back_populates="moods")


class UploadedFile(Base):
    __tablename__ = "uploaded_files"

    id = Column(String(36), primary_key=True, default=_uuid)
    session_id = Column(String(36), ForeignKey("user_sessions.id"), nullable=False, index=True)
    stored_filename = Column(String(128), nullable=False, unique=True, index=True)
    original_filename = Column(String(255), nullable=False)
    media_type = Column(String(32), nullable=False)
    size_bytes = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), default=_now)

    session = relationship("UserSession", back_populates="files")


class MemoryItem(Base):
    __tablename__ = "memory_items"

    id = Column(String(36), primary_key=True, default=_uuid)
    session_id = Column(String(36), ForeignKey("user_sessions.id"), nullable=False, index=True)
    category = Column(String(32), nullable=False, default="fact")  # "preference" | "fact" | "summary"
    content = Column(Text, nullable=False)  # Encrypted at rest (enc:v1:...)
    created_at = Column(DateTime(timezone=True), default=_now)
    updated_at = Column(DateTime(timezone=True), default=_now)

    session = relationship("UserSession", back_populates="memories")
