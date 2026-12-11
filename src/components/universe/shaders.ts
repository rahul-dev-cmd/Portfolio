import * as THREE from 'three';

/**
 * Thin physical Fresnel Rayleigh atmospheric scattering shader (blue rim on day side, NOT a glow blob).
 */
export function createAtmosphereScatteringMaterial(
  colorHex: string,
  sunPos: [number, number, number],
  strength = 0.78,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uSunPos: { value: new THREE.Vector3(...sunPos) },
      uStrength: { value: strength },
      uHover: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 mvPos = viewMatrix * wp;
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uSunPos;
      uniform float uStrength;
      uniform float uHover;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;

      void main() {
        vec3 n = normalize(vWorldNormal);
        vec3 lightDir = normalize(uSunPos - vWorldPos);
        float ndl = dot(n, lightDir);
        // Day-side Rayleigh scatter with soft twilight terminator wrap
        float daySide = smoothstep(-0.22, 0.42, ndl);

        vec3 viewN = normalize((viewMatrix * vec4(n, 0.0)).xyz);
        float ndv = clamp(dot(viewN, normalize(vViewDir)), 0.0, 1.0);
        // Very sharp thin rim (pow 4.6) so it hugs the horizon like real orbital photography
        float fresnel = pow(1.0 - ndv, 4.6);

        float alpha = fresnel * (0.04 + daySide * uStrength + uHover * 0.28);
        vec3 col = mix(uColor, vec3(0.82, 0.92, 1.0), pow(fresnel, 2.0) * 0.35);
        gl_FragColor = vec4(col * (0.9 + daySide * 0.55), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Earth night-side city lights overlay shader:
 * Strictly visible ONLY on the dark hemisphere (where dot(N, L) < 0) using real NASA earth_night.png.
 */
export function createEarthNightLightsMaterial(
  nightMap: THREE.Texture,
  sunPos: [number, number, number],
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uNightMap: { value: nightMap },
      uSunPos: { value: new THREE.Vector3(...sunPos) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uNightMap;
      uniform vec3 uSunPos;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 n = normalize(vWorldNormal);
        vec3 lightDir = normalize(uSunPos - vWorldPos);
        float ndl = dot(n, lightDir);
        // Smooth transition across dusk terminator: 1.0 on full night side, 0.0 on sunlit day side
        float nightMask = smoothstep(0.08, -0.24, ndl);
        vec3 lights = texture2D(uNightMap, vUv).rgb;
        float lum = max(lights.r, max(lights.g, lights.b));
        vec3 warmCity = lights * vec3(1.18, 0.95, 0.68) * 1.45;
        gl_FragColor = vec4(warmCity * nightMask, lum * nightMask);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Hair-thin Keplerian orbit path material with smooth fade toward the far side of the orbit.
 */
export function createFadingOrbitLineMaterial(
  colorHex = '#d8dee9',
  baseOpacity = 0.16,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: baseOpacity },
    },
    vertexShader: /* glsl */ `
      attribute float aFade;
      varying float vFade;
      void main() {
        vFade = aFade;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vFade;
      void main() {
        gl_FragColor = vec4(uColor, uOpacity * vFade);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Soft optical solar corona radial sprite texture (subtle realistic photographic falloff).
 */
export function createSolarCoronaTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, half * 0.12, half, half, half);
  grad.addColorStop(0, 'rgba(255, 248, 232, 0.92)');
  grad.addColorStop(0.22, 'rgba(255, 224, 170, 0.42)');
  grad.addColorStop(0.5, 'rgba(255, 170, 92, 0.11)');
  grad.addColorStop(0.78, 'rgba(255, 120, 48, 0.025)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Very subtle anamorphic horizontal optical lens flare streak for the Sun.
 */
export function createSubtleLensFlareTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Thin horizontal optical streak
  const streak = ctx.createLinearGradient(0, h / 2, w, h / 2);
  streak.addColorStop(0, 'rgba(255, 220, 180, 0)');
  streak.addColorStop(0.32, 'rgba(255, 232, 200, 0.08)');
  streak.addColorStop(0.5, 'rgba(255, 246, 230, 0.34)');
  streak.addColorStop(0.68, 'rgba(255, 232, 200, 0.08)');
  streak.addColorStop(1, 'rgba(255, 220, 180, 0)');
  ctx.fillStyle = streak;
  ctx.fillRect(0, h / 2 - 2, w, 4);

  // Soft vertical optical halo
  const halo = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, 42);
  halo.addColorStop(0, 'rgba(255, 248, 235, 0.22)');
  halo.addColorStop(1, 'rgba(255, 210, 160, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(w / 2 - 42, h / 2 - 42, 84, 84);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Sparse parallax foreground starfield shader with realistic blackbody temperatures & subtle twinkle.
 */
export function createParallaxStarShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vColor = color;
        vTwinkle = 0.84 + 0.16 * sin(uTime * (0.9 + mod(aPhase, 1.4)) + aPhase * 6.2831);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uPixelRatio * (115.0 / max(-mvPosition.z, 1.0)), 1.0, 3.8);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float core = exp(-d * d * 18.0);
        gl_FragColor = vec4(vColor * (0.92 + vTwinkle * 0.25), core * vTwinkle);
      }
    `,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}
