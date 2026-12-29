import * as THREE from 'three';

export type SulawesiDayPhase = 'pagi' | 'siang' | 'sore' | 'malam' | 'tengah_malam';

export interface TimeOfDayState {
  phase: SulawesiDayPhase;
  hourFloat: number;
  skyZenith: THREE.Color;
  skyMid: THREE.Color;
  skyHorizon: THREE.Color;
  skyNadir: THREE.Color;
  fogColor: THREE.Color;
  fogNear: number;
  fogFar: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  keyColor: THREE.Color;
  keyIntensity: number;
  keyPos: THREE.Vector3;
  rimColor: THREE.Color;
  rimIntensity: number;
  sunDiscColor: THREE.Color;
  sunHaloColor: THREE.Color;
  sunPos: THREE.Vector3;
  sunOpacity: number;
  moonPos: THREE.Vector3;
  moonOpacity: number;
  starOpacity: number;
  cloudTop: THREE.Color;
  cloudRim: THREE.Color;
  cloudOpacity: number;
  seaColor: THREE.Color;
  seaEmissive: THREE.Color;
  seaSpecular: THREE.Color;
  foamColor: THREE.Color;
  waterReflectColor: THREE.Color;
  waterReflectOpacity: number;
  volBeamColor: THREE.Color;
  volBeamMult: number;
  lanternGlow: number;
  bakedShadowOpacity: number;
}

interface RawKeyframe {
  hour: number;
  phase: SulawesiDayPhase;
  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  skyNadir: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  keyColor: string;
  keyIntensity: number;
  keyPos: [number, number, number];
  rimColor: string;
  rimIntensity: number;
  sunDiscColor: string;
  sunHaloColor: string;
  sunPos: [number, number, number];
  sunOpacity: number;
  moonPos: [number, number, number];
  moonOpacity: number;
  starOpacity: number;
  cloudTop: string;
  cloudRim: string;
  cloudOpacity: number;
  seaColor: string;
  seaEmissive: string;
  seaSpecular: string;
  foamColor: string;
  waterReflectColor: string;
  waterReflectOpacity: number;
  volBeamColor: string;
  volBeamMult: number;
  lanternGlow: number;
  bakedShadowOpacity: number;
}

