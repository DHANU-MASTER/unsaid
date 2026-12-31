import React from 'react'
import { motion } from 'framer-motion'
import { getEmotionMeta } from '../lib/emotions'

export default function PresenceOrb({ emotion = 'reflective', isThinking = false, isSpeaking = false, size = 'md' }) {
  const meta = getEmotionMeta(emotion)
  const dim = size === 'lg' ? 'h-44 w-44' : size === 'sm' ? 'h-9 w-9' : 'h-16 w-16'

  return (
    <div className={`relative flex items-center justify-center ${dim}`}>
      <motion.div
        animate={{
          scale: isSpeaking ? [1, 1.32, 1.08, 1.24, 1] : isThinking ? [1, 1.2, 1] : [1, 1.1, 1],
          opacity: isSpeaking ? [0.45, 0.85, 0.55] : isThinking ? [0.35, 0.72, 0.35] : [0.28, 0.52, 0.28],
        }}
        transition={{
          duration: isSpeaking ? 1.4 : isThinking ? 1.8 : 4.6,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute inset-0 rounded-full blur-xl"
        style={{ background: meta.color }}
      />
      <motion.div
        animate={{
          scale: isSpeaking ? [1, 1.1, 0.96, 1] : isThinking ? [0.95, 1.06, 0.95] : [0.97, 1.03, 0.97],
        }}
        transition={{
          duration: isSpeaking ? 0.9 : isThinking ? 1.4 : 4.2,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="relative h-full w-full rounded-full border border-white/25"
        style={{
          background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.65) 0%, ${meta.color} 38%, rgba(5,7,13,0.92) 90%)`,
          boxShadow: `0 0 36px ${meta.glow}`,
        }}
      />
    </div>
  )
}
