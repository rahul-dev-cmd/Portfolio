import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  Bloom,
  DepthOfField,
  EffectComposer,
  Noise,
  Vignette,
} from '@react-three/postprocessing';
import { BlendFunction, type DepthOfFieldEffect } from 'postprocessing';

interface PostProcessingEffectsProps {
  dofIntensityRef: React.RefObject<number>;
}

/**
 * Restrained photographic postprocessing:
 * - Selective high-threshold Bloom (Sun, emissive skill stars, tiny nav strobe LED only)
 * - Subtle Vignette and very light film grain
 * - Transient DepthOfField engaged ONLY during camera fly-to (bokehScale = 0 at rest)
 * - Zero ChromaticAberration
 */
export default function PostProcessingEffects({ dofIntensityRef }: PostProcessingEffectsProps) {
  const dofRef = useRef<DepthOfFieldEffect | null>(null);

  useFrame(() => {
    if (!dofRef.current) return;
    const intensity = dofIntensityRef.current ?? 0;
    dofRef.current.bokehScale = intensity > 0.01 ? intensity * 2.2 : 0;
  });

  return (
    <EffectComposer multisampling={0}>
      <Bloom
        intensity={0.48}
        luminanceThreshold={1.15}
        luminanceSmoothing={0.22}
        mipmapBlur
      />
      <DepthOfField
        ref={dofRef}
        focusDistance={0.018}
        focalLength={0.032}
        bokehScale={0}
      />
      <Noise opacity={0.018} blendFunction={BlendFunction.SOFT_LIGHT} />
      <Vignette eskil={false} offset={0.28} darkness={0.5} />
    </EffectComposer>
  );
}