// Smooth 24-hour keyframes aligned to South Sulawesi (WITA / Asia/Makassar, UTC+8)
const KEYFRAMES: RawKeyframe[] = [
  {
    // Midnight (Tengah Malam) — deep serene starry navy over Makassar Strait
    hour: 1.5,
    phase: 'tengah_malam',
    skyZenith: '#050918',
    skyMid: '#0c1532',
    skyHorizon: '#1c2a4d',
    skyNadir: '#090e20',
    fogColor: '#16213b',
    fogNear: 28,
    fogFar: 98,
    hemiSky: '#2f4578',
    hemiGround: '#161b2a',
    hemiIntensity: 0.38,
    keyColor: '#8eb1ff',
    keyIntensity: 0.56,
    keyPos: [-22, 32, -24],
    rimColor: '#4e6aa8',
    rimIntensity: 0.34,
    sunDiscColor: '#ffe0a8',
    sunHaloColor: '#ffba73',
    sunPos: [-62, -16, -46],
    sunOpacity: 0,
    moonPos: [-34, 38, -56],
    moonOpacity: 1,
    starOpacity: 0.96,
    cloudTop: '#1f2d4f',
    cloudRim: '#4a6494',
    cloudOpacity: 0.5,
    seaColor: '#0e1e36',
    seaEmissive: '#071124',
    seaSpecular: '#9bc0ff',
    foamColor: '#6d82a3',
    waterReflectColor: '#98bcff',
    waterReflectOpacity: 0.14,
    volBeamColor: '#7ca2f0',
    volBeamMult: 0.34,
    lanternGlow: 1.0,
    bakedShadowOpacity: 0.32,
  },
  {
    // Pre-dawn transition
    hour: 5.0,
    phase: 'tengah_malam',
    skyZenith: '#0b1433',
    skyMid: '#1f2b58',
    skyHorizon: '#564c78',
    skyNadir: '#191e36',
    fogColor: '#3b3c60',
    fogNear: 30,
    fogFar: 102,
    hemiSky: '#53629c',
    hemiGround: '#28222a',
    hemiIntensity: 0.46,
    keyColor: '#b7a9df',
    keyIntensity: 0.68,
    keyPos: [-28, 16, -20],
    rimColor: '#6d81bd',
    rimIntensity: 0.38,
    sunDiscColor: '#ffd4a6',
    sunHaloColor: '#e89d8a',
    sunPos: [-58, 6, -46],
    sunOpacity: 0.25,
    moonPos: [-12, 34, -58],
    moonOpacity: 0.55,
    starOpacity: 0.5,
    cloudTop: '#4c4f78',
    cloudRim: '#b88f98',
    cloudOpacity: 0.65,
    seaColor: '#1a3250',
    seaEmissive: '#101b36',
    seaSpecular: '#d6b4ba',
    foamColor: '#a89cb3',
    waterReflectColor: '#e0ad9b',
    waterReflectOpacity: 0.12,
    volBeamColor: '#c9a6cf',
    volBeamMult: 0.42,
    lanternGlow: 0.85,
    bakedShadowOpacity: 0.42,
  },
  {
    // Dawn / Early Morning (Pagi Sunrise)
    hour: 6.2,
    phase: 'pagi',
    skyZenith: '#33528f',
    skyMid: '#787fa8',
    skyHorizon: '#f2b88f',
    skyNadir: '#4d5370',
    fogColor: '#d1aba3',
    fogNear: 34,
    fogFar: 112,
    hemiSky: '#9fb4e0',
    hemiGround: '#594236',
    hemiIntensity: 0.72,
    keyColor: '#ffd091',
    keyIntensity: 1.5,
    keyPos: [-30, 14, -14],
    rimColor: '#8cb4e8',
    rimIntensity: 0.54,
    sunDiscColor: '#fff0c2',
    sunHaloColor: '#ffbe82',
    sunPos: [-52, 18, -48],
    sunOpacity: 0.92,
    moonPos: [18, 22, -60],
    moonOpacity: 0.1,
    starOpacity: 0.05,
    cloudTop: '#b8a9c4',
    cloudRim: '#ffe0b8',
    cloudOpacity: 0.74,
    seaColor: '#2c688c',
    seaEmissive: '#1b2b4a',
    seaSpecular: '#ffdca1',
    foamColor: '#f0e2d5',
    waterReflectColor: '#ffd99e',
    waterReflectOpacity: 0.2,
    volBeamColor: '#ffe0a3',
    volBeamMult: 0.78,
    lanternGlow: 0.42,
    bakedShadowOpacity: 0.58,
  },
  {
    // Crisp Morning (Pagi Cerah)
    hour: 8.5,
    phase: 'pagi',
    skyZenith: '#2b77c2',
    skyMid: '#6ab6e8',
    skyHorizon: '#d6eef7',
    skyNadir: '#52809c',
    fogColor: '#c2e1ed',
    fogNear: 40,
    fogFar: 126,
    hemiSky: '#c7ebff',
    hemiGround: '#5c5040',
    hemiIntensity: 0.9,
    keyColor: '#fff1d6',
    keyIntensity: 1.95,
    keyPos: [-24, 28, -18],
    rimColor: '#8bc8f0',
    rimIntensity: 0.62,
    sunDiscColor: '#fffbe0',
    sunHaloColor: '#ffe8a8',
    sunPos: [-36, 36, -48],
    sunOpacity: 0.98,
    moonPos: [48, -12, -55],
    moonOpacity: 0,
    starOpacity: 0,
    cloudTop: '#dceef7',
    cloudRim: '#ffffff',
    cloudOpacity: 0.78,
    seaColor: '#217ea3',
    seaEmissive: '#0e3654',
    seaSpecular: '#fff4cf',
    foamColor: '#edf8fc',
    waterReflectColor: '#fff1c9',
    waterReflectOpacity: 0.16,
    volBeamColor: '#fff2cc',
    volBeamMult: 0.72,
    lanternGlow: 0.12,
    bakedShadowOpacity: 0.72,
  },
  {
    // Midday (Siang) — vivid bright tropical Sulawesi sky
    hour: 12.5,
    phase: 'siang',
    skyZenith: '#1868c4',
    skyMid: '#55ace8',
    skyHorizon: '#c9ecf7',
    skyNadir: '#4a7f9c',
    fogColor: '#b9e2f2',
    fogNear: 46,
    fogFar: 136,
    hemiSky: '#d9f2ff',
    hemiGround: '#635342',
    hemiIntensity: 1.0,
    keyColor: '#fff9eb',
    keyIntensity: 2.15,
    keyPos: [8, 42, -16],
    rimColor: '#90ccf5',
    rimIntensity: 0.66,
    sunDiscColor: '#fffef2',
    sunHaloColor: '#fff2bf',
    sunPos: [8, 52, -46],
    sunOpacity: 0.95,
    moonPos: [62, -22, -55],
    moonOpacity: 0,
    starOpacity: 0,
    cloudTop: '#eef7fc',
    cloudRim: '#ffffff',
    cloudOpacity: 0.82,
    seaColor: '#1b7ea8',
    seaEmissive: '#0d3b5c',
    seaSpecular: '#ffffff',
    foamColor: '#f5fbff',
    waterReflectColor: '#fff9e6',
    waterReflectOpacity: 0.18,
    volBeamColor: '#fff8db',
    volBeamMult: 0.45,
    lanternGlow: 0.06,
    bakedShadowOpacity: 0.82,
  },
  {
    // Afternoon / Golden Hour (Sore) — iconic SGI / Bryce 3D amber-violet sunset!
    hour: 16.8,
    phase: 'sore',
    skyZenith: '#142454',
    skyMid: '#68558c',
    skyHorizon: '#f5ba7d',
    skyNadir: '#3b375c',
    fogColor: '#ba8996',
    fogNear: 38,
    fogFar: 118,
    hemiSky: '#7880b8',
    hemiGround: '#4d3228',
    hemiIntensity: 0.72,
    keyColor: '#ffb661',
    keyIntensity: 1.95,
    keyPos: [30, 14, -12],
    rimColor: '#7a92db',
    rimIntensity: 0.6,
    sunDiscColor: '#ffe9a8',
    sunHaloColor: '#ffba73',
    sunPos: [58, 22, -46],
    sunOpacity: 1.0,
    moonPos: [-56, -12, -52],
    moonOpacity: 0,
    starOpacity: 0.08,
    cloudTop: '#a6879c',
    cloudRim: '#ffd4a1',
    cloudOpacity: 0.82,
    seaColor: '#2c6885',
    seaEmissive: '#182442',
    seaSpecular: '#ffd08a',
    foamColor: '#f2d9c9',
    waterReflectColor: '#ffcf82',
    waterReflectOpacity: 0.24,
    volBeamColor: '#ffd285',
    volBeamMult: 1.0,
    lanternGlow: 0.58,
    bakedShadowOpacity: 0.92,
  },
  {
    // Dusk / Sunset edge
    hour: 18.4,
    phase: 'sore',
    skyZenith: '#10183f',
    skyMid: '#48346a',
    skyHorizon: '#cf6f61',
    skyNadir: '#211f3d',
    fogColor: '#694964',
    fogNear: 32,
    fogFar: 106,
    hemiSky: '#5d5f9e',
    hemiGround: '#322229',
    hemiIntensity: 0.54,
    keyColor: '#ff9666',
    keyIntensity: 1.15,
    keyPos: [34, 8, -14],
    rimColor: '#6579bd',
    rimIntensity: 0.48,
    sunDiscColor: '#ffb578',
    sunHaloColor: '#d96e52',
    sunPos: [62, 6, -48],
    sunOpacity: 0.65,
    moonPos: [-48, 18, -56],
    moonOpacity: 0.35,
    starOpacity: 0.42,
    cloudTop: '#5b436e',
    cloudRim: '#d9886c',
    cloudOpacity: 0.72,
    seaColor: '#1b3654',
    seaEmissive: '#141a36',
    seaSpecular: '#ffa978',
    foamColor: '#bd9ca6',
    waterReflectColor: '#ffa873',
    waterReflectOpacity: 0.2,
    volBeamColor: '#ffaa75',
    volBeamMult: 0.55,
    lanternGlow: 0.88,
    bakedShadowOpacity: 0.52,
  },
  {
    // Evening / Night (Malam) — deep indigo twilight with bright glowing lanterns & moon
    hour: 20.5,
    phase: 'malam',
    skyZenith: '#08102b',
    skyMid: '#15224c',
    skyHorizon: '#2f3661',
    skyNadir: '#0d142b',
    fogColor: '#1f294a',
    fogNear: 30,
    fogFar: 102,
    hemiSky: '#3b538c',
    hemiGround: '#1b2030',
    hemiIntensity: 0.45,
    keyColor: '#9ab8ff',
    keyIntensity: 0.68,
    keyPos: [-24, 28, -20],
    rimColor: '#5c78bd',
    rimIntensity: 0.42,
    sunDiscColor: '#ffd99e',
    sunHaloColor: '#ffaa6b',
    sunPos: [64, -18, -48],
    sunOpacity: 0,
    moonPos: [-42, 32, -56],
    moonOpacity: 0.96,
    starOpacity: 0.86,
    cloudTop: '#2b3963',
    cloudRim: '#5c73ab',
    cloudOpacity: 0.58,
    seaColor: '#122742',
    seaEmissive: '#09152b',
    seaSpecular: '#aecaff',
    foamColor: '#7e93b5',
    waterReflectColor: '#a6c4ff',
    waterReflectOpacity: 0.16,
    volBeamColor: '#8eb1f5',
    volBeamMult: 0.36,
    lanternGlow: 0.96,
    bakedShadowOpacity: 0.36,
  },
];

