import React, { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Send,
  Mic,
  MicOff,
  Image as ImageIcon,
  Volume2,
  VolumeX,
  Phone,
  LogOut,
  Activity,
  X,
  Loader2,
  Shield,
  Sparkles,
  Heart,
  ArrowLeft,
  Moon,
  Headphones,
  Lightbulb,
  Gamepad2,
  Trash2,
  User,
} from 'lucide-react'
import PresenceOrb from './PresenceOrb'
import MoodPanel from './MoodPanel'
import PrivacySettings from './PrivacySettings'
import SanctuaryTools from './SanctuaryTools'
import { getEmotionMeta } from '../lib/emotions'
import { fetchMessages, fetchMoods, sendChatMessage, uploadMedia, correctMood, logoutSession, deleteChatHistory, getAccessToken } from '../lib/api'

const MODES = [
  { id: 'listening', label: 'Listening', desc: "Just talk, I'm here to listen", icon: Headphones },
  { id: 'comfort', label: 'Comfort', desc: 'Gentle, supportive & warm', icon: Heart },
  { id: 'advice', label: 'Advice', desc: 'Thoughts & suggestions', icon: Lightbulb },
  { id: 'distraction', label: 'Distraction', desc: "Let's talk about something else", icon: Gamepad2 },
]

export default function EmotionalSpace({ session, onExit }) {
  const [messages, setMessages] = useState([])
  const [moods, setMoods] = useState([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [moodPanelOpen, setMoodPanelOpen] = useState(false)
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const [toolsOpen, setToolsOpen] = useState(false)
  const [mode, setMode] = useState('listening')
  const [language, setLanguage] = useState('auto')
  const [hugOpen, setHugOpen] = useState(false)
  const [recording, setRecording] = useState(false)
  const [voiceMode, setVoiceMode] = useState(false)
  const [ttsEnabled, setTtsEnabled] = useState(true)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [attachment, setAttachment] = useState(null)

  const bottomRef = useRef(null)
  const fileRef = useRef(null)
  const recognitionRef = useRef(null)

  const activeMood = moods[0] || null
  const activeEmotionKey = activeMood?.user_corrected_emotion || activeMood?.emotion || 'calm'
  const emotionMeta = getEmotionMeta(activeEmotionKey)

  useEffect(() => {
    let mounted = true
    async function load() {
      try {
        const [msgs, mds] = await Promise.all([
          fetchMessages(session.id),
          fetchMoods(session.id),
        ])
        if (mounted) {
          setMessages(msgs)
          setMoods(mds)
        }
      } catch (e) {
        console.error('Failed to load session data:', e)
      }
    }
    load()
    return () => {
      mounted = false
      window.speechSynthesis?.cancel()
    }
  }, [session.id])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  const speakText = (text) => {
    if (!ttsEnabled || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.rate = 0.94
    utter.pitch = 0.96
    utter.onstart = () => setIsSpeaking(true)
    utter.onend = () => setIsSpeaking(false)
    utter.onerror = () => setIsSpeaking(false)
    window.speechSynthesis.speak(utter)
  }

  const handleSend = async (overrideText = null) => {
    const text = (overrideText ?? input).trim()
    if (!text && !attachment) return
    if (sending) return

    const contentToSend = text || (attachment ? `Shared a ${attachment.media_type}` : '')
    const optimistic = {
      id: `local-${Date.now()}`,
      role: 'user',
      content: contentToSend,
      media_url: attachment?.media_url || null,
      media_type: attachment?.media_type || null,
      created_at: new Date().toISOString(),
    }

    setMessages((prev) => [...prev, optimistic])
    setInput('')
    const currentAttachment = attachment
    setAttachment(null)
    setSending(true)

    try {
      const res = await sendChatMessage(
        session.id,
        contentToSend,
        currentAttachment?.media_url || null,
        currentAttachment?.media_type || null,
        mode,
        language
      )
      setMessages((prev) => [...prev, res.reply])
      if (res.mood) {
        setMoods((prev) => [res.mood, ...prev])
      }
      if (voiceMode || ttsEnabled) {
        speakText(res.reply.content)
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: err?.message || "I couldn't reach the AI provider right now. Check your API key in backend/.env and try again.",
          created_at: new Date().toISOString(),
        },
      ])
    } finally {
      setSending(false)
    }
  }

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const res = await uploadMedia(session.id, file)
      setAttachment(res)
      if (res.mood) {
        setMoods((prev) => [res.mood, ...prev])
      }
    } catch (err) {
      console.error('Upload failed:', err)
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const toggleRecording = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      alert('Speech recognition is not supported in this browser. Try Chrome or Edge.')
      return
    }
    if (recording) {
      recognitionRef.current?.stop()
      setRecording(false)
      return
    }
    const rec = new SpeechRecognition()
    rec.lang = 'en-US'
    rec.interimResults = false
    rec.onstart = () => setRecording(true)
    rec.onresult = (event) => {
      const transcript = event.results[0][0].transcript
      if (voiceMode) {
        handleSend(transcript)
      } else {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript))
      }
    }
    rec.onerror = () => setRecording(false)
    rec.onend = () => setRecording(false)
    recognitionRef.current = rec
    rec.start()
  }

  const handleCorrectMood = async (moodId, correctedEmotion) => {
    const updated = await correctMood(moodId, correctedEmotion)
    setMoods((prev) => prev.map((m) => (m.id === moodId ? { ...m, ...updated } : m)))
  }

  const handleClearChat = async () => {
    if (!window.confirm('Clear all messages in this conversation?')) return
    try {
      await deleteChatHistory()
      setMessages([])
      setMoods([])
    } catch (err) {
      console.error('Failed to clear chat:', err)
    }
  }

  const formatTime = (iso) => {
    if (!iso) return ''
    try {
      return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    } catch {
      return ''
    }
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#070913] text-white">
      {/* Left Sidebar (Desktop) */}
      <aside className="hidden w-72 shrink-0 flex-col justify-between border-r border-white/[0.08] bg-[#0B0E1D] p-5 lg:flex">
        <div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Moon className="h-5 w-5 fill-[#9F7AEA] text-[#9F7AEA]" />
              <span className="font-display text-2xl font-medium tracking-wide text-white">Unsaid</span>
            </div>
            <button
              onClick={onExit}
              className="rounded-lg p-1.5 text-white/45 transition hover:bg-white/5 hover:text-white"
              title="Go back"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          </div>

          {/* Profile Card */}
          <div className="mt-6 flex items-center gap-3 rounded-2xl border border-white/10 bg-[#12162A] p-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#7C5CFF]/25 text-[#B79CFF]">
              <User className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{session.nickname}</p>
              <p className="text-xs text-white/45">{session.is_anonymous ? 'Anonymous' : 'Private Session'}</p>
            </div>
          </div>

          {/* Conversation Modes */}
          <p className="mt-7 mb-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/40">
            Conversation Mode
          </p>
          <div className="space-y-2">
            {MODES.map((m) => {
              const Icon = m.icon
              const active = mode === m.id
              return (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition ${
                    active
                      ? 'border-[#A78BFA]/60 bg-[#7C5CFF]/20 shadow-[0_0_24px_rgba(124,92,255,0.22)]'
                      : 'border-transparent bg-transparent hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${active ? 'text-[#C4B5FD]' : 'text-white/50'}`} />
                  <div>
                    <p className={`text-sm font-medium ${active ? 'text-white' : 'text-white/80'}`}>{m.label}</p>
                    <p className="text-[11px] text-white/45">{m.desc}</p>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Bottom Sidebar Actions */}
        <div className="space-y-1 border-t border-white/[0.08] pt-4 text-xs">
          <button
            onClick={handleClearChat}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-white/60 transition hover:bg-white/5 hover:text-rose-300"
          >
            <Trash2 className="h-4 w-4" />
            <span>Clear Chat</span>
          </button>
          <button
            onClick={() => setPrivacyOpen(true)}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-white/60 transition hover:bg-white/5 hover:text-white"
          >
            <Shield className="h-4 w-4" />
            <span>Privacy</span>
          </button>
          <button
            onClick={async () => {
              await logoutSession().catch(() => {})
              onExit()
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-white/60 transition hover:bg-white/5 hover:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
            <span>Exit</span>
          </button>
        </div>
      </aside>

      {/* Main Chat Pane */}
      <div className="relative flex flex-1 flex-col overflow-hidden">
        {/* Atmospheric sanctuary background flipped so person, moon & animals sit on the LEFT */}
        <div
          className="pointer-events-none absolute inset-0 z-0 scale-x-[-1] bg-cover bg-center bg-no-repeat opacity-55"
          style={{ backgroundImage: "url('/unsaid-sanctuary.jpg')" }}
        />
        <div
          className="pointer-events-none absolute inset-0 z-[1]"
          style={{
            background: emotionMeta.bgTint || 'linear-gradient(180deg, rgba(7,9,19,0.52) 0%, rgba(7,9,19,0.34) 50%, rgba(7,9,19,0.72) 100%)',
          }}
        />

        {/* Top Bar */}
        <header className="relative z-10 flex items-center justify-between gap-3 border-b border-white/[0.08] bg-[#090C19]/80 px-4 py-3.5 backdrop-blur-xl md:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={onExit}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-white/70 hover:text-white lg:hidden"
              title="Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <PresenceOrb emotion={activeEmotionKey} isThinking={sending} isSpeaking={isSpeaking} size="sm" />
            <div>
              <p className="font-display text-lg leading-tight text-white">Unsaid</p>
              <p className="flex items-center gap-1.5 text-[11px] text-white/55">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {sending ? 'Typing...' : isSpeaking ? 'Speaking softly...' : 'Present with you'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Horizontal Mode Pills (md+) */}
            <div className="hidden items-center gap-1.5 xl:flex">
              {MODES.map((m) => {
                const Icon = m.icon
                const active = mode === m.id
                return (
                  <button
                    key={m.id}
                    onClick={() => setMode(m.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs transition ${
                      active
                        ? 'border-[#A78BFA]/60 bg-[#7C5CFF]/25 text-white'
                        : 'border-white/10 bg-white/[0.03] text-white/60 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{m.label}</span>
                  </button>
                )
              })}
            </div>

            <button
              onClick={() => setMoodPanelOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-white/80 hover:border-white/25"
              title="Mood Intelligence"
            >
              <span className="h-2 w-2 rounded-full" style={{ background: emotionMeta.color }} />
              <Activity className="h-3.5 w-3.5" />
            </button>

            <button
              onClick={() => setToolsOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/70 hover:text-[#B79CFF]"
              title="Check-in, Journal, Music & Virtual Hug"
            >
              <Sparkles className="h-3.5 w-3.5" />
            </button>

            <button
              onClick={() => setVoiceMode(true)}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#B79CFF] hover:bg-[#7C5CFF]/20"
              title="Live Voice Sanctuary"
            >
              <Phone className="h-3.5 w-3.5" />
            </button>

            <button
              onClick={() => setTtsEnabled((v) => !v)}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/60 hover:text-white"
              title={ttsEnabled ? 'Mute voice replies' : 'Unmute voice replies'}
            >
              {ttsEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>

            <button
              onClick={() => setPrivacyOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/60 hover:text-[#B79CFF] lg:hidden"
              title="Privacy & Security"
            >
              <Shield className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {/* Mobile / Tablet Conversation Mode Strip */}
        <div className="relative z-10 flex items-center gap-2 overflow-x-auto border-b border-white/[0.06] bg-[#090C19]/70 px-4 py-2 backdrop-blur-md xl:hidden">
          {MODES.map((m) => {
            const Icon = m.icon
            const active = mode === m.id
            return (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] transition ${
                  active
                    ? 'border-[#A78BFA]/60 bg-[#7C5CFF]/25 text-white'
                    : 'border-white/10 bg-white/[0.03] text-white/60 hover:text-white'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{m.label}</span>
              </button>
            )
          })}
        </div>

        {/* Scrollable Conversation Area */}
        <main className="relative z-10 flex-1 overflow-y-auto px-4 py-6 md:px-8">
          <div className="mx-auto flex max-w-4xl flex-col gap-5">
            {messages.map((msg) => {
              const isUser = msg.role === 'user'
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35 }}
                  className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#A78BFA]/40 bg-[#7C5CFF]/20 text-[#C4B5FD]">
                      <Moon className="h-4 w-4 fill-current" />
                    </div>
                  )}

                  <div className={`flex max-w-[82%] flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`rounded-2xl px-5 py-3.5 text-sm leading-relaxed md:text-[15px] ${
                        isUser
                          ? 'bg-gradient-to-r from-[#7C5CFF] to-[#9173FF] text-white shadow-[0_6px_26px_rgba(124,92,255,0.28)]'
                          : 'border border-white/10 bg-[#151A30]/90 text-white/90'
                      }`}
                    >
                      {msg.media_url && msg.media_type === 'image' && (
                        <img
                          src={`${msg.media_url}${getAccessToken() ? `?token=${encodeURIComponent(getAccessToken())}` : ''}`}
                          alt="Shared moment"
                          className="mb-3 max-h-64 w-full rounded-xl object-cover"
                        />
                      )}
                      {msg.media_url && msg.media_type === 'video' && (
                        <video
                          src={`${msg.media_url}${getAccessToken() ? `?token=${encodeURIComponent(getAccessToken())}` : ''}`}
                          controls
                          className="mb-3 max-h-64 w-full rounded-xl"
                        />
                      )}
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    </div>
                    <span className="mt-1.5 px-1 text-[10px] text-white/35">
                      {formatTime(msg.created_at)}
                      {!isUser && msg.provider_used && msg.provider_used !== 'unsaid-system' ? ` · via ${msg.provider_used}` : ''}
                    </span>
                  </div>

                  {isUser && (
                    <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#1B213B] text-white/75">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </motion.div>
              )
            })}

            {sending && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#A78BFA]/40 bg-[#7C5CFF]/20 text-[#C4B5FD]">
                  <Moon className="h-4 w-4 fill-current" />
                </div>
                <div className="flex items-center gap-1.5 rounded-2xl border border-white/10 bg-[#151A30]/90 px-5 py-4">
                  {[0, 1, 2].map((i) => (
                    <motion.span
                      key={i}
                      animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
                      transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.18 }}
                      className="h-1.5 w-1.5 rounded-full bg-[#B79CFF]"
                    />
                  ))}
                </div>
              </motion.div>
            )}
            <div ref={bottomRef} />
          </div>
        </main>

        {/* Bottom Composer */}
        <div className="relative z-10 border-t border-white/[0.06] bg-[#090C19]/85 px-4 pt-3 pb-7 backdrop-blur-xl md:px-8">
          <div className="mx-auto max-w-4xl">
            {attachment && (
              <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#151A30] px-3.5 py-1.5 text-xs text-white/80">
                <span>{attachment.filename}</span>
                {attachment.face_analysis?.face_detected && (
                  <span className="text-[#B79CFF]">· OpenCV: {attachment.face_analysis.suggested_emotion}</span>
                )}
                <button onClick={() => setAttachment(null)} className="text-white/45 hover:text-white">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault()
                handleSend()
              }}
              className="flex items-center gap-2 rounded-2xl border border-white/15 bg-[#12162A] p-2 pl-3 shadow-[0_10px_40px_rgba(0,0,0,0.4)] focus-within:border-[#A78BFA]/60"
            >
              <input
                ref={fileRef}
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white/55 transition hover:bg-white/5 hover:text-white"
                title="Share photo or video"
              >
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
              </button>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Say whatever is heavy on your mind..."
                className="flex-1 bg-transparent px-2 text-sm text-white placeholder:text-white/40 focus:outline-none md:text-[15px]"
              />

              <button
                type="button"
                onClick={toggleRecording}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                  recording
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'text-white/55 hover:bg-white/5 hover:text-white'
                }`}
                title={recording ? 'Stop listening' : 'Speak your message'}
              >
                {recording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>

              <button
                type="submit"
                disabled={sending || (!input.trim() && !attachment)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#9F7AEA] text-white shadow-[0_0_20px_rgba(124,92,255,0.4)] transition hover:scale-105 disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Real-time Voice Conversation Overlay */}
      <AnimatePresence>
        {voiceMode && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070913]/94 px-6 backdrop-blur-2xl"
          >
            <p className="mb-10 text-xs uppercase tracking-[0.28em] text-[#B79CFF]">Live Voice Sanctuary</p>
            <PresenceOrb emotion={activeEmotionKey} isThinking={sending} isSpeaking={isSpeaking} size="lg" />
            <p className="mt-10 font-display text-3xl font-light text-white">
              {recording ? 'Listening to you...' : sending ? 'Thinking softly...' : isSpeaking ? 'Unsaid is speaking...' : 'Tap the mic when you are ready'}
            </p>
            <div className="mt-12 flex items-center gap-5">
              <button
                onClick={toggleRecording}
                className={`flex h-16 w-16 items-center justify-center rounded-full border transition ${
                  recording
                    ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                    : 'border-white/20 bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                {recording ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
              </button>
              <button
                onClick={() => {
                  window.speechSynthesis?.cancel()
                  recognitionRef.current?.stop()
                  setRecording(false)
                  setVoiceMode(false)
                }}
                className="flex h-12 items-center gap-2 rounded-full border border-white/15 px-6 text-xs uppercase tracking-[0.2em] text-white/75 hover:text-white"
              >
                <X className="h-4 w-4" />
                End
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Drawers */}
      <MoodPanel
        isOpen={moodPanelOpen}
        onClose={() => setMoodPanelOpen(false)}
        moods={moods}
        activeMood={activeMood}
        onCorrectMood={handleCorrectMood}
      />

      <PrivacySettings
        isOpen={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        language={language}
        onLanguageChange={setLanguage}
        onHistoryCleared={() => {
          setMessages([])
          setMoods([])
        }}
        onDeleted={() => {
          setPrivacyOpen(false)
          onExit()
        }}
        onLogout={() => {
          setPrivacyOpen(false)
          onExit()
        }}
      />

      <SanctuaryTools
        isOpen={toolsOpen}
        onClose={() => setToolsOpen(false)}
        activeEmotion={activeEmotionKey}
        onCheckIn={(feeling) => handleSend(`Daily check-in: I'm feeling ${feeling.toLowerCase()} today.`)}
        onVirtualHug={() => {
          setHugOpen(true)
          setTimeout(() => setHugOpen(false), 3800)
        }}
        onSendPrompt={(prompt) => handleSend(prompt)}
      />

      <AnimatePresence>
        {hugOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setHugOpen(false)}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070913]/85 px-6 text-center backdrop-blur-xl"
          >
            <motion.div
              animate={{ scale: [0.9, 1.18, 1] }}
              transition={{ duration: 2.2, ease: 'easeInOut' }}
              className="flex h-36 w-36 items-center justify-center rounded-full border border-[#A78BFA]/40 bg-[#7C5CFF]/25 shadow-[0_0_90px_rgba(124,92,255,0.45)]"
            >
              <Heart className="h-14 w-14 text-[#C4B5FD]" />
            </motion.div>
            <p className="mt-8 font-display text-4xl font-light text-white">
              You&apos;re safe here, {session.nickname}.
            </p>
            <p className="mt-3 max-w-sm text-sm font-light text-white/65">
              Take one slow breath. You don&apos;t have to carry everything alone tonight.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
