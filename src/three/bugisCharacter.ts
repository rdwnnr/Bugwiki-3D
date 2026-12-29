import * as THREE from 'three';
import type {AnomalyPhase, AnomalySkin, UserGender, UserRole} from '../types';
import {
  applyPs1VertexSnap,
  createBubbleSpriteTexture,
  createContactShadowTexture,
  createFaceTexture,
  createLabelSpriteTexture,
  createSarongTexture,
  createSongkokTexture,
  createSpeechBubbleTexture,
} from './ps1Textures';

export interface BugisSarongPalette {
  sarongPrimary: string;
  sarongSecondary: string;
  sarongStripe: string;
  bajuBodo: string;
  skin: string;
}

const BUGIS_PALETTES: BugisSarongPalette[] = [
  {sarongPrimary: '#c23643', sarongSecondary: '#16876b', sarongStripe: '#facc15', bajuBodo: '#e8436c', skin: '#dca06d'},
  {sarongPrimary: '#0879b3', sarongSecondary: '#f59e0b', sarongStripe: '#fef08a', bajuBodo: '#18a7e0', skin: '#e3ad7a'},
  {sarongPrimary: '#0d9468', sarongSecondary: '#d1365c', sarongStripe: '#fde047', bajuBodo: '#1bc48a', skin: '#d19260'},
  {sarongPrimary: '#6a48c7', sarongSecondary: '#ec4899', sarongStripe: '#facc15', bajuBodo: '#9b6cf2', skin: '#dfa472'},
  {sarongPrimary: '#d9602b', sarongSecondary: '#0f8c8a', sarongStripe: '#fde047', bajuBodo: '#f58442', skin: '#e0a573'},
  {sarongPrimary: '#c93479', sarongSecondary: '#0284c7', sarongStripe: '#fef08a', bajuBodo: '#f25c91', skin: '#e6b180'},
  {sarongPrimary: '#2463d9', sarongSecondary: '#dc2626', sarongStripe: '#facc15', bajuBodo: '#edb826', skin: '#d69968'},
  {sarongPrimary: '#0f8580', sarongSecondary: '#d97706', sarongStripe: '#fef08a', bajuBodo: '#20c4ba', skin: '#deA372'},
  {sarongPrimary: '#a62658', sarongSecondary: '#ca8a04', sarongStripe: '#fef08a', bajuBodo: '#f05ba8', skin: '#e4ae7c'},
  {sarongPrimary: '#1d8a4b', sarongSecondary: '#7e3ac9', sarongStripe: '#facc15', bajuBodo: '#66c93a', skin: '#d49664'},
  {sarongPrimary: '#b84c23', sarongSecondary: '#facc15', sarongStripe: '#ffffff', bajuBodo: '#fa9446', skin: '#dda26f'},
  {sarongPrimary: '#36449e', sarongSecondary: '#14b8a6', sarongStripe: '#fde047', bajuBodo: '#6482f2', skin: '#e2ab79'},
];

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getBugisAttirePalette(seed: string, role: UserRole = 'user'): BugisSarongPalette {
  const idx = hashSeed(`bugis_attire_${seed}`) % BUGIS_PALETTES.length;
  const base = BUGIS_PALETTES[idx];
  if (role === 'atmin') {
    return {
      sarongPrimary: '#991b1b',
      sarongSecondary: '#1f2937',
      sarongStripe: '#facc15',
      bajuBodo: '#241e19',
      skin: '#d99e6b',
    };
  }
  if (role === 'admin') {
    return {
      sarongPrimary: '#dc2626',
      sarongSecondary: '#f8fafc',
      sarongStripe: '#facc15',
      bajuBodo: '#f8fafc',
      skin: base.skin,
    };
  }
  return base;
}

export interface BugisCharacterOptions {
  seed: string;
  role: UserRole;
  gender: UserGender;
  label?: string;
  isAnomaly?: boolean;
  anomalySkin?: AnomalySkin;
  isPlayer?: boolean;
  isRemoteUser?: boolean;
  isMemberNpc?: boolean;
  roomAccent?: string;
  stationLogoTexture?: THREE.Texture | null;
  anomalyPhase?: AnomalyPhase;
  labelColor?: string;
  highlight?: boolean;
  usePs1Snap?: boolean;
}

export interface BugisCharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
  hairOrnamentGroup?: THREE.Group;
  playerArrow?: THREE.Mesh;
  labelSprite?: THREE.Sprite;
  bubbleSprite?: THREE.Sprite;
  chatSprite?: THREE.Sprite;
  chatBaseScale?: {w: number; h: number};
  chatBaseY?: number;
  chatExpiresAtMs?: number;
  chatDurationMs?: number;
  chatLastText?: string;
  shadowPlane: THREE.Mesh;
  highlightRing?: THREE.Mesh;
  tailGroup?: THREE.Group;
  animalSkin?: AnomalySkin;
  bubbleBaseY: number;
  lastLabelText: string;
  lastLabelStyleKey: string;
  lastBubbleKey: string;
  disposables: Array<{dispose: () => void}>;
}

function makeMat(
  params: THREE.MeshPhongMaterialParameters,
  usePs1Snap: boolean,
): THREE.MeshPhongMaterial {
  const mat = new THREE.MeshPhongMaterial({
    shininess: 18,
    specular: '#2d353b',
    flatShading: true,
    ...params,
  });
  if (usePs1Snap) applyPs1VertexSnap(mat, 160, 120);
  return mat;
}

function makeGoldMat(usePs1Snap: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    emissive: '#92400e',
    emissiveIntensity: 0.28,
    metalness: 0.8,
    roughness: 0.3,
    flatShading: true,
  });
  if (usePs1Snap) applyPs1VertexSnap(mat, 160, 120);
  return mat;
}

let sharedShadowTex: THREE.CanvasTexture | null = null;
function getSharedShadowTex(): THREE.CanvasTexture {
  if (!sharedShadowTex) {
    sharedShadowTex = createContactShadowTexture();
  }
  return sharedShadowTex;
}

function getHeightsForRig(isAnomaly: boolean, isPlayer: boolean, skin?: AnomalySkin) {
  if (isAnomaly) {
    if (skin === 'kucing') return {labelY: 2.06, bubbleY: 2.62, chatY: 3.55, arrowY: 2.25};
    if (skin === 'ayam') return {labelY: 2.16, bubbleY: 2.72, chatY: 3.65, arrowY: 2.35};
    // hiu hovers softly above ground
    return {labelY: 2.3, bubbleY: 2.86, chatY: 3.78, arrowY: 2.45};
  }
  if (isPlayer) {
    return {labelY: 2.66, bubbleY: 3.16, chatY: 4.02, arrowY: 2.14};
  }
  return {labelY: 2.34, bubbleY: 2.84, chatY: 3.72, arrowY: 2.14};
}

