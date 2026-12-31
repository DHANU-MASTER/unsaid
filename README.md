<div align="center">

<img src="frontend/public/unsaid-sanctuary.jpg" alt="Unsaid — A private digital sanctuary under a moonlit sky" width="100%" style="border-radius: 16px;" />

# 🌙 Unsaid

### *"A stranger can sometimes heal what familiar people cannot."*

An anonymous, dark-luxury AI emotional support sanctuary blending cinematic design, multimodal empathy, voice conversation, and strict privacy controls.

<p>
  <img src="https://img.shields.io/badge/React-18-7C5CFF?style=for-the-badge&logo=react&logoColor=white" alt="React 18" />
  <img src="https://img.shields.io/badge/FastAPI-0.115-0B1020?style=for-the-badge&logo=fastapi&logoColor=A78BFA" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3.4-1E1B4B?style=for-the-badge&logo=tailwindcss&logoColor=C4B5FD" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/OpenCV-Vision-4C1D95?style=for-the-badge&logo=opencv&logoColor=white" alt="OpenCV" />
  <img src="https://img.shields.io/badge/Security-Fernet_AES-6D28D9?style=for-the-badge" alt="Fernet Encryption" />
</p>

</div>

---

## ✨ Visual Sanctuary

| Landing Page & Chat Atmosphere | Nickname Sanctuary |
| :---: | :---: |
| <img src="frontend/public/unsaid-sanctuary.jpg" alt="Landing Page & Chat Sanctuary" width="100%" /> | <img src="frontend/public/nickname-bg.jpg" alt="Nickname Sanctuary" width="100%" /> |
| Full-bleed moonlit sanctuary with **all 8 animals** and a headphone-wearing companion. | Cosmic midnight-violet sky with glowing emblem, input, and privacy notice. |

---

## 💜 Core Features

- **Anonymous Nickname Entry** — No email, phone number, or account required. Enter as a nickname or completely anonymously.
- **Immersive Emotional Space** — Full-viewport chat with distinct glowing user/AI bubbles, animated **Presence Orb**, and **4 Conversation Modes** (`Listening`, `Comfort`, `Advice`, `Distraction`).
- **Multimodal Vision & Video** — Upload photos or short videos; **Unsaid** genuinely sees them via Gemini `inline_data` and responds empathetically (plus opt-in **OpenCV** facial-cue analysis).
- **Live Voice Sanctuary** — Natural speech-to-text input and calm text-to-speech replies.
- **Auto-Detect Multilingual Replies** — Automatically responds in **English**, **Hindi (हिंदी)**, or **Kannada (ಕನ್ನಡ)** — with an explicit picker tucked inside **Privacy & Settings**.
- **Mood Intelligence & 5-Question Check-in** — Subtle mood cues with confidence bar, one-click mood correction, and the guided 5-question check-in featuring *"Prefer not to say"* skip options.
- **Quiet Sanctuary Tools** — Private **Mood Journal**, mood-matched **Music Suggestions**, and a warm **Virtual Hug** overlay.
- **Opt-In Persistent AI Memory** — Encrypted at rest, user-isolated, and fully viewable/deletable inside **Your Controls**.
- **Emergency Support** — Automatic crisis language detection surfacing **988**, **741741**, and **findahelpline.com** with a clear non-therapist reminder.

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, Framer Motion, Lucide Icons |
| **Backend** | Python FastAPI, SQLAlchemy, HTTPX, Cryptography (Fernet) |
| **AI Cluster** | Google Gemini *(live `/v1beta/models` auto-discovery + vision/video)* → NVIDIA NIM → OpenRouter → OpenAI |
| **Face Detection** | OpenCV Haar Cascades (`opencv-python-headless`, opt-in) |
| **Voice** | Web Speech API (STT) & SpeechSynthesis (TTS) |
| **Database** | PostgreSQL (pgAdmin compatible) with automatic local SQLite fallback |

---

## 🚀 Quick Start (CMD)

### 1. Backend (FastAPI)

```cmd
cd c:\Users\PC\Desktop\unsaid\backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Configure your API key(s) in `backend\.env`:

```env
GEMINI_API_KEY=your_gemini_api_key
NVIDIA_API_KEY=your_nvidia_api_key
NVIDIA_MODEL=nvidia/nemotron-3-ultra-550b-a55b
```

Verify health & provider status at: `http://127.0.0.1:8000/api/health`

### 2. Frontend (React + Vite)

```cmd
cd c:\Users\PC\Desktop\unsaid\frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser.

### 3. Mobile Preview (Same Wi-Fi)

```cmd
cd c:\Users\PC\Desktop\unsaid\frontend
node node_modules/vite/bin/vite.js --host
```

Open the **Network** URL shown in your terminal on your phone.

---

## 🗄️ Optional: PostgreSQL / pgAdmin Setup

1. Create a database named `vesper_db` in **pgAdmin**.
2. Set `DATABASE_URL` in `backend\.env`:
   ```env
   DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/vesper_db
   ```
3. Leave `DATABASE_URL` blank to use the automatic local **SQLite** fallback.

---

## 🔐 Security & Privacy

- **Encryption at Rest**: Fernet (AES-128-CBC + HMAC-SHA256) on messages, mood notes, and saved memories.
- **Session Auth**: Cryptographic Bearer tokens stored strictly as **SHA-256 hashes**; every route enforces ownership checks (IDOR protection).
- **Upload Hardening**: Extension allowlist, size limits, magic-byte validation, executable/script screening, and authenticated `GET`/`DELETE /api/media/{filename}`.
- **Rate Limiting & OWASP Headers**: Sliding-window rate limiters, XSS/control-char sanitization, and security response headers.
- Run security tests anytime:
  ```cmd
  cd c:\Users\PC\Desktop\unsaid\backend
  python test_security.py
  ```

---

## ⚠️ Disclaimer

**Unsaid** is an AI emotional support companion — **not** a licensed therapist, medical professional, or emergency service. If you or someone you know is in immediate danger, contact local emergency services or a crisis line such as **Tele-MANAS 14416 / 1-800-891-4416** (India), **AASRA +91-9820466726** (India), **988** (US/Canada), **741741** (Crisis Text Line), or [findahelpline.com](https://findahelpline.com).

---

<p align="center">Built With 💙</p>
