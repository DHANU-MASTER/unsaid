import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, BookOpen, Music, Heart, Sun, Trash2, Sparkles } from 'lucide-react'
import { getEmotionMeta } from '../lib/emotions'

const MUSIC_BY_MOOD = {
  calm: [
    { title: 'Weightless', artist: 'Marconi Union', mood: 'Deep ambient stillness' },
    { title: 'Clair de Lune', artist: 'Claude Debussy', mood: 'Soft piano reflection' },
  ],
  melancholy: [
    { title: 'On the Nature of Daylight', artist: 'Max Richter', mood: 'Warm strings for quiet grief' },
    { title: 'Avril 14th', artist: 'Aphex Twin', mood: 'Gentle, nostalgic piano' },
  ],
  anxious: [
    { title: 'Spiegel im Spiegel', artist: 'Arvo Pärt', mood: 'Slow, grounding cadence' },
    { title: 'Music for Airports 1/1', artist: 'Brian Eno', mood: 'Breathing room for racing thoughts' },
  ],
  overwhelmed: [
    { title: 'An Ending (Ascent)', artist: 'Brian Eno', mood: 'Floating, unhurried calm' },
    { title: 'Gymnopédie No. 1', artist: 'Erik Satie', mood: 'Simple, steady solace' },
  ],
  hopeful: [
    { title: 'Nuvole Bianche', artist: 'Ludovico Einaudi', mood: 'Rising quiet light' },
    { title: 'First Step', artist: 'Hans Zimmer', mood: 'Gentle momentum' },
  ],
  frustrated: [
    { title: 'Experience', artist: 'Ludovico Einaudi', mood: 'Cathartic release' },
    { title: 'Midnight Rain', artist: 'Ambient Soundscape', mood: 'Cool down & reset' },
  ],
  reflective: [
    { title: 'Comptine d’un autre été', artist: 'Yann Tiersen', mood: 'Late-night clarity' },
    { title: 'Intro', artist: 'The xx', mood: 'Minimal midnight mood' },
  ],
}

const QUESTIONNAIRE = [
  {
    q: 'How are you feeling right now?',
    options: ['Calm', 'Happy', 'Sad', 'Stressed', 'Lonely', 'Angry'],
  },
  {
    q: 'How energetic do you feel today?',
    options: ['Energized', 'Balanced', 'A bit tired', 'Exhausted'],
  },
  {
    q: 'How would you describe your day so far?',
    options: ['Really good', 'Okay', 'Challenging', 'Overwhelming'],
  },
  {
    q: 'What best describes your current thoughts?',
    options: ['Clear & calm', 'Overthinking', 'Worried', 'Numb or blank'],
  },
  {
    q: 'What would help you feel better or more comfortable?',
    options: ['Just listening', 'Warm comfort', 'Gentle advice', 'A distraction'],
  },
]