/** Builds a cute low-poly rounded Chibi human or one of the 3 Anomaly animals (kucing, ayam, hiu). */
export function buildBugisCharacter(opts: BugisCharacterOptions): BugisCharacterRig {
  const snap = opts.usePs1Snap ?? true;
  const palette = getBugisAttirePalette(opts.seed, opts.role);
  const disposables: Array<{dispose: () => void}> = [];

  const root = new THREE.Group();
  root.userData.seed = opts.seed;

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

  const animalSkin: AnomalySkin =
    opts.anomalySkin === 'ayam' || opts.anomalySkin === 'hiu' ? opts.anomalySkin : 'kucing';
  const heights = getHeightsForRig(Boolean(opts.isAnomaly), Boolean(opts.isPlayer), animalSkin);

  // Soft contact shadow disc grounded flush at y = 0.025
  const shadowSize = opts.isAnomaly ? (animalSkin === 'hiu' ? 1.38 : 1.18) : 1.24;
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(shadowSize, shadowSize));
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: getSharedShadowTex(),
      transparent: true,
      depthWrite: false,
      opacity: opts.isAnomaly && animalSkin === 'hiu' ? 0.34 : 0.48,
    }),
  );
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  // Glossy aqua highlight ring when nearby/selected
  const ringGeo = trackGeo(new THREE.RingGeometry(0.58, 0.74, 18));
  const ringMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: opts.isAnomaly ? '#0ea5e9' : opts.roomAccent || '#38bdf8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    }),
  );
  const highlightRing = new THREE.Mesh(ringGeo, ringMat);
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.position.y = 0.04;
  highlightRing.visible = Boolean(opts.highlight);
  root.add(highlightRing);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  const headGroup = new THREE.Group();
  let hairOrnamentGroup: THREE.Group | undefined;
  let tailGroup: THREE.Group | undefined;

  const skinMat = trackMat(makeMat({color: palette.skin}, snap));
  const goldMat = trackMat(makeGoldMat(snap));
  const darkSandalMat = trackMat(makeMat({color: '#3b2618'}, snap));

  // === ANOMALY CHARACTERS (ONLY: kucing hitam, ayam jago, hiu emas — detailed PS2-era 3D!) ===
  if (opts.isAnomaly) {
    const eyeMat = trackMat(new THREE.MeshBasicMaterial({color: '#1b1614'}));
    const eyeShineMat = trackMat(new THREE.MeshBasicMaterial({color: '#ffffff'}));
    const blushMat = trackMat(new THREE.MeshBasicMaterial({color: '#f79eb1', transparent: true, opacity: 0.58}));

    const addChibiEyes = (parent: THREE.Group, y: number, z: number, spacing = 0.16, size = 0.068) => {
      const eGeo = trackGeo(new THREE.SphereGeometry(size, 14, 12));
      const sGeo = trackGeo(new THREE.SphereGeometry(size * 0.36, 10, 8));
      const s2Geo = trackGeo(new THREE.SphereGeometry(size * 0.18, 8, 6));
      const bGeo = trackGeo(new THREE.SphereGeometry(size * 0.72, 10, 8));
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(eGeo, eyeMat);
        eye.position.set(side * spacing, y, z);
        eye.scale.set(0.95, 1.12, 0.55);
        const shine = new THREE.Mesh(sGeo, eyeShineMat);
        shine.position.set(side * spacing - size * 0.25, y + size * 0.3, z + size * 0.46);
        const shine2 = new THREE.Mesh(s2Geo, eyeShineMat);
        shine2.position.set(side * spacing + size * 0.22, y - size * 0.24, z + size * 0.46);
        const blush = new THREE.Mesh(bGeo, blushMat);
        blush.position.set(side * (spacing + size * 0.9), y - size * 0.75, z - size * 0.2);
        blush.scale.set(1.22, 0.6, 0.36);
        parent.add(eye, shine, shine2, blush);
      }
    };

    if (animalSkin === 'kucing') {
      // KUCING HITAM (detailed PS2-era velvety black cat with golden eyes, whiskers & bell!)
      const furMat = trackMat(makeMat({color: '#1b1b26', shininess: 34, specular: '#4b4b66'}, snap));
      const sheenMat = trackMat(makeMat({color: '#2e2e40', shininess: 42, specular: '#646482'}, snap));
      const pinkMat = trackMat(makeMat({color: '#e0849c', shininess: 22}, snap));
      const whiskerMat = trackMat(new THREE.MeshBasicMaterial({color: '#d4d4dc'}));
      const goldEyeMat = trackMat(new THREE.MeshBasicMaterial({color: '#fbbf24'}));
      const pupilMat = trackMat(new THREE.MeshBasicMaterial({color: '#121218'}));

      const body = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.38, 18, 14)), furMat);
      body.scale.set(0.94, 0.84, 1.18);
      body.position.set(0, 0.46, 0);
      body.castShadow = true;
      const chest = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.27, 14, 12)), sheenMat);
      chest.scale.set(0.94, 0.84, 0.9);
      chest.position.set(0, 0.48, 0.16);
      const haunch = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.31, 14, 12)), furMat);
      haunch.scale.set(1.06, 0.88, 0.92);
      haunch.position.set(0, 0.43, -0.18);
      bodyPivot.add(body, chest, haunch);

      // Crimson ribbon collar + bow + glowing golden bell
      const collarMat = trackMat(makeMat({color: '#c81e1e', shininess: 38}, snap));
      const bellMat = trackMat(new THREE.MeshStandardMaterial({color: '#fbbf24', emissive: '#92400e', emissiveIntensity: 0.35, metalness: 0.9, roughness: 0.2}));
      const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.265, 0.038, 10, 20)), collarMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.66, 0.22);
      const bell = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.072, 12, 10)), bellMat);
      bell.position.set(0, 0.585, 0.45);
      const bellRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.028, 0.01, 6, 10)), bellMat);
      bellRing.position.set(0, 0.635, 0.44);
      bodyPivot.add(collar, bell, bellRing);

      // 4 sculpted smooth paws with toe cushions grounded to y=0
      const pawGeo = trackGeo(new THREE.CylinderGeometry(0.088, 0.095, 0.25, 12));
      const footGeo = trackGeo(new THREE.SphereGeometry(0.095, 12, 10));
      const toeGeo = trackGeo(new THREE.SphereGeometry(0.034, 8, 6));
      const buildPaw = (grp: THREE.Group, x: number, y: number, z: number) => {
        grp.position.set(x, y, z);
        const leg = new THREE.Mesh(pawGeo, furMat);
        leg.position.y = -0.1;
        const foot = new THREE.Mesh(footGeo, sheenMat);
        foot.position.set(0, -0.2, 0.035);
        foot.scale.set(1.0, 0.62, 1.18);
        grp.add(leg, foot);
        for (const tx of [-0.042, 0, 0.042]) {
          const toe = new THREE.Mesh(toeGeo, furMat);
          toe.position.set(tx, -0.22, 0.11);
          grp.add(toe);
        }
      };
      buildPaw(leftLeg, -0.2, 0.28, 0.22);
      buildPaw(rightLeg, 0.2, 0.28, 0.22);
      buildPaw(leftArm, -0.2, 0.28, -0.22);
      buildPaw(rightArm, 0.2, 0.28, -0.22);
      bodyPivot.add(leftLeg, rightLeg, leftArm, rightArm);

      // Detailed PS2 rounded black cat head + tufted cheeks + whiskers
      headGroup.position.set(0, 0.96, 0.28);
      const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.4, 18, 14)), furMat);
      head.scale.set(1.12, 0.94, 0.96);
      head.castShadow = true;

      const cheekTuftGeo = trackGeo(new THREE.ConeGeometry(0.09, 0.16, 8));
      for (const side of [-1, 1]) {
        const tuft = new THREE.Mesh(cheekTuftGeo, furMat);
        tuft.position.set(side * 0.39, -0.06, 0.04);
        tuft.rotation.z = -side * Math.PI * 0.52;
        headGroup.add(tuft);
      }

      const earGeo = trackGeo(new THREE.ConeGeometry(0.145, 0.31, 10));
      const innerEarGeo = trackGeo(new THREE.ConeGeometry(0.078, 0.19, 8));
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(earGeo, furMat);
        ear.position.set(side * 0.25, 0.35, 0.02);
        ear.rotation.z = -side * 0.32;
        const inner = new THREE.Mesh(innerEarGeo, pinkMat);
        inner.position.set(side * 0.245, 0.34, 0.07);
        inner.rotation.z = -side * 0.32;
        headGroup.add(ear, inner);
      }

      const muzzle = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.145, 14, 10)), sheenMat);
      muzzle.scale.set(1.24, 0.66, 0.64);
      muzzle.position.set(0, -0.1, 0.335);
      const nose = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.05, 10, 8)), pinkMat);
      nose.scale.set(1.18, 0.76, 0.7);
      nose.position.set(0, -0.055, 0.425);
      headGroup.add(head, muzzle, nose);

      // Fine cat whiskers
      const whGeo = trackGeo(new THREE.CylinderGeometry(0.006, 0.003, 0.28, 5));
      for (const side of [-1, 1]) {
        for (const [wy, rot] of [
          [-0.08, 0.08],
          [-0.115, -0.08],
        ]) {
          const wh = new THREE.Mesh(whGeo, whiskerMat);
          wh.rotation.z = side * (Math.PI / 2 - rot);
          wh.position.set(side * 0.24, wy, 0.37);
          headGroup.add(wh);
        }
      }

      // Luminous golden-amber black-cat eyes with vertical slit pupils
      const gEyeGeo = trackGeo(new THREE.SphereGeometry(0.09, 14, 12));
      const pGeo = trackGeo(new THREE.SphereGeometry(0.045, 10, 8));
      const sGeo = trackGeo(new THREE.SphereGeometry(0.028, 8, 6));
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(gEyeGeo, goldEyeMat);
        eye.position.set(side * 0.175, 0.045, 0.345);
        eye.scale.set(0.95, 1.08, 0.56);
        const pupil = new THREE.Mesh(pGeo, pupilMat);
        pupil.position.set(side * 0.175, 0.045, 0.386);
        pupil.scale.set(0.42, 1.32, 0.4);
        const shine = new THREE.Mesh(sGeo, eyeShineMat);
        shine.position.set(side * 0.175 - 0.028, 0.075, 0.402);
        headGroup.add(eye, pupil, shine);
      }
      bodyPivot.add(headGroup);

      // Graceful curved multi-segment black cat tail
      tailGroup = new THREE.Group();
      tailGroup.position.set(0, 0.52, -0.39);
      const t1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.056, 0.07, 0.3, 10)), furMat);
      t1.position.set(0, 0.13, -0.07);
      t1.rotation.x = -0.35;
      const t2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.056, 0.28, 10)), furMat);
      t2.position.set(0, 0.35, -0.15);
      t2.rotation.x = -0.12;
      const tTip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.06, 10, 8)), sheenMat);
      tTip.position.set(0, 0.49, -0.14);
      tailGroup.add(t1, t2, tTip);
      bodyPivot.add(tailGroup);
    } else if (animalSkin === 'ayam') {
      // AYAM JAGO (detailed PS2-era proud Bugis fighting rooster!)
      const bodyMat = trackMat(makeMat({color: '#8f2618', shininess: 32}, snap));
      const chestMat = trackMat(makeMat({color: '#1b242c', shininess: 36, specular: '#415566'}, snap));
      const goldHackleMat = trackMat(makeMat({color: '#eab308', shininess: 46, specular: '#fef08a'}, snap));
      const redMat = trackMat(makeMat({color: '#e11d48', shininess: 28}, snap));
      const beakMat = trackMat(makeMat({color: '#f59e0b', shininess: 40}, snap));
      const wingGreenMat = trackMat(makeMat({color: '#0f5132', shininess: 50, specular: '#34d399'}, snap));
      const tailTealMat = trackMat(makeMat({color: '#0d9488', shininess: 50, specular: '#5eead4'}, snap));

      const body = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.42, 18, 14)), chestMat);
      body.scale.set(0.95, 0.94, 1.12);
      body.position.set(0, 0.64, 0);
      body.castShadow = true;
      const saddle = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.36, 16, 12)), bodyMat);
      saddle.scale.set(0.98, 0.72, 1.04);
      saddle.position.set(0, 0.74, -0.06);
      const breastPlate = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 14, 10)), chestMat);
      breastPlate.position.set(0, 0.69, 0.2);
      bodyPivot.add(body, saddle, breastPlate);

      // Layered golden hackle collar feathers
      const hackle = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.33, 0.34, 14)), goldHackleMat);
      hackle.position.set(0, 0.95, 0.14);
      hackle.rotation.x = 0.24;
      bodyPivot.add(hackle);

      // Sculpted layered wings with iridescent green coverts & crimson tips
      const wingGeo = trackGeo(new THREE.SphereGeometry(0.26, 14, 10));
      const wingTipGeo = trackGeo(new THREE.SphereGeometry(0.18, 10, 8));
      leftArm.position.set(-0.37, 0.66, 0);
      const lw = new THREE.Mesh(wingGeo, wingGreenMat);
      lw.scale.set(0.42, 0.74, 1.2);
      lw.position.set(-0.04, 0, -0.02);
      const lwt = new THREE.Mesh(wingTipGeo, bodyMat);
      lwt.scale.set(0.36, 0.6, 1.1);
      lwt.position.set(-0.07, -0.06, -0.14);
      leftArm.add(lw, lwt);

      rightArm.position.set(0.37, 0.66, 0);
      const rw = new THREE.Mesh(wingGeo, wingGreenMat);
      rw.scale.set(0.42, 0.74, 1.2);
      rw.position.set(0.04, 0, -0.02);
      const rwt = new THREE.Mesh(wingTipGeo, bodyMat);
      rwt.scale.set(0.36, 0.6, 1.1);
      rwt.position.set(0.07, -0.06, -0.14);
      rightArm.add(rw, rwt);
      bodyPivot.add(leftArm, rightArm);

      // Stout yellow legs + 3-toed claws + sharp ivory jalu spurs
      const thighGeo = trackGeo(new THREE.SphereGeometry(0.1, 10, 8));
      const legGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.045, 0.26, 10));
      const toeGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.014, 0.16, 7));
      const spurGeo = trackGeo(new THREE.ConeGeometry(0.028, 0.13, 8));
      const spurMat = trackMat(makeMat({color: '#fef3c7', shininess: 48}, snap));
      const buildChickenLeg = (grp: THREE.Group, x: number) => {
        grp.position.set(x, 0.34, 0.02);
        const thigh = new THREE.Mesh(thighGeo, chestMat);
        thigh.position.y = -0.02;
        const leg = new THREE.Mesh(legGeo, beakMat);
        leg.position.y = -0.18;
        const spur = new THREE.Mesh(spurGeo, spurMat);
        spur.position.set(0, -0.22, -0.085);
        spur.rotation.x = -Math.PI * 0.62;
        grp.add(thigh, leg, spur);
        for (const [ang, tx] of [
          [-0.45, -0.05],
          [0, 0],
          [0.45, 0.05],
        ]) {
          const toe = new THREE.Mesh(toeGeo, beakMat);
          toe.rotation.x = Math.PI / 2;
          toe.rotation.z = -ang;
          toe.position.set(tx, -0.31, 0.07);
          grp.add(toe);
        }
      };
      buildChickenLeg(leftLeg, -0.15);
      buildChickenLeg(rightLeg, 0.15);
      bodyPivot.add(leftLeg, rightLeg);

      // Proud PS2 Ayam Jago head + tall 4-puff crimson comb + sculpted beak & wattle
      headGroup.position.set(0, 1.16, 0.2);
      const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 18, 14)), goldHackleMat);
      head.scale.set(1.04, 1.0, 1.0);
      head.castShadow = true;

      for (const [cy, cz, r] of [
        [0.34, 0.1, 0.105],
        [0.4, -0.01, 0.12],
        [0.35, -0.12, 0.105],
        [0.27, -0.21, 0.085],
      ]) {
        const puff = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(r, 12, 10)), redMat);
        puff.position.set(0, cy, cz);
        puff.scale.set(0.68, 1.28, 1.02);
        headGroup.add(puff);
      }

      const beakTop = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.088, 0.26, 10)), beakMat);
      beakTop.rotation.x = Math.PI / 2 + 0.08;
      beakTop.position.set(0, 0.01, 0.37);
      const beakBot = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.068, 0.19, 8)), beakMat);
      beakBot.rotation.x = Math.PI / 2 - 0.14;
      beakBot.position.set(0, -0.055, 0.34);
      const wattle = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.08, 12, 10)), redMat);
      wattle.scale.set(0.7, 1.35, 0.8);
      wattle.position.set(0, -0.175, 0.27);
      headGroup.add(head, beakTop, beakBot, wattle);
      addChibiEyes(headGroup, 0.05, 0.28, 0.145, 0.06);
      bodyPivot.add(headGroup);

      // Lush sweeping 5-plume iridescent Ayam Jago arched tail
      tailGroup = new THREE.Group();
      tailGroup.position.set(0, 0.8, -0.38);
      const plumes: Array<[number, number, number, number, number, THREE.Material]> = [
        [0, 0.34, -0.12, -0.28, 0, tailTealMat],
        [-0.09, 0.28, -0.18, -0.56, 0.2, wingGreenMat],
        [0.09, 0.28, -0.18, -0.56, -0.2, redMat],
        [-0.05, 0.2, -0.26, -0.88, 0.12, goldHackleMat],
        [0.05, 0.2, -0.26, -0.88, -0.12, tailTealMat],
      ];
      for (const [px, py, pz, rx, rz, mat] of plumes) {
        const pl = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.145, 12, 10)), mat);
        pl.scale.set(0.38, 2.15, 0.88);
        pl.position.set(px, py, pz);
        pl.rotation.set(rx, 0, rz);
        tailGroup.add(pl);
      }
      bodyPivot.add(tailGroup);
    } else {
      // HIU EMAS (detailed PS2-era burnished metallic golden baby shark with gill slits & fins!)
      const goldSharkMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#f5b31a',
          emissive: '#8f5a00',
          emissiveIntensity: 0.38,
          metalness: 0.72,
          roughness: 0.26,
        }),
      );
      const highlightFinMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#fcd34d',
          emissive: '#9a6400',
          emissiveIntensity: 0.44,
          metalness: 0.78,
          roughness: 0.2,
        }),
      );
      const bellyMat = trackMat(makeMat({color: '#fffbeb', shininess: 30}, snap));
      const gillMat = trackMat(makeMat({color: '#92400e'}, snap));
      const toothMat = trackMat(new THREE.MeshBasicMaterial({color: '#ffffff'}));

      const torso = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.44, 20, 14)), goldSharkMat);
      torso.scale.set(0.95, 0.88, 1.5);
      torso.position.set(0, 0.95, 0.05);
      torso.castShadow = true;

      const belly = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.37, 18, 12)), bellyMat);
      belly.scale.set(0.92, 0.62, 1.4);
      belly.position.set(0, 0.75, 0.1);

      // Sleek tall golden dorsal fin + small rear secondary dorsal
      const dorsal = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.22, 0.56, 12)), highlightFinMat);
      dorsal.scale.set(0.46, 1.0, 1.32);
      dorsal.position.set(0, 1.47, -0.04);
      dorsal.rotation.x = -0.42;
      dorsal.castShadow = true;

      const dorsal2 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.22, 8)), highlightFinMat);
      dorsal2.scale.set(0.42, 1.0, 1.2);
      dorsal2.position.set(0, 1.24, -0.45);
      dorsal2.rotation.x = -0.45;
      bodyPivot.add(torso, belly, dorsal, dorsal2);

      // Sculpted gill slits on both flanks
      const gillGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.14, 0.022));
      for (const side of [-1, 1]) {
        for (let g = 0; g < 3; g++) {
          const gill = new THREE.Mesh(gillGeo, gillMat);
          gill.position.set(side * 0.4, 0.93, 0.18 - g * 0.085);
          gill.rotation.z = side * 0.16;
          bodyPivot.add(gill);
        }
      }

      // Friendly curved white teeth smile
      for (let t = -2; t <= 2; t++) {
        const tooth = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.024, 0.055, 6)), toothMat);
        tooth.rotation.x = Math.PI;
        tooth.position.set(t * 0.052, 0.805, 0.65 - Math.abs(t) * 0.018);
        bodyPivot.add(tooth);
      }

      // Smooth flapping golden pectoral fins + small pelvic fins
      const finGeo = trackGeo(new THREE.SphereGeometry(0.22, 14, 10));
      leftArm.position.set(-0.36, 0.84, 0.14);
      const lf = new THREE.Mesh(finGeo, highlightFinMat);
      lf.scale.set(1.32, 0.24, 0.74);
      lf.position.set(-0.15, 0, -0.04);
      lf.rotation.y = 0.42;
      leftArm.add(lf);

      rightArm.position.set(0.36, 0.84, 0.14);
      const rf = new THREE.Mesh(finGeo, highlightFinMat);
      rf.scale.set(1.32, 0.24, 0.74);
      rf.position.set(0.15, 0, -0.04);
      rf.rotation.y = -0.42;
      rightArm.add(rf);
      bodyPivot.add(leftArm, rightArm);

      // Expressive shark eyes
      headGroup.position.set(0, 0.99, 0.46);
      addChibiEyes(headGroup, 0.04, 0.14, 0.265, 0.07);
      bodyPivot.add(headGroup);

      // Streamlined wagging golden caudal tail fin
      tailGroup = new THREE.Group();
      tailGroup.position.set(0, 0.95, -0.58);
      const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.095, 0.38, 12)), goldSharkMat);
      stem.rotation.x = Math.PI / 2;
      stem.position.set(0, 0, -0.15);
      const tailTop = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.2, 0.48, 10)), highlightFinMat);
      tailTop.scale.set(0.32, 1.0, 1.18);
      tailTop.position.set(0, 0.2, -0.35);
      tailTop.rotation.x = -0.78;
      const tailBot = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.15, 0.36, 10)), highlightFinMat);
      tailBot.scale.set(0.32, 1.0, 1.08);
      tailBot.position.set(0, -0.16, -0.31);
      tailBot.rotation.x = -2.35;
      tailGroup.add(stem, tailTop, tailBot);
      bodyPivot.add(tailGroup);
    }
  } else {
    // =========================================================================
    // LOW-POLY CHIBI BUGIS CHARACTERS (~1:1 cute head-to-body ratio!)
    // =========================================================================
    const sarongTex = trackTex(
      createSarongTexture(palette.sarongPrimary, palette.sarongSecondary, palette.sarongStripe, 2, 1),
    );
    const sarongMat = trackMat(makeMat({map: sarongTex}, snap));

    const isAtmin = opts.role === 'atmin';
    const isAdmin = opts.role === 'admin';
    const isFemale = !isAtmin && opts.gender === 'female';

    const faceTex = trackTex(createFaceTexture(palette.skin, {isFemale, isAtmin}));
    const faceMat = trackMat(makeMat({map: faceTex}, snap));
    const hairMat = trackMat(makeMat({color: '#1e1614'}, snap));

    // === LOW-POLY PS1 TOMBA-INSPIRED HEAD (~777 TRIANGLES TOTAL AVATAR BUDGET) ===
    const headBaseGeo = trackGeo(new THREE.SphereGeometry(0.45, 8, 6));
    const headBase = new THREE.Mesh(headBaseGeo, skinMat);
    headBase.scale.set(1.06, 0.94, 0.98);
    headBase.castShadow = true;
    headGroup.add(headBase);

    // Curved front face patch mapped directly to +Z with crisp nearest-neighbor eyes
    const faceGeo = trackGeo(
      new THREE.SphereGeometry(0.458, 6, 4, Math.PI / 2 - 0.68, 1.36, Math.PI / 2 - 0.54, 1.08),
    );
    const facePatch = new THREE.Mesh(faceGeo, faceMat);
    facePatch.scale.set(1.06, 0.94, 0.98);
    headGroup.add(facePatch);

    // Faceted wedge nose (classic Tomba silhouette)
    const noseMesh = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.052, 0.095, 4)), skinMat);
    noseMesh.rotation.x = Math.PI / 2;
    noseMesh.position.set(0, -0.045, 0.46);
    headGroup.add(noseMesh);

    // Low-poly boxy ears
    const earGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.14, 0.08));
    const lEar = new THREE.Mesh(earGeo, skinMat);
    lEar.position.set(-0.46, -0.02, -0.02);
    const rEar = new THREE.Mesh(earGeo, skinMat);
    rEar.position.set(0.46, -0.02, -0.02);
    headGroup.add(lEar, rEar);

    headGroup.position.set(0, 1.26, 0);
    bodyPivot.add(headGroup);

    // Faceted tapered neck
    const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.145, 0.14, 5)), skinMat);
    neck.position.set(0, 0.86, 0);
    bodyPivot.add(neck);

    if (isAtmin) {
      // === ATMIN (PS1 777-tri): Bertelanjang dada + celana pendek sarung + passapu ===
      const shortsMat = trackMat(makeMat({color: '#342c24', shininess: 14}, snap));
      const headSarongTex = trackTex(createSarongTexture('#991b1b', '#18181b', '#facc15', 3, 1));
      const headSarongMat = trackMat(makeMat({map: headSarongTex, shininess: 16}, snap));

      const legGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.082, 0.25, 5));
      const shortLegGeo = trackGeo(new THREE.CylinderGeometry(0.128, 0.116, 0.17, 5));
      const shoeGeo = trackGeo(new THREE.BoxGeometry(0.17, 0.085, 0.25));
      const strapGeo = trackGeo(new THREE.TorusGeometry(0.072, 0.016, 3, 6, Math.PI));
      const buildAtminLeg = (grp: THREE.Group, xPos: number) => {
        grp.position.set(xPos, 0.36, 0);
        const sl = new THREE.Mesh(shortLegGeo, shortsMat);
        sl.position.y = -0.06;
        const calf = new THREE.Mesh(legGeo, skinMat);
        calf.position.y = -0.2;
        const sandal = new THREE.Mesh(shoeGeo, darkSandalMat);
        sandal.position.set(0, -0.32, 0.035);
        const strap = new THREE.Mesh(strapGeo, sarongMat);
        strap.position.set(0, -0.305, 0.06);
        grp.add(sl, calf, sandal, strap);
      };
      buildAtminLeg(leftLeg, -0.14);
      buildAtminLeg(rightLeg, 0.14);
      bodyPivot.add(leftLeg, rightLeg);

      const hip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.305, 0.19, 7)), shortsMat);
      hip.position.y = 0.4;
      bodyPivot.add(hip);

      const sash = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.325, 0.335, 0.16, 8)), sarongMat);
      sash.position.y = 0.48;
      sash.castShadow = true;
      const sashRoll = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.315, 0.048, 4, 8)), sarongMat);
      sashRoll.rotation.x = Math.PI / 2;
      sashRoll.position.y = 0.54;
      bodyPivot.add(sash, sashRoll);

      const flap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.24, 0.065)), sarongMat);
      flap.position.set(0.06, 0.34, 0.28);
      flap.rotation.z = -0.08;
      bodyPivot.add(flap);

      const torso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.25, 0.29, 0.37, 7)), skinMat);
      torso.scale.set(1.06, 1.0, 0.88);
      torso.position.y = 0.69;
      torso.castShadow = true;
      const chestDef = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 6, 4)), skinMat);
      chestDef.scale.set(1.16, 0.55, 0.68);
      chestDef.position.set(0, 0.74, 0.1);
      const shoulderCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.25, 6, 4)), skinMat);
      shoulderCap.scale.set(1.18, 0.44, 0.86);
      shoulderCap.position.y = 0.83;
      bodyPivot.add(torso, chestDef, shoulderCap);

      const armGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.072, 0.24, 5));
      const shoulderGeo = trackGeo(new THREE.OctahedronGeometry(0.092, 0));
      const handGeo = trackGeo(new THREE.OctahedronGeometry(0.078, 0));
      const buildArm = (grp: THREE.Group, xPos: number) => {
        grp.position.set(xPos, 0.8, 0);
        const shoulder = new THREE.Mesh(shoulderGeo, skinMat);
        const arm = new THREE.Mesh(armGeo, skinMat);
        arm.position.y = -0.11;
        const hand = new THREE.Mesh(handGeo, skinMat);
        hand.position.y = -0.23;
        grp.add(shoulder, arm, hand);
      };
      buildArm(leftArm, -0.32);
      buildArm(rightArm, 0.32);
      bodyPivot.add(leftArm, rightArm);

      const crown = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.456, 8, 3, 0, Math.PI * 2, 0, Math.PI * 0.48)),
        hairMat,
      );
      crown.scale.set(1.06, 0.94, 0.98);
      headGroup.add(crown);

      const band = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.432, 0.086, 4, 8)), headSarongMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.2, 0);
      band.scale.set(1.06, 0.98, 1.0);
      band.castShadow = true;
      headGroup.add(band);

      const knot = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.11, 0)), headSarongMat);
      knot.position.set(-0.33, 0.24, -0.18);
      const tailGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.26, 0.055));
      const tailA = new THREE.Mesh(tailGeo, headSarongMat);
      tailA.position.set(-0.37, 0.39, -0.12);
      tailA.rotation.set(0.25, 0.2, 0.58);
      const tailB = new THREE.Mesh(tailGeo, headSarongMat);
      tailB.position.set(-0.27, 0.35, -0.22);
      tailB.rotation.set(-0.3, -0.1, 0.24);
      headGroup.add(knot, tailA, tailB);
    } else if (isFemale) {
      // === PEREMPUAN (PS1 777-tri): Hiasan rambut Bugis emas + Baju Bodo + Sarung Lipa' Sabbe ===
      const bajuMat = trackMat(makeMat({color: palette.bajuBodo, shininess: 22, specular: '#ccefff'}, snap));

      const skirt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.25, 0.37, 0.45, 8)), sarongMat);
      skirt.position.y = 0.28;
      skirt.castShadow = true;
      bodyPivot.add(skirt);

      const hem = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.365, 0.025, 4, 8)), goldMat);
      hem.rotation.x = Math.PI / 2;
      hem.position.y = 0.075;
      bodyPivot.add(hem);

      const footGeo = trackGeo(new THREE.BoxGeometry(0.15, 0.08, 0.22));
      leftLeg.position.set(-0.12, 0.12, 0);
      const lf = new THREE.Mesh(footGeo, darkSandalMat);
      lf.position.set(0, -0.07, 0.04);
      leftLeg.add(lf);
      rightLeg.position.set(0.12, 0.12, 0);
      const rf = new THREE.Mesh(footGeo, darkSandalMat);
      rf.position.set(0, -0.07, 0.04);
      rightLeg.add(rf);
      bodyPivot.add(leftLeg, rightLeg);

      const baju = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.35, 0.37, 7)), bajuMat);
      baju.scale.set(1.12, 1, 0.92);
      baju.position.y = 0.68;
      baju.castShadow = true;
      const blouseTop = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 6, 4)), bajuMat);
      blouseTop.scale.set(1.2, 0.38, 0.9);
      blouseTop.position.y = 0.83;
      bodyPivot.add(baju, blouseTop);

      const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.165, 0.03, 4, 7)), goldMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.855, 0.04);
      const belt = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.275, 0.032, 4, 8)), goldMat);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = 0.5;
      const buckle = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.055, 0)), goldMat);
      buckle.position.set(0, 0.5, 0.285);
      bodyPivot.add(collar, belt, buckle);

      if (isAdmin) {
        const badgeGeo = trackGeo(new THREE.PlaneGeometry(0.19, 0.19));
        const badgeMat = opts.stationLogoTexture
          ? trackMat(new THREE.MeshBasicMaterial({map: opts.stationLogoTexture}))
          : trackMat(new THREE.MeshBasicMaterial({color: '#dc2626'}));
        const fb = new THREE.Mesh(badgeGeo, badgeMat);
        fb.position.set(0, 0.69, 0.33);
        bodyPivot.add(fb);
      }

      const slvGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.15, 0.22, 5));
      const handGeo = trackGeo(new THREE.OctahedronGeometry(0.076, 0));
      const bangleGeo = trackGeo(new THREE.TorusGeometry(0.07, 0.017, 3, 6));
      const buildFemaleArm = (grp: THREE.Group, xPos: number) => {
        grp.position.set(xPos, 0.78, 0);
        const slv = new THREE.Mesh(slvGeo, bajuMat);
        slv.position.y = -0.07;
        const bangle = new THREE.Mesh(bangleGeo, goldMat);
        bangle.rotation.x = Math.PI / 2;
        bangle.position.y = -0.185;
        const bangle2 = new THREE.Mesh(bangleGeo, goldMat);
        bangle2.rotation.x = Math.PI / 2;
        bangle2.position.y = -0.21;
        const hand = new THREE.Mesh(handGeo, skinMat);
        hand.position.y = -0.23;
        grp.add(slv, bangle, bangle2, hand);
      };
      buildFemaleArm(leftArm, -0.36);
      buildFemaleArm(rightArm, 0.36);
      bodyPivot.add(leftArm, rightArm);

      const capHair = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.468, 8, 3, 0, Math.PI * 2, 0, Math.PI * 0.56)),
        hairMat,
      );
      capHair.scale.set(1.06, 0.94, 0.98);
      capHair.rotation.x = -0.22;
      headGroup.add(capHair);

      const sideLockGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.36, 0.16));
      for (const side of [-1, 1]) {
        const lock = new THREE.Mesh(sideLockGeo, hairMat);
        lock.position.set(side * 0.42, -0.06, 0.12);
        headGroup.add(lock);
      }

      const bun = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(0.21, 0)), hairMat);
      bun.position.set(0, 0.06, -0.45);
      const bunRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.18, 0.025, 3, 8)), goldMat);
      bunRing.position.set(0, 0.06, -0.38);
      headGroup.add(bun, bunRing);

      hairOrnamentGroup = new THREE.Group();
      const crown = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.325, 0.036, 3, 8, Math.PI)), goldMat);
      crown.position.set(0, 0.34, 0.14);
      hairOrnamentGroup.add(crown);

      const peak = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.085, 0)), goldMat);
      peak.position.set(0, 0.675, 0.14);
      hairOrnamentGroup.add(peak);

      const pinStemGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.012, 0.29, 3));
      const pinFlowerGeo = trackGeo(new THREE.OctahedronGeometry(0.06, 0));
      for (const ang of [-0.82, -0.42, 0.42, 0.82]) {
        const pinGrp = new THREE.Group();
        pinGrp.position.set(Math.sin(ang) * 0.3, 0.38, 0.06);
        pinGrp.rotation.z = -ang;
        const stem = new THREE.Mesh(pinStemGeo, goldMat);
        stem.position.y = 0.145;
        const flower = new THREE.Mesh(pinFlowerGeo, goldMat);
        flower.position.y = 0.29;
        pinGrp.add(stem, flower);
        hairOrnamentGroup.add(pinGrp);
      }

      const earGemGeo = trackGeo(new THREE.OctahedronGeometry(0.048, 0));
      const le = new THREE.Mesh(earGemGeo, goldMat);
      le.position.set(-0.485, -0.1, 0);
      const re = new THREE.Mesh(earGemGeo, goldMat);
      re.position.set(0.485, -0.1, 0);
      hairOrnamentGroup.add(le, re);

      headGroup.add(hairOrnamentGroup);
    } else {
      // === PRIA (PS1 777-tri): Songkok Recca hitam garis emas + Jas Tutup + Sarung Lipa' Sabbe ===
      const jasMat = trackMat(makeMat({color: isAdmin ? '#f8fafc' : '#1b2029', shininess: 18}, snap));
      const songkokTex = trackTex(createSongkokTexture());
      const songkokMat = trackMat(makeMat({map: songkokTex, shininess: 14}, snap));
      const songkokTopMat = trackMat(makeMat({color: '#14141a', shininess: 14}, snap));
      const trouserMat = trackMat(makeMat({color: isAdmin ? '#1e293b' : '#202028', shininess: 14}, snap));

      const legGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.085, 0.23, 5));
      const shoeGeo = trackGeo(new THREE.BoxGeometry(0.17, 0.09, 0.25));
      const buildMaleLeg = (grp: THREE.Group, xPos: number) => {
        grp.position.set(xPos, 0.28, 0);
        const leg = new THREE.Mesh(legGeo, trouserMat);
        leg.position.y = -0.11;
        const shoe = new THREE.Mesh(shoeGeo, darkSandalMat);
        shoe.position.set(0, -0.23, 0.035);
        grp.add(leg, shoe);
      };
      buildMaleLeg(leftLeg, -0.14);
      buildMaleLeg(rightLeg, 0.14);
      bodyPivot.add(leftLeg, rightLeg);

      const sarongWrap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.345, 0.33, 8)), sarongMat);
      sarongWrap.position.y = 0.39;
      sarongWrap.castShadow = true;
      bodyPivot.add(sarongWrap);

      const waistGold = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.288, 0.028, 4, 8)), goldMat);
      waistGold.rotation.x = Math.PI / 2;
      waistGold.position.y = 0.54;
      bodyPivot.add(waistGold);

      const torso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.25, 0.305, 0.37, 7)), jasMat);
      torso.position.y = 0.7;
      torso.castShadow = true;
      const shoulderLine = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.25, 6, 4)), jasMat);
      shoulderLine.scale.set(1.2, 0.4, 0.88);
      shoulderLine.position.y = 0.84;
      bodyPivot.add(torso, shoulderLine);

      const collarTrim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.165, 0.026, 4, 7)), goldMat);
      collarTrim.rotation.x = Math.PI / 2;
      collarTrim.position.y = 0.87;
      bodyPivot.add(collarTrim);

      const btnGeo = trackGeo(new THREE.OctahedronGeometry(0.03, 0));
      for (let i = 0; i < 3; i++) {
        const btn = new THREE.Mesh(btnGeo, goldMat);
        btn.position.set(0, 0.79 - i * 0.095, 0.285);
        bodyPivot.add(btn);
      }

      if (isAdmin) {
        const badgeGeo = trackGeo(new THREE.PlaneGeometry(0.19, 0.19));
        const badgeMat = opts.stationLogoTexture
          ? trackMat(new THREE.MeshBasicMaterial({map: opts.stationLogoTexture}))
          : trackMat(new THREE.MeshBasicMaterial({color: '#dc2626'}));
        const fb = new THREE.Mesh(badgeGeo, badgeMat);
        fb.position.set(-0.14, 0.71, 0.275);
        bodyPivot.add(fb);
      }

      const armGeo = trackGeo(new THREE.CylinderGeometry(0.094, 0.084, 0.23, 5));
      const cuffGeo = trackGeo(new THREE.TorusGeometry(0.086, 0.02, 3, 6));
      const handGeo = trackGeo(new THREE.OctahedronGeometry(0.076, 0));
      const buildMaleArm = (grp: THREE.Group, xPos: number) => {
        grp.position.set(xPos, 0.8, 0);
        const slv = new THREE.Mesh(armGeo, jasMat);
        slv.position.y = -0.09;
        const cuff = new THREE.Mesh(cuffGeo, goldMat);
        cuff.rotation.x = Math.PI / 2;
        cuff.position.y = -0.19;
        const hand = new THREE.Mesh(handGeo, skinMat);
        hand.position.y = -0.23;
        grp.add(slv, cuff, hand);
      };
      buildMaleArm(leftArm, -0.33);
      buildMaleArm(rightArm, 0.33);
      bodyPivot.add(leftArm, rightArm);

      const hairRim = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.453, 8, 3, 0, Math.PI * 2, 0, Math.PI * 0.44)),
        hairMat,
      );
      hairRim.scale.set(1.06, 0.94, 0.98);
      headGroup.add(hairRim);

      const songkok = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.39, 0.435, 0.29, 8)),
        [songkokMat, songkokTopMat, songkokTopMat],
      );
      songkok.scale.set(1.04, 1, 0.98);
      songkok.position.set(0, 0.34, -0.01);
      songkok.castShadow = true;
      headGroup.add(songkok);

      const songkokLip = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.425, 0.018, 4, 8)), goldMat);
      songkokLip.rotation.x = Math.PI / 2;
      songkokLip.scale.set(1.04, 0.98, 1);
      songkokLip.position.set(0, 0.205, -0.01);
      headGroup.add(songkokLip);

      const songkokCrest = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.056, 0)), goldMat);
      songkokCrest.position.set(0, 0.32, 0.422);
      headGroup.add(songkokCrest);
    }
  }

  // Player floating aqua-gold downward diamond indicator
  let playerArrow: THREE.Mesh | undefined;
  if (opts.isPlayer) {
    const arrowGeo = trackGeo(new THREE.ConeGeometry(0.16, 0.3, 6));
    const arrowMat = trackMat(new THREE.MeshBasicMaterial({color: '#facc15'}));
    playerArrow = new THREE.Mesh(arrowGeo, arrowMat);
    playerArrow.rotation.x = Math.PI;
    playerArrow.position.set(0, heights.arrowY, 0);
    root.add(playerArrow);
  }

  // Overhead glossy Frutiger Aero label billboard sprite
  let labelSprite: THREE.Sprite | undefined;
  let lastLabelText = '';
  let lastLabelStyleKey = '';
  if (opts.label) {
    lastLabelText = opts.label;
    const dotCol = opts.isRemoteUser ? '#10b981' : opts.isMemberNpc ? '#94a3b8' : undefined;
    const bgCol =
      opts.role === 'atmin'
        ? 'rgba(255, 245, 238, 0.94)'
        : opts.isAnomaly
          ? opts.anomalyPhase === 'asking'
            ? 'rgba(255, 247, 237, 0.95)'
            : 'rgba(232, 250, 255, 0.94)'
          : 'rgba(238, 250, 255, 0.92)';
    const borderCol = opts.isAnomaly
      ? opts.anomalyPhase === 'asking'
        ? '#d97706'
        : '#0d9488'
      : opts.role === 'atmin' || opts.role === 'admin'
        ? '#c2410c'
        : opts.roomAccent || '#0a8bc4';
    const textCol =
      opts.labelColor ||
      (opts.isAnomaly
        ? opts.anomalyPhase === 'asking'
          ? '#9a3412'
          : '#0f5e61'
        : opts.role === 'atmin' || opts.role === 'admin'
          ? '#9a3412'
          : '#0c3b54');
    lastLabelStyleKey = `${opts.label}|${textCol}|${bgCol}|${borderCol}`;
    const tex = createLabelSpriteTexture(opts.label, textCol, bgCol, borderCol, dotCol);
    const mat = trackMat(new THREE.SpriteMaterial({map: tex, depthTest: false, depthWrite: false, transparent: true}));
    labelSprite = new THREE.Sprite(mat);
    const aspect = tex.image.width / tex.image.height;
    const sprH = 0.58;
    labelSprite.scale.set(sprH * aspect, sprH, 1);
    labelSprite.position.set(0, heights.labelY, 0);
    labelSprite.renderOrder = 950;
    labelSprite.visible = Boolean(
      opts.highlight || opts.isAnomaly || opts.isRemoteUser || opts.isMemberNpc || opts.isPlayer || opts.role !== 'user',
    );
    root.add(labelSprite);
  }

  // Overhead alert bubble sprite (for Anomaly '!'/'?' or Sumangeq 'q')
  let bubbleSprite: THREE.Sprite | undefined;
  let lastBubbleKey = '';
  if (opts.isAnomaly || opts.seed === 'sumangeq') {
    const isAnom = Boolean(opts.isAnomaly);
    const sym = isAnom ? (opts.anomalyPhase === 'asking' ? '!' : opts.anomalyPhase === 'calm' ? '✓' : '?') : 'q';
    const bg = isAnom
      ? opts.anomalyPhase === 'asking'
        ? '#d97706'
        : opts.anomalyPhase === 'calm'
          ? '#0d9488'
          : '#0a8bc4'
      : '#0f766e';
    const brd = '#ffffff';
    lastBubbleKey = `${sym}|${bg}|${brd}`;
    const bTex = createBubbleSpriteTexture(sym, bg, brd);
    const bMat = trackMat(new THREE.SpriteMaterial({map: bTex, depthTest: false, depthWrite: false, transparent: true}));
    bubbleSprite = new THREE.Sprite(bMat);
    bubbleSprite.scale.set(0.56, 0.56, 1);
    bubbleSprite.position.set(0, heights.bubbleY, 0);
    bubbleSprite.renderOrder = 960;
    root.add(bubbleSprite);
  }

  // Temporary floating 3D chat speech bubble above character (visible for 3s short / 5s long)
  const chatMat = trackMat(new THREE.SpriteMaterial({transparent: true, opacity: 0, depthTest: false, depthWrite: false}));
  const chatSprite = new THREE.Sprite(chatMat);
  chatSprite.visible = false;
  chatSprite.renderOrder = 999;
  chatSprite.position.set(0, heights.chatY, 0);
  root.add(chatSprite);

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    headGroup,
    hairOrnamentGroup,
    playerArrow,
    labelSprite,
    bubbleSprite,
    chatSprite,
    chatBaseScale: {w: 2.2, h: 0.8},
    chatBaseY: heights.chatY,
    chatExpiresAtMs: 0,
    chatDurationMs: 3000,
    shadowPlane,
    highlightRing,
    tailGroup,
    animalSkin: opts.isAnomaly ? animalSkin : undefined,
    bubbleBaseY: heights.bubbleY,
    lastLabelText,
    lastLabelStyleKey,
    lastBubbleKey,
    disposables,
  };
}

