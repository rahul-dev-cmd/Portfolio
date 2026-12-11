import { AnimatePresence, motion } from 'motion/react';
import { Check } from 'lucide-react';

interface ClipboardToastProps {
  message: string | null;
}

const EASE_WEIGHTED: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function ClipboardToast({ message }: ClipboardToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed right-6 bottom-6 z-50"
    >
      <AnimatePresence>
        {message && (
          <motion.div
            key={message}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.24, ease: EASE_WEIGHTED }}
            className="flex items-center gap-3 border border-[#222226] bg-[#121214] px-4 py-3 text-xs text-[#F4F4F5] shadow-[0_12px_32px_rgba(0,0,0,0.55)]"
          >
            <span className="flex h-4 w-4 shrink-0 items-center justify-center bg-[#FF4D00] text-[#0A0A0B]">
              <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
            </span>
            <span className="tabular-mono tracking-[0.02em]">{message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
