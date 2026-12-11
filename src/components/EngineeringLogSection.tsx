import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { ENGINEERING_LOG } from '../data/portfolioData';

function renderEventCopy(event: string) {
  const italicizedTerms = ['Forge', 'AutoStream Agent', 'LearnLens AI', 'Roast My Pitch'];
  const pattern = new RegExp(`(${italicizedTerms.join('|')})`, 'g');
  const parts = event.split(pattern);

  return parts.map((part, idx) =>
    italicizedTerms.includes(part) ? (
      <em key={idx} className="font-medium text-[#F4F4F5] italic">
        {part}
      </em>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
}

export function EngineeringLogSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const leftColumnY = useTransform(scrollYProgress, [0, 1], [28, -28]);

  return (
    <section
      id="log"
      ref={sectionRef}
      className="relative border-b border-[#222226] bg-transparent"
    >
      <div className="mx-auto max-w-[1380px] px-6 py-24 lg:px-10 lg:py-32">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Left Parallax Column */}
          <motion.div style={{ y: leftColumnY }} className="lg:col-span-4">
            <div className="tabular-mono mb-3 flex items-center gap-3 text-xs tracking-[0.08em] text-[#A1A1AA]">
              <span className="text-[#FF4D00]">03</span>
              <span>ENGINEERING LOG</span>
            </div>
            <h2 className="font-display-tight text-3xl font-semibold text-[#F4F4F5] sm:text-5xl">
              Chronological ledger.
            </h2>
            <p className="mt-4 max-w-[32ch] text-sm leading-relaxed text-[#D4D4D8]">
              Key shipping milestones, competitions, and academic foundations from 2025 to
              present.
            </p>
          </motion.div>

          {/* Right Two-Column Chronological Ledger */}
          <div className="lg:col-span-8">
            <ol className="divide-y divide-[#222226] border-y border-[#222226] bg-[#0A0A0B]/74">
              {ENGINEERING_LOG.map((entry, idx) => {
                const isLatest = idx === 0;
                return (
                  <li
                    key={entry.date}
                    className="grid grid-cols-1 items-baseline gap-2 px-4 py-5 transition-colors duration-150 hover:bg-[#121214]/88 sm:grid-cols-12 sm:gap-6"
                  >
                    <div className="flex items-center gap-2.5 sm:col-span-3">
                      {isLatest && (
                        <span
                          className="h-1.5 w-1.5 shrink-0 bg-[#FF4D00]"
                          aria-hidden="true"
                        />
                      )}
                      <time
                        dateTime={entry.date.replace('.', '-')}
                        className={`tabular-mono text-sm ${
                          isLatest ? 'font-medium text-[#F4F4F5]' : 'text-[#A1A1AA]'
                        }`}
                      >
                        {entry.date}
                      </time>
                    </div>

                    <p className="text-[15px] leading-relaxed text-[#E4E4E7] sm:col-span-7">
                      {renderEventCopy(entry.event)}
                    </p>

                    <div className="sm:col-span-2 sm:text-right">
                      <span className="tabular-mono text-[11px] tracking-[0.05em] text-[#A1A1AA]">
                        {entry.milestone}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
