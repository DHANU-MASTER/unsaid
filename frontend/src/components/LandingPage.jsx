import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowRight, ChevronDown, Moon, Headphones, Heart, Sparkles, Infinity as InfinityIcon, X, ShieldCheck } from 'lucide-react'

const FEATURES = [
  { icon: Headphones, title: 'Always Listening', desc: 'Without Judgment' },
  { icon: Heart, title: 'Emotional Comfort', desc: 'When You Need It' },
  { icon: Sparkles, title: 'Guidance & Clarity', desc: "When You're Overwhelmed" },
  { icon: InfinityIcon, title: 'A Safe & Private Space', desc: 'Just for You' },
]

const STARS = [
  { top: '10%', left: '12%', s: 2, d: 0 },
  { top: '22%', left: '38%', s: 1.5, d: 0.7 },
  { top: '16%', left: '68%', s: 2.5, d: 1.2 },
  { top: '34%', left: '88%', s: 1.5, d: 0.4 },
  { top: '58%', left: '6%', s: 2, d: 1.6 },
  { top: '72%', left: '46%', s: 1.5, d: 0.9 },
]

export default function LandingPage({ onEnter }) {
  const [infoModal, setInfoModal] = useState(null) // 'about' | 'features' | 'privacy' | null

  return (
    <div className="relative flex min-h-screen w-full flex-col justify-between overflow-x-hidden bg-[#060814] text-white">
      {/* Full-bleed exact moonlit sanctuary artwork */}
      <div
        className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/unsaid-sanctuary.jpg')" }}
      />
      <div
        className="pointer-events-none fixed inset-0 z-[1]"
        style={{
          background:
            'linear-gradient(90deg, rgba(6,8,20,0.86) 0%, rgba(6,8,20,0.52) 38%, rgba(6,8,20,0.08) 70%, rgba(6,8,20,0.28) 100%), linear-gradient(180deg, rgba(6,8,20,0.42) 0%, rgba(6,8,20,0.05) 45%, rgba(6,8,20,0.82) 100%)',
        }}
      />

      {/* Animated floating stars */}
      <div className="pointer-events-none fixed inset-0 z-[2] overflow-hidden">
        {STARS.map((st, i) => (
          <motion.span
            key={i}
            animate={{ opacity: [0.25, 0.95, 0.25], y: [0, -6, 0] }}
            transition={{ duration: 4.5 + i * 0.6, repeat: Infinity, delay: st.d }}
            className="absolute rounded-full bg-[#DDD6FE]"
            style={{ top: st.top, left: st.left, width: st.s, height: st.s, boxShadow: '0 0 10px rgba(196,181,253,0.9)' }}
          />
        ))}
      </div>

      {/* Header */}
      <header className="relative z-20 mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-6 md:px-12">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#A78BFA]/40 bg-[#7C5CFF]/20 shadow-[0_0_20px_rgba(124,92,255,0.35)]">
            <Moon className="h-4 w-4 fill-[#C4B5FD] text-[#C4B5FD]" />
          </div>
          <span className="font-display text-2xl font-medium tracking-wide text-white">Unsaid</span>
        </div>

        <nav className="hidden items-center gap-8 text-sm text-white/75 md:flex">
          <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="transition hover:text-white">Home</button>
          <button onClick={() => setInfoModal('about')} className="transition hover:text-white">About</button>
          <button onClick={() => setInfoModal('features')} className="transition hover:text-white">Features</button>
          <button onClick={() => setInfoModal('privacy')} className="transition hover:text-white">Privacy</button>
        </nav>

        <button
          onClick={onEnter}
          className="rounded-full bg-gradient-to-r from-[#7C5CFF] to-[#A78BFA] px-5 py-2 text-xs font-medium text-white shadow-[0_0_30px_rgba(124,92,255,0.45)] transition hover:scale-[1.03] sm:px-6 sm:py-2.5 sm:text-sm"
        >
          Get Started
        </button>
      </header>

      {/* Compact mobile nav links */}
      <div className="relative z-20 flex items-center justify-center gap-6 px-6 pb-2 text-xs text-white/75 md:hidden">
        <button onClick={() => setInfoModal('about')} className="hover:text-white">About</button>
        <button onClick={() => setInfoModal('features')} className="hover:text-white">Features</button>
        <button onClick={() => setInfoModal('privacy')} className="hover:text-white">Privacy</button>
      </div>

      {/* Split 2-Column Hero */}
      <main id="home" className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-center gap-10 px-6 py-6 md:px-12 lg:grid-cols-12">
        {/* Left: Headline & CTA */}
        <div className="lg:col-span-6">
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#A78BFA]/30 bg-[#7C5CFF]/10 px-3.5 py-1 text-[11px] font-medium uppercase tracking-[0.26em] text-[#C4B5FD]"
          >
            A private digital sanctuary
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.1 }}
            className="font-display text-5xl font-normal leading-[1.05] text-white sm:text-6xl xl:text-7xl"
          >
            A safe space for your{' '}
            <span className="italic text-[#B79CFF]">thoughts</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.22 }}
            className="mt-5 max-w-lg text-base leading-relaxed text-white/75 md:text-lg"
          >
            An AI companion — not a human therapist, but a quiet, judgment-free space whenever you need to be heard.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.35 }}
            className="mt-8 flex flex-wrap items-center gap-5"
          >
            <button
              onClick={onEnter}
              className="group inline-flex items-center gap-2.5 rounded-full bg-gradient-to-r from-[#8B6CFF] to-[#A78BFA] px-8 py-3.5 text-sm font-medium text-white shadow-[0_0_40px_rgba(124,92,255,0.5)] transition hover:scale-[1.03]"
            >
              <span>Get Started</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </button>

            <button
              onClick={() => setInfoModal('about')}
              className="inline-flex items-center gap-1.5 text-sm text-white/75 transition hover:text-white"
            >
              <span>Learn More</span>
              <ChevronDown className="h-4 w-4" />
            </button>
          </motion.div>
        </div>

      {/* Right side left open so the full-bleed moonlit landscape shines through cleanly */}
        <div className="hidden lg:col-span-6 lg:block" />
      </main>

      {/* Bottom 4-Column Feature Strip */}
      <section id="features" className="relative z-10 mx-auto w-full max-w-7xl px-6 pt-4 pb-12 md:px-12">
        <div className="grid grid-cols-1 gap-6 border-t border-white/10 pt-7 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => {
            const Icon = f.icon
            return (
              <div key={f.title} className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#8B6CFF]/35 bg-[#7C5CFF]/15 text-[#C4B5FD]">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">{f.title}</p>
                  <p className="text-xs text-white/55">{f.desc}</p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Glassmorphic Info Modal for About / Features / Privacy */}
      <AnimatePresence>
        {infoModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setInfoModal(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#060814]/80 px-6 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-panel relative w-full max-w-lg rounded-3xl p-8 text-white"
            >
              <button
                onClick={() => setInfoModal(null)}
                className="absolute top-5 right-5 flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-white/60 transition hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              {infoModal === 'about' && (
                <>
                  <p className="text-[11px] uppercase tracking-[0.26em] text-[#B79CFF]">About Unsaid</p>
                  <h2 className="mt-2 font-display text-3xl font-normal">A stranger can sometimes heal what familiar people cannot.</h2>
                  <p className="mt-4 text-sm leading-relaxed text-white/70">
                    Unsaid is a quiet, anonymous AI companion designed for the thoughts you keep to yourself. Choose a nickname, pick a conversation mode, and speak freely without expectation or judgment.
                  </p>
                </>
              )}

              {infoModal === 'features' && (
                <>
                  <p className="text-[11px] uppercase tracking-[0.26em] text-[#B79CFF]">Capabilities</p>
                  <h2 className="mt-2 font-display text-3xl font-normal">Built for quiet emotional clarity</h2>
                  <ul className="mt-4 space-y-2 text-sm text-white/75">
                    <li>• Listening, Comfort, Advice &amp; Distraction modes</li>
                    <li>• Live voice conversations (STT + TTS) &amp; photo/video sharing</li>
                    <li>• Subtle Mood Intelligence with one-click correction</li>
                    <li>• Daily Check-in, private Mood Journal, calming Music &amp; Virtual Hug</li>
                    <li>• Opt-in encrypted AI Memory &amp; Crisis Support guidance</li>
                  </ul>
                </>
              )}

              {infoModal === 'privacy' && (
                <>
                  <div className="mb-3 inline-flex items-center gap-2 text-[#B79CFF]">
                    <ShieldCheck className="h-4 w-4" />
                    <span className="text-[11px] uppercase tracking-[0.26em]">Privacy &amp; Security</span>
                  </div>
                  <h2 className="font-display text-3xl font-normal">Your conversations stay yours.</h2>
                  <ul className="mt-4 space-y-2 text-sm text-white/75">
                    <li>• Anonymous nickname access — no email or phone required</li>
                    <li>• Fernet encryption at rest on messages, moods &amp; saved memories</li>
                    <li>• SHA-256 hashed session tokens &amp; authenticated file uploads</li>
                    <li>• Explicit opt-in for mood detection, camera, mic &amp; memory</li>
                    <li>• One-click chat clearing &amp; permanent data erasure</li>
                  </ul>
                </>
              )}

              <button
                onClick={() => {
                  setInfoModal(null)
                  onEnter()
                }}
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#8B6CFF] to-[#A78BFA] px-6 py-2.5 text-sm font-medium text-white shadow-[0_0_24px_rgba(124,92,255,0.4)] transition hover:scale-[1.02]"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
