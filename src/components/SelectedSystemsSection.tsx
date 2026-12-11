import { useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { ArrowUpRight, Minus, Plus } from 'lucide-react';
import { SELECTED_SYSTEMS, type SystemProject } from '../data/portfolioData';
import { getNextExpandedProject } from '../utils/opticsMath';
import { SystemSchematicSvg } from './SystemSchematicSvg';

interface SelectedSystemsSectionProps {
  onHoverProject: (projectId: string | null) => void;
}

const EASE_WEIGHTED: [number, number, number, number] = [0.16, 1, 0.3, 1];

function MagneticPreviewCard({
  project,
  x,
  y,
}: {
  project: SystemProject;
  x: ReturnType<typeof useSpring>;
  y: ReturnType<typeof useSpring>;
}) {
  return (
    <motion.div
      style={{ x, y }}
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.22, ease: EASE_WEIGHTED }}
      className="pointer-events-none fixed top-0 left-0 z-30 hidden w-[320px] border border-[#2E2E36] bg-[#0D0D10]/95 p-4 shadow-[0_24px_64px_rgba(0,0,0,0.75)] lg:block"
      aria-hidden="true"
    >
      <div className="mb-3 flex items-center justify-between border-b border-[#222226] pb-2">
        <div className="tabular-mono flex items-center gap-2 text-[11px] tracking-[0.06em]">
          <span className="text-[#FF4D00]">{project.index}</span>
          <span className="text-[#F4F4F5]">{project.name.toUpperCase()}</span>
        </div>
        <span className="tabular-mono text-[10px] tracking-[0.08em] text-[#71717A]">
          {project.year}
        </span>
      </div>

      {/* Live mini node-topology preview */}
      <svg viewBox="0 0 824 164" className="h-[72px] w-full bg-[#08080A]">
        {project.schematic.edges.map((edge, idx) => {
          const from = project.schematic.nodes.find((n) => n.id === edge.from);
          const to = project.schematic.nodes.find((n) => n.id === edge.to);
          if (!from || !to) return null;
          return (
            <line
              key={idx}
              x1={from.x + 68}
              y1={from.y}
              x2={to.x + 68}
              y2={to.y}
              stroke={edge.dashed ? '#FF4D00' : '#52525B'}
              strokeWidth="4"
              strokeDasharray={edge.dashed ? '10 8' : undefined}
            />
          );
        })}
        {project.schematic.nodes.map((node) => (
          <rect
            key={node.id}
            x={node.x}
            y={node.y - 24}
            width="136"
            height="48"
            fill={node.accent ? '#FF4D00' : '#18181D'}
            stroke={node.accent ? '#FF4D00' : '#52525B'}
            strokeWidth="4"
          />
        ))}
      </svg>

      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="tabular-mono text-[11px] text-[#FF4D00]">{project.topologyTag}</span>
        <span className="tabular-mono text-[10px] text-[#71717A]">CLICK TO EXPAND</span>
      </div>
      <div className="tabular-mono mt-1.5 text-[11px] text-[#A1A1AA]">
        {project.tags.join(' · ')}
      </div>
    </motion.div>
  );
}