/** Displays a temporary glossy 3D speech bubble popup above a character: 3s short, 5s long */
export function showBugisChatPopup(
  rig: BugisCharacterRig,
  text: string,
  borderColor = '#0a8bc4',
  bgColor = '#eefaff',
  textColor = '#103247',
  remainingMsOverride?: number,
  fontFamily?: string | null,
): void {
  if (!rig.chatSprite) return;
  const clean = text.trim();
  if (!clean) return;
  const durationMs = clean.length > 36 ? 5000 : 3000;
  const mat = rig.chatSprite.material as THREE.SpriteMaterial;
  if (mat.map) mat.map.dispose();
  const tex = createSpeechBubbleTexture(clean, borderColor, bgColor, textColor, fontFamily);
  mat.map = tex;
  mat.opacity = 1;
  mat.needsUpdate = true;

  const aspect = tex.image.width / Math.max(1, tex.image.height);
  const h = Math.min(2.68, Math.max(1.42, tex.image.height / 66));
  const w = Math.min(6.4, h * aspect);
  rig.chatBaseScale = {w, h};
  rig.chatSprite.scale.set(w, h, 1);
  rig.chatSprite.visible = true;
  rig.chatDurationMs = durationMs;
  rig.chatLastText = clean;
  rig.chatExpiresAtMs = performance.now() + (remainingMsOverride ?? durationMs);
}

