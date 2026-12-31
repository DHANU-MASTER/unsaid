const API_BASE = import.meta.env.VITE_API_URL || ''

let _accessToken = null

export function setAccessToken(token) {
  _accessToken = token || null
}

export function getAccessToken() {
  return _accessToken
}

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) }
  if (_accessToken) {
    headers.Authorization = `Bearer ${_accessToken}`
  }
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers })
  if (!res.ok) {
    let message = `HTTP ${res.status}`
    try {
      const data = await res.json()
      message = data.detail || message
    } catch {
      const errText = await res.text().catch(() => '')
      if (errText) message = errText
    }
    throw new Error(message)
  }
  return res.json()
}

export function fetchHealth() {
  return request('/api/health')
}

export async function createSession(nickname, isAnonymous = true, consents = {}) {
  const data = await request('/api/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nickname,
      is_anonymous: isAnonymous,
      consent_privacy: true,
      consent_mood: consents.mood ?? true,
      consent_camera: consents.camera ?? false,
      consent_mic: consents.mic ?? false,
    }),
  })
  if (data.access_token) {
    setAccessToken(data.access_token)
  }
  return data
}

export function fetchMessages(sessionId) {
  return request(`/api/sessions/${sessionId}/messages`)
}

export function sendChatMessage(sessionId, content, mediaUrl = null, mediaType = null, mode = 'listening', language = 'en') {
  return request('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      session_id: sessionId,
      content,
      media_url: mediaUrl,
      media_type: mediaType,
      mode,
      language,
    }),
  })
}

export function fetchMoods(sessionId) {
  return request(`/api/sessions/${sessionId}/moods`)
}

export function correctMood(moodId, correctedEmotion, note = null) {
  return request(`/api/moods/${moodId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ corrected_emotion: correctedEmotion, note }),
  })
}

export function uploadMedia(sessionId, file) {
  const form = new FormData()
  form.append('session_id', sessionId)
  form.append('file', file)
  return request('/api/media/upload', {
    method: 'POST',
    body: form,
  })
}

export function deleteMedia(storedFilename) {
  return request(`/api/media/${encodeURIComponent(storedFilename)}`, {
    method: 'DELETE',
  })
}

export function fetchPrivacySettings() {
  return request('/api/sessions/me/privacy')
}

export function updatePrivacySettings(updates) {
  return request('/api/sessions/me/privacy', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  })
}

export function deleteChatHistory() {
  return request('/api/sessions/me/messages', { method: 'DELETE' })
}

export async function logoutSession() {
  try {
    await request('/api/sessions/me/logout', { method: 'POST' })
  } finally {
    setAccessToken(null)
  }
}

export async function deleteAllData() {
  const res = await request('/api/sessions/me', { method: 'DELETE' })
  setAccessToken(null)
  return res
}

export function fetchMemories() {
  return request('/api/sessions/me/memories')
}

export function createMemory(content, category = 'fact') {
  return request('/api/sessions/me/memories', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content, category }),
  })
}

export function updateMemory(memoryId, content, category = null) {
  return request(`/api/memories/${memoryId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content, ...(category ? { category } : {}) }),
  })
}

export function deleteMemory(memoryId) {
  return request(`/api/memories/${memoryId}`, { method: 'DELETE' })
}

export function clearAllMemories() {
  return request('/api/sessions/me/memories', { method: 'DELETE' })
}
