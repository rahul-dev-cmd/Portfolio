import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { SKILLS, type SkillStarData } from '../../data/data';
import {
  buildUniqueSkillEdges,
  damp,
  getConnectedSkillIds,
  type Vec3,
} from '../../utils/galaxyMath';
import { GALAXY_WORLD_SYSTEMS } from './solarPhysicsConfig';
import type { HoveredBodyInfo, SelectedBody } from './universeTypes';

interface SkillsSystemProps {
  reducedMotion: boolean;
  hoveredId: string | null;
  selectedBody: SelectedBody | null;
  onHover: (info: HoveredBodyInfo | null) => void;
  onSelectSkill: (skill: SkillStarData, worldPos: Vec3) => void;
}

const _worldPos = new THREE.Vector3();

/**
 * Generates a crisp astronomical diffraction spike sprite (pinpoint optical starlight, not a fuzz blob).
 */
function createPinpointStarFlareTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Tight optical star core
  const core = ctx.createRadialGradient(half, half, 0, half, half, 22);
  core.addColorStop(0, 'rgba(255, 255, 255, 1)');
  core.addColorStop(0.28, 'rgba(245, 248, 255, 0.72)');
  core.addColorStop(0.62, 'rgba(205, 224, 255, 0.14)');
  core.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  // Thin 4-point telescope diffraction spikes
  const hSpike = ctx.createLinearGradient(8, half, size - 8, half);
  hSpike.addColorStop(0, 'rgba(255,255,255,0)');
  hSpike.addColorStop(0.42, 'rgba(255,255,255,0.22)');
  hSpike.addColorStop(0.5, 'rgba(255,255,255,0.85)');
  hSpike.addColorStop(0.58, 'rgba(255,255,255,0.22)');
  hSpike.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hSpike;
  ctx.fillRect(8, half - 1, size - 16, 2);

  const vSpike = ctx.createLinearGradient(half, 8, half, size - 8);
  vSpike.addColorStop(0, 'rgba(255,255,255,0)');
  vSpike.addColorStop(0.42, 'rgba(255,255,255,0.22)');
  vSpike.addColorStop(0.5, 'rgba(255,255,255,0.85)');
  vSpike.addColorStop(0.58, 'rgba(255,255,255,0.22)');
  vSpike.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = vSpike;
  ctx.fillRect(half - 1, 8, 2, size - 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarLabelTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);
  ctx.font = '600 21px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(5, 5, 8, 0.78)';
  ctx.fillText(text.toUpperCase(), 129, 34);
  ctx.fillStyle = '#F4F4F5';
  ctx.fillText(text.toUpperCase(), 128, 32);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function SkillsSystem({
  reducedMotion,
  hoveredId,
  selectedBody,
  onHover,
  onSelectSkill,
}: SkillsSystemProps) {
  const center = GALAXY_WORLD_SYSTEMS.skills.center;
  const groupRef = useRef<THREE.Group>(null);
  const starGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const starScaleRefs = useRef<number[]>(SKILLS.map(() => 1.0));

  const selectedSkillId = selectedBody?.kind === 'skill' ? selectedBody.data.id : null;
  const activeSkillId =
    hoveredId && SKILLS.some((s) => s.id === hoveredId) ? hoveredId : selectedSkillId;

  const connectedSet = useMemo(() => getConnectedSkillIds(activeSkillId, SKILLS), [activeSkillId]);
  const edges = useMemo(() => buildUniqueSkillEdges(SKILLS), []);

  const flareTexture = useMemo(() => createPinpointStarFlareTexture(), []);
  useEffect(() => () => flareTexture.dispose(), [flareTexture]);

  // Geometries for crisp constellation star cores & connecting light lines
  const geometries = useMemo(() => {
    const coreSphere = new THREE.SphereGeometry(0.22, 18, 14);
    const pickSphere = new THREE.SphereGeometry(0.52, 10, 10);

    const positions = new Float32Array(edges.length * 6);
    const colors = new Float32Array(edges.length * 6);
    edges.forEach((edge, i) => {
      positions[i * 6] = edge.from.pos[0];
      positions[i * 6 + 1] = edge.from.pos[1];
      positions[i * 6 + 2] = edge.from.pos[2];
      positions[i * 6 + 3] = edge.to.pos[0];
      positions[i * 6 + 4] = edge.to.pos[1];
      positions[i * 6 + 5] = edge.to.pos[2];
      for (let k = 0; k < 6; k++) colors[i * 6 + k] = 0.28;
    });

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    lineGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    return { coreSphere, pickSphere, lineGeo };
  }, [edges]);

  useEffect(() => {
    return () => {
      geometries.coreSphere.dispose();
      geometries.pickSphere.dispose();
      geometries.lineGeo.dispose();
    };
  }, [geometries]);

  const materials = useMemo(() => {
    // High-luminance star cores (trigger subtle selective bloom above 1.15 threshold)
    const cores = SKILLS.map((skill) => {
      const col = new THREE.Color(skill.color).lerp(new THREE.Color('#ffffff'), 0.45);
      col.multiplyScalar(1.38);
      return new THREE.MeshBasicMaterial({
        color: col,
        toneMapped: false,
      });
    });

    const flares = SKILLS.map(
      (skill) =>
        new THREE.SpriteMaterial({
          map: flareTexture,
          color: new THREE.Color(skill.color).lerp(new THREE.Color('#ffffff'), 0.35),
          transparent: true,
          opacity: 0.58,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        }),
    );

    const lines = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const labelTextures = SKILLS.map((skill) => createStarLabelTexture(skill.name));
    const labels = labelTextures.map(
      (tex) =>
        new THREE.SpriteMaterial({
          map: tex,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
        }),
    );

    return { cores, flares, lines, labelTextures, labels };
  }, [flareTexture]);

  useEffect(() => {
    return () => {
      materials.cores.forEach((m) => m.dispose());
      materials.flares.forEach((m) => m.dispose());
      materials.lines.dispose();
      materials.labels.forEach((m) => m.dispose());
      materials.labelTextures.forEach((t) => t.dispose());
    };
  }, [materials]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = reducedMotion ? 0 : state.clock.elapsedTime;

    if (groupRef.current && !reducedMotion) {
      groupRef.current.rotation.y = Math.sin(t * 0.08) * 0.06;
    }

    const hasFocus = Boolean(activeSkillId);

    for (let i = 0; i < SKILLS.length; i++) {
      const skill = SKILLS[i];
      const isDirect = activeSkillId === skill.id;
      const isNeighbor = connectedSet.has(skill.id);

      const targetScale = isDirect ? 1.48 : isNeighbor ? 1.24 : hasFocus ? 0.8 : 1.0;
      starScaleRefs.current[i] = damp(starScaleRefs.current[i], targetScale, 8, dt);

      const grp = starGroupRefs.current[i];
      if (grp) {
        const pulse = reducedMotion ? 0 : Math.sin(t * 1.6 + i * 0.7) * 0.04;
        grp.scale.setScalar(starScaleRefs.current[i] + pulse);
      }

      materials.flares[i].opacity = damp(
        materials.flares[i].opacity,
        isDirect ? 0.96 : isNeighbor ? 0.78 : hasFocus ? 0.2 : 0.56,
        8,
        dt,
      );
      materials.labels[i].opacity = damp(
        materials.labels[i].opacity,
        isDirect ? 1.0 : isNeighbor ? 0.94 : hasFocus ? 0.24 : 0.76,
        8,
        dt,
      );
    }

    // Highlight connected constellation edges smoothly on hover/selection
    const colorAttr = geometries.lineGeo.getAttribute('color') as THREE.BufferAttribute | undefined;
    if (colorAttr) {
      const arr = colorAttr.array as Float32Array;
      for (let i = 0; i < edges.length; i++) {
        const edge = edges[i];
        const isLit =
          hasFocus && (edge.from.id === activeSkillId || edge.to.id === activeSkillId);

        const targetR = isLit ? 1.0 : hasFocus ? 0.1 : 0.34;
        const targetG = isLit ? 0.34 : hasFocus ? 0.12 : 0.4;
        const targetB = isLit ? 0.06 : hasFocus ? 0.18 : 0.52;

        const base = i * 6;
        const nr = damp(arr[base], targetR, 10, dt);
        const ng = damp(arr[base + 1], targetG, 10, dt);
        const nb = damp(arr[base + 2], targetB, 10, dt);

        arr[base] = nr;
        arr[base + 1] = ng;
        arr[base + 2] = nb;
        arr[base + 3] = nr;
        arr[base + 4] = ng;
        arr[base + 5] = nb;
      }
      colorAttr.needsUpdate = true;
    }
  });

  const handleSkillClick = (e: ThreeEvent<MouseEvent>, skill: SkillStarData, idx: number) => {
    e.stopPropagation();
    const grp = starGroupRefs.current[idx];
    if (grp) {
      grp.getWorldPosition(_worldPos);
      onSelectSkill(skill, { x: _worldPos.x, y: _worldPos.y, z: _worldPos.z });
    }
  };

  return (
    <group position={center} ref={groupRef}>
      {/* Constellation Graph Light Lines */}
      <lineSegments
        geometry={geometries.lineGeo}
        material={materials.lines}
        raycast={() => null}
      />

      {/* Crisp Pinpoint Optical Skill Stars (zero particle-fuzz blobs) */}
      {SKILLS.map((skill, idx) => (
        <group
          key={skill.id}
          position={skill.pos}
          ref={(el) => {
            starGroupRefs.current[idx] = el;
          }}
        >
          {/* Invisible pick target for effortless clicking */}
          <mesh
            geometry={geometries.pickSphere}
            visible={false}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
              onHover({
                id: skill.id,
                kind: 'skill',
                name: skill.name,
                subtitle: `${skill.category} · ${skill.connections.length} links`,
                accent: skill.color,
              });
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'auto';
              onHover(null);
            }}
            onClick={(e) => handleSkillClick(e, skill, idx)}
          >
            <meshBasicMaterial />
          </mesh>

          <mesh
            geometry={geometries.coreSphere}
            material={materials.cores[idx]}
            raycast={() => null}
          />
          <sprite
            scale={[1.85, 1.85, 1]}
            material={materials.flares[idx]}
            raycast={() => null}
          />
          <sprite
            position={[0, -0.78, 0]}
            scale={[2.6, 0.65, 1]}
            material={materials.labels[idx]}
            raycast={() => null}
          />
        </group>
      ))}
    </group>
  );
}