export function SelectedSystemsSection({ onHoverProject }: SelectedSystemsSectionProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const headerParallaxY = useTransform(scrollYProgress, [0, 1], [28, -28]);

  const rawCardX = useMotionValue(-400);
  const rawCardY = useMotionValue(-400);
  const cardX = useSpring(rawCardX, { stiffness: 260, damping: 26, mass: 0.6 });
  const cardY = useSpring(rawCardY, { stiffness: 260, damping: 26, mass: 0.6 });

  const hoveredProject = hoveredId
    ? SELECTED_SYSTEMS.find((p) => p.id === hoveredId) ?? null
    : null;
  const previewProject: SystemProject =
    hoveredProject ??
    SELECTED_SYSTEMS.find((p) => p.id === expandedId) ??
    SELECTED_SYSTEMS[0];

  const updateCardPosition = (clientX: number, clientY: number) => {
    const offsetX = Math.min(window.innerWidth - 344, clientX + 32);
    const offsetY = Math.max(76, Math.min(window.innerHeight - 210, clientY - 76));
    rawCardX.set(offsetX);
    rawCardY.set(offsetY);
  };

  const handleRowEnter = (id: string, e?: React.MouseEvent<HTMLDivElement>) => {
    setHoveredId(id);
    onHoverProject(id);
    if (e) {
      updateCardPosition(e.clientX, e.clientY);
    }
  };

  const handleListLeave = () => {
    setHoveredId(null);
    onHoverProject(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    updateCardPosition(e.clientX, e.clientY);
  };

  return (
    <section
      id="work"
      ref={sectionRef}
      className="relative border-b border-[#222226] bg-transparent"
    >
      <div className="mx-auto max-w-[1380px] px-6 py-24 lg:px-10 lg:py-32">
        {/* Parallax Asymmetric Section Header */}
        <motion.div
          style={{ y: headerParallaxY }}
          className="mb-14 grid grid-cols-1 items-end gap-6 lg:grid-cols-12"
        >
          <div className="lg:col-span-7">
            <div className="tabular-mono mb-3 flex items-center gap-3 text-xs tracking-[0.08em] text-[#A1A1AA]">
              <span className="text-[#FF4D00]">01</span>
              <span>SELECTED SYSTEMS</span>
            </div>
            <h2 className="font-display-tight text-3xl font-semibold text-[#F4F4F5] sm:text-5xl">
              Production architectures &amp; agent pipelines.
            </h2>
          </div>

          <div className="flex flex-col items-start justify-end border-t border-[#222226] pt-4 lg:col-span-5 lg:items-end lg:border-t-0 lg:pt-0">
            <div className="border border-[#222226] bg-[#0A0A0B]/88 px-4 py-2.5 text-left lg:text-right">
              <span className="tabular-mono block text-[11px] tracking-[0.06em] text-[#A1A1AA]">
                3D FIELD COUPLING · ACTIVE SPEC
              </span>
              <div className="mt-1 flex items-center gap-2.5 text-xs text-[#F4F4F5]">
                <span className="tabular-mono text-[#FF4D00]">{previewProject.index}</span>
                <span className="font-medium">{previewProject.name}</span>
                <span aria-hidden="true" className="text-[#3F3F46]">
                  ·
                </span>
                <span className="tabular-mono text-[#D4D4D8]">{previewProject.topologyTag}</span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Left-weighted showcase frame so the right-shifted 3D ferrofluid sculpture breathes dramatically */}
        <div
          onMouseLeave={handleListLeave}
          onPointerMove={handlePointerMove}
          className="relative max-w-[1060px] border-t border-[#222226] bg-[#0A0A0B]/74"
        >
          {/* Column Header Strip */}
          <div className="hidden grid-cols-12 gap-6 border-b border-[#222226] px-4 py-3 text-[11px] tracking-[0.08em] text-[#A1A1AA] lg:grid">
            <div className="tabular-mono col-span-1">IDX</div>
            <div className="tabular-mono col-span-3">SYSTEM</div>
            <div className="tabular-mono col-span-5">SPECIFICATION</div>
            <div className="tabular-mono col-span-2">ARCHITECTURE</div>
            <div className="tabular-mono col-span-1 text-right">INSPECT</div>
          </div>

          <div className="divide-y divide-[#222226] border-b border-[#222226]">
            {SELECTED_SYSTEMS.map((project) => {
              const isExpanded = expandedId === project.id;
              const isHovered = hoveredId === project.id;

              return (
                <div
                  key={project.id}
                  onMouseEnter={(e) => handleRowEnter(project.id, e)}
                  onFocus={() => handleRowEnter(project.id)}
                  className={`transition-colors duration-150 ${
                    isExpanded ? 'bg-[#121214]/95' : 'hover:bg-[#121214]/85'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId((prev) => getNextExpandedProject(prev, project.id))
                    }
                    aria-expanded={isExpanded}
                    aria-controls={`system-panel-${project.id}`}
                    className="grid w-full grid-cols-1 items-start gap-4 px-4 py-7 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#FF4D00] lg:grid-cols-12 lg:items-center lg:gap-6 lg:py-8"
                  >
                    <div className="flex items-center justify-between lg:col-span-1">
                      <span
                        className={`tabular-mono text-sm font-medium transition-colors duration-150 ${
                          isExpanded || isHovered ? 'text-[#FF4D00]' : 'text-[#71717A]'
                        }`}
                      >
                        {project.index}
                      </span>
                      <span className="tabular-mono text-xs text-[#71717A] lg:hidden">
                        {isExpanded ? 'Collapse −' : 'Inspect +'}
                      </span>
                    </div>

                    <div className="lg:col-span-3">
                      <motion.div
                        animate={{ x: isHovered || isExpanded ? 10 : 0 }}
                        transition={{ duration: 0.24, ease: EASE_WEIGHTED }}
                        className="flex flex-col"
                      >
                        <span className="font-display-tight text-xl font-semibold text-[#F4F4F5] sm:text-2xl">
                          {project.name}
                        </span>
                        <span className="tabular-mono mt-1 text-xs text-[#A1A1AA]">
                          {project.tags.join(' · ')}
                        </span>
                      </motion.div>
                    </div>

                    <div className="lg:col-span-5">
                      <p className="text-sm leading-relaxed text-[#D4D4D8] lg:text-[15px]">
                        {project.summary}
                      </p>
                    </div>

                    <div className="lg:col-span-2">
                      <span
                        className={`tabular-mono block text-xs transition-colors duration-150 ${
                          isHovered || isExpanded ? 'text-[#FF4D00]' : 'text-[#A1A1AA]'
                        }`}
                      >
                        {project.topologyTag}
                      </span>
                      <span className="tabular-mono mt-0.5 block text-[11px] text-[#71717A]">
                        {project.year}
                      </span>
                    </div>

                    <div className="hidden justify-end lg:col-span-1 lg:flex">
                      <span
                        className={`inline-flex h-9 w-9 items-center justify-center border transition-colors duration-150 ${
                          isExpanded
                            ? 'border-[#FF4D00] bg-[#FF4D00] text-[#0A0A0B]'
                            : isHovered
                              ? 'border-[#FF4D00] text-[#FF4D00]'
                              : 'border-[#2A2A30] text-[#A1A1AA]'
                        }`}
                        aria-hidden="true"
                      >
                        {isExpanded ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                      </span>
                    </div>
                  </button>

                  {/* Inline Architectural Dossier Accordion */}
                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        id={`system-panel-${project.id}`}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.34, ease: EASE_WEIGHTED }}
                        className="overflow-hidden border-t border-[#222226]"
                      >
                        <div className="grid grid-cols-1 gap-8 px-5 py-8 lg:grid-cols-12 lg:px-6 lg:py-10">
                          <div className="lg:col-span-7">
                            <SystemSchematicSvg project={project} />
                          </div>

                          <div className="flex flex-col justify-between gap-6 lg:col-span-5">
                            <div>
                              <div className="tabular-mono mb-2 flex items-center justify-between text-[11px] tracking-[0.06em] text-[#71717A]">
                                <span>ARCHITECTURAL BRIEF</span>
                                <span>{project.role}</span>
                              </div>
                              <p className="text-sm leading-relaxed text-[#E4E4E7]">
                                {project.architectureOverview}
                              </p>

                              <div className="mt-6 border-t border-[#222226] pt-5">
                                <span className="tabular-mono block text-[11px] tracking-[0.06em] text-[#71717A]">
                                  DETERMINISTIC INVARIANTS
                                </span>
                                <ul className="mt-3 space-y-2.5 text-sm text-[#D4D4D8]">
                                  {project.invariants.map((item, i) => (
                                    <li key={i} className="flex items-start gap-3">
                                      <span className="tabular-mono mt-0.5 text-xs text-[#FF4D00]">
                                        0{i + 1}
                                      </span>
                                      <span>{item}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#222226] pt-5">
                              <span className="tabular-mono text-xs text-[#A1A1AA]">
                                {project.tags.join(' · ')}
                              </span>
                              <a
                                href={project.repoUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="tabular-mono inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b border-[#F4F4F5]/40 pb-0.5 text-xs tracking-[0.05em] text-[#F4F4F5] transition-colors hover:border-[#FF4D00] hover:text-[#FF4D00] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF4D00]"
                              >
                                <span>VIEW ON GITHUB</span>
                                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </a>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Animated Magnetic Preview Card following cursor while hovering collapsed rows */}
      <AnimatePresence>
        {hoveredProject && expandedId !== hoveredProject.id && (
          <MagneticPreviewCard project={hoveredProject} x={cardX} y={cardY} />
        )}
      </AnimatePresence>
    </section>
  );
}
