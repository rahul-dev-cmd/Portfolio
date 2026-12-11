import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type {
  AboutPlanetData,
  ContactBeaconData,
  HobbyMoonData,
  ProjectPlanetData,
  SkillStarData,
  SystemId,
} from '../../data/data';
import { detectSoftwareWebGL } from '../../utils/opticsMath';
import {
  type CameraFlightState,
  computeFlightDelta,
  damp,
  evaluateCameraFlyTo,
  findNearestSystemId,
  getPerformanceBudget,
  type Vec3,
} from '../../utils/galaxyMath';
import { GALAXY_WORLD_SYSTEMS, SYSTEM_CENTERS_MAP } from './solarPhysicsConfig';
import { ProjectsSystem } from './ProjectsSystem';
import { SkillsSystem } from './SkillsSystem';
import { AboutHobbiesSystem } from './AboutHobbiesSystem';
import { ContactBeacon } from './ContactBeacon';
import { CosmicEnvironment } from './CosmicEnvironment';
import type {
  CameraFlightCommand,
  HoveredBodyInfo,
  SelectedBody,
} from './universeTypes';

// Lazy-load postprocessing bundle so Lite Mode & mobile skip it completely
const PostProcessingEffects = lazy(() => import('./PostProcessingEffects'));

interface GalaxyCanvasProps {
  liteMode: boolean;
  isMobile: boolean;
  reducedMotion: boolean;
  introActive: boolean;
  introProgressRef: React.RefObject<number>;
  hoveredBody: HoveredBodyInfo | null;
  selectedBody: SelectedBody | null;
  flightCommand: CameraFlightCommand | null;
  livePositionsRef?: React.RefObject<Record<string, Vec3>>;
  onHover: (info: HoveredBodyInfo | null) => void;
  onSelectBody: (body: SelectedBody, worldPos: Vec3) => void;
  onActiveSystemChange: (system: SystemId) => void;
  onWarpChange?: (warping: boolean) => void;
}

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();

interface SceneControllerProps extends GalaxyCanvasProps {
  isSoftwareGl: boolean;
  baseFov: number;
}

