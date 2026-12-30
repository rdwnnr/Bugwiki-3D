import * as THREE from 'three';
import type {RoomId} from '../types';
import {
  applyPs1VertexSnap,
  createBakedGroundShadowTexture,
  createBillboardLightGlowTexture,
  createBillboardParticleCardTexture,
  createContactShadowTexture,
  createDistantMistyForestTexture,
  createGrassTexture,
  createLeaderboardBoardTexture,
  createLeafClusterTexture,
  createMadingBoardTexture,
  createOldTreeSoilTexture,
  createPhotoBananaLeafTexture,
  createPhotoBanyanFoliageTexture,
  createPhotoCoconutFrondTexture,
  createPhotoGrassTuftTexture,
  createPhotoLontarLeafTexture,
  createRoofShingleTexture,
  createSarongTexture,
  createSeaTexture,
  createSignTexture,
  createTimpaLajaTexture,
  createTreeBarkTexture,
  createVillageDirtOverlayTexture,
  createVolumetricShaftMaterial,
  createWoodPlankTexture,
  createWovenMatTexture,
} from './ps1Textures';
import type {TimeOfDayState} from './sulawesiTime';

export interface WorldZone3D {
  id: Exclude<RoomId, 'anomaly'>;
  x: number;
  z: number;
  npcX: number;
  npcZ: number;
  accent: string;
  patrol: Array<{x: number; z: number}>;
}

export const PLAY_MIN_X = -16.2;
export const PLAY_MAX_X = 16.2;
export const PLAY_MIN_Z = -12.6;
export const PLAY_MAX_Z = 10.6;

// Rumah Panggung elevated platform & climbable front stairs (addénéng)
// Oriented lengthwise front-to-back along the Z axis (narrow width X, deep length -Z)
export const VERANDA_Y = 2.6;
export const VERANDA_MIN_X = -4.8;
export const VERANDA_MAX_X = 4.8;
export const VERANDA_MIN_Z = -12.8;
export const VERANDA_MAX_Z = -8.4;

export const STAIRS_HALF_W = 2.1;
export const STAIRS_TOP_Z = VERANDA_MAX_Z; // -8.4 (height = VERANDA_Y)
export const STAIRS_BOT_Z = -4.2; // -4.2 (height = 0)

// Central Balai-Balai kecil footprint (collision + interaction)
export const BALAI_CENTER_X = 0.25;
export const BALAI_CENTER_Z = 1.65;
export const BALAI_HALF_W = 2.15;
export const BALAI_HALF_D = 1.45;

// Giant shady tree trunk positioned slightly left-rear of the balai-balai
export const TREE_TRUNK_X = -2.75;
export const TREE_TRUNK_Z = 0.65;
export const TREE_TRUNK_R = 1.0;

export const WORLD_ZONES_3D: WorldZone3D[] = [
  {
    id: 'home',
    x: 0,
    z: -10.8,
    npcX: 0,
    npcZ: -11.0,
    accent: '#fbbf24',
    patrol: [
      {x: -2.4, z: -10.6},
      {x: 2.4, z: -10.6},
      {x: 0, z: -10.0},
    ],
  },
  {
    id: 'mediawiki',
    x: -12.2,
    z: -1.6,
    npcX: -10.3,
    npcZ: -0.5,
    accent: '#38bdf8',
    patrol: [
      {x: -11.2, z: -0.1},
      {x: -9.3, z: -0.8},
      {x: -10.5, z: 1.1},
    ],
  },
  {
    id: 'languages',
    x: 12.2,
    z: -1.6,
    npcX: 10.3,
    npcZ: -0.5,
    accent: '#34d399',
    patrol: [
      {x: 11.2, z: -0.1},
      {x: 9.3, z: -0.8},
      {x: 10.5, z: 1.1},
    ],
  },
  {
    id: 'stats',
    x: -10.5,
    z: 6.4,
    npcX: -8.6,
    npcZ: 5.5,
    accent: '#facc15',
    patrol: [
      {x: -9.2, z: 4.7},
      {x: -7.6, z: 5.9},
      {x: -9.1, z: 7.0},
    ],
  },
  {
    id: 'guide',
    x: 10.5,
    z: 6.4,
    npcX: 8.6,
    npcZ: 5.5,
    accent: '#c084fc',
    patrol: [
      {x: 9.2, z: 4.7},
      {x: 7.6, z: 5.9},
      {x: 9.1, z: 7.0},
    ],
  },
  {
    id: 'sumangeq',
    x: BALAI_CENTER_X,
    z: BALAI_CENTER_Z,
    npcX: 0.4,
    npcZ: 4.2,
    accent: '#14b8a6',
    patrol: [
      {x: -1.5, z: 4.2},
      {x: 2.3, z: 4.2},
      {x: 0.5, z: 4.9},
    ],
  },
];

export const ANOMALY_WAYPOINTS_3D: Array<{x: number; z: number}> = [
  {x: -4.2, z: -1.9},
  {x: 4.4, z: -1.9},
  {x: 6.2, z: 2.4},
  {x: 4.8, z: 6.4},
  {x: 0.4, z: 7.2},
  {x: -4.8, z: 6.4},
  {x: -6.2, z: 2.4},
  {x: 0.2, z: -2.9},
];

// Cleanly separated from the front stairs (-2.1..2.1, -8.4..-4.2) and side pavilions
export const MADING_BOARD_POS = {x: -6.9, z: -4.1};
export const LEADERBOARD_BOARD_POS = {x: 6.9, z: -4.1};

/** Linear mapping from legacy 2D station coordinates (0..480 x 0..288) to 3D village coordinates */
export function toWorld3D(lx: number, ly: number): {x: number; z: number} {
  const tx = (lx - 24) / (456 - 24);
  const tz = (ly - 36) / (256 - 36);
  return {
    x: PLAY_MIN_X + Math.max(0, Math.min(1, tx)) * (PLAY_MAX_X - PLAY_MIN_X),
    z: PLAY_MIN_Z + Math.max(0, Math.min(1, tz)) * (PLAY_MAX_Z - PLAY_MIN_Z),
  };
}

/** Inverse mapping from 3D village coordinates back to legacy 2D presence coordinates */
export function toLegacy2D(wx: number, wz: number): {x: number; y: number} {
  const tx = (wx - PLAY_MIN_X) / (PLAY_MAX_X - PLAY_MIN_X);
  const tz = (wz - PLAY_MIN_Z) / (PLAY_MAX_Z - PLAY_MIN_Z);
  return {
    x: Math.round((24 + Math.max(0, Math.min(1, tx)) * (456 - 24)) * 100) / 100,
    y: Math.round((36 + Math.max(0, Math.min(1, tz)) * (256 - 36)) * 100) / 100,
  };
}

/** Returns ground elevation at world (x, z), seamlessly ramping along the Rumah Panggung stairs */
export function groundHeightAt(x: number, z: number): number {
  if (
    x >= VERANDA_MIN_X - 0.1 &&
    x <= VERANDA_MAX_X + 0.1 &&
    z >= VERANDA_MIN_Z - 0.1 &&
    z <= VERANDA_MAX_Z + 0.1
  ) {
    return VERANDA_Y;
  }
  if (Math.abs(x) <= STAIRS_HALF_W + 0.08 && z > STAIRS_TOP_Z && z <= STAIRS_BOT_Z) {
    const t = (STAIRS_BOT_Z - z) / (STAIRS_BOT_Z - STAIRS_TOP_Z);
    return Math.max(0, Math.min(1, t)) * VERANDA_Y;
  }
  return 0;
}