export default function SanctuaryTools({
  isOpen,
  onClose,
  activeEmotion = 'reflective',
  onCheckIn,
  onVirtualHug,
  onSendPrompt,
}) {
  const [tab, setTab] = useState('checkin')
  const [qStep, setQStep] = useState(0)
  const [answers, setAnswers] = useState([])
  const [journalText, setJournalText] = useState('')
  const [entries, setEntries] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('vesper_journal') || '[]')
    } catch {
      return []
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem('vesper_journal', JSON.stringify(entries))
    } catch {
      // ignore storage errors
    }
  }, [entries])

  const meta = getEmotionMeta(activeEmotion)
  const tracks = MUSIC_BY_MOOD[activeEmotion] || MUSIC_BY_MOOD.reflective

  const saveEntry = (e) => {
    e.preventDefault()
    if (!journalText.trim()) return
    const item = {
      id: Date.now().toString(),
      text: journalText.trim(),
      emotion: activeEmotion,
      date: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
    }
    setEntries((prev) => [item, ...prev])
    setJournalText('')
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
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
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
                <Sparkles className="h-4 w-4 text-violetSoft" />
                <div>
                  <p className="text-[10px] uppercase tracking-[0.26em] text-violetSoft/80">Sanctuary</p>
                  <h2 className="font-display text-3xl font-light text-white">Quiet Tools</h2>
                </div>
              </div>
              <button
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-white/60 transition hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Sub-tabs */}
            <div className="mt-6 flex gap-2">
              {[
                { id: 'checkin', label: 'Check-in', icon: Sun },
                { id: 'journal', label: 'Journal', icon: BookOpen },
                { id: 'music', label: 'Music', icon: Music },
              ].map((t) => {
                const Icon = t.icon
                return (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border px-3 py-2 text-xs transition ${
                      tab === t.id
                        ? 'border-violetSoft/40 bg-violetGlow/20 text-white'
                        : 'border-white/10 bg-white/[0.02] text-white/55 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t.label}</span>
                  </button>
                )
              })}
            </div>

            {tab === 'checkin' && (
              <div className="mt-6 space-y-5">
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                  <div className="mb-3 flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-[#B79CFF]">
                    <span>Question {qStep + 1} of {QUESTIONNAIRE.length}</span>
                    <span>{Math.round(((qStep + 1) / QUESTIONNAIRE.length) * 100)}%</span>
                  </div>
                  <div className="mb-4 h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#7C5CFF] to-[#A78BFA] transition-all duration-300"
                      style={{ width: `${((qStep + 1) / QUESTIONNAIRE.length) * 100}%` }}
                    />
                  </div>
                  <p className="font-display text-2xl font-light text-white">{QUESTIONNAIRE[qStep].q}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {[...QUESTIONNAIRE[qStep].options, 'Prefer not to say'].map((opt) => (
                      <button
                        key={opt}
                        onClick={() => {
                          const updated = [
                            ...answers,
                            `${QUESTIONNAIRE[qStep].q} → ${opt}`,
                          ]
                          if (qStep + 1 < QUESTIONNAIRE.length) {
                            setAnswers(updated)
                            setQStep(qStep + 1)
                          } else {
                            onCheckIn?.(updated.join(' | '))
                            setAnswers([])
                            setQStep(0)
                            onClose()
                          }
                        }}
                        className={`rounded-full border px-3.5 py-1.5 text-xs transition ${
                          opt === 'Prefer not to say'
                            ? 'border-white/10 bg-transparent text-white/45 hover:text-white/80'
                            : 'border-white/10 bg-white/[0.04] text-white/85 hover:border-[#A78BFA]/50 hover:bg-[#7C5CFF]/20 hover:text-white'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => {
                    onVirtualHug?.()
                    onClose()
                  }}
                  className="flex w-full items-center justify-center gap-2.5 rounded-2xl border border-[#A78BFA]/25 bg-[#7C5CFF]/15 px-5 py-4 text-sm text-white transition hover:bg-[#7C5CFF]/25"
                >
                  <Heart className="h-4 w-4 text-[#B79CFF]" />
                  <span>Send me a Virtual Hug</span>
                </button>
              </div>
            )}

            {tab === 'journal' && (
              <div className="mt-6 space-y-4">
                <form onSubmit={saveEntry} className="space-y-3">
                  <textarea
                    rows={4}
                    value={journalText}
                    onChange={(e) => setJournalText(e.target.value)}
                    placeholder="Write privately — kept only in your browser on this device..."
                    className="w-full resize-none rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-xs leading-relaxed text-white placeholder:text-white/30 focus:border-violetSoft/40 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!journalText.trim()}
                    className="w-full rounded-full bg-white py-2.5 text-xs font-medium text-[#05070D] transition hover:opacity-90 disabled:opacity-40"
                  >
                    Save Private Entry
                  </button>
                </form>

                <div className="space-y-2.5 pt-2">
                  {entries.length === 0 ? (
                    <p className="text-center text-xs font-light text-white/35">No journal entries yet.</p>
                  ) : (
                    entries.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4"
                      >
                        <div className="mb-1.5 flex items-center justify-between text-[10px] text-white/40">
                          <span>{entry.date}</span>
                          <button
                            onClick={() => setEntries((prev) => prev.filter((x) => x.id !== entry.id))}
                            className="hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="whitespace-pre-wrap text-xs font-light leading-relaxed text-white/80">
                          {entry.text}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {tab === 'music' && (
              <div className="mt-6 space-y-3">
                <p className="text-xs font-light text-white/55">
                  Calming picks matched to your <span className="text-white">{meta.label.toLowerCase()}</span> mood:
                </p>
                {tracks.map((tr) => (
                  <button
                    key={tr.title}
                    onClick={() => {
                      onSendPrompt?.(`Tell me something soothing while I listen to "${tr.title}" by ${tr.artist}.`)
                      onClose()
                    }}
                    className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-left transition hover:border-violetSoft/35 hover:bg-violetGlow/10"
                  >
                    <div>
                      <p className="text-sm font-medium text-white">{tr.title}</p>
                      <p className="mt-0.5 text-xs font-light text-white/50">{tr.artist} · {tr.mood}</p>
                    </div>
                    <Music className="h-4 w-4 text-violetSoft" />
                  </button>
                ))}
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
