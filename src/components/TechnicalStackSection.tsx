import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { TECHNICAL_STACK } from '../data/portfolioData';

export function TechnicalStackSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const leftColumnY = useTransform(scrollYProgress, [0, 1], [32, -32]);

  return (
    <section
      id="stack"
      ref={sectionRef}
      className="relative border-b border-[#222226] bg-transparent"
    >
      <div className="mx-auto max-w-[1380px] px-6 py-24 lg:px-10 lg:py-32">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Left Parallax Architectural Column (4 cols) */}
          <motion.div style={{ y: leftColumnY }} className="lg:col-span-4">
            <div className="tabular-mono mb-3 flex items-center gap-3 text-xs tracking-[0.08em] text-[#A1A1AA]">
              <span className="text-[#FF4D00]">02</span>
              <span>TECHNICAL STACK</span>
            </div>
            <h2 className="font-display-tight text-3xl font-semibold text-[#F4F4F5] sm:text-5xl">
              Hardware-grade specification sheet.
            </h2>
            <p className="mt-4 max-w-[34ch] text-sm leading-relaxed text-[#D4D4D8]">
              Core runtimes, orchestration frameworks, and languages used to build reliable
              agentic pipelines and developer interfaces.
            </p>
          </motion.div>

          {/* Right Spec Sheet Table layered over isometric wireframe 3D space (8 cols) */}
          <div className="lg:col-span-8">
            <div className="border-t border-[#222226] bg-[#0A0A0B]/74">
              {TECHNICAL_STACK.map((spec) => (
                <div
                  key={spec.index}
                  className="grid grid-cols-1 gap-4 border-b border-[#222226] px-4 py-7 transition-colors duration-150 hover:bg-[#121214]/88 md:grid-cols-12 md:gap-6"
                >
                  <div className="md:col-span-4">
                    <div className="flex items-baseline gap-3">
                      <span className="tabular-mono text-xs text-[#FF4D00]">{spec.index}</span>
                      <h3 className="tabular-mono text-xs font-semibold tracking-[0.08em] text-[#F4F4F5]">
                        {spec.category}
                      </h3>
                    </div>
                    <p className="mt-2 pl-7 text-xs leading-relaxed text-[#A1A1AA]">
                      {spec.focus}
                    </p>
                  </div>

                  <div className="pl-7 md:col-span-8 md:pl-0">
                    <div className="grid grid-cols-1 gap-y-2 sm:grid-cols-2 sm:gap-x-8">
                      {spec.items.map((item) => (
                        <div
                          key={item}
                          className="flex items-center justify-between border-b border-[#222226]/75 py-1.5 text-sm text-[#F4F4F5] last:border-b-0 sm:border-b"
                        >
                          <span>{item}</span>
                          <span
                            className="tabular-mono text-[11px] text-[#52525B]"
                            aria-hidden="true"
                          >
                            —
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
