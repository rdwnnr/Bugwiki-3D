import React, {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  AnomalyPhase,
  AnomalySkin,
  ChatPopupEvent,
  CustomContent,
  Direction,
  PresenceEntry,
  RoomId,
  ThemeConfig,
  UserGender,
  UserProfile,
  UserRole,
} from '../types';
import {isPresenceOnline, isUserDocOnline} from '../utils/userUtils';
import {
  buildBugisCharacter,
  disposeBugisCharacter,
  showBugisChatPopup,
  updateBugisCharacterAnim,
  updateBugisCharacterLabel,
  type BugisCharacterRig,
} from '../three/bugisCharacter';
import {
  ANOMALY_WAYPOINTS_3D,
  BALAI_CENTER_X,
  BALAI_CENTER_Z,
  LEADERBOARD_BOARD_POS,
  MADING_BOARD_POS,
  WORLD_ZONES_3D,
  buildBugisWorld,
  groundHeightAt,
  isWorldWalkable,
  toLegacy2D,
  toWorld3D,
  type SignboardKey,
} from '../three/bugisWorld';
import {createPs1PostMaterial} from '../three/ps1Textures';
import {computeSulawesiTimeState, createEmptyTimeOfDayState} from '../three/sulawesiTime';

export interface VirtualInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

interface StationCanvasProps {
  theme: ThemeConfig;
  content: CustomContent;
  signLabels?: Partial<Record<SignboardKey, string>>;
  lontaraFontFamily?: string | null;
  lontaraMacaFontFamily?: string | null;
  activeRoom: RoomId | null;
  anomalyPhase: AnomalyPhase;
  anomalyCountdownSec: number;
  anomalySkin?: AnomalySkin;
  chatPopup?: ChatPopupEvent | null;
  virtualInputRef: React.MutableRefObject<VirtualInput>;
  teleportTarget: {room: RoomId; nonce: number} | null;
  onlineUsers?: PresenceEntry[];
  registeredUsers?: UserProfile[];
  currentUserUid?: string;
  currentUserRole?: UserRole;
  currentUserGender?: UserGender;
  currentUserLabel?: string;
  onSelectRoom: (room: RoomId) => void;
  onNearEntityChange: (entity: RoomId | null) => void;
  onNearBoardChange?: (board: 'mading' | 'leaderboard' | null) => void;
  onOpenMading?: () => void;
  onOpenLeaderboard?: () => void;
  madingCount?: number;
  onStepSound: () => void;
  onPlayerMove?: (pos: {x: number; y: number; dir: Direction; moving: boolean}) => void;
  onSelectOnlineUser?: (uid: string) => void;
}

interface NpcActor {
  id: RoomId;
  rig: BugisCharacterRig;
  x: number;
  z: number;
  y: number;
  yaw: number;
  targetX: number;
  targetZ: number;
  walkPhase: number;
  pauseTimer: number;
  patrolIndex: number;
  moving: boolean;
  accent: string;
}

interface RemoteRigEntry {
  sig: string;
  rig: BugisCharacterRig;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  yaw: number;
  walkPhase: number;
  moving: boolean;
  lastSeenMs: number;
}

const NPC_META: Record<Exclude<RoomId, 'anomaly'>, {gender: UserGender; seed: string}> = {
  home: {gender: 'female', seed: 'npc_komandan_sari'},
  mediawiki: {gender: 'male', seed: 'npc_teknisi_daeng'},
  languages: {gender: 'male', seed: 'npc_linguis_andi'},
  stats: {gender: 'female', seed: 'npc_analis_rara'},
  guide: {gender: 'male', seed: 'npc_arsiparis_bimo'},
  sumangeq: {gender: 'female', seed: 'npc_sumangeq_crew'},
};

const MEMBER_SPOTS: Array<{x: number; z: number; yaw: number}> = [
  {x: -4.2, z: 3.4, yaw: 0.7},
  {x: 4.5, z: 3.3, yaw: -0.7},
  {x: -2.8, z: -10.4, yaw: 0.3},
  {x: 2.8, z: -10.4, yaw: -0.3},
  {x: -7.2, z: 1.5, yaw: 1.1},
  {x: 7.2, z: 1.5, yaw: -1.1},
  {x: -3.4, z: 7.4, yaw: 0.1},
  {x: 3.4, z: 7.4, yaw: -0.1},
  {x: -8.6, z: -2.9, yaw: 0.9},
  {x: 8.6, z: -2.9, yaw: -0.9},
];

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function yawToDirection(yaw: number): Direction {
  const a = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  if (a > -Math.PI / 4 && a <= Math.PI / 4) return 'down';
  if (a > Math.PI / 4 && a <= (3 * Math.PI) / 4) return 'right';
  if (a < -Math.PI / 4 && a >= (-3 * Math.PI) / 4) return 'left';
  return 'up';
}

function pickFallbackGender(uid: string): UserGender {
  let sum = 0;
  for (let i = 0; i < uid.length; i++) sum += uid.charCodeAt(i);
  return sum % 2 === 0 ? 'male' : 'female';
}