const tempC1 = new THREE.Color();
const tempC2 = new THREE.Color();

function lerpHex(a: string, b: string, t: number, out: THREE.Color): void {
  tempC1.set(a);
  tempC2.set(b);
  out.copy(tempC1).lerp(tempC2, t);
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Returns current fractional hour (0..24) in South Sulawesi (Asia/Makassar / WITA, UTC+8). */
export function getSulawesiHourFloat(date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Makassar',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    let h = get('hour');
    if (h === 24) h = 0;
    const m = get('minute');
    const s = get('second');
    if (Number.isFinite(h) && Number.isFinite(m)) {
      return h + m / 60 + (Number.isFinite(s) ? s / 3600 : 0);
    }
  } catch {
    // Fallback to deterministic UTC+8 arithmetic
  }
  const utcHours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  return (utcHours + 8) % 24;
}

export function getSulawesiDayPhase(hourFloat: number): SulawesiDayPhase {
  if (hourFloat >= 5.5 && hourFloat < 10.5) return 'pagi';
  if (hourFloat >= 10.5 && hourFloat < 15.5) return 'siang';
  if (hourFloat >= 15.5 && hourFloat < 18.75) return 'sore';
  if (hourFloat >= 18.75 && hourFloat < 22.5) return 'malam';
  return 'tengah_malam';
}

