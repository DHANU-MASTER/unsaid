import os
from pathlib import Path
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env", override=True)
RAW_DATABASE_URL = os.getenv("DATABASE_URL", "").strip()

Base = declarative_base()


def _create_engine():
    if RAW_DATABASE_URL:
        try:
            eng = create_engine(RAW_DATABASE_URL, pool_pre_ping=True)
            with eng.connect():
                pass
            print(f"[DB] Connected to PostgreSQL (pgAdmin): {RAW_DATABASE_URL.split('@')[-1]}")
            return eng, "postgresql"
        except Exception as exc:
            print(f"[DB] PostgreSQL connection failed ({exc}). Falling back to SQLite.")

    sqlite_path = BASE_DIR / "vesper_local.db"
    eng = create_engine(
        f"sqlite:///{sqlite_path}",
        connect_args={"check_same_thread": False},
    )
    print(f"[DB] Using local SQLite fallback at {sqlite_path}")
    return eng, "sqlite"


engine, DB_BACKEND = _create_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
