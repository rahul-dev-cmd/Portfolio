import { Check, Copy, ExternalLink, Github, Globe, Linkedin, Mail } from 'lucide-react';
import {
  ABOUT_PLANET,
  HOBBIES,
  OWNER,
  PROJECTS,
  SKILLS,
} from '../../data/data';

interface AccessibleListViewProps {
  copiedValue: string | null;
  onCopy: (text: string) => void;
  onClose: () => void;
}

export function AccessibleListView({ copiedValue, onCopy, onClose }: AccessibleListViewProps) {
  const skillCategories = Array.from(new Set(SKILLS.map((s) => s.category)));

  return (
    <div
      data-testid="accessible-list-view"
      role="dialog"
      aria-modal="true"
      aria-label="Plain text portfolio view"
      className="universe-scroll fixed inset-0 z-40 overflow-y-auto bg-[#07070A] text-[#F4F4F5]"
    >
      <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
        {/* Sticky Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <p className="tabular-mono text-[11px] uppercase tracking-[0.2em] text-[#FF4D00]">
              {OWNER.status} · {OWNER.location}
            </p>
            <h1 className="font-display-tight mt-1 text-3xl font-semibold sm:text-4xl">
              {OWNER.brand}
            </h1>
            <p className="tabular-mono mt-1 text-xs text-[#8A8A96]">
              {OWNER.degree} · {OWNER.university} ({OWNER.graduationYear})
            </p>
          </div>

          <button
            type="button"
            data-testid="return-3d-galaxy-btn"
            onClick={onClose}
            className="tabular-mono inline-flex cursor-pointer items-center gap-2 border border-[#FF4D00] bg-[#FF4D00] px-4 py-2.5 text-xs font-medium uppercase tracking-[0.14em] text-[#050507] transition hover:bg-[#ff6521]"
          >
            <Globe className="h-3.5 w-3.5" />
            Return to 3D Galaxy
          </button>
        </header>

        {/* About & Goals */}
        <section aria-labelledby="list-about-heading" className="mt-10">
          <h2
            id="list-about-heading"
            className="tabular-mono text-xs uppercase tracking-[0.2em] text-[#FF4D00]"
          >
            00 / OVERVIEW
          </h2>
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-[#D4D4D8]">
            {ABOUT_PLANET.description}
          </p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-3">
            {ABOUT_PLANET.goals.map((g) => (
              <li
                key={g}
                className="border border-white/10 bg-[#101014] p-3.5 text-xs leading-relaxed text-[#A1A1AA]"
              >
                {g}
              </li>
            ))}
          </ul>
        </section>

        {/* Projects (All 11) */}
        <section aria-labelledby="list-projects-heading" className="mt-12">
          <div className="flex items-baseline justify-between border-b border-white/10 pb-2">
            <h2
              id="list-projects-heading"
              className="tabular-mono text-xs uppercase tracking-[0.2em] text-[#FF4D00]"
            >
              01 / PROJECTS ({PROJECTS.length})
            </h2>
            <span className="tabular-mono text-[11px] text-[#71717A]">
              Editable in src/data/data.js
            </span>
          </div>

          <div className="mt-4 divide-y divide-white/10 border border-white/10 bg-[#0D0D11]">
            {PROJECTS.map((project, idx) => (
              <article key={project.id} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-3">
                    <span className="tabular-mono text-xs text-[#71717A]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <h3 className="font-display-tight text-lg font-semibold text-[#F4F4F5]">
                      {project.name}
                    </h3>
                    <span className="tabular-mono text-[11px] text-[#8A8A96]">{project.role}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <a
                      href={project.github}
                      target="_blank"
                      rel="noreferrer"
                      className="tabular-mono inline-flex items-center gap-1 text-xs text-[#D4D4D8] hover:text-[#FF4D00]"
                    >
                      <Github className="h-3.5 w-3.5" /> GitHub
                    </a>
                    {project.demo && (
                      <a
                        href={project.demo}
                        target="_blank"
                        rel="noreferrer"
                        className="tabular-mono inline-flex items-center gap-1 text-xs text-[#D4D4D8] hover:text-[#FF4D00]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Demo
                      </a>
                    )}
                  </div>
                </div>

                <p className="mt-2 text-sm leading-relaxed text-[#A1A1AA]">{project.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {project.tech.map((t) => (
                    <span
                      key={t}
                      className="tabular-mono border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[11px] text-[#D4D4D8]"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Skills Constellation List */}
        <section aria-labelledby="list-skills-heading" className="mt-12">
          <h2
            id="list-skills-heading"
            className="tabular-mono border-b border-white/10 pb-2 text-xs uppercase tracking-[0.2em] text-[#FF4D00]"
          >
            02 / SKILLS ({SKILLS.length})
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {skillCategories.map((cat) => (
              <div key={cat} className="border border-white/10 bg-[#0D0D11] p-4">
                <h3 className="tabular-mono text-[11px] uppercase tracking-[0.16em] text-[#8A8A96]">
                  {cat}
                </h3>
                <ul className="mt-2.5 space-y-1.5">
                  {SKILLS.filter((s) => s.category === cat).map((skill) => (
                    <li
                      key={skill.id}
                      className="flex items-center justify-between text-sm text-[#F4F4F5]"
                    >
                      <span>{skill.name}</span>
                      <span className="tabular-mono text-[10px] text-[#71717A]">{skill.level}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Hobbies */}
        <section aria-labelledby="list-hobbies-heading" className="mt-12">
          <h2
            id="list-hobbies-heading"
            className="tabular-mono border-b border-white/10 pb-2 text-xs uppercase tracking-[0.2em] text-[#FF4D00]"
          >
            03 / INTERESTS &amp; HOBBIES ({HOBBIES.length})
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {HOBBIES.map((h) => (
              <div key={h.id} className="border border-white/10 bg-[#0D0D11] p-4">
                <h3 className="font-display-tight text-base font-semibold text-[#F4F4F5]">
                  {h.name}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">{h.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Direct Contact */}
        <section aria-labelledby="list-contact-heading" className="mt-12 pb-8">
          <h2
            id="list-contact-heading"
            className="tabular-mono border-b border-white/10 pb-2 text-xs uppercase tracking-[0.2em] text-[#FF4D00]"
          >
            04 / DIRECT CONTACT
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => onCopy(OWNER.email)}
              className="flex cursor-pointer items-center justify-between border border-white/10 bg-[#0D0D11] p-4 text-left transition hover:border-[#FF4D00]"
            >
              <div className="min-w-0">
                <p className="tabular-mono text-[10px] uppercase tracking-[0.16em] text-[#FF4D00]">
                  EMAIL
                </p>
                <p className="tabular-mono mt-1 truncate text-xs text-[#F4F4F5]">{OWNER.email}</p>
              </div>
              {copiedValue === OWNER.email ? (
                <Check className="h-4 w-4 shrink-0 text-[#FF4D00]" />
              ) : (
                <Copy className="h-4 w-4 shrink-0 text-[#71717A]" />
              )}
            </button>

            <a
              href={OWNER.github}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between border border-white/10 bg-[#0D0D11] p-4 transition hover:border-[#FF4D00]"
            >
              <div className="min-w-0">
                <p className="tabular-mono text-[10px] uppercase tracking-[0.16em] text-[#FF4D00]">
                  GITHUB
                </p>
                <p className="tabular-mono mt-1 truncate text-xs text-[#F4F4F5]">
                  {OWNER.githubHandle}
                </p>
              </div>
              <Github className="h-4 w-4 shrink-0 text-[#71717A]" />
            </a>

            <a
              href={OWNER.linkedin}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between border border-white/10 bg-[#0D0D11] p-4 transition hover:border-[#FF4D00]"
            >
              <div className="min-w-0">
                <p className="tabular-mono text-[10px] uppercase tracking-[0.16em] text-[#FF4D00]">
                  LINKEDIN
                </p>
                <p className="tabular-mono mt-1 truncate text-xs text-[#F4F4F5]">
                  {OWNER.linkedinHandle}
                </p>
              </div>
              <Linkedin className="h-4 w-4 shrink-0 text-[#71717A]" />
            </a>
          </div>
          <div className="mt-6 flex items-center justify-between text-xs text-[#71717A]">
            <span className="tabular-mono inline-flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-[#FF4D00]" />
              {OWNER.email}
            </span>
            <span className="tabular-mono">© 2026 {OWNER.name}</span>
          </div>
        </section>
      </div>
    </div>
  );
}