function GalaxySceneRig({
  liteMode,
  isMobile,
  reducedMotion,
  introActive,
  introProgressRef,
  hoveredBody,
  selectedBody,
  flightCommand,
  livePositionsRef,
  onHover,
  onSelectBody,
  onActiveSystemChange,
  onWarpChange,
  isSoftwareGl,
  baseFov,
}: SceneControllerProps) {
  const { camera, gl, invalidate } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const galaxyScaleRef = useRef<THREE.Group>(null);
  const warpIntensityRef = useRef(0);
  const dofIntensityRef = useRef(0);
  const lastWarpingRef = useRef(false);
  const lastSystemRef = useRef<SystemId>('projects');
  const [aboutTexturesReady, setAboutTexturesReady] = useState(false);

  const keysRef = useRef({
    forward: false,
    backward: false,
    left: false,
    right: false,
    up: false,
    down: false,
  });

  const initialOverview = GALAXY_WORLD_SYSTEMS.projects.overviewCamera;
  const flightRef = useRef<CameraFlightState>({
    active: false,
    startTime: 0,
    duration: 1.5,
    fromPos: { x: initialOverview[0], y: initialOverview[1], z: initialOverview[2] },
    toPos: { x: initialOverview[0], y: initialOverview[1], z: initialOverview[2] },
    fromTarget: { x: 0, y: 0, z: 0 },
    toTarget: { x: 0, y: 0, z: 0 },
    isInterSystem: false,
  });

  const clockSecRef = useRef(0);
  const lastCommandIdRef = useRef<number>(-1);

  const budget = useMemo(
    () =>
      getPerformanceBudget({
        liteMode,
        isMobile,
        isSoftwareGl,
        reducedMotion,
      }),
    [liteMode, isMobile, isSoftwareGl, reducedMotion],
  );

  // Lazy-enable About system textures when jumping to/selecting About or after entering its sector
  useEffect(() => {
    if (
      flightCommand?.focusSystem === 'about' ||
      selectedBody?.kind === 'about' ||
      selectedBody?.kind === 'hobby'
    ) {
      setAboutTexturesReady(true);
    }
  }, [flightCommand, selectedBody]);

  // Listen for WASD / Arrow free-flight keys
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') keysRef.current.forward = true;
      if (k === 's' || e.key === 'ArrowDown') keysRef.current.backward = true;
      if (k === 'a' || e.key === 'ArrowLeft') keysRef.current.left = true;
      if (k === 'd' || e.key === 'ArrowRight') keysRef.current.right = true;
      if (k === 'e' || k === ' ') keysRef.current.up = true;
      if (k === 'q' || e.key === 'Shift') keysRef.current.down = true;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') keysRef.current.forward = false;
      if (k === 's' || e.key === 'ArrowDown') keysRef.current.backward = false;
      if (k === 'a' || e.key === 'ArrowLeft') keysRef.current.left = false;
      if (k === 'd' || e.key === 'ArrowRight') keysRef.current.right = false;
      if (k === 'e' || k === ' ') keysRef.current.up = false;
      if (k === 'q' || e.key === 'Shift') keysRef.current.down = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Trigger overshoot-free easeInOutCubic fly-to whenever a new flightCommand arrives
  useEffect(() => {
    if (!flightCommand || flightCommand.id === lastCommandIdRef.current) return;
    lastCommandIdRef.current = flightCommand.id;

    const currentTarget = controlsRef.current?.target ?? new THREE.Vector3(0, 0, 0);
    flightRef.current = {
      active: true,
      startTime: clockSecRef.current,
      duration: reducedMotion ? 0.05 : (flightCommand.duration ?? 1.5),
      fromPos: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
      toPos: flightCommand.toPos,
      fromTarget: { x: currentTarget.x, y: currentTarget.y, z: currentTarget.z },
      toTarget: flightCommand.toTarget,
      isInterSystem: Boolean(flightCommand.isInterSystem),
    };
  }, [flightCommand, camera, reducedMotion]);

  const setPerspectiveFov = (targetFov: number) => {
    const persp = camera as THREE.PerspectiveCamera;
    if (typeof persp.fov === 'number' && Math.abs(persp.fov - targetFov) > 0.01) {
      persp.fov = targetFov;
      persp.updateProjectionMatrix();
    }
  };

  const stepNavigation = (dt: number, wallDt = dt) => {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.06);
    const flightDt = Math.min(Math.max(wallDt, 0.001), 0.5);
    clockSecRef.current += flightDt;

    // Galaxy formation scale-in during Big Bang intro
    if (galaxyScaleRef.current) {
      const targetScale = introActive
        ? Math.min(1, Math.max(0.01, ((introProgressRef.current ?? 1) - 0.16) / 0.72))
        : 1;
      const s = damp(galaxyScaleRef.current.scale.x, targetScale, 5.5, safeDt);
      galaxyScaleRef.current.scale.setScalar(s);
    }

    const controls = controlsRef.current;

    if (flightRef.current.active) {
      const sample = evaluateCameraFlyTo(flightRef.current, clockSecRef.current);
      camera.position.set(sample.position.x, sample.position.y, sample.position.z);
      if (controls) {
        controls.target.set(sample.target.x, sample.target.y, sample.target.z);
        controls.update();
      } else {
        camera.lookAt(sample.target.x, sample.target.y, sample.target.z);
      }

      // Warp speed lines + ~15 deg FOV widening ONLY on inter-system warp; DoF ONLY during fly-to
      warpIntensityRef.current = sample.warpIntensity;
      dofIntensityRef.current = reducedMotion ? 0 : sample.dofIntensity;
      setPerspectiveFov(baseFov + (reducedMotion ? 0 : sample.fovBoostDeg));

      const warpingNow = sample.warpIntensity > 0.12;
      if (warpingNow !== lastWarpingRef.current) {
        lastWarpingRef.current = warpingNow;
        onWarpChange?.(warpingNow);
      }

      if (sample.done) {
        flightRef.current.active = false;
        warpIntensityRef.current = 0;
        dofIntensityRef.current = 0;
        setPerspectiveFov(baseFov);
        if (lastWarpingRef.current) {
          lastWarpingRef.current = false;
          onWarpChange?.(false);
        }
      }
    } else {
      warpIntensityRef.current = damp(warpIntensityRef.current, 0, 10, safeDt);
      dofIntensityRef.current = damp(dofIntensityRef.current, 0, 10, safeDt);
      const persp = camera as THREE.PerspectiveCamera;
      if (typeof persp.fov === 'number' && Math.abs(persp.fov - baseFov) > 0.01) {
        setPerspectiveFov(damp(persp.fov, baseFov, 10, safeDt));
      }

      // WASD / Arrow free-flight
      camera.getWorldDirection(_forward);
      _right.crossVectors(_forward, camera.up).normalize();
      const flightDelta = computeFlightDelta(
        keysRef.current,
        { x: _forward.x, y: _forward.y, z: _forward.z },
        { x: _right.x, y: _right.y, z: _right.z },
        32,
        safeDt,
      );

      const isFlying =
        Math.abs(flightDelta.x) + Math.abs(flightDelta.y) + Math.abs(flightDelta.z) > 0.0001;

      if (isFlying) {
        camera.position.x += flightDelta.x;
        camera.position.y += flightDelta.y;
        camera.position.z += flightDelta.z;
        if (controls) {
          controls.target.x += flightDelta.x;
          controls.target.y += flightDelta.y;
          controls.target.z += flightDelta.z;
        }
      } else if (!reducedMotion && !selectedBody && !introActive) {
        // Barely perceptible floating breath when completely idle (no constant wobble)
        const driftX = Math.sin(clockSecRef.current * 0.14) * 0.0012;
        const driftY = Math.cos(clockSecRef.current * 0.11) * 0.0009;
        camera.position.x += driftX;
        camera.position.y += driftY;
      }

      controls?.update();
    }

    // Track nearest star system for minimap highlight & lazy texture activation
    const nearest = findNearestSystemId(
      {
        x: controls ? controls.target.x : camera.position.x,
        y: controls ? controls.target.y : camera.position.y,
        z: controls ? controls.target.z : camera.position.z,
      },
      SYSTEM_CENTERS_MAP,
    );
    if (nearest !== lastSystemRef.current) {
      lastSystemRef.current = nearest;
      if (nearest === 'about') setAboutTexturesReady(true);
      onActiveSystemChange(nearest);
    }
  };

  useFrame((_, delta) => {
    if (isSoftwareGl) return;
    stepNavigation(delta);
  });

  // Software-WebGL paced loop so SwiftShader headless Chromium never stalls screenshots
  useEffect(() => {
    if (!isSoftwareGl) return;
    let cancelled = false;
    let timerId = 0;

    const afterDraw = (cb: () => void) => {
      const rawGl = gl.getContext() as WebGL2RenderingContext | null;
      if (!rawGl || typeof rawGl.fenceSync !== 'function') {
        timerId = window.setTimeout(cb, 95);
        return;
      }
      const sync = rawGl.fenceSync(rawGl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      rawGl.flush();
      const poll = () => {
        if (cancelled) {
          if (sync) rawGl.deleteSync(sync);
          return;
        }
        const status = sync ? rawGl.getSyncParameter(sync, rawGl.SYNC_STATUS) : rawGl.SIGNALED;
        if (status === rawGl.UNSIGNALED) {
          timerId = window.setTimeout(poll, 8);
        } else {
          if (sync) rawGl.deleteSync(sync);
          timerId = window.setTimeout(cb, 95);
        }
      };
      timerId = window.setTimeout(poll, 8);
    };

    let lastTickMs = performance.now();
    const tick = () => {
      if (cancelled) return;
      const now = performance.now();
      const wallDt = (now - lastTickMs) / 1000;
      lastTickMs = now;
      stepNavigation(0.05, wallDt);
      invalidate();
      afterDraw(tick);
    };

    tick();
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSoftwareGl, gl, invalidate]);

  return (
    <>
      <color attach="background" args={['#040508']} />
      {/* Near-zero ambient light so planetary dark sides & eclipses are truly dark */}
      <ambientLight intensity={0.03} color="#6b7fa8" />

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.065}
        enablePan={false}
        minDistance={2.2}
        maxDistance={165}
        rotateSpeed={isMobile ? 0.75 : 0.6}
        zoomSpeed={0.95}
        onStart={() => {
          // Cancel active autopilot fly-to cleanly if user grabs the camera
          flightRef.current.active = false;
          warpIntensityRef.current = 0;
          dofIntensityRef.current = 0;
          setPerspectiveFov(baseFov);
          if (lastWarpingRef.current) {
            lastWarpingRef.current = false;
            onWarpChange?.(false);
          }
        }}
      />

      <CosmicEnvironment
        starCount={budget.starCount}
        warpStreakCount={budget.warpStreakCount}
        bigBangCount={budget.bigBangCount}
        textureTier={budget.textureTier}
        reducedMotion={reducedMotion}
        introActive={introActive}
        introProgressRef={introProgressRef}
        warpIntensityRef={warpIntensityRef}
      />

      {/* All Three Star Systems + Contact Relay Satellite */}
      <group ref={galaxyScaleRef}>
        <ProjectsSystem
          asteroidCount={budget.asteroidCount}
          sphereSegments={budget.sphereSegments}
          textureTier={budget.textureTier}
          showOrbitLines={budget.showOrbitLines}
          shadowMapSize={budget.shadowMapSize}
          reducedMotion={reducedMotion}
          hoveredId={hoveredBody?.id ?? null}
          selectedBody={selectedBody}
          livePositionsRef={livePositionsRef}
          onHover={onHover}
          onSelectProject={(project: ProjectPlanetData, pos: Vec3) =>
            onSelectBody({ kind: 'project', data: project }, pos)
          }
        />

        <SkillsSystem
          reducedMotion={reducedMotion}
          hoveredId={hoveredBody?.id ?? null}
          selectedBody={selectedBody}
          onHover={onHover}
          onSelectSkill={(skill: SkillStarData, pos: Vec3) =>
            onSelectBody({ kind: 'skill', data: skill }, pos)
          }
        />

        <AboutHobbiesSystem
          sphereSegments={budget.sphereSegments}
          textureTier={budget.textureTier}
          showOrbitLines={budget.showOrbitLines}
          lazyLoadEnabled={aboutTexturesReady}
          reducedMotion={reducedMotion}
          hoveredId={hoveredBody?.id ?? null}
          selectedBody={selectedBody}
          livePositionsRef={livePositionsRef}
          onHover={onHover}
          onSelectAbout={(about: AboutPlanetData, pos: Vec3) =>
            onSelectBody({ kind: 'about', data: about }, pos)
          }
          onSelectHobby={(hobby: HobbyMoonData, pos: Vec3) =>
            onSelectBody({ kind: 'hobby', data: hobby }, pos)
          }
        />

        <ContactBeacon
          reducedMotion={reducedMotion}
          hoveredId={hoveredBody?.id ?? null}
          selectedBody={selectedBody}
          onHover={onHover}
          onSelectContact={(beacon: ContactBeaconData, pos: Vec3) =>
            onSelectBody({ kind: 'contact', data: beacon }, pos)
          }
        />
      </group>

      {/* Lazy-loaded Selective Bloom, Subtle Vignette, Film Grain & Fly-To DepthOfField */}
      {budget.enablePostProcessing && (
        <Suspense fallback={null}>
          <PostProcessingEffects dofIntensityRef={dofIntensityRef} />
        </Suspense>
      )}
    </>
  );
}