export const StationCanvas: React.FC<StationCanvasProps> = ({
  theme,
  content,
  signLabels,
  lontaraFontFamily = null,
  lontaraMacaFontFamily = null,
  activeRoom,
  anomalyPhase,
  anomalyCountdownSec,
  anomalySkin = 'kucing',
  chatPopup = null,
  virtualInputRef,
  teleportTarget,
  onlineUsers = [],
  registeredUsers = [],
  currentUserUid,
  currentUserRole = 'user',
  currentUserGender = 'male',
  currentUserLabel,
  onSelectRoom,
  onNearEntityChange,
  onNearBoardChange,
  onOpenMading,
  onOpenLeaderboard,
  madingCount = 0,
  onStepSound,
  onPlayerMove,
  onSelectOnlineUser,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Live prop refs so the RAF loop reads fresh values without re-mounting WebGL
  const themeRef = useRef(theme);
  const contentRef = useRef(content);
  const activeRoomRef = useRef(activeRoom);
  const anomalyPhaseRef = useRef(anomalyPhase);
  const countdownRef = useRef(anomalyCountdownSec);
  const anomalySkinRef = useRef<AnomalySkin>(anomalySkin);
  const anomalyRebuildNeededRef = useRef(false);
  const pendingChatPopupRef = useRef<ChatPopupEvent | null>(null);
  const lastChatPopupNonceRef = useRef<number>(-1);
  const onlineUsersRef = useRef<PresenceEntry[]>(onlineUsers);
  const registeredUsersRef = useRef<UserProfile[]>(registeredUsers);
  const currentUidRef = useRef(currentUserUid);
  const currentRoleRef = useRef<UserRole>(currentUserRole);
  const currentGenderRef = useRef<UserGender>(currentUserGender);
  const currentLabelRef = useRef(currentUserLabel);
  const madingCountRef = useRef(madingCount);

  const onSelectRoomRef = useRef(onSelectRoom);
  const onNearEntityChangeRef = useRef(onNearEntityChange);
  const onNearBoardChangeRef = useRef(onNearBoardChange);
  const onOpenMadingRef = useRef(onOpenMading);
  const onOpenLeaderboardRef = useRef(onOpenLeaderboard);
  const onStepSoundRef = useRef(onStepSound);
  const onPlayerMoveRef = useRef(onPlayerMove);
  const onSelectOnlineUserRef = useRef(onSelectOnlineUser);

  const playerStateRef = useRef({
    x: 0.35,
    z: 5.55,
    y: 0,
    yaw: Math.PI, // face north toward the central balai-balai & Rumah Panggung!
    walkPhase: 0,
    moving: false,
    destX: null as number | null,
    destZ: null as number | null,
  });
  const logoTextureRef = useRef<THREE.Texture | null>(null);
  const playerRebuildNeededRef = useRef(false);
  const worldThemeChangedRef = useRef(false);
  const signLabelsRef = useRef<Partial<Record<SignboardKey, string>>>(signLabels || {});
  const signFontRef = useRef<string | null>(lontaraFontFamily || null);
  const chatFontRef = useRef<string | null>(lontaraMacaFontFamily || null);
  const signLabelsDirtyRef = useRef(false);
  const signLabelsForceRef = useRef(false);
  const lastSignSigRef = useRef('');
  const madingDirtyRef = useRef(false);
  const handledTeleportRef = useRef<number>(-1);
  const cameraOrbitRef = useRef({yaw: 0, pitch: 0.34, zoom: 1.0});

  useEffect(() => {
    chatFontRef.current = lontaraMacaFontFamily || null;
  }, [lontaraMacaFontFamily]);

  useEffect(() => {
    const nextFont = lontaraFontFamily || null;
    if (signFontRef.current !== nextFont) {
      signFontRef.current = nextFont;
      signLabelsDirtyRef.current = true;
      signLabelsForceRef.current = true;
    }
    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) {
          signLabelsDirtyRef.current = true;
          signLabelsForceRef.current = true;
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [lontaraFontFamily]);

  useEffect(() => {
    const next = signLabels || {};
    const sig = JSON.stringify(next);
    signLabelsRef.current = next;
    if (sig !== lastSignSigRef.current) {
      lastSignSigRef.current = sig;
      signLabelsDirtyRef.current = true;
    }
  }, [signLabels]);

  useEffect(() => {
    const prevLight = themeRef.current.isLight;
    themeRef.current = theme;
    if (prevLight !== theme.isLight) worldThemeChangedRef.current = true;
  }, [theme]);

  useEffect(() => {
    const prevLogo = contentRef.current.stationLogoUrl;
    contentRef.current = content;
    if (prevLogo !== content.stationLogoUrl) {
      if (logoTextureRef.current) {
        logoTextureRef.current.dispose();
        logoTextureRef.current = null;
      }
      if (content.stationLogoUrl) {
        const loader = new THREE.TextureLoader();
        loader.setCrossOrigin('anonymous');
        loader.load(content.stationLogoUrl, (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.magFilter = THREE.LinearFilter;
          tex.minFilter = THREE.LinearFilter;
          logoTextureRef.current = tex;
          playerRebuildNeededRef.current = true;
        });
      } else {
        playerRebuildNeededRef.current = true;
      }
    }
  }, [content]);

  useEffect(() => {
    activeRoomRef.current = activeRoom;
  }, [activeRoom]);
  useEffect(() => {
    anomalyPhaseRef.current = anomalyPhase;
  }, [anomalyPhase]);
  useEffect(() => {
    countdownRef.current = anomalyCountdownSec;
  }, [anomalyCountdownSec]);
  useEffect(() => {
    if (anomalySkinRef.current !== anomalySkin) {
      anomalySkinRef.current = anomalySkin;
      anomalyRebuildNeededRef.current = true;
    }
  }, [anomalySkin]);
  useEffect(() => {
    if (chatPopup && chatPopup.nonce !== lastChatPopupNonceRef.current) {
      lastChatPopupNonceRef.current = chatPopup.nonce;
      pendingChatPopupRef.current = chatPopup;
    }
  }, [chatPopup]);
  useEffect(() => {
    onlineUsersRef.current = onlineUsers;
  }, [onlineUsers]);
  useEffect(() => {
    registeredUsersRef.current = registeredUsers;
  }, [registeredUsers]);
  useEffect(() => {
    if (
      currentUidRef.current !== currentUserUid ||
      currentRoleRef.current !== currentUserRole ||
      currentGenderRef.current !== currentUserGender ||
      currentLabelRef.current !== currentUserLabel
    ) {
      currentUidRef.current = currentUserUid;
      currentRoleRef.current = currentUserRole;
      currentGenderRef.current = currentUserGender;
      currentLabelRef.current = currentUserLabel;
      playerRebuildNeededRef.current = true;
    }
  }, [currentUserUid, currentUserRole, currentUserGender, currentUserLabel]);

  useEffect(() => {
    if (madingCountRef.current !== madingCount) {
      madingCountRef.current = madingCount;
      madingDirtyRef.current = true;
    }
  }, [madingCount]);

  useEffect(() => {
    onSelectRoomRef.current = onSelectRoom;
    onNearEntityChangeRef.current = onNearEntityChange;
    onNearBoardChangeRef.current = onNearBoardChange;
    onOpenMadingRef.current = onOpenMading;
    onOpenLeaderboardRef.current = onOpenLeaderboard;
    onStepSoundRef.current = onStepSound;
    onPlayerMoveRef.current = onPlayerMove;
    onSelectOnlineUserRef.current = onSelectOnlineUser;
  }, [
    onSelectRoom,
    onNearEntityChange,
    onNearBoardChange,
    onOpenMading,
    onOpenLeaderboard,
    onStepSound,
    onPlayerMove,
    onSelectOnlineUser,
  ]);

  // Teleport player gracefully when jumping via room drawer / quick buttons
  useEffect(() => {
    if (!teleportTarget || teleportTarget.nonce === handledTeleportRef.current) return;
    handledTeleportRef.current = teleportTarget.nonce;
    const ps = playerStateRef.current;
    if (teleportTarget.room === 'anomaly') {
      ps.x = 0.2;
      ps.z = -1.6;
      ps.y = groundHeightAt(ps.x, ps.z);
    } else if (teleportTarget.room === 'home') {
      ps.x = 0;
      ps.z = -10.5;
      ps.y = groundHeightAt(ps.x, ps.z);
    } else if (teleportTarget.room === 'sumangeq') {
      ps.x = BALAI_CENTER_X;
      ps.z = BALAI_CENTER_Z + 2.35;
      ps.y = 0;
    } else {
      const z = WORLD_ZONES_3D.find((item) => item.id === teleportTarget.room);
      if (z) {
        ps.x = z.npcX * 0.88;
        ps.z = z.npcZ + 1.85;
        ps.y = groundHeightAt(ps.x, ps.z);
      }
    }
    ps.destX = null;
    ps.destZ = null;
    ps.yaw = Math.PI;
  }, [teleportTarget]);

  // Main Three.js PS1 rasterizer mount
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      // Detect software WebGL rasterizers early for cost-only guard
      const probe = document.createElement('canvas');
      const probeGl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!probeGl) {
        setWebglError('Browser tidak mendukung WebGL 3D. Aktifkan akselerasi grafis untuk melihat dunia 3D PS1.');
        return;
      }
      const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
      const gpuStr = dbg ? String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
      const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuStr);

      renderer = new THREE.WebGLRenderer({
        antialias: false,
        powerPreference: 'high-performance',
        alpha: false,
      });
      renderer.setPixelRatio(1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;
      if (!isSoftwareGl) {
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.BasicShadowMap;
      }
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.imageRendering = 'pixelated';
      renderer.domElement.style.touchAction = 'none';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const todState = createEmptyTimeOfDayState();
      computeSulawesiTimeState(todState);
      const sceneBgColor = new THREE.Color().copy(todState.fogColor);
      const sceneFog = new THREE.Fog(todState.fogColor.getHex(), todState.fogNear, todState.fogFar);
      scene.background = sceneBgColor;
      scene.fog = sceneFog;

      // PMREM environment for slightly glossy 1990s SGI plastic-like sheen & brass highlights
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;

      // Real-time South Sulawesi (WITA) lighting rig — updated automatically every few seconds
      const hemi = new THREE.HemisphereLight(todState.hemiSky, todState.hemiGround, todState.hemiIntensity);
      hemi.position.set(0, 32, 0);
      scene.add(hemi);

      const sunLight = new THREE.DirectionalLight(todState.keyColor, todState.keyIntensity);
      sunLight.position.copy(todState.keyPos);
      if (!isSoftwareGl) {
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.set(1024, 1024);
        sunLight.shadow.camera.near = 2;
        sunLight.shadow.camera.far = 92;
        sunLight.shadow.camera.left = -30;
        sunLight.shadow.camera.right = 30;
        sunLight.shadow.camera.top = 30;
        sunLight.shadow.camera.bottom = -30;
        sunLight.shadow.bias = -0.0006;
        sunLight.shadow.normalBias = 0.025;
      }
      scene.add(sunLight);

      const rimFill = new THREE.DirectionalLight(todState.rimColor, todState.rimIntensity);
      rimFill.position.set(-24, 15, 20);
      scene.add(rimFill);

      const applyTimeOfDay = () => {
        computeSulawesiTimeState(todState);
        sceneBgColor.copy(todState.fogColor);
        sceneFog.color.copy(todState.fogColor);
        sceneFog.near = todState.fogNear;
        sceneFog.far = todState.fogFar;
        hemi.color.copy(todState.hemiSky);
        hemi.groundColor.copy(todState.hemiGround);
        hemi.intensity = todState.hemiIntensity;
        sunLight.color.copy(todState.keyColor);
        sunLight.intensity = todState.keyIntensity;
        sunLight.position.copy(todState.keyPos);
        rimFill.color.copy(todState.rimColor);
        rimFill.intensity = todState.rimIntensity;
        world.updateTimeOfDay(todState);
      };

      // 3rd-person follow camera positioned behind the character looking ahead into the village
      const initW = Math.max(320, container.clientWidth);
      const initH = Math.max(240, container.clientHeight);
      const camera = new THREE.PerspectiveCamera(52, initW / initH, 0.3, 190);
      const initPs = playerStateRef.current;
      const initOrbit = cameraOrbitRef.current;
      const initDist = 6.8 * initOrbit.zoom;
      const initHoriz = Math.cos(initOrbit.pitch) * initDist;
      const initVert = Math.sin(initOrbit.pitch) * initDist;
      const camPosTarget = new THREE.Vector3(
        initPs.x + Math.sin(initOrbit.yaw) * initHoriz,
        Math.max(initPs.y + 1.35, initPs.y + 1.85 + initVert),
        initPs.z + Math.cos(initOrbit.yaw) * initHoriz,
      );
      const camLookTarget = new THREE.Vector3(
        initPs.x - Math.sin(initOrbit.yaw) * 1.4,
        initPs.y + 1.75,
        initPs.z - Math.cos(initOrbit.yaw) * 1.4,
      );
      const currentCamLook = camLookTarget.clone();
      camera.position.copy(camPosTarget);
      camera.lookAt(currentCamLook);

      // === AUTHENTIC MID-1990s PS1 LOW NATIVE RESOLUTION (320x240 / 240p) + ZERO AA ===
      const PS1_TARGET_H = 240;
      const calcLowRes = (w: number, h: number) => {
        const aspect = Math.max(0.65, Math.min(2.4, w / Math.max(1, h)));
        const rw = Math.max(320, Math.min(480, Math.round(PS1_TARGET_H * aspect)));
        const rh = Math.max(200, Math.min(320, Math.round(rw / aspect)));
        return {rw, rh};
      };
      let {rw, rh} = calcLowRes(initW, initH);
      let renderTarget = new THREE.WebGLRenderTarget(rw, rh, {
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        generateMipmaps: false,
        format: THREE.RGBAFormat,
        depthBuffer: true,
        stencilBuffer: false,
      });

      const postScene = new THREE.Scene();
      const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const postRes = new THREE.Vector2(rw, rh);
      const postMat = createPs1PostMaterial(renderTarget.texture, postRes, true);
      const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat);
      postScene.add(postQuad);

      const isTypingTarget = (el: Element | null) => {
        if (!el) return false;
        const tag = el.tagName;
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el as HTMLElement).isContentEditable;
      };
      let stableW = initW;
      let stableH = initH;
      const applyCanvasSize = (w: number, h: number) => {
        stableW = w;
        stableH = h;
        renderer.domElement.style.position = 'relative';
        renderer.domElement.style.top = '0';
        renderer.domElement.style.left = '0';
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        const next = calcLowRes(w, h);
        if (next.rw !== rw || next.rh !== rh) {
          rw = next.rw;
          rh = next.rh;
          renderTarget.setSize(rw, rh);
          postRes.set(rw, rh);
        }
      };
      const resize = () => {
        const w = Math.max(100, container.clientWidth);
        const h = Math.max(100, container.clientHeight);
        // Freeze 3D camera aspect & zoom while typing if a virtual keyboard shrinks height only
        if (isTypingTarget(document.activeElement) && Math.abs(w - stableW) < 12 && h < stableH) {
          renderer.domElement.style.position = 'absolute';
          renderer.domElement.style.top = '0';
          renderer.domElement.style.left = '0';
          renderer.domElement.style.width = `${stableW}px`;
          renderer.domElement.style.height = `${stableH}px`;
          return;
        }
        applyCanvasSize(w, h);
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(container);

      // Load initial logo texture if already set
      if (contentRef.current.stationLogoUrl && !logoTextureRef.current) {
        const loader = new THREE.TextureLoader();
        loader.setCrossOrigin('anonymous');
        loader.load(contentRef.current.stationLogoUrl, (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.magFilter = THREE.LinearFilter;
          tex.minFilter = THREE.LinearFilter;
          logoTextureRef.current = tex;
          playerRebuildNeededRef.current = true;
        });
      }

      // === BUILD BUGIS VILLAGE WORLD ===
      const world = buildBugisWorld({
        isLight: themeRef.current.isLight,
        usePs1Snap: true,
        madingCount: madingCountRef.current,
        receiveShadow: !isSoftwareGl,
        signLabels: signLabelsRef.current,
        signFontFamily: signFontRef.current,
      });
      scene.add(world.group);
      applyTimeOfDay();
      let todAccum = 0;

      // Click-to-walk subtle golden ground ripple marker
      const markerGeo = new THREE.RingGeometry(0.28, 0.45, 12);
      const markerMat = new THREE.MeshBasicMaterial({
        color: '#fde047',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      });
      const destMarker = new THREE.Mesh(markerGeo, markerMat);
      destMarker.rotation.x = -Math.PI / 2;
      destMarker.visible = false;
      scene.add(destMarker);

      // === BUILD PLAYER ===
      const buildPlayerRig = () => {
        const role = currentRoleRef.current;
        const gender = currentGenderRef.current;
        const uid = currentUidRef.current || 'guest_player';
        const label =
          currentLabelRef.current ||
          (role === 'atmin' ? 'ATMIN' : role === 'admin' ? 'ADMIN' : gender === 'female' ? 'KAMU (P)' : 'KAMU (L)');
        const rig = buildBugisCharacter({
          seed: uid,
          role,
          gender,
          label,
          isPlayer: true,
          stationLogoTexture: logoTextureRef.current,
          usePs1Snap: true,
        });
        rig.root.position.set(playerStateRef.current.x, playerStateRef.current.y, playerStateRef.current.z);
        rig.root.rotation.y = playerStateRef.current.yaw;
        rig.root.userData.isPlayer = true;
        return rig;
      };
      let playerRig = buildPlayerRig();
      scene.add(playerRig.root);

      // === BUILD 6 ROOM NPCs + ANOMALI-07 ===
      const npcActors: NpcActor[] = [];
      for (const z of WORLD_ZONES_3D) {
        const meta = NPC_META[z.id];
        const roomContent = contentRef.current.rooms[z.id];
        const rig = buildBugisCharacter({
          seed: meta.seed,
          role: 'user',
          gender: meta.gender,
          label: roomContent.npcName,
          roomAccent: z.accent,
          usePs1Snap: true,
        });
        const y0 = groundHeightAt(z.npcX, z.npcZ);
        rig.root.position.set(z.npcX, y0, z.npcZ);
        rig.root.userData.interactRoom = z.id;
        rig.root.traverse((obj) => {
          obj.userData.interactRoom = z.id;
        });
        scene.add(rig.root);
        npcActors.push({
          id: z.id,
          rig,
          x: z.npcX,
          z: z.npcZ,
          y: y0,
          yaw: 0,
          targetX: z.patrol[0].x,
          targetZ: z.patrol[0].z,
          walkPhase: Math.random() * Math.PI * 2,
          pauseTimer: 1.5 + Math.random() * 2,
          patrolIndex: 0,
          moving: false,
          accent: z.accent,
        });
      }

      const anomStart = ANOMALY_WAYPOINTS_3D[0];
      const buildAnomalyRig = () => {
        const rig = buildBugisCharacter({
          seed: 'anomaly_07',
          role: 'user',
          gender: 'male',
          isAnomaly: true,
          anomalySkin: anomalySkinRef.current,
          anomalyPhase: anomalyPhaseRef.current,
          label: `${contentRef.current.anomalyName} ${formatClock(countdownRef.current)}`,
          stationLogoTexture: logoTextureRef.current,
          usePs1Snap: true,
        });
        rig.root.traverse((obj) => {
          obj.userData.interactRoom = 'anomaly';
        });
        return rig;
      };
      const anomRig = buildAnomalyRig();
      anomRig.root.position.set(anomStart.x, groundHeightAt(anomStart.x, anomStart.z), anomStart.z);
      scene.add(anomRig.root);
      const anomalyActor: NpcActor = {
        id: 'anomaly',
        rig: anomRig,
        x: anomStart.x,
        z: anomStart.z,
        y: groundHeightAt(anomStart.x, anomStart.z),
        yaw: 0,
        targetX: ANOMALY_WAYPOINTS_3D[1].x,
        targetZ: ANOMALY_WAYPOINTS_3D[1].z,
        walkPhase: 0,
        pauseTimer: 1.2,
        patrolIndex: 1,
        moving: false,
        accent: '#0d9488',
      };
      npcActors.push(anomalyActor);

      // Remote online players & offline registered member NPCs maps
      const remoteRigs = new Map<string, RemoteRigEntry>();
      const memberNpcRigs = new Map<string, {sig: string; rig: BugisCharacterRig; x: number; z: number; yaw: number}>();

      // === INPUT HANDLING (keyboard, pointer orbit/click, wheel zoom) ===
      const keys = new Set<string>();
      const onKeyDown = (e: KeyboardEvent) => {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        const k = e.key.toLowerCase();
        if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'q', 'r'].includes(k)) {
          keys.add(k);
        }
        if ((k === 'e' || k === 'enter') && !activeRoomRef.current) {
          if (lastNearBoard) {
            e.preventDefault();
            if (lastNearBoard === 'mading') onOpenMadingRef.current?.();
            else onOpenLeaderboardRef.current?.();
          } else if (lastNearEntity) {
            e.preventDefault();
            onSelectRoomRef.current(lastNearEntity);
          }
        }
      };
      const onKeyUp = (e: KeyboardEvent) => {
        keys.delete(e.key.toLowerCase());
      };
      const onFocusIn = (e: FocusEvent) => {
        if (isTypingTarget(e.target as Element | null)) {
          keys.clear();
        }
      };
      const onFocusOut = () => {
        window.setTimeout(() => {
          if (!isTypingTarget(document.activeElement)) {
            resize();
          }
        }, 260);
      };
      const onWindowBlur = () => {
        keys.clear();
      };

      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();
      let isDragging = false;
      let dragMoved = false;
      let dragStartX = 0;
      let dragStartY = 0;
      let dragStartYaw = 0;
      let dragStartPitch = 0;

      const onPointerDown = (e: PointerEvent) => {
        if (e.button !== 0) return;
        isDragging = true;
        dragMoved = false;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        dragStartYaw = cameraOrbitRef.current.yaw;
        dragStartPitch = cameraOrbitRef.current.pitch;
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!isDragging) return;
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        if (Math.hypot(dx, dy) > 6) dragMoved = true;
        if (dragMoved) {
          cameraOrbitRef.current.yaw = dragStartYaw - dx * 0.0065;
          cameraOrbitRef.current.pitch = THREE.MathUtils.clamp(dragStartPitch + dy * 0.0045, 0.12, 0.96);
        }
      };
      const onPointerUp = (e: PointerEvent) => {
        if (!isDragging) return;
        const wasClick = !dragMoved;
        isDragging = false;
        if (!wasClick || activeRoomRef.current) return;

        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);

        // 1. Check NPCs & Anomaly first
        const charRoots = [
          ...npcActors.map((a) => a.rig.root),
          ...[...remoteRigs.values()].map((r) => r.rig.root),
          ...[...memberNpcRigs.values()].map((m) => m.rig.root),
        ];
        const charHits = raycaster.intersectObjects(charRoots, true);
        if (charHits.length > 0) {
          const hitObj = charHits[0].object;
          const roomHit = hitObj.userData.interactRoom as RoomId | undefined;
          const uidHit = hitObj.userData.userUid as string | undefined;
          if (uidHit) {
            onSelectOnlineUserRef.current?.(uidHit);
            return;
          }
          if (roomHit) {
            onSelectRoomRef.current(roomHit);
            return;
          }
        }

        // 2. Check interactive boards & zone structures
        const worldHits = raycaster.intersectObjects(world.interactables, false);
        if (worldHits.length > 0) {
          const d = worldHits[0].object.userData;
          if (d.interactBoard === 'mading') {
            onOpenMadingRef.current?.();
            return;
          }
          if (d.interactBoard === 'leaderboard') {
            onOpenLeaderboardRef.current?.();
            return;
          }
          if (d.interactRoom) {
            onSelectRoomRef.current(d.interactRoom as RoomId);
            return;
          }
        }

        // 3. Otherwise click-to-walk on grass / path / stairs / veranda deck!
        const walkHits = raycaster.intersectObjects(world.walkSurfaces, false);
        if (walkHits.length > 0) {
          const pt = walkHits[0].point;
          const ps = playerStateRef.current;
          ps.destX = THREE.MathUtils.clamp(pt.x, -16, 16);
          ps.destZ = THREE.MathUtils.clamp(pt.z, -13.4, 10.4);
          destMarker.position.set(ps.destX, groundHeightAt(ps.destX, ps.destZ) + 0.06, ps.destZ);
          destMarker.visible = true;
        }
      };

      const onWheel = (e: WheelEvent) => {
        if (activeRoomRef.current) return;
        cameraOrbitRef.current.zoom = THREE.MathUtils.clamp(
          cameraOrbitRef.current.zoom + e.deltaY * 0.0009,
          0.55,
          2.2,
        );
      };

      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('focusin', onFocusIn);
      window.addEventListener('focusout', onFocusOut);
      window.addEventListener('blur', onWindowBlur);
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('wheel', onWheel, {passive: true});

      // Handle WebGL context loss gracefully
      const onContextLost = (e: Event) => {
        e.preventDefault();
        setWebglError('Koneksi grafis 3D terputus sementara. Memulihkan tampilan...');
      };
      const onContextRestored = () => {
        setWebglError(null);
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

      // Animation state
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      let alive = true;
      let rafId = 0;
      let lastTime = performance.now();
      let elapsed = 0;
      let stepSoundAccum = 0;
      let presenceEmitAccum = 0;
      let lastNearEntity: RoomId | null = null;
      let lastNearBoard: 'mading' | 'leaderboard' | null = null;
      let syncCounter = 0;

      const syncUsers = () => {
        const selfUid = currentUidRef.current;
        const now = Date.now();
        const presenceByUid = new Map<string, PresenceEntry>();
        for (const p of onlineUsersRef.current) {
          if (p.uid && p.uid !== selfUid && isPresenceOnline(p, now)) {
            presenceByUid.set(p.uid, p);
          }
        }

        // Build unified online list driven by central /users DB (`isOnline` + `lastSeenAt`)
        // matching ChatDrawer so an online Atmin/user never disappears if /presence lags or is deleted!
        type OnlineTarget = {
          uid: string;
          displayName: string;
          role: UserRole;
          gender: UserGender;
          x: number;
          z: number;
          moving: boolean;
        };
        const onlineTargets: OnlineTarget[] = [];
        const activeOnline = new Set<string>();
        let fallbackSpotIdx = 0;

        for (const m of registeredUsersRef.current) {
          if (!m.uid || m.uid === selfUid) continue;
          if (!isUserDocOnline(m, now)) continue;
          activeOnline.add(m.uid);
          const p = presenceByUid.get(m.uid);
          let posX: number;
          let posZ: number;
          if (p) {
            const worldPos = toWorld3D(p.x, p.y);
            posX = worldPos.x;
            posZ = worldPos.z;
          } else if (m.role === 'atmin') {
            // Keep online Atmin visibly greeting the village on the Rumah Panggung front veranda
            posX = 2.35;
            posZ = -10.35;
          } else {
            const sp = MEMBER_SPOTS[fallbackSpotIdx % MEMBER_SPOTS.length];
            fallbackSpotIdx++;
            posX = sp.x;
            posZ = sp.z;
          }
          const gender: UserGender =
            p?.gender === 'female' || p?.gender === 'male'
              ? p.gender
              : m.gender === 'female' || m.gender === 'male'
                ? m.gender
                : pickFallbackGender(m.uid);
          onlineTargets.push({
            uid: m.uid,
            displayName: m.displayName || p?.displayName || 'Kontributor',
            role: m.role,
            gender,
            x: posX,
            z: posZ,
            moving: Boolean(p?.moving),
          });
        }

        // Also include fresh /presence entries whose /users doc hasn't arrived yet
        for (const p of presenceByUid.values()) {
          if (activeOnline.has(p.uid)) continue;
          activeOnline.add(p.uid);
          const worldPos = toWorld3D(p.x, p.y);
          const gender: UserGender =
            p.gender === 'female' ? 'female' : p.gender === 'male' ? 'male' : pickFallbackGender(p.uid);
          onlineTargets.push({
            uid: p.uid,
            displayName: p.displayName,
            role: p.role,
            gender,
            x: worldPos.x,
            z: worldPos.z,
            moving: Boolean(p.moving),
          });
        }

        for (const u of onlineTargets) {
          const sig = `${u.role}|${u.gender}|${u.displayName}`;
          const existing = remoteRigs.get(u.uid);
          if (!existing || existing.sig !== sig) {
            if (existing) disposeBugisCharacter(existing.rig);
            const rig = buildBugisCharacter({
              seed: u.uid,
              role: u.role,
              gender: u.gender,
              label: u.displayName,
              isRemoteUser: true,
              stationLogoTexture: logoTextureRef.current,
              usePs1Snap: true,
            });
            rig.root.traverse((obj) => {
              obj.userData.userUid = u.uid;
            });
            const y0 = groundHeightAt(u.x, u.z);
            rig.root.position.set(u.x, y0, u.z);
            scene.add(rig.root);
            remoteRigs.set(u.uid, {
              sig,
              rig,
              x: u.x,
              z: u.z,
              targetX: u.x,
              targetZ: u.z,
              yaw: 0,
              walkPhase: 0,
              moving: u.moving,
              lastSeenMs: now,
            });
          } else {
            existing.targetX = u.x;
            existing.targetZ = u.z;
            existing.moving = u.moving;
            existing.lastSeenMs = now;
          }
        }
        // Clean up remote rigs for users who are no longer online
        for (const [uid, entry] of remoteRigs.entries()) {
          if (!activeOnline.has(uid)) {
            disposeBugisCharacter(entry.rig);
            remoteRigs.delete(uid);
          }
        }

        // Render offline registered community members peacefully around the village (capped at 10)
        const offlineMembers = registeredUsersRef.current
          .filter((m) => m.uid && m.uid !== selfUid && !activeOnline.has(m.uid))
          .slice(0, MEMBER_SPOTS.length);
        const keepMembers = new Set<string>();
        offlineMembers.forEach((m, idx) => {
          keepMembers.add(m.uid);
          const spot = MEMBER_SPOTS[idx];
          const gender: UserGender =
            m.gender === 'female' ? 'female' : m.gender === 'male' ? 'male' : pickFallbackGender(m.uid);
          const sig = `${m.role}|${gender}|${m.displayName}|${idx}`;
          const prev = memberNpcRigs.get(m.uid);
          if (!prev || prev.sig !== sig) {
            if (prev) disposeBugisCharacter(prev.rig);
            const rig = buildBugisCharacter({
              seed: m.uid,
              role: m.role,
              gender,
              label: m.displayName,
              isMemberNpc: true,
              stationLogoTexture: logoTextureRef.current,
              usePs1Snap: true,
            });
            rig.root.traverse((obj) => {
              obj.userData.userUid = m.uid;
            });
            rig.root.position.set(spot.x, groundHeightAt(spot.x, spot.z), spot.z);
            rig.root.rotation.y = spot.yaw;
            scene.add(rig.root);
            memberNpcRigs.set(m.uid, {sig, rig, x: spot.x, z: spot.z, yaw: spot.yaw});
          }
        });
        for (const [uid, entry] of memberNpcRigs.entries()) {
          if (!keepMembers.has(uid)) {
            disposeBugisCharacter(entry.rig);
            memberNpcRigs.delete(uid);
          }
        }
      };

      // Cost-only pacing helper for software GL so screenshots never starve the main thread
      const afterDraw = (cb: () => void) => {
        if (!isSoftwareGl) {
          rafId = requestAnimationFrame(cb);
          return;
        }
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (!alive) {
              if (fence) gl.deleteSync(fence);
              return;
            }
            const status = fence ? gl.getSyncParameter(fence, gl.SYNC_STATUS) : gl.SIGNALED;
            if (status === gl.SIGNALED) {
              if (fence) gl.deleteSync(fence);
              window.setTimeout(cb, 75);
            } else {
              window.setTimeout(poll, 16);
            }
          };
          window.setTimeout(poll, 16);
        } else {
          window.setTimeout(cb, 85);
        }
      };

      const tick = () => {
        if (!alive) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        elapsed += dt;

        // Rebuild player rig cleanly if role / gender / logo changed
        if (playerRebuildNeededRef.current) {
          playerRebuildNeededRef.current = false;
          disposeBugisCharacter(playerRig);
          playerRig = buildPlayerRig();
          scene.add(playerRig.root);
        }
        // Rebuild anomaly rig cleanly when Atmin switches animal skin (preserving active chat popup!)
        if (anomalyRebuildNeededRef.current) {
          anomalyRebuildNeededRef.current = false;
          const prevChatText = anomalyActor.rig.chatLastText;
          const prevChatRem = anomalyActor.rig.chatExpiresAtMs
            ? anomalyActor.rig.chatExpiresAtMs - performance.now()
            : 0;
          disposeBugisCharacter(anomalyActor.rig);
          const nextAnomRig = buildAnomalyRig();
          nextAnomRig.root.position.set(anomalyActor.x, anomalyActor.y, anomalyActor.z);
          nextAnomRig.root.rotation.y = anomalyActor.yaw;
          anomalyActor.rig = nextAnomRig;
          scene.add(nextAnomRig.root);
          if (prevChatText && prevChatRem > 250) {
            const isLightNow = themeRef.current.isLight;
            showBugisChatPopup(
              nextAnomRig,
              prevChatText,
              isLightNow ? '#7c5c3e' : '#38bdf8',
              isLightNow ? '#eefaff' : '#16354d',
              isLightNow ? '#103247' : '#eefaff',
              prevChatRem,
              chatFontRef.current,
            );
          }
        }
        // Dispatch temporary glossy 3D speech-bubble popup (3s short / 5s long) above matching character
        if (pendingChatPopupRef.current) {
          const pop = pendingChatPopupRef.current;
          pendingChatPopupRef.current = null;
          const isLightNow = themeRef.current.isLight;
          const bCol = isLightNow ? '#7c5c3e' : '#38bdf8';
          const bgCol = isLightNow ? '#eefaff' : '#16354d';
          const txCol = isLightNow ? '#103247' : '#eefaff';
          const cFont = chatFontRef.current;
          if (pop.uid === currentUidRef.current || (!currentUidRef.current && pop.uid === 'guest_player')) {
            showBugisChatPopup(playerRig, pop.text, bCol, bgCol, txCol, undefined, cFont);
          } else {
            const remote = remoteRigs.get(pop.uid);
            const member = memberNpcRigs.get(pop.uid);
            if (remote) showBugisChatPopup(remote.rig, pop.text, bCol, bgCol, txCol, undefined, cFont);
            else if (member) showBugisChatPopup(member.rig, pop.text, bCol, bgCol, txCol, undefined, cFont);
            else if (pop.uid === 'anomaly') showBugisChatPopup(anomalyActor.rig, pop.text, bCol, bgCol, txCol, undefined, cFont);
          }
        }
        todAccum += dt;
        if (todAccum >= 5.0 || worldThemeChangedRef.current) {
          todAccum = 0;
          worldThemeChangedRef.current = false;
          applyTimeOfDay();
        }
        if (madingDirtyRef.current) {
          madingDirtyRef.current = false;
          world.refreshMadingTexture(madingCountRef.current);
        }
        if (signLabelsDirtyRef.current) {
          const forceSign = signLabelsForceRef.current;
          signLabelsDirtyRef.current = false;
          signLabelsForceRef.current = false;
          world.updateSignLabels(signLabelsRef.current, signFontRef.current, forceSign);
        }
        postMat.uniforms.uScanlines.value = themeRef.current.scanlines ? 1.0 : 0.0;

        // Keyboard 360-degree camera yaw orbit around the character
        if (!activeRoomRef.current) {
          if (keys.has('q')) cameraOrbitRef.current.yaw -= dt * 1.6;
          if (keys.has('r')) cameraOrbitRef.current.yaw += dt * 1.6;
        }

        // === PLAYER MOVEMENT ===
        const ps = playerStateRef.current;
        const speed = 5.6;
        let moveX = 0;
        let moveZ = 0;

        if (!activeRoomRef.current) {
          const vi = virtualInputRef.current;
          let ix = 0;
          let iz = 0;
          if (keys.has('arrowleft') || keys.has('a') || vi.left) ix -= 1;
          if (keys.has('arrowright') || keys.has('d') || vi.right) ix += 1;
          if (keys.has('arrowup') || keys.has('w') || vi.up) iz -= 1;
          if (keys.has('arrowdown') || keys.has('s') || vi.down) iz += 1;

          if (ix !== 0 || iz !== 0) {
            // Cancel click-to-walk on manual input
            ps.destX = null;
            ps.destZ = null;
            destMarker.visible = false;
            const len = Math.hypot(ix, iz);
            ix /= len;
            iz /= len;
            // Camera-relative movement direction!
            const sinY = Math.sin(cameraOrbitRef.current.yaw);
            const cosY = Math.cos(cameraOrbitRef.current.yaw);
            moveX = ix * cosY + iz * sinY;
            moveZ = -ix * sinY + iz * cosY;
          } else if (ps.destX !== null && ps.destZ !== null) {
            const dx = ps.destX - ps.x;
            const dz = ps.destZ - ps.z;
            const d = Math.hypot(dx, dz);
            if (d < 0.35) {
              ps.destX = null;
              ps.destZ = null;
              destMarker.visible = false;
            } else {
              moveX = dx / d;
              moveZ = dz / d;
            }
          }
        }

        const isMoving = Math.abs(moveX) > 0.01 || Math.abs(moveZ) > 0.01;
        ps.moving = isMoving;
        if (isMoving) {
          const nx = ps.x + moveX * speed * dt;
          const nz = ps.z + moveZ * speed * dt;
          if (isWorldWalkable(nx, ps.z, ps.y)) ps.x = nx;
          if (isWorldWalkable(ps.x, nz, ps.y)) ps.z = nz;
          ps.y = groundHeightAt(ps.x, ps.z);

          const targetYaw = Math.atan2(moveX, moveZ);
          let diff = targetYaw - ps.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          ps.yaw += diff * Math.min(1, dt * 14);
          ps.walkPhase += dt * 12.5;

          stepSoundAccum += dt;
          if (stepSoundAccum > 0.3) {
            stepSoundAccum = 0;
            onStepSoundRef.current();
          }
        } else {
          ps.y = groundHeightAt(ps.x, ps.z);
        }

        playerRig.root.position.set(ps.x, ps.y, ps.z);
        playerRig.root.rotation.y = ps.yaw;
        updateBugisCharacterAnim(playerRig, dt, isMoving, elapsed, {
          walkPhase: ps.walkPhase,
          showLabel: true,
          prefersReduced,
        });

        if (destMarker.visible && !prefersReduced) {
          const pulse = 1 + Math.sin(elapsed * 7) * 0.14;
          destMarker.scale.set(pulse, pulse, 1);
        }

        // Emit legacy 2D presence coordinates smoothly so Firestore presence remains cross-compatible
        presenceEmitAccum += dt;
        if (presenceEmitAccum >= 0.45 || (!isMoving && presenceEmitAccum >= 0.25)) {
          presenceEmitAccum = 0;
          const l2 = toLegacy2D(ps.x, ps.z);
          onPlayerMoveRef.current?.({
            x: l2.x,
            y: l2.y,
            dir: yawToDirection(ps.yaw),
            moving: isMoving,
          });
        }

        // === NPC PATROL & PROXIMITY DETECTION ===
        const npcSpeedMult = Math.max(0.2, Math.min(2.5, themeRef.current.npcSpeed || 1));
        let nearestEntity: RoomId | null = null;
        let nearestDist = 3.15;

        for (const actor of npcActors) {
          const isAnom = actor.id === 'anomaly';
          if (actor.pauseTimer > 0) {
            actor.pauseTimer -= dt;
            actor.moving = false;
          } else {
            const dx = actor.targetX - actor.x;
            const dz = actor.targetZ - actor.z;
            const d = Math.hypot(dx, dz);
            if (d < 0.28) {
              actor.moving = false;
              actor.pauseTimer = isAnom ? 1.5 + Math.random() * 2.0 : 2.2 + Math.random() * 3.0;
              if (isAnom) {
                actor.patrolIndex = (actor.patrolIndex + 1 + Math.floor(Math.random() * 3)) % ANOMALY_WAYPOINTS_3D.length;
                actor.targetX = ANOMALY_WAYPOINTS_3D[actor.patrolIndex].x;
                actor.targetZ = ANOMALY_WAYPOINTS_3D[actor.patrolIndex].z;
              } else {
                const zone = WORLD_ZONES_3D.find((item) => item.id === actor.id);
                if (zone && zone.patrol.length > 0) {
                  actor.patrolIndex = (actor.patrolIndex + 1) % zone.patrol.length;
                  actor.targetX = zone.patrol[actor.patrolIndex].x;
                  actor.targetZ = zone.patrol[actor.patrolIndex].z;
                }
              }
            } else {
              const spd = (isAnom ? 2.05 : 1.35) * npcSpeedMult;
              const nextX = actor.x + (dx / d) * spd * dt;
              const nextZ = actor.z + (dz / d) * spd * dt;
              if (isAnom) {
                const canStep = isWorldWalkable(nextX, nextZ, 0, 0.55);
                if (canStep) {
                  actor.x = nextX;
                  actor.z = nextZ;
                } else {
                  // Gently pick next safe courtyard waypoint instead of clipping through balai-balai/tree
                  actor.patrolIndex = (actor.patrolIndex + 1) % ANOMALY_WAYPOINTS_3D.length;
                  actor.targetX = ANOMALY_WAYPOINTS_3D[actor.patrolIndex].x;
                  actor.targetZ = ANOMALY_WAYPOINTS_3D[actor.patrolIndex].z;
                  actor.pauseTimer = 0.25;
                }
                actor.y = 0; // Keep Anomaly smoothly grounded on the courtyard plane
              } else {
                actor.x = nextX;
                actor.z = nextZ;
                actor.y = groundHeightAt(actor.x, actor.z);
              }
              const targetYaw = Math.atan2(dx, dz);
              let diff = targetYaw - actor.yaw;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              actor.yaw += diff * Math.min(1, dt * 8.5);
              actor.moving = true;
              actor.walkPhase += dt * 7.8 * npcSpeedMult;
            }
          }

          actor.rig.root.position.set(actor.x, actor.y, actor.z);
          actor.rig.root.rotation.y = actor.yaw;

          const pDist = Math.hypot(actor.x - ps.x, actor.z - ps.z) + Math.abs(actor.y - ps.y) * 0.6;
          if (pDist < nearestDist) {
            nearestDist = pDist;
            nearestEntity = actor.id;
          }

          if (isAnom) {
            const isAsking = anomalyPhaseRef.current === 'asking';
            const labelTxt = isAsking
              ? `${contentRef.current.anomalyName} [!]`
              : anomalyPhaseRef.current === 'calm'
                ? `${contentRef.current.anomalyName} ✓`
                : `${contentRef.current.anomalyName} ${formatClock(countdownRef.current)}`;
            updateBugisCharacterLabel(
              actor.rig,
              labelTxt,
              isAsking ? '#9a3412' : '#0f5e61',
              isAsking ? 'rgba(255, 247, 237, 0.95)' : 'rgba(232, 250, 255, 0.94)',
              isAsking ? '#d97706' : '#0d9488',
            );
          } else if (actor.id !== 'anomaly') {
            const npcLabel = contentRef.current.rooms[actor.id]?.npcName;
            if (npcLabel) {
              updateBugisCharacterLabel(
                actor.rig,
                npcLabel,
                '#0c3b54',
                'rgba(238, 250, 255, 0.92)',
                actor.accent,
              );
            }
          }

          updateBugisCharacterAnim(actor.rig, dt, actor.moving, elapsed, {
            walkPhase: actor.walkPhase,
            isAnomaly: isAnom,
            anomalyPhase: anomalyPhaseRef.current,
            glitchIntensity: themeRef.current.glitchIntensity,
            highlight: pDist < 3.15,
            showLabel: isAnom || pDist < 4.5,
            prefersReduced,
          });
        }

        // Check proximity to freestanding Mading & Leaderboard boards
        let nearBoard: 'mading' | 'leaderboard' | null = null;
        if (Math.hypot(ps.x - MADING_BOARD_POS.x, ps.z - MADING_BOARD_POS.z) < 2.9 && ps.y < 1.0) {
          nearBoard = 'mading';
        } else if (Math.hypot(ps.x - LEADERBOARD_BOARD_POS.x, ps.z - LEADERBOARD_BOARD_POS.z) < 2.9 && ps.y < 1.0) {
          nearBoard = 'leaderboard';
        }

        if (nearestEntity !== lastNearEntity) {
          lastNearEntity = nearestEntity;
          onNearEntityChangeRef.current(nearestEntity);
        }
        if (nearBoard !== lastNearBoard) {
          lastNearBoard = nearBoard;
          onNearBoardChangeRef.current?.(nearBoard);
        }

        // Periodically sync remote online users & member NPCs
        syncCounter += dt;
        if (syncCounter > 0.35) {
          syncCounter = 0;
          syncUsers();
        }

        // Smoothly interpolate remote online players
        for (const r of remoteRigs.values()) {
          const dx = r.targetX - r.x;
          const dz = r.targetZ - r.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.08) {
            r.x = THREE.MathUtils.damp(r.x, r.targetX, 6, dt);
            r.z = THREE.MathUtils.damp(r.z, r.targetZ, 6, dt);
            r.yaw = Math.atan2(dx, dz);
            r.moving = true;
            r.walkPhase += dt * 10;
          } else {
            r.moving = false;
          }
          r.rig.root.position.set(r.x, groundHeightAt(r.x, r.z), r.z);
          r.rig.root.rotation.y = r.yaw;
          updateBugisCharacterAnim(r.rig, dt, r.moving, elapsed, {
            walkPhase: r.walkPhase,
            showLabel: true,
            prefersReduced,
          });
        }
        // Subtle idle animation for offline village members
        for (const m of memberNpcRigs.values()) {
          updateBugisCharacterAnim(m.rig, dt, false, elapsed, {
            walkPhase: 0,
            showLabel: Math.hypot(m.x - ps.x, m.z - ps.z) < 4.5,
            prefersReduced,
          });
        }

        // Update animated world (clouds, canopy sway, lanterns, pollen motes)
        world.update(elapsed, dt, {prefersReduced});

        // === 3RD-PERSON FOLLOW CAMERA (trails behind character, 360° orbit & vertical pitch) ===
        if (!isDragging && isMoving && ps.destX !== null && ps.destZ !== null) {
          // Gently swing behind the character during click-to-walk navigation
          const behindYaw = ps.yaw + Math.PI;
          let yawDiff = behindYaw - cameraOrbitRef.current.yaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          cameraOrbitRef.current.yaw += yawDiff * Math.min(1, dt * 1.35);
        }
        const dist = 6.8 * cameraOrbitRef.current.zoom;
        const pitch = cameraOrbitRef.current.pitch;
        const oy = cameraOrbitRef.current.yaw;
        const horizDist = Math.cos(pitch) * dist;
        const vertOffset = Math.sin(pitch) * dist;
        const focusX = ps.x;
        const focusY = ps.y + 1.85;
        const focusZ = ps.z;
        const desiredCamX = focusX + Math.sin(oy) * horizDist;
        const desiredCamZ = focusZ + Math.cos(oy) * horizDist;
        const terrainAtCam = groundHeightAt(desiredCamX, desiredCamZ);
        camPosTarget.set(
          desiredCamX,
          Math.max(terrainAtCam + 1.25, ps.y + 1.35, focusY + vertOffset),
          desiredCamZ,
        );
        camLookTarget.set(
          focusX - Math.sin(oy) * 1.4,
          ps.y + 1.75,
          focusZ - Math.cos(oy) * 1.4,
        );
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camPosTarget.x, 7.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camPosTarget.y, 7.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camPosTarget.z, 7.5, dt);
        currentCamLook.x = THREE.MathUtils.damp(currentCamLook.x, camLookTarget.x, 9.0, dt);
        currentCamLook.y = THREE.MathUtils.damp(currentCamLook.y, camLookTarget.y, 9.0, dt);
        currentCamLook.z = THREE.MathUtils.damp(currentCamLook.z, camLookTarget.z, 9.0, dt);
        camera.lookAt(currentCamLook);

        // === TWO-PASS PS1 RASTERIZATION + CRT TUBE PHOSPHOR GLOW ===
        postMat.uniforms.uTime.value = prefersReduced ? 0 : elapsed;
        renderer.setRenderTarget(renderTarget);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        renderer.render(postScene, postCam);

        afterDraw(tick);
      };

      // First immediate draw + sync
      syncUsers();
      tick();

      return () => {
        alive = false;
        cancelAnimationFrame(rafId);
        ro.disconnect();
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('focusin', onFocusIn);
        window.removeEventListener('focusout', onFocusOut);
        window.removeEventListener('blur', onWindowBlur);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('wheel', onWheel);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

        disposeBugisCharacter(playerRig);
        npcActors.forEach((a) => disposeBugisCharacter(a.rig));
        remoteRigs.forEach((r) => disposeBugisCharacter(r.rig));
        memberNpcRigs.forEach((m) => disposeBugisCharacter(m.rig));
        world.dispose();
        markerGeo.dispose();
        markerMat.dispose();
        postQuad.geometry.dispose();
        postMat.dispose();
        renderTarget.dispose();
        envTex.dispose();
        pmrem.dispose();
        renderer.dispose();
        if (renderer.domElement.parentElement === container) {
          container.removeChild(renderer.domElement);
        }
      };
    } catch (err) {
      setWebglError(`Gagal memulai dunia 3D PS1: ${err instanceof Error ? err.message : String(err)}`);
    }
  }, []);

  if (webglError) {
    return (
      <div
        className="flex h-full w-full items-center justify-center p-6 text-center text-xs"
        style={{backgroundColor: theme.bg, color: theme.text}}
      >
        <div
          className="max-w-sm space-y-2 rounded p-4"
          style={{backgroundColor: theme.panel, border: `1px solid ${theme.border}`}}
        >
          <p className="font-bold" style={{color: theme.accent}}>
            Mode 3D Tidak Tersedia
          </p>
          <p style={{color: theme.muted}}>{webglError}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative h-full w-full overflow-hidden select-none"
      style={{backgroundColor: '#040406'}}
    >
      <div ref={mountRef} className="h-full w-full cursor-pointer" />
      {/* Subtle CRT glass tube rim darkening harmonizing with the shader's barrel curve & bezel */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          boxShadow:
            'inset 0 0 68px rgba(2, 2, 6, 0.62), inset 0 0 24px rgba(255, 200, 140, 0.08)',
          background:
            'radial-gradient(ellipse at 50% 42%, rgba(255, 255, 255, 0.03) 0%, rgba(255, 255, 255, 0) 62%, rgba(4, 4, 8, 0.24) 100%)',
        }}
        aria-hidden="true"
      />
      <div className="pointer-events-none sr-only">
        Dunia 3D rasterized gaya PS1 Kampung Bugis saat sore hari dengan kamera interaktif yang dapat diputar, pencahayaan volumetrik dramatis, bayangan panggang, dan dithering 16-bit.
      </div>
    </div>
  );
};
