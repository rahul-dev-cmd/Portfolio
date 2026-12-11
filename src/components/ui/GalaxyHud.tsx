import { useEffect, useState } from 'react';
import {
  Compass,
  List,
  Radio,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  ABOUT_PLANET,
  CONTACT_BEACON,
  HOBBIES,
  OWNER,
  PROJECTS,
  SKILLS,
  SYSTEMS,
  type SystemId,
} from '../../data/data';
import type { HoveredBodyInfo, SelectedBody } from '../universe/universeTypes';

interface GalaxyHudProps {
  activeSystem: SystemId;
  hoveredBody: HoveredBodyInfo | null;
  selectedBody: SelectedBody | null;
  warping: boolean;
  liteMode: boolean;
  soundEnabled: boolean;
  isMobile: boolean;
  onJumpToSystem: (systemId: SystemId) => void;
  onQuickInspect: (body: SelectedBody) => void;
  onToggleListView: () => void;
  onToggleLiteMode: () => void;
  onToggleSound: () => void;
}

const SYSTEM_ORDER: SystemId[] = ['projects', 'skills', 'about', 'contact'];

export function GalaxyHud({
  activeSystem,
  hoveredBody,
  selectedBody,
  warping,
  liteMode,
  soundEnabled,
  isMobile,
  onJumpToSystem,
  onQuickInspect,
  onToggleListView,
  onToggleLiteMode,
  onToggleSound,
}: GalaxyHudProps) {
  const [cursor, setCursor] = useState({ x: 0, y: 0 });
  const [showQuickIndex, setShowQuickIndex] = useState(false);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      setCursor({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  const currentSys = SYSTEMS[activeSystem];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar */}
      <header className="flex items-start justify-between gap-3">
        {/* Top-Left Brand & Active System Readout */}
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => onJumpToSystem('projects')}
            className="glass-hud group flex cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left transition hover:border-[#FF4D00]/70"
          >
            <span className="h-2 w-2 rounded-full bg-[#FF4D00] shadow-[0_0_10px_#FF4D00]" />
            <span className="tabular-mono text-xs font-medium tracking-[0.14em] text-[#F4F4F5]">
              {OWNER.brand.toUpperCase()}
            </span>
          </button>

          <div className="flex items-center gap-2 px-1">
            <span className="tabular-mono text-[10px] uppercase tracking-[0.18em] text-[#FF4D00]">
              SECTOR {currentSys.code}
            </span>
            <span className="tabular-mono text-[10px] text-[#52525B]">/</span>
            <span
              data-testid="active-sector-label"
              className="tabular-mono text-[10px] uppercase tracking-[0.16em] text-[#A1A1AA]"
            >
              {currentSys.name}
            </span>
            {warping && (
              <span className="tabular-mono ml-1 inline-flex items-center gap-1 border border-[#FF4D00]/60 bg-[#FF4D00]/15 px-1.5 py-0.5 text-[9px] uppercase tracking-[0.16em] text-[#FF7A33]">
                <Zap className="h-2.5 w-2.5" /> WARP
              </span>
            )}
          </div>
        </div>

        {/* Top-Right Controls: View as list, Lite mode, Sound */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            data-testid="view-as-list-btn"
            onClick={onToggleListView}
            className="glass-hud tabular-mono inline-flex cursor-pointer items-center gap-1.5 px-3 py-2 text-[11px] uppercase tracking-[0.14em] text-[#F4F4F5] transition hover:border-[#FF4D00] hover:text-[#FF4D00]"
          >
            <List className="h-3.5 w-3.5" />
            <span>View as list</span>
          </button>

          <button
            type="button"
            data-testid="lite-mode-btn"
            aria-pressed={liteMode}
            onClick={onToggleLiteMode}
            className={`glass-hud tabular-mono inline-flex cursor-pointer items-center gap-1.5 px-3 py-2 text-[11px] uppercase tracking-[0.14em] transition ${
              liteMode
                ? 'border-[#FF4D00] text-[#FF4D00]'
                : 'text-[#A1A1AA] hover:border-white/30 hover:text-[#F4F4F5]'
            }`}
            title="Toggle Lite Mode (lower particles & no postprocessing)"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{liteMode ? 'Lite: On' : 'Lite Mode'}</span>
          </button>

          <button
            type="button"
            data-testid="sound-toggle-btn"
            aria-pressed={soundEnabled}
            onClick={onToggleSound}
            className={`glass-hud tabular-mono inline-flex cursor-pointer items-center gap-1.5 px-3 py-2 text-[11px] uppercase tracking-[0.14em] transition ${
              soundEnabled
                ? 'border-[#FF4D00] text-[#FF4D00]'
                : 'text-[#A1A1AA] hover:border-white/30 hover:text-[#F4F4F5]'
            }`}
            title="Toggle ambient space sound"
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{soundEnabled ? 'Audio On' : 'Audio Off'}</span>
          </button>
        </div>
      </header>

      {/* Bottom Row: Flight Hints + Quick Target Index (Left) & Interactive Galactic Minimap (Right) */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left Navigation Hints & Collapsible Target Index */}
        <div className="pointer-events-auto flex max-w-[62vw] flex-col items-start gap-2">
          {showQuickIndex && (
            <div className="glass-panel universe-scroll max-h-48 w-64 overflow-y-auto p-3 sm:w-72">
              <p className="tabular-mono mb-2 text-[10px] uppercase tracking-[0.18em] text-[#FF4D00]">
                {currentSys.name} TARGETS
              </p>
              <div className="flex flex-wrap gap-1.5">
                {activeSystem === 'projects' &&
                  PROJECTS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      data-testid={`quick-body-${p.id}`}
                      onClick={() => {
                        onQuickInspect({ kind: 'project', data: p });
                        setShowQuickIndex(false);
                      }}
                      className="tabular-mono cursor-pointer border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] text-[#E4E4E7] transition hover:border-[#FF4D00] hover:text-[#FF4D00]"
                    >
                      {p.name}
                    </button>
                  ))}
                {activeSystem === 'skills' &&
                  SKILLS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      data-testid={`quick-body-${s.id}`}
                      onClick={() => {
                        onQuickInspect({ kind: 'skill', data: s });
                        setShowQuickIndex(false);
                      }}
                      className="tabular-mono cursor-pointer border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] text-[#E4E4E7] transition hover:border-[#FF4D00] hover:text-[#FF4D00]"
                    >
                      {s.name}
                    </button>
                  ))}
                {activeSystem === 'about' && (
                  <>
                    <button
                      type="button"
                      data-testid="quick-body-about-me"
                      onClick={() => {
                        onQuickInspect({ kind: 'about', data: ABOUT_PLANET });
                        setShowQuickIndex(false);
                      }}
                      className="tabular-mono cursor-pointer border border-[#FF4D00]/45 bg-[#FF4D00]/10 px-2 py-1 text-[10px] text-[#F4F4F5] transition hover:border-[#FF4D00]"
                    >
                      About Rahul
                    </button>
                    {HOBBIES.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        data-testid={`quick-body-${h.id}`}
                        onClick={() => {
                          onQuickInspect({ kind: 'hobby', data: h });
                          setShowQuickIndex(false);
                        }}
                        className="tabular-mono cursor-pointer border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] text-[#E4E4E7] transition hover:border-[#FF4D00] hover:text-[#FF4D00]"
                      >
                        {h.name}
                      </button>
                    ))}
                  </>
                )}
                {activeSystem === 'contact' && (
                  <button
                    type="button"
                    data-testid="quick-body-contact-beacon"
                    onClick={() => {
                      onQuickInspect({ kind: 'contact', data: CONTACT_BEACON });
                      setShowQuickIndex(false);
                    }}
                    className="tabular-mono cursor-pointer border border-[#FF4D00]/50 bg-[#FF4D00]/15 px-2.5 py-1 text-[10px] text-[#F4F4F5] transition hover:border-[#FF4D00]"
                  >
                    Open Contact Beacon
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="sector-targets-btn"
              onClick={() => setShowQuickIndex((v) => !v)}
              className="glass-hud tabular-mono inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] text-[#D4D4D8] transition hover:border-[#FF4D00] hover:text-[#FF4D00]"
            >
              <Compass className="h-3 w-3 text-[#FF4D00]" />
              <span>{showQuickIndex ? 'Close Index' : 'Sector Index'}</span>
            </button>

            <div className="glass-hud tabular-mono hidden items-center gap-2 px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] text-[#8A8A96] md:flex">
              <span>{isMobile ? 'Drag Orbit · Pinch Zoom' : 'Drag Orbit · Scroll Zoom · WASD Fly'}</span>
              <span className="text-[#3F3F46]">·</span>
              <span className="text-[#D4D4D8]">Click Body to Inspect</span>
            </div>
          </div>
        </div>

        {/* Bottom-Right Galactic Minimap / System Switcher HUD (auto-yields when InfoPanel is open) */}
        {!selectedBody && (
          <aside
            aria-label="Galaxy minimap navigation"
            data-testid="galaxy-minimap"
            className="glass-hud pointer-events-auto w-56 p-3 sm:w-64"
          >
          <div className="mb-2 flex items-center justify-between">
            <span className="tabular-mono text-[10px] uppercase tracking-[0.18em] text-[#8A8A96]">
              GALAXY MAP
            </span>
            <span className="tabular-mono inline-flex items-center gap-1 text-[9px] uppercase tracking-[0.14em] text-[#FF4D00]">
              <Radio className="h-2.5 w-2.5" /> LIVE
            </span>
          </div>

          {/* Interactive SVG Radar Map */}
          <div className="relative mb-2.5 h-24 w-full overflow-hidden border border-white/10 bg-[#050508]/90">
            <svg viewBox="0 0 100 74" className="h-full w-full">
              {/* Subtle radar grid circles */}
              <circle cx="48" cy="40" r="14" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="0.5" />
              <circle cx="48" cy="40" r="28" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="0.5" />
              <line x1="0" y1="40" x2="100" y2="40" stroke="rgba(255,255,255,0.05)" strokeWidth="0.4" />
              <line x1="48" y1="0" x2="48" y2="74" stroke="rgba(255,255,255,0.05)" strokeWidth="0.4" />

              {/* Transit routes between systems */}
              <line
                x1={SYSTEMS.projects.mapPos.x}
                y1={SYSTEMS.projects.mapPos.y}
                x2={SYSTEMS.skills.mapPos.x}
                y2={SYSTEMS.skills.mapPos.y}
                stroke="rgba(255,255,255,0.14)"
                strokeDasharray="1.5 1.5"
                strokeWidth="0.55"
              />
              <line
                x1={SYSTEMS.projects.mapPos.x}
                y1={SYSTEMS.projects.mapPos.y}
                x2={SYSTEMS.about.mapPos.x}
                y2={SYSTEMS.about.mapPos.y}
                stroke="rgba(255,255,255,0.14)"
                strokeDasharray="1.5 1.5"
                strokeWidth="0.55"
              />
              <line
                x1={SYSTEMS.projects.mapPos.x}
                y1={SYSTEMS.projects.mapPos.y}
                x2={SYSTEMS.contact.mapPos.x}
                y2={SYSTEMS.contact.mapPos.y}
                stroke="rgba(255,77,0,0.28)"
                strokeDasharray="1.5 1.5"
                strokeWidth="0.55"
              />

              {/* System Nodes */}
              {SYSTEM_ORDER.map((id) => {
                const sys = SYSTEMS[id];
                const isActive = activeSystem === id;
                return (
                  <g
                    key={id}
                    className="cursor-pointer"
                    onClick={() => onJumpToSystem(id)}
                  >
                    {isActive && (
                      <circle
                        cx={sys.mapPos.x}
                        cy={sys.mapPos.y}
                        r="5.2"
                        fill="none"
                        stroke="#FF4D00"
                        strokeWidth="0.7"
                        opacity="0.8"
                      />
                    )}
                    <circle
                      cx={sys.mapPos.x}
                      cy={sys.mapPos.y}
                      r={isActive ? 2.6 : 2.0}
                      fill={isActive ? '#FF4D00' : '#D4D4D8'}
                    />
                    <text
                      x={sys.mapPos.x + 4}
                      y={sys.mapPos.y + 1.4}
                      fill={isActive ? '#F4F4F5' : '#71717A'}
                      fontSize="4.2"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {sys.code}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Direct System Jump Buttons */}
          <div className="grid grid-cols-2 gap-1.5">
            {SYSTEM_ORDER.map((id) => {
              const sys = SYSTEMS[id];
              const isActive = activeSystem === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`minimap-${id}`}
                  onClick={() => onJumpToSystem(id)}
                  className={`tabular-mono flex cursor-pointer items-center justify-between border px-2 py-1.5 text-[10px] uppercase tracking-[0.12em] transition ${
                    isActive
                      ? 'border-[#FF4D00] bg-[#FF4D00]/15 text-[#F4F4F5]'
                      : 'border-white/10 bg-white/[0.02] text-[#A1A1AA] hover:border-white/30 hover:text-[#F4F4F5]'
                  }`}
                >
                  <span>{sys.id === 'about' ? 'ABOUT' : sys.id === 'contact' ? 'BEACON' : sys.name}</span>
                  <span className={isActive ? 'text-[#FF4D00]' : 'text-[#52525B]'}>{sys.code}</span>
                </button>
              );
            })}
          </div>
          </aside>
        )}
      </div>

      {/* Floating Cursor Label Tooltip when hovering any 3D planet / star / moon / beacon */}
      {hoveredBody && !selectedBody && !isMobile && (
        <div
          data-testid="hover-tooltip"
          className="glass-hud pointer-events-none fixed z-30 max-w-xs px-3 py-2"
          style={{
            left: Math.min(cursor.x + 18, window.innerWidth - 260),
            top: Math.max(14, cursor.y - 16),
          }}
        >
          <div className="flex items-center gap-2">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: hoveredBody.accent }}
            />
            <span className="font-display-tight text-sm font-semibold text-[#F4F4F5]">
              {hoveredBody.name}
            </span>
          </div>
          <p className="tabular-mono mt-0.5 text-[10px] leading-snug text-[#A1A1AA]">
            {hoveredBody.subtitle}
          </p>
          <p className="tabular-mono mt-1 text-[9px] uppercase tracking-[0.16em] text-[#FF4D00]">
            Click to fly in →
          </p>
        </div>
      )}
    </div>
  );
}