export function updateBugisCharacterLabel(
  rig: BugisCharacterRig,
  text: string,
  color = '#0f5e61',
  bg = 'rgba(246, 252, 255, 0.98)',
  border = '#0a8bc4',
): void {
  if (!rig.labelSprite) return;
  const styleKey = `${text}|${color}|${bg}|${border}`;
  if (rig.lastLabelStyleKey === styleKey) return;
  rig.lastLabelText = text;
  rig.lastLabelStyleKey = styleKey;
  const mat = rig.labelSprite.material as THREE.SpriteMaterial;
  if (mat.map) mat.map.dispose();
  const nextTex = createLabelSpriteTexture(text, color, bg, border);
  mat.map = nextTex;
  mat.needsUpdate = true;
  const aspect = nextTex.image.width / nextTex.image.height;
  rig.labelSprite.scale.set(0.58 * aspect, 0.58, 1);
}

export function updateBugisCharacterAnim(
  rig: BugisCharacterRig,
  dt: number,
  moving: boolean,
  elapsed: number,
  opts: {
    walkPhase: number;
    isAnomaly?: boolean;
    anomalyPhase?: AnomalyPhase;
    glitchIntensity?: number;
    highlight?: boolean;
    showLabel?: boolean;
    prefersReduced?: boolean;
  },
): void {
  const reduced = Boolean(opts.prefersReduced);

  if (rig.highlightRing) {
    rig.highlightRing.visible = Boolean(opts.highlight);
    if (opts.highlight && !reduced) {
      rig.highlightRing.rotation.z += dt * 1.8;
    }
  }

  if (rig.labelSprite && opts.showLabel !== undefined) {
    rig.labelSprite.visible = opts.showLabel;
  }

  // Animate temporary 3D chat speech bubble popup (pop-in, gentle float, fade out at end of 3s/5s)
  if (rig.chatSprite && rig.chatExpiresAtMs && rig.chatExpiresAtMs > 0) {
    const rem = rig.chatExpiresAtMs - performance.now();
    if (rem <= 0) {
      rig.chatSprite.visible = false;
      rig.chatExpiresAtMs = 0;
      rig.chatLastText = undefined;
    } else {
      const dur = rig.chatDurationMs || 3000;
      const age = dur - rem;
      const pop = age < 180 ? 0.65 + (age / 180) * 0.42 : age < 260 ? 1.07 - ((age - 180) / 80) * 0.07 : 1;
      const fade = rem < 420 ? Math.max(0, rem / 420) : 1;
      const bs = rig.chatBaseScale || {w: 2.2, h: 0.8};
      rig.chatSprite.scale.set(bs.w * pop, bs.h * pop, 1);
      rig.chatSprite.position.y = (rig.chatBaseY || 3.2) + (reduced ? 0 : Math.sin(elapsed * 4.0) * 0.06);
      (rig.chatSprite.material as THREE.SpriteMaterial).opacity = fade;
      rig.chatSprite.visible = true;
    }
  }

  if (opts.isAnomaly) {
    const phase = opts.anomalyPhase || 'searching';
    const isShark = rig.animalSkin === 'hiu';
    const isChicken = rig.animalSkin === 'ayam';
    if (isShark) {
      const bob = reduced ? 0 : Math.sin(elapsed * 3.1) * 0.14;
      rig.bodyPivot.position.y = 0.12 + bob;
      rig.bodyPivot.scale.set(1, 1, 1);
      rig.leftArm.rotation.x = Math.sin(elapsed * 4.4) * 0.25;
      rig.rightArm.rotation.x = -Math.sin(elapsed * 4.4) * 0.25;
      if (rig.tailGroup && !reduced) {
        rig.tailGroup.rotation.y = Math.sin(elapsed * 6.8) * 0.42;
      }
      rig.headGroup.rotation.z = reduced ? 0 : Math.sin(elapsed * 2.2) * 0.06;
    } else if (moving && !reduced) {
      const wp = opts.walkPhase;
      rig.bodyPivot.position.y = Math.abs(Math.sin(wp)) * (isChicken ? 0.2 : 0.14);
      const sq = 1 + Math.sin(wp * 2) * 0.04;
      rig.bodyPivot.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      rig.leftLeg.rotation.x = Math.sin(wp) * 0.55;
      rig.rightLeg.rotation.x = -Math.sin(wp) * 0.55;
      rig.leftArm.rotation.x = isChicken ? Math.abs(Math.sin(wp * 1.4)) * 0.42 : -Math.sin(wp) * 0.48;
      rig.rightArm.rotation.x = isChicken ? Math.abs(Math.sin(wp * 1.4)) * 0.42 : Math.sin(wp) * 0.48;
      rig.headGroup.rotation.z = Math.sin(wp) * 0.08;
      if (rig.tailGroup) rig.tailGroup.rotation.y = Math.sin(wp * 1.2) * 0.36;
    } else {
      rig.bodyPivot.position.y = 0;
      const breathe = reduced ? 0 : Math.sin(elapsed * 3.0) * 0.025;
      rig.bodyPivot.scale.set(1, 1 + breathe, 1);
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, dt);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0, 10, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, 0, 10, dt);
      rig.headGroup.rotation.z = THREE.MathUtils.damp(rig.headGroup.rotation.z, 0, 10, dt);
      if (rig.tailGroup && !reduced) rig.tailGroup.rotation.y = Math.sin(elapsed * 3.2) * 0.25;
    }

    if (rig.bubbleSprite) {
      const sym = phase === 'calm' ? '✓' : phase === 'asking' ? '!' : '?';
      const bg = phase === 'calm' ? '#0d9488' : phase === 'asking' ? '#d97706' : '#0a8bc4';
      const brd = '#ffffff';
      const key = `${sym}|${bg}|${brd}`;
      if (rig.lastBubbleKey !== key) {
        rig.lastBubbleKey = key;
        const sm = rig.bubbleSprite.material as THREE.SpriteMaterial;
        if (sm.map) sm.map.dispose();
        sm.map = createBubbleSpriteTexture(sym, bg, brd);
        sm.needsUpdate = true;
      }
      rig.bubbleSprite.position.y = rig.bubbleBaseY + (reduced ? 0 : Math.sin(elapsed * 4.8) * 0.09);
    }
    return;
  }

  // Cheerful bouncy Chibi hop-walk & soft breathing idle
  if (moving && !reduced) {
    const wp = opts.walkPhase;
    const hop = Math.abs(Math.sin(wp)) * 0.16;
    const squash = 1 + Math.sin(wp * 2) * 0.055;
    rig.bodyPivot.position.y = hop;
    rig.bodyPivot.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    rig.leftLeg.rotation.x = Math.sin(wp) * 0.62;
    rig.rightLeg.rotation.x = -Math.sin(wp) * 0.62;
    rig.leftArm.rotation.x = -Math.sin(wp) * 0.58;
    rig.rightArm.rotation.x = Math.sin(wp) * 0.58;
    rig.headGroup.rotation.z = Math.sin(wp) * 0.08;
  } else {
    const breathe = reduced ? 0 : Math.sin(elapsed * 2.6 + rig.root.id) * 0.025;
    rig.bodyPivot.position.y = 0;
    rig.bodyPivot.scale.set(1, 1 + breathe, 1);
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 12, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 12, dt);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0, 12, dt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, 0, 12, dt);
    rig.headGroup.rotation.z = THREE.MathUtils.damp(rig.headGroup.rotation.z, 0, 10, dt);
  }

  if (rig.hairOrnamentGroup && !reduced) {
    rig.hairOrnamentGroup.rotation.z = Math.sin(elapsed * 4.2 + (moving ? opts.walkPhase : 0)) * (moving ? 0.08 : 0.03);
  }

  if (rig.playerArrow && !reduced) {
    rig.playerArrow.position.y = 2.14 + Math.sin(elapsed * 4.2) * 0.1;
    rig.playerArrow.rotation.y += dt * 2.4;
  }

  if (rig.bubbleSprite && !reduced) {
    rig.bubbleSprite.position.y = rig.bubbleBaseY + Math.sin(elapsed * 3.6) * 0.08;
  }
}

export function disposeBugisCharacter(rig: BugisCharacterRig): void {
  // Dispose dynamic sprite maps (label / alert bubble / chat popup) to prevent leaks across rebuilds
  for (const spr of [rig.labelSprite, rig.bubbleSprite, rig.chatSprite]) {
    if (spr) {
      const mat = spr.material as THREE.SpriteMaterial;
      if (mat.map) {
        mat.map.dispose();
        mat.map = null;
      }
    }
  }
  rig.disposables.forEach((d) => d.dispose());
  rig.root.parent?.remove(rig.root);
}