export function createEmptyTimeOfDayState(): TimeOfDayState {
  return {
    phase: 'sore',
    hourFloat: 16.8,
    skyZenith: new THREE.Color(),
    skyMid: new THREE.Color(),
    skyHorizon: new THREE.Color(),
    skyNadir: new THREE.Color(),
    fogColor: new THREE.Color(),
    fogNear: 38,
    fogFar: 118,
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
    hemiIntensity: 0.72,
    keyColor: new THREE.Color(),
    keyIntensity: 1.95,
    keyPos: new THREE.Vector3(),
    rimColor: new THREE.Color(),
    rimIntensity: 0.6,
    sunDiscColor: new THREE.Color(),
    sunHaloColor: new THREE.Color(),
    sunPos: new THREE.Vector3(),
    sunOpacity: 1,
    moonPos: new THREE.Vector3(),
    moonOpacity: 0,
    starOpacity: 0,
    cloudTop: new THREE.Color(),
    cloudRim: new THREE.Color(),
    cloudOpacity: 0.82,
    seaColor: new THREE.Color(),
    seaEmissive: new THREE.Color(),
    seaSpecular: new THREE.Color(),
    foamColor: new THREE.Color(),
    waterReflectColor: new THREE.Color(),
    waterReflectOpacity: 0.22,
    volBeamColor: new THREE.Color(),
    volBeamMult: 1,
    lanternGlow: 0.55,
    bakedShadowOpacity: 0.9,
  };
}

/**
 * Computes smoothly interpolated atmospheric colors & lighting for the real South Sulawesi
 * (Asia/Makassar, WITA) time of day, writing in-place into `out` to avoid per-frame allocations.
 */
