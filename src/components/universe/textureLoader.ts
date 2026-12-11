import { useEffect, useState } from 'react';
import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const textureCache = new Map<string, THREE.Texture | null>();
const pendingCache = new Map<string, Promise<THREE.Texture | null>>();

export interface TextureRequest {
  key: string;
  file: string;
  colorSpace?: 'srgb' | 'linear';
  clampEdge?: boolean;
}

/**
 * Loads a compressed texture from /textures/{tier}/{file} with caching,
 * anisotropy, sRGB/Linear setup, and graceful null fallback on error
 * (so meshes fall back to a neutral gray PBR material rather than breaking).
 */
export function loadPlanetTexture(
  tier: '2k' | '1k',
  file: string,
  options: { colorSpace?: 'srgb' | 'linear'; clampEdge?: boolean; maxAnisotropy?: number } = {},
): Promise<THREE.Texture | null> {
  const url = `/textures/${tier}/${file}`;
  const cacheKey = `${url}:${options.colorSpace ?? 'srgb'}:${options.clampEdge ? 'clamp' : 'repeat'}`;

  if (textureCache.has(cacheKey)) {
    return Promise.resolve(textureCache.get(cacheKey) ?? null);
  }
  const pending = pendingCache.get(cacheKey);
  if (pending) return pending;

  const promise = new Promise<THREE.Texture | null>((resolve) => {
    loader.load(
      url,
      (tex) => {
        tex.colorSpace =
          options.colorSpace === 'linear' ? THREE.NoColorSpace : THREE.SRGBColorSpace;
        tex.wrapS = options.clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.anisotropy = Math.min(options.maxAnisotropy ?? 4, 8);
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        textureCache.set(cacheKey, tex);
        pendingCache.delete(cacheKey);
        resolve(tex);
      },
      undefined,
      () => {
        // Texture failed to load -> cache null so PBR neutral-gray fallback renders cleanly
        textureCache.set(cacheKey, null);
        pendingCache.delete(cacheKey);
        resolve(null);
      },
    );
  });

  pendingCache.set(cacheKey, promise);
  return promise;
}

/**
 * Lazy-loads a batch of textures for a specific star system only when `enabled` is true.
 * Returns a dictionary of loaded THREE.Texture | null values with zero broken materials.
 */
export function useLazyTextureSet(
  requests: readonly TextureRequest[],
  tier: '2k' | '1k',
  enabled: boolean,
  maxAnisotropy: number,
): Record<string, THREE.Texture | null> {
  const [loaded, setLoaded] = useState<Record<string, THREE.Texture | null>>({});

  useEffect(() => {
    if (!enabled) return;
    let active = true;

    Promise.all(
      requests.map(async (req) => {
        const tex = await loadPlanetTexture(tier, req.file, {
          colorSpace: req.colorSpace,
          clampEdge: req.clampEdge,
          maxAnisotropy,
        });
        return [req.key, tex] as const;
      }),
    ).then((entries) => {
      if (!active) return;
      const next: Record<string, THREE.Texture | null> = {};
      for (const [k, v] of entries) {
        next[k] = v;
      }
      setLoaded(next);
    });

    return () => {
      active = false;
    };
  }, [requests, tier, enabled, maxAnisotropy]);

  return loaded;
}