export function GalaxyCanvas(props: GalaxyCanvasProps) {
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const [webglLost, setWebglLost] = useState(false);

  const budget = useMemo(
    () =>
      getPerformanceBudget({
        liteMode: props.liteMode,
        isMobile: props.isMobile,
        isSoftwareGl,
        reducedMotion: props.reducedMotion,
      }),
    [props.liteMode, props.isMobile, isSoftwareGl, props.reducedMotion],
  );

  const baseFov = props.isMobile ? 52 : 44;

  if (webglLost) {
    return (
      <div
        data-testid="galaxy-canvas"
        className="fixed inset-0 z-0 flex items-center justify-center bg-[#040508] text-center"
      >
        <div className="max-w-sm px-6">
          <p className="tabular-mono text-xs uppercase tracking-widest text-[#FF4D00]">
            WebGL Context Paused
          </p>
          <p className="mt-2 text-sm text-[#8A8A96]">
            Switch to View as List in the top bar for instant access to all projects, skills, and
            contact channels.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="galaxy-canvas"
      data-lite-mode={props.liteMode ? 'true' : 'false'}
      data-texture-tier={budget.textureTier}
      data-orbit-lines={budget.showOrbitLines ? 'visible' : 'hidden'}
      className="fixed inset-0 z-0 h-screen w-screen overflow-hidden bg-[#040508]"
    >
      <Canvas
        shadows
        frameloop={isSoftwareGl ? 'demand' : 'always'}
        dpr={budget.maxDpr === 1 ? 1 : [1, budget.maxDpr]}
        camera={{
          position: GALAXY_WORLD_SYSTEMS.projects.overviewCamera,
          fov: baseFov,
          near: 0.15,
          far: 900,
        }}
        gl={{
          antialias: !props.liteMode && !isSoftwareGl,
          alpha: false,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
          gl.shadowMap.enabled = true;
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setWebglLost(true);
          });
        }}
      >
        <GalaxySceneRig {...props} isSoftwareGl={isSoftwareGl} baseFov={baseFov} />
      </Canvas>
    </div>
  );
}
