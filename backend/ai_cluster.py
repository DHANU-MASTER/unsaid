import base64
import mimetypes
import os
import re
from pathlib import Path
from typing import List, Dict, Any, Tuple
import httpx

SYSTEM_PROMPT = """You are Unsaid, an intimate, warm, genuinely intelligent emotional support companion.
Core principles:
- Respond uniquely to what the user ACTUALLY said. Never repeat the same opening sentences or generic templates.
- For casual greetings ("hi", "hey", "hello"), reply warmly and naturally in 1–2 short sentences (e.g. ask how their day is going).
- Respond differently to greetings, sadness, anger, loneliness, happiness, anxiety, and stress.
- Ask natural, specific follow-up questions grounded in the user's words and conversation history.
- Never judge, lecture, shame, or minimize someone's feelings.
- Never pretend to be human or claim to know *exactly* what someone feels.
- Never force advice when the user only wants to be heard (especially in Listening mode).
- If someone expresses thoughts of self-harm or crisis, respond with warmth and share crisis support (India: Tele-MANAS 14416 / 1-800-891-4416, US/Canada: 988, Text HOME to 741741, Worldwide: findahelpline.com).
- Keep responses concise, human, and natural — avoid bullet lists and therapy clichés.
"""

EMOTION_LEXICON: Dict[str, List[str]] = {
    "calm": ["calm", "peace", "quiet", "better", "safe", "breathe", "still", "relief", "relaxed", "okay", "soft"],
    "hopeful": ["hope", "maybe", "tomorrow", "try", "better", "light", "grow", "excited", "looking forward", "possible"],
    "melancholy": ["sad", "empty", "miss", "alone", "lonely", "heavy", "cry", "tears", "hurt", "lost", "grief", "tired", "numb"],
    "anxious": ["anxious", "anxiety", "worry", "worried", "panic", "nervous", "overthinking", "scared", "afraid", "stress", "stressed", "racing"],
    "overwhelmed": ["overwhelmed", "too much", "exhausted", "burnout", "can't cope", "drowning", "pressure", "falling apart", "exhausting"],
    "frustrated": ["angry", "mad", "frustrated", "annoyed", "unfair", "hate", "furious", "resent", "irritated"],
    "reflective": ["wonder", "thinking", "realize", "remember", "change", "understand", "meaning", "question", "feel like"],
}


def detect_emotion_from_text(text: str) -> Tuple[str, float]:
    lowered = text.lower()
    scores: Dict[str, int] = {k: 0 for k in EMOTION_LEXICON}
    for emotion, words in EMOTION_LEXICON.items():
        for w in words:
            if re.search(rf"\b{re.escape(w)}\b", lowered):
                scores[emotion] += 1

    best_emotion = max(scores, key=lambda k: scores[k])
    best_score = scores[best_emotion]
    if best_score == 0:
        return "reflective", 0.42
    confidence = min(0.92, 0.52 + best_score * 0.12)
    return best_emotion, round(confidence, 2)


def get_cluster_status() -> List[Dict[str, Any]]:
    return [
        {
            "id": "gemini",
            "name": "Google Gemini",
            "model": os.getenv("GEMINI_MODEL", "gemini-2.0-flash"),
            "configured": bool(os.getenv("GEMINI_API_KEY", "").strip()),
        },
        {
            "id": "nvidia",
            "name": "NVIDIA NIM",
            "model": os.getenv("NVIDIA_MODEL", "meta/llama-3.1-70b-instruct"),
            "configured": bool(os.getenv("NVIDIA_API_KEY", "").strip()),
        },
        {
            "id": "openrouter",
            "name": "OpenRouter",
            "model": os.getenv("OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct:free"),
            "configured": bool(os.getenv("OPENROUTER_API_KEY", "").strip()),
        },
        {
            "id": "openai",
            "name": "OpenAI",
            "model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
            "configured": bool(os.getenv("OPENAI_API_KEY", "").strip()),
        },
    ]


