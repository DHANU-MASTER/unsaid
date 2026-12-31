import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Loader2, Moon, ShieldCheck, User } from 'lucide-react'

export default function IdentityPage({ onBack, onComplete }) {
  const [nickname, setNickname] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleContinue = async (isAnon = false) => {
    setError('')
    setLoading(true)
    try {
      const chosen = isAnon ? 'Wanderer' : nickname.trim() || 'Wanderer'
      await onComplete(chosen, isAnon || !nickname.trim())
    } catch (err) {
      setError('Could not connect to the Unsaid backend. Make sure the FastAPI server is running on port 8000.')
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-[#070913] px-6 py-16">
      {/* Dedicated cosmic purple mountain backdrop */}
      <div
        className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/nickname-bg.jpg')" }}
      />
      <div
        className="pointer-events-none fixed inset-0 z-[1]"
        style={{
          background:
            'radial-gradient(circle at 50% 28%, rgba(124,92,255,0.18), rgba(7,9,19,0.45) 58%), linear-gradient(180deg, rgba(7,9,19,0.28) 0%, rgba(7,9,19,0.18) 50%, rgba(7,9,19,0.58) 100%)',
        }}
      />

      {/* Subtle ambient violet starfield particles */}
      <div className="pointer-events-none absolute inset-0 z-[2] overflow-hidden">
        {[
          { top: '14%', left: '18%', size: 2, delay: 0 },
          { top: '26%', left: '78%', size: 2.5, delay: 0.8 },
          { top: '42%', left: '12%', size: 1.5, delay: 1.6 },
          { top: '68%', left: '84%', size: 2, delay: 0.4 },
          { top: '76%', left: '22%', size: 2.5, delay: 1.2 },
          { top: '20%', left: '62%', size: 1.5, delay: 2.0 },
        ].map((p, i) => (
          <motion.span
            key={i}
            animate={{ opacity: [0.2, 0.85, 0.2], scale: [1, 1.4, 1] }}
            transition={{ duration: 4.5 + i * 0.4, repeat: Infinity, delay: p.delay }}
            className="absolute rounded-full bg-[#C4B5FD]"
            style={{ top: p.top, left: p.left, width: p.size, height: p.size, boxShadow: '0 0 10px rgba(167,139,250,0.9)' }}
          />
        ))}
      </div>

      <button
        onClick={onBack}
        className="fixed top-6 left-6 z-20 inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm text-white/70 transition hover:text-white md:left-10"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back</span>
      </button>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 flex w-full max-w-md flex-col items-center text-center"
      >
        {/* Glowing Unsaid Orb Emblem */}
        <motion.div
          animate={{ scale: [1, 1.04, 1] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          className="mb-8 flex h-36 w-36 flex-col items-center justify-center rounded-full border-2 border-[#A78BFA]/70 bg-[#0E1226]/85 shadow-[0_0_55px_rgba(124,92,255,0.48),inset_0_0_30px_rgba(167,139,250,0.18)]"
        >
          <Moon className="mb-2 h-6 w-6 fill-[#B79CFF] text-[#B79CFF]" />
          <span className="font-display text-2xl tracking-wide text-white">Unsaid</span>
        </motion.div>

        <h1 className="font-display text-4xl font-normal text-white md:text-5xl">
          Choose a Nickname
        </h1>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/60">
          A nickname, a single word, or nothing at all. This room forgets everything you wish it to.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleContinue(false)
          }}
          className="mt-8 w-full space-y-4"
        >
          <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-[#12162A]/85 px-4 py-3.5 focus-within:border-[#A78BFA]/70 focus-within:shadow-[0_0_24px_rgba(124,92,255,0.22)]">
            <User className="h-4 w-4 shrink-0 text-white/45" />
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={32}
              placeholder="e.g. Nova, Atlas, Quiet Soul..."
              autoFocus
              className="w-full bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none"
            />
          </div>

          {error && (
            <p className="text-xs text-rose-300/95">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#8B6CFF] to-[#A78BFA] px-6 py-4 text-sm font-medium text-white shadow-[0_0_36px_rgba(124,92,255,0.45)] transition hover:scale-[1.01] disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Preparing your room...</span>
              </>
            ) : (
              <>
                <span>{nickname.trim() ? `Continue as ${nickname.trim()}` : 'Continue Anonymously'}</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        {/* Privacy Notice Card */}
        <div className="mt-5 flex w-full items-start gap-3 rounded-2xl border border-white/10 bg-[#101428]/80 px-4 py-3.5 text-left">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#A78BFA]" />
          <div>
            <p className="text-xs font-semibold text-white">Your Privacy Matters</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-white/55">
              No account required. Your conversations are encrypted and stay completely private.
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
