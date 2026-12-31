export const EMOTIONS = {
  calm: {
    label: 'Calm',
    color: '#67E8F9',
    glow: 'rgba(103, 232, 249, 0.22)',
    bgTint: 'radial-gradient(circle at 50% 20%, rgba(103, 232, 249, 0.10), transparent 58%)',
    suggestion: 'Stay with this stillness for a moment. Notice what feels light in your body right now.',
  },
  hopeful: {
    label: 'Hopeful',
    color: '#A78BFA',
    glow: 'rgba(167, 139, 250, 0.26)',
    bgTint: 'radial-gradient(circle at 50% 20%, rgba(167, 139, 250, 0.14), transparent 58%)',
    suggestion: 'Hold onto that small spark gently — you do not need to force it into a plan tonight.',
  },
  reflective: {
    label: 'Reflective',
    color: '#818CF8',
    glow: 'rgba(129, 140, 248, 0.22)',
    bgTint: 'radial-gradient(circle at 50% 20%, rgba(129, 140, 248, 0.11), transparent 58%)',
    suggestion: 'Unfinished thoughts are allowed here. Write what comes first without editing yourself.',
  },
  melancholy: {
    label: 'Melancholy',
    color: '#60A5FA',
    glow: 'rgba(96, 165, 250, 0.20)',
    bgTint: 'radial-gradient(circle at 50% 20%, rgba(59, 130, 246, 0.12), transparent 60%)',
    suggestion: 'Be soft with yourself tonight. Quiet sadness does not ask to be fixed immediately.',
  },
  anxious: {
    label: 'Anxious',
    color: '#C084FC',
    glow: 'rgba(192, 132, 252, 0.22)',
    bgTint: 'radial-gradient(circle at 50% 20%, rgba(192, 132, 252, 0.11), transparent 58%)',
    suggestion: 'Try one slow breath: inhale for 4, hold for 4, exhale for 6. Let the noise settle.',
  },
  overwhelmed: {
    label: 'Overwhelmed',
    color: '#F472B6',
    glow: 'rgba(244, 114, 182, 0.16)',
    bgTint: 'radial-gradient(circle at 50% 20%, rgba(244, 114, 182, 0.08), transparent 58%)',
    suggestion: 'You only need to carry one sentence at a time. We can leave everything else outside.',
  },
  frustrated: {
    label: 'Frustrated',
    color: '#FB923C',
    glow: 'rgba(251, 146, 60, 0.16)',
    bgTint: 'radial-gradient(circle at 50% 20%, rgba(251, 146, 60, 0.08), transparent 58%)',
    suggestion: 'Let it out without polishing it. Feeling worn thin makes complete sense.',
  },
}

export const EMOTION_KEYS = Object.keys(EMOTIONS)

export function getEmotionMeta(key) {
  return EMOTIONS[key] || EMOTIONS.reflective
}