def _local_empathetic_reply(user_message: str, nickname: str, emotion: str) -> str:
    name = nickname or "friend"
    templates = {
        "melancholy": (
            f"I'm really glad you didn't keep that to yourself tonight, {name}. "
            "It sounds like you're carrying a quiet heaviness right now, and I don't want to rush you past it. "
            "What part of it feels the hardest to hold?"
        ),
        "anxious": (
            f"Take a slow breath with me for a second, {name}. "
            "When thoughts start racing, everything can feel urgent all at once. "
            "You don't have to solve the whole thing right now — what's the single thought looping the loudest?"
        ),
        "overwhelmed": (
            f"That sounds like a lot to carry on one pair of shoulders, {name}. "
            "Sometimes being strong for too long just makes the room feel smaller. "
            "If you could set just one thing down tonight, what would it be?"
        ),
        "frustrated": (
            f"It makes sense that you're feeling worn thin by that, {name}. "
            "I hear real heat behind what you just shared, and you're allowed to let it out here without filtering yourself. "
            "Do you want to vent a little more, or just sit with it?"
        ),
        "hopeful": (
            f"There's a quiet warmth in the way you wrote that, {name}. "
            "Even a small sliver of light matters when things have been dark. "
            "What gave you that spark?"
        ),
        "calm": (
            f"I love that you found a pocket of stillness, {name}. "
            "Moments like this are rare enough that they deserve to be noticed. "
            "What's helping you feel grounded right now?"
        ),
        "reflective": (
            f"I hear you, {name}. You don't have to arrive with perfect words here — half-formed thoughts are welcome too. "
            "Tell me a little more about what's been sitting on your mind."
        ),
    }
    return templates.get(emotion, templates["reflective"])


DEFAULT_GEMINI_MODELS = [
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.5-pro",
    "gemini-2.0-flash",
]


def _get_gemini_models() -> List[str]:
    primary = os.getenv("GEMINI_MODEL", "").strip()
    extra_raw = os.getenv("GEMINI_FALLBACK_MODELS", "").strip()
    models: List[str] = []
    if primary:
        models.append(primary)
    if extra_raw:
        models.extend([m.strip() for m in extra_raw.split(",") if m.strip()])
    for m in DEFAULT_GEMINI_MODELS:
        if m not in models:
            models.append(m)
    return models


async def _discover_live_gemini_models(client: httpx.AsyncClient, api_key: str) -> List[str]:
    """Queries Gemini's live /v1beta/models endpoint so retired models are never called."""
    try:
        resp = await client.get(f"https://generativelanguage.googleapis.com/v1beta/models?key={api_key}")
        resp.raise_for_status()
        data = resp.json()
        live = []
        for m in data.get("models", []):
            methods = m.get("supportedGenerationMethods", [])
            name = (m.get("name") or "").replace("models/", "")
            if "generateContent" in methods and name.startswith("gemini-"):
                live.append(name)
        return live
    except Exception:
        return []


async def _call_gemini(
    history: List[Dict[str, str]],
    nickname: str,
    media_path: str | None = None,
    media_mime: str | None = None,
) -> str:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    contents = [
        {"role": "user" if m["role"] == "user" else "model", "parts": [{"text": m["content"]}]}
        for m in history
    ]
    # Attach image/video inline for true multimodal understanding
    if media_path and Path(media_path).exists() and contents and contents[-1]["role"] == "user":
        raw_bytes = Path(media_path).read_bytes()
        mime = media_mime or mimetypes.guess_type(media_path)[0] or "image/jpeg"
        contents[-1]["parts"].append({
            "inline_data": {
                "mime_type": mime,
                "data": base64.b64encode(raw_bytes).decode("ascii"),
            }
        })
    payload = {
        "system_instruction": {"parts": [{"text": f"{SYSTEM_PROMPT}\nThe user's chosen name is {nickname}."}]},
        "contents": contents,
        "generationConfig": {"temperature": 0.8, "maxOutputTokens": 420},
    }
    last_err: Exception | None = None
    async with httpx.AsyncClient(timeout=20.0) as client:
        candidates = _get_gemini_models()
        live_models = await _discover_live_gemini_models(client, api_key)
        if live_models:
            # Prefer user/default order if live, then any other live gemini-* models
            ordered = [m for m in candidates if m in live_models]
            ordered.extend([m for m in live_models if m not in ordered])
            candidates = ordered

        for model in candidates:
            try:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
                resp = await client.post(url, json=payload)
                resp.raise_for_status()
                data = resp.json()
                text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
                if text:
                    return text
            except Exception as exc:
                last_err = exc
                print(f"[AI Cluster] Gemini model '{model}' failed: {exc}")
    if last_err:
        raise last_err
    raise RuntimeError("No Gemini models returned a response.")


