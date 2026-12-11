import { AnimatePresence, motion } from 'motion/react';
import { OWNER } from '../../data/data';

interface IntroOverlayProps {
  visible: boolean;
  phase: 'singularity' | 'burst' | 'reveal' | 'done';
  onSkip: () => void;
}

export function IntroOverlay({ visible, phase, onSkip }: IntroOverlayProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          data-testid="intro-overlay"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.75, ease: [0.22, 1, 0.36, 1] } }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden select-none"
          style={{
            background:
              phase === 'singularity'
                ? '#020203'
                : phase === 'burst'
                  ? 'radial-gradient(circle at center, rgba(255,77,0,0.22) 0%, rgba(5,5,7,0.88) 46%, rgba(5,5,7,0.96) 100%)'
                  : 'radial-gradient(circle at center, rgba(5,5,7,0.25) 0%, rgba(5,5,7,0.68) 100%)',
            transition: 'background 0.9s ease',
          }}
        >
          {/* Singularity Flash */}
          <motion.div
            aria-hidden="true"
            initial={{ scale: 0.12, opacity: 1 }}
            animate={
              phase === 'singularity'
                ? { scale: [0.12, 0.24, 0.16], opacity: 1 }
                : phase === 'burst'
                  ? { scale: 26, opacity: 0 }
                  : { scale: 32, opacity: 0 }
            }
            transition={{
              duration: phase === 'burst' ? 1.05 : 0.7,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="pointer-events-none absolute h-8 w-8 rounded-full"
            style={{
              background:
                'radial-gradient(circle, #FFF8EB 0%, #FFB700 35%, #FF4D00 68%, transparent 100%)',
              boxShadow: '0 0 60px 18px rgba(255, 77, 0, 0.75)',
            }}
          />

          {/* Brand Fade-In while Galaxy Forms */}
          <motion.div
            initial={{ opacity: 0, y: 14, letterSpacing: '0.24em' }}
            animate={
              phase === 'reveal'
                ? { opacity: 1, y: 0, letterSpacing: '0.08em' }
                : { opacity: 0, y: 14, letterSpacing: '0.24em' }
            }
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 px-6 text-center"
          >
            <p className="tabular-mono text-[11px] uppercase tracking-[0.28em] text-[#FF4D00]">
              {OWNER.degree} · {OWNER.university} · {OWNER.graduationYear}
            </p>
            <h1 className="font-display-tight mt-3 text-3xl font-semibold text-[#F4F4F5] sm:text-5xl">
              {OWNER.brand}
            </h1>
            <p className="tabular-mono mt-3 text-xs tracking-[0.18em] text-[#8A8A96]">
              INITIALIZING 3D UNIVERSE NAVIGATION
            </p>
          </motion.div>

          {/* Skip Intro Button */}
          <button
            type="button"
            data-testid="skip-intro-btn"
            onClick={onSkip}
            className="glass-hud tabular-mono fixed right-5 bottom-6 z-20 cursor-pointer px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-[#F4F4F5] transition hover:border-[#FF4D00] hover:text-[#FF4D00] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#FF4D00]"
          >
            Skip Intro ↗
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
