import * as THREE from 'three';
import lontarLeafPhotoUrl from '../assets/images/lontar_leaf_card_1798545820859.jpg';
import bananaLeafPhotoUrl from '../assets/images/banana_leaf_card_1798545821849.jpg';
import coconutFrondPhotoUrl from '../assets/images/coconut_frond_card_1798545822209.jpg';
import banyanFoliagePhotoUrl from '../assets/images/banyan_foliage_card_1798545822195.jpg';
import grassTuftPhotoUrl from '../assets/images/grass_tuft_card_1798545821815.jpg';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

/**
 * Heavy 4x4 ordered Bayer color dithering + limited-palette quantization (authentic 1995 PS1 15-bit look).
 * When alphaCutout is true, alpha is thresholded hard for crisp 2D billboard alpha-cutout cards.
 */
function ditherAndQuantizeCanvas(
  src: HTMLCanvasElement,
  levelsPerChannel = 6,
  ditherStrength = 0.95,
  alphaCutout = false,
  targetW?: number,
  targetH?: number,
): HTMLCanvasElement {
  const w = targetW ?? src.width;
  const h = targetH ?? src.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) return src;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0, src.width, src.height, 0, 0, w, h);

  if (levelsPerChannel <= 0) return out;

  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;
  const steps = Math.max(2, levelsPerChannel - 1);
  const spread = (255 / steps) * ditherStrength;

  for (let y = 0; y < h; y++) {
    const rowOff = (y & 3) * 4;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const a = data[i + 3];
      if (alphaCutout) {
        if (a < 128) {
          data[i + 3] = 0;
          continue;
        }
        data[i + 3] = 255;
      } else if (a < 8) {
        continue;
      }
      const b = BAYER_4X4[rowOff + (x & 3)] / 16.0 - 0.5;
      const bias = b * spread;
      for (let c = 0; c < 3; c++) {
        const v = Math.max(0, Math.min(255, data[i + c] + bias));
        data[i + c] = Math.round((v / 255) * steps) * (255 / steps);
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

function finalizePs1Texture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
  ditherLevels = 6,
  ditherStrength = 0.92,
  alphaCutout = false,
): THREE.CanvasTexture {
  const src =
    ditherLevels > 0
      ? ditherAndQuantizeCanvas(canvas, ditherLevels, ditherStrength, alphaCutout)
      : canvas;
  const tex = new THREE.CanvasTexture(src);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX > 1 || repeatY > 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Deterministic fast hash in [0,1) for seamless tileable terrain noise */
function hashTile(ix: number, iy: number, period: number, seed: number): number {
  const px = ((ix % period) + period) % period;
  const py = ((iy % period) + period) % period;
  let h = (Math.imul(px, 374761393) + Math.imul(py, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Seamless tileable smoothstep value noise in [0,1] */
function tileValueNoise(u: number, v: number, freq: number, seed: number): number {
  const x = u * freq;
  const y = v * freq;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const n00 = hashTile(x0, y0, freq, seed);
  const n10 = hashTile(x0 + 1, y0, freq, seed);
  const n01 = hashTile(x0, y0 + 1, freq, seed);
  const n11 = hashTile(x0 + 1, y0 + 1, freq, seed);
  const top = n00 + (n10 - n00) * sx;
  const bot = n01 + (n11 - n01) * sx;
  return top + (bot - top) * sy;
}

/** Multi-octave seamless tileable fBm noise in [0,1] */
function fbmTile(u: number, v: number, baseFreq: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let o = 0; o < 4; o++) {
    sum += tileValueNoise(u, v, freq, seed + o * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

/** Smooth mipmapped ground texture so terrain never shows big blocky squares */
function finalizeHiDefGroundTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX > 1 || repeatY > 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/** Smooth seamless natural meadow grass with fine organic turf, humus & pebbles (no blocky squares) */
export function createGrassTexture(repeatX = 8, repeatY = 8): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const macro = fbmTile(u, v, 4, 17);
      const mid = fbmTile(u, v, 10, 53);
      const micro = fbmTile(u, v, 24, 131);
      const grit = hashTile(x, y, size, 991);

      let r = 46 + macro * 26 + mid * 22 + micro * 16 + (grit - 0.5) * 14;
      let g = 76 + macro * 34 + mid * 30 + micro * 18 + (grit - 0.5) * 16;
      let b = 34 + macro * 12 + mid * 14 + micro * 10 + (grit - 0.5) * 10;

      // Subtle warm organic earth patches breaking through thin grass
      if (macro < 0.36 && mid < 0.48) {
        const soilMix = Math.min(1, (0.38 - macro) * 3.8 * (0.5 - mid) * 3.4);
        const sr = 92 + micro * 26 + (grit - 0.5) * 12;
        const sg = 72 + micro * 20 + (grit - 0.5) * 10;
        const sb = 46 + micro * 14 + (grit - 0.5) * 8;
        r = r * (1 - soilMix) + sr * soilMix;
        g = g * (1 - soilMix) + sg * soilMix;
        b = b * (1 - soilMix) + sb * soilMix;
      }

      const i = (y * size + x) * 4;
      d[i] = Math.max(0, Math.min(255, Math.round(r)));
      d[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
      d[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const rand = seededRandom(4217);

  // Subtle organic earth clods, pebbles & dry grass litter
  for (let i = 0; i < 360; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rad = 0.7 + rand() * 1.8;
    const roll = rand();
    ctx.fillStyle =
      roll < 0.38
        ? 'rgba(72, 54, 34, 0.32)'
        : roll < 0.72
          ? 'rgba(128, 108, 72, 0.26)'
          : 'rgba(142, 134, 118, 0.28)';
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine directional grass blades with natural shading
  ctx.lineCap = 'round';
  for (let i = 0; i < 950; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 3 + rand() * 5.0;
    const lean = (rand() - 0.5) * 4.0;
    const r = rand();
    ctx.lineWidth = 0.7 + rand() * 0.85;
    ctx.strokeStyle =
      r > 0.76
        ? 'rgba(142, 178, 78, 0.52)'
        : r > 0.45
          ? 'rgba(92, 136, 56, 0.46)'
          : r > 0.22
            ? 'rgba(42, 74, 32, 0.50)'
            : 'rgba(154, 136, 78, 0.34)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * 0.5, y - len * 0.55, x + lean, y - len);
    ctx.stroke();
  }

  // Delicate clover & sunlit wildflower specks
  const flowerColors = ['rgba(255, 224, 142, 0.68)', 'rgba(248, 238, 198, 0.64)', 'rgba(218, 206, 240, 0.56)'];
  for (let i = 0; i < 36; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = flowerColors[i % flowerColors.length];
    ctx.beginPath();
    ctx.arc(x, y, 0.9 + rand() * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeHiDefGroundTexture(c, repeatX, repeatY);
}

/** Moody Bryce 3D late-afternoon indigo-teal ocean with glittering golden sunset ripples */
export function createSeaTexture(repeatX = 12, repeatY = 5): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const rand = seededRandom(6619);

  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#103c5c');
  grad.addColorStop(0.5, '#195470');
  grad.addColorStop(1, '#124261');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  for (let y = 0; y < 128; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? 'rgba(38, 102, 130, 0.55)' : 'rgba(12, 34, 58, 0.45)';
    ctx.fillRect(0, y, 128, 5);
    for (let i = 0; i < 14; i++) {
      const wx = Math.floor(rand() * 112);
      const r = rand();
      ctx.fillStyle =
        r > 0.72
          ? 'rgba(255, 212, 148, 0.52)'
          : r > 0.35
            ? 'rgba(116, 178, 206, 0.42)'
            : 'rgba(202, 180, 218, 0.3)';
      ctx.fillRect(wx, y + (i % 3) * 2, 8 + Math.floor(rand() * 16), 2);
    }
  }

  return finalizePs2Texture(c, repeatX, repeatY, true, 6, 1.05);
}

/** Bright sunlit coastal beach-sand & warm packed soil village path */
export function createDirtPathTexture(repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const rand = seededRandom(9081);

  ctx.fillStyle = '#e2cca3';
  ctx.fillRect(0, 0, 64, 64);

  for (let y = 0; y < 64; y += 4) {
    for (let x = 0; x < 64; x += 4) {
      const r = rand();
      if (r < 0.25) ctx.fillStyle = '#ebd7b0';
      else if (r < 0.5) ctx.fillStyle = '#d4bc92';
      else if (r < 0.65) ctx.fillStyle = '#f2e2c2';
      else continue;
      ctx.fillRect(x, y, 4, 4);
    }
  }

  for (let i = 0; i < 240; i++) {
    const x = Math.floor(rand() * 64);
    const y = Math.floor(rand() * 64);
    const w = 1 + Math.floor(rand() * 2);
    const h = 1 + Math.floor(rand() * 2);
    const r = rand();
    if (r < 0.4) ctx.fillStyle = '#c4ab82';
    else if (r < 0.78) ctx.fillStyle = '#f2e4c9';
    else if (r < 0.92) ctx.fillStyle = '#b59a70';
    else ctx.fillStyle = '#faf0dc';
    ctx.fillRect(x, y, w, h);
  }

  return finalizePs1Texture(c, repeatX, repeatY, true, 6, 1.0);
}

/**
 * Organic village ground dirt-trail overlay with soft feathered grass-to-soil edges.
 * Mapped over world region x: [-22, 22] (44m wide), z: [-31, 17] (48m deep).
 */
export function createVillageDirtOverlayTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(202607);

  const toX = (wx: number) => ((wx + 22) / 44) * size;
  const toY = (wz: number) => ((wz + 31) / 48) * size;

  const samplePolyline = (pts: Array<[number, number]>, steps = 28): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        out.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  };

  // Paint soft dappled organic strokes along a meandering trail
  const paintOrganicPath = (pts: Array<[number, number]>, radiusWorld: number) => {
    const samples = samplePolyline(pts, 26);
    const baseR = (radiusWorld / 46) * size;

    // 1. Wide soft mossy-ochre transition gradient (blending into afternoon turf)
    for (const [wx, wz] of samples) {
      const px = toX(wx) + (rand() - 0.5) * baseR * 0.55;
      const py = toY(wz) + (rand() - 0.5) * baseR * 0.55;
      const r = baseR * (1.35 + rand() * 0.55);
      const g = ctx.createRadialGradient(px, py, r * 0.1, px, py, r);
      g.addColorStop(0.0, 'rgba(138, 108, 72, 0.42)');
      g.addColorStop(0.55, 'rgba(98, 98, 56, 0.24)');
      g.addColorStop(1.0, 'rgba(64, 92, 48, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Warm compacted terracotta-sand earth mid band
    for (const [wx, wz] of samples) {
      const px = toX(wx) + (rand() - 0.5) * baseR * 0.38;
      const py = toY(wz) + (rand() - 0.5) * baseR * 0.38;
      const r = baseR * (0.9 + rand() * 0.38);
      const g = ctx.createRadialGradient(px, py, r * 0.12, px, py, r);
      g.addColorStop(0.0, 'rgba(178, 134, 88, 0.62)');
      g.addColorStop(0.65, 'rgba(148, 108, 70, 0.38)');
      g.addColorStop(1.0, 'rgba(128, 92, 58, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Sunlit golden-ochre worn center trail
    for (const [wx, wz] of samples) {
      const px = toX(wx) + (rand() - 0.5) * baseR * 0.22;
      const py = toY(wz) + (rand() - 0.5) * baseR * 0.22;
      const r = baseR * (0.58 + rand() * 0.22);
      const g = ctx.createRadialGradient(px, py, r * 0.08, px, py, r);
      g.addColorStop(0.0, 'rgba(208, 162, 108, 0.74)');
      g.addColorStop(0.7, 'rgba(176, 132, 84, 0.34)');
      g.addColorStop(1.0, 'rgba(156, 114, 72, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  // Paint soft organic clearing blob (plaza / stair landing / boardwalk foot)
  const paintOrganicPatch = (wx: number, wz: number, rxWorld: number, rzWorld: number) => {
    const cx = toX(wx);
    const cy = toY(wz);
    const rx = (rxWorld / 44) * size;
    const ry = (rzWorld / 48) * size;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const dist = 0.25 + rand() * 0.65;
      const px = cx + Math.cos(a) * rx * dist;
      const py = cy + Math.sin(a) * ry * dist;
      const r = ((rx + ry) * 0.5) * (0.46 + rand() * 0.26);
      const g = ctx.createRadialGradient(px, py, r * 0.1, px, py, r);
      g.addColorStop(0.0, 'rgba(226, 204, 160, 0.34)');
      g.addColorStop(0.62, 'rgba(196, 182, 134, 0.16)');
      g.addColorStop(1.0, 'rgba(116, 192, 92, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, Math.max(rx, ry) * 0.92);
    core.addColorStop(0.0, 'rgba(242, 224, 184, 0.68)');
    core.addColorStop(0.62, 'rgba(222, 198, 154, 0.36)');
    core.addColorStop(1.0, 'rgba(192, 178, 128, 0.0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 1.15, ry * 1.15, 0.08, 0, Math.PI * 2);
    ctx.fill();
  };

  // Organic village soil network
  paintOrganicPatch(0, 1.4, 5.2, 4.4); // Central Balai-Balai clearing
  paintOrganicPatch(0, -3.4, 3.2, 2.3); // Rumah Panggung stair landing
  paintOrganicPath([
    [0, -4.4],
    [0, -1.6],
    [0, 2.0],
    [0.2, 6.2],
    [-0.1, 10.6],
    [0.3, 15.2],
  ], 1.75); // Main north-south trail
  paintOrganicPath([
    [-2.5, 0.3],
    [-5.6, -0.7],
    [-9.2, -1.3],
    [-12.6, -1.2],
  ], 1.25); // West winding path to Dermaga MediaWiki
  paintOrganicPath([
    [2.5, 0.3],
    [5.8, -0.6],
    [9.4, -1.3],
    [12.4, -1.2],
  ], 1.25); // East winding path to Mercusuar Bahasa
  paintOrganicPath([
    [-2.4, 3.2],
    [-5.6, 4.3],
    [-8.6, 5.7],
    [-10.8, 6.6],
  ], 1.2); // Lower-west path to Ruang Kompas
  paintOrganicPath([
    [2.4, 3.2],
    [5.6, 4.3],
    [8.6, 5.7],
    [10.8, 6.6],
  ], 1.2); // Lower-east path to Balai Panduan
  paintOrganicPath([
    [1.8, -3.5],
    [6.6, -5.8],
    [9.2, -10.8],
    [10.6, -17.5],
    [12.5, -23.0],
    [14.0, -27.8],
  ], 1.3); // Scenic curving coastal trail toward wooden Pinisi jetty

  // Smooth organic soil grain, damp crevices, river pebbles & creeping moss (no blocky 128x128 squares!)
  ctx.globalCompositeOperation = 'source-atop';
  const imgData = ctx.getImageData(0, 0, size, size);
  const pxData = imgData.data;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      if (pxData[i + 3] < 8) continue;
      const u = x / size;
      const soilN = fbmTile(u, v, 8, 211);
      const fineN = fbmTile(u, v, 24, 307);
      const speck = hashTile(x, y, size, 773);
      const shade = 0.80 + soilN * 0.22 + fineN * 0.14 + (speck - 0.5) * 0.12;
      pxData[i] = Math.max(0, Math.min(255, Math.round(pxData[i] * shade + (fineN - 0.5) * 12)));
      pxData[i + 1] = Math.max(0, Math.min(255, Math.round(pxData[i + 1] * shade * 0.96 + (soilN - 0.5) * 10)));
      pxData[i + 2] = Math.max(0, Math.min(255, Math.round(pxData[i + 2] * shade * 0.9 + (speck - 0.5) * 8)));
    }
  }
  ctx.putImageData(imgData, 0, 0);

  for (let i = 0; i < 1200; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const r = rand();
    if (r < 0.34) ctx.fillStyle = 'rgba(96, 68, 44, 0.32)';
    else if (r < 0.64) ctx.fillStyle = 'rgba(186, 152, 112, 0.26)';
    else if (r < 0.82) ctx.fillStyle = 'rgba(78, 106, 56, 0.28)';
    else if (r < 0.94) ctx.fillStyle = 'rgba(138, 126, 108, 0.38)';
    else ctx.fillStyle = 'rgba(208, 188, 158, 0.32)';
    const s = 0.55 + rand() * 1.4;
    ctx.beginPath();
    ctx.ellipse(px, py, s * (0.8 + rand() * 0.55), s * 0.72, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  return finalizeHiDefGroundTexture(canvas, 1, 1);
}

/** Warm honey-teak / ironwood planks for Rumah Panggung & Balai-Balai */
export function createWoodPlankTexture(
  base = '#9a5b2c',
  light = '#b87139',
  dark = '#693918',
  repeatX = 2,
  repeatY = 2,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const rand = seededRandom(5513);

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 64, 64);

  // Horizontal planks
  for (let py = 0; py < 64; py += 16) {
    ctx.fillStyle = (py / 16) % 2 === 0 ? base : light;
    ctx.fillRect(0, py, 64, 15);
    // Grain streaks
    for (let g = 0; g < 18; g++) {
      const gx = Math.floor(rand() * 64);
      const gy = py + 1 + Math.floor(rand() * 13);
      const gw = 4 + Math.floor(rand() * 10);
      ctx.fillStyle = rand() > 0.5 ? light : dark;
      ctx.fillRect(gx, gy, gw, 1);
    }
    // Plank seam
    ctx.fillStyle = dark;
    ctx.fillRect(0, py + 15, 64, 1);
    // Highlight bevel
    ctx.fillStyle = 'rgba(255, 224, 178, 0.25)';
    ctx.fillRect(0, py, 64, 1);
    // Vertical plank joint & iron pegs
    const jx = ((py / 16) * 23 + 12) % 56;
    ctx.fillStyle = dark;
    ctx.fillRect(jx, py, 1, 16);
    ctx.fillStyle = '#3b1e0a';
    ctx.fillRect(jx - 3, py + 3, 2, 2);
    ctx.fillRect(jx + 2, py + 11, 2, 2);
  }

  return finalizePs1Texture(c, repeatX, repeatY, true, 6, 0.95);
}

/** Glossy varnished terracotta-mahogany sirap shingles (90s SGI plastic-gloss roofs) */
export function createRoofShingleTexture(repeatX = 4, repeatY = 3): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const rand = seededRandom(7733);

  ctx.fillStyle = '#8e3226';
  ctx.fillRect(0, 0, 128, 128);

  const rowH = 16;
  for (let row = 0; row < 8; row++) {
    const y = row * rowH;
    const shift = (row % 2) * 8;
    for (let x = -16; x < 144; x += 16) {
      const r = rand();
      ctx.fillStyle =
        r < 0.25 ? '#a63e2e' : r < 0.55 ? '#8e3226' : r < 0.8 ? '#75251d' : '#b84c35';
      ctx.fillRect(x + shift, y, 15, rowH - 2);
      // Glossy specular top bevel highlight (pre-rendered plastic sheen)
      ctx.fillStyle = 'rgba(255, 204, 166, 0.34)';
      ctx.fillRect(x + shift + 1, y + 1, 13, 2);
      ctx.fillStyle = 'rgba(24, 8, 14, 0.45)';
      ctx.fillRect(x + shift, y + rowH - 2, 16, 2);
      ctx.fillRect(x + shift, y, 1, rowH);
    }
  }

  return finalizePs2Texture(c, repeatX, repeatY, true, 6, 1.0);
}

/** Authentic Bugis Timpa' Laja' triangular stepped carved gable panel */
export function createTimpaLajaTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);

  ctx.fillStyle = '#5c2d16';
  ctx.fillRect(0, 0, 64, 64);

  // Cream & gold horizontal decorative ribs representing noble stepped layers
  const bands = [
    {y: 4, h: 6, col: '#f5efe1'},
    {y: 12, h: 4, col: '#f5be36'},
    {y: 20, h: 6, col: '#f5efe1'},
    {y: 28, h: 4, col: '#f5be36'},
    {y: 36, h: 6, col: '#f5efe1'},
    {y: 44, h: 4, col: '#f5be36'},
    {y: 52, h: 8, col: '#401c0b'},
  ];
  for (const b of bands) {
    ctx.fillStyle = b.col;
    ctx.fillRect(0, b.y, 64, b.h);
  }

  // Carved diamond floral lattice (bunga paré) in center
  for (let x = 8; x < 64; x += 12) {
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(x, 16, 4, 4);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(x + 1, 17, 2, 2);

    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(x, 32, 4, 4);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(x + 1, 33, 2, 2);
  }

  // Center sun emblem
  ctx.fillStyle = '#f5be36';
  ctx.fillRect(26, 22, 12, 12);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(29, 25, 6, 6);

  return finalizePs1Texture(c, 1, 1, true, 6, 0.9);
}

/** Crisp unfiltered PS1 nearest-neighbor texture helper with heavy 4x4 Bayer dithering */
function finalizePs2Texture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
  ditherLevels = 6,
  ditherStrength = 0.92,
  alphaCutout = false,
): THREE.CanvasTexture {
  const src =
    ditherLevels > 0
      ? ditherAndQuantizeCanvas(canvas, ditherLevels, ditherStrength, alphaCutout)
      : canvas;
  const tex = new THREE.CanvasTexture(src);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX > 1 || repeatY > 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Authentic Bugis Lipa' Sabbe checkered plaid silk sarong texture (PS2 detail) */
export function createSarongTexture(
  primary: string,
  secondary: string,
  stripe = '#facc15',
  repeatX = 2,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 128, 128);

  // Broad checkered bands (horizontal + vertical)
  ctx.fillStyle = secondary;
  ctx.globalAlpha = 0.72;
  ctx.fillRect(0, 16, 128, 28);
  ctx.fillRect(0, 76, 128, 28);
  ctx.fillRect(16, 0, 28, 128);
  ctx.fillRect(76, 0, 28, 128);

  // Soft darker intersections for woven depth
  ctx.globalAlpha = 0.36;
  ctx.fillStyle = '#09090b';
  ctx.fillRect(16, 16, 28, 28);
  ctx.fillRect(76, 16, 28, 28);
  ctx.fillRect(16, 76, 28, 28);
  ctx.fillRect(76, 76, 28, 28);

  // Soft vertical silk fold shading (PS2 baked drape)
  for (let x = 0; x < 128; x += 16) {
    const fold = ctx.createLinearGradient(x, 0, x + 16, 0);
    fold.addColorStop(0, 'rgba(0,0,0,0.14)');
    fold.addColorStop(0.5, 'rgba(255,255,255,0.09)');
    fold.addColorStop(1, 'rgba(0,0,0,0.14)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = fold;
    ctx.fillRect(x, 0, 16, 128);
  }

  // Crisp golden silk accent threads (benang emas)
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = stripe;
  ctx.fillRect(0, 12, 128, 3);
  ctx.fillRect(0, 46, 128, 2);
  ctx.fillRect(0, 72, 128, 3);
  ctx.fillRect(0, 106, 128, 2);

  ctx.fillRect(12, 0, 3, 128);
  ctx.fillRect(46, 0, 2, 128);
  ctx.fillRect(72, 0, 3, 128);
  ctx.fillRect(106, 0, 2, 128);

  // Bottom hem embroidered gold diamond border (tepi emas)
  ctx.fillStyle = '#fde047';
  ctx.fillRect(0, 117, 128, 6);
  ctx.fillStyle = '#92400e';
  for (let x = 4; x < 128; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x + 3, 118);
    ctx.lineTo(x + 6, 120);
    ctx.lineTo(x + 3, 122);
    ctx.lineTo(x, 120);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 123, 128, 5);

  // Fine woven silk diagonal sheen
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = '#ffffff';
  for (let y = 0; y < 128; y += 4) {
    for (let x = (y % 8 === 0 ? 0 : 2); x < 128; x += 4) {
      ctx.fillRect(x, y, 2, 1);
    }
  }
  ctx.globalAlpha = 1;

  return finalizePs2Texture(canvas, repeatX, repeatY, true, 6, 0.9);
}

/** Black woven Songkok Recca (To Bone) cap with crisp gold embroidery bands (PS2 detail) */
export function createSongkokTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;

  const bg = ctx.createLinearGradient(0, 0, 0, 64);
  bg.addColorStop(0, '#23232c');
  bg.addColorStop(0.65, '#121218');
  bg.addColorStop(1, '#0b0b0f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 64);

  // Fine lontar palm-fiber weave texture
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < 64; y += 3) {
    for (let x = (y % 6 === 0 ? 0 : 3); x < 128; x += 6) {
      ctx.fillRect(x, y, 3, 1);
    }
  }

  // Prominent golden Songkok Recca main band (garis emas)
  const goldGrad = ctx.createLinearGradient(0, 42, 0, 56);
  goldGrad.addColorStop(0, '#fef08a');
  goldGrad.addColorStop(0.5, '#f59e0b');
  goldGrad.addColorStop(1, '#b45309');
  ctx.fillStyle = goldGrad;
  ctx.fillRect(0, 42, 128, 12);

  // Secondary upper gold pinstripe
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 26, 128, 4);
  ctx.fillStyle = '#fef9c3';
  ctx.fillRect(0, 26, 128, 1);

  // Fine woven diamond motifs along main gold band
  ctx.fillStyle = '#78350f';
  for (let x = 4; x < 128; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x + 4, 44);
    ctx.lineTo(x + 8, 48);
    ctx.lineTo(x + 4, 52);
    ctx.lineTo(x, 48);
    ctx.closePath();
    ctx.fill();
  }

  return finalizePs2Texture(canvas, 1, 1, true, 6, 0.85);
}

/** Smooth expressive PS2-era character face texture with soft gradients & double catchlights */
export function createFaceTexture(
  skinHex: string,
  opts: {isFemale?: boolean; isAtmin?: boolean; isGlitch?: boolean} = {},
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 128, 128);
  const skinShade = ctx.createRadialGradient(64, 52, 14, 64, 64, 72);
  skinShade.addColorStop(0, 'rgba(255,244,230,0.22)');
  skinShade.addColorStop(0.7, 'rgba(255,255,255,0)');
  skinShade.addColorStop(1, 'rgba(110,55,25,0.18)');
  ctx.fillStyle = skinShade;
  ctx.fillRect(0, 0, 128, 128);

  if (opts.isGlitch) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(20, 44, 32, 20);
    ctx.fillRect(76, 44, 32, 20);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(28, 48, 16, 12);
    ctx.fillRect(84, 48, 16, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(28, 48, 8, 8);
    ctx.fillRect(84, 48, 8, 8);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(32, 88, 64, 8);
    return finalizePs2Texture(canvas, 1, 1);
  }

  // Soft rosy blended cheeks
  const cheekColor = opts.isFemale ? 'rgba(244, 114, 182, 0.45)' : 'rgba(234, 126, 102, 0.28)';
  for (const cx of [26, 102]) {
    const blush = ctx.createRadialGradient(cx, 80, 2, cx, 80, 17);
    blush.addColorStop(0, cheekColor);
    blush.addColorStop(1, 'rgba(244,114,182,0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.ellipse(cx, 80, 17, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive curved eyebrows
  ctx.strokeStyle = '#2a1a14';
  ctx.lineCap = 'round';
  ctx.lineWidth = opts.isFemale ? 3.5 : 5;
  ctx.beginPath();
  ctx.moveTo(26, 40);
  ctx.quadraticCurveTo(38, 34, 50, 39);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(78, 39);
  ctx.quadraticCurveTo(90, 34, 102, 40);
  ctx.stroke();

  // PS2-era crisp rounded eyes with sclera, gradient iris, pupil & double catchlights
  for (const [ex, ey] of [
    [38, 62],
    [90, 62],
  ]) {
    ctx.fillStyle = '#fffdf9';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 14, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    const irisGrad = ctx.createLinearGradient(ex, ey - 12, ex, ey + 12);
    irisGrad.addColorStop(0, '#160f0e');
    irisGrad.addColorStop(0.55, opts.isFemale ? '#542a3c' : '#2d2638');
    irisGrad.addColorStop(1, opts.isFemale ? '#a85a76' : '#58627a');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(ex, ey + 1, 11.5, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#140d0c';
    ctx.beginPath();
    ctx.ellipse(ex, ey + 1, 5.8, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex - 4.5, ey - 5, 4.2, 4.6, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + 4.8, ey + 6.5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1b110f';
    ctx.lineWidth = opts.isFemale ? 4.5 : 3.8;
    ctx.beginPath();
    ctx.arc(ex, ey + 2, 14.5, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    if (opts.isFemale) {
      const lashDir = ex < 64 ? -1 : 1;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(ex + lashDir * 12, ey - 5);
      ctx.lineTo(ex + lashDir * 18, ey - 9);
      ctx.stroke();
    }
  }

  // Soft sculpted nose shadow
  ctx.fillStyle = 'rgba(130, 62, 28, 0.25)';
  ctx.beginPath();
  ctx.ellipse(64, 77, 4.5, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm curved smile
  ctx.strokeStyle = opts.isFemale ? '#c83e63' : '#733222';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(50, 91);
  ctx.quadraticCurveTo(64, 102, 78, 91);
  ctx.stroke();

  if (opts.isFemale) {
    ctx.fillStyle = 'rgba(244, 114, 140, 0.35)';
    ctx.beginPath();
    ctx.ellipse(64, 96, 11, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (opts.isAtmin) {
    // Confident thin vintage mustache for Atmin elder look
    ctx.strokeStyle = '#241812';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(46, 85);
    ctx.quadraticCurveTo(64, 80, 82, 85);
    ctx.stroke();
  }

  return finalizePs2Texture(canvas, 1, 1);
}

/** Colorful woven Bugis tikar mat for the central Balai-Balai under the tree */
export function createWovenMatTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);

  ctx.fillStyle = '#d9b56a';
  ctx.fillRect(0, 0, 64, 64);

  // Border weave
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(2, 2, 60, 4);
  ctx.fillRect(2, 58, 60, 4);
  ctx.fillRect(2, 2, 4, 60);
  ctx.fillRect(58, 2, 4, 60);

  ctx.fillStyle = '#047857';
  ctx.fillRect(8, 8, 48, 4);
  ctx.fillRect(8, 52, 48, 4);

  // Diamond motifs in center
  for (let y = 16; y < 48; y += 16) {
    for (let x = 16; x < 48; x += 16) {
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(x + 4, y + 2, 8, 12);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + 6, y + 4, 4, 8);
      ctx.fillStyle = '#047857';
      ctx.fillRect(x + 7, y + 6, 2, 4);
    }
  }

  return finalizePs1Texture(c, 1, 1, true, 6, 0.92);
}

/** Weathered ancient tropical banyan bark (deep dark fissures, gray-brown ridges, faint aged lichen — zero neon green) */
export function createTreeBarkTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const rand = seededRandom(3344);

  ctx.fillStyle = '#36271e';
  ctx.fillRect(0, 0, 128, 128);

  // Longitudinal gnarly fibrous ridges and deep crevices
  for (let x = 0; x < 128; x += 5) {
    const shadeRoll = rand();
    const baseCol =
      shadeRoll < 0.25 ? '#2b1e16' : shadeRoll < 0.55 ? '#453328' : shadeRoll < 0.8 ? '#584437' : '#685547';
    ctx.fillStyle = baseCol;
    const ridgeW = 3 + Math.floor(rand() * 3);
    ctx.fillRect(x, 0, ridgeW, 128);

    // Subtle sun-bleached woody highlight edge on aged ridge
    ctx.fillStyle = 'rgba(176, 152, 128, 0.22)';
    ctx.fillRect(x + ridgeW - 1, 0, 1, 128);

    // Deep dark vertical fissures & twisted knots
    for (let y = 0; y < 128; y += 8) {
      if (rand() > 0.34) {
        ctx.fillStyle = '#18100c';
        const drift = Math.floor(rand() * 3) - 1;
        ctx.fillRect(x + Math.max(0, drift), y, 1 + (rand() > 0.55 ? 1 : 0), 6 + Math.floor(rand() * 6));
      }
      // Occasional horizontal bark crack or aged scar
      if (rand() > 0.82) {
        ctx.fillStyle = '#20150f';
        ctx.fillRect(x, y + 3, 5, 1);
      }
      // Faint dry gray-taupe lichen flecks (authentic old tree bark patina)
      if (rand() > 0.88) {
        ctx.fillStyle = 'rgba(148, 140, 124, 0.34)';
        ctx.fillRect(x + 1, y + 2, 2 + Math.floor(rand() * 2), 2);
      }
    }
  }

  return finalizePs2Texture(c, 2, 2, true, 6, 1.0);
}

/** Packed dark earth, humus, dry fallen leaves & rootlets beneath the ancient banyan tree */
export function createOldTreeSoilTexture(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const macro = fbmTile(u, v, 4, 419);
      const mid = fbmTile(u, v, 12, 503);
      const micro = fbmTile(u, v, 24, 617);
      const grit = hashTile(x, y, size, 881);

      let r = 46 + macro * 26 + mid * 20 + micro * 15 + (grit - 0.5) * 14;
      let g = 33 + macro * 18 + mid * 14 + micro * 11 + (grit - 0.5) * 11;
      let b = 22 + macro * 12 + mid * 9 + micro * 8 + (grit - 0.5) * 8;

      if (macro > 0.62 && mid > 0.52) {
        const mMix = Math.min(0.62, (macro - 0.62) * 2.6 * (mid - 0.52) * 2.4);
        r = r * (1 - mMix) + 46 * mMix;
        g = g * (1 - mMix) + 68 * mMix;
        b = b * (1 - mMix) + 32 * mMix;
      }

      const i = (y * size + x) * 4;
      d[i] = Math.max(0, Math.min(255, Math.round(r)));
      d[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
      d[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const rand = seededRandom(5591);
  for (let i = 0; i < 480; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.8 + rand() * 2.4;
    const roll = rand();
    ctx.fillStyle =
      roll < 0.35
        ? 'rgba(30, 20, 14, 0.40)'
        : roll < 0.68
          ? 'rgba(84, 62, 42, 0.34)'
          : 'rgba(118, 98, 76, 0.36)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.lineCap = 'round';
  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const ang = rand() * Math.PI * 2;
    const len = 5 + rand() * 13;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(66, 46, 30, 0.65)' : 'rgba(98, 72, 48, 0.56)';
    ctx.lineWidth = 0.9 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  for (let i = 0; i < 140; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const roll = rand();
    ctx.fillStyle =
      roll < 0.35
        ? 'rgba(104, 72, 42, 0.72)'
        : roll < 0.72
          ? 'rgba(138, 102, 54, 0.68)'
          : 'rgba(82, 62, 38, 0.64)';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * Math.PI);
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.6 + rand() * 1.8, 1.4 + rand() * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return finalizeHiDefGroundTexture(c, 2, 2);
}

/** Rich glossy afternoon emerald-jade tropical canopy texture (SGI slightly varnished leaf clusters) */
export function createLeafClusterTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const rand = seededRandom(8812);

  ctx.fillStyle = '#1f592c';
  ctx.fillRect(0, 0, 128, 128);

  for (let i = 0; i < 280; i++) {
    const x = Math.floor(rand() * 120);
    const y = Math.floor(rand() * 120);
    const rx = 3 + Math.floor(rand() * 6);
    const ry = 2 + Math.floor(rand() * 4);
    const r = rand();
    ctx.fillStyle =
      r < 0.25 ? '#164222' : r < 0.58 ? '#246632' : r < 0.84 ? '#368036' : '#69a642';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    if (r > 0.78) {
      ctx.fillStyle = 'rgba(255, 224, 148, 0.26)';
      ctx.fillRect(x - 1, y - 1, 2, 1);
    }
  }

  return finalizePs2Texture(c, 2, 2, true, 6, 1.05);
}

/** Corkboard Mading texture with colorful pinned notes */
export function createMadingBoardTexture(postCount = 0): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 48);

  // Wooden frame border
  ctx.fillStyle = '#5c3114';
  ctx.fillRect(0, 0, 64, 48);
  ctx.fillStyle = '#c98842';
  ctx.fillRect(4, 4, 56, 40);

  // Cork speckles
  const rand = seededRandom(1234);
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = rand() > 0.5 ? '#b37230' : '#dea054';
    ctx.fillRect(5 + Math.floor(rand() * 54), 5 + Math.floor(rand() * 38), 2, 2);
  }

  const notes = [
    {x: 8, y: 8, w: 14, h: 13, bg: '#fef08a', pin: '#ef4444'},
    {x: 26, y: 7, w: 14, h: 15, bg: '#f8fafc', pin: '#0284c7'},
    {x: 44, y: 10, w: 12, h: 12, bg: '#bfdbfe', pin: '#f59e0b'},
    {x: 11, y: 26, w: 16, h: 13, bg: '#bbf7d0', pin: '#ef4444'},
    {x: 32, y: 27, w: 18, h: 12, bg: '#fed7aa', pin: '#9333ea'},
  ];
  const visible = postCount > 0 ? notes.length : 4;
  for (let i = 0; i < visible; i++) {
    const n = notes[i];
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(n.x + 1, n.y + 1, n.w, n.h);
    ctx.fillStyle = n.bg;
    ctx.fillRect(n.x, n.y, n.w, n.h);
    ctx.fillStyle = 'rgba(15,23,42,0.35)';
    ctx.fillRect(n.x + 2, n.y + 5, n.w - 4, 1);
    ctx.fillRect(n.x + 2, n.y + 8, Math.max(4, n.w - 6), 1);
    ctx.fillStyle = n.pin;
    ctx.fillRect(n.x + Math.floor(n.w / 2) - 1, n.y + 1, 2, 2);
  }

  return finalizePs1Texture(c, 1, 1);
}

/** Carved wooden & gold Leaderboard Trophy Board */
export function createLeaderboardBoardTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 48);

  ctx.fillStyle = '#3b2414';
  ctx.fillRect(0, 0, 64, 48);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(4, 4, 56, 40);

  // Gold header line
  ctx.fillStyle = '#facc15';
  ctx.fillRect(6, 6, 52, 2);
  ctx.fillRect(6, 40, 52, 2);

  // Pixel trophy icon
  ctx.fillStyle = '#facc15';
  ctx.fillRect(9, 13, 12, 8);
  ctx.fillRect(7, 14, 2, 4);
  ctx.fillRect(21, 14, 2, 4);
  ctx.fillRect(13, 21, 4, 6);
  ctx.fillRect(10, 27, 10, 3);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(11, 14, 3, 4);

  // Top 3 rank bars
  ctx.fillStyle = '#facc15';
  ctx.fillRect(27, 13, 27, 5);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(27, 21, 21, 5);
  ctx.fillStyle = '#fb923c';
  ctx.fillRect(27, 29, 15, 5);

  return finalizePs1Texture(c, 1, 1);
}

/** Dramatic Bryce 3D / LightWave 3D late-afternoon sky dome gradient (cobalt-indigo -> violet -> rose -> molten gold) */
export function createSkyGradientTexture(isLight = true): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  if (isLight) {
    grad.addColorStop(0.0, '#142454');
    grad.addColorStop(0.18, '#283d78');
    grad.addColorStop(0.34, '#59588f');
    grad.addColorStop(0.47, '#9e6b87');
    grad.addColorStop(0.56, '#d98f75');
    grad.addColorStop(0.64, '#f5ba7d');
    grad.addColorStop(0.71, '#ffe0a8');
    grad.addColorStop(0.78, '#c98e89');
    grad.addColorStop(0.88, '#665b80');
    grad.addColorStop(1.0, '#2a2f52');
  } else {
    grad.addColorStop(0.0, '#0a1230');
    grad.addColorStop(0.24, '#1b2654');
    grad.addColorStop(0.44, '#473668');
    grad.addColorStop(0.58, '#874c66');
    grad.addColorStop(0.68, '#bd6f5e');
    grad.addColorStop(0.75, '#d99870');
    grad.addColorStop(0.86, '#4c4669');
    grad.addColorStop(1.0, '#1c203d');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  // Subtle painted Bryce 3D stratified dusk cloud streaks near horizon
  const rand = seededRandom(1997);
  for (let i = 0; i < 24; i++) {
    const cy = 96 + rand() * 88;
    const cx = rand() * 128;
    const rw = 24 + rand() * 44;
    const rh = 3 + rand() * 7;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, rw);
    if (cy > 142) {
      g.addColorStop(0, 'rgba(255, 214, 152, 0.22)');
      g.addColorStop(1, 'rgba(255, 160, 110, 0)');
    } else {
      g.addColorStop(0, 'rgba(196, 134, 164, 0.16)');
      g.addColorStop(1, 'rgba(72, 58, 108, 0)');
    }
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, rh / rw);
    ctx.beginPath();
    ctx.arc(0, 0, rw, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

/**
 * Baked village ground ambient occlusion & diagonal late-afternoon cast shadows
 * matching the fixed low afternoon sun at (+30, +14, -12).
 * Mapped over world region x: [-24, 24] (48m wide), z: [-32, 18] (50m deep).
 */
export function createBakedGroundShadowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const toX = (wx: number) => ((wx + 24) / 48) * size;
  const toY = (wz: number) => ((wz + 32) / 50) * size;

  const paintSoftEllipse = (
    wx: number,
    wz: number,
    rxWorld: number,
    rzWorld: number,
    rotRad: number,
    alpha: number,
    color = '22, 18, 48',
  ) => {
    const cx = toX(wx);
    const cy = toY(wz);
    const rx = (rxWorld / 48) * size;
    const rz = (rzWorld / 50) * size;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotRad);
    ctx.scale(1, rz / Math.max(1, rx));
    const g = ctx.createRadialGradient(0, 0, rx * 0.14, 0, 0, rx);
    g.addColorStop(0.0, `rgba(${color}, ${alpha})`);
    g.addColorStop(0.62, `rgba(${color}, ${(alpha * 0.58).toFixed(3)})`);
    g.addColorStop(1.0, `rgba(${color}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Deep cool-indigo baked shadow directly beneath Rumah Panggung elevated stilt bay (awa bola)
  paintSoftEllipse(0, -17.7, 5.9, 10.6, 0, 0.58, '16, 12, 38');
  // Dramatic diagonal cast shadow stretching southwest from Rumah Panggung toward (-X, +Z)
  paintSoftEllipse(-8.2, -13.5, 9.8, 7.6, -0.42, 0.38, '24, 18, 52');

  // Grand sacred Banyan canopy wide dappled cast shadow + root AO
  paintSoftEllipse(-2.75, 0.65, 2.4, 2.2, 0, 0.52, '14, 18, 36');
  paintSoftEllipse(-6.6, 2.4, 7.6, 5.6, -0.35, 0.38, '18, 20, 48');

  // Balai-Balai contact + cast shadow
  paintSoftEllipse(0.25, 1.65, 2.6, 1.9, 0, 0.44, '18, 16, 42');
  paintSoftEllipse(-1.4, 2.4, 2.8, 1.6, -0.35, 0.28, '24, 20, 52');

  // 4 Side Pavilions baked contact AO + stretched afternoon cast shadows
  // Dermaga MediaWiki (-13.2, -1.6)
  paintSoftEllipse(-13.2, -1.6, 2.7, 2.2, 0, 0.48, '18, 16, 42');
  paintSoftEllipse(-16.2, -0.1, 3.8, 2.1, -0.38, 0.34, '24, 18, 52');
  // Mercusuar Bahasa (13.2, -1.6) — tall dramatic diagonal tower shadow!
  paintSoftEllipse(13.2, -1.6, 2.5, 2.5, 0, 0.48, '18, 16, 42');
  paintSoftEllipse(8.2, 0.8, 6.2, 1.8, -0.44, 0.32, '24, 18, 52');
  // Ruang Kompas (-11.4, 6.4)
  paintSoftEllipse(-11.4, 6.4, 2.8, 2.5, 0, 0.46, '18, 16, 42');
  paintSoftEllipse(-14.6, 7.8, 3.4, 2.0, -0.38, 0.3, '24, 18, 52');
  // Balai Panduan (11.4, 6.4)
  paintSoftEllipse(11.4, 6.4, 2.7, 2.2, 0, 0.46, '18, 16, 42');
  paintSoftEllipse(8.4, 7.8, 3.8, 2.1, -0.38, 0.32, '24, 18, 52');

  // Mading & Leaderboard boards
  paintSoftEllipse(-6.9, -4.1, 1.9, 1.1, 0.3, 0.42, '20, 16, 42');
  paintSoftEllipse(-8.8, -3.2, 2.4, 0.95, -0.35, 0.28, '24, 18, 52');
  paintSoftEllipse(6.9, -4.1, 1.9, 1.1, -0.3, 0.42, '20, 16, 42');
  paintSoftEllipse(5.0, -3.2, 2.4, 0.95, -0.35, 0.28, '24, 18, 52');

  // South Gapura gate arch & coastal lamps
  paintSoftEllipse(-3.6, 12.2, 1.2, 1.2, 0, 0.44, '18, 16, 42');
  paintSoftEllipse(3.6, 12.2, 1.2, 1.2, 0, 0.44, '18, 16, 42');
  paintSoftEllipse(-1.2, 13.4, 4.4, 1.4, -0.35, 0.26, '24, 18, 52');

  // Perimeter tree rim vignetting shadow (frames the glowing golden courtyard!)
  paintSoftEllipse(-22, -2, 8, 20, 0, 0.34, '14, 16, 38');
  paintSoftEllipse(22, -2, 8, 20, 0, 0.28, '14, 16, 38');

  const dithered = ditherAndQuantizeCanvas(canvas, 5, 0.9, false, 128, 128);
  const tex = new THREE.CanvasTexture(dithered);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Mid-1990s PS1 faked volumetric cone shader (tapered low-poly lighthouse beacon / sunbeam):
 * Uses crisp 4x4 Bayer ordered dithering alpha gradients instead of smooth modern fades.
 */
export function createVolumetricShaftMaterial(
  colorHex = '#ffcf82',
  opacity = 0.22,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: {value: new THREE.Color(colorHex)},
      uOpacity: {value: opacity},
      uTime: {value: 0},
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      float bayer4(vec2 p) {
        vec2 i = mod(floor(p), 4.0);
        float idx = i.x + i.y * 4.0;
        if (idx < 0.5) return 0.0 / 16.0;
        if (idx < 1.5) return 8.0 / 16.0;
        if (idx < 2.5) return 2.0 / 16.0;
        if (idx < 3.5) return 10.0 / 16.0;
        if (idx < 4.5) return 12.0 / 16.0;
        if (idx < 5.5) return 4.0 / 16.0;
        if (idx < 6.5) return 14.0 / 16.0;
        if (idx < 7.5) return 6.0 / 16.0;
        if (idx < 8.5) return 3.0 / 16.0;
        if (idx < 9.5) return 11.0 / 16.0;
        if (idx < 10.5) return 1.0 / 16.0;
        if (idx < 11.5) return 9.0 / 16.0;
        if (idx < 12.5) return 15.0 / 16.0;
        if (idx < 13.5) return 7.0 / 16.0;
        if (idx < 14.5) return 13.0 / 16.0;
        return 5.0 / 16.0;
      }

      void main() {
        float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewPos))), 1.25);
        float vertical = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
        float pulse = 0.9 + 0.1 * sin(uTime * 0.8 + vUv.x * 6.283);
        float grad = clamp(fresnel * vertical * pulse * 1.65, 0.0, 1.0);
        // Quantized stippled Bayer alpha-gradient fade (authentic PS1 transparency trick)
        float b = bayer4(gl_FragCoord.xy);
        float alphaStep = grad > b ? floor(grad * 4.0 + 0.5) / 4.0 : 0.0;
        if (alphaStep <= 0.01) discard;
        gl_FragColor = vec4(uColor, alphaStep * uOpacity * 2.15);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });
}

/** Crisp 64x64 2D billboard alpha-cutout card for Tomba-inspired trees/foliage tufts */
export function createBillboardFoliageCardTexture(
  variant: 'tree' | 'bush' | 'palm' = 'tree',
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const rand = seededRandom(variant === 'tree' ? 4011 : variant === 'bush' ? 4027 : 4051);
  ctx.clearRect(0, 0, 64, 64);

  if (variant === 'palm') {
    // Crisp splayed frond cutout tuft
    for (let i = 0; i < 9; i++) {
      const ang = -Math.PI * 0.88 + (i / 8) * Math.PI * 0.76;
      ctx.save();
      ctx.translate(32, 54);
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = i % 2 === 0 ? '#186b4f' : '#2f9e66';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-5, -18 - (i % 3) * 5);
      ctx.lineTo(0, -34 - (i % 2) * 8);
      ctx.lineTo(5, -18 - (i % 3) * 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7ce08f';
      ctx.fillRect(-1, -24, 2, 16);
      ctx.restore();
    }
  } else {
    const blobs = variant === 'tree' ? 14 : 11;
    const baseY = variant === 'tree' ? 28 : 38;
    const spreadY = variant === 'tree' ? 16 : 12;
    for (let i = 0; i < blobs; i++) {
      const cx = 14 + rand() * 36;
      const cy = baseY + (rand() - 0.5) * spreadY * 1.6;
      const rx = 8 + rand() * 8;
      const ry = 7 + rand() * 7;
      const roll = rand();
      ctx.fillStyle =
        roll < 0.28 ? '#11423b' : roll < 0.62 ? '#1f7a56' : roll < 0.86 ? '#3db36b' : '#96e878';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (variant === 'bush') {
      // Tiny moody Frutiger cyan & peach berry specks
      const berries = ['#52f2e0', '#ffd666', '#ff80a6'];
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = berries[i % berries.length];
        ctx.fillRect(14 + Math.floor(rand() * 34), 26 + Math.floor(rand() * 20), 3, 3);
      }
    }
  }

  return finalizePs2Texture(c, 1, 1, true, 5, 1.0, true);
}

/** Crisp 64x64 2D billboard alpha-cutout card for pixelated grass & wildflowers */
export function createBillboardGrassCardTexture(withFlower = false): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const rand = seededRandom(withFlower ? 7109 : 7103);
  ctx.clearRect(0, 0, 64, 64);

  for (let i = 0; i < 15; i++) {
    const bx = 6 + i * 3.6 + (rand() - 0.5) * 2;
    const h = 18 + rand() * 30;
    const lean = (rand() - 0.5) * 14;
    ctx.fillStyle = i % 3 === 0 ? '#185440' : i % 3 === 1 ? '#2e8f57' : '#6ed676';
    ctx.beginPath();
    ctx.moveTo(bx - 3, 64);
    ctx.lineTo(bx + lean, 64 - h);
    ctx.lineTo(bx + 3, 64);
    ctx.closePath();
    ctx.fill();
  }

  if (withFlower) {
    const petals = ['#ffe066', '#72f7eb', '#ff99b8', '#ffffff'];
    for (let i = 0; i < 5; i++) {
      const fx = 10 + i * 11 + Math.floor(rand() * 3);
      const fy = 18 + Math.floor(rand() * 18);
      ctx.fillStyle = petals[i % petals.length];
      ctx.fillRect(fx - 3, fy - 1, 7, 3);
      ctx.fillRect(fx - 1, fy - 3, 3, 7);
      ctx.fillStyle = '#ff9900';
      ctx.fillRect(fx - 1, fy - 1, 3, 3);
    }
  }

  return finalizePs2Texture(c, 1, 1, true, 5, 0.9, true);
}

/** Crisp 64x64 pixelated starburst light halo card for lanterns & Mercusuar crystal */
export function createBillboardLightGlowTexture(colorHex = '#ffdf85'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  ctx.clearRect(0, 0, 64, 64);

  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.28, colorHex);
  g.addColorStop(0.7, 'rgba(255, 195, 92, 0.42)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(32, 32, 30, 0, Math.PI * 2);
  ctx.fill();

  // Retro cross starburst rays
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(30, 4, 4, 56);
  ctx.fillRect(4, 30, 56, 4);
  ctx.fillStyle = colorHex;
  ctx.fillRect(28, 12, 8, 40);
  ctx.fillRect(12, 28, 40, 8);

  return finalizePs2Texture(c, 1, 1, true, 5, 1.15, false);
}

/**
 * Painterly low-resolution 2D misty distant Sulawesi forest panorama with soft atmospheric
 * fog fade and subtle organic grain (rendered in neutral sage-grayscale so time-of-day fog
 * colors tint it naturally across pagi, siang, sore, malam, and tengah malam).
 */
export function createDistantMistyForestTexture(
  variant: 'outer' | 'inner' = 'outer',
): THREE.CanvasTexture {
  const w = variant === 'outer' ? 360 : 384;
  const h = variant === 'outer' ? 96 : 112;
  const [c, ctx] = makeCanvas(w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, w, h);

  let s = variant === 'outer' ? 4219 : 8831;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };

  // Layer 1: Faint rolling misty hill crest behind the forest line
  ctx.fillStyle = variant === 'outer' ? 'rgba(206, 218, 214, 0.56)' : 'rgba(176, 198, 192, 0.62)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 6) {
    const t = x / w;
    const ridge =
      Math.sin(t * Math.PI * 5 + (variant === 'outer' ? 0.5 : 1.9)) * (h * 0.14) +
      Math.sin(t * Math.PI * 11 + 0.8) * (h * 0.06) +
      Math.cos(t * Math.PI * 23) * (h * 0.025);
    const y = h * (variant === 'outer' ? 0.44 : 0.52) - ridge;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Layer 2: Soft misty tall distant Lontar palm silhouettes peeking above the canopy
  const drawMistyPalm = (px: number, topY: number, scale: number, alpha: number, tone: string) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = tone;
    ctx.fillStyle = tone;
    ctx.lineWidth = Math.max(1.2, 2.0 * scale);
    const lean = (rand() - 0.5) * 8 * scale;
    ctx.beginPath();
    ctx.moveTo(px, h);
    ctx.quadraticCurveTo(px + lean * 0.5, (topY + h) * 0.54, px + lean, topY);
    ctx.stroke();

    const cx = px + lean;
    const cy = topY;
    const frondCount = 6;
    for (let f = 0; f < frondCount; f++) {
      const ang = (f / frondCount) * Math.PI * 2 + rand() * 0.25;
      const len = (5.5 + rand() * 3.5) * scale;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(
        cx + Math.cos(ang) * len * 0.6,
        cy + Math.sin(ang) * len * 0.55 - 1.5,
        cx + Math.cos(ang) * len,
        cy + Math.sin(ang) * len * 0.72 + 1.8 * scale,
      );
      ctx.lineWidth = Math.max(1.4, 2.2 * scale);
      ctx.stroke();
    }
    ctx.restore();
  };

  const palmCount = variant === 'outer' ? 20 : 26;
  for (let i = 0; i < palmCount; i++) {
    const px = (0.05 + (i / palmCount) * 0.9 + (rand() - 0.5) * 0.03) * w;
    const sc = (variant === 'outer' ? 0.78 : 0.95) + rand() * 0.42;
    const topY = h * (variant === 'outer' ? 0.14 : 0.18) + rand() * h * 0.24;
    drawMistyPalm(
      px,
      topY,
      sc,
      variant === 'outer' ? 0.36 + rand() * 0.16 : 0.52 + rand() * 0.22,
      variant === 'outer' ? '#b8cbc4' : '#7f9c92',
    );
  }

  // Layer 3: Soft overlapping tropical canopy domes (far misty band)
  const canopyFarCount = variant === 'outer' ? 54 : 62;
  for (let i = 0; i < canopyFarCount; i++) {
    const cx = (i / canopyFarCount) * w + (rand() - 0.5) * 8;
    const rx = (variant === 'outer' ? 9 : 8) + rand() * 11;
    const ry = rx * (0.62 + rand() * 0.42);
    const cy = h * (variant === 'outer' ? 0.52 : 0.58) + (rand() - 0.4) * h * 0.18;
    const shade = Math.round((variant === 'outer' ? 168 : 132) + rand() * 28);
    ctx.fillStyle = `rgba(${shade - 10}, ${shade + 6}, ${shade}, ${variant === 'outer' ? 0.62 : 0.78})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(cx + rx, h);
    ctx.lineTo(cx - rx, h);
    ctx.closePath();
    ctx.fill();
  }

  // Layer 4: Deeper foreground treeline silhouettes grounding the horizon edge
  const canopyNearCount = variant === 'outer' ? 44 : 56;
  for (let i = 0; i < canopyNearCount; i++) {
    const cx = (i / canopyNearCount) * w + (rand() - 0.5) * 7;
    const rx = 7 + rand() * 10;
    const ry = rx * (0.58 + rand() * 0.45);
    const cy = h * (variant === 'outer' ? 0.68 : 0.7) + (rand() - 0.35) * h * 0.16;
    const shade = Math.round((variant === 'outer' ? 132 : 92) + rand() * 24);
    ctx.fillStyle = `rgba(${shade - 12}, ${shade + 4}, ${shade - 2}, ${variant === 'outer' ? 0.78 : 0.92})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(cx + rx, h);
    ctx.lineTo(cx - rx, h);
    ctx.closePath();
    ctx.fill();
  }

  // Solid misty base skirt so there's never a hard alpha cutout at ground level
  const baseGrad = ctx.createLinearGradient(0, h * 0.56, 0, h);
  baseGrad.addColorStop(0, variant === 'outer' ? 'rgba(182, 200, 194, 0)' : 'rgba(116, 140, 132, 0)');
  baseGrad.addColorStop(0.55, variant === 'outer' ? 'rgba(202, 214, 212, 0.68)' : 'rgba(148, 168, 162, 0.56)');
  baseGrad.addColorStop(1, variant === 'outer' ? 'rgba(222, 230, 228, 0.94)' : 'rgba(196, 208, 204, 0.88)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, h * 0.56, w, h * 0.44);

  // Apply gentle low-resolution grain + atmospheric haze veil + soft coastal left/right edge fade
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    const vy = y / Math.max(1, h - 1);
    const mistLift = Math.pow(vy, 1.8) * (variant === 'outer' ? 0.36 : 0.22);
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const a = d[i + 3];
      if (a < 2) continue;

      // Soft horizontal fade at both open coastal arc ends so ocean vista opens seamlessly
      const ux = x / Math.max(1, w - 1);
      const edgeLeft = Math.min(1, ux / 0.09);
      const edgeRight = Math.min(1, (1 - ux) / 0.09);
      const edgeFade = Math.min(edgeLeft, edgeRight);
      const smoothEdge = edgeFade * edgeFade * (3 - 2 * edgeFade);

      // Subtle low-texture monochrome film grain + faint 4x4 Bayer texture
      const bayer = (BAYER_4X4[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 10;
      const grain = (rand() - 0.5) * 20 + bayer;

      d[i] = Math.max(0, Math.min(255, d[i] + (228 - d[i]) * mistLift + grain));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + (234 - d[i + 1]) * mistLift + grain));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + (236 - d[i + 2]) * mistLift + grain));
      d[i + 3] = Math.round(a * smoothEdge);
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a real photographic botanical image on a solid pure white background into a crisp
 * PS1 2D alpha-cutout card texture using border flood-fill keying, optional tight bounding-box
 * crop, NearestFilter, and 4x4 Bayer ordered dithering.
 */
function buildPhotoCutoutCanvas(
  img: HTMLImageElement,
  targetW: number,
  targetH: number,
  cropTight: boolean,
  ditherLevels = 7,
  ditherStrength = 0.72,
): HTMLCanvasElement {
  const workMax = 256;
  const scale = Math.min(1, workMax / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const sw = Math.max(8, Math.round((img.naturalWidth || workMax) * scale));
  const sh = Math.max(8, Math.round((img.naturalHeight || workMax) * scale));

  const work = document.createElement('canvas');
  work.width = sw;
  work.height = sh;
  const wctx = work.getContext('2d')!;
  wctx.imageSmoothingEnabled = true;
  wctx.imageSmoothingQuality = 'high';
  wctx.drawImage(img, 0, 0, sw, sh);

  const raw = wctx.getImageData(0, 0, sw, sh);
  const px = raw.data;
  const total = sw * sh;
  const bg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isNearWhite = (idx: number) => {
    const o = idx * 4;
    const r = px[o];
    const g = px[o + 1];
    const b = px[o + 2];
    const mx = r > g ? (r > b ? r : b) : g > b ? g : b;
    const mn = r < g ? (r < b ? r : b) : g < b ? g : b;
    return (mn > 208 && mx - mn < 36) || r + g + b > 690;
  };

  // Seed flood-fill from all 4 outer edges so enclosed white highlights/flowers remain opaque
  for (let x = 0; x < sw; x++) {
    const top = x;
    if (!bg[top] && isNearWhite(top)) { bg[top] = 1; queue[tail++] = top; }
    const bot = (sh - 1) * sw + x;
    if (!bg[bot] && isNearWhite(bot)) { bg[bot] = 1; queue[tail++] = bot; }
  }
  for (let y = 1; y < sh - 1; y++) {
    const left = y * sw;
    if (!bg[left] && isNearWhite(left)) { bg[left] = 1; queue[tail++] = left; }
    const right = y * sw + (sw - 1);
    if (!bg[right] && isNearWhite(right)) { bg[right] = 1; queue[tail++] = right; }
  }

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % sw;
    const cy = (cur - cx) / sw;
    const neighbors = [
      cx > 0 ? cur - 1 : -1,
      cx < sw - 1 ? cur + 1 : -1,
      cy > 0 ? cur - sw : -1,
      cy < sh - 1 ? cur + sw : -1,
    ];
    for (let k = 0; k < 4; k++) {
      const nb = neighbors[k];
      if (nb >= 0 && !bg[nb] && isNearWhite(nb)) {
        bg[nb] = 1;
        queue[tail++] = nb;
      }
    }
  }

  let minX = sw;
  let minY = sh;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const idx = y * sw + x;
      const o = idx * 4;
      if (bg[idx]) {
        px[o + 3] = 0;
      } else {
        // Also knock out bright neutral white JPEG halo pixels sitting trapped between palm leaflets
        const r = px[o];
        const g = px[o + 1];
        const b = px[o + 2];
        const mn = r < g ? (r < b ? r : b) : g < b ? g : b;
        const mx = r > g ? (r > b ? r : b) : g > b ? g : b;
        if (mn > 224 && mx - mn < 26) {
          px[o + 3] = 0;
        } else {
          px[o + 3] = 255;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  }
  wctx.putImageData(raw, 0, 0);

  const sx = cropTight && maxX > minX ? minX : 0;
  const sy = cropTight && maxY > minY ? minY : 0;
  const cw = cropTight && maxX > minX ? maxX - minX + 1 : sw;
  const ch = cropTight && maxY > minY ? maxY - minY + 1 : sh;

  const cropped = document.createElement('canvas');
  cropped.width = targetW;
  cropped.height = targetH;
  const cctx = cropped.getContext('2d')!;
  cctx.imageSmoothingEnabled = false;
  cctx.drawImage(work, sx, sy, cw, ch, 0, 0, targetW, targetH);

  return ditherAndQuantizeCanvas(cropped, ditherLevels, ditherStrength, true);
}

function createPhotoCutoutTexture(
  url: string,
  fallbackTex: THREE.CanvasTexture,
  targetW: number,
  targetH: number,
  cropTight = true,
): THREE.CanvasTexture {
  const tex = fallbackTex;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;

  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        tex.image = buildPhotoCutoutCanvas(img, targetW, targetH, cropTight);
        tex.needsUpdate = true;
      } catch {
        // Keep procedural fallback if canvas decode fails
      }
    };
    img.src = url;
  }
  return tex;
}

export function createPhotoLontarLeafTexture(): THREE.CanvasTexture {
  return createPhotoCutoutTexture(
    lontarLeafPhotoUrl,
    createBillboardFoliageCardTexture('palm'),
    128,
    128,
    true,
  );
}

export function createPhotoBananaLeafTexture(): THREE.CanvasTexture {
  return createPhotoCutoutTexture(
    bananaLeafPhotoUrl,
    createBillboardFoliageCardTexture('palm'),
    96,
    128,
    true,
  );
}

export function createPhotoCoconutFrondTexture(): THREE.CanvasTexture {
  return createPhotoCutoutTexture(
    coconutFrondPhotoUrl,
    createBillboardFoliageCardTexture('palm'),
    96,
    128,
    true,
  );
}

export function createPhotoBanyanFoliageTexture(): THREE.CanvasTexture {
  return createPhotoCutoutTexture(
    banyanFoliagePhotoUrl,
    createBillboardFoliageCardTexture('tree'),
    128,
    128,
    true,
  );
}

export function createPhotoGrassTuftTexture(): THREE.CanvasTexture {
  return createPhotoCutoutTexture(
    grassTuftPhotoUrl,
    createBillboardGrassCardTexture(true),
    128,
    96,
    true,
  );
}

/** Crisp 16x16 pixel diamond alpha-cutout sparkle/particle card */
export function createBillboardParticleCardTexture(colorHex = '#ffe875'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16, 16);
  ctx.clearRect(0, 0, 16, 16);
  ctx.fillStyle = colorHex;
  ctx.fillRect(7, 1, 2, 14);
  ctx.fillRect(1, 7, 14, 2);
  ctx.fillRect(5, 5, 6, 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(6, 6, 4, 4);
  return finalizePs2Texture(c, 1, 1, true, 5, 0.6, true);
}

/** Soft contact shadow blob texture placed beneath grounded characters & props */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(32, 32);
  const grad = ctx.createRadialGradient(16, 16, 2, 16, 16, 15);
  grad.addColorStop(0, 'rgba(12, 24, 10, 0.58)');
  grad.addColorStop(0.6, 'rgba(12, 24, 10, 0.28)');
  grad.addColorStop(1, 'rgba(12, 24, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  return finalizePs1Texture(c, 1, 1);
}

/** Floating high-contrast nameplate billboard texture (crisp even through CRT scanlines) */
export function createLabelSpriteTexture(
  text: string,
  color = '#103247',
  bg = 'rgba(246, 252, 255, 0.98)',
  borderColor = '#0a8bc4',
  badgeDotColor?: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = '800 30px "Plus Jakarta Sans", "Noto Sans Buginese", sans-serif';
  ctx.font = font;
  const dotSpace = badgeDotColor ? 26 : 0;
  const textW = Math.ceil(ctx.measureText(text).width);
  const w = Math.max(112, Math.min(680, textW + 46 + dotSpace));
  const h = 58;
  const r = 14;
  canvas.width = w;
  canvas.height = h;

  ctx.beginPath();
  ctx.roundRect(3, 3, w - 6, h - 6, r);
  ctx.fillStyle = bg;
  ctx.fill();

  const sheen = ctx.createLinearGradient(0, 3, 0, h * 0.56);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0.04)');
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(5, 4, w - 10, h * 0.48, r - 3);
  ctx.fillStyle = sheen;
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.roundRect(3, 3, w - 6, h - 6, r);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 4.5;
  ctx.stroke();

  if (badgeDotColor) {
    ctx.fillStyle = badgeDotColor;
    ctx.beginPath();
    ctx.arc(24, h / 2, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Subtle light edge halo + dark bold lettering for clear readability
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.strokeText(text, w / 2 + dotSpace / 2, h / 2 + 1, w - 30 - dotSpace);
  ctx.fillStyle = color;
  ctx.fillText(text, w / 2 + dotSpace / 2, h / 2 + 1, w - 30 - dotSpace);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

/** Retro floating overhead alert bubble sprite ('!' or '?' or golden diamond) */
export function createBubbleSpriteTexture(
  symbol: string,
  bgColor: string,
  borderColor: string,
  textColor = '#ffffff',
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(40, 40);
  ctx.fillStyle = bgColor;
  ctx.fillRect(4, 4, 32, 28);
  ctx.fillRect(16, 32, 8, 6);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 32, 28);
  ctx.fillStyle = textColor;
  ctx.font = '700 22px "Fredoka", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 20, 19);
  return finalizePs2Texture(c, 1, 1);
}

/** Temporary 3D speech bubble popup texture floating above a talking character (extra large & CRT-crisp) */
export function createSpeechBubbleTexture(
  rawText: string,
  borderColor = '#0a8bc4',
  bgColor = '#fffdf7',
  textColor = '#1c1917',
  fontFamily?: string | null,
): THREE.CanvasTexture {
  const clean = rawText.replace(/\s+/g, ' ').trim().slice(0, 120) || '...';
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const quotedCustom = fontFamily ? `"${fontFamily.replace(/"/g, '\\"')}", ` : '';
  const font = `700 38px "Plus Jakarta Sans", ${quotedCustom}"Noto Sans Buginese", sans-serif`;
  ctx.font = font;

  // Word-wrap up to 3 bold, high-contrast lines
  const maxLinePx = 440;
  const words = clean.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > maxLinePx && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length === 2) break;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length === 3 && words.length > 0 && !lines.join(' ').endsWith(words[words.length - 1])) {
    lines[2] = `${lines[2].slice(0, 22)}…`;
  }

  let widest = 140;
  for (const l of lines) {
    widest = Math.max(widest, Math.ceil(ctx.measureText(l).width));
  }
  const padX = 36;
  const padY = 24;
  const lineH = 48;
  const w = Math.min(520, widest + padX * 2);
  const boxH = lines.length * lineH + padY * 2;
  const tailH = 24;
  const margin = 12;
  canvas.width = w + margin * 2;
  canvas.height = boxH + tailH + margin * 2;

  ctx.save();
  ctx.translate(margin, margin);
  const r = 20;

  const traceBubblePath = () => {
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(w - r, 0);
    ctx.quadraticCurveTo(w, 0, w, r);
    ctx.lineTo(w, boxH - r);
    ctx.quadraticCurveTo(w, boxH, w - r, boxH);
    ctx.lineTo(w / 2 + 20, boxH);
    ctx.lineTo(w / 2, boxH + tailH);
    ctx.lineTo(w / 2 - 20, boxH);
    ctx.lineTo(r, boxH);
    ctx.quadraticCurveTo(0, boxH, 0, boxH - r);
    ctx.lineTo(0, r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.closePath();
  };

  // Crisp drop shadow separating speech popup from foliage, roofs & sky
  ctx.shadowColor = 'rgba(10, 18, 24, 0.5)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;

  ctx.fillStyle = bgColor;
  traceBubblePath();
  ctx.fill();

  ctx.shadowColor = 'transparent';

  // Soft ivory-glass top reflection band clipped strictly inside the bubble contour
  ctx.save();
  traceBubblePath();
  ctx.clip();
  const sheen = ctx.createLinearGradient(0, 4, 0, boxH * 0.54);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, boxH * 0.52);
  ctx.restore();

  // Subtle inner gold-cream trim line aligned to the rounded popup body
  ctx.strokeStyle = 'rgba(201, 168, 87, 0.42)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(10, 10, w - 20, boxH - 20, Math.max(8, r - 8));
  ctx.stroke();

  // Full outer border matching the exact rounded popup box AND tail
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  traceBubblePath();
  ctx.stroke();

  // Bold high-contrast readable text using paragraph Lontara font
  ctx.font = font;
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line, idx) => {
    const ty = padY + idx * lineH + lineH / 2 + 1;
    ctx.fillText(line, w / 2, ty, w - padX * 2);
  });
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

/** Rich glossy bronze-lacquered coastal signboard banner (1997 PSX pre-rendered UI aesthetic) */
export function createSignTexture(
  title: string,
  accent = '#facc15',
  fontFamily?: string | null,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  ctx.scale(2, 2);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const bg = ctx.createLinearGradient(0, 0, 0, 64);
  bg.addColorStop(0, '#3b2838');
  bg.addColorStop(0.46, '#261b2e');
  bg.addColorStop(0.52, '#1d1629');
  bg.addColorStop(1, '#121221');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 64);

  // Subtle plastic-gloss top specular reflection band
  const sheen = ctx.createLinearGradient(0, 2, 0, 32);
  sheen.addColorStop(0, 'rgba(255, 226, 178, 0.36)');
  sheen.addColorStop(1, 'rgba(255, 210, 145, 0.04)');
  ctx.fillStyle = sheen;
  ctx.fillRect(5, 3, 246, 28);

  // Slimmer outer & inner borders pushed close to edges to give Lontara text maximum space
  ctx.strokeStyle = '#d4a14c';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(5, 5, 246, 54);

  // Small corner rivets tucked neatly into the corners so large glyphs never touch them
  ctx.fillStyle = '#ffe9a8';
  for (const [rx, ry] of [
    [10, 10],
    [246, 10],
    [10, 54],
    [246, 54],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 2.0, 0, Math.PI * 2);
    ctx.fill();
  }

  const label = title.toUpperCase().slice(0, 36);
  const hasLontara = /[\u1A00-\u1A1F]/.test(label);
  const quotedCustom = fontFamily ? `"${fontFamily.replace(/"/g, '\\"')}", ` : '';
  const fontStack = hasLontara
    ? `${quotedCustom}"Noto Sans Buginese", "Fredoka", "Plus Jakarta Sans", sans-serif`
    : `"Fredoka", ${quotedCustom}"Noto Sans Buginese", "Plus Jakarta Sans", sans-serif`;

  // Auto-fit text right up near the inner border (inner box is 244x52)
  const targetMaxW = 232;
  const targetMaxH = hasLontara ? 46 : 42;
  let fontSize = hasLontara ? 48 : 38;
  const minFontSize = 18;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  let metrics = ctx.measureText(label);
  while (fontSize > minFontSize) {
    ctx.font = `700 ${fontSize}px ${fontStack}`;
    metrics = ctx.measureText(label);
    const ascent = metrics.actualBoundingBoxAscent || fontSize * 0.72;
    const descent = metrics.actualBoundingBoxDescent || fontSize * 0.18;
    const glyphH = ascent + descent;
    if (metrics.width <= targetMaxW && glyphH <= targetMaxH) break;
    fontSize -= 1;
  }

  ctx.font = `700 ${fontSize}px ${fontStack}`;
  metrics = ctx.measureText(label);
  const ascent = metrics.actualBoundingBoxAscent || fontSize * 0.72;
  const descent = metrics.actualBoundingBoxDescent || fontSize * 0.18;
  const drawY = 32 + (ascent - descent) * 0.5;

  // Crisp dark backing stroke + shadow so thick Lontara strokes stay ultra-sharp in PS1 low-res
  ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1.5;
  ctx.strokeStyle = 'rgba(10, 6, 16, 0.9)';
  ctx.lineWidth = hasLontara ? 2.4 : 2.0;
  ctx.lineJoin = 'round';
  ctx.strokeText(label, 128, drawY, 234);

  ctx.fillStyle = '#fff5da';
  ctx.fillText(label, 128, drawY, 234);

  return finalizePs2Texture(c, 1, 1, true, 0);
}

/** Authentic PS1 vertex-snapping hook (crisp hardware-rasterized polygon shimmer on camera rotation) */
export function applyPs1VertexSnap(
  material: THREE.MeshLambertMaterial | THREE.MeshStandardMaterial | THREE.MeshPhongMaterial | THREE.MeshBasicMaterial,
  snapX = 200,
  snapY = 150,
): void {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
       vec4 ps1Pos = gl_Position;
       if (ps1Pos.w > 0.0) {
         vec2 grid = vec2(${snapX.toFixed(1)}, ${snapY.toFixed(1)});
         ps1Pos.xy /= ps1Pos.w;
         ps1Pos.xy = floor(ps1Pos.xy * grid + 0.5) / grid;
         ps1Pos.xy *= ps1Pos.w;
         gl_Position = ps1Pos;
       }`,
    );
  };
}

/**
 * CRT Pendar Nostalgia post-processing shader (ported from hihu_de0911a8.html)
 * combined with mid-1990s PS1 low-res Bayer dithering:
 * - Curved TV tabung barrel distortion (4.5, 3.6)
 * - RGB phosphor chromatic shift + horizontal electron beam blur (0.55 / 0.225 / 0.225)
 * - Nostalgic phosphor bloom glow (max(col - 0.52, 0.0) * 1.45) + soft radial halation
 * - 240p horizontal scanlines, 320 aperture grille, vignette, and subtle power ripple
 */
export function createPs1PostMaterial(
  tDiffuse: THREE.Texture,
  resolution: THREE.Vector2,
  scanlines = true,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: {value: tDiffuse},
      uResolution: {value: resolution},
      uScanlines: {value: scanlines ? 1.0 : 0.0},
      uTime: {value: 0.0},
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 uResolution;
      uniform float uScanlines;
      uniform float uTime;
      varying vec2 vUv;

      // Exact barrel curvature from hihu_de0911a8.html
      vec2 curve(vec2 uv) {
        uv = uv * 2.0 - 1.0;
        vec2 offset = abs(uv.yx) / vec2(4.5, 3.6);
        uv = uv + uv * offset * offset;
        return uv * 0.5 + 0.5;
      }

      // Authentic 4x4 Bayer ordered dithering matrix (15-bit PS1 framebuffer look)
      float bayer4x4(vec2 p) {
        vec2 i = mod(floor(p), 4.0);
        float index = i.x + i.y * 4.0;
        if (index < 0.5) return 0.0 / 16.0;
        if (index < 1.5) return 8.0 / 16.0;
        if (index < 2.5) return 2.0 / 16.0;
        if (index < 3.5) return 10.0 / 16.0;
        if (index < 4.5) return 12.0 / 16.0;
        if (index < 5.5) return 4.0 / 16.0;
        if (index < 6.5) return 14.0 / 16.0;
        if (index < 7.5) return 6.0 / 16.0;
        if (index < 8.5) return 3.0 / 16.0;
        if (index < 9.5) return 11.0 / 16.0;
        if (index < 10.5) return 1.0 / 16.0;
        if (index < 11.5) return 9.0 / 16.0;
        if (index < 12.5) return 15.0 / 16.0;
        if (index < 13.5) return 7.0 / 16.0;
        if (index < 14.5) return 13.0 / 16.0;
        return 5.0 / 16.0;
      }

      vec3 toSrgb(vec3 lin) {
        return pow(max(lin, 0.0), vec3(1.0 / 2.2));
      }

      // Smooth bilinear sample over the nearest-filtered PS1 buffer for true CRT phosphor bleed
      vec3 sampleCrt(vec2 uv) {
        vec2 cUv = clamp(uv, 0.0, 1.0);
        vec2 texel = 1.0 / uResolution;
        vec2 pos = cUv * uResolution - 0.5;
        vec2 f = fract(pos);
        vec2 base = (floor(pos) + 0.5) * texel;
        vec3 c00 = texture2D(tDiffuse, clamp(base, 0.0, 1.0)).rgb;
        vec3 c10 = texture2D(tDiffuse, clamp(base + vec2(texel.x, 0.0), 0.0, 1.0)).rgb;
        vec3 c01 = texture2D(tDiffuse, clamp(base + vec2(0.0, texel.y), 0.0, 1.0)).rgb;
        vec3 c11 = texture2D(tDiffuse, clamp(base + texel, 0.0, 1.0)).rgb;
        return toSrgb(mix(mix(c00, c10, f.x), mix(c01, c11, f.x), f.y));
      }

      void main() {
        vec2 uv = curve(vUv);

        // Dark CRT tube housing outside curved glass (hihu_de0911a8.html)
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
          gl_FragColor = vec4(0.01, 0.01, 0.015, 1.0);
          return;
        }

        vec2 pixCoord = floor(uv * uResolution) + 0.5;

        // Exact RGB phosphor convergence shift & horizontal electron beam blur from hihu_de0911a8.html
        float blur = 0.0028;
        float shift = 0.0020;

        vec3 col;
        col.r = sampleCrt(uv + vec2(shift, 0.0)).r;
        col.g = sampleCrt(uv).g;
        col.b = sampleCrt(uv - vec2(shift, 0.0)).b;

        vec3 left  = sampleCrt(uv - vec2(blur, 0.0));
        vec3 right = sampleCrt(uv + vec2(blur, 0.0));
        col = col * 0.55 + (left + right) * 0.225;

        // Subtle Frutiger village tone + PS1 15-bit ordered Bayer dithering
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 shadowTint = vec3(0.92, 1.02, 1.10);
        vec3 highTint = vec3(1.07, 1.01, 0.94);
        col *= mix(shadowTint, highTint, smoothstep(0.18, 0.85, luma));
        col = mix(vec3(luma), col, 1.12);

        float bayer = bayer4x4(pixCoord) - 0.5;
        col = clamp(floor((col + bayer * (0.9 / 28.0)) * 28.0 + 0.5) / 28.0, 0.0, 1.0);

        // Pendar Nostalgia phosphor bloom (exact hihu_de0911a8.html core glow + gentle halation spread)
        vec3 coreGlow = max(col - 0.52, 0.0) * 1.45;
        vec2 hOff = vec2(blur * 2.2, 0.0);
        vec2 vOff = vec2(0.0, blur * 2.6);
        vec3 halo = (
          max(sampleCrt(uv + hOff) - 0.55, 0.0) +
          max(sampleCrt(uv - hOff) - 0.55, 0.0) +
          max(sampleCrt(uv + vOff) - 0.55, 0.0) +
          max(sampleCrt(uv - vOff) - 0.55, 0.0)
        ) * 0.18;
        col += coreGlow * 0.62 + halo * 0.55;

        // Exact 240p horizontal scanlines & 320px aperture grille from hihu_de0911a8.html
        float scanline = sin(uv.y * 240.0 * 3.14159265 * 2.0) * 0.13;
        col -= scanline * uScanlines;

        float grille = sin(uv.x * 320.0 * 3.14159265 * 3.0) * 0.035;
        col -= grille * uScanlines;

        // Curved tube corner vignette (exact hihu_de0911a8.html)
        float vig = uv.x * uv.y * (1.0 - uv.x) * (1.0 - uv.y);
        col *= clamp(pow(max(16.0 * vig, 0.0), 0.24), 0.0, 1.0);

        // Analog power ripple (exact hihu_de0911a8.html)
        col *= 0.985 + 0.015 * sin(uTime * 28.0);

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });
}
