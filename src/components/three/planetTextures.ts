import * as THREE from 'three';

export interface SolarProceduralTextures {
  mercuryMap: THREE.CanvasTexture;
  mercuryBump: THREE.CanvasTexture;
  earthMap: THREE.CanvasTexture;
  earthRoughness: THREE.CanvasTexture;
  earthBump: THREE.CanvasTexture;
  moonMap: THREE.CanvasTexture;
  moonBump: THREE.CanvasTexture;
  marsMap: THREE.CanvasTexture;
  marsBump: THREE.CanvasTexture;
  saturnMap: THREE.CanvasTexture;
  saturnRingMap: THREE.CanvasTexture;
  iceGiantMap: THREE.CanvasTexture;
  dispose: () => void;
}

// Deterministic hash & 2D periodic fBM value noise for seamless equirectangular planetary maps
function hash2(ix: number, iy: number, seed: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function periodicNoise(u: number, v: number, freqX: number, freqY: number, seed: number): number {
  const x = u * freqX;
  const y = v * freqY;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const x0 = ((ix % freqX) + freqX) % freqX;
  const x1 = (x0 + 1) % freqX;
  const y0 = Math.max(0, Math.min(freqY, iy));
  const y1 = Math.max(0, Math.min(freqY, iy + 1));

  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);

  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbmEquirect(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let o = 0; o < octaves; o++) {
    sum += periodicNoise(u, v, freq * 2, freq, seed + o * 17) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  wrapRepeat = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrapRepeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function drawCraters(
  ctx: CanvasRenderingContext2D,
  bumpCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  seedStart: number,
  darkHex: string,
  rimHex: string,
) {
  let seed = seedStart;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < count; i++) {
    const cx = rand() * w;
    const cy = (0.12 + rand() * 0.76) * h;
    const r = 3 + Math.pow(rand(), 2.2) * (h * 0.09);

    // Draw wrapped horizontally so seams never show
    for (const ox of [-w, 0, w]) {
      const x = cx + ox;
      if (x + r < 0 || x - r > w) continue;

      // Albedo crater basin & rim
      const g = ctx.createRadialGradient(x, cy, r * 0.15, x, cy, r);
      g.addColorStop(0, darkHex);
      g.addColorStop(0.75, darkHex);
      g.addColorStop(0.92, rimHex);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // Bump height depression & raised rim
      const bg = bumpCtx.createRadialGradient(x, cy, r * 0.1, x, cy, r);
      bg.addColorStop(0, 'rgba(28,28,28,0.65)');
      bg.addColorStop(0.72, 'rgba(42,42,42,0.5)');
      bg.addColorStop(0.9, 'rgba(235,235,235,0.62)');
      bg.addColorStop(1, 'rgba(128,128,128,0)');
      bumpCtx.fillStyle = bg;
      bumpCtx.beginPath();
      bumpCtx.arc(x, cy, r, 0, Math.PI * 2);
      bumpCtx.fill();
    }
  }
}

/**
 * Generates 100% procedural Canvas2D planetary albedo, roughness, bump, and Saturn ring
 * textures with zero external image fetches.
 */
export function createSolarProceduralTextures(maxAnisotropy: number): SolarProceduralTextures {
  const aniso = Math.max(1, Math.min(maxAnisotropy, 8));
  const W = 512;
  const H = 256;

  // 1. Mercury (cratered dark basalt)
  const [mercC, mercCtx] = makeCanvas(W, H);
  const [mercBC, mercBCtx] = makeCanvas(W, H);
  const mercImg = mercCtx.createImageData(W, H);
  const mercBImg = mercBCtx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const n = fbmEquirect(u, v, 5, 4, 11);
      const base = 66 + n * 54;
      const idx = (y * W + x) * 4;
      mercImg.data[idx] = base * 1.02;
      mercImg.data[idx + 1] = base * 0.99;
      mercImg.data[idx + 2] = base * 0.96;
      mercImg.data[idx + 3] = 255;

      const bVal = Math.floor(90 + n * 95);
      mercBImg.data[idx] = bVal;
      mercBImg.data[idx + 1] = bVal;
      mercBImg.data[idx + 2] = bVal;
      mercBImg.data[idx + 3] = 255;
    }
  }
  mercCtx.putImageData(mercImg, 0, 0);
  mercBCtx.putImageData(mercBImg, 0, 0);
  drawCraters(mercCtx, mercBCtx, W, H, 85, 1021, 'rgba(34,34,38,0.58)', 'rgba(138,136,142,0.42)');

  // 2. Earth (oceans, procedural continents, polar ice caps + specular ocean roughness map)
  const [earthC, earthCtx] = makeCanvas(W, H);
  const [earthRC, earthRCtx] = makeCanvas(W, H);
  const [earthBC, earthBCtx] = makeCanvas(W, H);
  const eImg = earthCtx.createImageData(W, H);
  const eRImg = earthRCtx.createImageData(W, H);
  const eBImg = earthBCtx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const v = y / H;
    const lat = Math.abs(v - 0.5) * 2; // 0 equator -> 1 pole
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const elev = fbmEquirect(u, v, 3, 5, 31);
      const moisture = fbmEquirect(u + 0.31, v, 4, 3, 53);
      const clouds = fbmEquirect(u + 0.17, v, 5, 4, 79);
      const idx = (y * W + x) * 4;

      let r = 0;
      let g = 0;
      let b = 0;
      let rough = 225;
      let bump = 110;

      if (lat > 0.84 + (elev - 0.5) * 0.12) {
        // Polar ice caps
        r = 226;
        g = 232;
        b = 238;
        rough = 195;
        bump = 155;
      } else if (elev < 0.515) {
        // Deep & coastal oceans (low roughness for crisp solar ocean glint)
        const depth = Math.max(0, Math.min(1, elev / 0.515));
        r = 12 + depth * 24;
        g = 38 + depth * 56;
        b = 82 + depth * 64;
        rough = 52;
        bump = 95;
      } else {
        // Continents: forest, savanna, mountain ridges
        const landH = (elev - 0.515) / 0.485;
        const arid = Math.max(0, Math.min(1, (moisture - 0.38) * 2.2)) * (1 - lat * 0.8);
        r = 46 + arid * 116 + landH * 62;
        g = 94 + arid * 52 + landH * 36;
        b = 52 + arid * 28 + landH * 34;
        rough = 228;
        bump = Math.min(255, Math.floor(135 + landH * 120));
      }

      // Subtle wispy atmospheric cloud layer
      const cloudMask = Math.max(0, (clouds - 0.6) * 2.1);
      if (cloudMask > 0) {
        const cm = Math.min(0.62, cloudMask);
        r = r * (1 - cm) + 236 * cm;
        g = g * (1 - cm) + 240 * cm;
        b = b * (1 - cm) + 245 * cm;
        rough = rough * (1 - cm) + 215 * cm;
      }

      eImg.data[idx] = Math.min(255, r);
      eImg.data[idx + 1] = Math.min(255, g);
      eImg.data[idx + 2] = Math.min(255, b);
      eImg.data[idx + 3] = 255;

      eRImg.data[idx] = rough;
      eRImg.data[idx + 1] = rough;
      eRImg.data[idx + 2] = rough;
      eRImg.data[idx + 3] = 255;

      eBImg.data[idx] = bump;
      eBImg.data[idx + 1] = bump;
      eBImg.data[idx + 2] = bump;
      eBImg.data[idx + 3] = 255;
    }
  }
  earthCtx.putImageData(eImg, 0, 0);
  earthRCtx.putImageData(eRImg, 0, 0);
  earthBCtx.putImageData(eBImg, 0, 0);

  // 3. Moon (pale cratered regolith)
  const [moonC, moonCtx] = makeCanvas(256, 128);
  const [moonBC, moonBCtx] = makeCanvas(256, 128);
  const mImg = moonCtx.createImageData(256, 128);
  const mBImg = moonBCtx.createImageData(256, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 256; x++) {
      const n = fbmEquirect(x / 256, y / 128, 4, 4, 97);
      const val = 112 + n * 72;
      const idx = (y * 256 + x) * 4;
      mImg.data[idx] = val;
      mImg.data[idx + 1] = val;
      mImg.data[idx + 2] = val * 0.98;
      mImg.data[idx + 3] = 255;

      const bv = Math.floor(96 + n * 90);
      mBImg.data[idx] = bv;
      mBImg.data[idx + 1] = bv;
      mBImg.data[idx + 2] = bv;
      mBImg.data[idx + 3] = 255;
    }
  }
  moonCtx.putImageData(mImg, 0, 0);
  moonBCtx.putImageData(mBImg, 0, 0);
  drawCraters(moonCtx, moonBCtx, 256, 128, 42, 3319, 'rgba(65,65,70,0.52)', 'rgba(205,205,210,0.4)');

  // 4. Mars (iron-oxide #C1440E terrain + polar frost caps)
  const [marsC, marsCtx] = makeCanvas(W, H);
  const [marsBC, marsBCtx] = makeCanvas(W, H);
  const maImg = marsCtx.createImageData(W, H);
  const maBImg = marsBCtx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const v = y / H;
    const lat = Math.abs(v - 0.5) * 2;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const n = fbmEquirect(u, v, 4, 5, 137);
      const darkBasin = fbmEquirect(u + 0.4, v, 3, 3, 173);
      const idx = (y * W + x) * 4;

      if (lat > 0.89 + (n - 0.5) * 0.08) {
        maImg.data[idx] = 225;
        maImg.data[idx + 1] = 216;
        maImg.data[idx + 2] = 208;
      } else {
        const shade = 0.62 + n * 0.52 - Math.max(0, darkBasin - 0.52) * 0.45;
        maImg.data[idx] = Math.min(255, Math.max(40, 193 * shade));
        maImg.data[idx + 1] = Math.min(255, Math.max(20, 68 * shade + n * 28));
        maImg.data[idx + 2] = Math.min(255, Math.max(12, 18 * shade + n * 16));
      }
      maImg.data[idx + 3] = 255;

      const bv = Math.floor(85 + n * 125);
      maBImg.data[idx] = bv;
      maBImg.data[idx + 1] = bv;
      maBImg.data[idx + 2] = bv;
      maBImg.data[idx + 3] = 255;
    }
  }
  marsCtx.putImageData(maImg, 0, 0);
  marsBCtx.putImageData(maBImg, 0, 0);
  drawCraters(marsCtx, marsBCtx, W, H, 50, 7741, 'rgba(92,30,12,0.45)', 'rgba(224,118,68,0.32)');

  // 5. Saturn (banded cream, bronze & warm ochre gas giant)
  const [satC, satCtx] = makeCanvas(W, H);
  const satImg = satCtx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const swirl = (fbmEquirect(u, v, 4, 3, 211) - 0.5) * 0.045;
      const bv = v + swirl;
      const band1 = Math.sin(bv * Math.PI * 11) * 0.5 + 0.5;
      const band2 = Math.sin(bv * Math.PI * 23 + 1.2) * 0.5 + 0.5;
      const polarDark = 1 - Math.pow(Math.abs(v - 0.5) * 2, 3.2) * 0.34;
      const mix = band1 * 0.65 + band2 * 0.35;

      const idx = (y * W + x) * 4;
      satImg.data[idx] = (164 + mix * 64) * polarDark;
      satImg.data[idx + 1] = (138 + mix * 62) * polarDark;
      satImg.data[idx + 2] = (102 + mix * 54) * polarDark;
      satImg.data[idx + 3] = 255;
    }
  }
  satCtx.putImageData(satImg, 0, 0);

  // 6. Saturn Ring Radial Band Strip (512x16: U = inner radius -> outer radius)
  const [ringC, ringCtx] = makeCanvas(512, 16);
  const ringImg = ringCtx.createImageData(512, 16);
  for (let x = 0; x < 512; x++) {
    const t = x / 511; // 0 = inner edge, 1 = outer edge
    let alpha = 0;
    let r = 218;
    let g = 196;
    let b = 162;

    if (t < 0.04 || t > 0.98) {
      alpha = 0;
    } else if (t < 0.2) {
      // Faint inner C-ring
      alpha = 0.22 + Math.sin(t * 95) * 0.06;
      r = 152;
      g = 136;
      b = 114;
    } else if (t < 0.58) {
      // Bright dense B-ring with fine concentric ringlets
      const fine = Math.sin(t * 240) * 0.1 + Math.sin(t * 78) * 0.08;
      alpha = 0.78 + fine;
      r = 224 + fine * 35;
      g = 202 + fine * 30;
      b = 168 + fine * 24;
    } else if (t < 0.66) {
      // Cassini Division (translucent dark gap)
      alpha = 0.07;
      r = 90;
      g = 82;
      b = 72;
    } else if (t < 0.94) {
      // Outer A-ring with Encke gap around 0.86
      const encke = Math.abs(t - 0.86) < 0.012 ? 0.12 : 1.0;
      const fine = Math.sin(t * 190) * 0.08;
      alpha = (0.56 + fine) * encke;
      r = 198;
      g = 180;
      b = 154;
    } else {
      // Thin outer F-ring fade
      alpha = 0.16 * (1 - (t - 0.94) / 0.04);
    }

    const aByte = Math.max(0, Math.min(255, Math.floor(alpha * 255)));
    for (let y = 0; y < 16; y++) {
      const idx = (y * 512 + x) * 4;
      ringImg.data[idx] = Math.min(255, r);
      ringImg.data[idx + 1] = Math.min(255, g);
      ringImg.data[idx + 2] = Math.min(255, b);
      ringImg.data[idx + 3] = aByte;
    }
  }
  ringCtx.putImageData(ringImg, 0, 0);

  // 7. Ice Giant (deep slate-teal / cobalt subtle atmospheric bands)
  const [iceC, iceCtx] = makeCanvas(W, H);
  const iceImg = iceCtx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const streak = (fbmEquirect(u, v, 3, 3, 307) - 0.5) * 0.05;
      const band = Math.sin((v + streak) * Math.PI * 8.5) * 0.5 + 0.5;
      const polar = 1 - Math.pow(Math.abs(v - 0.5) * 2, 2.8) * 0.25;
      const idx = (y * W + x) * 4;
      iceImg.data[idx] = (26 + band * 30) * polar;
      iceImg.data[idx + 1] = (92 + band * 48) * polar;
      iceImg.data[idx + 2] = (126 + band * 56) * polar;
      iceImg.data[idx + 3] = 255;
    }
  }
  iceCtx.putImageData(iceImg, 0, 0);

  const mercuryMap = finalizeTexture(mercC, true, aniso);
  const mercuryBump = finalizeTexture(mercBC, false, aniso);
  const earthMap = finalizeTexture(earthC, true, aniso);
  const earthRoughness = finalizeTexture(earthRC, false, aniso);
  const earthBump = finalizeTexture(earthBC, false, aniso);
  const moonMap = finalizeTexture(moonC, true, aniso);
  const moonBump = finalizeTexture(moonBC, false, aniso);
  const marsMap = finalizeTexture(marsC, true, aniso);
  const marsBump = finalizeTexture(marsBC, false, aniso);
  const saturnMap = finalizeTexture(satC, true, aniso);
  const saturnRingMap = finalizeTexture(ringC, true, aniso, false);
  const iceGiantMap = finalizeTexture(iceC, true, aniso);

  return {
    mercuryMap,
    mercuryBump,
    earthMap,
    earthRoughness,
    earthBump,
    moonMap,
    moonBump,
    marsMap,
    marsBump,
    saturnMap,
    saturnRingMap,
    iceGiantMap,
    dispose: () => {
      mercuryMap.dispose();
      mercuryBump.dispose();
      earthMap.dispose();
      earthRoughness.dispose();
      earthBump.dispose();
      moonMap.dispose();
      moonBump.dispose();
      marsMap.dispose();
      marsBump.dispose();
      saturnMap.dispose();
      saturnRingMap.dispose();
      iceGiantMap.dispose();
    },
  };
}