export function computeSulawesiTimeState(out: TimeOfDayState, date = new Date()): TimeOfDayState {
  const hour = getSulawesiHourFloat(date);
  const n = KEYFRAMES.length;
  let k0 = KEYFRAMES[n - 1];
  let k1 = KEYFRAMES[0];

  for (let i = 0; i < n; i++) {
    const cur = KEYFRAMES[i];
    const nxt = KEYFRAMES[(i + 1) % n];
    if (i < n - 1) {
      if (hour >= cur.hour && hour < nxt.hour) {
        k0 = cur;
        k1 = nxt;
        break;
      }
    } else if (hour >= cur.hour || hour < nxt.hour) {
      k0 = cur;
      k1 = nxt;
      break;
    }
  }

  let span = k1.hour - k0.hour;
  if (span <= 0) span += 24;
  let rel = hour - k0.hour;
  if (rel < 0) rel += 24;
  const rawT = Math.max(0, Math.min(1, rel / span));
  // Smoothstep for gentle, natural transitions across sunrise/sunset/twilight
  const t = rawT * rawT * (3 - 2 * rawT);

  out.hourFloat = hour;
  out.phase = getSulawesiDayPhase(hour);
  lerpHex(k0.skyZenith, k1.skyZenith, t, out.skyZenith);
  lerpHex(k0.skyMid, k1.skyMid, t, out.skyMid);
  lerpHex(k0.skyHorizon, k1.skyHorizon, t, out.skyHorizon);
  lerpHex(k0.skyNadir, k1.skyNadir, t, out.skyNadir);
  lerpHex(k0.fogColor, k1.fogColor, t, out.fogColor);
  out.fogNear = lerpNum(k0.fogNear, k1.fogNear, t);
  out.fogFar = lerpNum(k0.fogFar, k1.fogFar, t);
  lerpHex(k0.hemiSky, k1.hemiSky, t, out.hemiSky);
  lerpHex(k0.hemiGround, k1.hemiGround, t, out.hemiGround);
  out.hemiIntensity = lerpNum(k0.hemiIntensity, k1.hemiIntensity, t);
  lerpHex(k0.keyColor, k1.keyColor, t, out.keyColor);
  out.keyIntensity = lerpNum(k0.keyIntensity, k1.keyIntensity, t);
  out.keyPos.set(
    lerpNum(k0.keyPos[0], k1.keyPos[0], t),
    lerpNum(k0.keyPos[1], k1.keyPos[1], t),
    lerpNum(k0.keyPos[2], k1.keyPos[2], t),
  );
  lerpHex(k0.rimColor, k1.rimColor, t, out.rimColor);
  out.rimIntensity = lerpNum(k0.rimIntensity, k1.rimIntensity, t);
  lerpHex(k0.sunDiscColor, k1.sunDiscColor, t, out.sunDiscColor);
  lerpHex(k0.sunHaloColor, k1.sunHaloColor, t, out.sunHaloColor);
  out.sunPos.set(
    lerpNum(k0.sunPos[0], k1.sunPos[0], t),
    lerpNum(k0.sunPos[1], k1.sunPos[1], t),
    lerpNum(k0.sunPos[2], k1.sunPos[2], t),
  );
  out.sunOpacity = lerpNum(k0.sunOpacity, k1.sunOpacity, t);
  out.moonPos.set(
    lerpNum(k0.moonPos[0], k1.moonPos[0], t),
    lerpNum(k0.moonPos[1], k1.moonPos[1], t),
    lerpNum(k0.moonPos[2], k1.moonPos[2], t),
  );
  out.moonOpacity = lerpNum(k0.moonOpacity, k1.moonOpacity, t);
  out.starOpacity = lerpNum(k0.starOpacity, k1.starOpacity, t);
  lerpHex(k0.cloudTop, k1.cloudTop, t, out.cloudTop);
  lerpHex(k0.cloudRim, k1.cloudRim, t, out.cloudRim);
  out.cloudOpacity = lerpNum(k0.cloudOpacity, k1.cloudOpacity, t);
  lerpHex(k0.seaColor, k1.seaColor, t, out.seaColor);
  lerpHex(k0.seaEmissive, k1.seaEmissive, t, out.seaEmissive);
  lerpHex(k0.seaSpecular, k1.seaSpecular, t, out.seaSpecular);
  lerpHex(k0.foamColor, k1.foamColor, t, out.foamColor);
  lerpHex(k0.waterReflectColor, k1.waterReflectColor, t, out.waterReflectColor);
  out.waterReflectOpacity = lerpNum(k0.waterReflectOpacity, k1.waterReflectOpacity, t);
  lerpHex(k0.volBeamColor, k1.volBeamColor, t, out.volBeamColor);
  out.volBeamMult = lerpNum(k0.volBeamMult, k1.volBeamMult, t);
  out.lanternGlow = lerpNum(k0.lanternGlow, k1.lanternGlow, t);
  out.bakedShadowOpacity = lerpNum(k0.bakedShadowOpacity, k1.bakedShadowOpacity, t);
  return out;
}
