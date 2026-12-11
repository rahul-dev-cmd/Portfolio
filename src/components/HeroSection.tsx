import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { ArrowDown, Copy } from 'lucide-react';

interface HeroSectionProps {
  onCopyEmail: () => void;
}

const EASE_WEIGHTED: [number, number, number, number] = [0.16, 1, 0.3, 1];

const HEADLINE_LINES = [
  'Building deterministic',
  'systems around non-',
  'deterministic models.',
];

export function HeroSection({ onCopyEmail }: HeroSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  // Distinct scroll-linked parallax velocities over the fixed 3D sculpture
  const headlineY = useTransform(scrollYProgress, [0, 1], [0, -78]);
  const bioY = useTransform(scrollYProgress, [0, 1], [0, -44]);
  const metaY = useTransform(scrollYProgress, [0, 1], [0, -24]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.82], [1, 0.25]);

  return (
    <section
      id="top"
      ref={sectionRef}
      className="relative flex min-h-[calc(100vh-3.5rem)] flex-col justify-between bg-transparent"
    >
      <motion.div
        style={{ opacity: heroOpacity }}
        className="mx-auto flex w-full max-w-[1380px] flex-1 flex-col justify-between px-6 pt-10 pb-8 lg:px-10 lg:pt-14 lg:pb-10"
      >
        {/* Left-Aligned Kinetic Editorial Typography floating over the full-bleed 3D sculpture */}
        <div className="max-w-[780px]">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_WEIGHTED }}
            className="mb-7 inline-flex items-center gap-2.5"
          >
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#FF4D00]" aria-hidden="true" />
            <span className="tabular-mono text-xs tracking-[0.09em] text-[#D4D4D8]">
              AVAILABLE FOR INTERNSHIPS • KOLKATA, IN
            </span>
          </motion.div>

          {/* Masked Line-by-Line Upward Kinetic Headline Reveal */}
          <motion.h1
            style={{ y: headlineY }}
            className="font-display-tight text-[clamp(2.35rem,4.55vw,4.35rem)] leading-[1.02] font-semibold text-[#F4F4F5]"
          >
            {HEADLINE_LINES.map((line, idx) => (
              <span key={line} className="block overflow-hidden pb-1">
                <motion.span
                  initial={{ y: '100%' }}
                  animate={{ y: '0%' }}
                  transition={{
                    duration: 0.78,
                    delay: 0.08 + idx * 0.1,
                    ease: EASE_WEIGHTED,
                  }}
                  className="block"
                >
                  {line}
                </motion.span>
              </span>
            ))}
          </motion.h1>

          {/* Concise Bio with secondary parallax velocity */}
          <motion.p
            style={{ y: bioY }}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.36, ease: EASE_WEIGHTED }}
            className="mt-8 max-w-[50ch] text-base leading-relaxed text-[#D4D4D8] lg:text-[18px]"
          >
            B.Tech AI &amp; Robotics undergrad at IEM Kolkata. Focused on multi-agent
            orchestration, backend architecture, and developer tooling.
          </motion.p>

          {/* Primary Actions */}
          <motion.div
            style={{ y: metaY }}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.46, ease: EASE_WEIGHTED }}
            className="mt-10 flex flex-wrap items-center gap-4"
          >
            <a
              href="#work"
              className="tabular-mono inline-flex h-12 shrink-0 items-center gap-2.5 whitespace-nowrap bg-[#F4F4F5] px-6 text-xs font-medium tracking-[0.06em] text-[#0A0A0B] transition-colors duration-150 hover:bg-[#FF4D00] hover:text-[#0A0A0B] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF4D00]"
            >
              <span>EXPLORE SELECTED SYSTEMS</span>
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={onCopyEmail}
              className="tabular-mono inline-flex h-12 shrink-0 items-center gap-2 whitespace-nowrap border border-[#2A2A30] bg-[#0A0A0B]/75 px-5 text-xs tracking-[0.04em] text-[#F4F4F5] transition-colors duration-150 hover:border-[#FF4D00] hover:text-[#FF4D00] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF4D00]"
            >
              <Copy className="h-3.5 w-3.5 text-[#71717A]" aria-hidden="true" />
              <span>rahuldev7857@gmail.com</span>
            </button>
          </motion.div>
        </div>

        {/* Bottom Open-Canvas Editorial Grounding Strip */}
        <motion.div
          style={{ y: metaY }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, delay: 0.56, ease: EASE_WEIGHTED }}
          className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-[#222226] pt-5 text-xs"
        >
          <div className="tabular-mono flex flex-wrap items-center gap-x-5 gap-y-1 text-[#A1A1AA]">
            <span>IEM Kolkata · Class of 2029</span>
            <span aria-hidden="true" className="text-[#3F3F46]">
              /
            </span>
            <span>Google Buildathon 2026</span>
          </div>

          <div className="tabular-mono flex items-center gap-3 text-[11px] tracking-[0.08em] text-[#A1A1AA]">
            <span>DRAG TO ORBIT</span>
            <span aria-hidden="true" className="text-[#FF4D00]">
              ·
            </span>
            <span>SCROLL TO CHOREOGRAPH</span>
          </div>
        </motion.div>
      </motion.div>
    </section>
  );
}
