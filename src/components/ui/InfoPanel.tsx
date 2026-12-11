import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Github,
  Linkedin,
  Mail,
  Sparkles,
} from 'lucide-react';
import { SKILLS, type SkillStarData } from '../../data/data';
import type { SelectedBody } from '../universe/universeTypes';

interface InfoPanelProps {
  selectedBody: SelectedBody | null;
  copiedValue: string | null;
  onCopy: (text: string) => void;
  onBackToGalaxy: () => void;
  onJumpToSkill: (skill: SkillStarData) => void;
}

export function InfoPanel({
  selectedBody,
  copiedValue,
  onCopy,
  onBackToGalaxy,
  onJumpToSkill,
}: InfoPanelProps) {
  return (
    <AnimatePresence>
      {selectedBody && (
        <motion.aside
          key={selectedBody.data.id}
          data-testid="info-panel"
          initial={{ x: '105%', opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '105%', opacity: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="glass-panel universe-scroll fixed top-16 right-4 bottom-4 z-30 flex w-[calc(100vw-2rem)] max-w-md flex-col justify-between overflow-y-auto p-6 sm:top-20 sm:right-6 sm:bottom-6"
        >
          <div>
            {/* Category Badge */}
            <div className="flex items-center justify-between gap-2">
              <span className="tabular-mono inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-[#FF4D00]">
                <Sparkles className="h-3 w-3" />
                {selectedBody.kind === 'project' && '01 · PROJECT PLANET'}
                {selectedBody.kind === 'skill' && '02 · SKILL CONSTELLATION'}
                {selectedBody.kind === 'about' && '03 · ORIGIN PLANET'}
                {selectedBody.kind === 'hobby' && '03 · ORBITING MOON'}
                {selectedBody.kind === 'contact' && '04 · TELEMETRY BEACON'}
              </span>
              <span className="tabular-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
                ESC
              </span>
            </div>

            {/* Title & Tagline */}
            <h2 className="font-display-tight mt-3 text-3xl font-semibold text-[#F4F4F5]">
              {selectedBody.data.name}
            </h2>
            <p className="mt-1.5 text-sm text-[#A1A1AA]">
              {selectedBody.kind === 'skill'
                ? `${selectedBody.data.category} · ${selectedBody.data.level}`
                : selectedBody.data.tagline}
            </p>

            <div className="my-5 h-px w-full bg-white/10" />

            {/* PROJECT PANEL CONTENT */}
            {selectedBody.kind === 'project' && (
              <div className="space-y-5">
                <div>
                  <p className="tabular-mono text-[10px] uppercase tracking-[0.18em] text-[#71717A]">
                    ROLE
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#F4F4F5]">{selectedBody.data.role}</p>
                </div>

                <div>
                  <p className="tabular-mono text-[10px] uppercase tracking-[0.18em] text-[#71717A]">
                    OVERVIEW
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#D4D4D8]">
                    {selectedBody.data.description}
                  </p>
                </div>

                <div>
                  <p className="tabular-mono text-[10px] uppercase tracking-[0.18em] text-[#71717A]">
                    TECH STACK
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedBody.data.tech.map((chip) => (
                      <span
                        key={chip}
                        className="tabular-mono border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] text-[#E4E4E7]"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-1">
                  <a
                    href={selectedBody.data.github}
                    target="_blank"
                    rel="noreferrer"
                    className="tabular-mono inline-flex items-center gap-2 border border-[#FF4D00] bg-[#FF4D00] px-4 py-2 text-xs font-medium uppercase tracking-[0.12em] text-[#050507] transition hover:bg-[#ff6624]"
                  >
                    <Github className="h-3.5 w-3.5" />
                    GitHub
                  </a>
                  {selectedBody.data.demo ? (
                    <a
                      href={selectedBody.data.demo}
                      target="_blank"
                      rel="noreferrer"
                      className="tabular-mono inline-flex items-center gap-2 border border-white/20 px-4 py-2 text-xs uppercase tracking-[0.12em] text-[#F4F4F5] transition hover:border-[#FF4D00] hover:text-[#FF4D00]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Live Demo
                    </a>
                  ) : (
                    <span className="tabular-mono inline-flex items-center gap-2 border border-white/10 px-4 py-2 text-xs uppercase tracking-[0.12em] text-[#71717A]">
                      Demo Link Ready in data.js
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* SKILL PANEL CONTENT */}
            {selectedBody.kind === 'skill' && (
              <div className="space-y-5">
                <div>
                  <p className="tabular-mono text-[10px] uppercase tracking-[0.18em] text-[#71717A]">
                    CAPABILITY
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#D4D4D8]">
                    {selectedBody.data.description}
                  </p>
                </div>

                <div>
                  <p className="tabular-mono text-[10px] uppercase tracking-[0.18em] text-[#71717A]">
                    CONNECTED CONSTELLATION STARS
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedBody.data.connections.map((connId) => {
                      const targetSkill = SKILLS.find((s) => s.id === connId);
                      if (!targetSkill) return null;
                      return (
                        <button
                          key={connId}
                          type="button"
                          onClick={() => onJumpToSkill(targetSkill)}
                          className="tabular-mono cursor-pointer border border-[#FF4D00]/45 bg-[#FF4D00]/10 px-2.5 py-1 text-[11px] text-[#F4F4F5] transition hover:border-[#FF4D00] hover:bg-[#FF4D00]/25"
                        >
                          {targetSkill.name} ↗
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="tabular-mono text-[10px] uppercase tracking-[0.18em] text-[#71717A]">
                    APPLIED IN PROJECTS
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedBody.data.projects.map((proj) => (
                      <span
                        key={proj}
                        className="tabular-mono border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] text-[#D4D4D8]"
                      >
                        {proj}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ABOUT PLANET CONTENT */}
            {selectedBody.kind === 'about' && (
              <div className="space-y-5">
                <div>
                  <p className="tabular-mono text-[10px] uppercase tracking-[0.18em] text-[#71717A]">
                    STATUS
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#FF4D00]">
                    {selectedBody.data.role}
                  </p>
                </div>

                <div>
                  <p className="tabular-mono text-[10px] uppercase tracking-[0.18em] text-[#71717A]">
                    STORY
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#D4D4D8]">
                    {selectedBody.data.description}
                  </p>
                </div>

                <div>
                  <p className="tabular-mono text-[10px] uppercase tracking-[0.18em] text-[#71717A]">
                    CURRENT GOALS
                  </p>
                  <ul className="mt-2 space-y-2">
                    {selectedBody.data.goals.map((goal) => (
                      <li
                        key={goal}
                        className="flex items-start gap-2 text-sm leading-snug text-[#D4D4D8]"
                      >
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#FF4D00]" />
                        <span>{goal}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="tabular-mono text-[10px] uppercase tracking-[0.18em] text-[#71717A]">
                    CORE DOMAINS
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedBody.data.tech.map((t) => (
                      <span
                        key={t}
                        className="tabular-mono border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] text-[#E4E4E7]"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* HOBBY MOON CONTENT */}
            {selectedBody.kind === 'hobby' && (
              <div className="space-y-5">
                <div>
                  <p className="tabular-mono text-[10px] uppercase tracking-[0.18em] text-[#71717A]">
                    OFF-KEYBOARD ORBIT
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#D4D4D8]">
                    {selectedBody.data.description}
                  </p>
                </div>
                <div>
                  <p className="tabular-mono text-[10px] uppercase tracking-[0.18em] text-[#71717A]">
                    HIGHLIGHTS
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedBody.data.highlights.map((item) => (
                      <span
                        key={item}
                        className="tabular-mono border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] text-[#E4E4E7]"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* CONTACT BEACON CONTENT */}
            {selectedBody.kind === 'contact' && (
              <div className="space-y-4">
                <p className="text-sm leading-relaxed text-[#D4D4D8]">
                  {selectedBody.data.description}
                </p>

                <div className="space-y-2.5 pt-1">
                  {selectedBody.data.channels.map((ch) => {
                    const isCopied = copiedValue === ch.value;
                    return (
                      <div
                        key={ch.id}
                        className="flex items-center justify-between gap-2 border border-white/12 bg-white/[0.03] p-3"
                      >
                        <div className="min-w-0">
                          <p className="tabular-mono text-[10px] uppercase tracking-[0.18em] text-[#FF4D00]">
                            {ch.label}
                          </p>
                          <a
                            href={ch.href}
                            target={ch.copyable ? undefined : '_blank'}
                            rel={ch.copyable ? undefined : 'noreferrer'}
                            className="tabular-mono mt-0.5 block truncate text-xs text-[#F4F4F5] hover:text-[#FF4D00]"
                          >
                            {ch.value}
                          </a>
                        </div>

                        {ch.copyable ? (
                          <button
                            type="button"
                            onClick={() => onCopy(ch.value)}
                            className="tabular-mono inline-flex shrink-0 cursor-pointer items-center gap-1 border border-white/15 px-2.5 py-1.5 text-[10px] uppercase tracking-[0.14em] text-[#F4F4F5] transition hover:border-[#FF4D00] hover:text-[#FF4D00]"
                          >
                            {isCopied ? (
                              <>
                                <Check className="h-3 w-3 text-[#FF4D00]" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" /> Copy
                              </>
                            )}
                          </button>
                        ) : (
                          <a
                            href={ch.href}
                            target="_blank"
                            rel="noreferrer"
                            className="tabular-mono inline-flex shrink-0 items-center gap-1 border border-white/15 px-2.5 py-1.5 text-[10px] uppercase tracking-[0.14em] text-[#F4F4F5] transition hover:border-[#FF4D00] hover:text-[#FF4D00]"
                          >
                            {ch.id === 'github' ? (
                              <Github className="h-3 w-3" />
                            ) : ch.id === 'linkedin' ? (
                              <Linkedin className="h-3 w-3" />
                            ) : (
                              <Mail className="h-3 w-3" />
                            )}
                            Open
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Back to Galaxy Footer Action */}
          <div className="mt-6 border-t border-white/10 pt-4">
            <button
              type="button"
              data-testid="back-to-galaxy-btn"
              onClick={onBackToGalaxy}
              className="tabular-mono inline-flex w-full cursor-pointer items-center justify-center gap-2 border border-white/18 bg-white/[0.04] px-4 py-2.5 text-xs uppercase tracking-[0.16em] text-[#F4F4F5] transition hover:border-[#FF4D00] hover:bg-[#FF4D00]/15 hover:text-[#FF4D00]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to galaxy
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
