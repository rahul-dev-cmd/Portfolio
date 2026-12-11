import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ABOUT_PLANET,
  CONTACT_BEACON,
  HOBBIES,
  PROJECTS,
  SKILLS,
  type SkillStarData,
  type SystemId,
} from './data/data';
import { ambientAudio } from './utils/ambientAudio';
import { computeKeplerianOrbitPos, type Vec3 } from './utils/galaxyMath';
import {
  GALAXY_WORLD_SYSTEMS,
  HOBBY_MOON_PHYSICS,
  PROJECT_PHYSICS_MAP,
} from './components/universe/solarPhysicsConfig';
import { GalaxyCanvas } from './components/universe/GalaxyCanvas';
import type {
  CameraFlightCommand,
  HoveredBodyInfo,
  SelectedBody,
} from './components/universe/universeTypes';
import { IntroOverlay } from './components/ui/IntroOverlay';
import { GalaxyHud } from './components/ui/GalaxyHud';
import { InfoPanel } from './components/ui/InfoPanel';
import { AccessibleListView } from './components/ui/AccessibleListView';

async function copyText(text: string): Promise<void> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    // Fallback below
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
}

export default function App() {
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 768;
  });

  const [liteMode, setLiteMode] = useState<boolean>(false);
  const [listViewOpen, setListViewOpen] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);

  // Intro state: singularity -> burst -> reveal -> done (supports ?autostart=1)
  const skipIntroInitially =
    reducedMotion ||
    (typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('autostart') === '1');
  const [introPhase, setIntroPhase] = useState<'singularity' | 'burst' | 'reveal' | 'done'>(() =>
    skipIntroInitially ? 'done' : 'singularity',
  );
  const introProgressRef = useRef<number>(skipIntroInitially ? 1 : 0);

  const [activeSystem, setActiveSystem] = useState<SystemId>('projects');
  const [hoveredBody, setHoveredBody] = useState<HoveredBodyInfo | null>(null);
  const [selectedBody, setSelectedBody] = useState<SelectedBody | null>(null);
  const [warping, setWarping] = useState<boolean>(false);
  const [flightCommand, setFlightCommand] = useState<CameraFlightCommand | null>(null);
  const [copiedValue, setCopiedValue] = useState<string | null>(null);

  const flightSeqRef = useRef(0);
  const copyTimerRef = useRef<number | null>(null);
  const livePositionsRef = useRef<Record<string, Vec3>>({});

  // Watch prefers-reduced-motion & mobile viewport
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMqChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    const onResize = () => setIsMobile(window.innerWidth < 768);

    mq.addEventListener('change', onMqChange);
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      mq.removeEventListener('change', onMqChange);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // Run Big Bang -> Galaxy Formation intro timeline (~2.9s total, instant skip available)
  useEffect(() => {
    if (introPhase === 'done') {
      introProgressRef.current = 1;
      return;
    }

    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = (now - start) / 1000;
      const p = Math.min(1, elapsed / 2.85);
      introProgressRef.current = p;

      if (elapsed < 0.45) {
        setIntroPhase('singularity');
      } else if (elapsed < 1.3) {
        setIntroPhase('burst');
      } else if (elapsed < 2.85) {
        setIntroPhase('reveal');
      } else {
        setIntroPhase('done');
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [introPhase === 'done']);

  // Cleanup ambient audio on unmount
  useEffect(() => {
    return () => {
      ambientAudio.dispose();
    };
  }, []);

  const issueFlight = useCallback(
    (
      toPos: Vec3,
      toTarget: Vec3,
      options?: { duration?: number; isInterSystem?: boolean; focusSystem?: SystemId },
    ) => {
      flightSeqRef.current += 1;
      setFlightCommand({
        id: flightSeqRef.current,
        toPos,
        toTarget,
        duration: options?.duration ?? 1.5,
        isInterSystem: options?.isInterSystem ?? false,
        focusSystem: options?.focusSystem,
      });
    },
    [],
  );

  // Jump between star systems from the Minimap/HUD with warp-speed streaks + FOV widening
  const handleJumpToSystem = useCallback(
    (systemId: SystemId) => {
      const sys = GALAXY_WORLD_SYSTEMS[systemId];
      const interSystem = systemId !== activeSystem;
      setSelectedBody(null);
      setHoveredBody(null);
      setActiveSystem(systemId);
      issueFlight(
        {
          x: sys.overviewCamera[0],
          y: sys.overviewCamera[1],
          z: sys.overviewCamera[2],
        },
        {
          x: sys.overviewTarget[0],
          y: sys.overviewTarget[1],
          z: sys.overviewTarget[2],
        },
        { duration: 1.5, isInterSystem: interSystem, focusSystem: systemId },
      );
    },
    [activeSystem, issueFlight],
  );

  // Cinematic 1.5s fly-to when clicking any 3D planet, skill star, moon, or relay satellite
  const handleSelectBody = useCallback(
    (body: SelectedBody, worldPos: Vec3) => {
      setSelectedBody(body);
      setHoveredBody(null);

      let offsetDist = 3.8;
      let yLift = 1.2;
      let targetSystem: SystemId = activeSystem;

      if (body.kind === 'project') {
        const spec = PROJECT_PHYSICS_MAP[body.data.id];
        const r = spec?.radius ?? body.data.size;
        const ringFactor = spec?.hasRings ? 1.55 : 1.0;
        offsetDist = Math.max(2.6, r * 4.4 * ringFactor);
        yLift = r * (spec?.hasRings ? 1.7 : 1.25);
        targetSystem = 'projects';
      } else if (body.kind === 'skill') {
        offsetDist = 4.6;
        yLift = 1.05;
        targetSystem = 'skills';
      } else if (body.kind === 'about') {
        offsetDist = 7.6;
        yLift = 1.9;
        targetSystem = 'about';
      } else if (body.kind === 'hobby') {
        const spec = HOBBY_MOON_PHYSICS[body.data.id];
        const r = spec?.radius ?? body.data.size;
        offsetDist = Math.max(2.1, r * 5.6);
        yLift = r * 1.4;
        targetSystem = 'about';
      } else if (body.kind === 'contact') {
        offsetDist = 6.2;
        yLift = 1.5;
        targetSystem = 'contact';
      }

      const isInterSystem = targetSystem !== activeSystem;
      setActiveSystem(targetSystem);

      // Frame slightly left of center so the right-hand frosted glass info panel never covers the body
      issueFlight(
        {
          x: worldPos.x + offsetDist * 0.45,
          y: worldPos.y + yLift,
          z: worldPos.z + offsetDist,
        },
        {
          x: worldPos.x + offsetDist * 0.22,
          y: worldPos.y,
          z: worldPos.z,
        },
        { duration: 1.5, isInterSystem, focusSystem: targetSystem },
      );
    },
    [activeSystem, issueFlight],
  );

  // Quick inspect from Sector Index HUD (flies to exact live orbiting 3D position!)
  const handleQuickInspect = useCallback(
    (body: SelectedBody) => {
      const livePos = livePositionsRef.current[body.data.id];
      if (livePos) {
        handleSelectBody(body, livePos);
        return;
      }
      if (body.kind === 'project') {
        const spec = PROJECT_PHYSICS_MAP[body.data.id];
        const p = spec
          ? computeKeplerianOrbitPos(
              spec.semiMajorAxis,
              spec.eccentricity,
              spec.inclination,
              spec.ascendingNode,
              spec.initialMeanAnomaly,
            )
          : computeKeplerianOrbitPos(body.data.orbitRadius * 2.8, 0.05, body.data.inclination, 0, body.data.initialAngle);
        const c = GALAXY_WORLD_SYSTEMS.projects.center;
        handleSelectBody(body, { x: c[0] + p.x, y: c[1] + p.y, z: c[2] + p.z });
      } else if (body.kind === 'skill') {
        const c = GALAXY_WORLD_SYSTEMS.skills.center;
        handleSelectBody(body, {
          x: c[0] + body.data.pos[0],
          y: c[1] + body.data.pos[1],
          z: c[2] + body.data.pos[2],
        });
      } else if (body.kind === 'about') {
        const c = GALAXY_WORLD_SYSTEMS.about.center;
        handleSelectBody(body, { x: c[0], y: c[1], z: c[2] });
      } else if (body.kind === 'hobby') {
        const spec = HOBBY_MOON_PHYSICS[body.data.id];
        const p = spec
          ? computeKeplerianOrbitPos(
              spec.semiMajorAxis,
              spec.eccentricity,
              spec.inclination,
              spec.ascendingNode,
              spec.initialMeanAnomaly,
            )
          : computeKeplerianOrbitPos(body.data.orbitRadius, 0.06, body.data.inclination, 0, body.data.initialAngle);
        const c = GALAXY_WORLD_SYSTEMS.about.center;
        handleSelectBody(body, { x: c[0] + p.x, y: c[1] + p.y, z: c[2] + p.z });
      } else if (body.kind === 'contact') {
        const c = GALAXY_WORLD_SYSTEMS.contact.center;
        handleSelectBody(body, { x: c[0], y: c[1], z: c[2] });
      }
    },
    [handleSelectBody],
  );

  const handleBackToGalaxy = useCallback(() => {
    const sys = GALAXY_WORLD_SYSTEMS[activeSystem];
    setSelectedBody(null);
    issueFlight(
      {
        x: sys.overviewCamera[0],
        y: sys.overviewCamera[1],
        z: sys.overviewCamera[2],
      },
      {
        x: sys.overviewTarget[0],
        y: sys.overviewTarget[1],
        z: sys.overviewTarget[2],
      },
      { duration: 1.35, isInterSystem: false, focusSystem: activeSystem },
    );
  }, [activeSystem, issueFlight]);

  const handleJumpToSkill = useCallback(
    (skill: SkillStarData) => {
      const c = GALAXY_WORLD_SYSTEMS.skills.center;
      handleSelectBody(
        { kind: 'skill', data: skill },
        {
          x: c[0] + skill.pos[0],
          y: c[1] + skill.pos[1],
          z: c[2] + skill.pos[2],
        },
      );
    },
    [handleSelectBody],
  );

  // Escape key returns to galaxy overview or closes list view
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (listViewOpen) {
        setListViewOpen(false);
      } else if (selectedBody) {
        handleBackToGalaxy();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [listViewOpen, selectedBody, handleBackToGalaxy]);

  const handleCopy = useCallback((value: string) => {
    void copyText(value);
    setCopiedValue(value);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedValue(null), 2200);
  }, []);

  const handleToggleSound = useCallback(async () => {
    const next = !soundEnabled;
    const ok = await ambientAudio.setEnabled(next);
    setSoundEnabled(ok);
  }, [soundEnabled]);

  const handleSkipIntro = useCallback(() => {
    introProgressRef.current = 1;
    setIntroPhase('done');
  }, []);

  // Expose sanity data count attributes for reliable verification
  return (
    <div
      data-testid="universe-app"
      data-projects-count={PROJECTS.length}
      data-skills-count={SKILLS.length}
      data-hobbies-count={HOBBIES.length}
      data-about-id={ABOUT_PLANET.id}
      data-beacon-id={CONTACT_BEACON.id}
      className="relative h-screen w-screen overflow-hidden bg-[#050507] text-[#F4F4F5]"
    >
      {/* Interactive 3D Galaxy Canvas */}
      <GalaxyCanvas
        liteMode={liteMode}
        isMobile={isMobile}
        reducedMotion={reducedMotion}
        introActive={introPhase !== 'done'}
        introProgressRef={introProgressRef}
        hoveredBody={hoveredBody}
        selectedBody={selectedBody}
        flightCommand={flightCommand}
        livePositionsRef={livePositionsRef}
        onHover={setHoveredBody}
        onSelectBody={handleSelectBody}
        onActiveSystemChange={setActiveSystem}
        onWarpChange={setWarping}
      />

      {/* Minimal Monospace HUD + Galactic Minimap */}
      {!listViewOpen && introPhase === 'done' && (
        <GalaxyHud
          activeSystem={activeSystem}
          hoveredBody={hoveredBody}
          selectedBody={selectedBody}
          warping={warping}
          liteMode={liteMode}
          soundEnabled={soundEnabled}
          isMobile={isMobile}
          onJumpToSystem={handleJumpToSystem}
          onQuickInspect={handleQuickInspect}
          onToggleListView={() => setListViewOpen(true)}
          onToggleLiteMode={() => setLiteMode((v) => !v)}
          onToggleSound={() => void handleToggleSound()}
        />
      )}

      {/* Frosted Glass Info Panel on Clicked Body */}
      {!listViewOpen && (
        <InfoPanel
          selectedBody={selectedBody}
          copiedValue={copiedValue}
          onCopy={handleCopy}
          onBackToGalaxy={handleBackToGalaxy}
          onJumpToSkill={handleJumpToSkill}
        />
      )}

      {/* Big Bang -> Galaxy Formation Intro Overlay */}
      <IntroOverlay
        visible={introPhase !== 'done'}
        phase={introPhase}
        onSkip={handleSkipIntro}
      />

      {/* Accessible Recruiter List View Toggle */}
      {listViewOpen && (
        <AccessibleListView
          copiedValue={copiedValue}
          onCopy={handleCopy}
          onClose={() => setListViewOpen(false)}
        />
      )}
    </div>
  );
}
