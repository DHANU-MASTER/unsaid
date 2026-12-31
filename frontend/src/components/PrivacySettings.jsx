import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Shield, Camera, Mic, Activity, Trash2, LogOut, AlertTriangle, Brain, Plus, Check } from 'lucide-react'
import {
  fetchPrivacySettings,
  updatePrivacySettings,
  deleteChatHistory,
  deleteAllData,
  logoutSession,
  fetchMemories,
  createMemory,
  deleteMemory,
  clearAllMemories,
} from '../lib/api'

function ToggleRow({ icon: Icon, title, desc, checked, onChange, disabled }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violetGlow/10 text-violetSoft">
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <p className="text-xs font-medium text-white/90">{title}</p>
          <p className="mt-1 text-[11px] font-light leading-relaxed text-white/45">{desc}</p>
        </div>
      </div>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-1 h-6 w-11 shrink-0 rounded-full transition ${
          checked ? 'bg-violetGlow' : 'bg-white/10'
        } disabled:opacity-40`}
        aria-pressed={checked}
      >
        <span
          className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
            checked ? 'left-6' : 'left-1'
          }`}
        />
      </button>
    </div>
  )
}

export default function PrivacySettings({ isOpen, onClose, language = 'auto', onLanguageChange, onHistoryCleared, onDeleted, onLogout }) {
  const [settings, setSettings] = useState(null)
  const [memories, setMemories] = useState([])
  const [newMemory, setNewMemory] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setNotice('')
    Promise.all([fetchPrivacySettings(), fetchMemories()])
      .then(([s, m]) => {
        setSettings(s)
        setMemories(m)
      })
      .catch(() => setNotice('Could not load privacy settings.'))
  }, [isOpen])

  const handleAddMemory = async (e) => {
    e.preventDefault()
    if (!newMemory.trim() || busy) return
    setBusy(true)
    setNotice('')
    try {
      const created = await createMemory(newMemory.trim(), 'preference')
      setMemories((prev) => [created, ...prev])
      setNewMemory('')
      setNotice('Memory saved securely.')
    } catch (err) {
      setNotice(err.message || 'Enable Persistent Memory first.')
    } finally {
      setBusy(false)
    }
  }

  const handleDeleteMemory = async (id) => {
    setBusy(true)
    try {
      await deleteMemory(id)
      setMemories((prev) => prev.filter((m) => m.id !== id))
    } finally {
      setBusy(false)
    }
  }

  const handleClearMemories = async () => {
    if (!window.confirm('Delete all saved memories permanently?')) return
    setBusy(true)
    try {
      await clearAllMemories()
      setMemories([])
      setNotice('All memories deleted.')
    } finally {
      setBusy(false)
    }
  }

  const toggle = async (key, value) => {
    if (busy) return
    setBusy(true)
    setNotice('')
    try {
      const updated = await updatePrivacySettings({ [key]: value })
      setSettings((prev) => ({ ...prev, ...updated }))
      setNotice('Privacy preference saved.')
    } catch {
      setNotice('Failed to update setting.')
    } finally {
      setBusy(false)
    }
  }

  const handleClearHistory = async () => {
    if (!window.confirm('Delete all messages and mood history for this session?')) return
    setBusy(true)
    try {
      await deleteChatHistory()
      setSettings((prev) => ({ ...prev, message_count: 0 }))
      onHistoryCleared?.()
      setNotice('Chat history permanently deleted.')
    } finally {
      setBusy(false)
    }
  }

  const handleDeleteAll = async () => {
    if (!window.confirm('Permanently erase your session, all encrypted messages, mood records, and uploaded files? This cannot be undone.')) return
    setBusy(true)
    try {
      await deleteAllData()
      onDeleted?.()
    } finally {
      setBusy(false)
    }
  }

  const handleLogout = async () => {
    setBusy(true)
    try {
      await logoutSession()
      onLogout?.()
    } finally {
      setBusy(false)
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/55 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="glass-panel fixed top-0 right-0 bottom-0 z-50 flex w-full max-w-md flex-col overflow-y-auto border-l border-white/10 p-6 md:p-8"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Shield className="h-4 w-4 text-violetSoft" />
                <div>
                  <p className="text-[10px] uppercase tracking-[0.26em] text-violetSoft/80">Security & Privacy</p>
                  <h2 className="font-display text-3xl font-light text-white">Your Controls</h2>
                </div>
              </div>
              <button
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-white/60 transition hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 rounded-2xl border border-violetSoft/15 bg-violetGlow/5 p-4 text-[11px] font-light leading-relaxed text-white/65">
              Unsaid encrypts messages and mood notes at rest, protects uploads behind your session token, and never shares your emotional data with third parties. Unsaid is an AI companion — not a human therapist.
            </div>

            {notice && (
              <p className="mt-4 rounded-xl bg-white/[0.05] px-3.5 py-2 text-xs text-violetSoft">{notice}</p>
            )}

            <div className="mt-6 space-y-3">
              <p className="text-[10px] uppercase tracking-[0.24em] text-white/40">Reply Language</p>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'auto', label: 'Auto-detect' },
                  { id: 'en', label: 'English' },
                  { id: 'hi', label: 'हिंदी (Hindi)' },
                  { id: 'kn', label: 'ಕನ್ನಡ (Kannada)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onLanguageChange?.(opt.id)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs transition ${
                      language === opt.id
                        ? 'border-[#A78BFA]/60 bg-[#7C5CFF]/25 text-white'
                        : 'border-white/10 bg-white/[0.03] text-white/60 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 space-y-3">
              <p className="text-[10px] uppercase tracking-[0.24em] text-white/40">Consent & Permissions</p>
              <ToggleRow
                icon={Activity}
                title="Mood Detection"
                desc="Allow subtle emotion analysis from your text messages."
                checked={!!settings?.consent_mood}
                disabled={busy || !settings}
                onChange={(v) => toggle('consent_mood', v)}
              />
              <ToggleRow
                icon={Camera}
                title="Photo Facial Analysis (OpenCV)"
                desc="Only analyze facial cues when you explicitly upload a photo."
                checked={!!settings?.consent_camera}
                disabled={busy || !settings}
                onChange={(v) => toggle('consent_camera', v)}
              />
              <ToggleRow
                icon={Mic}
                title="Microphone & Voice"
                desc="Allow browser speech-to-text when you tap the mic button."
                checked={!!settings?.consent_mic}
                disabled={busy || !settings}
                onChange={(v) => toggle('consent_mic', v)}
              />
              <ToggleRow
                icon={Brain}
                title="Persistent AI Memory"
                desc="Opt-in encrypted memory so Unsaid remembers preferences and context you choose to share."
                checked={!!settings?.consent_memory}
                disabled={busy || !settings}
                onChange={(v) => toggle('consent_memory', v)}
              />
            </div>

            {/* Memory Controls */}
            <div className="mt-8 border-t border-white/[0.07] pt-6">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[10px] uppercase tracking-[0.24em] text-white/40">
                  Saved Memories ({memories.length})
                </p>
                {memories.length > 0 && (
                  <button
                    onClick={handleClearMemories}
                    disabled={busy}
                    className="text-[10px] uppercase tracking-wider text-rose-300/80 hover:text-rose-200"
                  >
                    Clear all
                  </button>
                )}
              </div>

              {settings?.consent_memory ? (
                <form onSubmit={handleAddMemory} className="mb-3 flex gap-2">
                  <input
                    type="text"
                    value={newMemory}
                    onChange={(e) => setNewMemory(e.target.value)}
                    placeholder="e.g. I prefer short, calming replies..."
                    className="flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-white placeholder:text-white/30 focus:border-violetSoft/50 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busy || !newMemory.trim()}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violetGlow/25 text-violetSoft transition hover:bg-violetGlow/40 disabled:opacity-40"
                    title="Save memory"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </form>
              ) : (
                <p className="mb-3 text-[11px] font-light text-white/40">
                  Memory is currently disabled. Turn on Persistent AI Memory above to save preferences.
                </p>
              )}

              <div className="space-y-2">
                {memories.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5"
                  >
                    <p className="text-xs font-light text-white/80">{m.content}</p>
                    <button
                      onClick={() => handleDeleteMemory(m.id)}
                      className="shrink-0 text-white/35 transition hover:text-rose-300"
                      title="Delete memory"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-8 space-y-2.5 border-t border-white/[0.07] pt-6">
              <p className="mb-3 text-[10px] uppercase tracking-[0.24em] text-white/40">Data & Session</p>
              <button
                onClick={handleClearHistory}
                disabled={busy}
                className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3 text-xs text-white/75 transition hover:border-white/25 hover:text-white disabled:opacity-40"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Trash2 className="h-3.5 w-3.5 text-white/50" />
                  Clear chat history ({settings?.message_count ?? 0})
                </span>
              </button>

              <button
                onClick={handleLogout}
                disabled={busy}
                className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3 text-xs text-white/75 transition hover:border-white/25 hover:text-white disabled:opacity-40"
              >
                <span className="inline-flex items-center gap-2.5">
                  <LogOut className="h-3.5 w-3.5 text-white/50" />
                  Log out & revoke session token
                </span>
              </button>

              <button
                onClick={handleDeleteAll}
                disabled={busy}
                className="flex w-full items-center justify-between rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-40"
              >
                <span className="inline-flex items-center gap-2.5">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Delete all data permanently
                </span>
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
