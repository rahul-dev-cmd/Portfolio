import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { ArrowUp, ArrowUpRight, Check, Copy } from 'lucide-react';
import { CONTACT_LINKS } from '../data/portfolioData';

interface ContactFooterProps {
  copiedId: string | null;
  onCopyValue: (id: string, value: string) => void;
}

export function ContactFooter({ copiedId, onCopyValue }: ContactFooterProps) {
  const footerRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: footerRef,
    offset: ['start end', 'end end'],
  });
  const statementY = useTransform(scrollYProgress, [0, 1], [36, 0]);

  return (
    <footer
      id="contact"
      ref={footerRef}
      className="relative bg-gradient-to-t from-[#08080A] via-[#08080A]/78 to-transparent"
    >
      <div className="mx-auto max-w-[1380px] px-6 pt-24 pb-12 lg:px-10 lg:pt-36 lg:pb-16">
        <div className="tabular-mono mb-4 flex items-center gap-3 text-xs tracking-[0.08em] text-[#A1A1AA]">
          <span className="text-[#FF4D00]">04</span>
          <span>DIRECT CONTACT</span>
        </div>

        {/* Oversized Parallax Editorial Statement */}
        <motion.h2
          style={{ y: statementY }}
          className="font-display-tight max-w-[16ch] text-[clamp(2.75rem,6vw,5.25rem)] leading-[1.0] font-semibold text-[#F4F4F5]"
        >
          Let&apos;s build something reliable.
        </motion.h2>

        {/* Architectural 2x2 Action Ledger */}
        <div className="mt-14 grid grid-cols-1 border-t border-l border-[#222226] md:grid-cols-2">
          {CONTACT_LINKS.map((item) => {
            const isCopied = copiedId === item.id;

            if (item.actionType === 'copy') {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onCopyValue(item.id, item.value)}
                  className="group flex flex-col justify-between gap-6 border-r border-b border-[#222226] bg-[#0A0A0B]/80 p-7 text-left transition-colors duration-150 hover:bg-[#121214]/95 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#FF4D00]"
                >
                  <div className="flex w-full items-center justify-between gap-4">
                    <span className="tabular-mono text-xs tracking-[0.08em] text-[#A1A1AA]">
                      {item.label.toUpperCase()}
                    </span>
                    <span className="tabular-mono inline-flex items-center gap-1.5 text-[11px] tracking-[0.05em] text-[#A1A1AA] transition-colors group-hover:text-[#FF4D00]">
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#FF4D00]" aria-hidden="true" />
                          <span className="text-[#FF4D00]">COPIED</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>COPY</span>
                        </>
                      )}
                    </span>
                  </div>

                  <div>
                    <div className="tabular-mono text-lg font-medium break-all text-[#F4F4F5] transition-colors group-hover:text-[#FF4D00] sm:text-xl">
                      {item.value}
                    </div>
                    <div className="mt-1.5 text-xs text-[#A1A1AA]">{item.meta}</div>
                  </div>
                </button>
              );
            }

            return (
              <a
                key={item.id}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between gap-6 border-r border-b border-[#222226] bg-[#0A0A0B]/80 p-7 text-left transition-colors duration-150 hover:bg-[#121214]/95 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#FF4D00]"
              >
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="tabular-mono text-xs tracking-[0.08em] text-[#A1A1AA]">
                    {item.label.toUpperCase()}
                  </span>
                  <ArrowUpRight
                    className="h-4 w-4 text-[#A1A1AA] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#FF4D00]"
                    aria-hidden="true"
                  />
                </div>

                <div>
                  <div className="tabular-mono text-lg font-medium text-[#F4F4F5] transition-colors group-hover:text-[#FF4D00] sm:text-xl">
                    {item.label} ({item.value})
                  </div>
                  <div className="mt-1.5 text-xs text-[#A1A1AA]">{item.meta}</div>
                </div>
              </a>
            );
          })}
        </div>

        {/* Quiet Bottom Colophon */}
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[#222226] pt-6 text-xs text-[#A1A1AA]">
          <div className="tabular-mono flex flex-wrap items-center gap-3">
            <span>© 2026 Rahul Dev</span>
            <span aria-hidden="true" className="text-[#3F3F46]">
              ·
            </span>
            <span>Kolkata, India</span>
          </div>

          <a
            href="#top"
            className="tabular-mono inline-flex items-center gap-1.5 tracking-[0.06em] text-[#D4D4D8] transition-colors hover:text-[#FF4D00] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF4D00]"
          >
            <span>BACK TO TOP</span>
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