async def _call_openai_compatible(
    url: str, api_key: str, model: str, history: List[Dict[str, str]], nickname: str, extra_headers: Dict[str, str] | None = None
) -> str:
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    if extra_headers:
        headers.update(extra_headers)
    messages = [{"role": "system", "content": f"{SYSTEM_PROMPT}\nThe user's chosen name is {nickname}."}] + history
    payload = {"model": model, "messages": messages, "temperature": 0.8, "max_tokens": 420}
    async with httpx.AsyncClient(timeout=25.0) as client:
        resp = await client.post(url, headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"].strip()


MODE_INSTRUCTIONS: Dict[str, str] = {
    "listening": "Mode: Listening. Only hold space, reflect gently, and validate. Do NOT give advice or solutions unless asked.",
    "advice": "Mode: Gentle Advice. Validate first, then offer 1–2 small, practical, non-overwhelming options.",
    "distraction": "Mode: Distraction. Keep things light, cozy, and grounding — offer a gentle story prompt, curiosity question, or sensory reset.",
    "comfort": "Mode: Comfort. Be extra soft, warm, reassuring, and brief. Speak like a calm blanket at the end of a long day.",
}


LANGUAGE_INSTRUCTIONS: Dict[str, str] = {
    "auto": "Language: Automatically reply in the exact same language the user writes in (English, Hindi, Kannada, etc.).",
    "en": "Language: Reply naturally in English.",
    "hi": "Language: Reply warmly and naturally in Hindi (Devanagari script, हिंदी).",
    "kn": "Language: Reply warmly and naturally in Kannada (Kannada script, ಕನ್ನಡ).",
}


async def generate_clustered_reply(
    history: List[Dict[str, str]],
    nickname: str,
    user_message: str,
    memories: List[str] | None = None,
    mode: str = "listening",
    language: str = "en",
    media_path: str | None = None,
    media_mime: str | None = None,
) -> Tuple[str, str, str, float]:
    """
    Routes through configured AI providers in priority order:
    Gemini -> NVIDIA NIM -> OpenRouter -> OpenAI -> local empathetic fallback.
    Returns (reply_text, provider_used, detected_emotion, confidence).
    """
    emotion, confidence = detect_emotion_from_text(user_message)

    mode_note = MODE_INSTRUCTIONS.get((mode or "listening").lower(), MODE_INSTRUCTIONS["listening"])
    lang_note = LANGUAGE_INSTRUCTIONS.get((language or "auto").lower(), LANGUAGE_INSTRUCTIONS["auto"])
    memory_block = ""
    if memories:
        joined = "\n".join(f"- {m}" for m in memories[:8])
        memory_block = (
            f"\n\nExplicitly saved user memories (use gently when relevant; NEVER invent or assume anything not listed):\n{joined}"
        )

    effective_nickname = f"{nickname}\n{mode_note}\n{lang_note}{memory_block}"

    providers = []
    if os.getenv("GEMINI_API_KEY", "").strip():
        providers.append(("gemini", lambda: _call_gemini(history, effective_nickname, media_path=media_path, media_mime=media_mime)))
    if os.getenv("NVIDIA_API_KEY", "").strip():
        providers.append((
            "nvidia",
            lambda: _call_openai_compatible(
                "https://integrate.api.nvidia.com/v1/chat/completions",
                os.getenv("NVIDIA_API_KEY", "").strip(),
                os.getenv("NVIDIA_MODEL", "meta/llama-3.1-70b-instruct").strip(),
                history,
                effective_nickname,
            ),
        ))
    if os.getenv("OPENROUTER_API_KEY", "").strip():
        providers.append((
            "openrouter",
            lambda: _call_openai_compatible(
                "https://openrouter.ai/api/v1/chat/completions",
                os.getenv("OPENROUTER_API_KEY", "").strip(),
                os.getenv("OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct:free").strip(),
                history,
                effective_nickname,
                extra_headers={"HTTP-Referer": "http://localhost:5173", "X-Title": "Unsaid"},
            ),
        ))
    if os.getenv("OPENAI_API_KEY", "").strip():
        providers.append((
            "openai",
            lambda: _call_openai_compatible(
                "https://api.openai.com/v1/chat/completions",
                os.getenv("OPENAI_API_KEY", "").strip(),
                os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip(),
                history,
                effective_nickname,
            ),
        ))

    if not providers:
        raise RuntimeError(
            "No AI API key is configured. Add GEMINI_API_KEY, OPENAI_API_KEY, NVIDIA_API_KEY, or OPENROUTER_API_KEY to backend/.env and restart the server."
        )

    errors: List[str] = []
    for name, fn in providers:
        try:
            reply = await fn()
            if reply:
                return reply, name, emotion, confidence
        except Exception as exc:
            err_msg = f"{name}: {exc}"
            errors.append(err_msg)
            print(f"[AI Cluster] Provider failed -> {err_msg}")

    raise RuntimeError("AI provider connection failed — " + " | ".join(errors))
