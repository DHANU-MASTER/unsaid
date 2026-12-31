import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Check, Sparkles, Camera } from 'lucide-react'
import { EMOTION_KEYS, getEmotionMeta } from '../lib/emotions'

export default function MoodPanel({ isOpen, onClose, moods, activeMood, onCorrectMood }) {
  const [saving, setSaving] = useState(false)
  const effectiveKey = activeMood?.user_corrected_emotion || activeMood?.emotion || 'reflective'
  const meta = getEmotionMeta(effectiveKey)

  const handleSelect = async (key) => {
    if (!activeMood?.id || saving) return
    setSaving(true)
    try {
      await onCorrectMood(activeMood.id, key)
    } finally {
      setSaving(false)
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
              <div>
                <p className="text-[10px] uppercase tracking-[0.28em] text-violetSoft/80">Mood Intelligence</p>
                <h2 className="mt-1 font-display text-3xl font-light text-white">Emotional resonance</h2>
              </div>
              <button
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-white/60 transition hover:border-white/25 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Active detected mood */}
            <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ background: meta.color, boxShadow: `0 0 14px ${meta.color}` }}
                  />
                  <span className="text-lg font-medium text-white">{meta.label}</span>
                </div>
                {activeMood && (
                  <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[10px] uppercase tracking-wider text-white/50">
                    {activeMood.source === 'face_cv' ? (
                      <span className="inline-flex items-center gap-1"><Camera className="h-3 w-3" /> OpenCV</span>
                    ) : activeMood.source === 'user' ? 'Corrected by you' : `${Math.round((activeMood.confidence || 0.5) * 100)}% cue`}
                  </span>
                )}
              </div>

              <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.round((activeMood?.confidence || 0.5) * 100)}%` }}
                  transition={{ duration: 0.7 }}
                  className="h-full rounded-full"
                  style={{ background: meta.color }}
                />
              </div>

              <p className="mt-4 flex items-start gap-2 text-xs font-light leading-relaxed text-white/65">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violetSoft" />
                <span>{meta.suggestion}</span>
              </p>
            </div>

            {/* Correction selector */}
            <div className="mt-8">
              <p className="mb-3 text-xs font-light text-white/50">
                Not quite right? Tell Unsaid what you actually feel:
              </p>
              <div className="flex flex-wrap gap-2">
                {EMOTION_KEYS.map((key) => {
                  const m = getEmotionMeta(key)
                  const selected = effectiveKey === key
                  return (
                    <button
                      key={key}
                      disabled={!activeMood || saving}
                      onClick={() => handleSelect(key)}
                      className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs transition ${
                        selected
                          ? 'border-white/30 bg-white/10 text-white'
                          : 'border-white/10 bg-white/[0.02] text-white/55 hover:border-white/20 hover:text-white/90'
                      } disabled:opacity-40`}
                    >
                      <span className="h-2 w-2 rounded-full" style={{ background: m.color }} />
                      <span>{m.label}</span>
                      {selected && <Check className="h-3 w-3 text-white/80" />}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Timeline */}
            <div className="mt-10">
              <p className="mb-4 text-[10px] uppercase tracking-[0.24em] text-white/40">Recent Shifts</p>
              {moods.length === 0 ? (
                <p className="text-xs font-light text-white/35">
                  As you talk or share a photo, gentle emotional cues will appear here.
                </p>
              ) : (
                <div className="space-y-3">
                  {moods.slice(0, 6).map((item) => {
                    const key = item.user_corrected_emotion || item.emotion
                    const m = getEmotionMeta(key)
                    return (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="h-2 w-2 rounded-full" style={{ background: m.color }} />
                          <div>
                            <p className="text-xs font-medium text-white/90">{m.label}</p>
                            {item.note && (
                              <p className="mt-0.5 line-clamp-1 text-[11px] font-light text-white/45">
                                {item.note}
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="shrink-0 text-[10px] text-white/30">
                          {item.source === 'face_cv' ? 'CV' : item.source === 'user' ? 'Edited' : 'Text'}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