interface CircleObs {
  x: number;
  z: number;
  r: number;
}
interface BoxObs {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const BOX_OBSTACLES: BoxObs[] = [
  // Central Balai-Balai kecil
  {
    minX: BALAI_CENTER_X - BALAI_HALF_W,
    maxX: BALAI_CENTER_X + BALAI_HALF_W,
    minZ: BALAI_CENTER_Z - BALAI_HALF_D,
    maxZ: BALAI_CENTER_Z + BALAI_HALF_D,
  },
  // Elongated Rumah Panggung closed cabin extending deep backward (-Z)
  {minX: -4.75, maxX: 4.75, minZ: -27.2, maxZ: -12.55},
  // Flanking boards cleanly clear of stairs and paths
  {
    minX: MADING_BOARD_POS.x - 1.55,
    maxX: MADING_BOARD_POS.x + 1.55,
    minZ: MADING_BOARD_POS.z - 0.7,
    maxZ: MADING_BOARD_POS.z + 0.7,
  },
  {
    minX: LEADERBOARD_BOARD_POS.x - 1.55,
    maxX: LEADERBOARD_BOARD_POS.x + 1.55,
    minZ: LEADERBOARD_BOARD_POS.z - 0.7,
    maxZ: LEADERBOARD_BOARD_POS.z + 0.7,
  },
  // Zone desks/pavilions
  {minX: -14.8, maxX: -11.6, minZ: -3.0, maxZ: -0.2}, // Dermaga Wiki pavilion
  {minX: 11.6, maxX: 14.8, minZ: -3.0, maxZ: -0.2}, // Mercusuar Bahasa gazebo
  {minX: -13.1, maxX: -9.7, minZ: 5.1, maxZ: 7.7}, // Ruang Kompas terrace
  {minX: 9.7, maxX: 13.1, minZ: 5.1, maxZ: 7.7}, // Balai Panduan reading deck
];

const CIRCLE_OBSTACLES: CircleObs[] = [
  // Giant tree trunk
  {x: TREE_TRUNK_X, z: TREE_TRUNK_Z, r: TREE_TRUNK_R + 0.2},
  // Terracotta planters flanking the narrower veranda front corners
  {x: -5.85, z: -8.6, r: 0.72},
  {x: 5.85, z: -8.6, r: 0.72},
  // Coastal lamp posts framing the courtyard entrance
  {x: -3.85, z: 8.6, r: 0.42},
  {x: 3.85, z: 8.6, r: 0.42},
  // Wooden cargo crate/barrel props near Dermaga Wiki
  {x: -14.8, z: 1.4, r: 0.72},
];

/**
 * Checks whether a player can stand at (x, z), preventing falling off the elevated veranda sides
 * or clipping through the balai-balai, tree trunk, stilts, boards, or props.
 */
export function isWorldWalkable(x: number, z: number, fromY?: number, radius = 0.52): boolean {
  if (x < PLAY_MIN_X || x > PLAY_MAX_X || z < PLAY_MIN_Z || z > PLAY_MAX_Z) {
    return false;
  }

  const onVerandaZone =
    x >= VERANDA_MIN_X && x <= VERANDA_MAX_X && z >= VERANDA_MIN_Z && z <= VERANDA_MAX_Z;
  const onStairsZone =
    Math.abs(x) <= STAIRS_HALF_W && z > STAIRS_TOP_Z && z <= STAIRS_BOT_Z;

  // Prevent walking underneath the raised stilts house body from ground level
  if (fromY !== undefined && fromY < VERANDA_Y * 0.45 && onVerandaZone) {
    return false;
  }
  // If currently up on the veranda/stairs, prevent jumping off the side railings directly to ground
  if (fromY !== undefined && fromY > VERANDA_Y * 0.55 && !onVerandaZone && !onStairsZone) {
    return false;
  }
  // Block clipping into the left/right edges of the raised staircase ramp from ground
  if (
    fromY !== undefined &&
    fromY < 0.65 &&
    z > STAIRS_TOP_Z &&
    z < STAIRS_BOT_Z - 0.6 &&
    Math.abs(x) <= STAIRS_HALF_W + radius
  ) {
    if (Math.abs(x) > STAIRS_HALF_W - 0.15) return false;
  }

  // Keep veranda rails solid along the front except at the stairs opening
  if (fromY !== undefined && fromY > VERANDA_Y * 0.55) {
    if (z > VERANDA_MAX_Z - 0.25 && Math.abs(x) > STAIRS_HALF_W - 0.1) {
      return false;
    }
    if (x < VERANDA_MIN_X + 0.45 || x > VERANDA_MAX_X - 0.45) {
      return false;
    }
  }

  for (const b of BOX_OBSTACLES) {
    if (x + radius > b.minX && x - radius < b.maxX && z + radius > b.minZ && z - radius < b.maxZ) {
      return false;
    }
  }

  for (const c of CIRCLE_OBSTACLES) {
    const dx = x - c.x;
    const dz = z - c.z;
    if (dx * dx + dz * dz < (c.r + radius) * (c.r + radius)) {
      return false;
    }
  }

  return true;
}

export type SignboardKey =
  | 'home'
  | 'sumangeq'
  | 'mediawiki'
  | 'languages'
  | 'stats'
  | 'guide'
  | 'mading'
  | 'leaderboard'
  | 'gapura';

export const DEFAULT_SIGNBOARD_LABELS: Record<SignboardKey, string> = {
  home: 'RUMAH PANGGUNG',
  sumangeq: 'BALAI-BALAI',
  mediawiki: 'DERMAGA MEDIAWIKI',
  languages: 'MERCUSUAR BAHASA',
  stats: 'RUANG KOMPAS',
  guide: 'BALAI PANDUAN',
  mading: 'MADING PANTAI',
  leaderboard: 'PERINGKAT',
  gapura: 'KAMPUNG BUGIS',
};

export interface BugisWorldHandle {
  group: THREE.Group;
  interactables: THREE.Object3D[];
  walkSurfaces: THREE.Object3D[];
  updateSkyTheme: (isLight: boolean) => void;
  updateTimeOfDay: (state: TimeOfDayState) => void;
  refreshMadingTexture: (count: number) => void;
  updateSignLabels: (labels: Partial<Record<SignboardKey, string>>, fontFamily?: string | null, force?: boolean) => void;
  update: (elapsed: number, dt: number, opts?: {prefersReduced?: boolean}) => void;
  dispose: () => void;
}

/** Authentic mid-1990s PS1 faceted low-poly shading with subtle Frutiger sheen */
function makePhong(params: THREE.MeshPhongMaterialParameters): THREE.MeshPhongMaterial {
  return new THREE.MeshPhongMaterial({
    shininess: 32,
    specular: '#bfe8ff',
    flatShading: true,
    ...params,
  });
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Add a straight rope/cable cylinder connecting two 3D points */
function createRopeMesh(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(radius, radius, len, 6)), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

export function buildBugisWorld(opts: {
  isLight: boolean;
  usePs1Snap?: boolean;
  madingCount?: number;
  receiveShadow?: boolean;
  signLabels?: Partial<Record<SignboardKey, string>>;
  signFontFamily?: string | null;
}): BugisWorldHandle {
  const recvShadow = opts.receiveShadow ?? true;
  const castShadow = recvShadow;
  let currentSignFontFamily: string | null = opts.signFontFamily || null;

  const group = new THREE.Group();
  const interactables: THREE.Object3D[] = [];
  const walkSurfaces: THREE.Object3D[] = [];
  const disposables: Array<{dispose: () => void}> = [];
  const signEntries = new Map<
    SignboardKey,
    {tex: THREE.CanvasTexture; mats: THREE.MeshBasicMaterial[]; accent: string; text: string; fontFamily: string | null}
  >();
  const resolveSignText = (key: SignboardKey, labels?: Partial<Record<SignboardKey, string>>) => {
    const raw = labels?.[key]?.trim();
    return raw ? raw.slice(0, 48) : DEFAULT_SIGNBOARD_LABELS[key];
  };
  const registerSign = (
    key: SignboardKey,
    tex: THREE.CanvasTexture,
    mats: THREE.MeshBasicMaterial[],
    accent: string,
    text: string,
  ) => {
    signEntries.set(key, {tex, mats, accent, text, fontFamily: currentSignFontFamily});
  };

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposables.push(t);
    return t;
  };

  // Shared glossy 1997 SGI / Bryce 3D afternoon textures & plastic-sheen materials
  const grassTex = trackTex(createGrassTexture(14, 12));
  const dirtOverlayTex = trackTex(createVillageDirtOverlayTexture());
  const bakedShadowTex = trackTex(createBakedGroundShadowTexture());
  const woodTeakTex = trackTex(createWoodPlankTexture('#8c4c26', '#ad6534', '#522914', 2, 2));
  const woodDarkTex = trackTex(createWoodPlankTexture('#4d2918', '#6b3b23', '#2e170d', 2, 2));
  const woodDeckTex = trackTex(createWoodPlankTexture('#9e6032', '#bf7a42', '#613619', 3, 3));
  const roofTex = trackTex(createRoofShingleTexture(4, 6));
  const timpaTex = trackTex(createTimpaLajaTexture());
  const matTex = trackTex(createWovenMatTexture());
  const barkTex = trackTex(createTreeBarkTexture());
  const leafTex = trackTex(createLeafClusterTexture());
  const photoLontarLeafTex = trackTex(createPhotoLontarLeafTexture());
  const photoBananaLeafTex = trackTex(createPhotoBananaLeafTexture());
  const photoCocoFrondTex = trackTex(createPhotoCoconutFrondTexture());
  const photoBanyanTex = trackTex(createPhotoBanyanFoliageTexture());
  const photoGrassTex = trackTex(createPhotoGrassTuftTexture());
  const makeLeafCardMat = (map: THREE.Texture, color = '#ffffff') =>
    trackMat(
      new THREE.MeshBasicMaterial({
        map,
        color,
        alphaTest: 0.48,
        side: THREE.DoubleSide,
      }),
    );
  const banyanCardMatDark = makeLeafCardMat(photoBanyanTex, '#9dc4ad');
  const banyanCardMatMid = makeLeafCardMat(photoBanyanTex, '#d2ebd0');
  const banyanCardMatBright = makeLeafCardMat(photoBanyanTex, '#fff2c2');
  const lontarCardMatA = makeLeafCardMat(photoLontarLeafTex, '#f4ffdb');
  const lontarCardMatB = makeLeafCardMat(photoLontarLeafTex, '#bfd9b8');
  const bananaCardMat = makeLeafCardMat(photoBananaLeafTex, '#efffd6');
  const cocoCardMatA = makeLeafCardMat(photoCocoFrondTex, '#d4edd0');
  const cocoCardMatB = makeLeafCardMat(photoCocoFrondTex, '#f7ffdb');
  const grassCardPhotoMat = makeLeafCardMat(photoGrassTex, '#e8ffe0');
  const shadowTex = trackTex(createContactShadowTexture());

  const grassMat = trackMat(makePhong({map: grassTex, color: '#e8deb8', shininess: 32, specular: '#c4b87c'}));
  const dirtOverlayMat = trackMat(
    makePhong({
      map: dirtOverlayTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      shininess: 24,
      specular: '#ffdca8',
    }),
  );
  const bakedShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: bakedShadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      opacity: 0.92,
    }),
  );
  const woodTeakMat = trackMat(makePhong({map: woodTeakTex, color: '#edd0b2', shininess: 48, specular: '#ffd9ad'}));
  const woodDarkMat = trackMat(makePhong({map: woodDarkTex, color: '#c4a38f', shininess: 42, specular: '#d9bcad'}));
  const woodDeckMat = trackMat(makePhong({map: woodDeckTex, color: '#f2d4b3', shininess: 52, specular: '#ffe4c2'}));
  const roofMat = trackMat(makePhong({map: roofTex, color: '#edd0c5', side: THREE.DoubleSide, shininess: 68, specular: '#ffd2b8'}));
  const timpaMat = trackMat(makePhong({map: timpaTex, color: '#f7e6cf', shininess: 62, specular: '#ffebd0'}));
  const matMat = trackMat(makePhong({map: matTex, color: '#f0dfbe', shininess: 28, specular: '#ffe9c2'}));
  const barkMat = trackMat(makePhong({map: barkTex, color: '#c9b09a', shininess: 26, specular: '#d4ab83'}));
  const leafMat = trackMat(makePhong({map: leafTex, color: '#d8deb8', shininess: 48, specular: '#cce08a'}));
  const stoneMat = trackMat(makePhong({color: '#80829c', shininess: 58, specular: '#e0d8f5'}));
  const stoneLightMat = trackMat(makePhong({color: '#c2b9c9', shininess: 68, specular: '#fff0e6'}));
  const goldMat = trackMat(
    makePhong({
      color: '#e8b038',
      emissive: '#7a4508',
      emissiveIntensity: 0.24,
      shininess: 112,
      specular: '#fff2ba',
    }),
  );
  const ropeMat = trackMat(makePhong({color: '#ad8b63', shininess: 14}));
  const lanternGlowMat = trackMat(new THREE.MeshBasicMaterial({color: '#ffe294'}));
  const aquaGlowMat = trackMat(new THREE.MeshBasicMaterial({color: '#78e0d8'}));
  const coralGlowMat = trackMat(new THREE.MeshBasicMaterial({color: '#ff9ea0'}));
  const warmDoorMat = trackMat(new THREE.MeshBasicMaterial({color: '#ffd682'}));
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({map: shadowTex, transparent: true, depthWrite: false, opacity: 0.42}),
  );

  // Subtle authentic PS1 hardware vertex snapping across architectural & terrain materials
  if (opts.usePs1Snap) {
    for (const m of [
      grassMat,
      woodTeakMat,
      woodDarkMat,
      woodDeckMat,
      roofMat,
      timpaMat,
      barkMat,
      leafMat,
      stoneMat,
      stoneLightMat,
    ]) {
      applyPs1VertexSnap(m, 220, 165);
    }
  }

  // =========================================================================
  // 1. DYNAMIC SOUTH SULAWESI (WITA) SKY DOME, SUN, MOON, STARS & CLOUDS
  // =========================================================================
  const skyUniforms = {
    uZenith: {value: new THREE.Color('#142454')},
    uMid: {value: new THREE.Color('#68558c')},
    uHorizon: {value: new THREE.Color('#f5ba7d')},
    uNadir: {value: new THREE.Color('#3b375c')},
    uSunDir: {value: new THREE.Vector3(58, 22, -46).normalize()},
    uSunGlow: {value: new THREE.Color('#ffd699')},
    uSunGlowStrength: {value: 0.6},
  };
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uNadir;
        uniform vec3 uSunDir;
        uniform vec3 uSunGlow;
        uniform float uSunGlowStrength;
        varying vec3 vWorldDir;
        void main() {
          float h = vWorldDir.y;
          vec3 col;
          if (h >= 0.0) {
            float m1 = smoothstep(0.0, 0.28, h);
            float m2 = smoothstep(0.24, 0.85, h);
            col = mix(uHorizon, uMid, m1);
            col = mix(col, uZenith, m2);
          } else {
            col = mix(uHorizon, uNadir, smoothstep(0.0, -0.45, h));
          }
          // Soft atmospheric scatter halo around the sun azimuth
          float sunDot = max(dot(normalize(vWorldDir), normalize(uSunDir)), 0.0);
          col += uSunGlow * pow(sunDot, 10.0) * 0.42 * uSunGlowStrength;
          col += uSunGlow * pow(sunDot, 64.0) * 0.35 * uSunGlowStrength;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(122, 32, 20)), skyMat);
  group.add(skyDome);

  // Twinkling night starfield across upper sky dome (visible at dusk, malam & tengah malam)
  const starCount = 240;
  const starPos = new Float32Array(starCount * 3);
  const randStar = seededRand(9012);
  for (let i = 0; i < starCount; i++) {
    const theta = randStar() * Math.PI * 2;
    const phi = Math.acos(0.14 + randStar() * 0.85);
    const r = 114;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = trackMat(
    new THREE.PointsMaterial({
      color: '#f0f5ff',
      size: 1.4,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    }),
  );
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // Sun disc, soft halo & horizontal anamorphic flare streak (position & opacity driven by WITA time)
  const sunGeo = trackGeo(new THREE.CircleGeometry(6.2, 28));
  const sunMat = trackMat(
    new THREE.MeshBasicMaterial({color: '#ffe9a8', transparent: true, opacity: 1, fog: false}),
  );
  const sun = new THREE.Mesh(sunGeo, sunMat);
  sun.position.set(58, 22, -46);
  sun.lookAt(0, 0, 0);
  const sunHaloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ffba73',
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const sunHalo = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(15.5, 28)), sunHaloMat);
  sunHalo.position.set(58.8, 22, -46.8);
  sunHalo.lookAt(0, 0, 0);
  const flareStreakMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ffd08a',
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const flareStreak = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(38, 1.9)), flareStreakMat);
  flareStreak.position.set(57.5, 22, -45.5);
  flareStreak.lookAt(0, 0, 0);
  group.add(sunHalo, flareStreak, sun);

  // Glowing full moon & soft silver-blue halo (visible at malam & tengah malam)
  const moonMat = trackMat(
    new THREE.MeshBasicMaterial({color: '#edf3ff', transparent: true, opacity: 0, fog: false}),
  );
  const moon = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(4.6, 24)), moonMat);
  moon.position.set(-42, 32, -56);
  moon.lookAt(0, 0, 0);
  const moonHaloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#9ec0ff',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const moonHalo = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(13.5, 24)), moonHaloMat);
  moonHalo.position.set(-42.5, 32, -56.6);
  moonHalo.lookAt(0, 0, 0);
  group.add(moonHalo, moon);

  // Dramatic Bryce 3D clouds (warm sunlit apricot undersides, dusty violet tops)
  const clouds: Array<{grp: THREE.Group; speed: number; baseY: number; phase: number}> = [];
  const cloudTopMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: opts.isLight ? '#a6879c' : '#6e587d',
      transparent: true,
      opacity: 0.82,
      fog: false,
    }),
  );
  const cloudRimMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: opts.isLight ? '#ffd4a1' : '#c9886e',
      transparent: true,
      opacity: 0.72,
      fog: false,
    }),
  );
  const cloudGeoA = trackGeo(new THREE.SphereGeometry(3.8, 12, 10));
  const cloudGeoB = trackGeo(new THREE.SphereGeometry(2.8, 10, 8));
  const randCloud = seededRand(808);
  for (let i = 0; i < 12; i++) {
    const cg = new THREE.Group();
    const p1 = new THREE.Mesh(cloudGeoA, cloudTopMat);
    p1.scale.set(1.75, 0.58, 1.0);
    const p2 = new THREE.Mesh(cloudGeoB, cloudTopMat);
    p2.position.set(3.6, -0.22, 0.35);
    p2.scale.set(1.45, 0.55, 0.9);
    const p3 = new THREE.Mesh(cloudGeoB, cloudTopMat);
    p3.position.set(-3.4, -0.35, -0.2);
    p3.scale.set(1.3, 0.52, 0.88);
    const under = new THREE.Mesh(cloudGeoA, cloudRimMat);
    under.position.set(0.4, -0.92, 0.15);
    under.scale.set(1.65, 0.34, 0.88);
    cg.add(p1, p2, p3, under);
    const baseY = 17 + randCloud() * 14;
    cg.position.set(-64 + i * 12, baseY, -52 - randCloud() * 26);
    group.add(cg);
    clouds.push({grp: cg, speed: 0.24 + randCloud() * 0.28, baseY, phase: i * 1.1});
  }

  // =========================================================================
  // 2. MEADOW TERRAIN, SHORELINE, SPECULAR SEA, JETTY, PINISI & LEPA-LEPA
  // =========================================================================
  const ground = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(148, 102)), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, 21);
  ground.receiveShadow = recvShadow;
  ground.userData.isWalkSurface = true;
  group.add(ground);
  walkSurfaces.push(ground);

  // Baked village ambient occlusion & long afternoon diagonal cast shadow overlay
  const bakedShadowPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(48, 50)), bakedShadowMat);
  bakedShadowPlane.rotation.x = -Math.PI / 2;
  bakedShadowPlane.position.set(0, 0.025, -7);
  group.add(bakedShadowPlane);

  // Warm rose-amber late-afternoon coastal sand beach behind the elongated house
  const sandMat = trackMat(makePhong({color: '#cca57e', shininess: 22, specular: '#ffd9a8'}));
  const beach = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(156, 6.6)), sandMat);
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(0, -0.02, -31.0);
  beach.receiveShadow = recvShadow;
  group.add(beach);

  // Reflective glossy Bryce 3D deep-indigo afternoon sea with golden sun shimmer
  const seaTex = trackTex(createSeaTexture(18, 8));
  const seaMat = trackMat(
    makePhong({
      map: seaTex,
      color: opts.isLight ? '#2c6885' : '#1b3e57',
      shininess: 118,
      specular: '#ffd08a',
      emissive: opts.isLight ? '#182442' : '#0f162e',
      emissiveIntensity: 0.28,
    }),
  );
  const sea = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(210, 78)), seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, -0.24, -70);
  group.add(sea);

  // Sun / moon specular reflection path shimmering across the water toward the viewer
  const sunWaterPathMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ffcf82',
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const sunWaterPath = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(18, 52)), sunWaterPathMat);
  sunWaterPath.rotation.x = -Math.PI / 2;
  sunWaterPath.rotation.z = -0.35;
  sunWaterPath.position.set(34, -0.21, -54);
  group.add(sunWaterPath);

  // Soft warm-peach shoreline foam ribbon
  const foamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: opts.isLight ? '#f2d9c9' : '#c9aab0',
      transparent: true,
      opacity: 0.68,
    }),
  );
  const foam = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(156, 1.35)), foamMat);
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(0, -0.19, -33.7);
  group.add(foam);

  // Glossy weathered coastal boulders along the beach line
  const rockGeo = trackGeo(new THREE.DodecahedronGeometry(0.95, 1));
  const rockMat = trackMat(makePhong({color: '#6b6a82', shininess: 46, specular: '#e0d2e8'}));
  const rockSpots = [
    {x: -16.5, z: -30.5, s: 1.3},
    {x: -14.8, z: -31.8, s: 0.85},
    {x: -9.5, z: -31.2, s: 0.9},
    {x: 6.8, z: -31.1, s: 0.8},
    {x: 24.5, z: -30.8, s: 1.4},
    {x: 26.2, z: -32.0, s: 0.9},
  ];
  for (const r of rockSpots) {
    const rm = new THREE.Mesh(rockGeo, rockMat);
    rm.position.set(r.x, 0.22 * r.s, r.z);
    rm.scale.set(r.s * 1.35, r.s * 0.75, r.s);
    rm.castShadow = castShadow;
    group.add(rm);
  }

  // --- SCENIC WOODEN PIER / JETTY ("DERMAGA PINISI") ON THE RIGHT-REAR BAY ---
  const pierGroup = new THREE.Group();
  const pierX = 14.0;
  const pierZStart = -27.2;
  const pierZEnd = -42.0;
  const pierLen = pierZStart - pierZEnd;
  const pierMidZ = (pierZStart + pierZEnd) / 2;
  const pierY = 0.72;

  // Main wooden walkway deck
  const pierDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.22, pierLen)), woodDeckMat);
  pierDeck.position.set(pierX, pierY, pierMidZ);
  pierDeck.castShadow = castShadow;
  pierDeck.receiveShadow = recvShadow;
  pierGroup.add(pierDeck);

  // Side timber trim beams
  const pierTrimGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.28, pierLen + 0.1));
  for (const sx of [-1.52, 1.52]) {
    const trim = new THREE.Mesh(pierTrimGeo, woodDarkMat);
    trim.position.set(pierX + sx, pierY + 0.06, pierMidZ);
    pierGroup.add(trim);
  }

  // T-shaped mooring deck platform extending gently toward the docked Pinisi
  const tDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.22, 3.6)), woodDeckMat);
  tDeck.position.set(pierX + 1.4, pierY, -40.8);
  tDeck.castShadow = castShadow;
  tDeck.receiveShadow = recvShadow;
  pierGroup.add(tDeck);

  // Timber pilings extending into beach & bay water
  const pilingGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.26, 2.35, 10));
  for (let pz = pierZStart - 0.5; pz >= pierZEnd; pz -= 2.8) {
    for (const px of [pierX - 1.35, pierX + 1.35]) {
      const piling = new THREE.Mesh(pilingGeo, woodDarkMat);
      piling.position.set(px, pierY - 0.55, pz);
      piling.castShadow = castShadow;
      pierGroup.add(piling);
    }
  }
  for (const px of [pierX + 3.65, pierX + 3.65]) {
    const pilingA = new THREE.Mesh(pilingGeo, woodDarkMat);
    pilingA.position.set(px, pierY - 0.5, -39.4);
    const pilingB = new THREE.Mesh(pilingGeo, woodDarkMat);
    pilingB.position.set(px, pierY - 0.5, -42.2);
    pierGroup.add(pilingA, pilingB);
  }

  // Glowing fantasy coastal lanterns atop pier bollards
  const bollardGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.72, 10));
  const pierLanternGeo = trackGeo(new THREE.SphereGeometry(0.24, 12, 10));
  const pierLanternCapGeo = trackGeo(new THREE.ConeGeometry(0.32, 0.22, 8));
  const pierLampPositions: Array<[number, number]> = [
    [pierX - 1.35, pierZStart - 1.0],
    [pierX + 1.35, pierZStart - 1.0],
    [pierX - 1.35, -34.2],
    [pierX + 1.35, -34.2],
    [pierX - 1.35, -40.8],
    [pierX + 3.65, -40.8],
  ];
  const glowingOrbs: THREE.Mesh[] = [];
  for (const [lx, lz] of pierLampPositions) {
    const bollard = new THREE.Mesh(bollardGeo, woodDarkMat);
    bollard.position.set(lx, pierY + 0.44, lz);
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 1.35, 8)), woodDarkMat);
    pole.position.set(lx, pierY + 1.25, lz);
    const bulb = new THREE.Mesh(pierLanternGeo, lx < pierX ? aquaGlowMat : lanternGlowMat);
    bulb.position.set(lx, pierY + 2.02, lz);
    const cap = new THREE.Mesh(pierLanternCapGeo, goldMat);
    cap.position.set(lx, pierY + 2.28, lz);
    pierGroup.add(bollard, pole, bulb, cap);
    glowingOrbs.push(bulb);
  }

  // Dockside wooden crates & coiled rope props
  const crateGeo = trackGeo(new THREE.BoxGeometry(0.72, 0.65, 0.72));
  const barrelGeo = trackGeo(new THREE.CylinderGeometry(0.3, 0.34, 0.78, 12));
  const crate1 = new THREE.Mesh(crateGeo, woodTeakMat);
  crate1.position.set(pierX + 2.6, pierY + 0.44, -40.2);
  crate1.rotation.y = 0.28;
  const barrel1 = new THREE.Mesh(barrelGeo, woodDarkMat);
  barrel1.position.set(pierX + 1.85, pierY + 0.5, -39.9);
  const coil = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.28, 0.07, 8, 16)), ropeMat);
  coil.rotation.x = Math.PI / 2;
  coil.position.set(pierX + 2.75, pierY + 0.16, -41.5);
  pierGroup.add(crate1, barrel1, coil);
  group.add(pierGroup);

  // --- ICONIC BUGIS-MAKASSAR KAPAL PINISI (moored peacefully beside the jetty!) ---
  const pinisiGroup = new THREE.Group();
  const hullWoodMat = trackMat(makePhong({color: '#804d2c', shininess: 26, specular: '#f2c89c'}));
  const hullTrimMat = trackMat(makePhong({color: '#d4a14c', shininess: 48, specular: '#fff0bd'}));
  const sailMat = trackMat(
    makePhong({
      color: '#fff8eb',
      emissive: '#e8e2d0',
      emissiveIntensity: 0.14,
      side: THREE.DoubleSide,
      shininess: 14,
    }),
  );
  const mastMat = trackMat(makePhong({color: '#5a3820', shininess: 20}));
  const flagRedMat = trackMat(new THREE.MeshBasicMaterial({color: '#dc4555', side: THREE.DoubleSide}));
  const flagWhiteMat = trackMat(new THREE.MeshBasicMaterial({color: '#fcfbf7', side: THREE.DoubleSide}));

  // Sculpted smooth PS2 Pinisi hull
  const hullCore = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.6, 1.45, 2.7)), hullWoodMat);
  hullCore.position.set(0, 0.68, 0);
  hullCore.castShadow = castShadow;
  const hullBelt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.95, 0.24, 2.84)), hullTrimMat);
  hullBelt.position.set(0, 1.32, 0);
  const hullKeel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.7, 0.45, 2.05)), mastMat);
  hullKeel.position.set(0, 0.16, 0);
  pinisiGroup.add(hullCore, hullBelt, hullKeel);

  // Sweeping pointed bow (haluan) on -X side
  const bow = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.62, 3.5, 8)), hullWoodMat);
  bow.rotation.z = Math.PI / 2;
  bow.rotation.y = Math.PI / 8;
  bow.position.set(-5.5, 1.2, 0);
  bow.scale.set(0.65, 1.0, 1.16);
  pinisiGroup.add(bow);

  // Graceful bowsprit (anjong) pointing toward bay left
  const bowsprit = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.16, 5.0, 10)), mastMat);
  bowsprit.position.set(-7.1, 2.18, 0);
  bowsprit.rotation.z = 1.22;
  pinisiGroup.add(bowsprit);

  // Stern cabin (ambeng) with warm glowing windows & stern lantern
  const sternDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.65, 0.96, 2.48)), hullWoodMat);
  sternDeck.position.set(3.2, 1.78, 0);
  const cabinRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.95, 0.2, 2.68)), hullTrimMat);
  cabinRoof.position.set(3.2, 2.34, 0);
  const sternWinGeo = trackGeo(new THREE.PlaneGeometry(0.55, 0.36));
  for (const wx of [2.55, 3.35]) {
    const sw = new THREE.Mesh(sternWinGeo, warmDoorMat);
    sw.position.set(wx, 1.82, 1.26);
    const swBack = new THREE.Mesh(sternWinGeo, warmDoorMat);
    swBack.position.set(wx, 1.82, -1.26);
    swBack.rotation.y = Math.PI;
    pinisiGroup.add(sw, swBack);
  }
  const sternLamp = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 10, 8)), lanternGlowMat);
  sternLamp.position.set(4.55, 2.45, 0);
  pinisiGroup.add(sternDeck, cabinRoof, sternLamp);

  // Twin side rudders
  const rudderGeo = trackGeo(new THREE.BoxGeometry(0.18, 1.65, 0.58));
  for (const rz of [-1.32, 1.32]) {
    const rd = new THREE.Mesh(rudderGeo, mastMat);
    rd.position.set(4.15, 0.78, rz);
    rd.rotation.z = -0.35;
    pinisiGroup.add(rd);
  }

  // Twin tall Pinisi masts
  const foreMast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.17, 9.8, 10)), mastMat);
  foreMast.position.set(-1.6, 6.0, 0);
  foreMast.rotation.z = -0.06;
  const mainMast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.16, 8.8, 10)), mastMat);
  mainMast.position.set(2.0, 5.5, 0);
  mainMast.rotation.z = -0.08;
  pinisiGroup.add(foreMast, mainMast);

  const addTriSail = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, zOff = 0.12) => {
    const sh = new THREE.Shape();
    sh.moveTo(ax, ay);
    sh.lineTo(bx, by);
    sh.lineTo(cx, cy);
    sh.closePath();
    const g = trackGeo(new THREE.ShapeGeometry(sh));
    const m = new THREE.Mesh(g, sailMat);
    m.position.z = zOff;
    pinisiGroup.add(m);
  };
  const addQuadSail = (pts: Array<[number, number]>, zOff = 0.08) => {
    const sh = new THREE.Shape();
    sh.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
    sh.closePath();
    const g = trackGeo(new THREE.ShapeGeometry(sh));
    const m = new THREE.Mesh(g, sailMat);
    m.position.z = zOff;
    pinisiGroup.add(m);
  };

  // 7 iconic billowing Pinisi sails (partially reefed calm docked look with full majestic silhouette)
  addTriSail(-8.9, 2.55, -1.9, 7.6, -2.6, 1.9, 0.12);
  addTriSail(-7.2, 2.35, -1.8, 6.2, -2.1, 1.85, -0.08);
  addTriSail(-5.4, 2.1, -1.7, 4.8, -1.9, 1.8, 0.18);
  addQuadSail([[-1.5, 2.15], [1.65, 2.25], [1.4, 6.6], [-1.35, 7.65]], 0.14);
  addQuadSail([[2.1, 2.35], [4.55, 2.45], [4.35, 5.95], [2.2, 6.9]], 0.12);
  addTriSail(-1.3, 7.9, 1.15, 6.85, -1.0, 10.35, 0.16);
  addTriSail(2.25, 7.1, 4.15, 6.2, 2.45, 9.25, 0.14);

  // Merah Putih pennant flying gently at the masthead
  const flagRed = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.18, 0.3)), flagRedMat);
  flagRed.position.set(-0.7, 10.8, 0.05);
  const flagWhite = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.18, 0.3)), flagWhiteMat);
  flagWhite.position.set(-0.7, 10.5, 0.05);
  pinisiGroup.add(flagRed, flagWhite);

  const pinisiBasePos = new THREE.Vector3(19.2, -0.06, -44.2);
  pinisiGroup.scale.setScalar(1.24);
  pinisiGroup.position.copy(pinisiBasePos);
  pinisiGroup.rotation.y = -0.18;
  group.add(pinisiGroup);

  // Mooring ropes tying the Pinisi peacefully to the wooden jetty bollards
  const ropeBow = createRopeMesh(
    new THREE.Vector3(pierX + 3.65, pierY + 0.55, -42.1),
    new THREE.Vector3(13.8, 1.55, -42.9),
    0.045,
    ropeMat,
    trackGeo,
  );
  const ropeStern = createRopeMesh(
    new THREE.Vector3(pierX + 3.65, pierY + 0.55, -39.5),
    new THREE.Vector3(21.4, 1.75, -42.4),
    0.045,
    ropeMat,
    trackGeo,
  );
  group.add(ropeBow, ropeStern);

  // --- TRADITIONAL BUGIS OUTRIGGER CANOE (LEPA-LEPA) moored left of the jetty ---
  const canoeGroup = new THREE.Group();
  const canoeHull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.42, 0.78)), hullWoodMat);
  canoeHull.position.y = 0.16;
  const canoeProwL = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.42, 1.2, 6)), hullTrimMat);
  canoeProwL.rotation.z = Math.PI / 2;
  canoeProwL.position.set(-2.45, 0.24, 0);
  const canoeProwR = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.42, 1.2, 6)), hullTrimMat);
  canoeProwR.rotation.z = -Math.PI / 2;
  canoeProwR.position.set(2.45, 0.24, 0);
  for (const ox of [-1.05, 1.05]) {
    const crossBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.1, 2.35)), woodDarkMat);
    crossBeam.position.set(ox, 0.42, 0);
    canoeGroup.add(crossBeam);
  }
  for (const oz of [-1.18, 1.18]) {
    const floatBar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 8)), bambooMatPlaceholder());
    floatBar.rotation.z = Math.PI / 2;
    floatBar.position.set(0, 0.12, oz);
    canoeGroup.add(floatBar);
  }
  function bambooMatPlaceholder(): THREE.Material {
    return trackMat(makePhong({color: '#9e8c58', shininess: 28}));
  }
  canoeGroup.add(canoeHull, canoeProwL, canoeProwR);
  canoeGroup.position.set(8.6, -0.06, -39.4);
  canoeGroup.rotation.y = 0.32;
  group.add(canoeGroup);

  // Organic feathered packed-earth village dirt trails blending seamlessly into meadow grass
  const dirtOverlay = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(44, 48)), dirtOverlayMat);
  dirtOverlay.rotation.x = -Math.PI / 2;
  dirtOverlay.position.set(0, 0.018, -7);
  dirtOverlay.receiveShadow = recvShadow;
  dirtOverlay.userData.isWalkSurface = true;
  group.add(dirtOverlay);
  walkSurfaces.push(dirtOverlay);

  // Lush green coastal Sulawesi hills & vegetated bay islands with 2D alpha-cutout trees
  const hillGrassTex = trackTex(createGrassTexture(4, 3));
  const hillInnerMat = trackMat(makePhong({map: hillGrassTex, color: '#4f8545', shininess: 2, specular: '#769e68'}));
  const hillMidMat = trackMat(makePhong({map: hillGrassTex, color: '#3f7242', shininess: 2, specular: '#648d60'}));
  const hillFarMat = trackMat(makePhong({map: hillGrassTex, color: '#467a58', shininess: 2, specular: '#6e9e79'}));
  const hillGeo = trackGeo(new THREE.SphereGeometry(13, 14, 10));
  const hillPositions: Array<{x: number; z: number; sx: number; sy: number; sz: number; m: THREE.Material; trees: number; far?: boolean}> = [
    {x: -42, z: -28, sx: 1.75, sy: 0.88, sz: 1.15, m: hillInnerMat, trees: 13},
    {x: 44, z: -26, sx: 1.75, sy: 0.92, sz: 1.15, m: hillInnerMat, trees: 13},
    {x: -46, z: -2, sx: 1.5, sy: 0.78, sz: 2.1, m: hillInnerMat, trees: 16},
    {x: 46, z: -1, sx: 1.55, sy: 0.8, sz: 2.1, m: hillInnerMat, trees: 16},
    {x: -40, z: 28, sx: 1.65, sy: 0.66, sz: 1.35, m: hillMidMat, trees: 14},
    {x: 40, z: 28, sx: 1.65, sy: 0.68, sz: 1.35, m: hillMidMat, trees: 14},
    {x: 0, z: 42, sx: 2.6, sy: 0.56, sz: 1.2, m: hillMidMat, trees: 18},
    // Distant green bay islands framing the Pinisi horizon
    {x: -36, z: -72, sx: 2.5, sy: 1.18, sz: 1.1, m: hillFarMat, trees: 10, far: true},
    {x: 46, z: -76, sx: 2.8, sy: 1.35, sz: 1.2, m: hillFarMat, trees: 11, far: true},
    {x: 4, z: -90, sx: 2.9, sy: 0.92, sz: 1.0, m: hillFarMat, trees: 10, far: true},
  ];
  for (const h of hillPositions) {
    const mesh = new THREE.Mesh(hillGeo, h.m);
    mesh.position.set(h.x, -3.5, h.z);
    mesh.scale.set(h.sx, h.sy, h.sz);
    group.add(mesh);
  }

  // Scatter grounded 2D real-photo alpha-cutout trees (banyan canopies + lontar palms) across every hill
  const hillRand = seededRand(6042);
  const hillTreeCardGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  hillTreeCardGeo.translate(0, 0.42, 0);
  const hillBanyanMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: photoBanyanTex,
      color: '#ffffff',
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      fog: true,
    }),
  );
  const hillLontarMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: photoLontarLeafTex,
      color: '#ffffff',
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      fog: true,
    }),
  );
  const hillBanyanTransforms: Array<{x: number; y: number; z: number; sx: number; sy: number; rot: number; tint: string}> = [];
  const hillLontarTransforms: Array<{x: number; y: number; z: number; sx: number; sy: number; rot: number; tint: string}> = [];
  const hillTreeTintsNear = ['#7ab870', '#8ec77f', '#67a368', '#a0d48a', '#5f9662'];
  const hillTreeTintsFar = ['#6da678', '#7cb385', '#5d946c', '#88bd8e'];
  for (const h of hillPositions) {
    const rx = 13 * h.sx;
    const ry = 13 * h.sy;
    const rz = 13 * h.sz;
    for (let i = 0; i < h.trees; i++) {
      const ang = (i / h.trees) * Math.PI * 2 + (hillRand() - 0.5) * 0.55;
      const distNorm = 0.14 + hillRand() * 0.68;
      const lx = Math.cos(ang) * distNorm;
      const lz = Math.sin(ang) * distNorm;
      const ny = Math.sqrt(Math.max(0, 1 - lx * lx - lz * lz));
      const tx = h.x + lx * rx;
      const tz = h.z + lz * rz;
      const ty = -3.5 + ry * ny;
      if (ty < 0.35) continue;
      const baseScale = (h.far ? 6.2 : 4.8) + hillRand() * (h.far ? 3.8 : 2.8);
      const tints = h.far ? hillTreeTintsFar : hillTreeTintsNear;
      const tint = tints[Math.floor(hillRand() * tints.length)];
      if (hillRand() < 0.34) {
        hillLontarTransforms.push({
          x: tx,
          y: ty - 0.35,
          z: tz,
          sx: baseScale * 0.9,
          sy: baseScale * 1.15,
          rot: hillRand() * Math.PI,
          tint,
        });
      } else {
        hillBanyanTransforms.push({
          x: tx,
          y: ty - 0.45,
          z: tz,
          sx: baseScale * 1.18,
          sy: baseScale * 0.92,
          rot: hillRand() * Math.PI,
          tint,
        });
      }
    }
  }
  const hillDummy = new THREE.Object3D();
  const hillColor = new THREE.Color();
  const addHillTreeInst = (
    list: Array<{x: number; y: number; z: number; sx: number; sy: number; rot: number; tint: string}>,
    mat: THREE.Material,
  ) => {
    if (list.length === 0) return;
    const instA = new THREE.InstancedMesh(hillTreeCardGeo, mat, list.length);
    const instB = new THREE.InstancedMesh(hillTreeCardGeo, mat, list.length);
    list.forEach((t, idx) => {
      hillColor.set(t.tint);
      hillDummy.position.set(t.x, t.y, t.z);
      hillDummy.rotation.set(0, t.rot, 0);
      hillDummy.scale.set(t.sx, t.sy, 1);
      hillDummy.updateMatrix();
      instA.setMatrixAt(idx, hillDummy.matrix);
      instA.setColorAt(idx, hillColor);

      hillDummy.rotation.set(0, t.rot + Math.PI / 2, 0);
      hillDummy.updateMatrix();
      instB.setMatrixAt(idx, hillDummy.matrix);
      instB.setColorAt(idx, hillColor);
    });
    instA.instanceMatrix.needsUpdate = true;
    instB.instanceMatrix.needsUpdate = true;
    if (instA.instanceColor) instA.instanceColor.needsUpdate = true;
    if (instB.instanceColor) instB.instanceColor.needsUpdate = true;
    instA.computeBoundingSphere();
    instB.computeBoundingSphere();
    group.add(instA, instB);
  };
  addHillTreeInst(hillBanyanTransforms, hillBanyanMat);
  addHillTreeInst(hillLontarTransforms, hillLontarMat);

  // Rustic wooden split-rail fence hugging the outer meadow border
  const postGeo = trackGeo(new THREE.BoxGeometry(0.26, 1.08, 0.26));
  const railGeo = trackGeo(new THREE.BoxGeometry(3.8, 0.14, 0.12));
  const buildFenceLine = (x1: number, z1: number, x2: number, z2: number, count: number) => {
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const fx = x1 + (x2 - x1) * t;
      const fz = z1 + (z2 - z1) * t;
      const post = new THREE.Mesh(postGeo, woodDarkMat);
      post.position.set(fx, 0.54, fz);
      post.castShadow = castShadow;
      group.add(post);
      if (i < count) {
        const nx = x1 + (x2 - x1) * ((i + 1) / count);
        const nz = z1 + (z2 - z1) * ((i + 1) / count);
        const mx = (fx + nx) / 2;
        const mz = (fz + nz) / 2;
        const len = Math.hypot(nx - fx, nz - fz);
        const ang = Math.atan2(nz - fz, nx - fx);
        for (const ry of [0.36, 0.78]) {
          const r = new THREE.Mesh(railGeo, woodTeakMat);
          r.position.set(mx, ry, mz);
          r.rotation.y = -ang;
          r.scale.x = len / 3.8;
          group.add(r);
        }
      }
    }
  };
  buildFenceLine(-18.2, -16.8, -18.2, 12.2, 7);
  buildFenceLine(18.2, -16.8, 18.2, 12.2, 7);
  buildFenceLine(-18.2, 12.2, -3.2, 12.2, 4);
  buildFenceLine(3.2, 12.2, 18.2, 12.2, 4);

  // =========================================================================
  // 3. ELONGATED BUGIS RUMAH PANGGUNG (LENGTHWISE FRONT-TO-BACK ALONG Z!)
  // =========================================================================
  const houseGroup = new THREE.Group();
  const deckW = 9.8; // narrow width X
  const deckD = 18.8; // long deep length backwards along Z (-8.3 .. -27.1)
  const deckCenterZ = -17.7;

  // Sturdy ironwood stilts (alliri) grid extending all the way to the rear
  const stiltGeo = trackGeo(new THREE.BoxGeometry(0.42, VERANDA_Y, 0.42));
  const plinthGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.46, 0.34, 8));
  const stiltXs = [-4.25, -1.7, 1.7, 4.25];
  const stiltZs = [-8.7, -12.3, -15.9, -19.5, -23.1, -26.6];
  for (const sx of stiltXs) {
    for (const sz of stiltZs) {
      const plinth = new THREE.Mesh(plinthGeo, stoneMat);
      plinth.position.set(sx, 0.17, sz);
      plinth.receiveShadow = recvShadow;
      houseGroup.add(plinth);
      const stilt = new THREE.Mesh(stiltGeo, woodDarkMat);
      stilt.position.set(sx, VERANDA_Y / 2, sz);
      stilt.castShadow = castShadow;
      houseGroup.add(stilt);
    }
  }
  // Cross tie beams (aratteng) running both sideways (X) & front-to-back (Z)
  const beamXGeo = trackGeo(new THREE.BoxGeometry(9.2, 0.22, 0.26));
  for (const bz of stiltZs) {
    const beam = new THREE.Mesh(beamXGeo, woodDarkMat);
    beam.position.set(0, 1.32, bz);
    houseGroup.add(beam);
  }
  const beamZGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.22, 18.3));
  for (const bx of [-4.25, 4.25]) {
    const bz = new THREE.Mesh(beamZGeo, woodDarkMat);
    bz.position.set(bx, 1.32, deckCenterZ);
    houseGroup.add(bz);
  }

  // Props nestled in the cool open under-house space (awa bola)
  const jarGeo = trackGeo(new THREE.CylinderGeometry(0.3, 0.38, 0.88, 12));
  const jarMat = trackMat(makePhong({color: '#c2572d', shininess: 38, specular: '#ffd2b0'}));
  for (const [jx, jz] of [
    [-3.1, -10.5],
    [-2.35, -11.1],
    [3.1, -10.7],
    [3.2, -14.8],
  ]) {
    const jar = new THREE.Mesh(jarGeo, jarMat);
    jar.position.set(jx, 0.44, jz);
    jar.castShadow = castShadow;
    houseGroup.add(jar);
  }
  const firewood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.65, 2.2)), barkMat);
  firewood.position.set(-3.1, 0.32, -15.5);
  houseGroup.add(firewood);

  // Raised elongated wooden deck (front veranda lego-lego + deep main house floor)
  const deckGeo = trackGeo(new THREE.BoxGeometry(deckW, 0.36, deckD));
  const deck = new THREE.Mesh(deckGeo, woodDeckMat);
  deck.position.set(0, VERANDA_Y - 0.18, deckCenterZ);
  deck.receiveShadow = recvShadow;
  deck.castShadow = castShadow;
  deck.userData.isWalkSurface = true;
  houseGroup.add(deck);
  walkSurfaces.push(deck);

  // Ornate carved golden front fascia & side fascia trim
  const frontFascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(deckW + 0.25, 0.42, 0.2)), goldMat);
  frontFascia.position.set(0, VERANDA_Y - 0.12, VERANDA_MAX_Z + 0.1);
  houseGroup.add(frontFascia);
  const sideFasciaGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.34, deckD));
  for (const side of [-1, 1]) {
    const sf = new THREE.Mesh(sideFasciaGeo, goldMat);
    sf.position.set(side * (deckW / 2 + 0.04), VERANDA_Y - 0.12, deckCenterZ);
    houseGroup.add(sf);
  }

  // Front veranda railings flanking the central stairs opening
  const railFrontW = 2.65;
  const railTopFrontGeo = trackGeo(new THREE.BoxGeometry(railFrontW, 0.16, 0.2));
  const railSideGeo = trackGeo(new THREE.BoxGeometry(0.2, 0.16, 4.35));
  const balusterGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.85, 0.14));
  for (const side of [-1, 1]) {
    const cx = side * (STAIRS_HALF_W + railFrontW / 2 + 0.05);
    const topRail = new THREE.Mesh(railTopFrontGeo, woodTeakMat);
    topRail.position.set(cx, VERANDA_Y + 0.92, VERANDA_MAX_Z - 0.08);
    const botRail = new THREE.Mesh(railTopFrontGeo, woodDarkMat);
    botRail.position.set(cx, VERANDA_Y + 0.24, VERANDA_MAX_Z - 0.08);
    houseGroup.add(topRail, botRail);
    for (let i = 0; i < 3; i++) {
      const bx = side * (STAIRS_HALF_W + 0.55 + i * 0.92);
      const bal = new THREE.Mesh(balusterGeo, woodDarkMat);
      bal.position.set(bx, VERANDA_Y + 0.46, VERANDA_MAX_Z - 0.08);
      houseGroup.add(bal);
    }
    const sr = new THREE.Mesh(railSideGeo, woodTeakMat);
    sr.position.set(side * 4.78, VERANDA_Y + 0.92, -10.6);
    houseGroup.add(sr);
    for (let j = 0; j < 4; j++) {
      const sbal = new THREE.Mesh(balusterGeo, woodDarkMat);
      sbal.position.set(side * 4.78, VERANDA_Y + 0.46, -12.3 + j * 1.15);
      houseGroup.add(sbal);
    }
  }

  // Golden lotus finials on the two front stair gateposts
  const finialGeo = trackGeo(new THREE.OctahedronGeometry(0.22, 1));
  for (const side of [-1, 1]) {
    const gp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 1.32, 0.32)), woodDarkMat);
    gp.position.set(side * STAIRS_HALF_W, VERANDA_Y + 0.66, VERANDA_MAX_Z - 0.05);
    const fin = new THREE.Mesh(finialGeo, goldMat);
    fin.position.set(side * STAIRS_HALF_W, VERANDA_Y + 1.48, VERANDA_MAX_Z - 0.05);
    houseGroup.add(gp, fin);
  }

  // Front wooden veranda roof posts supporting the overhanging Timpa' Laja' gable
  const porchPostGeo = trackGeo(new THREE.BoxGeometry(0.34, 4.15, 0.34));
  for (const px of [-4.4, -2.15, 2.15, 4.4]) {
    const pp = new THREE.Mesh(porchPostGeo, woodDarkMat);
    pp.position.set(px, VERANDA_Y + 2.08, VERANDA_MAX_Z + 0.04);
    pp.castShadow = castShadow;
    houseGroup.add(pp);
  }

  // Grand climbable wooden stairs (addénéng) with stepped treads & sloped handrails
  const numSteps = 10;
  const stairLen = STAIRS_BOT_Z - STAIRS_TOP_Z;
  const treadGeo = trackGeo(new THREE.BoxGeometry(STAIRS_HALF_W * 2 - 0.1, 0.18, stairLen / numSteps + 0.14));
  for (let i = 0; i < numSteps; i++) {
    const t = (i + 0.5) / numSteps;
    const sz = STAIRS_TOP_Z + t * stairLen;
    const sy = VERANDA_Y * (1 - t);
    const tread = new THREE.Mesh(treadGeo, i % 2 === 0 ? woodTeakMat : woodDeckMat);
    tread.position.set(0, sy - 0.06, sz);
    tread.receiveShadow = recvShadow;
    tread.castShadow = castShadow;
    tread.userData.isWalkSurface = true;
    houseGroup.add(tread);
    walkSurfaces.push(tread);
  }
  const slopeAngle = Math.atan2(VERANDA_Y, stairLen);
  const slopeHyp = Math.hypot(VERANDA_Y, stairLen);
  const stringerGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.32, slopeHyp + 0.3));
  const handrailGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.14, slopeHyp + 0.35));
  for (const side of [-1, 1]) {
    const rx = side * (STAIRS_HALF_W + 0.04);
    const str = new THREE.Mesh(stringerGeo, woodDarkMat);
    str.position.set(rx, VERANDA_Y / 2 - 0.1, (STAIRS_TOP_Z + STAIRS_BOT_Z) / 2);
    str.rotation.x = slopeAngle;
    houseGroup.add(str);

    const hr = new THREE.Mesh(handrailGeo, woodTeakMat);
    hr.position.set(rx, VERANDA_Y / 2 + 0.88, (STAIRS_TOP_Z + STAIRS_BOT_Z) / 2);
    hr.rotation.x = slopeAngle;
    houseGroup.add(hr);

    const botPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 1.15, 0.32)), woodDarkMat);
    botPost.position.set(rx, 0.58, STAIRS_BOT_Z);
    const botFin = new THREE.Mesh(finialGeo, goldMat);
    botFin.position.set(rx, 1.32, STAIRS_BOT_Z);
    houseGroup.add(botPost, botFin);
  }

  // Main house cabin walls (ale bola) — elongated deep backward along Z!
  const cabinH = 4.2;
  const cabinW = 9.0;
  const cabinD = 14.3;
  const cabinZ = -19.85; // front wall at -12.7, rear wall at -27.0
  const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(cabinW, cabinH, cabinD)), woodTeakMat);
  cabin.position.set(0, VERANDA_Y + cabinH / 2, cabinZ);
  cabin.castShadow = castShadow;
  cabin.receiveShadow = recvShadow;
  cabin.userData.interactRoom = 'home';
  houseGroup.add(cabin);
  interactables.push(cabin);

  // Decorative dark timber mid wall bands wrapping the deep cabin
  const trimGeo = trackGeo(new THREE.BoxGeometry(cabinW + 0.24, 0.22, cabinD + 0.24));
  for (const ty of [VERANDA_Y + 0.25, VERANDA_Y + 2.1, VERANDA_Y + cabinH - 0.1]) {
    const tr = new THREE.Mesh(trimGeo, woodDarkMat);
    tr.position.set(0, ty, cabinZ);
    houseGroup.add(tr);
  }

  // Glowing front double doorway facing the veranda (+Z)
  const doorFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.7, 3.0, 0.26)), woodDarkMat);
  doorFrame.position.set(0, VERANDA_Y + 1.5, cabinZ + cabinD / 2 + 0.08);
  const doorGlow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.1, 2.55)), warmDoorMat);
  doorGlow.position.set(0, VERANDA_Y + 1.4, cabinZ + cabinD / 2 + 0.22);
  doorGlow.userData.interactRoom = 'home';
  houseGroup.add(doorFrame, doorGlow);
  interactables.push(doorGlow);

  // Front flanking windows beside the main doorway
  const winGlowGeo = trackGeo(new THREE.PlaneGeometry(1.15, 1.35));
  const shutterGeo = trackGeo(new THREE.BoxGeometry(0.55, 1.45, 0.1));
  for (const wx of [-2.95, 2.95]) {
    const wf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 1.6, 0.2)), woodDarkMat);
    wf.position.set(wx, VERANDA_Y + 2.05, cabinZ + cabinD / 2 + 0.06);
    const wg = new THREE.Mesh(winGlowGeo, warmDoorMat);
    wg.position.set(wx, VERANDA_Y + 2.05, cabinZ + cabinD / 2 + 0.18);
    houseGroup.add(wf, wg);
  }

  // Series of warm shuttered windows along BOTH long side flanks (-X and +X)
  const sideWinZs = [-14.8, -18.2, -21.6, -25.0];
  for (const side of [-1, 1]) {
    const faceX = side * (cabinW / 2);
    for (const wz of sideWinZs) {
      const wf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 1.62, 1.48)), woodDarkMat);
      wf.position.set(faceX + side * 0.06, VERANDA_Y + 2.15, wz);
      const wg = new THREE.Mesh(winGlowGeo, warmDoorMat);
      wg.position.set(faceX + side * 0.18, VERANDA_Y + 2.15, wz);
      wg.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      const sA = new THREE.Mesh(shutterGeo, woodDarkMat);
      sA.position.set(faceX + side * 0.24, VERANDA_Y + 2.15, wz - 0.92);
      sA.rotation.y = side * 0.45 + Math.PI / 2;
      const sB = new THREE.Mesh(shutterGeo, woodDarkMat);
      sB.position.set(faceX + side * 0.24, VERANDA_Y + 2.15, wz + 0.92);
      sB.rotation.y = -side * 0.45 + Math.PI / 2;
      houseGroup.add(wf, wg, sA, sB);
    }
  }

  // STEEP LENGTHWISE BUGIS GABLED ROOF (ridge runs front-to-back along Z!)
  const roofPeakY = VERANDA_Y + cabinH + 4.15;
  const roofLenZ = 20.4; // overhangs both front veranda (-7.6) and rear cabin (-28.0)
  const roofCenterZ = -17.8;
  const roofHalfSpanX = 5.5;
  const roofBaseY = VERANDA_Y + cabinH - 0.15;
  const roofRise = roofPeakY - roofBaseY;
  const roofSlopeLen = Math.hypot(roofRise, roofHalfSpanX) + 0.95;
  const roofAng = Math.atan2(roofRise, roofHalfSpanX);

  const leftSlope = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roofSlopeLen, 0.34, roofLenZ)), roofMat);
  leftSlope.position.set(-roofHalfSpanX / 2 - 0.05, roofBaseY + roofRise / 2 - 0.05, roofCenterZ);
  leftSlope.rotation.z = roofAng;
  leftSlope.castShadow = castShadow;

  const rightSlope = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roofSlopeLen, 0.34, roofLenZ)), roofMat);
  rightSlope.position.set(roofHalfSpanX / 2 + 0.05, roofBaseY + roofRise / 2 - 0.05, roofCenterZ);
  rightSlope.rotation.z = -roofAng;
  rightSlope.castShadow = castShadow;
  houseGroup.add(leftSlope, rightSlope);

  // Prominent golden ridge beam running front-to-back along the Z axis!
  const ridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.48, roofLenZ + 0.45)), goldMat);
  ridge.position.set(0, roofPeakY + 0.16, roofCenterZ);
  houseGroup.add(ridge);

  // Crossed golden Bugis gable horns (anjung) at FRONT (+Z) and REAR (-Z) peaks
  const hornGeo = trackGeo(new THREE.BoxGeometry(0.28, 2.2, 0.28));
  for (const gz of [roofCenterZ + roofLenZ / 2 - 0.15, roofCenterZ - roofLenZ / 2 + 0.15]) {
    const h1 = new THREE.Mesh(hornGeo, goldMat);
    h1.position.set(0, roofPeakY + 0.65, gz);
    h1.rotation.z = 0.52;
    const h2 = new THREE.Mesh(hornGeo, goldMat);
    h2.position.set(0, roofPeakY + 0.65, gz);
    h2.rotation.z = -0.52;
    houseGroup.add(h1, h2);
  }

  // Iconic noble TIMPA' LAJA' stepped triangular gable closing the front (+Z) and rear (-Z) peaks!
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-4.85, 0);
  gableShape.lineTo(4.85, 0);
  gableShape.lineTo(0, roofRise + 0.1);
  gableShape.closePath();
  const timpaGeo = trackGeo(new THREE.ExtrudeGeometry(gableShape, {depth: 0.42, bevelEnabled: false}));
  const uvAttr = timpaGeo.attributes.uv;
  for (let i = 0; i < uvAttr.count; i++) {
    uvAttr.setXY(i, (uvAttr.getX(i) + 4.85) / 9.7, 1 - uvAttr.getY(i) / (roofRise + 0.1));
  }
  const timpaFront = new THREE.Mesh(timpaGeo, timpaMat);
  timpaFront.position.set(0, roofBaseY, VERANDA_MAX_Z - 0.12);
  timpaFront.castShadow = castShadow;
  const timpaRear = new THREE.Mesh(timpaGeo, timpaMat);
  timpaRear.position.set(0, roofBaseY, -27.25);
  houseGroup.add(timpaFront, timpaRear);

  // Golden house banner sign above front veranda opening
  const homeSignText = resolveSignText('home', opts.signLabels);
  const homeSignTex = createSignTexture(homeSignText, '#facc15', currentSignFontFamily);
  const homeSignMat = trackMat(new THREE.MeshBasicMaterial({map: homeSignTex}));
  registerSign('home', homeSignTex, [homeSignMat], '#facc15', homeSignText);
  const homeSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(4.0, 0.98)),
    homeSignMat,
  );
  homeSign.position.set(0, VERANDA_Y + 3.65, VERANDA_MAX_Z + 0.36);
  houseGroup.add(homeSign);

  // Warm hanging brass lanterns under the veranda eaves & side flanks
  const swayingLanterns: THREE.Group[] = [];
  const lanternBodyGeo = trackGeo(new THREE.SphereGeometry(0.24, 12, 10));
  const lanternChainGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.62, 6));
  const lanternCapGeo = trackGeo(new THREE.ConeGeometry(0.32, 0.22, 8));
  for (const [lx, lz] of [
    [-3.4, VERANDA_MAX_Z + 0.22],
    [3.4, VERANDA_MAX_Z + 0.22],
    [-4.85, -16.5],
    [4.85, -16.5],
  ]) {
    const lg = new THREE.Group();
    lg.position.set(lx, VERANDA_Y + 3.92, lz);
    const ch = new THREE.Mesh(lanternChainGeo, woodDarkMat);
    ch.position.y = -0.3;
    const bulb = new THREE.Mesh(lanternBodyGeo, lanternGlowMat);
    bulb.position.y = -0.7;
    const cap = new THREE.Mesh(lanternCapGeo, goldMat);
    cap.position.y = -0.45;
    lg.add(ch, bulb, cap);
    houseGroup.add(lg);
    swayingLanterns.push(lg);
  }

  group.add(houseGroup);

  // =========================================================================
  // 4. CENTER FOCAL LANDMARK: BALAI-BALAI KECIL DI BAWAH POHON RINDANG
  // =========================================================================
  const balaiGroup = new THREE.Group();
  balaiGroup.position.set(BALAI_CENTER_X, 0, BALAI_CENTER_Z);

  const treeShade = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(11.8, 10.0)), shadowMat);
  treeShade.rotation.x = -Math.PI / 2;
  treeShade.position.set(-0.6, 0.03, 0.15);
  group.add(treeShade);

  const bLegGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.56, 0.24));
  for (const lx of [-1.75, 1.75]) {
    for (const lz of [-1.05, 1.05]) {
      const leg = new THREE.Mesh(bLegGeo, woodDarkMat);
      leg.position.set(lx, 0.28, lz);
      leg.castShadow = castShadow;
      balaiGroup.add(leg);
    }
  }
  const bDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.95, 0.18, 2.55)), woodDeckMat);
  bDeck.position.y = 0.56;
  bDeck.castShadow = castShadow;
  bDeck.receiveShadow = recvShadow;
  bDeck.userData.interactRoom = 'sumangeq';
  balaiGroup.add(bDeck);
  interactables.push(bDeck);

  const tikar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.55, 0.05, 2.15)), matMat);
  tikar.position.y = 0.67;
  tikar.receiveShadow = recvShadow;
  balaiGroup.add(tikar);

  const backRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.95, 0.12, 0.12)), woodTeakMat);
  backRail.position.set(0, 1.08, -1.16);
  const backPostGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.6, 0.14));
  for (const px of [-1.85, -0.62, 0.62, 1.85]) {
    const bp = new THREE.Mesh(backPostGeo, woodDarkMat);
    bp.position.set(px, 0.88, -1.16);
    balaiGroup.add(bp);
  }
  balaiGroup.add(backRail);

  // Two plush Bugis Lipa' Sabbe floor cushions
  const cushionTexA = trackTex(createSarongTexture('#b91c1c', '#f59e0b', '#fef08a', 1, 1));
  const cushionTexB = trackTex(createSarongTexture('#0f766e', '#ec4899', '#fde047', 1, 1));
  const cGeo = trackGeo(new THREE.BoxGeometry(0.75, 0.18, 0.68));
  const cA = new THREE.Mesh(cGeo, trackMat(makePhong({map: cushionTexA, shininess: 10})));
  cA.position.set(-1.1, 0.77, 0.1);
  cA.rotation.y = 0.18;
  const cB = new THREE.Mesh(cGeo, trackMat(makePhong({map: cushionTexB, shininess: 10})));
  cB.position.set(1.1, 0.77, -0.1);
  cB.rotation.y = -0.22;
  balaiGroup.add(cA, cB);

  // Golden brass tea tray + smooth PS2 kettle & porcelain cups
  const tray = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.38, 0.04, 16)), goldMat);
  tray.position.set(0, 0.72, 0.1);
  const kettle = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.17, 14, 10)), goldMat);
  kettle.position.set(-0.08, 0.86, 0.05);
  const spout = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.05, 0.18, 8)), goldMat);
  spout.position.set(0.1, 0.89, 0.05);
  spout.rotation.z = -0.7;
  const cupGeo = trackGeo(new THREE.CylinderGeometry(0.07, 0.055, 0.1, 10));
  const cupMat = trackMat(makePhong({color: '#fff8eb', shininess: 55}));
  const cup1 = new THREE.Mesh(cupGeo, cupMat);
  cup1.position.set(0.18, 0.79, 0.24);
  const cup2 = new THREE.Mesh(cupGeo, cupMat);
  cup2.position.set(0.05, 0.79, -0.14);
  balaiGroup.add(tray, kettle, spout, cup1, cup2);

  const stool = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.24, 0.5)), woodDarkMat);
  stool.position.set(0, 0.12, 1.48);
  balaiGroup.add(stool);

  // Signpost tucked cleanly at right-front edge of balai-balai
  const balaiSignText = resolveSignText('sumangeq', opts.signLabels);
  const balaiSignTex = createSignTexture(balaiSignText, '#2dd4bf', currentSignFontFamily);
  const balaiSignMat = trackMat(
    new THREE.MeshBasicMaterial({map: balaiSignTex, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2}),
  );
  registerSign('sumangeq', balaiSignTex, [balaiSignMat], '#2dd4bf', balaiSignText);
  const balaiSignPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 2.05, 0.14)), woodDarkMat);
  balaiSignPost.position.set(2.45, 1.02, 1.15);
  const balaiSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.05, 0.56)),
    balaiSignMat,
  );
  balaiSign.position.set(2.45, 2.05, 1.18);
  balaiSign.renderOrder = 120;
  balaiSign.userData.interactRoom = 'sumangeq';
  balaiGroup.add(balaiSignPost, balaiSign);
  interactables.push(balaiSign);

  group.add(balaiGroup);

  // === MAJESTIC SACRED ANCIENT BANYAN TREE (BERINGIN BUGIS BERWIBAWA) ===
  const treeGroup = new THREE.Group();
  treeGroup.position.set(TREE_TRUNK_X, 0, TREE_TRUNK_Z);

  // Packed dark earth & fallen dry leaf-litter soil mound (no stone ring curb)
  const oldSoilTex = trackTex(createOldTreeSoilTexture());
  const oldSoilMat = trackMat(
    makePhong({
      map: oldSoilTex,
      color: '#91745c',
      shininess: 8,
      specular: '#66503c',
    }),
  );
  const oldRootMat = trackMat(
    makePhong({
      map: barkTex,
      color: '#8f7b69',
      shininess: 18,
      specular: '#bfa486',
    }),
  );
  const oldRootDarkMat = trackMat(
    makePhong({
      map: barkTex,
      color: '#635042',
      shininess: 14,
      specular: '#8f765f',
    }),
  );
  if (opts.usePs1Snap) {
    applyPs1VertexSnap(oldSoilMat, 220, 165);
    applyPs1VertexSnap(oldRootMat, 220, 165);
    applyPs1VertexSnap(oldRootDarkMat, 220, 165);
  }

  const soilMound = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.42, 2.02, 0.14, 18)),
    oldSoilMat,
  );
  soilMound.position.y = 0.05;
  soilMound.receiveShadow = recvShadow;
  treeGroup.add(soilMound);

  // Weathered pebbles nestled around the exposed root hollows
  const rootRockGeo = trackGeo(new THREE.DodecahedronGeometry(0.18, 0));
  for (let p = 0; p < 10; p++) {
    const ang = (p / 10) * Math.PI * 2 + 0.23;
    const rr = 1.15 + (p % 3) * 0.2;
    const peb = new THREE.Mesh(rootRockGeo, p % 2 === 0 ? stoneMat : stoneLightMat);
    peb.position.set(Math.sin(ang) * rr, 0.14, Math.cos(ang) * rr);
    peb.scale.set(1.25, 0.55 + (p % 2) * 0.25, 0.95);
    peb.rotation.set(0.15 * p, ang, 0.1);
    peb.receiveShadow = recvShadow;
    treeGroup.add(peb);
  }

  // 10 organically twisted, gnarled ancient buttress roots gripping soil & curling over the stone curb
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + (i % 2) * 0.16;
    const sideBend = (i % 2 === 0 ? 1 : -1) * (0.14 + (i % 3) * 0.07);
    const reach = 1.92 + (i % 3) * 0.28;
    const startH = 1.48 + (i % 3) * 0.34;
    const p0 = new THREE.Vector3(Math.sin(a) * 0.58, startH, Math.cos(a) * 0.58);
    const p1 = new THREE.Vector3(Math.sin(a + sideBend * 0.5) * 0.98, startH * 0.5, Math.cos(a + sideBend * 0.5) * 0.98);
    const p2 = new THREE.Vector3(Math.sin(a - sideBend * 0.4) * 1.48, 0.34, Math.cos(a - sideBend * 0.4) * 1.48);
    const p3 = new THREE.Vector3(Math.sin(a + sideBend * 0.25) * reach, 0.08, Math.cos(a + sideBend * 0.25) * reach);
    const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
    const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, 12, 0.22 - (i % 3) * 0.03, 7, false));
    // Taper vertices cleanly from thick flared trunk shoulder down to gnarly embedded tip
    const posAttr = tubeGeo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < posAttr.count; v++) {
      const vx = posAttr.getX(v);
      const vy = posAttr.getY(v);
      const vz = posAttr.getZ(v);
      const dist = Math.hypot(vx, vz);
      const flare = THREE.MathUtils.clamp(1.22 - (dist - 0.55) * 0.38, 0.42, 1.32);
      const tPos = curve.getPoint(Math.min(1, Math.max(0, (dist - 0.5) / Math.max(0.4, reach - 0.5))));
      posAttr.setXYZ(
        v,
        tPos.x + (vx - tPos.x) * flare,
        Math.max(0.01, tPos.y + (vy - tPos.y) * flare * 1.2),
        tPos.z + (vz - tPos.z) * flare,
      );
    }
    tubeGeo.computeVertexNormals();
    const rMesh = new THREE.Mesh(tubeGeo, i % 3 === 0 ? oldRootDarkMat : oldRootMat);
    rMesh.castShadow = castShadow;
    rMesh.receiveShadow = recvShadow;
    treeGroup.add(rMesh);

    // Secondary gnarly surface rootlet branching off the main root across the earth
    const bAng = a + (i % 2 === 0 ? 0.34 : -0.34);
    const rCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.sin(a) * 1.25, 0.22, Math.cos(a) * 1.25),
      new THREE.Vector3(Math.sin(bAng) * 1.68, 0.14, Math.cos(bAng) * 1.68),
      new THREE.Vector3(Math.sin(bAng + 0.08) * (reach + 0.26), 0.02, Math.cos(bAng + 0.08) * (reach + 0.26)),
    ]);
    const subRoot = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(rCurve, 7, 0.085, 6, false)),
      oldRootDarkMat,
    );
    subRoot.castShadow = castShadow;
    subRoot.receiveShadow = recvShadow;
    treeGroup.add(subRoot);
  }

  // Towering thick sacred ancient banyan trunk with weathered bark & sculpted woody burls
  const lowerTrunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.92, 1.42, 3.8, 14)), oldRootMat);
  lowerTrunk.position.y = 1.85;
  lowerTrunk.castShadow = castShadow;
  lowerTrunk.receiveShadow = recvShadow;
  const trunkBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.8, 0.96, 1.85, 12)), oldRootMat);
  trunkBand.position.set(0.18, 4.18, 0.08);
  trunkBand.rotation.z = -0.14;
  trunkBand.castShadow = castShadow;
  treeGroup.add(lowerTrunk, trunkBand);

  // Sculpted age knots / twisted bark burls wrapping the ancient trunk
  const burlGeo = trackGeo(new THREE.DodecahedronGeometry(0.32, 0));
  for (const [bx, by, bz, bsx, bsy, bsz] of [
    [0.86, 1.25, 0.56, 1.0, 1.45, 0.85],
    [-0.92, 1.6, 0.34, 0.9, 1.5, 0.8],
    [0.15, 2.85, 0.88, 1.05, 0.85, 0.72],
    [-0.45, 3.1, -0.78, 0.9, 1.25, 0.8],
  ] as const) {
    const burl = new THREE.Mesh(burlGeo, oldRootDarkMat);
    burl.position.set(bx, by, bz);
    burl.scale.set(bsx, bsy, bsz);
    burl.castShadow = castShadow;
    treeGroup.add(burl);
  }

  // Decorative carved golden woven cloth sash (tali adat Bugis) around trunk mid-height
  const sashMat = trackMat(makePhong({color: '#f2c14e', shininess: 48, specular: '#fff6c7'}));
  const sash = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.06, 1.1, 0.24, 16)), sashMat);
  sash.position.y = 2.15;
  const sashRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.09, 0.04, 8, 20)), trackMat(makePhong({color: '#ffffff', shininess: 55})));
  sashRim.rotation.x = Math.PI / 2;
  sashRim.position.y = 2.28;
  treeGroup.add(sash, sashRim);

  // 5 majestic sweeping primary boughs arching wide over the Balai-Balai & courtyard
  const boughDefs = [
    {x: 2.35, y: 5.2, z: 0.72, len: 5.1, rTop: 0.26, rBot: 0.52, rx: 0.14, ry: -0.25, rz: -1.16},
    {x: -1.8, y: 5.05, z: -0.45, len: 4.1, rTop: 0.24, rBot: 0.46, rx: -0.1, ry: 0.22, rz: 1.05},
    {x: 0.65, y: 5.38, z: -1.75, len: 3.9, rTop: 0.22, rBot: 0.42, rx: -1.04, ry: 0.1, rz: -0.28},
    {x: -0.2, y: 5.12, z: 1.88, len: 3.9, rTop: 0.22, rBot: 0.44, rx: 1.02, ry: -0.12, rz: 0.16},
    {x: 0.45, y: 5.95, z: 0.12, len: 2.8, rTop: 0.28, rBot: 0.48, rx: 0.04, ry: 0.2, rz: -0.12},
  ];
  for (const bd of boughDefs) {
    const bMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(bd.rTop, bd.rBot, bd.len, 10)), barkMat);
    bMesh.position.set(bd.x, bd.y, bd.z);
    bMesh.rotation.set(bd.rx, bd.ry, bd.rz);
    bMesh.castShadow = castShadow;
    treeGroup.add(bMesh);
  }

  // Grand tiered majestic ancient banyan crown built from crossed 2D real-photo foliage alpha-cutout cards
  const canopyGroup = new THREE.Group();
  const crownCardGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  const boughTierSpecs: Array<{
    x: number;
    y: number;
    z: number;
    rx: number;
    ry: number;
    col: string;
    rotY: number;
  }> = [
    // Deep shaded lower bough cluster cards
    {x: 0.3, y: 6.15, z: 0.15, rx: 5.8, ry: 3.1, col: '#80a894', rotY: 0.2},
    {x: 3.35, y: 5.8, z: 0.95, rx: 4.8, ry: 2.8, col: '#8cb39a', rotY: 1.1},
    {x: -2.45, y: 5.65, z: -0.55, rx: 4.6, ry: 2.7, col: '#789e8e', rotY: 0.6},
    {x: 0.95, y: 5.9, z: -2.4, rx: 4.4, ry: 2.6, col: '#84ab96', rotY: 1.9},
    {x: -0.15, y: 5.75, z: 2.5, rx: 4.4, ry: 2.6, col: '#92ba9c', rotY: 2.4},
    // Mid emerald umbrella tier
    {x: 0.45, y: 7.0, z: 0.12, rx: 5.4, ry: 3.2, col: '#b8dbbd', rotY: 0.7},
    {x: 2.95, y: 6.72, z: 0.68, rx: 4.2, ry: 2.8, col: '#cde6bc', rotY: 1.4},
    {x: 4.55, y: 5.45, z: 1.25, rx: 3.5, ry: 2.4, col: '#d9ebb8', rotY: 2.1},
    {x: -1.95, y: 6.55, z: -0.22, rx: 4.0, ry: 2.7, col: '#a8cca8', rotY: 0.4},
    {x: 1.35, y: 6.82, z: -1.65, rx: 4.0, ry: 2.6, col: '#c4e0b8', rotY: 2.8},
    {x: 1.8, y: 6.42, z: 2.05, rx: 3.8, ry: 2.5, col: '#cfe8bd', rotY: 0.9},
    // High sunlit crowning peak catching the Sulawesi sky
    {x: 0.55, y: 7.95, z: 0.18, rx: 4.6, ry: 2.9, col: '#e3f0be', rotY: 1.6},
    {x: 1.95, y: 7.62, z: 0.55, rx: 3.5, ry: 2.5, col: '#f2f5c4', rotY: 2.3},
    {x: -0.75, y: 7.45, z: -0.15, rx: 3.4, ry: 2.4, col: '#d4e8bc', rotY: 0.2},
    {x: 0.52, y: 8.72, z: 0.15, rx: 3.2, ry: 2.2, col: '#fff7d1', rotY: 1.0},
  ];
  for (const cs of boughTierSpecs) {
    const cm = makeLeafCardMat(photoBanyanTex, cs.col);
    const cg = new THREE.Group();
    cg.position.set(cs.x, cs.y, cs.z);
    cg.rotation.y = cs.rotY;
    const p1 = new THREE.Mesh(crownCardGeo, cm);
    p1.scale.set(cs.rx, cs.ry, 1);
    const p2 = new THREE.Mesh(crownCardGeo, cm);
    p2.scale.set(cs.rx, cs.ry, 1);
    p2.rotation.y = Math.PI / 2;
    const p3 = new THREE.Mesh(crownCardGeo, cm);
    p3.scale.set(cs.rx * 0.95, cs.rx * 0.88, 1);
    p3.rotation.x = Math.PI / 2;
    cg.add(p1, p2, p3);
    canopyGroup.add(cg);
  }

  // Soft warm-aqua floating glass dew-lanterns hung tastefully beneath the stately crown
  const dewGeo = trackGeo(new THREE.OctahedronGeometry(0.16, 1));
  for (const [lx, ly, lz, lm] of [
    [3.5, 4.45, 1.35, aquaGlowMat] as const,
    [2.1, 4.55, 2.2, lanternGlowMat] as const,
    [-1.7, 4.45, 0.95, aquaGlowMat] as const,
    [0.95, 4.55, -2.35, lanternGlowMat] as const,
  ]) {
    const cord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.72, 4)), goldMat);
    cord.position.set(lx, ly + 0.42, lz);
    const orb = new THREE.Mesh(dewGeo, lm);
    orb.position.set(lx, ly, lz);
    glowingOrbs.push(orb);
    canopyGroup.add(cord, orb);
  }

  treeGroup.add(canopyGroup);
  group.add(treeGroup);

  // =========================================================================
  // 5. FOUR SIDE ZONE PAVILIONS (COASTAL & FANTASY PS2 ARCHITECTURE)
  // =========================================================================
  const buildPavilionSign = (
    x: number,
    y: number,
    z: number,
    label: string,
    accent: string,
    room: Exclude<RoomId, 'anomaly'>,
    rotY = 0,
  ) => {
    const sg = new THREE.Group();
    sg.position.set(x, y, z);
    sg.rotation.y = rotY;
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.62, 0.94, 0.14)), woodDarkMat);
    frame.castShadow = castShadow;
    frame.userData.interactRoom = room;
    const resolvedLabel = resolveSignText(room, opts.signLabels) || label;
    const stex = createSignTexture(resolvedLabel, accent, currentSignFontFamily);
    const boardMatF = trackMat(new THREE.MeshBasicMaterial({map: stex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}));
    const boardMatB = trackMat(new THREE.MeshBasicMaterial({map: stex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}));
    registerSign(room, stex, [boardMatF, boardMatB], accent, resolvedLabel);
    const board = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(3.46, 0.84)),
      boardMatF,
    );
    board.position.z = 0.085;
    board.renderOrder = 120;
    board.userData.interactRoom = room;
    const boardBack = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(3.46, 0.84)),
      boardMatB,
    );
    boardBack.position.z = -0.085;
    boardBack.rotation.y = Math.PI;
    boardBack.renderOrder = 120;
    boardBack.userData.interactRoom = room;
    const topCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.78, 0.1, 0.22)), goldMat);
    topCap.position.y = 0.5;
    const bottomCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.78, 0.08, 0.2)), goldMat);
    bottomCap.position.y = -0.5;
    sg.renderOrder = 115;
    sg.add(frame, board, boardBack, topCap, bottomCap);
    group.add(sg);
    interactables.push(frame, board, boardBack);
  };

  const makeHangingLantern = (parent: THREE.Group, lx: number, ly: number, lz: number, mat: THREE.Material) => {
    const lg = new THREE.Group();
    lg.position.set(lx, ly, lz);
    const chain = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6)), goldMat);
    chain.position.y = -0.21;
    const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.24, 0.18, 8)), woodDarkMat);
    cap.position.y = -0.44;
    const bulb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.16, 1)), mat);
    bulb.position.y = -0.6;
    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.08, 0.08, 6)), goldMat);
    base.position.y = -0.74;
    lg.add(chain, cap, bulb, base);
    parent.add(lg);
    swayingLanterns.push(lg);
    glowingOrbs.push(bulb);
  };

  // --- DERMAGA MEDIAWIKI (West) ---
  const mwGroup = new THREE.Group();
  mwGroup.position.set(-13.2, 0, -1.6);
  const mwDockBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.45, 0.26, 2.85)), woodDeckMat);
  mwDockBase.position.y = 0.13;
  mwDockBase.receiveShadow = recvShadow;
  mwDockBase.userData.interactRoom = 'mediawiki';
  const mwStep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 0.14, 0.55)), woodTeakMat);
  mwStep.position.set(0.35, 0.07, 1.56);
  mwStep.receiveShadow = recvShadow;
  // Stone corner footings under the mini-dock
  for (const fx of [-1.52, 1.52]) {
    for (const fz of [-1.22, 1.22]) {
      const foot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.34, 0.46)), stoneMat);
      foot.position.set(fx, 0.12, fz);
      mwGroup.add(foot);
    }
  }
  const mwDesk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.55, 0.96, 1.26)), woodTeakMat);
  mwDesk.position.set(0, 0.72, -0.2);
  mwDesk.castShadow = castShadow;
  mwDesk.userData.interactRoom = 'mediawiki';
  const mwDeskTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.74, 0.12, 1.44)), woodDarkMat);
  mwDeskTop.position.set(0, 1.24, -0.2);
  mwDeskTop.castShadow = castShadow;
  mwDeskTop.userData.interactRoom = 'mediawiki';
  // Dual angled cyan & mint translation screens with dark bezels
  const mwFrameMat = trackMat(makePhong({color: '#1b3644', shininess: 40}));
  const mwScreenBezelL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.16, 0.84, 0.14)), mwFrameMat);
  mwScreenBezelL.position.set(-0.46, 1.76, -0.28);
  mwScreenBezelL.rotation.y = 0.28;
  mwScreenBezelL.userData.interactRoom = 'mediawiki';
  const mwScreen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.02, 0.7)),
    trackMat(new THREE.MeshBasicMaterial({color: '#73b3bd'})),
  );
  mwScreen.position.set(0, 0, 0.075);
  mwScreen.userData.interactRoom = 'mediawiki';
  mwScreenBezelL.add(mwScreen);

  const mwScreenBezelR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.68, 0.12)), mwFrameMat);
  mwScreenBezelR.position.set(0.62, 1.66, -0.14);
  mwScreenBezelR.rotation.y = -0.32;
  mwScreenBezelR.userData.interactRoom = 'mediawiki';
  const mwScreenR = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.78, 0.54)),
    trackMat(new THREE.MeshBasicMaterial({color: '#96bab6'})),
  );
  mwScreenR.position.set(0, 0, 0.065);
  mwScreenR.userData.interactRoom = 'mediawiki';
  mwScreenBezelR.add(mwScreenR);

  // Soft glowing keyboard/lontar console pad + scroll tube + desk lantern
  const mwPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.96, 0.06, 0.36)), aquaGlowMat);
  mwPad.position.set(-0.18, 1.32, 0.22);
  const mwScroll = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.56, 10)),
    trackMat(makePhong({color: '#f7e6c4', shininess: 22})),
  );
  mwScroll.rotation.z = Math.PI / 2;
  mwScroll.rotation.y = 0.22;
  mwScroll.position.set(0.84, 1.36, 0.24);
  const mwScrollCapL = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.08, 8)), goldMat);
  mwScrollCapL.position.y = 0.29;
  const mwScrollCapR = mwScrollCapL.clone();
  mwScrollCapR.position.y = -0.29;
  mwScroll.add(mwScrollCapL, mwScrollCapR);
  const mwLampStand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.1, 0.36, 8)), goldMat);
  mwLampStand.position.set(-1.08, 1.46, 0.18);
  const mwLampBulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 8, 8)), lanternGlowMat);
  mwLampBulb.position.set(-1.08, 1.7, 0.18);
  glowingOrbs.push(mwLampBulb);
  const mwStool = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.24, 0.48, 10)), woodTeakMat);
  mwStool.position.set(0.1, 0.5, 0.85);
  mwStool.castShadow = castShadow;

  const smallPostGeo = trackGeo(new THREE.BoxGeometry(0.24, 3.25, 0.24));
  for (const px of [-1.48, 1.48]) {
    for (const pz of [-1.18, 1.18]) {
      const p = new THREE.Mesh(smallPostGeo, woodDarkMat);
      p.position.set(px, 1.76, pz);
      p.castShadow = castShadow;
      const collar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.14, 0.32)), goldMat);
      collar.position.set(px, 0.44, pz);
      mwGroup.add(p, collar);
    }
  }
  const mwFascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.48, 0.18, 2.86)), woodDarkMat);
  mwFascia.position.y = 3.36;
  const mwRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.92, 1.62, 4)), roofMat);
  mwRoof.position.y = 4.18;
  mwRoof.rotation.y = Math.PI / 4;
  mwRoof.castShadow = castShadow;
  const mwSpire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.16, 0.56, 8)), goldMat);
  mwSpire.position.y = 5.18;
  makeHangingLantern(mwGroup, -1.32, 3.3, 1.32, aquaGlowMat);
  makeHangingLantern(mwGroup, 1.32, 3.3, 1.32, lanternGlowMat);
  mwGroup.add(
    mwDockBase,
    mwStep,
    mwDesk,
    mwDeskTop,
    mwScreenBezelL,
    mwScreenBezelR,
    mwPad,
    mwScroll,
    mwLampStand,
    mwLampBulb,
    mwStool,
    mwFascia,
    mwRoof,
    mwSpire,
  );
  group.add(mwGroup);
  interactables.push(mwDockBase, mwDesk, mwDeskTop, mwScreenBezelL, mwScreen, mwScreenBezelR, mwScreenR);
  buildPavilionSign(-13.2, 3.82, 0.62, 'DERMAGA MEDIAWIKI', '#38bdf8', 'mediawiki', 0.34);

  // Decorative cargo crates/barrel & rope coil near Dermaga MediaWiki
  const mwCrate = new THREE.Mesh(crateGeo, woodTeakMat);
  mwCrate.position.set(-14.8, 0.33, 1.4);
  mwCrate.rotation.y = 0.24;
  mwCrate.castShadow = castShadow;
  const mwBarrel = new THREE.Mesh(barrelGeo, woodDarkMat);
  mwBarrel.position.set(-14.28, 0.39, 1.92);
  mwBarrel.castShadow = castShadow;
  const mwRope = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.28, 0.08, 8, 16)), ropeMat);
  mwRope.rotation.x = Math.PI / 2;
  mwRope.position.set(-14.1, 0.08, 1.2);
  group.add(mwCrate, mwBarrel, mwRope);

  // --- MERCUSUAR BAHASA (East) — Coastal Striped Lighthouse ---
  const langGroup = new THREE.Group();
  langGroup.position.set(13.2, 0, -1.6);
  const langWhiteMat = trackMat(makePhong({color: '#d8dedd', shininess: 6, specular: '#cfd6d6'}));
  const langTealMat = trackMat(makePhong({color: '#46877e', shininess: 8, specular: '#a2bfb9'}));
  const langCoralMat = trackMat(makePhong({color: '#ad6d5d', shininess: 8, specular: '#c9a99d'}));

  const langPlinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.78, 2.02, 0.34, 8)), stoneMat);
  langPlinth.position.y = 0.17;
  langPlinth.receiveShadow = recvShadow;
  langPlinth.userData.interactRoom = 'languages';
  const langBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.48, 1.66, 0.28, 8)), stoneLightMat);
  langBase.position.y = 0.46;
  langBase.receiveShadow = recvShadow;
  langBase.userData.interactRoom = 'languages';

  // Striped tapered lighthouse shaft
  const band1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.12, 1.26, 0.85, 14)), langWhiteMat);
  band1.position.y = 1.02;
  band1.castShadow = castShadow;
  band1.userData.interactRoom = 'languages';
  const band2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.0, 1.12, 0.62, 14)), langTealMat);
  band2.position.y = 1.75;
  band2.castShadow = castShadow;
  band2.userData.interactRoom = 'languages';
  const band3 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.9, 1.0, 0.62, 14)), langWhiteMat);
  band3.position.y = 2.36;
  band3.castShadow = castShadow;
  band3.userData.interactRoom = 'languages';

  // Warm arched wooden doorway facing courtyard
  const langDoorFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.94, 0.16)), woodDarkMat);
  langDoorFrame.position.set(-0.34, 0.98, 1.16);
  langDoorFrame.rotation.y = -0.28;
  const langDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.78, 0.18)), warmDoorMat);
  langDoor.position.set(-0.34, 0.96, 1.17);
  langDoor.rotation.y = -0.28;
  langDoor.userData.interactRoom = 'languages';
  // Brass porthole windows on upper shaft
  const portGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 12));
  const portRimGeo = trackGeo(new THREE.TorusGeometry(0.18, 0.04, 6, 14));
  for (const ang of [Math.PI * 0.45, Math.PI * 0.95, Math.PI * 1.45]) {
    const px = Math.sin(ang) * 0.95;
    const pz = Math.cos(ang) * 0.95;
    const port = new THREE.Mesh(portGeo, lanternGlowMat);
    port.position.set(px, 2.36, pz);
    port.rotation.z = Math.PI / 2;
    port.rotation.y = ang + Math.PI / 2;
    const rim = new THREE.Mesh(portRimGeo, goldMat);
    rim.position.set(px * 1.03, 2.36, pz * 1.03);
    rim.rotation.y = ang;
    langGroup.add(port, rim);
  }

  // Wrap-around coastal gallery balcony & railing
  const langDeck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.36, 1.18, 0.22, 16)), woodDeckMat);
  langDeck.position.y = 2.74;
  langDeck.castShadow = castShadow;
  const langRailRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.26, 0.05, 8, 20)), goldMat);
  langRailRing.rotation.x = Math.PI / 2;
  langRailRing.position.y = 3.22;
  const railPostGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.46, 6));
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const rp = new THREE.Mesh(railPostGeo, woodDarkMat);
    rp.position.set(Math.cos(ang) * 1.26, 3.0, Math.sin(ang) * 1.26);
    langGroup.add(rp);
  }

  // Open lantern glass room mullions
  const mullionGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 1.38, 6));
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const ml = new THREE.Mesh(mullionGeo, goldMat);
    ml.position.set(Math.cos(ang) * 0.92, 3.52, Math.sin(ang) * 0.92);
    langGroup.add(ml);
  }

  // Floating emerald language crystal orbited by two tilted golden astrolabe rings
  const langGlobe = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.56, 2)),
    trackMat(
      makePhong({
        color: '#63a691',
        emissive: '#1e5244',
        emissiveIntensity: 0.25,
        shininess: 32,
        specular: '#b8d1c8',
      }),
    ),
  );
  langGlobe.position.y = 3.52;
  langGlobe.userData.interactRoom = 'languages';
  const langHalo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.76, 0.045, 8, 24)), goldMat);
  langHalo.position.y = 3.52;
  langHalo.rotation.x = Math.PI / 2.6;
  const langHalo2 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.68, 0.035, 8, 24)), aquaGlowMat);
  langHalo2.position.y = 3.52;
  langHalo2.rotation.x = -Math.PI / 3;
  langHalo2.rotation.y = Math.PI / 4;

  // Bright coral dome roof & golden lightning spire
  const langRoofEave = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.16, 1.24, 0.14, 16)), woodDarkMat);
  langRoofEave.position.y = 4.24;
  const langRoof = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.06, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)), langCoralMat);
  langRoof.position.y = 4.24;
  langRoof.castShadow = castShadow;
  const langSpire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.14, 0.65, 8)), goldMat);
  langSpire.position.y = 5.56;
  const langTipOrb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.14, 0)), lanternGlowMat);
  langTipOrb.position.y = 5.9;
  glowingOrbs.push(langTipOrb);

  // Rotating tapered low-poly lighthouse beacon cones with Bayer-dithered alpha gradients
  const mercusuarBeaconPivot = new THREE.Group();
  mercusuarBeaconPivot.position.set(0, 3.55, 0);
  const beaconConeGeo = trackGeo(new THREE.CylinderGeometry(0.18, 2.75, 12.6, 6, 1, true));
  beaconConeGeo.translate(0, -6.3, 0);
  const beaconConeMat = trackMat(createVolumetricShaftMaterial('#62fff0', 0.28));
  const beaconConeMatWarm = trackMat(createVolumetricShaftMaterial('#ffe082', 0.2));
  const beaconA = new THREE.Mesh(beaconConeGeo, beaconConeMat);
  beaconA.rotation.z = Math.PI / 2 - 0.14;
  beaconA.renderOrder = 85;
  const beaconB = new THREE.Mesh(beaconConeGeo, beaconConeMatWarm);
  beaconB.rotation.z = -Math.PI / 2 + 0.14;
  beaconB.renderOrder = 85;
  mercusuarBeaconPivot.add(beaconA, beaconB);

  langGroup.add(
    langPlinth,
    langBase,
    band1,
    band2,
    band3,
    langDoorFrame,
    langDoor,
    langDeck,
    langRailRing,
    langGlobe,
    langHalo,
    langHalo2,
    langRoofEave,
    langRoof,
    langSpire,
    langTipOrb,
    mercusuarBeaconPivot,
  );
  group.add(langGroup);
  interactables.push(langPlinth, langBase, band1, band2, band3, langDoor, langGlobe);
  buildPavilionSign(13.2, 2.08, 0.14, 'MERCUSUAR BAHASA', '#34d399', 'languages', -0.34);

  // --- RUANG KOMPAS (Lower-West) — Coastal Compass Rose & Stat Pillars ---
  const statsGroup = new THREE.Group();
  statsGroup.position.set(-11.4, 0, 6.4);
  const sTerrace = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.05, 2.28, 0.34, 8)), stoneLightMat);
  sTerrace.position.y = 0.17;
  sTerrace.receiveShadow = recvShadow;
  sTerrace.userData.interactRoom = 'stats';
  const sInnerRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.56, 0.06, 8, 24)), goldMat);
  sInnerRing.rotation.x = Math.PI / 2;
  sInnerRing.position.y = 0.36;
  // N/E/S/W inlaid golden compass diamond star points
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const pt = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.22, 0.72, 4)), i === 0 ? coralGlowMat : goldMat);
    pt.rotation.x = Math.PI / 2;
    pt.rotation.z = -ang;
    pt.position.set(Math.sin(ang) * 1.18, 0.36, -Math.cos(ang) * 1.18);
    statsGroup.add(pt);
  }
  // Open-air corner timber posts & light canopy frame
  const compassPostGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 2.95, 8));
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const px = Math.cos(ang) * 1.62;
    const pz = Math.sin(ang) * 1.62;
    const cp = new THREE.Mesh(compassPostGeo, woodDarkMat);
    cp.position.set(px, 1.78, pz);
    cp.castShadow = castShadow;
    statsGroup.add(cp);
  }
  const sRoofFrame = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.72, 0.12, 8, 8)), woodTeakMat);
  sRoofFrame.rotation.x = Math.PI / 2;
  sRoofFrame.rotation.z = Math.PI / 8;
  sRoofFrame.position.y = 3.24;
  makeHangingLantern(statsGroup, -1.16, 3.2, 1.16, lanternGlowMat);
  makeHangingLantern(statsGroup, 1.16, 3.2, 1.16, aquaGlowMat);

  // Central sculpted brass maritime compass pedestal + animated golden needle
  const cPedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.56, 0.92, 10)), stoneMat);
  cPedestal.position.set(0, 0.8, 0.42);
  cPedestal.castShadow = castShadow;
  cPedestal.userData.interactRoom = 'stats';
  const cRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.5, 0.06, 8, 20)), goldMat);
  cRim.rotation.x = Math.PI / 2;
  cRim.position.set(0, 1.28, 0.42);
  const cFace = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 16)),
    trackMat(makePhong({color: '#e6f7ff', shininess: 60})),
  );
  cFace.position.set(0, 1.27, 0.42);
  const compassNeedle = new THREE.Group();
  compassNeedle.position.set(0, 1.35, 0.42);
  const needleN = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.11, 0.42, 4)),
    trackMat(makePhong({color: '#ff5c77', emissive: '#a01c34', emissiveIntensity: 0.35, shininess: 65})),
  );
  needleN.rotation.x = -Math.PI / 2;
  needleN.position.z = -0.2;
  const needleS = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.42, 4)), goldMat);
  needleS.rotation.x = Math.PI / 2;
  needleS.position.z = 0.2;
  const needleCore = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.1, 8, 8)), aquaGlowMat);
  compassNeedle.add(needleN, needleS, needleCore);

  // 4 rounded glowing crystal stat pillars arranged in a rear crescent
  const barColors = ['#c27c82', '#c7ad69', '#67a189', '#6f9eb3'];
  const barHeights = [0.95, 1.56, 2.12, 1.72];
  const barOffsets: Array<[number, number]> = [
    [-1.08, -0.45],
    [-0.4, -0.92],
    [0.38, -0.92],
    [1.06, -0.45],
  ];
  barHeights.forEach((bh, idx) => {
    const [bx, bz] = barOffsets[idx];
    const bar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.22, 0.26, bh, 8)),
      trackMat(makePhong({color: barColors[idx], emissive: barColors[idx], emissiveIntensity: 0.2, shininess: 68, specular: '#ffffff'})),
    );
    bar.position.set(bx, 0.34 + bh / 2, bz);
    bar.castShadow = castShadow;
    bar.userData.interactRoom = 'stats';
    const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.26, 0.04, 6, 12)), goldMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(bx, 0.38 + bh, bz);
    const capGem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.15, 0)), lanternGlowMat);
    capGem.position.set(bx, 0.64 + bh, bz);
    glowingOrbs.push(capGem);
    statsGroup.add(bar, collar, capGem);
    interactables.push(bar);
  });
  statsGroup.add(sTerrace, sInnerRing, sRoofFrame, cPedestal, cRim, cFace, compassNeedle);
  group.add(statsGroup);
  interactables.push(sTerrace, cPedestal);
  buildPavilionSign(-11.4, 3.88, 8.28, 'RUANG KOMPAS', '#facc15', 'stats', 0.4);

  // --- BALAI PANDUAN (Lower-East) — Bugis Coastal Reading Gazebo ---
  const guideGroup = new THREE.Group();
  guideGroup.position.set(11.4, 0, 6.4);
  const gDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.48, 0.3, 2.75)), woodDeckMat);
  gDeck.position.y = 0.15;
  gDeck.receiveShadow = recvShadow;
  gDeck.userData.interactRoom = 'guide';
  for (const fx of [-1.5, 1.5]) {
    for (const fz of [-1.14, 1.14]) {
      const gFoot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.32, 0.42)), stoneMat);
      gFoot.position.set(fx, 0.12, fz);
      const gp = new THREE.Mesh(smallPostGeo, woodDarkMat);
      gp.position.set(fx, 1.76, fz);
      gp.castShadow = castShadow;
      guideGroup.add(gFoot, gp);
    }
  }
  // Low carved side railings
  for (const rx of [-1.48, 1.48]) {
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.12, 2.18)), woodTeakMat);
    rail.position.set(rx, 0.94, 0);
    guideGroup.add(rail);
  }
  // Double-tiered carved teak bookshelf with books & rolled Lontara scrolls
  const shelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.38, 2.02, 0.62)), woodDarkMat);
  shelf.position.set(0, 1.31, -0.68);
  shelf.castShadow = castShadow;
  shelf.userData.interactRoom = 'guide';
  const shelfCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.58, 0.14, 0.72)), goldMat);
  shelfCrown.position.set(0, 2.36, -0.68);
  const bookColors = ['#b87980', '#c4ab6c', '#7094a8', '#68967f', '#9584ad'];
  for (let row = 0; row < 2; row++) {
    for (let b = 0; b < 5; b++) {
      const book = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, 0.46, 0.38)),
        trackMat(makePhong({color: bookColors[(b + row * 2) % bookColors.length], shininess: 30})),
      );
      book.position.set(-0.78 + b * 0.39, 0.94 + row * 0.72, -0.48);
      book.rotation.z = b === 4 && row === 0 ? -0.14 : 0;
      guideGroup.add(book);
    }
  }
  // Rolled lontar scrolls tucked on top of the bookshelf
  for (let s = 0; s < 3; s++) {
    const sc = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.62, 8)),
      trackMat(makePhong({color: '#f5e2bd', shininess: 18})),
    );
    sc.rotation.z = Math.PI / 2;
    sc.rotation.y = (s - 1) * 0.18;
    sc.position.set(-0.52 + s * 0.52, 2.51, -0.62);
    guideGroup.add(sc);
  }
  // Front wooden reading lectern with open glowing guide book
  const lecternStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.24, 0.96, 8)), woodTeakMat);
  lecternStem.position.set(-0.34, 0.78, 0.48);
  lecternStem.castShadow = castShadow;
  lecternStem.userData.interactRoom = 'guide';
  const lecternTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.96, 0.1, 0.68)), woodDarkMat);
  lecternTop.position.set(-0.34, 1.3, 0.48);
  lecternTop.rotation.x = 0.42;
  lecternTop.userData.interactRoom = 'guide';
  const openPageL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.06, 0.52)), lanternGlowMat);
  openPageL.position.set(-0.54, 1.37, 0.46);
  openPageL.rotation.x = 0.42;
  openPageL.rotation.z = 0.1;
  openPageL.userData.interactRoom = 'guide';
  const openPageR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.06, 0.52)), lanternGlowMat);
  openPageR.position.set(-0.14, 1.37, 0.46);
  openPageR.rotation.x = 0.42;
  openPageR.rotation.z = -0.1;
  openPageR.userData.interactRoom = 'guide';

  // Cozy woven Bugis cushion & tiny side tea table with terracotta jar
  const cushion = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.42, 0.46, 0.16, 12)),
    trackMat(makePhong({color: '#b56fe8', shininess: 18})),
  );
  cushion.position.set(0.86, 0.38, 0.54);
  const teaTable = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.34, 0.28, 0.44, 10)), woodTeakMat);
  teaTable.position.set(0.88, 0.52, -0.02);
  const teaPot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), jarMat);
  teaPot.position.set(0.88, 0.86, -0.02);

  // Stepped terracotta awning roof & hanging lanterns
  const gFascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.64, 0.18, 2.94)), woodDarkMat);
  gFascia.position.y = 3.36;
  const gRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.05, 1.64, 4)), roofMat);
  gRoof.position.y = 4.22;
  gRoof.rotation.y = Math.PI / 4;
  gRoof.castShadow = castShadow;
  const gSpire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.15, 0.52, 8)), goldMat);
  gSpire.position.y = 5.2;
  makeHangingLantern(guideGroup, -1.28, 3.3, 1.24, coralGlowMat);
  makeHangingLantern(guideGroup, 1.28, 3.3, 1.24, lanternGlowMat);

  guideGroup.add(
    gDeck,
    shelf,
    shelfCrown,
    lecternStem,
    lecternTop,
    openPageL,
    openPageR,
    cushion,
    teaTable,
    teaPot,
    gFascia,
    gRoof,
    gSpire,
  );
  group.add(guideGroup);
  interactables.push(gDeck, shelf, lecternStem, lecternTop, openPageL, openPageR);
  buildPavilionSign(11.4, 3.74, 8.68, 'BALAI PANDUAN', '#c084fc', 'guide', -0.4);

  // =========================================================================
  // 6. FREESTANDING PAPAN MADING PANTAI & PAPAN PERINGKAT
  // =========================================================================
  let madingTex = createMadingBoardTexture(opts.madingCount ?? 0);
  const madingMat = trackMat(new THREE.MeshBasicMaterial({map: madingTex}));
  const buildBoard = (
    x: number,
    z: number,
    rotY: number,
    faceMat: THREE.Material,
    signText: string,
    accent: string,
    action: 'mading' | 'leaderboard',
  ) => {
    const bg = new THREE.Group();
    bg.position.set(x, 0, z);
    bg.rotation.y = rotY;
    for (const px of [-1.15, 1.15]) {
      const p = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 2.7, 0.22)), woodDarkMat);
      p.position.set(px, 1.35, 0);
      p.castShadow = castShadow;
      bg.add(p);
    }
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.65, 1.9, 0.18)), woodTeakMat);
    frame.position.set(0, 1.75, 0);
    frame.castShadow = castShadow;
    frame.userData.interactBoard = action;
    const face = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.35, 1.6)), faceMat);
    face.position.set(0, 1.75, 0.1);
    face.userData.interactBoard = action;
    const awning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.98, 0.18, 0.85)), roofMat);
    awning.position.set(0, 2.78, 0.18);
    awning.rotation.x = 0.28;
    const resolvedBoardText = resolveSignText(action, opts.signLabels) || signText;
    const st = createSignTexture(resolvedBoardText, accent, currentSignFontFamily);
    const bannerMat = trackMat(new THREE.MeshBasicMaterial({map: st, polygonOffset: true, polygonOffsetFactor: -2}));
    registerSign(action, st, [bannerMat], accent, resolvedBoardText);
    const bannerBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.42, 0.64, 0.12)), woodDarkMat);
    bannerBack.position.set(0, 3.32, 0.14);
    bannerBack.castShadow = castShadow;
    const bannerCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.5, 0.08, 0.16)), goldMat);
    bannerCap.position.set(0, 3.66, 0.14);
    const bannerPostL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.44, 0.1)), woodDarkMat);
    bannerPostL.position.set(-0.92, 2.92, 0.12);
    const bannerPostR = bannerPostL.clone();
    bannerPostR.position.x = 0.92;
    const banner = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2.3, 0.56)),
      bannerMat,
    );
    banner.position.set(0, 3.32, 0.22);
    banner.renderOrder = 120;
    banner.userData.interactBoard = action;
    bg.add(frame, face, awning, bannerPostL, bannerPostR, bannerBack, bannerCap, banner);
    group.add(bg);
    interactables.push(frame, face, bannerBack, banner);
  };

  buildBoard(MADING_BOARD_POS.x, MADING_BOARD_POS.z, 0.3, madingMat, 'MADING PANTAI', '#f59e0b', 'mading');
  const lbTex = trackTex(createLeaderboardBoardTexture());
  const lbMat = trackMat(new THREE.MeshBasicMaterial({map: lbTex}));
  buildBoard(
    LEADERBOARD_BOARD_POS.x,
    LEADERBOARD_BOARD_POS.z,
    -0.3,
    lbMat,
    'PERINGKAT',
    '#facc15',
    'leaderboard',
  );

  // Decorative terracotta planters with coastal Pandan leaf rosettes flanking Rumah Panggung corners
  const pandanBladeGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.04, 0.86));
  const pandanMat = trackMat(makePhong({color: '#52784e', shininess: 0, flatShading: true}));
  for (const fx of [-5.85, 5.85]) {
    const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.46, 0.34, 0.58, 12)), jarMat);
    pot.position.set(fx, 0.29, -8.6);
    pot.castShadow = castShadow;
    const tuft = new THREE.Group();
    tuft.position.set(fx, 0.6, -8.6);
    for (let b = 0; b < 9; b++) {
      const ang = (b / 9) * Math.PI * 2;
      const blade = new THREE.Mesh(pandanBladeGeo, pandanMat);
      blade.position.set(Math.sin(ang) * 0.28, 0.24 + (b % 2) * 0.1, Math.cos(ang) * 0.28);
      blade.rotation.y = ang;
      blade.rotation.x = -0.58 - (b % 3) * 0.12;
      tuft.add(blade);
    }
    group.add(pot, tuft);
  }

  // Twin muted coastal lamp posts framing the south entrance dirt path
  for (const lx of [-3.85, 3.85]) {
    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.36, 0.32, 10)), stoneLightMat);
    base.position.set(lx, 0.16, 8.6);
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 2.35, 10)), woodDarkMat);
    pole.position.set(lx, 1.35, 8.6);
    const lamp = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 12, 10)), lx < 0 ? aquaGlowMat : lanternGlowMat);
    lamp.position.set(lx, 2.62, 8.6);
    const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.36, 0.24, 10)), goldMat);
    cap.position.set(lx, 2.9, 8.6);
    group.add(base, pole, lamp, cap);
    glowingOrbs.push(lamp);
  }

  // --- EXTRA 1997 PSX VILLAGE DETAIL: GAPURA ARCH, SILK RACK, BENCHES, BASKETS & STEPPING STONES ---
  // Carved Bugis Gapura Adat entrance archway at the south village fence opening
  const gapuraGroup = new THREE.Group();
  gapuraGroup.position.set(0, 0, 12.2);
  for (const gx of [-3.35, 3.35]) {
    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.72, 1.1)), stoneMat);
    plinth.position.set(gx, 0.36, 0);
    const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 4.05, 0.68)), woodDarkMat);
    pillar.position.set(gx, 2.38, 0);
    pillar.castShadow = castShadow;
    const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.76, 0.85, 4)), roofMat);
    cap.position.set(gx, 4.82, 0);
    cap.rotation.y = Math.PI / 4;
    const fin = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.18, 1)), goldMat);
    fin.position.set(gx, 5.42, 0);
    gapuraGroup.add(plinth, pillar, cap, fin);
    makeHangingLantern(gapuraGroup, gx * 0.82, 4.0, 0.35, lanternGlowMat);
  }
  const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.8, 0.52, 0.62)), woodTeakMat);
  lintel.position.set(0, 4.18, 0);
  lintel.castShadow = castShadow;
  const lintelGold = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.1, 0.14, 0.72)), goldMat);
  lintelGold.position.set(0, 4.5, 0);
  const gapuraSignText = resolveSignText('gapura', opts.signLabels);
  const gapuraSignTex = createSignTexture(gapuraSignText, '#facc15', currentSignFontFamily);
  const gapuraSignMat = trackMat(new THREE.MeshBasicMaterial({map: gapuraSignTex, side: THREE.DoubleSide}));
  registerSign('gapura', gapuraSignTex, [gapuraSignMat], '#facc15', gapuraSignText);
  const gapuraBanner = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(4.2, 0.86)),
    gapuraSignMat,
  );
  gapuraBanner.position.set(0, 4.18, 0.34);
  gapuraGroup.add(lintel, lintelGold, gapuraBanner);
  group.add(gapuraGroup);

  // Fluttering silk Lipa' Sabbe sarong drying rack beside Rumah Panggung (warm woven color accent)
  const rackGroup = new THREE.Group();
  rackGroup.position.set(-7.6, 0, -14.2);
  rackGroup.rotation.y = 0.25;
  for (const rx of [-1.2, 1.2]) {
    const rp = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 2.05, 8)), woodDarkMat);
    rp.position.set(rx, 1.02, 0);
    rp.castShadow = castShadow;
    rackGroup.add(rp);
  }
  const rackBar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 2.65, 8)), woodTeakMat);
  rackBar.rotation.z = Math.PI / 2;
  rackBar.position.set(0, 1.98, 0);
  rackGroup.add(rackBar);
  const silkA = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.88, 1.25)),
    trackMat(makePhong({map: cushionTexA, side: THREE.DoubleSide, shininess: 48, specular: '#ffd98f'})),
  );
  silkA.position.set(-0.55, 1.32, 0);
  const silkB = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.88, 1.15)),
    trackMat(makePhong({map: cushionTexB, side: THREE.DoubleSide, shininess: 48, specular: '#ffc2d6'})),
  );
  silkB.position.set(0.55, 1.38, 0);
  rackGroup.add(silkA, silkB);
  group.add(rackGroup);

  // Carved teak courtyard benches, woven bamboo rice baskets (baku') & flat stepping stones
  const benchPositions: Array<[number, number, number]> = [
    [-5.8, 2.6, 0.65],
    [6.1, 2.3, -0.58],
    [4.6, -7.8, -0.25],
  ];
  for (const [bx, bz, bry] of benchPositions) {
    const bg = new THREE.Group();
    bg.position.set(bx, 0, bz);
    bg.rotation.y = bry;
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.12, 0.56)), woodDeckMat);
    seat.position.y = 0.44;
    seat.castShadow = castShadow;
    const legA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.44, 0.46)), woodDarkMat);
    legA.position.set(-0.65, 0.22, 0);
    const legB = legA.clone();
    legB.position.x = 0.65;
    bg.add(seat, legA, legB);
    group.add(bg);
  }
  const basketMat = trackMat(makePhong({color: '#b88f4c', shininess: 22, specular: '#ffe0a6'}));
  const basketGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.22, 0.36, 10));
  for (const [kx, kz, ks] of [
    [-12.2, 1.1, 1.0],
    [-11.6, 1.5, 0.78],
    [5.3, -8.3, 0.92],
    [13.0, 4.9, 0.85],
    [-8.9, 7.6, 0.9],
  ] as const) {
    const bk = new THREE.Mesh(basketGeo, basketMat);
    bk.position.set(kx, 0.18 * ks, kz);
    bk.scale.setScalar(ks);
    bk.castShadow = castShadow;
    group.add(bk);
  }
  const stepGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.52, 0.08, 7));
  for (const [sx, sz, srx] of [
    [0.05, 5.2, 1.0],
    [-0.18, 6.45, 0.88],
    [0.14, 7.65, 0.95],
    [-0.08, 8.9, 1.05],
    [0.1, 10.2, 0.92],
    [-3.6, 0.0, 0.8],
    [-5.1, -0.55, 0.86],
    [3.8, -0.05, 0.82],
    [5.4, -0.6, 0.88],
  ] as const) {
    const stp = new THREE.Mesh(stepGeo, stoneLightMat);
    stp.position.set(sx, 0.025, sz);
    stp.scale.set(srx, 1, srx * 0.78);
    stp.rotation.y = sx * 0.7;
    stp.receiveShadow = recvShadow;
    group.add(stp);
  }

  // =========================================================================
  // 7. AUTHENTIC SULAWESI COASTAL VEGETATION (LONTAR, KELAPA, PISANG, BAMBU!)
  // =========================================================================
  const rand = seededRand(2026);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  // Keep a clear northern bay corridor around x = [-7 .. 28], z < -28 so the elongated house & docked Pinisi shine!
  const isClearBayOrVillage = (x: number, z: number): boolean => {
    if (x > -19.2 && x < 19.2 && z > -18.5 && z < 13.8) return true;
    if (x > -8.5 && x < 16.8 && z <= -18.0 && z > -32.5) return true;
    if (z < -30.5 && x > -24 && x < 34) return true;
    return false;
  };

  // Shared Sulawesi flora materials (glossy moody late-afternoon olive-emerald CGI)
  const lontarTrunkMat = trackMat(makePhong({color: '#634f40', shininess: 22, flatShading: true}));
  const lontarLeafMatA = trackMat(makePhong({color: '#346e38', shininess: 48, specular: '#ffd98f', flatShading: true, side: THREE.DoubleSide}));
  const lontarLeafMatB = trackMat(makePhong({color: '#224f30', shininess: 38, specular: '#b8d18a', flatShading: true, side: THREE.DoubleSide}));
  const lontarStemMat = trackMat(makePhong({color: '#627d3a', shininess: 28, flatShading: true}));
  const lontarFruitMat = trackMat(makePhong({color: '#3d2c20', shininess: 48}));
  const cocoLeafMatA = trackMat(makePhong({color: '#2b6135', shininess: 48, specular: '#ffcf80', flatShading: true, side: THREE.DoubleSide}));
  const cocoLeafMatB = trackMat(makePhong({color: '#5c8a3b', shininess: 52, specular: '#ffe099', flatShading: true, side: THREE.DoubleSide}));
  const bananaStemMat = trackMat(makePhong({color: '#61823c', shininess: 36, flatShading: true}));
  const bananaLeafMat = trackMat(makePhong({color: '#4e8a38', shininess: 58, specular: '#ffe29c', flatShading: true, side: THREE.DoubleSide}));
  const nearLeafMat = trackMat(makePhong({map: leafTex, color: '#ced6a3', shininess: 42, specular: '#ffd98f', flatShading: true}));

  // Shared Sulawesi flora geometries (2D real-photo alpha-cutout cards for all leaves & fronds!)
  const lontarFanPetioleGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.06, 1.15));
  const lontarFanCardGeo = trackGeo(new THREE.PlaneGeometry(2.05, 2.05));
  lontarFanCardGeo.rotateX(-Math.PI / 2);
  const lontarFruitGeo = trackGeo(new THREE.DodecahedronGeometry(0.16, 0));
  const cocoFrondCardGeo = trackGeo(new THREE.PlaneGeometry(1.75, 2.75));
  cocoFrondCardGeo.translate(0, 1.32, 0);
  cocoFrondCardGeo.rotateX(Math.PI / 2);
  const bananaLeafCardGeo = trackGeo(new THREE.PlaneGeometry(1.12, 2.25));
  bananaLeafCardGeo.translate(0, 1.08, 0);
  bananaLeafCardGeo.rotateX(Math.PI / 2);

  // --- Pohon Lontar (Borassus flabellifer — real-photo alpha-cutout fan leaf cards!) ---
  const buildLontarPalm = (x: number, z: number, sc: number, rot: number) => {
    const lg = new THREE.Group();
    lg.position.set(x, 0, z);
    lg.rotation.y = rot;
    const h = 7.6 * sc;
    const trunk = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.19 * sc, 0.34 * sc, h, 7)),
      lontarTrunkMat,
    );
    trunk.position.y = h / 2;
    trunk.castShadow = castShadow;
    lg.add(trunk);
    for (let r = 0; r < 5; r++) {
      const ring = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.23 * sc, 0.25 * sc, 0.12 * sc, 6)),
        lontarTrunkMat,
      );
      ring.position.y = h * (0.48 + r * 0.095);
      lg.add(ring);
    }
    const crown = new THREE.Group();
    crown.position.y = h - 0.1 * sc;
    for (const ringDef of [
      {count: 7, pitch: 0.42, yOff: -0.1, mat: lontarCardMatB, phase: 0},
      {count: 6, pitch: -0.44, yOff: 0.3, mat: lontarCardMatA, phase: 0.52},
    ]) {
      for (let f = 0; f < ringDef.count; f++) {
        const ang = (f / ringDef.count) * Math.PI * 2 + ringDef.phase;
        const arm = new THREE.Group();
        arm.position.y = ringDef.yOff * sc;
        arm.rotation.y = ang;
        arm.rotation.x = ringDef.pitch;
        const petiole = new THREE.Mesh(lontarFanPetioleGeo, lontarStemMat);
        petiole.scale.setScalar(sc);
        petiole.position.z = 0.55 * sc;
        const fan = new THREE.Mesh(lontarFanCardGeo, ringDef.mat);
        fan.scale.setScalar(sc * 1.05);
        fan.position.z = 1.62 * sc;
        fan.rotation.x = 0.14;
        arm.add(petiole, fan);
        crown.add(arm);
      }
    }
    for (let p = 0; p < 3; p++) {
      const a = (p / 3) * Math.PI * 2;
      const nut = new THREE.Mesh(lontarFruitGeo, lontarFruitMat);
      nut.scale.setScalar(sc);
      nut.position.set(Math.cos(a) * 0.28 * sc, -0.35 * sc, Math.sin(a) * 0.28 * sc);
      crown.add(nut);
    }
    lg.add(crown);
    group.add(lg);
  };

  // --- Pohon Kelapa (Cocos nucifera — real-photo alpha-cutout palm frond cards!) ---
  const buildCoconutPalm = (x: number, z: number, sc: number, leanAngle: number, yaw = 0) => {
    const pg = new THREE.Group();
    pg.position.set(x, 0, z);
    pg.rotation.y = yaw;
    const segs = 4;
    let cx = 0;
    let cy = 0;
    const segH = 1.48 * sc;
    for (let s = 0; s < segs; s++) {
      const tilt = leanAngle * (0.4 + s * 0.26);
      const rBot = (0.34 - s * 0.04) * sc;
      const rTop = (0.29 - s * 0.035) * sc;
      const seg = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(rTop, rBot, segH + 0.12 * sc, 6)),
        barkMat,
      );
      cx += Math.sin(tilt) * segH * 0.5;
      cy += Math.cos(tilt) * segH * 0.5;
      seg.position.set(cx, cy, 0);
      seg.rotation.z = -tilt;
      seg.castShadow = castShadow;
      pg.add(seg);
      cx += Math.sin(tilt) * segH * 0.5;
      cy += Math.cos(tilt) * segH * 0.5;
    }
    const crown = new THREE.Group();
    crown.position.set(cx, cy - 0.1 * sc, 0);
    for (let f = 0; f < 9; f++) {
      const ang = (f / 9) * Math.PI * 2;
      const fMat = f % 2 === 0 ? cocoCardMatA : cocoCardMatB;
      const arm = new THREE.Group();
      arm.rotation.y = ang;
      const frond = new THREE.Mesh(cocoFrondCardGeo, fMat);
      frond.scale.setScalar(sc * (0.98 + (f % 2) * 0.12));
      frond.rotation.x = 0.28 + (f % 3) * 0.18;
      arm.add(frond);
      crown.add(arm);
    }
    for (let c = 0; c < 3; c++) {
      const ca = (c / 3) * Math.PI * 2 + 0.4;
      const nut = new THREE.Mesh(lontarFruitGeo, lontarFruitMat);
      nut.scale.setScalar(sc * 0.95);
      nut.position.set(Math.cos(ca) * 0.24 * sc, -0.22 * sc, Math.sin(ca) * 0.24 * sc);
      crown.add(nut);
    }
    pg.add(crown);
    group.add(pg);
  };

  // --- Pohon Pisang (Sulawesi village banana cluster with real-photo alpha-cutout banana leaves!) ---
  const buildBananaPlant = (x: number, z: number, sc: number, rot: number) => {
    const bg = new THREE.Group();
    bg.position.set(x, 0, z);
    bg.rotation.y = rot;
    const stem = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.11 * sc, 0.18 * sc, 1.85 * sc, 6)),
      bananaStemMat,
    );
    stem.position.y = 0.92 * sc;
    stem.castShadow = castShadow;
    bg.add(stem);
    for (let l = 0; l < 7; l++) {
      const ang = (l / 7) * Math.PI * 2 + 0.25;
      const arm = new THREE.Group();
      arm.position.y = (1.58 + (l % 3) * 0.16) * sc;
      arm.rotation.y = ang;
      const leaf = new THREE.Mesh(bananaLeafCardGeo, bananaCardMat);
      leaf.scale.set(sc * (0.9 + (l % 2) * 0.18), sc, sc * (0.94 + (l % 3) * 0.08));
      leaf.rotation.x = 0.28 + (l % 3) * 0.2;
      arm.add(leaf);
      bg.add(arm);
    }
    group.add(bg);
  };

  // --- Rumpun Pisang (Lush multi-stem Sulawesi village banana grove) ---
  const buildBananaCluster = (x: number, z: number, sc: number, rot: number) => {
    buildBananaPlant(x, z, sc * 1.12, rot);
    buildBananaPlant(
      x + Math.cos(rot + 1.1) * 0.92 * sc,
      z + Math.sin(rot + 1.1) * 0.92 * sc,
      sc * 0.88,
      rot + 1.8,
    );
    buildBananaPlant(
      x + Math.cos(rot - 1.35) * 0.86 * sc,
      z + Math.sin(rot - 1.35) * 0.86 * sc,
      sc * 0.72,
      rot + 3.4,
    );
  };

  // --- Tier 1: Curated Sulawesi village perimeter flora ---
  // Iconic Lontar palms framing the courtyard, house flank, and coastal horizon
  const lontarSpots: Array<[number, number, number, number]> = [
    [-19.8, -12.6, 1.08, 0.4],
    [-21.2, -3.6, 0.96, 1.7],
    [-19.2, 6.2, 1.04, 2.5],
    [-15.8, 14.5, 0.95, 0.9],
    [-9.2, 15.8, 0.92, 3.1],
    [10.2, 15.4, 1.02, 1.2],
    [17.6, 14.0, 0.98, 2.2],
    [20.6, 5.8, 1.06, 0.6],
    [21.4, -3.8, 1.02, 2.9],
    [20.8, -13.2, 1.12, 1.5],
    [-11.8, -22.2, 1.05, 0.3],
    [19.2, -21.8, 1.08, 2.1],
  ];
  for (const [lx, lz, ls, lr] of lontarSpots) buildLontarPalm(lx, lz, ls, lr);

  // Curved leaning Coconut palms along the sandy shoreline & near the Pinisi jetty
  const cocoSpots: Array<[number, number, number, number, number]> = [
    [-13.0, -26.8, 1.12, 0.28, 0.2],
    [-17.6, -25.0, 1.02, 0.32, 0.5],
    [-8.4, -27.2, 0.94, 0.22, -0.35],
    [7.8, -27.4, 0.98, -0.22, 0.25],
    [21.6, -26.2, 1.1, -0.28, -0.15],
    [25.2, -24.4, 1.0, -0.32, -0.45],
    [-17.8, 0.6, 0.9, 0.2, 1.4],
    [18.2, 1.0, 0.92, -0.22, -1.2],
  ];
  for (const [cx, cz, cs, lean, yaw] of cocoSpots) buildCoconutPalm(cx, cz, cs, lean, yaw);

  // Cozy village Banana plants tucked near Rumah Panggung, Balai Panduan & Dermaga
  buildBananaPlant(-7.2, -10.8, 1.05, 0.3);
  buildBananaPlant(-8.1, -9.8, 0.82, 1.6);
  buildBananaPlant(7.0, -9.8, 0.96, -0.5);
  buildBananaPlant(14.5, 4.4, 0.92, 0.8);
  buildBananaPlant(-14.6, 3.8, 0.94, 2.1);
  buildBananaPlant(-13.8, 9.2, 0.88, 1.1);

  // Lush Banana tree clusters replacing bamboo clumps along the village trails & rear corners
  buildBananaCluster(-16.2, -16.8, 1.05, 0.4);
  buildBananaCluster(16.8, -15.8, 1.0, 1.3);
  buildBananaCluster(-14.4, 12.2, 0.96, 2.2);
  buildBananaCluster(14.2, 12.0, 0.98, 0.9);
  buildBananaCluster(-8.6, -20.5, 0.92, 2.9);

  // Wide spreading coastal shade trees built from crossed 2D real-photo banyan foliage cards
  const wideTreeSpots: Array<[number, number, number]> = [
    [-22.2, 11.4, 1.05],
    [22.4, 11.2, 1.02],
    [-23.0, -18.2, 1.1],
    [23.5, -17.5, 1.08],
  ];
  const wideTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.44, 3.8, 6));
  for (let i = 0; i < wideTreeSpots.length; i++) {
    const [wx, wz, ws] = wideTreeSpots[i];
    const wg = new THREE.Group();
    wg.position.set(wx, 0, wz);
    const tr = new THREE.Mesh(wideTrunkGeo, barkMat);
    tr.position.y = 1.9 * ws;
    tr.scale.setScalar(ws);
    tr.castShadow = castShadow;
    const cm = i % 2 === 0 ? banyanCardMatMid : banyanCardMatBright;
    const lowGrp = new THREE.Group();
    lowGrp.position.y = 4.1 * ws;
    lowGrp.rotation.y = i * 0.8;
    const c1 = new THREE.Mesh(crownCardGeo, cm);
    c1.scale.set(5.4 * ws, 3.4 * ws, 1);
    const c2 = new THREE.Mesh(crownCardGeo, cm);
    c2.scale.set(5.4 * ws, 3.4 * ws, 1);
    c2.rotation.y = Math.PI / 2;
    const c3 = new THREE.Mesh(crownCardGeo, banyanCardMatDark);
    c3.scale.set(4.8 * ws, 4.8 * ws, 1);
    c3.rotation.x = Math.PI / 2;
    c3.position.y = -0.35 * ws;
    lowGrp.add(c1, c2, c3);
    wg.add(tr, lowGrp);
    group.add(wg);
  }

  // --- TIER 2: MID SULAWESI GROVE (Instanced Lontar fan palms + wide spreading tropical canopies!) ---
  const midTargetCount = 72;
  const midPalmCoords: Array<{x: number; z: number; s: number; rot: number}> = [];
  const midCanopyCoords: Array<{x: number; z: number; s: number; rot: number}> = [];
  for (let attempt = 0; attempt < 1100 && midPalmCoords.length + midCanopyCoords.length < midTargetCount; attempt++) {
    const ang = rand() * Math.PI * 2;
    const rad = 22 + rand() * 17;
    const fx = Math.cos(ang) * rad * 1.15;
    const fz = Math.sin(ang) * rad;
    if (isClearBayOrVillage(fx, fz)) continue;
    if (fz < -28.5 && fx > -20 && fx < 32) continue;
    const item = {x: fx, z: fz, s: 0.9 + rand() * 0.45, rot: rand() * Math.PI * 2};
    if (rand() < 0.48) midPalmCoords.push(item);
    else midCanopyCoords.push(item);
  }

  // Mid Lontar fan-palms (tall slender trunk + real-photo lontar fan leaf card crown!)
  const midPalmTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.3, 7.6, 5));
  const midPalmCrownGeo = trackGeo(new THREE.PlaneGeometry(4.4, 4.4));
  midPalmCrownGeo.rotateX(-Math.PI / 2);
  const midPalmCrownCardMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: photoLontarLeafTex,
      color: '#ffffff',
      alphaTest: 0.48,
      side: THREE.DoubleSide,
    }),
  );
  const midPalmTrunkInst = new THREE.InstancedMesh(midPalmTrunkGeo, lontarTrunkMat, midPalmCoords.length);
  const midPalmCrownInst = new THREE.InstancedMesh(midPalmCrownGeo, midPalmCrownCardMat, midPalmCoords.length);
  const midPalmCrownInst2 = new THREE.InstancedMesh(midPalmCrownGeo, midPalmCrownCardMat, midPalmCoords.length);
  const midPalmHues = ['#b8d9a8', '#c7e3b6', '#a8cc9b', '#d1eab8'];
  midPalmCoords.forEach((pt, i) => {
    dummy.position.set(pt.x, 3.8 * pt.s, pt.z);
    dummy.rotation.set(0, pt.rot, 0.04 * (i % 2 === 0 ? 1 : -1));
    dummy.scale.setScalar(pt.s);
    dummy.updateMatrix();
    midPalmTrunkInst.setMatrixAt(i, dummy.matrix);

    cTmp.set(midPalmHues[i % midPalmHues.length]);
    dummy.position.set(pt.x, 7.65 * pt.s, pt.z);
    dummy.rotation.set(0.28, pt.rot, 0.14);
    dummy.scale.setScalar(pt.s);
    dummy.updateMatrix();
    midPalmCrownInst.setMatrixAt(i, dummy.matrix);
    midPalmCrownInst.setColorAt(i, cTmp);

    dummy.position.set(pt.x, 7.85 * pt.s, pt.z);
    dummy.rotation.set(-0.26, pt.rot + 1.05, -0.14);
    dummy.scale.setScalar(pt.s * 0.92);
    dummy.updateMatrix();
    midPalmCrownInst2.setMatrixAt(i, dummy.matrix);
    midPalmCrownInst2.setColorAt(i, cTmp);
  });
  midPalmTrunkInst.instanceMatrix.needsUpdate = true;
  midPalmCrownInst.instanceMatrix.needsUpdate = true;
  midPalmCrownInst2.instanceMatrix.needsUpdate = true;
  if (midPalmCrownInst.instanceColor) midPalmCrownInst.instanceColor.needsUpdate = true;
  if (midPalmCrownInst2.instanceColor) midPalmCrownInst2.instanceColor.needsUpdate = true;
  group.add(midPalmTrunkInst, midPalmCrownInst, midPalmCrownInst2);

  // Mid wide-spreading coastal tropical trees (crossed 2D real-photo banyan foliage cards!)
  const midTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.42, 4.2, 5));
  const midCrownCardGeo = trackGeo(new THREE.PlaneGeometry(5.2, 3.6));
  const midCrownCardMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: photoBanyanTex,
      color: '#ffffff',
      alphaTest: 0.48,
      side: THREE.DoubleSide,
    }),
  );
  const midTrunkInst = new THREE.InstancedMesh(midTrunkGeo, barkMat, midCanopyCoords.length);
  const midCrownLowInst = new THREE.InstancedMesh(midCrownCardGeo, midCrownCardMat, midCanopyCoords.length);
  const midCrownHighInst = new THREE.InstancedMesh(midCrownCardGeo, midCrownCardMat, midCanopyCoords.length);
  const midHues = ['#a6cca8', '#bdd9b4', '#94bd9d', '#cee3bd', '#b0d4ad'];
  midCanopyCoords.forEach((pt, i) => {
    dummy.position.set(pt.x, 2.0 * pt.s, pt.z);
    dummy.rotation.set(0, pt.rot, 0);
    dummy.scale.setScalar(pt.s);
    dummy.updateMatrix();
    midTrunkInst.setMatrixAt(i, dummy.matrix);

    cTmp.set(midHues[i % midHues.length]);
    dummy.position.set(pt.x, 4.35 * pt.s, pt.z);
    dummy.rotation.set(0, pt.rot, 0);
    dummy.scale.set(pt.s, pt.s, 1);
    dummy.updateMatrix();
    midCrownLowInst.setMatrixAt(i, dummy.matrix);
    midCrownLowInst.setColorAt(i, cTmp);

    dummy.position.set(pt.x, 4.45 * pt.s, pt.z);
    dummy.rotation.set(0, pt.rot + Math.PI / 2, 0);
    dummy.scale.set(pt.s, pt.s, 1);
    dummy.updateMatrix();
    midCrownHighInst.setMatrixAt(i, dummy.matrix);
    midCrownHighInst.setColorAt(i, cTmp);
  });
  midTrunkInst.instanceMatrix.needsUpdate = true;
  midCrownLowInst.instanceMatrix.needsUpdate = true;
  midCrownHighInst.instanceMatrix.needsUpdate = true;
  if (midCrownLowInst.instanceColor) midCrownLowInst.instanceColor.needsUpdate = true;
  if (midCrownHighInst.instanceColor) midCrownHighInst.instanceColor.needsUpdate = true;
  group.add(midTrunkInst, midCrownLowInst, midCrownHighInst);

  // --- TIER 3: MISTY 2D LOW-GRAIN DISTANT FOREST PANORAMA (framing village while keeping ocean bay open) ---
  const farForestOuterTex = trackTex(createDistantMistyForestTexture('outer'));
  const farForestInnerTex = trackTex(createDistantMistyForestTexture('inner'));
  const farForestOuterMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: farForestOuterTex,
      color: '#a8bfb9',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.BackSide,
      fog: true,
    }),
  );
  const farForestInnerMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: farForestInnerTex,
      color: '#7da196',
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      side: THREE.BackSide,
      fog: true,
    }),
  );
  // Open arc wraps West -> South -> East, leaving the North Makassar Strait ocean bay open for Pinisi
  const farForestOuterMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(62, 62, 22, 48, 1, true, 3.86, 4.8)),
    farForestOuterMat,
  );
  farForestOuterMesh.position.set(0, 9.6, -1.5);
  farForestOuterMesh.renderOrder = 2;

  const farForestInnerMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(46, 46, 15, 44, 1, true, 3.8, 4.9)),
    farForestInnerMat,
  );
  farForestInnerMesh.position.set(0, 6.2, -1.0);
  farForestInnerMesh.renderOrder = 3;
  group.add(farForestOuterMesh, farForestInnerMesh);

  // Subtle wild grass & coastal flower tufts along meadow edges
  const flowerCount = 46;
  const flowerGeo = trackGeo(new THREE.DodecahedronGeometry(0.13, 0));
  const flowerMat = trackMat(new THREE.MeshBasicMaterial({color: '#ffffff'}));
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const flowerCols = ['#cfc297', '#c29fa8', '#ada5b8', '#9eb8ba', '#ccc4b4'];
  let placed = 0;
  for (let attempt = 0; attempt < 240 && placed < flowerCount; attempt++) {
    const fx = (rand() - 0.5) * 34;
    const fz = -8.0 + rand() * 20;
    if (Math.abs(fx) < 4.5 && fz > -5.5 && fz < 4.6) continue;
    if (Math.abs(fx) < 3.0 && fz <= -4.2) continue;
    dummy.position.set(fx, 0.12, fz);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    const fs = 0.65 + rand() * 0.42;
    dummy.scale.set(fs, fs * 0.72, fs);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(placed, dummy.matrix);
    cTmp.set(flowerCols[placed % flowerCols.length]);
    flowerInst.setColorAt(placed, cTmp);
    placed++;
  }
  flowerInst.count = placed;
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  group.add(flowerInst);

  // =========================================================================
  // 8. 2D BILLBOARD ALPHA-CUTOUT CARDS, DITHERED VOLUMETRIC CONES & PIXEL MOTES
  // =========================================================================
  // Crossed flat 2D real-photo alpha-cutout foliage/grass/flower cards
  const bushCardMat = banyanCardMatMid;
  const treeCardMat = banyanCardMatBright;
  const palmCardMat = lontarCardMatA;
  const grassCardMat = grassCardPhotoMat;
  const flowerCardMat = grassCardPhotoMat;
  const cardGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  const addCrossCard = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    mat: THREE.Material,
    rot = 0,
  ) => {
    const cg = new THREE.Group();
    cg.position.set(x, y + sy * 0.48, z);
    cg.rotation.y = rot;
    const p1 = new THREE.Mesh(cardGeo, mat);
    p1.scale.set(sx, sy, 1);
    const p2 = new THREE.Mesh(cardGeo, mat);
    p2.scale.set(sx, sy, 1);
    p2.rotation.y = Math.PI / 2;
    cg.add(p1, p2);
    group.add(cg);
  };

  // Perimeter tree & bush alpha-cutout cards framing the village & banana groves
  const bushSpots: Array<[number, number, number, 'bush' | 'tree' | 'palm']> = [
    [-16.4, -14.2, 2.2, 'bush'],
    [-12.4, -18.6, 2.8, 'tree'],
    [13.6, -18.4, 2.6, 'tree'],
    [17.2, -13.2, 2.2, 'bush'],
    [-16.8, 1.8, 2.1, 'palm'],
    [16.8, 2.2, 2.1, 'palm'],
    [-15.2, 11.4, 2.4, 'bush'],
    [15.0, 11.6, 2.4, 'bush'],
    [-9.8, 12.6, 1.9, 'bush'],
    [9.8, 12.6, 1.9, 'bush'],
    [-5.8, -11.6, 1.8, 'palm'],
    [5.8, -11.4, 1.8, 'palm'],
    [-8.4, 3.2, 1.6, 'bush'],
    [8.2, 3.4, 1.6, 'bush'],
  ];
  for (let i = 0; i < bushSpots.length; i++) {
    const [bx, bz, bs, kind] = bushSpots[i];
    const mat = kind === 'tree' ? treeCardMat : kind === 'palm' ? palmCardMat : bushCardMat;
    addCrossCard(bx, 0, bz, bs * 1.15, bs, mat, i * 0.72);
  }

  // Scattered 2D alpha-cutout grass & wildflower tufts along trails
  for (let i = 0; i < 42; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = 5.4 + rand() * 14.5;
    const gx = Math.cos(ang) * rad;
    const gz = Math.sin(ang) * rad * 0.82 - 1.5;
    if (Math.abs(gx) < 2.4 && gz > -4.5 && gz < 11.0) continue; // keep center path clear
    const gs = 0.72 + rand() * 0.58;
    addCrossCard(gx, 0, gz, gs * 1.15, gs, i % 3 === 0 ? flowerCardMat : grassCardMat, rand() * Math.PI);
  }

  // Low-poly 6-sided tapered volumetric cones with Bayer-dithered alpha gradients
  const volMaterials: Array<{mat: THREE.ShaderMaterial; baseOpacity: number}> = [
    {mat: beaconConeMat, baseOpacity: 0.28},
    {mat: beaconConeMatWarm, baseOpacity: 0.2},
  ];
  const volSunDir = new THREE.Vector3(30, 14, -12).normalize();
  const volUp = new THREE.Vector3(0, 1, 0);
  const addVolBeam = (
    x: number,
    y: number,
    z: number,
    rTop: number,
    rBot: number,
    len: number,
    colorHex: string,
    opacity: number,
  ) => {
    const mat = trackMat(createVolumetricShaftMaterial(colorHex, opacity));
    volMaterials.push({mat, baseOpacity: opacity});
    const beam = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(rTop, rBot, len, 6, 1, true)), mat);
    beam.position.set(x, y, z);
    beam.quaternion.setFromUnitVectors(volUp, volSunDir);
    beam.renderOrder = 80;
    group.add(beam);
  };
  addVolBeam(11.5, 9.8, -8.5, 1.4, 5.0, 26, '#ffd285', 0.14);
  addVolBeam(3.5, 8.6, -2.5, 1.1, 4.2, 24, '#ffc473', 0.12);
  addVolBeam(-4.5, 7.2, 3.8, 1.3, 4.4, 22, '#ffbc75', 0.11);
  addVolBeam(19.5, 9.5, -34.0, 1.8, 5.8, 28, '#ffd98f', 0.13);

  // Flat 2D billboard alpha-cutout starburst light halo sprites beneath lanterns & Mercusuar crystal
  const warmGlowCardTex = trackTex(createBillboardLightGlowTexture('#ffd97a'));
  const aquaGlowCardTex = trackTex(createBillboardLightGlowTexture('#5bf5e8'));
  const glowHaloMatWarm = trackMat(
    new THREE.SpriteMaterial({
      map: warmGlowCardTex,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const glowHaloMatAqua = trackMat(
    new THREE.SpriteMaterial({
      map: aquaGlowCardTex,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  for (const [hx, hy, hz, hs, isAqua] of [
    [-3.4, VERANDA_Y + 3.22, VERANDA_MAX_Z + 0.22, 1.75, false],
    [3.4, VERANDA_Y + 3.22, VERANDA_MAX_Z + 0.22, 1.75, false],
    [13.2, 3.55, -1.6, 2.95, true],
    [-3.85, 2.62, 8.6, 1.65, false],
    [3.85, 2.62, 8.6, 1.65, false],
    [-5.8, 2.95, 2.2, 1.35, true],
    [5.8, 2.95, 2.2, 1.35, true],
  ] as const) {
    const halo = new THREE.Sprite(isAqua ? glowHaloMatAqua : glowHaloMatWarm);
    halo.position.set(hx, hy, hz);
    halo.scale.set(hs, hs, 1);
    halo.renderOrder = 90;
    group.add(halo);
  }

  // Flat 2D billboard alpha-cutout pixel sparkle/firefly particles
  const moteTexA = trackTex(createBillboardParticleCardTexture('#ffe875'));
  const moteTexB = trackTex(createBillboardParticleCardTexture('#66fff0'));
  const motes: Array<{mesh: THREE.Sprite; baseX: number; baseY: number; baseZ: number; phase: number; speed: number}> = [];
  const moteMatA = trackMat(new THREE.SpriteMaterial({map: moteTexA, alphaTest: 0.5, color: '#ffe494'}));
  const moteMatB = trackMat(new THREE.SpriteMaterial({map: moteTexB, alphaTest: 0.5, color: '#7bf7e2'}));
  for (let i = 0; i < 32; i++) {
    const m = new THREE.Sprite(i % 3 === 0 ? moteMatB : moteMatA);
    const bx = (rand() - 0.5) * 19.0;
    const by = 1.1 + rand() * 5.4;
    const bz = -5.5 + rand() * 14.5;
    const ms = 0.24 + (i % 3) * 0.08;
    m.scale.set(ms, ms, 1);
    m.position.set(bx, by, bz);
    group.add(m);
    motes.push({
      mesh: m,
      baseX: bx,
      baseY: by,
      baseZ: bz,
      phase: rand() * Math.PI * 2,
      speed: 0.55 + rand() * 0.65,
    });
  }

  return {
    group,
    interactables,
    walkSurfaces,
    updateSkyTheme(_isLight: boolean) {
      // Sky atmosphere is now driven smoothly by real South Sulawesi (WITA) local time via updateTimeOfDay()
    },
    updateTimeOfDay(state: TimeOfDayState) {
      skyUniforms.uZenith.value.copy(state.skyZenith);
      skyUniforms.uMid.value.copy(state.skyMid);
      skyUniforms.uHorizon.value.copy(state.skyHorizon);
      skyUniforms.uNadir.value.copy(state.skyNadir);
      skyUniforms.uSunDir.value.copy(state.sunPos).normalize();
      skyUniforms.uSunGlow.value.copy(state.sunHaloColor);
      skyUniforms.uSunGlowStrength.value = state.sunOpacity;

      sun.position.copy(state.sunPos);
      sun.lookAt(0, 0, 0);
      sun.visible = state.sunOpacity > 0.02;
      sunMat.color.copy(state.sunDiscColor);
      sunMat.opacity = state.sunOpacity;

      sunHalo.position.set(state.sunPos.x * 1.015, state.sunPos.y, state.sunPos.z * 1.015);
      sunHalo.lookAt(0, 0, 0);
      sunHalo.visible = state.sunOpacity > 0.02;
      sunHaloMat.color.copy(state.sunHaloColor);
      sunHaloMat.opacity = 0.34 * state.sunOpacity;

      flareStreak.position.set(state.sunPos.x * 0.99, state.sunPos.y, state.sunPos.z * 0.99);
      flareStreak.lookAt(0, 0, 0);
      flareStreak.visible = state.sunOpacity > 0.08;
      flareStreakMat.color.copy(state.sunDiscColor);
      flareStreakMat.opacity = 0.24 * state.sunOpacity;

      moon.position.copy(state.moonPos);
      moon.lookAt(0, 0, 0);
      moon.visible = state.moonOpacity > 0.02;
      moonMat.opacity = state.moonOpacity;

      moonHalo.position.set(state.moonPos.x * 1.015, state.moonPos.y, state.moonPos.z * 1.015);
      moonHalo.lookAt(0, 0, 0);
      moonHalo.visible = state.moonOpacity > 0.02;
      moonHaloMat.opacity = 0.34 * state.moonOpacity;

      starMat.opacity = state.starOpacity;
      stars.visible = state.starOpacity > 0.02;

      cloudTopMat.color.copy(state.cloudTop);
      cloudTopMat.opacity = state.cloudOpacity;
      cloudRimMat.color.copy(state.cloudRim);
      cloudRimMat.opacity = Math.max(0.28, state.cloudOpacity * 0.88);

      seaMat.color.copy(state.seaColor);
      seaMat.emissive.copy(state.seaEmissive);
      seaMat.specular.copy(state.seaSpecular);
      foamMat.color.copy(state.foamColor);
      sunWaterPathMat.color.copy(state.waterReflectColor);
      sunWaterPathMat.opacity = state.waterReflectOpacity;
      sunWaterPath.visible = state.waterReflectOpacity > 0.02;

      bakedShadowMat.opacity = state.bakedShadowOpacity;

      // Tint distant 2D misty forest panorama rings to dissolve seamlessly into horizon fog
      farForestOuterMat.color.set('#5a786e').lerp(state.fogColor, 0.72);
      farForestInnerMat.color.set('#3f6156').lerp(state.fogColor, 0.48);

      for (const vm of volMaterials) {
        vm.mat.uniforms.uColor.value.copy(state.volBeamColor);
        vm.mat.uniforms.uOpacity.value = vm.baseOpacity * state.volBeamMult;
      }

      // Warm village lanterns, doorway glow, mercusuar beacon & fireflies brighten naturally at dusk/malam/tengah malam
      const lg = THREE.MathUtils.clamp(state.lanternGlow, 0, 1);
      glowHaloMatWarm.opacity = 0.16 + lg * 0.42;
      glowHaloMatAqua.opacity = 0.28 + lg * 0.44;
      warmDoorMat.color.set('#ffe4a0').lerp(new THREE.Color('#ffbe59'), lg * 0.45);
      lanternGlowMat.color.set('#ffe9b8').lerp(new THREE.Color('#ffbe52'), lg * 0.5);
      aquaGlowMat.color.set('#80e8e0').lerp(new THREE.Color('#47fff0'), lg * 0.45);
      moteMatA.color.set('#fff0b3').lerp(new THREE.Color('#ffe169'), lg);
      moteMatB.color.set('#ffd2b8').lerp(new THREE.Color('#7bf7e2'), lg);
    },
    refreshMadingTexture(count: number) {
      const next = createMadingBoardTexture(count);
      madingTex.dispose();
      madingTex = next;
      madingMat.map = next;
      madingMat.needsUpdate = true;
    },
    updateSignLabels(labels: Partial<Record<SignboardKey, string>>, fontFamily?: string | null, force = false) {
      if (fontFamily !== undefined) {
        currentSignFontFamily = fontFamily || null;
      }
      signEntries.forEach((entry, key) => {
        const nextText = resolveSignText(key, labels);
        if (!force && nextText === entry.text && entry.fontFamily === currentSignFontFamily) return;
        const nextTex = createSignTexture(nextText, entry.accent, currentSignFontFamily);
        entry.tex.dispose();
        entry.tex = nextTex;
        entry.text = nextText;
        entry.fontFamily = currentSignFontFamily;
        for (const mat of entry.mats) {
          mat.map = nextTex;
          mat.needsUpdate = true;
        }
      });
    },
    update(elapsed: number, dt: number, optsAnim?: {prefersReduced?: boolean}) {
      for (const vm of volMaterials) {
        vm.mat.uniforms.uTime.value = optsAnim?.prefersReduced ? 0 : elapsed;
      }
      if (optsAnim?.prefersReduced) return;

      // Gentle twinkle pulse on stars at night
      if (stars.visible) {
        stars.rotation.y = elapsed * 0.0025;
      }

      for (const c of clouds) {
        c.grp.position.x += c.speed * dt;
        if (c.grp.position.x > 68) c.grp.position.x = -68;
        c.grp.position.y = c.baseY + Math.sin(elapsed * 0.35 + c.phase) * 0.25;
      }

      // Gentle scrolling ocean waves & shoreline foam
      seaTex.offset.x = (seaTex.offset.x + dt * 0.022) % 1;
      foam.position.z = -33.7 + Math.sin(elapsed * 0.9) * 0.24;

      // Kapal Pinisi & Lepa-Lepa bobbing gently at the pier
      pinisiGroup.position.x = pinisiBasePos.x + Math.sin(elapsed * 0.45) * 0.1;
      pinisiGroup.position.y = pinisiBasePos.y + Math.sin(elapsed * 1.1) * 0.12;
      pinisiGroup.position.z = pinisiBasePos.z + Math.cos(elapsed * 0.55) * 0.08;
      pinisiGroup.rotation.z = Math.sin(elapsed * 0.85) * 0.022;
      pinisiGroup.rotation.x = Math.cos(elapsed * 0.65) * 0.015;
      canoeGroup.position.y = -0.06 + Math.sin(elapsed * 1.35 + 1.1) * 0.06;
      canoeGroup.rotation.z = Math.sin(elapsed * 1.05 + 0.5) * 0.032;
      silkA.rotation.x = Math.sin(elapsed * 1.4) * 0.06;
      silkB.rotation.x = Math.sin(elapsed * 1.65 + 0.8) * 0.07;

      // Subtle breeze sway on giant central tree canopy
      canopyGroup.rotation.z = Math.sin(elapsed * 0.85) * 0.014;
      canopyGroup.rotation.x = Math.cos(elapsed * 0.68) * 0.01;

      // Soft swing on veranda lanterns
      swayingLanterns.forEach((lg, idx) => {
        lg.rotation.z = Math.sin(elapsed * 1.55 + idx * 1.3) * 0.045;
      });

      // Rotating emerald crystal, astrolabe rings & sweeping dithered Mercusuar light cones
      langGlobe.rotation.y += dt * 0.85;
      langGlobe.position.y = 3.52 + Math.sin(elapsed * 2.0) * 0.1;
      langHalo.rotation.z += dt * 0.55;
      langHalo.position.y = langGlobe.position.y;
      langHalo2.rotation.z -= dt * 0.42;
      langHalo2.rotation.y += dt * 0.25;
      langHalo2.position.y = langGlobe.position.y;
      mercusuarBeaconPivot.position.y = langGlobe.position.y;
      mercusuarBeaconPivot.rotation.y += dt * 0.48;

      // Slowly sweeping golden compass needle in Ruang Kompas
      compassNeedle.rotation.y += dt * 0.65;

      // Gentle twinkling scale pulse on fantasy pier/courtyard lanterns
      glowingOrbs.forEach((orb, idx) => {
        const s = 0.94 + Math.sin(elapsed * 2.2 + idx * 0.9) * 0.08;
        orb.scale.setScalar(s);
      });

      // Drifting golden pollen & nocturnal fireflies
      for (const m of motes) {
        m.mesh.position.x = m.baseX + Math.sin(elapsed * m.speed + m.phase) * 0.65;
        m.mesh.position.y = m.baseY + Math.cos(elapsed * m.speed * 1.3 + m.phase) * 0.35;
        m.mesh.position.z = m.baseZ + Math.cos(elapsed * m.speed * 0.8 + m.phase) * 0.55;
      }
    },
    dispose() {
      madingTex.dispose();
      signEntries.forEach((entry) => entry.tex.dispose());
      disposables.forEach((d) => d.dispose());
    },
  };
}
