import React, { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import LandingPage from './components/LandingPage'
import IdentityPage from './components/IdentityPage'
import EmotionalSpace from './components/EmotionalSpace'
import { createSession } from './lib/api'

export default function App() {
  const [view, setView] = useState('landing') // 'landing' | 'identity' | 'space'
  const [session, setSession] = useState(null)

  const handleCreateSession = async (nickname, isAnonymous) => {
    const data = await createSession(nickname, isAnonymous)
    setSession(data)
    setView('space')
  }

  return (
    <div className="relative min-h-screen bg-[#05070D] text-[#E6E9F2]">
      <div className="noise-overlay" />
      <AnimatePresence mode="wait">
        {view === 'landing' && (
          <motion.div
            key="landing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
          >
            <LandingPage onEnter={() => setView('identity')} />
          </motion.div>
        )}

        {view === 'identity' && (
          <motion.div
            key="identity"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
          >
            <IdentityPage
              onBack={() => setView('landing')}
              onComplete={handleCreateSession}
            />
          </motion.div>
        )}

        {view === 'space' && session && (
          <motion.div
            key="space"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
          >
            <EmotionalSpace
              session={session}
              onExit={() => {
                setSession(null)
                setView('landing')
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="pointer-events-none fixed bottom-2 left-1/2 z-20 -translate-x-1/2 text-[10px] tracking-[0.22em] text-white/30">
        Built With 💙
      </footer>
    </div>
  )
}
