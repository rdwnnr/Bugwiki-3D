import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Anchor,
  Award,
  Ban,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Compass,
  Gift,
  HelpCircle,
  ImagePlus,
  Info,
  Languages,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Music,
  Palette,
  Send,
  ShieldCheck,
  Ship,
  Trophy,
  User as UserIcon,
  Users,
  VolumeX,
} from 'lucide-react';
import {onAuthStateChanged, signInWithPopup, signOut, type User as FirebaseUser} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {AboutModal} from './components/AboutModal';
import {AdminReportDashboard} from './components/AdminReportDashboard';
import {ChatDrawer, buildChatThreadId, getSortedParticipants} from './components/ChatDrawer';
import {CustomizerPanel} from './components/CustomizerPanel';
import {EditableText, EditableTextProvider} from './components/EditableTextContext';
import {EditableTitle} from './components/EditableTitle';
import {GlossaryModal} from './components/GlossaryModal';
import {LeaderboardModal} from './components/LeaderboardModal';
import {MadingModal} from './components/MadingModal';
import {NewUserTutorialModal} from './components/NewUserTutorialModal';
import {PromoRewardModal} from './components/PromoRewardModal';
import {RewardsAdminDrawer, type RewardsTab} from './components/RewardsAdminDrawer';
import {RoomDrawer} from './components/RoomDrawer';
import {StationCanvas, type VirtualInput} from './components/StationCanvas';
import type {SignboardKey} from './three/bugisWorld';
import {UiSuggestionsModal} from './components/UiSuggestionsModal';
import {UsersProfileModal} from './components/UsersProfileModal';
import {
  ANOMALY_SKIN_OPTIONS,
  DEFAULT_CONTENT,
  DEFAULT_THEME,
  LANGUAGES,
  PALETTE_PRESETS,
  TARGET_LANG_OPTIONS,
  TRANSLATION_GROUP_OPTIONS,
  getFallbackMessages,
  normalizeAnomalySkin,
  normalizeTargetLangCode,
  normalizeTranslationGroup,
} from './data/presets';
import {getButtonLabel} from './data/buttonLabels';
import {
  ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './firebase';
import type {
  AnomalyPhase,
  AnomalySkin,
  CampaignPeriod,
  ChatMessage,
  ChatPopupEvent,
  ChatThread,
  CustomContent,
  CustomizerTab,
  Direction,
  EventReport,
  LanguageOption,
  LanguageStats,
  LocalDraftMeta,
  LontaraFontConfig,
  MadingCategory,
  MadingPost,
  PresenceEntry,
  RoomId,
  StudioSnapshot,
  SubmissionChannel,
  SubmissionRecord,
  SubmissionSyncInfo,
  TargetLangCode,
  ThemeConfig,
  TranslationGroupId,
  TranslationMessage,
  UiSuggestionCategory,
  UiSuggestionStatus,
  UiTitleKey,
  UiTitles,
  UiTranslationSuggestion,
  UserGender,
  UserProfile,
  UserRole,
} from './types';
import {playSfx} from './utils/audio';
import {buildCssSnippet, buildStandaloneHtml, downloadTextFile} from './utils/export';
import {
  applyCustomLontaraFont,
  applyCustomLontaraMacaFont,
  isValidLontaraFontConfig,
} from './utils/font';
import {startDreamcoreMusic, stopDreamcoreMusic} from './utils/music';
import {
  ANOMALY_DAILY_BONUS_LIMIT,
  DEFAULT_PRIZE_VALUE_IDR,
  DEFAULT_TARGET_POINTS,
  calculateSuggestedPoints,
  formatIdr,
  getLocalDayStartMs,
  sanitizeId,
} from './utils/points';
import {
  hydrateThemeFromRemote,
  serializeGlobalTheme,
  toGlobalThemePayload,
} from './utils/theme';
import {
  ONLINE_TTL_MS,
  REFERRAL_BONUS_POINTS,
  REFERRAL_TARGET_TRANSLATIONS,
  buildTranslateWikiUrl,
  computeGlossaryStats,
  formatFriendlyFirestoreError,
  getStaticReferralCode,
  getUniqueUserColor,
  isPresenceOnline,
  isUserDocOnline,
  normalizeRole,
  normalizeTranslationText,
} from './utils/userUtils';

const STORAGE_KEY_STUDIO = 'orbitwiki_bugis_studio_v1';
const STORAGE_KEY_LANG = 'orbitwiki_bugis_lang_v1';
const STORAGE_KEY_DRAFTS = 'orbitwiki_bugis_drafts_v1';
const STORAGE_KEY_DRAFT_META = 'orbitwiki_bugis_draft_meta_v1';
const STORAGE_KEY_GENDER = 'orbitwiki_bugis_gender_v1';
const SESSION_KEY_PROMO = 'orbitwiki_promo_seen_v1';
const REVISION_BONUS_POINTS = 3;

const ALLOWED_UI_TITLE_KEYS: UiTitleKey[] = [
  'navTranslate',
  'navRewards',
  'navLanguages',
  'navAdmin',
  'promoBadge',
  'rewardsDrawerTitle',
  'ctaStart',
  'promoCta',
  'anomalyName',
  'room_home',
  'room_mediawiki',
  'room_languages',
  'room_stats',
  'room_guide',
  'room_sumangeq',
];

function sanitizeUiTitles(raw: unknown): UiTitles {
  const out: UiTitles = {};
  if (!raw || typeof raw !== 'object') return out;
  const src = raw as Record<string, unknown>;
  for (const key of ALLOWED_UI_TITLE_KEYS) {
    const val = src[key];
    if (typeof val === 'string') {
      const trimmed = val.trim().slice(0, 60);
      if (trimmed) out[key] = trimmed;
    }
  }
  return out;
}

const FALLBACK_CAMPAIGN: CampaignPeriod = {
  id: 'periode-aktif',
  title: 'Periode Perdana',
  prizeName: 'Hadiah Bugwiki 3D',
  prizeValueIdr: DEFAULT_PRIZE_VALUE_IDR,
  targetPoints: DEFAULT_TARGET_POINTS,
  periodStart: '',
  periodEnd: '',
  description:
    'Kumpulkan 2.211 poin dari terjemahan MediaWiki yang disetujui admin untuk mendapatkan 1 hadiah senilai Rp150.000.',
  imageUrl: '',
  isActive: true,
};

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function loadInitialStudio(): StudioSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STUDIO);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StudioSnapshot>;
      if (parsed.theme && parsed.content) {
        const savedRooms = parsed.content.rooms || ({} as Partial<CustomContent['rooms']>);
        return {
          theme: {...DEFAULT_THEME, ...parsed.theme},
          content: {
            ...DEFAULT_CONTENT,
            ...parsed.content,
            rooms: {
              home: {...DEFAULT_CONTENT.rooms.home, ...(savedRooms.home || {})},
              mediawiki: {...DEFAULT_CONTENT.rooms.mediawiki, ...(savedRooms.mediawiki || {})},
              languages: {...DEFAULT_CONTENT.rooms.languages, ...(savedRooms.languages || {})},
              stats: {...DEFAULT_CONTENT.rooms.stats, ...(savedRooms.stats || {})},
              guide: {...DEFAULT_CONTENT.rooms.guide, ...(savedRooms.guide || {})},
              sumangeq: {...DEFAULT_CONTENT.rooms.sumangeq, ...(savedRooms.sumangeq || {})},
            },
          },
          customCss: typeof parsed.customCss === 'string' ? parsed.customCss : '',
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {theme: DEFAULT_THEME, content: DEFAULT_CONTENT, customCss: ''};
}

function loadInitialLang(): string {
  // Aplikasi ini eksklusif untuk Bahasa Bugis (bug); bahasa lain diarahkan langsung ke translatewiki.net
  return 'bug';
}

function loadInitialDrafts(): Record<string, Record<string, string>> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DRAFTS);
    if (raw) return JSON.parse(raw) as Record<string, Record<string, string>>;
  } catch {
    // ignore
  }
  return {};
}

function loadInitialDraftMeta(): Record<string, Record<string, LocalDraftMeta>> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DRAFT_META);
    if (raw) return JSON.parse(raw) as Record<string, Record<string, LocalDraftMeta>>;
  } catch {
    // ignore
  }
  return {};
}

function tsToMs(val: unknown): number {
  if (val && typeof (val as {toMillis?: () => number}).toMillis === 'function') {
    return (val as {toMillis: () => number}).toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return 0;
}

function mapUserDoc(uidFallback: string, d: Record<string, unknown>): UserProfile {
  const uid = String(d.uid || uidFallback);
  return {
    uid,
    displayName: String(d.displayName || 'Kontributor'),
    photoUrl: String(d.photoUrl || ''),
    role: normalizeRole(d.role),
    approvedPoints: Number(d.approvedPoints) || 0,
    approvedCount: Number(d.approvedCount) || 0,
    dialect: typeof d.dialect === 'string' ? d.dialect : '',
    translatewikiId: typeof d.translatewikiId === 'string' ? d.translatewikiId : '',
    referralCode:
      typeof d.referralCode === 'string' && d.referralCode.trim()
        ? d.referralCode.trim().toUpperCase()
        : getStaticReferralCode(uid),
    referredByCode: typeof d.referredByCode === 'string' ? d.referredByCode : '',
    referredByUid: typeof d.referredByUid === 'string' ? d.referredByUid : '',
    referralRewarded: Boolean(d.referralRewarded),
    isOnline: Boolean(d.isOnline),
    lastSeenAtMs: tsToMs(d.lastSeenAt),
    isBlocked: Boolean(d.isBlocked),
    gender: d.gender === 'female' ? 'female' : d.gender === 'male' ? 'male' : undefined,
  };
}

export default function App() {
  const initialStudio = useMemo(() => loadInitialStudio(), []);
  const [theme, setTheme] = useState<ThemeConfig>(initialStudio.theme);
  const [content, setContent] = useState<CustomContent>(initialStudio.content);
  const [customCss, setCustomCss] = useState<string>(initialStudio.customCss);

  // Undo / Redo stacks
  const [historyPast, setHistoryPast] = useState<StudioSnapshot[]>([]);
  const [historyFuture, setHistoryFuture] = useState<StudioSnapshot[]>([]);

  // Language & translation state (globally locked by atmin: bug/bug-bugi + MediaWiki group)
  const [langCode, setLangCode] = useState<TargetLangCode>(() => normalizeTargetLangCode(loadInitialLang()));
  const [selectedGroup, setSelectedGroup] = useState<TranslationGroupId>('mediawiki');
  const [savingGlobalFocus, setSavingGlobalFocus] = useState(false);
  const [messages, setMessages] = useState<TranslationMessage[]>(() =>
    getFallbackMessages(normalizeTargetLangCode(loadInitialLang()), 'mediawiki'),
  );
  const [messagesLive, setMessagesLive] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [draftsByLang, setDraftsByLang] = useState<Record<string, Record<string, string>>>(loadInitialDrafts);
  const [draftMetaByLang, setDraftMetaByLang] = useState<Record<string, Record<string, LocalDraftMeta>>>(
    loadInitialDraftMeta,
  );
  const [syncStatusByMsg, setSyncStatusByMsg] = useState<Record<string, SubmissionSyncInfo>>({});
  const [stats, setStats] = useState<LanguageStats>(() => {
    const info = LANGUAGES.find((l) => l.code === 'bug')!;
    return {
      total: info.sampleTotal,
      translated: info.sampleTranslated,
      fuzzy: 48,
      proofread: 312,
      remaining: info.sampleTotal - info.sampleTranslated,
      percent: info.sampleCompletion,
      isLive: false,
    };
  });

  // Firebase Auth, Rewards, Submissions & Admin state
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [guestGender, setGuestGender] = useState<UserGender>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_GENDER) === 'female' ? 'female' : 'male';
    } catch {
      return 'male';
    }
  });
  const currentUserGender: UserGender = userProfile?.gender || guestGender;
  const [campaigns, setCampaigns] = useState<CampaignPeriod[]>([FALLBACK_CAMPAIGN]);
  const [leaderboard, setLeaderboard] = useState<UserProfile[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<PresenceEntry[]>([]);
  const [eventReports, setEventReports] = useState<EventReport[]>([]);
  const [mySubmissions, setMySubmissions] = useState<SubmissionRecord[]>([]);
  const [allSubmissions, setAllSubmissions] = useState<SubmissionRecord[]>([]);

  // UI & game interaction state
  const [activeRoom, setActiveRoom] = useState<RoomId | null>(null);
  const [nearEntity, setNearEntity] = useState<RoomId | null>(null);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [customizerTab, setCustomizerTab] = useState<CustomizerTab>('theme');
  const [rewardsOpen, setRewardsOpen] = useState(false);
  const [rewardsTab, setRewardsTab] = useState<RewardsTab>('prize');
  const [adminReportOpen, setAdminReportOpen] = useState(false);
  const [adminSubsLoading, setAdminSubsLoading] = useState(false);
  const [adminSubsError, setAdminSubsError] = useState<string | null>(null);
  const presenceWarnedRef = useRef(false);
  const presenceBackoffUntilRef = useRef(0);
  const [usersModalOpen, setUsersModalOpen] = useState(false);
  const [selectedProfileUid, setSelectedProfileUid] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatThreads, setChatThreads] = useState<ChatThread[]>([]);
  const [chatSelectedThreadId, setChatSelectedThreadId] = useState<string | null>(null);
  const [chatPendingPeer, setChatPendingPeer] = useState<{uid: string; displayName: string; role: UserRole} | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatMessagesLoading, setChatMessagesLoading] = useState(false);
  const [chatSending, setChatSending] = useState(false);
  const [chatLastReadByThread, setChatLastReadByThread] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem('orbitwiki_chat_last_read');
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });
  const presenceLoadedRef = useRef(false);
  const chatThreadsRef = useRef<ChatThread[]>([]);
  const onlineUsersRef = useRef<PresenceEntry[]>([]);
  const allUsersRef = useRef<UserProfile[]>([]);
  const purgedTempThreadsRef = useRef<Set<string>>(new Set());
  const idTokenRef = useRef<string>('');
  const isLeavingRef = useRef<boolean>(false);
  const exitBeaconSentRef = useRef<boolean>(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const tutorialAutoShownUidRef = useRef<string | null>(null);
  const [teleportTarget, setTeleportTarget] = useState<{room: RoomId; nonce: number} | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [promoOpen, setPromoOpen] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SESSION_KEY_PROMO) !== '1';
    } catch {
      return true;
    }
  });
  const [musicPlaying, setMusicPlaying] = useState(false);

  // Stop generative music cleanly on unmount
  useEffect(() => {
    return () => {
      stopDreamcoreMusic();
    };
  }, []);

  // Anomaly glitch character state (asks every 5 minutes by default)
  const [anomalyPhase, setAnomalyPhase] = useState<AnomalyPhase>('searching');
  const [anomalyCountdownSec, setAnomalyCountdownSec] = useState<number>(initialStudio.theme.anomalyIntervalSec);
  const [anomalyPaused, setAnomalyPaused] = useState(false);
  const [anomalyMessageId, setAnomalyMessageId] = useState<string | null>(null);
  const [anomalyRevisionOverride, setAnomalyRevisionOverride] = useState<TranslationMessage | null>(null);
  const [showAnomalyBanner, setShowAnomalyBanner] = useState(false);

  const [savingGlobalTheme, setSavingGlobalTheme] = useState(false);
  const [publishedThemeJson, setPublishedThemeJson] = useState<string>(() =>
    serializeGlobalTheme(DEFAULT_THEME),
  );
  const [publishedStationName, setPublishedStationName] = useState<string>(DEFAULT_CONTENT.stationName);
  const [uiTitles, setUiTitles] = useState<UiTitles>({});
  const [publicTexts, setPublicTexts] = useState<Record<string, string>>({});
  const [lontaraFont, setLontaraFont] = useState<LontaraFontConfig | null>(null);
  const [lontaraFontFamily, setLontaraFontFamily] = useState<string | null>(null);
  const [lontaraMacaFont, setLontaraMacaFont] = useState<LontaraFontConfig | null>(null);
  const [lontaraMacaFontFamily, setLontaraMacaFontFamily] = useState<string | null>(null);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [totalUsersCount, setTotalUsersCount] = useState<number | null>(null);
  const [showStaffInLeaderboard, setShowStaffInLeaderboard] = useState<boolean>(true);
  const [anomalySkin, setAnomalySkin] = useState<AnomalySkin>('kucing');
  const [chatPopup, setChatPopup] = useState<ChatPopupEvent | null>(null);
  const [quickChatText, setQuickChatText] = useState('');
  const [quickChatOpenMobile, setQuickChatOpenMobile] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [glossarySubs, setGlossarySubs] = useState<SubmissionRecord[]>([]);
  const [glossaryLoading, setGlossaryLoading] = useState(true);
  const [madingOpen, setMadingOpen] = useState(false);
  const [madingPosts, setMadingPosts] = useState<MadingPost[]>([]);
  const [madingLoading, setMadingLoading] = useState(true);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [uiSuggestionsOpen, setUiSuggestionsOpen] = useState(false);
  const [uiSuggestions, setUiSuggestions] = useState<UiTranslationSuggestion[]>([]);
  const [uiSuggestionsLoading, setUiSuggestionsLoading] = useState(true);
  const [nearBoard, setNearBoard] = useState<'mading' | 'leaderboard' | null>(null);
  const [hudOnlineTick, setHudOnlineTick] = useState(0);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const quickMenuRef = useRef<HTMLDivElement | null>(null);
  const anomalySkinRef = useRef<AnomalySkin>('kucing');
  const chatPopupNonceRef = useRef(0);
  const chatThreadsHydratedRef = useRef(false);
  const lastThreadMsgSigRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    anomalySkinRef.current = anomalySkin;
  }, [anomalySkin]);

  useEffect(() => {
    if (!accountMenuOpen && !quickMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (accountMenuOpen && accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (quickMenuOpen && quickMenuRef.current && !quickMenuRef.current.contains(e.target as Node)) {
        setQuickMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAccountMenuOpen(false);
        setQuickMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [accountMenuOpen, quickMenuOpen]);

  const virtualInputRef = useRef<VirtualInput>({up: false, down: false, left: false, right: false});
  const toastTimerRef = useRef<number | null>(null);
  const soundEnabledRef = useRef<boolean>(initialStudio.theme.soundEnabled);
  const lastPublishedThemeRef = useRef<ThemeConfig | null>(null);
  const uiTitlesRef = useRef<UiTitles>({});
  const lontaraFontRef = useRef<LontaraFontConfig | null>(null);
  const lontaraMacaFontRef = useRef<LontaraFontConfig | null>(null);
  const lastPresenceSentRef = useRef<{sig: string; at: number}>({sig: '', at: 0});
  const customizerOpenRef = useRef<boolean>(false);
  const isAtminRef = useRef<boolean>(false);
  const hasUnsavedGlobalRef = useRef<boolean>(false);
  const autoSyncedUidRef = useRef<string | null>(null);
  const mySubsLoadedForUidRef = useRef<string | null>(null);
  const playerPosRef = useRef<{x: number; y: number; dir: Direction}>({x: 240, y: 147, dir: 'down'});

  // 3-tier role hierarchy:
  // atmin (super admin: full settings, theme, font, text edit, campaigns, event reset, role switch)
  // admin (moderator: regular user + view reports & approve/reject translations)
  // user (regular contributor)
  const isAtmin = useMemo(() => {
    if (!firebaseUser) return false;
    const isBootAtmin =
      Boolean(firebaseUser.emailVerified) &&
      firebaseUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
    return isBootAtmin || userProfile?.role === 'atmin';
  }, [firebaseUser, userProfile]);

  const isReviewer = useMemo(() => {
    if (!firebaseUser) return false;
    return isAtmin || userProfile?.role === 'admin';
  }, [firebaseUser, isAtmin, userProfile]);

  const isBlockedUser = useMemo(() => {
    if (!firebaseUser || isAtmin) return false;
    return Boolean(userProfile?.isBlocked);
  }, [firebaseUser, isAtmin, userProfile?.isBlocked]);

  const showStaffInLeaderboardRef = useRef<boolean>(true);
  useEffect(() => {
    showStaffInLeaderboardRef.current = showStaffInLeaderboard;
  }, [showStaffInLeaderboard]);

  const selectedGroupRef = useRef<TranslationGroupId>('mediawiki');
  useEffect(() => {
    selectedGroupRef.current = selectedGroup;
  }, [selectedGroup]);

  const langCodeRef = useRef<TargetLangCode>('bug');
  useEffect(() => {
    langCodeRef.current = langCode;
  }, [langCode]);

  const stationSettingsHydratedRef = useRef(false);
  const stationDocCheckedRef = useRef(false);
  const stationDocExistsRef = useRef(false);

  // Periodically refresh online staff HUD TTL check every 15s
  useEffect(() => {
    const id = window.setInterval(() => setHudOnlineTick((n) => n + 1), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const onlineStaffList = useMemo(() => {
    const now = Date.now();
    const source = allUsers.length > 0 ? allUsers : leaderboard;
    return source
      .filter((u) => (u.role === 'atmin' || u.role === 'admin') && isUserDocOnline(u, now))
      .sort((a, b) => (a.role === b.role ? a.displayName.localeCompare(b.displayName) : a.role === 'atmin' ? -1 : 1));
  }, [allUsers, leaderboard, hudOnlineTick]);

  const displayedLeaderboard = useMemo(() => {
    const source = allUsers.length > 0 ? allUsers : leaderboard;
    const filtered = showStaffInLeaderboard
      ? source
      : source.filter((u) => u.role !== 'atmin' && u.role !== 'admin');
    return [...filtered]
      .sort((a, b) => b.approvedPoints - a.approvedPoints || a.displayName.localeCompare(b.displayName))
      .slice(0, 20);
  }, [allUsers, leaderboard, showStaffInLeaderboard]);

  const glossaryEntries = useMemo(
    () => computeGlossaryStats(glossarySubs, 150),
    [glossarySubs],
  );

  // Immediately exit restricted drawers/modals if account becomes blocked
  useEffect(() => {
    if (!isBlockedUser) return;
    setActiveRoom(null);
    setRewardsOpen(false);
    setCustomizerOpen(false);
    setAdminReportOpen(false);
    setChatOpen(false);
    setTutorialOpen(false);
    setPromoOpen(false);
    setShowAnomalyBanner(false);
  }, [isBlockedUser]);

  // Apply admin-edited NPC names (publicTexts['npc_<room>']) & dynamic anomaly species name seamlessly
  const displayContent = useMemo<CustomContent>(() => {
    const nextRooms = {...content.rooms};
    (['home', 'mediawiki', 'languages', 'stats', 'guide', 'sumangeq'] as const).forEach((rid) => {
      const override = publicTexts[`npc_${rid}`];
      if (override && override.trim()) {
        nextRooms[rid] = {...nextRooms[rid], npcName: override.trim()};
      }
    });
    const skinLabel = ANOMALY_SKIN_OPTIONS.find((o) => o.id === anomalySkin)?.label || 'Kucing Hitam';
    const anomalyOverride = publicTexts['npc_anomaly']?.trim();
    return {
      ...content,
      anomalyName: anomalyOverride || skinLabel,
      rooms: nextRooms,
    };
  }, [content, publicTexts, anomalySkin]);

  const signLabels = useMemo<Partial<Record<SignboardKey, string>>>(() => {
    const map: Partial<Record<SignboardKey, string>> = {};
    (['home', 'sumangeq', 'mediawiki', 'languages', 'stats', 'guide', 'mading', 'leaderboard', 'gapura'] as const).forEach(
      (key) => {
        const val = publicTexts[`sign_${key}`]?.trim();
        if (val) map[key] = val;
      },
    );
    return map;
  }, [publicTexts]);

  const anomalyBonusUsedToday = useMemo(() => {
    if (!firebaseUser) return 0;
    const dayStart = getLocalDayStartMs();
    return mySubmissions.filter(
      (s) => s.fromAnomaly && s.status !== 'rejected' && s.createdAtMs >= dayStart,
    ).length;
  }, [firebaseUser, mySubmissions]);

  // Auto-open new user tutorial once after Google login if not completed yet (wait for promo modal to close first)
  useEffect(() => {
    if (!authReady || !firebaseUser || !userProfile || promoOpen || isBlockedUser) return;
    if (tutorialAutoShownUidRef.current === firebaseUser.uid) return;
    const storageKey = `orbitwiki_tutorial_done_${firebaseUser.uid}`;
    let seen = false;
    try {
      seen = localStorage.getItem(storageKey) === '1';
    } catch {
      seen = false;
    }
    if (!seen || !userProfile.dialect?.trim()) {
      tutorialAutoShownUidRef.current = firebaseUser.uid;
      if (!seen) {
        setTutorialOpen(true);
      }
    }
  }, [authReady, firebaseUser, userProfile, promoOpen, isBlockedUser]);

  const markTutorialDone = useCallback(() => {
    if (firebaseUser) {
      try {
        localStorage.setItem(`orbitwiki_tutorial_done_${firebaseUser.uid}`, '1');
      } catch {
        // ignore storage errors
      }
    }
  }, [firebaseUser]);

  const currentThemeJson = useMemo(() => serializeGlobalTheme(theme), [theme]);
  const hasUnsavedGlobal =
    currentThemeJson !== publishedThemeJson ||
    (content.stationName.trim() || 'Bugwiki 3D') !== (publishedStationName.trim() || 'Bugwiki 3D');

  useEffect(() => {
    soundEnabledRef.current = theme.soundEnabled;
  }, [theme.soundEnabled]);

  useEffect(() => {
    customizerOpenRef.current = customizerOpen;
    isAtminRef.current = isAtmin;
    hasUnsavedGlobalRef.current = hasUnsavedGlobal;
  }, [customizerOpen, isAtmin, hasUnsavedGlobal]);

  // Close super-admin-only theme editor immediately if user is no longer atmin
  useEffect(() => {
    if (!isAtmin && customizerOpen) {
      setCustomizerOpen(false);
      if (lastPublishedThemeRef.current) {
        setTheme({...lastPublishedThemeRef.current, soundEnabled: soundEnabledRef.current});
      }
    }
  }, [isAtmin, customizerOpen]);

  const activeCampaign: CampaignPeriod = useMemo(() => {
    const active = campaigns.find((c) => c.isActive);
    return active || campaigns[0] || FALLBACK_CAMPAIGN;
  }, [campaigns]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const activeLang: LanguageOption = useMemo(() => {
    const found = LANGUAGES.find((l) => l.code === langCode);
    if (found) return found;
    return {
      code: langCode,
      name: `Bahasa (${langCode})`,
      nativeName: langCode.toUpperCase(),
      region: 'Kustom',
      sampleCompletion: 0,
      sampleTranslated: 0,
      sampleTotal: 3200,
    };
  }, [langCode]);

  const currentDrafts = useMemo(() => draftsByLang[langCode] || {}, [draftsByLang, langCode]);

  // Apply root CSS tokens & dark/light class
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', !theme.isLight);
    root.style.setProperty('--station-bg', theme.bg);
    root.style.setProperty('--station-panel', theme.panel);
    root.style.setProperty('--station-surface', theme.surface);
    root.style.setProperty('--station-border', theme.border);
    root.style.setProperty('--station-text', theme.text);
    root.style.setProperty('--station-muted', theme.muted);
    root.style.setProperty('--station-accent', theme.accent);
    root.style.setProperty('--station-accent-ink', theme.accentInk);
    root.style.setProperty('--station-anomaly', theme.anomalyMain);
    root.style.setProperty('--station-anomaly-alt', theme.anomalyAlt);
    root.style.setProperty('--ui-radius', `${theme.uiRadius}px`);
  }, [theme]);

  // Persist studio config, active language, and drafts locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_STUDIO, JSON.stringify({theme, content, customCss}));
    } catch {
      // ignore quota
    }
  }, [theme, content, customCss]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_LANG, langCode);
    } catch {
      // ignore
    }
  }, [langCode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DRAFTS, JSON.stringify(draftsByLang));
    } catch {
      // ignore
    }
  }, [draftsByLang]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DRAFT_META, JSON.stringify(draftMetaByLang));
    } catch {
      // ignore
    }
  }, [draftMetaByLang]);

  // Sync Firebase Auth state & ensure user profile + private PII doc exist
  useEffect(() => {
    const BUILD_STORAGE_KEY = 'bugwiki_app_build_id';
    const currentBuildId = typeof __APP_BUILD_ID__ === 'string' ? __APP_BUILD_ID__ : 'dev';
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      // Force-logout ALL users (including Atmin) whenever a fresh build is loaded
      let storedBuildId: string | null = null;
      try {
        storedBuildId = localStorage.getItem(BUILD_STORAGE_KEY);
      } catch {
        storedBuildId = null;
      }
      if (storedBuildId !== currentBuildId) {
        try {
          localStorage.setItem(BUILD_STORAGE_KEY, currentBuildId);
        } catch {
          // ignore storage errors
        }
        if (fbUser) {
          const staleUid = fbUser.uid;
          isLeavingRef.current = true;
          try {
            const tok = await fbUser.getIdToken();
            if (tok) {
              idTokenRef.current = tok;
              sendOfflineBeacon(staleUid);
            }
          } catch {
            // ignore token errors during forced build logout
          }
          void deleteDoc(doc(db, 'presence', staleUid)).catch(() => {});
          void updateDoc(doc(db, 'users', staleUid), {
            isOnline: false,
            lastSeenAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch(() => {});
          setUserProfile(null);
          setFirebaseUser(null);
          setMySubmissions([]);
          setAllSubmissions([]);
          setSyncStatusByMsg({});
          autoSyncedUidRef.current = null;
          mySubsLoadedForUidRef.current = null;
          setAuthReady(true);
          try {
            await signOut(auth);
          } catch {
            // ignore signOut errors
          }
          return;
        }
      }

      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (!fbUser) {
        isLeavingRef.current = false;
        exitBeaconSentRef.current = false;
        idTokenRef.current = '';
        presenceWarnedRef.current = false;
        presenceBackoffUntilRef.current = 0;
        lastPresenceSentRef.current = {sig: '', at: 0};
        setUserProfile(null);
        setMySubmissions([]);
        setAllSubmissions([]);
        setSyncStatusByMsg({});
        autoSyncedUidRef.current = null;
        mySubsLoadedForUidRef.current = null;
        return;
      }
      isLeavingRef.current = false;
      exitBeaconSentRef.current = false;
      void fbUser
        .getIdToken()
        .then((tok) => {
          idTokenRef.current = tok;
        })
        .catch(() => {});
      const uid = fbUser.uid;
      const isBootAtmin =
        Boolean(fbUser.emailVerified) &&
        fbUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
      const displayName = (fbUser.displayName || fbUser.email?.split('@')[0] || 'Kontributor').slice(0, 80);
      const photoUrl = (fbUser.photoURL || '').slice(0, 500);
      const email = (fbUser.email || '').slice(0, 160);
      const defaultRefCode = getStaticReferralCode(uid);

      try {
        const userRef = doc(db, 'users', uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            uid,
            displayName,
            photoUrl,
            role: isBootAtmin ? 'atmin' : 'user',
            approvedPoints: 0,
            approvedCount: 0,
            dialect: '',
            translatewikiId: '',
            referralCode: defaultRefCode,
            referredByCode: '',
            referredByUid: '',
            referralRewarded: false,
            isOnline: true,
            lastSeenAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const data = snap.data();
          const shouldPromote = isBootAtmin && data.role !== 'atmin';
          const needsRefCode = typeof data.referralCode !== 'string' || !data.referralCode.trim();
          const patch: Record<string, unknown> = {
            isOnline: true,
            lastSeenAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (shouldPromote) {
            patch.role = 'atmin';
            patch.displayName = displayName;
            patch.photoUrl = photoUrl;
          }
          if (needsRefCode) {
            patch.referralCode = defaultRefCode;
          }
          await updateDoc(userRef, patch);
        }
      } catch (error) {
        console.warn('Gagal menyinkronkan profil pengguna:', error);
      }

      if (email) {
        try {
          const privRef = doc(db, 'users', uid, 'private', 'info');
          const privSnap = await getDoc(privRef);
          if (!privSnap.exists()) {
            await setDoc(privRef, {
              uid,
              email,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          console.warn('Gagal menyinkronkan info privat:', error);
        }
      }
    });
    return unsub;
  }, []);

  // Live listener for current user's public profile (reflects role/points/dialect/wikiId in real time)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;
    const unsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setUserProfile(mapUserDoc(uid, snap.data() as Record<string, unknown>));
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      },
    );
    return unsub;
  }, [authReady, firebaseUser]);

  // Live global station settings listener (logo, name & theme colors for all visitors)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'station'),
      (snap) => {
        stationDocCheckedRef.current = true;
        stationDocExistsRef.current = snap.exists();
        if (!snap.exists()) return;
        const d = snap.data();
        const remoteLogo = typeof d.stationLogoUrl === 'string' ? d.stationLogoUrl : '';
        const remoteName = typeof d.stationName === 'string' && d.stationName.trim() ? d.stationName.trim() : '';

        if (remoteName) {
          const normalizedRemote = remoteName.toLowerCase() === 'orbitwiki' ? 'Bugwiki 3D' : remoteName;
          setPublishedStationName(normalizedRemote);
        }

        const remoteTitles = sanitizeUiTitles(d.uiTitles);
        uiTitlesRef.current = remoteTitles;
        setUiTitles(remoteTitles);

        const remoteShowStaff = d.showStaffInLeaderboard !== false;
        showStaffInLeaderboardRef.current = remoteShowStaff;
        setShowStaffInLeaderboard(remoteShowStaff);

        const remoteAnomalySkin = normalizeAnomalySkin(d.anomalySkin);
        if (remoteAnomalySkin !== anomalySkinRef.current) {
          anomalySkinRef.current = remoteAnomalySkin;
          setAnomalySkin(remoteAnomalySkin);
        }

        const remoteGroup = normalizeTranslationGroup(d.activeTranslationGroup);
        const remoteLang = normalizeTargetLangCode(d.activeLangCode);
        const prevGroup = selectedGroupRef.current;
        const prevLang = langCodeRef.current;
        const groupChanged = remoteGroup !== prevGroup;
        const langChanged = remoteLang !== prevLang;

        if (groupChanged) {
          selectedGroupRef.current = remoteGroup;
          setSelectedGroup(remoteGroup);
        }
        if (langChanged) {
          langCodeRef.current = remoteLang;
          setLangCode(remoteLang);
        }
        if (stationSettingsHydratedRef.current && (groupChanged || langChanged)) {
          const grpLabel =
            TRANSLATION_GROUP_OPTIONS.find((g) => g.id === remoteGroup)?.label || remoteGroup;
          const langLabel =
            TARGET_LANG_OPTIONS.find((l) => l.code === remoteLang)?.label || remoteLang;
          showToast(`Fokus global diubah atmin: ${grpLabel} · ${langLabel}.`);
        }
        stationSettingsHydratedRef.current = true;

        setContent((prev) => {
          const nextRooms = {...prev.rooms};
          (['home', 'mediawiki', 'languages', 'stats', 'guide', 'sumangeq'] as const).forEach((rid) => {
            const override = remoteTitles[`room_${rid}`];
            if (override) {
              nextRooms[rid] = {...nextRooms[rid], roomTitle: override};
            }
          });
          return {
            ...prev,
            stationLogoUrl: remoteLogo || undefined,
            stationName:
              remoteName && !(isAtminRef.current && customizerOpenRef.current && hasUnsavedGlobalRef.current)
                ? remoteName
                : prev.stationName,
            anomalyName: remoteTitles.anomalyName || prev.anomalyName,
            rooms: nextRooms,
          };
        });

        if (d.theme) {
          const remoteTheme = hydrateThemeFromRemote(d.theme, soundEnabledRef.current);
          if (remoteTheme) {
            const remoteJson = serializeGlobalTheme(remoteTheme);
            lastPublishedThemeRef.current = remoteTheme;
            setPublishedThemeJson(remoteJson);
            if (!(isAtminRef.current && customizerOpenRef.current && hasUnsavedGlobalRef.current)) {
              setTheme(remoteTheme);
            }
          }
        }

        const remoteFont = isValidLontaraFontConfig(d.lontaraFont) ? d.lontaraFont : null;
        const prevFont = lontaraFontRef.current;
        const fontChanged =
          (remoteFont?.dataUrl || '') !== (prevFont?.dataUrl || '') ||
          (remoteFont?.name || '') !== (prevFont?.name || '');
        if (fontChanged) {
          lontaraFontRef.current = remoteFont;
          setLontaraFont(remoteFont);
          void applyCustomLontaraFont(remoteFont)
            .then((fam) => setLontaraFontFamily(fam))
            .catch((err) => {
              console.warn('Gagal memuat font Lontara kustom:', err);
            });
        }
      },
      (error) => {
        // Ignore transient offline reads; log real permission/config issues
        console.warn('Global station settings listener:', error);
      },
    );
    return unsub;
  }, []);

  // Live listener for dedicated Font Lontara Maca document (/settings/lontaraMaca)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'lontaraMaca'),
      (snap) => {
        const d = snap.exists() ? snap.data() : null;
        const remoteMaca =
          d && isValidLontaraFontConfig({name: d.name, format: d.format, dataUrl: d.dataUrl})
            ? {name: d.name, format: d.format, dataUrl: d.dataUrl}
            : null;
        const prevMaca = lontaraMacaFontRef.current;
        const macaChanged =
          (remoteMaca?.dataUrl || '') !== (prevMaca?.dataUrl || '') ||
          (remoteMaca?.name || '') !== (prevMaca?.name || '');
        if (macaChanged) {
          lontaraMacaFontRef.current = remoteMaca;
          setLontaraMacaFont(remoteMaca);
          void applyCustomLontaraMacaFont(remoteMaca)
            .then((fam) => setLontaraMacaFontFamily(fam))
            .catch((err) => {
              console.warn('Gagal memuat font Lontara Maca:', err);
            });
        }
      },
      (error) => {
        console.warn('Global Lontara Maca listener:', error);
      },
    );
    return unsub;
  }, []);

  // Live listener for admin-edited public titles and body paragraphs (/texts)
  useEffect(() => {
    const q = query(collection(db, 'texts'), where('isPublic', '==', true), limit(150));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const next: Record<string, string> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          if (typeof d.text === 'string' && d.text.trim()) {
            next[docSnap.id] = d.text;
          }
        });
        setPublicTexts(next);
      },
      (error) => {
        console.warn('Global public texts listener:', error);
      },
    );
    return unsub;
  }, []);

  // Live listener for online players (/presence) — filter & sort by updatedAt so Firestore rules allow list
  useEffect(() => {
    const q = query(
      collection(db, 'presence'),
      where('updatedAt', '>', Timestamp.fromMillis(0)),
      orderBy('updatedAt', 'desc'),
      limit(50),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: PresenceEntry[] = snap.docs.map((docSnap) => {
          const d = docSnap.data({serverTimestamps: 'estimate'});
          const role = normalizeRole(d.role);
          const uid = String(d.uid || docSnap.id);
          const palette = getUniqueUserColor(uid, role);
          const dirRaw = d.dir;
          const dir: Direction =
            dirRaw === 'up' || dirRaw === 'down' || dirRaw === 'left' || dirRaw === 'right' ? dirRaw : 'down';
          return {
            uid,
            displayName: String(d.displayName || 'Kontributor'),
            role,
            suitColor: typeof d.suitColor === 'string' && d.suitColor.startsWith('#') ? d.suitColor : palette.suit,
            dialect: typeof d.dialect === 'string' ? d.dialect : '',
            x: Number(d.x) || 240,
            y: Number(d.y) || 147,
            dir,
            moving: Boolean(d.moving),
            gender: d.gender === 'female' ? 'female' : d.gender === 'male' ? 'male' : undefined,
            updatedAtMs: tsToMs(d.updatedAt),
          };
        });
        presenceLoadedRef.current = true;
        const selfUid = auth.currentUser?.uid;
        onlineUsersRef.current = rows;
        setOnlineUsers((prev) => {
          if (!selfUid || prev.length !== rows.length) return rows;
          for (let i = 0; i < rows.length; i++) {
            const a = prev[i];
            const b = rows[i];
            if (a.uid !== b.uid) return rows;
            if (
              a.displayName !== b.displayName ||
              a.role !== b.role ||
              a.gender !== b.gender ||
              a.dialect !== b.dialect ||
              a.suitColor !== b.suitColor
            ) {
              return rows;
            }
            if (
              b.uid !== selfUid &&
              (a.x !== b.x ||
                a.y !== b.y ||
                a.dir !== b.dir ||
                a.moving !== b.moving ||
                a.updatedAtMs !== b.updatedAtMs)
            ) {
              return rows;
            }
          }
          return prev;
        });
      },
      (error) => {
        console.warn('Presence listener error:', error);
      },
    );
    const pruneId = window.setInterval(() => {
      const now = Date.now();
      setOnlineUsers((prev) => {
        const next = prev.filter((p) => isPresenceOnline(p, now));
        onlineUsersRef.current = next;
        return next.length === prev.length ? prev : next;
      });
    }, 10_000);
    return () => {
      unsub();
      window.clearInterval(pruneId);
    };
  }, []);

  // Broadcast own presence immediately on sign-in, and remove cleanly on logout / exit / close
  const writeOwnPresence = useCallback(
    (pos: {x: number; y: number; dir: Direction; moving: boolean}, force = false, overrideUser?: FirebaseUser) => {
      if (isLeavingRef.current) return;
      const targetUser = overrideUser || firebaseUser;
      if (!targetUser) return;
      const uid = targetUser.uid;
      const isOverrideAtmin =
        Boolean(targetUser.emailVerified) &&
        targetUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
      const role: UserRole = isAtmin || isOverrideAtmin ? 'atmin' : userProfile?.role === 'admin' ? 'admin' : 'user';
      const palette = getUniqueUserColor(uid, role);
      const displayName =
        (userProfile?.displayName || targetUser.displayName || targetUser.email?.split('@')[0] || 'Kontributor').slice(
          0,
          60,
        ) || 'Kontributor';
      const dialect = (userProfile?.dialect || '').slice(0, 40);
      const safeRawX = Number.isFinite(pos.x) ? pos.x : 240;
      const safeRawY = Number.isFinite(pos.y) ? pos.y : 147;
      const safeX = Math.max(0, Math.min(600, Math.round(safeRawX * 100) / 100));
      const safeY = Math.max(0, Math.min(400, Math.round(safeRawY * 100) / 100));
      const gender: UserGender = userProfile?.gender || guestGender;
      const sig = `${displayName}|${role}|${gender}|${dialect}|${safeX}|${safeY}|${pos.dir}|${pos.moving ? 1 : 0}`;
      const now = Date.now();
      const prevSelf = onlineUsersRef.current.find((p) => p.uid === uid);
      const poseFlipped = Boolean(prevSelf) && Boolean(prevSelf?.moving) !== Boolean(pos.moving);
      if (!force && now < presenceBackoffUntilRef.current) {
        return;
      }
      if (!force && !poseFlipped && sig === lastPresenceSentRef.current.sig && now - lastPresenceSentRef.current.at < 24_000) {
        return;
      }
      // Sustainable cross-device Firestore sync (~380ms while moving + immediate start/stop!)
      if (!force && !poseFlipped && now - lastPresenceSentRef.current.at < 380) {
        return;
      }
      lastPresenceSentRef.current = {sig, at: now};

      const existingSelf = prevSelf;
      const profileChanged =
        !existingSelf ||
        existingSelf.displayName !== displayName ||
        existingSelf.role !== role ||
        existingSelf.gender !== gender ||
        existingSelf.dialect !== dialect;
      const optimisticEntry: PresenceEntry = {
        uid,
        displayName,
        role,
        suitColor: palette.suit,
        dialect,
        x: safeX,
        y: safeY,
        dir: pos.dir,
        moving: Boolean(pos.moving),
        gender,
        updatedAtMs: now,
      };
      if (force || profileChanged) {
        setOnlineUsers((prev) => {
          const next = [optimisticEntry, ...prev.filter((p) => p.uid !== uid)];
          onlineUsersRef.current = next;
          return next;
        });
      } else {
        onlineUsersRef.current = [optimisticEntry, ...onlineUsersRef.current.filter((p) => p.uid !== uid)];
      }

      void setDoc(doc(db, 'presence', uid), {
        uid,
        displayName,
        role,
        suitColor: palette.suit,
        dialect,
        x: safeX,
        y: safeY,
        dir: pos.dir,
        moving: Boolean(pos.moving),
        gender,
        updatedAt: serverTimestamp(),
      })
        .then(() => {
          presenceBackoffUntilRef.current = 0;
          presenceWarnedRef.current = false;
        })
        .catch((err) => {
          console.warn('Gagal update presence:', err);
          // Clear cached signature so the next move/heartbeat cleanly retries the resting position
          lastPresenceSentRef.current = {sig: '', at: 0};
          const code = String((err as {code?: string} | null)?.code || '').toLowerCase();
          if (code.includes('resource-exhausted') || code.includes('quota') || code.includes('rate')) {
            presenceBackoffUntilRef.current = Date.now() + 12_000;
          } else if (code.includes('permission-denied') || code.includes('unauthenticated')) {
            presenceBackoffUntilRef.current = Date.now() + 15_000;
          } else {
            presenceBackoffUntilRef.current = Date.now() + 3_000;
          }
          if (!presenceWarnedRef.current) {
            presenceWarnedRef.current = true;
            showToast(`Status online gagal disinkronkan: ${formatFriendlyFirestoreError(err)}`);
          }
        });
    },
    [firebaseUser, isAtmin, userProfile?.displayName, userProfile?.role, userProfile?.dialect, userProfile?.gender, guestGender, showToast],
  );

  useEffect(() => {
    chatThreadsRef.current = chatThreads;
  }, [chatThreads]);

  useEffect(() => {
    onlineUsersRef.current = onlineUsers;
  }, [onlineUsers]);

  useEffect(() => {
    allUsersRef.current = allUsers;
  }, [allUsers]);

  const deleteTempChatThread = useCallback(async (threadId: string) => {
    if (!firebaseUser) return;
    if (purgedTempThreadsRef.current.has(threadId)) return;
    purgedTempThreadsRef.current.add(threadId);
    try {
      const msgSnap = await getDocs(query(collection(db, 'chats', threadId, 'messages'), limit(100)));
      const batch = writeBatch(db);
      msgSnap.docs.forEach((d) => batch.delete(d.ref));
      batch.delete(doc(db, 'chats', threadId));
      await batch.commit();
      setChatSelectedThreadId((cur) => (cur === threadId ? null : cur));
    } catch (err) {
      console.warn('Gagal hapus chat sementara:', err);
      purgedTempThreadsRef.current.delete(threadId);
    }
  }, [firebaseUser]);

  // Live listener for own chat threads (/chats)
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setChatThreads([]);
      setChatSelectedThreadId(null);
      setChatPendingPeer(null);
      setChatMessages([]);
      chatThreadsHydratedRef.current = false;
      lastThreadMsgSigRef.current.clear();
      return;
    }
    const q = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', firebaseUser.uid),
      limit(40),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: ChatThread[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            const pArr = Array.isArray(d.participants) ? d.participants.map(String) : [];
            const pA = String(d.participantA || pArr[0] || '');
            const pB = String(d.participantB || pArr[1] || '');
            return {
              threadId: String(d.threadId || docSnap.id),
              participants: [pA, pB] as [string, string],
              participantA: pA,
              participantB: pB,
              participantAName: String(d.participantAName || 'Kontributor'),
              participantBName: String(d.participantBName || 'Kontributor'),
              participantARole: normalizeRole(d.participantARole),
              participantBRole: normalizeRole(d.participantBRole),
              isTemporary: Boolean(d.isTemporary),
              lastMessage: String(d.lastMessage || ''),
              lastSenderId: String(d.lastSenderId || ''),
              createdAtMs: tsToMs(d.createdAt),
              updatedAtMs: tsToMs(d.updatedAt),
            };
          })
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        setChatThreads(rows);

        // Emit temporary 3D speech-bubble popups for newly received messages (skip initial hydration)
        const prevMap = lastThreadMsgSigRef.current;
        if (chatThreadsHydratedRef.current) {
          for (const t of rows) {
            const sig = `${t.updatedAtMs}|${t.lastSenderId}|${t.lastMessage}`;
            const prevSig = prevMap.get(t.threadId);
            if (prevSig !== sig && t.lastMessage && t.lastSenderId && t.lastSenderId !== firebaseUser.uid) {
              const senderName =
                t.lastSenderId === t.participantA ? t.participantAName : t.participantBName;
              chatPopupNonceRef.current += 1;
              setChatPopup({
                uid: t.lastSenderId,
                senderName,
                text: t.lastMessage,
                nonce: chatPopupNonceRef.current,
              });
            }
          }
        }
        prevMap.clear();
        rows.forEach((t) => prevMap.set(t.threadId, `${t.updatedAtMs}|${t.lastSenderId}|${t.lastMessage}`));
        chatThreadsHydratedRef.current = true;
      },
      (err) => {
        console.warn('Chat threads listener error:', err);
      },
    );
    return () => unsub();
  }, [authReady, firebaseUser]);

  // Auto-purge stale temporary user↔user threads when the peer is offline and both went offline across sessions
  useEffect(() => {
    if (!authReady || !firebaseUser || !presenceLoadedRef.current || chatThreads.length === 0) return;
    const now = Date.now();
    const freshOnline = new Set<string>();
    onlineUsers.forEach((p) => {
      if (isPresenceOnline(p, now)) freshOnline.add(p.uid);
    });
    chatThreads.forEach((t) => {
      if (!t.isTemporary) return;
      const peerUid = t.participantA === firebaseUser.uid ? t.participantB : t.participantA;
      if (!freshOnline.has(peerUid) && t.updatedAtMs > 0 && now - t.updatedAtMs > ONLINE_TTL_MS) {
        void deleteTempChatThread(t.threadId);
      }
    });
  }, [authReady, firebaseUser, chatThreads, onlineUsers, deleteTempChatThread]);

  // Live listener for messages inside the active chat thread
  useEffect(() => {
    if (!chatOpen || !firebaseUser || !chatSelectedThreadId) {
      setChatMessages([]);
      setChatMessagesLoading(false);
      return;
    }
    setChatMessagesLoading(true);
    const q = query(
      collection(db, 'chats', chatSelectedThreadId, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(40),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: ChatMessage[] = snap.docs
          .map((dSnap) => {
            const d = dSnap.data();
            return {
              messageId: String(d.messageId || dSnap.id),
              senderId: String(d.senderId || ''),
              senderName: String(d.senderName || 'Kontributor'),
              senderRole: normalizeRole(d.senderRole),
              text: String(d.text || ''),
              isTemporary: Boolean(d.isTemporary),
              createdAtMs: tsToMs(d.createdAt),
            };
          })
          .reverse();
        setChatMessages(rows);
        setChatMessagesLoading(false);
        const nowMs = Date.now();
        setChatLastReadByThread((prev) => {
          const next = {...prev, [chatSelectedThreadId]: nowMs};
          try {
            localStorage.setItem('orbitwiki_chat_last_read', JSON.stringify(next));
          } catch {
            // ignore storage errors
          }
          return next;
        });
      },
      (err) => {
        console.warn('Chat messages listener error:', err);
        setChatMessagesLoading(false);
      },
    );
    return () => unsub();
  }, [chatOpen, firebaseUser, chatSelectedThreadId]);

  const unreadChatCount = useMemo(() => {
    if (!firebaseUser) return 0;
    return chatThreads.filter((t) => {
      if (!t.lastSenderId || t.lastSenderId === firebaseUser.uid) return false;
      const lastRead = chatLastReadByThread[t.threadId] || 0;
      return t.updatedAtMs > lastRead;
    }).length;
  }, [chatThreads, chatLastReadByThread, firebaseUser]);

  const handleStartChatWithPeer = useCallback(
    (peer: {uid: string; displayName: string; role: UserRole}) => {
      if (!firebaseUser) {
        showToast('Masuk Google terlebih dahulu untuk mulai chat.');
        return;
      }
      if (isBlockedUser) {
        showToast('Akun dalam mode inspect (dibatasi Atmin). Chat dinonaktifkan.');
        return;
      }
      if (peer.uid === firebaseUser.uid) return;
      const existingThreadId = buildChatThreadId(firebaseUser.uid, peer.uid);
      const exists = chatThreadsRef.current.some((t) => t.threadId === existingThreadId);
      setUsersModalOpen(false);
      setSelectedProfileUid(null);
      setActiveRoom(null);
      setRewardsOpen(false);
      setCustomizerOpen(false);
      setChatOpen(true);
      if (exists) {
        setChatPendingPeer(null);
        setChatSelectedThreadId(existingThreadId);
      } else {
        setChatSelectedThreadId(null);
        setChatPendingPeer(peer);
      }
      playSfx('open', theme.soundEnabled);
    },
    [firebaseUser, isBlockedUser, theme.soundEnabled, showToast],
  );

  const handleSendChatMessage = useCallback(
    async (rawText: string): Promise<boolean> => {
      if (!firebaseUser || !userProfile) {
        showToast('Masuk Google untuk mengirim pesan.');
        return false;
      }
      if (isBlockedUser) {
        showToast('Akun dalam mode inspect (dibatasi Atmin). Tidak dapat mengirim pesan.');
        return false;
      }
      const clean = rawText.trim().slice(0, 500);
      if (!clean) return false;

      const activeThread = chatSelectedThreadId
        ? chatThreadsRef.current.find((t) => t.threadId === chatSelectedThreadId) || null
        : null;
      const peer = activeThread
        ? {
            uid: activeThread.participantA === firebaseUser.uid ? activeThread.participantB : activeThread.participantA,
            displayName:
              activeThread.participantA === firebaseUser.uid
                ? activeThread.participantBName
                : activeThread.participantAName,
            role:
              activeThread.participantA === firebaseUser.uid
                ? activeThread.participantBRole
                : activeThread.participantARole,
          }
        : chatPendingPeer;
      if (!peer) return false;

      const myRole: UserRole = isAtmin ? 'atmin' : userProfile.role === 'admin' ? 'admin' : 'user';
      const myName = (userProfile.displayName || firebaseUser.displayName || 'Kontributor').slice(0, 80) || 'Kontributor';
      const sorted = getSortedParticipants(firebaseUser.uid, myName, myRole, peer.uid, peer.displayName, peer.role);

      // Client-side online check synced with central /users DB (`isOnline` + `lastSeenAt`)
      const now = Date.now();
      const peerUserDoc = allUsersRef.current.find((u) => u.uid === peer.uid);
      const peerPresence = onlineUsersRef.current.find((p) => p.uid === peer.uid);
      const peerOnline = peerUserDoc ? isUserDocOnline(peerUserDoc, now) : isPresenceOnline(peerPresence, now);
      if (!peerOnline && (sorted.isTemporary || !isReviewer)) {
        showToast(
          peer.role === 'atmin' || peer.role === 'admin'
            ? 'Atmin/Admin sedang offline. Chat hanya dapat dikirim saat online.'
            : 'Pengguna ini sedang offline.',
        );
        return false;
      }

      setChatSending(true);
      try {
        const threadRef = doc(db, 'chats', sorted.threadId);
        const alreadyExists = chatThreadsRef.current.some((t) => t.threadId === sorted.threadId);
        if (!alreadyExists) {
          await setDoc(threadRef, {
            threadId: sorted.threadId,
            participants: sorted.participants,
            participantA: sorted.participantA,
            participantB: sorted.participantB,
            participantAName: sorted.participantAName,
            participantBName: sorted.participantBName,
            participantARole: sorted.participantARole,
            participantBRole: sorted.participantBRole,
            isTemporary: sorted.isTemporary,
            lastMessage: clean.slice(0, 200),
            lastSenderId: firebaseUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(threadRef, {
            lastMessage: clean.slice(0, 200),
            lastSenderId: firebaseUser.uid,
            participantAName: sorted.participantAName,
            participantBName: sorted.participantBName,
            updatedAt: serverTimestamp(),
          });
        }

        const msgId = sanitizeId(`m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
        await setDoc(doc(db, 'chats', sorted.threadId, 'messages', msgId), {
          messageId: msgId,
          senderId: firebaseUser.uid,
          senderName: myName,
          senderRole: myRole,
          text: clean,
          isTemporary: sorted.isTemporary,
          createdAt: serverTimestamp(),
        });

        purgedTempThreadsRef.current.delete(sorted.threadId);
        setChatPendingPeer(null);
        setChatSelectedThreadId(sorted.threadId);
        // Trigger temporary 3D chat popup (3s short / 5s long) above sender's own character immediately
        chatPopupNonceRef.current += 1;
        setChatPopup({
          uid: firebaseUser.uid,
          senderName: myName,
          text: clean,
          nonce: chatPopupNonceRef.current,
        });
        playSfx('save', theme.soundEnabled);
        return true;
      } catch (err) {
        console.warn('Gagal kirim chat:', err);
        showToast(formatFriendlyFirestoreError(err));
        return false;
      } finally {
        setChatSending(false);
      }
    },
    [firebaseUser, userProfile, chatSelectedThreadId, chatPendingPeer, isAtmin, isReviewer, theme.soundEnabled],
  );

  const sendOfflineBeacon = useCallback((uid: string) => {
    const idToken = idTokenRef.current;
    if (!uid || !idToken) return;
    const payload = JSON.stringify({uid, idToken});
    let sent = false;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([payload], {type: 'application/json'});
        sent = navigator.sendBeacon('/api/presence/offline', blob);
      }
    } catch {
      sent = false;
    }
    if (!sent && typeof fetch === 'function') {
      void fetch('/api/presence/offline', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  }, []);

  const writeUserOnlineFlag = useCallback((uid: string, online: boolean) => {
    if (!uid) return;
    if (online && isLeavingRef.current) return;
    const now = Date.now();
    // Optimistically reflect status immediately in central users directory state
    setAllUsers((prev) =>
      prev.map((u) => (u.uid === uid ? {...u, isOnline: online, lastSeenAtMs: now} : u)),
    );
    setUserProfile((prev) =>
      prev && prev.uid === uid ? {...prev, isOnline: online, lastSeenAtMs: now} : prev,
    );
    void updateDoc(doc(db, 'users', uid), {
      isOnline: online,
      lastSeenAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch(() => {
      // Harmless on very first login before profile doc creation finishes
    });
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    isLeavingRef.current = false;
    exitBeaconSentRef.current = false;
    const uid = firebaseUser.uid;
    const refreshIdToken = () => {
      void firebaseUser
        .getIdToken()
        .then((tok) => {
          idTokenRef.current = tok;
        })
        .catch(() => {});
    };
    refreshIdToken();
    writeOwnPresence({...playerPosRef.current, moving: false}, true);
    writeUserOnlineFlag(uid, true);

    // Keep presence & central users.isOnline alive every 30s while logged in (even when idle)
    const heartbeatId = window.setInterval(() => {
      refreshIdToken();
      writeOwnPresence({...playerPosRef.current, moving: false}, true);
      writeUserOnlineFlag(uid, true);
    }, 30_000);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        isLeavingRef.current = false;
        exitBeaconSentRef.current = false;
        refreshIdToken();
        writeOwnPresence({...playerPosRef.current, moving: false}, true);
        writeUserOnlineFlag(uid, true);
      }
    };

    const onPageShow = () => {
      isLeavingRef.current = false;
      exitBeaconSentRef.current = false;
      refreshIdToken();
      writeOwnPresence({...playerPosRef.current, moving: false}, true);
      writeUserOnlineFlag(uid, true);
    };

    const onPageExit = () => {
      if (exitBeaconSentRef.current) return;
      exitBeaconSentRef.current = true;
      isLeavingRef.current = true;
      sendOfflineBeacon(uid);
      void deleteDoc(doc(db, 'presence', uid)).catch(() => {});
      void updateDoc(doc(db, 'users', uid), {
        isOnline: false,
        lastSeenAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
      // Best-effort purge of temporary user↔user threads where the peer is already offline
      const now = Date.now();
      const onlineSet = new Set<string>();
      onlineUsersRef.current.forEach((p) => {
        if (p.uid !== uid && isPresenceOnline(p, now)) {
          onlineSet.add(p.uid);
        }
      });
      chatThreadsRef.current.forEach((t) => {
        if (!t.isTemporary) return;
        const peerUid = t.participantA === uid ? t.participantB : t.participantA;
        if (!onlineSet.has(peerUid)) {
          void deleteTempChatThread(t.threadId);
        }
      });
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('pagehide', onPageExit);
    window.addEventListener('beforeunload', onPageExit);
    return () => {
      window.clearInterval(heartbeatId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('pagehide', onPageExit);
      window.removeEventListener('beforeunload', onPageExit);
    };
  }, [authReady, firebaseUser, writeOwnPresence, writeUserOnlineFlag, deleteTempChatThread, sendOfflineBeacon]);

  const handlePlayerMove = useCallback(
    (pos: {x: number; y: number; dir: Direction; moving: boolean}) => {
      playerPosRef.current = {x: pos.x, y: pos.y, dir: pos.dir};
      writeOwnPresence(pos);
    },
    [writeOwnPresence],
  );

  // Live listener for archived event reports (/eventReports)
  useEffect(() => {
    const q = query(collection(db, 'eventReports'), where('isPublic', '==', true), limit(20));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: EventReport[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: String(d.id || docSnap.id),
            title: String(d.title || 'Laporan Event'),
            endedAtMs: tsToMs(d.endedAt),
            totalSubmissions: Number(d.totalSubmissions) || 0,
            totalApproved: Number(d.totalApproved) || 0,
            totalRejected: Number(d.totalRejected) || 0,
            topUsers: Array.isArray(d.topUsers) ? (d.topUsers as EventReport['topUsers']) : [],
            glossary: Array.isArray(d.glossary) ? (d.glossary as EventReport['glossary']) : [],
            isPublic: Boolean(d.isPublic),
          };
        });
        list.sort((a, b) => b.endedAtMs - a.endedAtMs);
        setEventReports(list);
      },
      (error) => {
        console.warn('Event reports listener:', error);
      },
    );
    return unsub;
  }, []);

  // Load active reward campaigns, leaderboard & users directory on boot
  useEffect(() => {
    let active = true;
    async function loadPublicConfig() {
      try {
        const q = query(collection(db, 'campaigns'), where('isActive', 'in', [true, false]), limit(10));
        const snap = await getDocs(q);
        if (active && !snap.empty) {
          const list: CampaignPeriod[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: String(d.id || docSnap.id),
              title: String(d.title || 'Periode'),
              prizeName: String(d.prizeName || 'Hadiah Bugwiki 3D'),
              prizeValueIdr: Number(d.prizeValueIdr) || DEFAULT_PRIZE_VALUE_IDR,
              targetPoints: Number(d.targetPoints) || DEFAULT_TARGET_POINTS,
              periodStart: String(d.periodStart || ''),
              periodEnd: String(d.periodEnd || ''),
              description: String(d.description || ''),
              imageUrl: String(d.imageUrl || ''),
              isActive: Boolean(d.isActive),
            };
          });
          setCampaigns(list);
        }
      } catch {
        // keep fallback campaign if none configured yet
      }

      try {
        const usersQuery = query(collection(db, 'users'), where('approvedPoints', '>=', 0));
        const countSnap = await getCountFromServer(usersQuery);
        if (active) {
          setTotalUsersCount(countSnap.data().count);
        }
      } catch {
        // count updated from live listener below
      }
    }
    void loadPublicConfig();
    return () => {
      active = false;
    };
  }, []);

  // Realtime central directory listener (/users) — feeds Daftar Pengguna, leaderboard, and global NPCs
  useEffect(() => {
    const usersQuery = query(
      collection(db, 'users'),
      where('approvedPoints', '>=', 0),
      limit(200),
    );
    const unsub = onSnapshot(
      usersQuery,
      (snap) => {
        const now = Date.now();
        const directory = snap.docs.map((docSnap) =>
          mapUserDoc(docSnap.id, docSnap.data({serverTimestamps: 'estimate'}) as Record<string, unknown>),
        );
        const byScore = [...directory].sort(
          (a, b) => b.approvedPoints - a.approvedPoints || a.displayName.localeCompare(b.displayName),
        );
        const byOnlineThenScore = [...directory].sort((a, b) => {
          const ao = isUserDocOnline(a, now) ? 1 : 0;
          const bo = isUserDocOnline(b, now) ? 1 : 0;
          if (bo !== ao) return bo - ao;
          return b.approvedPoints - a.approvedPoints || a.displayName.localeCompare(b.displayName);
        });
        setAllUsers(byOnlineThenScore);
        setLeaderboard(byScore.slice(0, 15));
        setTotalUsersCount((prev) => (prev !== null && prev > snap.size ? prev : snap.size));
      },
      (err) => {
        console.warn('Central users listener error:', err);
      },
    );
    return () => unsub();
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    try {
      const usersQuery = query(collection(db, 'users'), where('approvedPoints', '>=', 0));
      const [lbSnap, countSnap, dirSnap] = await Promise.all([
        getDocs(query(usersQuery, orderBy('approvedPoints', 'desc'), limit(15))),
        getCountFromServer(usersQuery),
        getDocs(query(usersQuery, limit(200))),
      ]);
      setTotalUsersCount(countSnap.data().count);
      setLeaderboard(
        lbSnap.docs.map((docSnap) => mapUserDoc(docSnap.id, docSnap.data() as Record<string, unknown>)),
      );
      const directory = dirSnap.docs.map((docSnap) =>
        mapUserDoc(docSnap.id, docSnap.data() as Record<string, unknown>),
      );
      directory.sort((a, b) => b.approvedPoints - a.approvedPoints || a.displayName.localeCompare(b.displayName));
      setAllUsers(directory);
    } catch {
      // keep previous leaderboard data if offline
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  const mapSubmissionDoc = (docSnap: {id: string; data: () => Record<string, unknown>}): SubmissionRecord => {
    const d = docSnap.data();
    return {
      submissionId: String(d.submissionId || docSnap.id),
      userId: String(d.userId || ''),
      displayName: String(d.displayName || 'Kontributor'),
      campaignId: String(d.campaignId || 'periode-aktif'),
      langCode: String(d.langCode || 'bug'),
      groupId: String(d.groupId || 'mediawiki'),
      messageKey: String(d.messageKey || ''),
      sourceText: String(d.sourceText || ''),
      translatedText: String(d.translatedText || ''),
      translateUrl: String(d.translateUrl || 'https://translatewiki.net'),
      channel: d.channel === 'translatewiki' ? 'translatewiki' : 'draft',
      fromAnomaly: Boolean(d.fromAnomaly),
      isRevision: Boolean(d.isRevision),
      suggestedPoints: Number(d.suggestedPoints) || 3,
      awardedPoints: Number(d.awardedPoints) || 0,
      status:
        d.status === 'approved' || d.status === 'rejected' ? d.status : 'pending',
      reviewNote: String(d.reviewNote || ''),
      reviewedBy: String(d.reviewedBy || ''),
      createdAtMs: tsToMs(d.createdAt),
      updatedAtMs: tsToMs(d.updatedAt),
    };
  };

  // Load current user's own submissions (live sync)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;
    const q = query(
      collection(db, 'submissions'),
      where('userId', '==', uid),
      limit(120),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs.map((docSnap) => mapSubmissionDoc(docSnap));
        rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setMySubmissions(rows);
        mySubsLoadedForUidRef.current = uid;
      },
      (error) => {
        console.warn('Gagal memuat kiriman saya:', error);
      },
    );
    return unsub;
  }, [authReady, firebaseUser]);

  // Reviewer/Moderator/Atmin live moderation queue (all users' drafts + translatewiki clicks, newest first)
  useEffect(() => {
    if (!authReady || !firebaseUser || !isReviewer) {
      setAdminSubsError(null);
      return;
    }
    const q = query(collection(db, 'submissions'), limit(500));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs.map((docSnap) => mapSubmissionDoc(docSnap));
        rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setAllSubmissions(rows);
        setAdminSubsError(null);
      },
      (error) => {
        console.warn('Gagal memuat antrean tinjauan:', error);
        setAdminSubsError(formatFriendlyFirestoreError(error));
      },
    );
    return unsub;
  }, [authReady, firebaseUser, isReviewer]);

  // Public live approved translations listener for Glossary (word/phrase frequency pairs)
  useEffect(() => {
    const approvedQuery = query(
      collection(db, 'submissions'),
      where('status', '==', 'approved'),
      limit(500),
    );
    const unsub = onSnapshot(
      approvedQuery,
      (snap) => {
        const rows = snap.docs.map((docSnap) => mapSubmissionDoc(docSnap));
        rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setGlossarySubs(rows);
        setGlossaryLoading(false);
      },
      (error) => {
        console.warn('Glossary approved submissions listener:', error);
        setGlossaryLoading(false);
      },
    );
    return unsub;
  }, []);

  // Public live Orbit Mading bulletin board listener
  useEffect(() => {
    const madingQuery = query(
      collection(db, 'madingPosts'),
      orderBy('createdAt', 'desc'),
      limit(60),
    );
    const unsub = onSnapshot(
      madingQuery,
      (snap) => {
        const rows: MadingPost[] = snap.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          const ts = d.createdAt;
          const createdAtMs =
            ts instanceof Timestamp
              ? ts.toMillis()
              : typeof ts === 'number'
                ? ts
                : Date.now();
          const roleVal = d.authorRole === 'atmin' || d.authorRole === 'admin' ? d.authorRole : 'user';
          const catVal: MadingCategory =
            d.category === 'info' || d.category === 'diskusi' || d.category === 'saran'
              ? d.category
              : 'topik';
          return {
            postId: typeof d.postId === 'string' ? d.postId : docSnap.id,
            authorId: typeof d.authorId === 'string' ? d.authorId : '',
            authorName: typeof d.authorName === 'string' ? d.authorName : 'Pengguna',
            authorRole: roleVal,
            title: typeof d.title === 'string' ? d.title : '',
            body: typeof d.body === 'string' ? d.body : '',
            category: catVal,
            pinned: Boolean(d.pinned),
            createdAtMs,
          };
        });
        rows.sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return b.createdAtMs - a.createdAtMs;
        });
        setMadingPosts(rows);
        setMadingLoading(false);
      },
      (error) => {
        console.warn('Mading posts listener:', error);
        setMadingLoading(false);
      },
    );
    return unsub;
  }, []);

  const handleCreateMadingPost = useCallback(
    async (payload: {title: string; body: string; category: MadingCategory}): Promise<boolean> => {
      if (!firebaseUser) {
        showToast('Silakan masuk dengan Google untuk menempel topik di mading.');
        return false;
      }
      if (isBlockedUser) {
        showToast('Akunmu sedang diblokir dan tidak dapat membuat topik mading.');
        return false;
      }
      const postId = `md_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const authorRole: UserRole = isAtmin
        ? 'atmin'
        : userProfile?.role === 'admin'
          ? 'admin'
          : 'user';
      const authorName = (
        userProfile?.displayName ||
        firebaseUser.displayName ||
        'Kontributor'
      )
        .trim()
        .slice(0, 80);
      try {
        await setDoc(doc(db, 'madingPosts', postId), {
          postId,
          authorId: firebaseUser.uid,
          authorName: authorName || 'Kontributor',
          authorRole,
          title: payload.title.trim().slice(0, 80),
          body: payload.body.trim().slice(0, 500),
          category: payload.category,
          pinned: false,
          createdAt: serverTimestamp(),
        });
        playSfx('save', theme.soundEnabled);
        showToast('Topik berhasil ditempel di Papan Mading!');
        return true;
      } catch (err) {
        console.error('Create mading post error:', err);
        showToast(`Gagal menempel topik: ${formatFriendlyFirestoreError(err)}`);
        return false;
      }
    },
    [firebaseUser, isAtmin, isBlockedUser, showToast, theme.soundEnabled, userProfile],
  );

  const handleDeleteMadingPost = useCallback(
    async (postId: string) => {
      if (!firebaseUser) return;
      try {
        await deleteDoc(doc(db, 'madingPosts', postId));
        playSfx('close', theme.soundEnabled);
        showToast('Topik mading dihapus.');
      } catch (err) {
        console.error('Delete mading post error:', err);
        showToast(`Gagal menghapus topik: ${formatFriendlyFirestoreError(err)}`);
      }
    },
    [firebaseUser, showToast, theme.soundEnabled],
  );

  const handleTogglePinMadingPost = useCallback(
    async (postId: string, nextPinned: boolean) => {
      if (!firebaseUser || !isAtmin) return;
      try {
        await updateDoc(doc(db, 'madingPosts', postId), {pinned: nextPinned});
        playSfx('open', theme.soundEnabled);
        showToast(nextPinned ? 'Topik disematkan di atas mading.' : 'Sematan topik dilepas.');
      } catch (err) {
        console.error('Pin mading post error:', err);
        showToast(`Gagal mengubah sematan: ${formatFriendlyFirestoreError(err)}`);
      }
    },
    [firebaseUser, isAtmin, showToast, theme.soundEnabled],
  );

  // Public live community Bugis UI translation suggestions listener
  useEffect(() => {
    const suggestionsQuery = query(
      collection(db, 'uiSuggestions'),
      orderBy('createdAt', 'desc'),
      limit(150),
    );
    const unsub = onSnapshot(
      suggestionsQuery,
      (snap) => {
        const rows: UiTranslationSuggestion[] = snap.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          const createdTs = d.createdAt;
          const updatedTs = d.updatedAt;
          const createdAtMs =
            createdTs instanceof Timestamp
              ? createdTs.toMillis()
              : typeof createdTs === 'number'
                ? createdTs
                : Date.now();
          const updatedAtMs =
            updatedTs instanceof Timestamp
              ? updatedTs.toMillis()
              : typeof updatedTs === 'number'
                ? updatedTs
                : createdAtMs;
          const catVal: UiSuggestionCategory =
            d.category === 'menu' ||
            d.category === 'button' ||
            d.category === 'technical' ||
            d.category === 'explanation' ||
            d.category === 'other'
              ? d.category
              : 'other';
          const statusVal: UiSuggestionStatus =
            d.status === 'approved' || d.status === 'rejected' ? d.status : 'pending';
          const roleVal: UserRole =
            d.authorRole === 'atmin' || d.authorRole === 'admin' ? d.authorRole : 'user';
          return {
            suggestionId: typeof d.suggestionId === 'string' ? d.suggestionId : docSnap.id,
            itemKey: typeof d.itemKey === 'string' ? d.itemKey : 'custom',
            category: catVal,
            sourceText: typeof d.sourceText === 'string' ? d.sourceText : '',
            suggestedBugis: typeof d.suggestedBugis === 'string' ? d.suggestedBugis : '',
            note: typeof d.note === 'string' ? d.note : '',
            authorId: typeof d.authorId === 'string' ? d.authorId : '',
            authorName: typeof d.authorName === 'string' ? d.authorName : 'Pengguna',
            authorRole: roleVal,
            status: statusVal,
            reviewNote: typeof d.reviewNote === 'string' ? d.reviewNote : '',
            reviewedBy: typeof d.reviewedBy === 'string' ? d.reviewedBy : '',
            createdAtMs,
            updatedAtMs,
          };
        });
        setUiSuggestions(rows);
        setUiSuggestionsLoading(false);
      },
      (error) => {
        console.warn('UI suggestions listener:', error);
        setUiSuggestionsLoading(false);
      },
    );
    return unsub;
  }, []);

  const handleCreateUiSuggestion = useCallback(
    async (payload: {
      itemKey: string;
      category: UiSuggestionCategory;
      sourceText: string;
      suggestedBugis: string;
      note: string;
    }): Promise<boolean> => {
      if (!firebaseUser) {
        showToast('Silakan masuk dengan Google untuk mengirim saran bahasa Bugis.');
        return false;
      }
      if (isBlockedUser) {
        showToast('Akunmu sedang dibatasi dan tidak dapat mengajukan saran.');
        return false;
      }
      const suggestionId = `uis_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const authorRole: UserRole = isAtmin
        ? 'atmin'
        : userProfile?.role === 'admin'
          ? 'admin'
          : 'user';
      const authorName = (
        userProfile?.displayName ||
        firebaseUser.displayName ||
        'Kontributor'
      )
        .trim()
        .slice(0, 80);
      try {
        await setDoc(doc(db, 'uiSuggestions', suggestionId), {
          suggestionId,
          itemKey: payload.itemKey.trim().slice(0, 100) || 'custom',
          category: payload.category,
          sourceText: payload.sourceText.trim().slice(0, 240),
          suggestedBugis: payload.suggestedBugis.trim().slice(0, 240),
          note: payload.note.trim().slice(0, 240),
          authorId: firebaseUser.uid,
          authorName: authorName || 'Kontributor',
          authorRole,
          status: 'pending',
          reviewNote: '',
          reviewedBy: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        playSfx('save', theme.soundEnabled);
        showToast('Saran terjemahan bahasa Bugis berhasil dikirim!');
        return true;
      } catch (err) {
        console.error('Create UI suggestion error:', err);
        showToast(`Gagal mengirim saran: ${formatFriendlyFirestoreError(err)}`);
        return false;
      }
    },
    [firebaseUser, isAtmin, isBlockedUser, showToast, theme.soundEnabled, userProfile],
  );

  const handleReviewUiSuggestion = useCallback(
    async (
      suggestionId: string,
      decision: 'approved' | 'rejected',
      reviewNote: string,
    ) => {
      if (!firebaseUser || !isReviewer) return;
      const reviewerName = (
        userProfile?.displayName ||
        firebaseUser.displayName ||
        (isAtmin ? 'Atmin' : 'Admin')
      )
        .trim()
        .slice(0, 80);
      try {
        await updateDoc(doc(db, 'uiSuggestions', suggestionId), {
          status: decision,
          reviewNote: reviewNote.trim().slice(0, 240),
          reviewedBy: reviewerName,
          updatedAt: serverTimestamp(),
        });
        playSfx('save', theme.soundEnabled);
        showToast(decision === 'approved' ? 'Saran terjemahan disetujui.' : 'Saran terjemahan ditolak.');
      } catch (err) {
        console.error('Review UI suggestion error:', err);
        showToast(`Gagal menyimpan tinjauan: ${formatFriendlyFirestoreError(err)}`);
      }
    },
    [firebaseUser, isAtmin, isReviewer, showToast, theme.soundEnabled, userProfile],
  );

  const handleDeleteUiSuggestion = useCallback(
    async (suggestionId: string) => {
      if (!firebaseUser) return;
      try {
        await deleteDoc(doc(db, 'uiSuggestions', suggestionId));
        playSfx('close', theme.soundEnabled);
        showToast('Saran terjemahan dihapus.');
      } catch (err) {
        console.error('Delete UI suggestion error:', err);
        showToast(`Gagal menghapus saran: ${formatFriendlyFirestoreError(err)}`);
      }
    },
    [firebaseUser, showToast, theme.soundEnabled],
  );

  const refreshAllSubmissions = useCallback(async () => {
    if (!firebaseUser || !isReviewer) return;
    setAdminSubsLoading(true);
    setAdminSubsError(null);
    try {
      const q = query(collection(db, 'submissions'), limit(500));
      const snap = await getDocs(q);
      const rows = snap.docs.map((docSnap) => mapSubmissionDoc(docSnap));
      rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
      setAllSubmissions(rows);
    } catch (error) {
      const msg = formatFriendlyFirestoreError(error);
      setAdminSubsError(msg);
      showToast(`Gagal memuat antrean admin: ${msg}`);
    } finally {
      setAdminSubsLoading(false);
    }
  }, [firebaseUser, isReviewer, showToast]);

  // Fetch live untranslated MediaWiki messages & stats from translatewiki.net via backend proxy
  const fetchLanguageData = useCallback(
    async (targetLang: string, groupId: string, silent = false) => {
      setMessagesLoading(true);
      try {
        const [msgRes, statsRes] = await Promise.all([
          fetch(
            `/api/tw/messages?lang=${encodeURIComponent(targetLang)}&group=${encodeURIComponent(groupId)}&filter=!translated&limit=24`,
          ),
          fetch(`/api/tw/stats?lang=${encodeURIComponent(targetLang)}&group=${encodeURIComponent(groupId)}`),
        ]);

        if (msgRes.ok) {
          const msgJson = (await msgRes.json()) as {
            ok: boolean;
            live: boolean;
            messages?: TranslationMessage[];
          };
          if (msgJson.ok && Array.isArray(msgJson.messages) && msgJson.messages.length > 0) {
            setMessages(msgJson.messages);
            setMessagesLive(true);
            if (!silent) showToast(`Sinkron live ${msgJson.messages.length} pesan ${groupId} (${targetLang}).`);
          } else {
            setMessages(getFallbackMessages(targetLang, groupId));
            setMessagesLive(false);
          }
        } else {
          setMessages(getFallbackMessages(targetLang, groupId));
          setMessagesLive(false);
        }

        if (statsRes.ok) {
          const stJson = (await statsRes.json()) as {
            ok: boolean;
            live: boolean;
            stats?: Omit<LanguageStats, 'isLive'>;
          };
          if (stJson.ok && stJson.stats) {
            setStats({...stJson.stats, isLive: true});
          } else {
            const info = LANGUAGES.find((l) => l.code === targetLang);
            const total = info?.sampleTotal ?? 3200;
            const translated = info?.sampleTranslated ?? 0;
            setStats({
              total,
              translated,
              fuzzy: 0,
              proofread: 0,
              remaining: Math.max(0, total - translated),
              percent: info?.sampleCompletion ?? 0,
              isLive: false,
            });
          }
        }
      } catch {
        setMessages(getFallbackMessages(targetLang, groupId));
        setMessagesLive(false);
      } finally {
        setMessagesLoading(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    void fetchLanguageData(langCode, selectedGroup, true);
  }, [langCode, selectedGroup, fetchLanguageData]);

  // Select untranslated OR already-translated (revision) MediaWiki message for Anomaly
  const pickUntranslatedMessage = useCallback(
    (excludeId?: string | null): TranslationMessage | null => {
      // Build revision candidates from messages that already have a translation or approved submissions
      const approvedMap = new Map<string, SubmissionRecord>();
      const sourceSubs = allSubmissions.length > 0 ? allSubmissions : mySubmissions;
      for (const s of sourceSubs) {
        if (s.status === 'approved' && s.langCode === langCode && s.translatedText.trim()) {
          if (!approvedMap.has(s.messageKey)) approvedMap.set(s.messageKey, s);
        }
      }

      const revisionPool: TranslationMessage[] = [];
      for (const m of messages) {
        if (m.id === excludeId) continue;
        const approvedSub = approvedMap.get(m.key);
        const existingTx = (m.translation || approvedSub?.translatedText || '').trim();
        if (existingTx) {
          revisionPool.push({
            ...m,
            translation: existingTx,
            isRevision: true,
          });
        }
      }

      // ~35% chance to pick an already-translated message as a bonus revision task when available
      if (revisionPool.length > 0 && Math.random() < 0.35) {
        return revisionPool[Math.floor(Math.random() * revisionPool.length)] || revisionPool[0];
      }

      const pool = messages.filter((m) => !((draftsByLang[langCode] || {})[m.id]?.trim()));
      const prioritized = pool.filter((m) => m.priority === 'high');
      const source = prioritized.length > 0 ? prioritized : pool;
      if (source.length > 0) {
        const candidates = excludeId && source.length > 1 ? source.filter((m) => m.id !== excludeId) : source;
        const picked = candidates[Math.floor(Math.random() * candidates.length)] || source[0];
        return {...picked, isRevision: false};
      }
      if (revisionPool.length > 0) {
        return revisionPool[Math.floor(Math.random() * revisionPool.length)] || revisionPool[0];
      }
      return null;
    },
    [messages, draftsByLang, langCode, allSubmissions, mySubmissions],
  );

  const activeAnomalyMessage = useMemo(() => {
    if (anomalyRevisionOverride) return anomalyRevisionOverride;
    if (anomalyMessageId) {
      const found = messages.find((m) => m.id === anomalyMessageId);
      if (found) return found;
    }
    return messages.find((m) => !((currentDrafts[m.id] || '').trim())) || messages[0] || null;
  }, [anomalyRevisionOverride, anomalyMessageId, messages, currentDrafts]);

  // Trigger Anomaly question
  const summonAnomalyQuestion = useCallback(
    (openDrawer = true) => {
      const nextMsg = pickUntranslatedMessage(anomalyMessageId);
      if (nextMsg) {
        setAnomalyMessageId(nextMsg.id);
        setAnomalyRevisionOverride(nextMsg.isRevision ? nextMsg : null);
      }
      setAnomalyPhase('asking');
      setShowAnomalyBanner(true);
      setAnomalyCountdownSec(0);
      playSfx('anomaly', theme.soundEnabled);
      if (openDrawer) {
        setCustomizerOpen(false);
        setRewardsOpen(false);
        setActiveRoom('anomaly');
      }
    },
    [pickUntranslatedMessage, anomalyMessageId, theme.soundEnabled],
  );

  // Real 5-minute Anomaly countdown ticker
  useEffect(() => {
    if (anomalyPaused || anomalyPhase === 'asking') return;
    const timer = window.setInterval(() => {
      setAnomalyCountdownSec((prev) => {
        if (prev <= 1) {
          summonAnomalyQuestion(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [anomalyPaused, anomalyPhase, summonAnomalyQuestion]);

  // Auth actions
  const handleSignIn = async () => {
    setAuthLoading(true);
    try {
      const res = await signInWithPopup(auth, googleProvider);
      isLeavingRef.current = false;
      exitBeaconSentRef.current = false;
      presenceWarnedRef.current = false;
      presenceBackoffUntilRef.current = 0;
      void res.user
        .getIdToken()
        .then((tok) => {
          idTokenRef.current = tok;
        })
        .catch(() => {});
      // Immediately publish online status in central users DB & presence without waiting for React cycle
      writeOwnPresence({...playerPosRef.current, moving: false}, true, res.user);
      writeUserOnlineFlag(res.user.uid, true);
      const email = res.user.email || '';
      if (email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
        showToast('Masuk sebagai Atmin. Selamat mengelola kampung bahari!');
      } else {
        showToast(`Selamat datang, ${res.user.displayName || 'Kontributor'}!`);
      }
    } catch (err) {
      console.error('Auth sign-in error:', err);
      showToast('Login Google dibatalkan atau gagal.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      isLeavingRef.current = true;
      exitBeaconSentRef.current = true;
      if (firebaseUser) {
        const uid = firebaseUser.uid;
        // Optimistically mark self Offline in local directory & online lists immediately
        setAllUsers((prev) =>
          prev.map((u) => (u.uid === uid ? {...u, isOnline: false, lastSeenAtMs: Date.now()} : u)),
        );
        setUserProfile((prev) =>
          prev && prev.uid === uid ? {...prev, isOnline: false, lastSeenAtMs: Date.now()} : prev,
        );
        setOnlineUsers((prev) => {
          const next = prev.filter((p) => p.uid !== uid);
          onlineUsersRef.current = next;
          return next;
        });
        const now = Date.now();
        const otherOnline = new Set<string>();
        onlineUsersRef.current.forEach((p) => {
          if (p.uid !== uid && isPresenceOnline(p, now)) {
            otherOnline.add(p.uid);
          }
        });
        const tempToPurge = chatThreadsRef.current.filter((t) => {
          if (!t.isTemporary) return false;
          const peerUid = t.participantA === uid ? t.participantB : t.participantA;
          return !otherOnline.has(peerUid);
        });
        await Promise.allSettled([
          updateDoc(doc(db, 'users', uid), {
            isOnline: false,
            lastSeenAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
          deleteDoc(doc(db, 'presence', uid)),
          ...tempToPurge.map((t) => deleteTempChatThread(t.threadId)),
        ]);
      }
      idTokenRef.current = '';
      lastPresenceSentRef.current = {sig: '', at: 0};
      await signOut(auth);
      setChatOpen(false);
      setChatSelectedThreadId(null);
      setChatPendingPeer(null);
      if (rewardsTab === 'admin') setRewardsTab('prize');
      setAdminReportOpen(false);
      showToast('Berhasil keluar.');
    } catch {
      isLeavingRef.current = false;
      exitBeaconSentRef.current = false;
      showToast('Gagal keluar akun.');
    }
  };

  // History helpers
  const pushSnapshot = useCallback(() => {
    setHistoryPast((prev) => [...prev.slice(-29), {theme, content, customCss}]);
    setHistoryFuture([]);
  }, [theme, content, customCss]);

  const handleUpdateTheme = (patch: Partial<ThemeConfig>) => {
    // Allow every user to toggle their own local sound effect preference
    const keys = Object.keys(patch);
    if (keys.length === 1 && keys[0] === 'soundEnabled') {
      setTheme((prev) => ({...prev, soundEnabled: Boolean(patch.soundEnabled)}));
      return;
    }
    if (!isAtmin) return;
    pushSnapshot();
    setTheme((prev) => {
      const next = {...prev, ...patch};
      if (patch.anomalyIntervalSec && anomalyPhase === 'searching') {
        setAnomalyCountdownSec(patch.anomalyIntervalSec);
      }
      return next;
    });
  };

  const handleApplyPreset = (presetId: string) => {
    if (!isAtmin) return;
    const preset = PALETTE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    pushSnapshot();
    setTheme((prev) => ({
      ...prev,
      presetId: preset.id,
      isLight: preset.isLight,
      bg: preset.bg,
      spaceBg: preset.spaceBg,
      floorA: preset.floorA,
      floorB: preset.floorB,
      wallTop: preset.wallTop,
      wallFront: preset.wallFront,
      wallTrim: preset.wallTrim,
      panel: preset.panel,
      surface: preset.surface,
      border: preset.border,
      text: preset.text,
      muted: preset.muted,
      accent: preset.accent,
      accentInk: preset.accentInk,
      anomalyMain: preset.anomalyMain,
      anomalyAlt: preset.anomalyAlt,
    }));
  };

  const buildStationSettingsDoc = (overrides: {
    stationLogoUrl?: string;
    stationName?: string;
    theme?: ReturnType<typeof toGlobalThemePayload>;
    uiTitles?: UiTitles;
    lontaraFont?: LontaraFontConfig | null;
    showStaffInLeaderboard?: boolean;
    anomalySkin?: AnomalySkin;
    activeTranslationGroup?: TranslationGroupId;
    activeLangCode?: TargetLangCode;
  }) => {
    const fontToSave =
      overrides.lontaraFont !== undefined ? overrides.lontaraFont : lontaraFontRef.current;
    const base: Record<string, unknown> = {
      stationLogoUrl: (overrides.stationLogoUrl ?? content.stationLogoUrl ?? '').slice(0, 350_000),
      stationName: (overrides.stationName ?? content.stationName.trim() ?? 'Bugwiki 3D').slice(0, 60) || 'Bugwiki 3D',
      theme: overrides.theme ?? toGlobalThemePayload(lastPublishedThemeRef.current || theme),
      uiTitles: sanitizeUiTitles(overrides.uiTitles ?? uiTitlesRef.current),
      showStaffInLeaderboard: overrides.showStaffInLeaderboard ?? showStaffInLeaderboardRef.current,
      anomalySkin: overrides.anomalySkin ?? anomalySkinRef.current,
      activeTranslationGroup: overrides.activeTranslationGroup ?? selectedGroupRef.current,
      activeLangCode: overrides.activeLangCode ?? langCodeRef.current,
      updatedAt: serverTimestamp(),
    };
    if (fontToSave && isValidLontaraFontConfig(fontToSave)) {
      base.lontaraFont = fontToSave;
    }
    return base;
  };

  const assertAtminWriteReady = (actionLabel: string): boolean => {
    if (!isAtmin) {
      showToast(`Hanya Atmin yang dapat ${actionLabel}.`);
      return false;
    }
    if (!auth.currentUser) {
      showToast('Sesi login tidak aktif. Silakan masuk Google kembali.');
      return false;
    }
    if (!auth.currentUser.emailVerified) {
      showToast('Email akun belum terverifikasi. Masuk ulang dengan akun Google terverifikasi.');
      return false;
    }
    return true;
  };

  // Targeted update to settings/station (avoids re-uploading 800KB base64 logo/font on theme saves)
  const writeStationSettingsPatch = async (
    patch: Record<string, unknown>,
    fullOverrides: Parameters<typeof buildStationSettingsDoc>[0],
  ) => {
    const ref = doc(db, 'settings', 'station');
    if (stationDocCheckedRef.current && !stationDocExistsRef.current) {
      await setDoc(ref, buildStationSettingsDoc(fullOverrides));
      stationDocExistsRef.current = true;
      return;
    }
    try {
      await updateDoc(ref, {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      const code = (err as {code?: string})?.code;
      if (code === 'not-found') {
        await setDoc(ref, buildStationSettingsDoc(fullOverrides));
        stationDocExistsRef.current = true;
      } else {
        throw err;
      }
    }
  };

  const handleSaveGlobalTheme = async () => {
    if (!assertAtminWriteReady('menyimpan tema global')) return;
    setSavingGlobalTheme(true);
    const cleanName = (content.stationName.trim() || 'Bugwiki 3D').slice(0, 60);
    const payloadTheme = toGlobalThemePayload(theme);
    const cleanTitles = sanitizeUiTitles({
      ...uiTitlesRef.current,
      anomalyName: content.anomalyName,
      room_home: content.rooms.home.roomTitle,
      room_mediawiki: content.rooms.mediawiki.roomTitle,
      room_languages: content.rooms.languages.roomTitle,
      room_stats: content.rooms.stats.roomTitle,
      room_guide: content.rooms.guide.roomTitle,
      room_sumangeq: content.rooms.sumangeq.roomTitle,
    });
    const showStaff = showStaffInLeaderboardRef.current;
    try {
      await writeStationSettingsPatch(
        {
          stationName: cleanName,
          theme: payloadTheme,
          uiTitles: cleanTitles,
          showStaffInLeaderboard: showStaff,
        },
        {
          stationName: cleanName,
          theme: payloadTheme,
          uiTitles: cleanTitles,
          showStaffInLeaderboard: showStaff,
        },
      );
      const hydrated: ThemeConfig = {...payloadTheme, soundEnabled: theme.soundEnabled};
      lastPublishedThemeRef.current = hydrated;
      uiTitlesRef.current = cleanTitles;
      setUiTitles(cleanTitles);
      setPublishedThemeJson(JSON.stringify(payloadTheme));
      setPublishedStationName(cleanName);
      showToast('Tema global disimpan untuk semua pengguna.');
    } catch (error) {
      console.error('Gagal menyimpan tema global:', error);
      showToast(`Gagal menyimpan tema global: ${formatFriendlyFirestoreError(error)}`);
    } finally {
      setSavingGlobalTheme(false);
    }
  };

  const handleChangeAnomalySkin = async (next: AnomalySkin) => {
    if (!assertAtminWriteReady('mengganti wujud Anomali')) return;
    if (next === anomalySkinRef.current) return;
    const prev = anomalySkinRef.current;
    anomalySkinRef.current = next;
    setAnomalySkin(next);
    try {
      await writeStationSettingsPatch({anomalySkin: next}, {anomalySkin: next});
      const label = ANOMALY_SKIN_OPTIONS.find((o) => o.id === next)?.label || next;
      showToast(`Wujud Anomali diubah ke ${label}.`);
      playSfx('save', theme.soundEnabled);
    } catch (error) {
      console.error('Gagal menyimpan wujud Anomali:', error, {
        path: 'settings/station',
        uid: auth.currentUser?.uid,
        email: auth.currentUser?.email,
        emailVerified: auth.currentUser?.emailVerified,
        skin: next,
      });
      anomalySkinRef.current = prev;
      setAnomalySkin(prev);
      showToast(`Gagal mengubah wujud Anomali: ${formatFriendlyFirestoreError(error)}`);
    }
  };

  const handleSendQuickChat3d = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = quickChatText.trim().slice(0, 140);
    if (!clean) return;
    chatPopupNonceRef.current += 1;
    setChatPopup({
      uid: firebaseUser?.uid || 'guest_player',
      senderName:
        userProfile?.displayName ||
        firebaseUser?.displayName ||
        'Warga Bahari',
      text: clean,
      nonce: chatPopupNonceRef.current,
    });
    setQuickChatText('');
    setQuickChatOpenMobile(false);
    playSfx('save', theme.soundEnabled);
  };

  const handleToggleShowStaffInLeaderboard = async (next: boolean) => {
    if (!assertAtminWriteReady('mengubah pengaturan Leaderboard')) return;
    const prev = showStaffInLeaderboardRef.current;
    showStaffInLeaderboardRef.current = next;
    setShowStaffInLeaderboard(next);
    try {
      await writeStationSettingsPatch(
        {showStaffInLeaderboard: next},
        {showStaffInLeaderboard: next},
      );
      showToast(
        next
          ? 'Poin Admin & Atmin kembali masuk ke Leaderboard.'
          : 'Poin Admin & Atmin tidak masuk ke Leaderboard.',
      );
    } catch (error) {
      console.error('Gagal menyimpan pengaturan showStaffInLeaderboard:', error);
      showStaffInLeaderboardRef.current = prev;
      setShowStaffInLeaderboard(prev);
      showToast(`Gagal menyimpan pengaturan leaderboard: ${formatFriendlyFirestoreError(error)}`);
    }
  };

  const handleChangeGlobalGroup = async (nextGroup: TranslationGroupId) => {
    if (!assertAtminWriteReady('mengubah grup terjemahan global')) return;
    if (nextGroup === selectedGroupRef.current) return;
    const prev = selectedGroupRef.current;
    selectedGroupRef.current = nextGroup;
    setSelectedGroup(nextGroup);
    setSavingGlobalFocus(true);
    try {
      await writeStationSettingsPatch(
        {activeTranslationGroup: nextGroup},
        {activeTranslationGroup: nextGroup},
      );
      const label =
        TRANSLATION_GROUP_OPTIONS.find((g) => g.id === nextGroup)?.label || nextGroup;
      playSfx('save', theme.soundEnabled);
      showToast(`Grup terjemahan global dikunci ke ${label}.`);
    } catch (error) {
      console.error('Gagal menyimpan activeTranslationGroup:', error);
      selectedGroupRef.current = prev;
      setSelectedGroup(prev);
      showToast(`Gagal menyimpan grup terjemahan global: ${formatFriendlyFirestoreError(error)}`);
    } finally {
      setSavingGlobalFocus(false);
    }
  };

  const handleChangeGlobalLang = async (nextLang: TargetLangCode) => {
    if (!assertAtminWriteReady('mengubah target aksara global')) return;
    if (nextLang === langCodeRef.current) return;
    const prev = langCodeRef.current;
    langCodeRef.current = nextLang;
    setLangCode(nextLang);
    setSavingGlobalFocus(true);
    try {
      await writeStationSettingsPatch(
        {activeLangCode: nextLang},
        {activeLangCode: nextLang},
      );
      const label =
        TARGET_LANG_OPTIONS.find((l) => l.code === nextLang)?.label || nextLang;
      playSfx('save', theme.soundEnabled);
      showToast(`Target terjemahan global dikunci ke ${label}.`);
    } catch (error) {
      console.error('Gagal menyimpan activeLangCode:', error);
      langCodeRef.current = prev;
      setLangCode(prev);
      showToast(`Gagal menyimpan target aksara global: ${formatFriendlyFirestoreError(error)}`);
    } finally {
      setSavingGlobalFocus(false);
    }
  };

  const handleSaveGlobalTitle = async (key: UiTitleKey | 'stationName', rawNext: string) => {
    if (!isAtmin) return;
    const cleanVal = rawNext.trim().slice(0, 60);
    if (!cleanVal) return;

    const nextStationName = key === 'stationName' ? cleanVal : (content.stationName.trim() || 'Bugwiki 3D').slice(0, 60);
    const nextTitles: UiTitles =
      key === 'stationName'
        ? sanitizeUiTitles(uiTitlesRef.current)
        : sanitizeUiTitles({...uiTitlesRef.current, [key]: cleanVal});

    // Optimistic local update
    uiTitlesRef.current = nextTitles;
    setUiTitles(nextTitles);
    if (key === 'stationName') {
      setPublishedStationName(cleanVal);
      setContent((prev) => ({...prev, stationName: cleanVal}));
    } else if (key === 'anomalyName') {
      setContent((prev) => ({...prev, anomalyName: cleanVal}));
    } else if (key.startsWith('room_')) {
      const rid = key.replace('room_', '') as Exclude<RoomId, 'anomaly'>;
      setContent((prev) => ({
        ...prev,
        rooms: {...prev.rooms, [rid]: {...prev.rooms[rid], roomTitle: cleanVal}},
      }));
    }

    try {
      await writeStationSettingsPatch(
        {stationName: nextStationName, uiTitles: nextTitles},
        {stationName: nextStationName, uiTitles: nextTitles},
      );
      showToast('Judul disimpan secara global.');
    } catch (error) {
      showToast(`Gagal menyimpan judul: ${formatFriendlyFirestoreError(error)}`);
    }
  };

  const handleSavePublicText = async (rawId: string, rawNext: string) => {
    if (!isAtmin) return;
    const safeId = sanitizeId(rawId);
    const cleanText = rawNext.trim().slice(0, 800);
    if (!safeId || !cleanText) return;

    setPublicTexts((prev) => ({...prev, [safeId]: cleanText}));
    try {
      await setDoc(doc(db, 'texts', safeId), {
        id: safeId,
        text: cleanText,
        isPublic: true,
        updatedAt: serverTimestamp(),
      });
      showToast('Teks disimpan secara global.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `texts/${safeId}`);
    }
  };

  const handleResetButtonLabel = async (rawId: string) => {
    if (!isAtmin) return;
    const safeId = sanitizeId(rawId);
    if (!safeId) return;

    const prevValue = publicTexts[safeId];
    setPublicTexts((prev) => {
      const next = {...prev};
      delete next[safeId];
      return next;
    });
    try {
      await deleteDoc(doc(db, 'texts', safeId));
      showToast('Label tombol dikembalikan ke bawaan.');
    } catch (error) {
      if (prevValue !== undefined) {
        setPublicTexts((prev) => ({...prev, [safeId]: prevValue}));
      }
      handleFirestoreError(error, OperationType.DELETE, `texts/${safeId}`);
    }
  };

  const handleSaveLontaraFont = async (nextFont: LontaraFontConfig | null) => {
    if (!assertAtminWriteReady('mengunggah font Lontara 8-bit')) return;
    const prevFont = lontaraFontRef.current;
    const prevFamily = lontaraFontFamily;

    let appliedFamily: string | null = null;
    try {
      appliedFamily = await applyCustomLontaraFont(nextFont);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'File font Lontara tidak valid.');
      return;
    }

    // Apply immediately in UI state before awaiting Firestore round-trip
    lontaraFontRef.current = nextFont;
    setLontaraFont(nextFont);
    setLontaraFontFamily(appliedFamily);

    try {
      const patch = nextFont ? {lontaraFont: nextFont} : {lontaraFont: null};
      await writeStationSettingsPatch(patch, patch);
      showToast(
        nextFont
          ? `Font Lontara Judul "${nextFont.name}" langsung diterapkan.`
          : 'Font Lontara Judul dikembalikan ke Noto Sans Buginese.',
      );
    } catch (error) {
      console.error('Gagal menyimpan font Lontara Judul:', error);
      lontaraFontRef.current = prevFont;
      setLontaraFont(prevFont);
      setLontaraFontFamily(prevFamily);
      void applyCustomLontaraFont(prevFont).catch(() => {});
      showToast(`Gagal menyimpan font: ${formatFriendlyFirestoreError(error)}`);
    }
  };

  const handleSaveLontaraMacaFont = async (nextFont: LontaraFontConfig | null) => {
    if (!assertAtminWriteReady('mengunggah font Lontara Maca')) return;
    const prevFont = lontaraMacaFontRef.current;
    const prevFamily = lontaraMacaFontFamily;

    let appliedFamily: string | null = null;
    try {
      appliedFamily = await applyCustomLontaraMacaFont(nextFont);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'File font Lontara Maca tidak valid.');
      return;
    }

    // Apply immediately in UI state before awaiting Firestore round-trip
    lontaraMacaFontRef.current = nextFont;
    setLontaraMacaFont(nextFont);
    setLontaraMacaFontFamily(appliedFamily);

    try {
      const ref = doc(db, 'settings', 'lontaraMaca');
      if (nextFont) {
        await setDoc(ref, {
          name: nextFont.name,
          format: nextFont.format,
          dataUrl: nextFont.dataUrl,
          updatedAt: serverTimestamp(),
        });
        showToast(`Font Lontara Paragraf "${nextFont.name}" langsung diterapkan.`);
      } else {
        await deleteDoc(ref);
        showToast('Font Lontara Paragraf dikembalikan ke Noto Sans Buginese.');
      }
    } catch (error) {
      console.error('Gagal menyimpan font Lontara Maca:', error);
      lontaraMacaFontRef.current = prevFont;
      setLontaraMacaFont(prevFont);
      setLontaraMacaFontFamily(prevFamily);
      void applyCustomLontaraMacaFont(prevFont).catch(() => {});
      showToast(`Gagal menyimpan font Lontara Maca: ${formatFriendlyFirestoreError(error)}`);
    }
  };

  const handleSaveStationLogo = async (logoUrl: string): Promise<boolean> => {
    if (!assertAtminWriteReady('mengunggah logo kampung')) return false;
    if (logoUrl.length > 350_000) {
      showToast('Ukuran logo terlalu besar (maks 350 KB base64). Gunakan gambar lebih kecil.');
      return false;
    }
    const prevLogo = content.stationLogoUrl;
    const cleanLogo = logoUrl;
    setContent((prev) => ({...prev, stationLogoUrl: cleanLogo || undefined}));
    try {
      await writeStationSettingsPatch(
        {stationLogoUrl: cleanLogo},
        {stationLogoUrl: cleanLogo},
      );
      showToast(cleanLogo ? 'Logo kampung diperbarui secara global.' : 'Logo kampung dihapus.');
      return true;
    } catch (error) {
      console.error('Gagal menyimpan logo kampung:', error);
      setContent((prev) => ({...prev, stationLogoUrl: prevLogo}));
      showToast(`Gagal menyimpan logo: ${formatFriendlyFirestoreError(error)}`);
      return false;
    }
  };

  const handleUpdateContent = (next: CustomContent) => {
    if (!isAtmin) return;
    const logoChanged = next.stationLogoUrl !== content.stationLogoUrl;
    if (logoChanged && next.stationLogoUrl && next.stationLogoUrl.length > 350_000) {
      showToast('Ukuran logo terlalu besar untuk disimpan. Pilih gambar lebih ringan.');
      return;
    }
    pushSnapshot();
    setContent(next);
    if (logoChanged) {
      void handleSaveStationLogo(next.stationLogoUrl || '');
    }
  };

  const handleUpdateCss = (css: string) => {
    if (!isAtmin) return;
    setCustomCss(css);
  };

  const handleUndo = () => {
    if (!isAtmin || historyPast.length === 0) return;
    const prev = historyPast[historyPast.length - 1];
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [{theme, content, customCss}, ...f]);
    setTheme(prev.theme);
    setContent(prev.content);
    setCustomCss(prev.customCss);
    showToast('Perubahan diurungkan.');
  };

  const handleRedo = () => {
    if (!isAtmin || historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((p) => [...p, {theme, content, customCss}]);
    setTheme(next.theme);
    setContent(next.content);
    setCustomCss(next.customCss);
    showToast('Perubahan diulangi.');
  };

  const handleResetStudio = () => {
    if (!isAtmin) return;
    pushSnapshot();
    setTheme({...DEFAULT_THEME, soundEnabled: theme.soundEnabled});
    setContent((prev) => ({...DEFAULT_CONTENT, stationLogoUrl: prev.stationLogoUrl}));
    setCustomCss('');
    setAnomalyCountdownSec(DEFAULT_THEME.anomalyIntervalSec);
    showToast('Tampilan dikembalikan ke bawaan (klik Simpan Global untuk menerapkan ke semua).');
  };

  // Room navigation handler
  const handleSelectRoom = useCallback(
    (room: RoomId) => {
      if (isBlockedUser) {
        showToast('Mode inspect aktif — hanya Leaderboard, pengguna online & aktivitas NPC.');
        return;
      }
      setCustomizerOpen(false);
      setRewardsOpen(false);
      setActiveRoom(room);
      if (room === 'anomaly') {
        if (!anomalyMessageId) {
          const picked = pickUntranslatedMessage(null);
          if (picked) setAnomalyMessageId(picked.id);
        }
        setShowAnomalyBanner(false);
        playSfx('anomaly', theme.soundEnabled);
      } else {
        playSfx('open', theme.soundEnabled);
      }
    },
    [isBlockedUser, showToast, anomalyMessageId, pickUntranslatedMessage, theme.soundEnabled],
  );

  const handleJumpRoom = (room: RoomId) => {
    if (isBlockedUser) {
      showToast('Mode inspect aktif — hanya Leaderboard, pengguna online & aktivitas NPC.');
      return;
    }
    setTeleportTarget({room, nonce: Date.now()});
    handleSelectRoom(room);
  };

  const openRewardsDrawer = (tab: RewardsTab = 'prize') => {
    if (isBlockedUser) {
      showToast('Mode inspect aktif — menu poin & kiriman dinonaktifkan.');
      return;
    }
    setActiveRoom(null);
    setAdminReportOpen(false);
    setCustomizerOpen(false);
    setRewardsTab(tab);
    setRewardsOpen(true);
    playSfx('open', theme.soundEnabled);
  };

  const openUploadStudio = (tab: CustomizerTab = 'theme') => {
    if (!isAtmin) {
      showToast('Hanya Atmin yang dapat mengakses Upload Logo, Font & Tema.');
      return;
    }
    setActiveRoom(null);
    setRewardsOpen(false);
    setAdminReportOpen(false);
    setCustomizerTab(tab);
    setCustomizerOpen(true);
    playSfx('open', theme.soundEnabled);
  };

  const closePromoModal = () => {
    setPromoOpen(false);
    try {
      sessionStorage.setItem(SESSION_KEY_PROMO, '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleToggleMusic = () => {
    if (musicPlaying) {
      stopDreamcoreMusic();
      setMusicPlaying(false);
    } else {
      const ok = startDreamcoreMusic();
      setMusicPlaying(ok);
      if (ok) showToast('Musik retro dreamcore space aktif.');
    }
  };

  // Explicit Firestore submission sync helper (never fails silently)
  const submitDraftToFirestore = useCallback(
    async (
      meta: {
        messageId: string;
        langCode: string;
        groupId: string;
        key: string;
        source: string;
        translateUrl: string;
        channel: SubmissionChannel;
        fromAnomaly: boolean;
        isRevision: boolean;
      },
      translatedText: string,
      opts?: {silent?: boolean},
    ): Promise<boolean> => {
      if (!firebaseUser) return false;
      const trimmed = translatedText.trim();
      if (!trimmed) return false;

      const anomalyBonusEligible = meta.fromAnomaly && anomalyBonusUsedToday < ANOMALY_DAILY_BONUS_LIMIT;
      const breakdown = calculateSuggestedPoints(meta.source, meta.channel, anomalyBonusEligible);
      const suggestedPoints = Math.max(1, Math.min(30, breakdown.totalPoints + (meta.isRevision ? REVISION_BONUS_POINTS : 0)));
      const safeLangCode = (meta.langCode || 'bug').trim().slice(0, 16) || 'bug';
      const safeGroupId = (meta.groupId || 'mediawiki').trim().slice(0, 60) || 'mediawiki';
      const safeKey = (meta.key || meta.messageId || 'msg').trim().slice(0, 160) || 'msg';
      const safeSource = (meta.source || safeKey).trim().slice(0, 1200) || safeKey;
      const safeTranslateUrl = (meta.translateUrl || buildTranslateWikiUrl(safeLangCode)).trim().slice(0, 500) || buildTranslateWikiUrl('bug');
      const safeDisplayName = (userProfile?.displayName || firebaseUser.displayName || 'Kontributor').trim().slice(0, 80) || 'Kontributor';
      const safeCampaignId = sanitizeId(activeCampaign.id) || 'default_campaign';
      const subId = sanitizeId(`${firebaseUser.uid.slice(0, 12)}_${safeLangCode}_${safeKey}`) || sanitizeId(`sub_${Date.now()}`);
      const subRef = doc(db, 'submissions', subId);

      setSyncStatusByMsg((prev) => ({
        ...prev,
        [meta.messageId]: {status: 'syncing'},
      }));

      try {
        const existingSnap = await getDoc(subRef);
        if (existingSnap.exists()) {
          const cur = existingSnap.data();
          if (cur.status === 'pending') {
            await updateDoc(subRef, {
              translatedText: trimmed.slice(0, 2000),
              channel: meta.channel,
              updatedAt: serverTimestamp(),
            });
            setSyncStatusByMsg((prev) => ({
              ...prev,
              [meta.messageId]: {status: 'synced'},
            }));
            if (!opts?.silent) showToast('Kiriman diperbarui & terkirim ke admin.');
          } else if (cur.status === 'rejected') {
            await updateDoc(subRef, {
              translatedText: trimmed.slice(0, 2000),
              channel: meta.channel,
              status: 'pending',
              awardedPoints: 0,
              reviewNote: '',
              reviewedBy: '',
              updatedAt: serverTimestamp(),
            });
            setSyncStatusByMsg((prev) => ({
              ...prev,
              [meta.messageId]: {status: 'synced'},
            }));
            if (!opts?.silent) showToast('Perbaikan dikirim ulang ke antrean admin.');
          } else {
            setSyncStatusByMsg((prev) => ({
              ...prev,
              [meta.messageId]: {status: 'synced'},
            }));
            if (!opts?.silent) {
              showToast('Terjemahan ini sudah diterima admin.');
            }
          }
        } else {
          await setDoc(subRef, {
            submissionId: subId,
            userId: firebaseUser.uid,
            displayName: safeDisplayName,
            campaignId: safeCampaignId,
            langCode: safeLangCode,
            groupId: safeGroupId,
            messageKey: safeKey,
            sourceText: safeSource,
            translatedText: trimmed.slice(0, 2000),
            translateUrl: safeTranslateUrl,
            channel: meta.channel,
            fromAnomaly: Boolean(meta.fromAnomaly),
            isRevision: Boolean(meta.isRevision),
            suggestedPoints,
            awardedPoints: 0,
            status: 'pending',
            reviewNote: '',
            reviewedBy: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setSyncStatusByMsg((prev) => ({
            ...prev,
            [meta.messageId]: {status: 'synced'},
          }));
          if (!opts?.silent) {
            const capNote =
              meta.fromAnomaly && !anomalyBonusEligible
                ? ` · kuota bonus Anomali ${ANOMALY_DAILY_BONUS_LIMIT}×/hari habis`
                : '';
            showToast(
              `Terkirim ke admin (est. +${suggestedPoints} poin${meta.isRevision ? ' termasuk revisi' : ''}${capNote}).`,
            );
          }
        }
        return true;
      } catch (error) {
        const msg = formatFriendlyFirestoreError(error);
        console.warn(`Gagal kirim submission ${subId}:`, error);
        setSyncStatusByMsg((prev) => ({
          ...prev,
          [meta.messageId]: {status: 'failed', error: msg},
        }));
        if (!opts?.silent) showToast(`Gagal mengirim ke admin: ${msg}`);
        return false;
      }
    },
    [firebaseUser, userProfile?.displayName, activeCampaign.id, anomalyBonusUsedToday, showToast],
  );

  // Auto-sync pre-existing legacy local drafts once when user signs in with Google
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    if (autoSyncedUidRef.current === firebaseUser.uid) return;
    if (mySubsLoadedForUidRef.current !== firebaseUser.uid) return;

    autoSyncedUidRef.current = firebaseUser.uid;
    const existingKeys = new Set(mySubmissions.map((s) => `${s.langCode}::${s.messageKey}`));
    const pendingItems: LocalDraftMeta[] = [];

    for (const [lCode, draftMap] of Object.entries(draftsByLang)) {
      const metaMap = draftMetaByLang[lCode] || {};
      for (const [msgId, rawText] of Object.entries(draftMap)) {
        const trimmed = (rawText || '').trim();
        if (!trimmed) continue;
        const mMeta = metaMap[msgId];
        const fallbackMsg = !mMeta ? messages.find((m) => m.id === msgId) : undefined;
        const key = mMeta?.key || fallbackMsg?.key;
        if (!key) continue;
        if (existingKeys.has(`${lCode}::${key}`)) continue;

        pendingItems.push({
          messageId: msgId,
          key,
          groupId: mMeta?.groupId || fallbackMsg?.groupId || 'mediawiki',
          groupLabel: mMeta?.groupLabel || fallbackMsg?.groupLabel || 'MediaWiki',
          langCode: mMeta?.langCode || lCode || 'bug',
          source: mMeta?.source || fallbackMsg?.source || key,
          translateUrl: mMeta?.translateUrl || fallbackMsg?.translateUrl || buildTranslateWikiUrl(lCode),
          text: trimmed,
          channel: mMeta?.channel || 'draft',
          fromAnomaly: Boolean(mMeta?.fromAnomaly),
          isRevision: Boolean(mMeta?.isRevision),
        });
      }
    }

    if (pendingItems.length === 0) return;

    void (async () => {
      let okCount = 0;
      let failCount = 0;
      for (const item of pendingItems.slice(0, 20)) {
        const ok = await submitDraftToFirestore(
          {
            messageId: item.messageId,
            langCode: item.langCode || 'bug',
            groupId: item.groupId,
            key: item.key,
            source: item.source,
            translateUrl: item.translateUrl,
            channel: item.channel,
            fromAnomaly: item.fromAnomaly,
            isRevision: Boolean(item.isRevision),
          },
          item.text,
          {silent: true},
        );
        if (ok) okCount += 1;
        else failCount += 1;
      }
      if (okCount > 0 && failCount === 0) {
        showToast(`${okCount} draf lokal otomatis disinkronkan ke admin.`);
      } else if (failCount > 0) {
        showToast(`${failCount} draf lokal gagal dikirim ke admin. Buka pesan bertanda gagal untuk Kirim ulang.`);
      }
    })();
  }, [authReady, firebaseUser, mySubmissions, draftsByLang, draftMetaByLang, messages, submitDraftToFirestore, showToast]);

  // Save draft locally AND submit to Firestore pending review queue (requires Google login)
  const handleSaveDraft = (
    message: TranslationMessage,
    text: string,
    fromAnomaly = false,
    channel: SubmissionChannel = 'draft',
  ) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    // Logged-out users cannot save drafts (only external translatewiki.net link)
    if (!firebaseUser) {
      showToast('Masuk Google terlebih dahulu untuk menyimpan draf & mendapat poin.');
      return;
    }

    if (channel === 'translatewiki' && !userProfile?.translatewikiId?.trim()) {
      showToast('Isi ID translatewiki.net di Profil terlebih dahulu untuk mengirim ke Wiki.');
      return;
    }

    setDraftsByLang((prev) => ({
      ...prev,
      [langCode]: {
        ...(prev[langCode] || {}),
        [message.id]: trimmed,
      },
    }));
    setDraftMetaByLang((prev) => ({
      ...prev,
      [langCode]: {
        ...(prev[langCode] || {}),
        [message.id]: {
          messageId: message.id,
          key: message.key,
          groupId: message.groupId,
          groupLabel: message.groupLabel,
          langCode,
          source: message.source,
          translateUrl: message.translateUrl,
          text: trimmed,
          channel,
          fromAnomaly,
          isRevision: Boolean(message.isRevision),
        },
      },
    }));
    playSfx('save', theme.soundEnabled);

    if (fromAnomaly) {
      setAnomalyPhase('calm');
      setShowAnomalyBanner(false);
      setAnomalyCountdownSec(theme.anomalyIntervalSec);
      const nextMsg = pickUntranslatedMessage(message.id);
      setAnomalyMessageId(nextMsg?.id || null);
      setAnomalyRevisionOverride(nextMsg?.isRevision ? nextMsg : null);
      window.setTimeout(() => {
        setAnomalyPhase('searching');
      }, 6500);
    }

    void submitDraftToFirestore(
      {
        messageId: message.id,
        langCode,
        groupId: message.groupId,
        key: message.key,
        source: message.source,
        translateUrl: message.translateUrl,
        channel,
        fromAnomaly,
        isRevision: Boolean(message.isRevision),
      },
      trimmed,
    );
  };

  const handleRetrySync = (message: TranslationMessage) => {
    if (!firebaseUser) {
      showToast('Masuk Google terlebih dahulu untuk mengirim ulang.');
      return;
    }
    const existingText = (currentDrafts[message.id] || '').trim();
    if (!existingText) return;
    const mMeta = (draftMetaByLang[langCode] || {})[message.id];
    void submitDraftToFirestore(
      {
        messageId: message.id,
        langCode,
        groupId: mMeta?.groupId || message.groupId,
        key: mMeta?.key || message.key,
        source: mMeta?.source || message.source,
        translateUrl: mMeta?.translateUrl || message.translateUrl,
        channel: mMeta?.channel || 'draft',
        fromAnomaly: Boolean(mMeta?.fromAnomaly),
        isRevision: Boolean(mMeta?.isRevision || message.isRevision),
      },
      existingText,
    );
  };

  // Moderator / Atmin review handler (auto-reject duplicate accepted translations + referral +11 reward at 22 approved)
  const handleReviewSubmission = async (
    sub: SubmissionRecord,
    decision: 'approved' | 'rejected' | 'pending',
    awardedPoints: number,
    note: string,
  ) => {
    if (!firebaseUser || !isReviewer) return;

    const normTarget = normalizeTranslationText(sub.translatedText);

    // Check if an identical translation for the same messageKey & langCode is ALREADY approved
    if (decision === 'approved' && normTarget) {
      const existingApprovedDup = allSubmissions.find(
        (other) =>
          other.submissionId !== sub.submissionId &&
          other.status === 'approved' &&
          other.langCode === sub.langCode &&
          other.messageKey === sub.messageKey &&
          normalizeTranslationText(other.translatedText) === normTarget,
      );
      if (existingApprovedDup) {
        try {
          await updateDoc(doc(db, 'submissions', sub.submissionId), {
            status: 'rejected',
            awardedPoints: 0,
            reviewNote: 'Ditolak otomatis: terjemahan sama persis dengan kiriman yang sudah diterima.',
            reviewedBy: firebaseUser.uid,
            updatedAt: serverTimestamp(),
          });
          showToast('Ditolak otomatis: terjemahan sama dengan yang sudah diterima admin.');
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `submissions/${sub.submissionId}`);
        }
        return;
      }
    }

    const clampedPts = decision === 'approved' ? Math.max(0, Math.min(30, Math.round(awardedPoints))) : 0;
    const prevApproved = sub.status === 'approved';
    const nextApproved = decision === 'approved';
    const deltaPoints = clampedPts - (prevApproved ? sub.awardedPoints : 0);
    const deltaCount = (nextApproved ? 1 : 0) - (prevApproved ? 1 : 0);

    try {
      const targetUserRef = doc(db, 'users', sub.userId);
      const userSnap = await getDoc(targetUserRef);
      const batch = writeBatch(db);
      batch.update(doc(db, 'submissions', sub.submissionId), {
        status: decision,
        awardedPoints: clampedPts,
        reviewNote: note.trim().slice(0, 400),
        reviewedBy: decision === 'pending' ? '' : firebaseUser.uid,
        updatedAt: serverTimestamp(),
      });

      // Auto-reject any OTHER pending duplicates with the same normalized translation
      let autoRejectedCount = 0;
      if (decision === 'approved' && normTarget) {
        const pendingDups = allSubmissions.filter(
          (other) =>
            other.submissionId !== sub.submissionId &&
            other.status === 'pending' &&
            other.langCode === sub.langCode &&
            other.messageKey === sub.messageKey &&
            normalizeTranslationText(other.translatedText) === normTarget,
        );
        for (const dup of pendingDups.slice(0, 25)) {
          batch.update(doc(db, 'submissions', dup.submissionId), {
            status: 'rejected',
            awardedPoints: 0,
            reviewNote: `Ditolak otomatis: terjemahan sama dengan kiriman ${sub.displayName} yang sudah diterima.`,
            reviewedBy: firebaseUser.uid,
            updatedAt: serverTimestamp(),
          });
          autoRejectedCount += 1;
        }
      }

      let referralAwardedNow = false;
      if (userSnap.exists() && (deltaPoints !== 0 || deltaCount !== 0)) {
        const uData = userSnap.data();
        const nextTotalPts = Math.max(0, Math.min(1_000_000, (Number(uData.approvedPoints) || 0) + deltaPoints));
        const nextTotalCount = Math.max(0, Math.min(100_000, (Number(uData.approvedCount) || 0) + deltaCount));
        const userPatch: Record<string, unknown> = {
          approvedPoints: nextTotalPts,
          approvedCount: nextTotalCount,
          updatedAt: serverTimestamp(),
        };

        // Check static referral milestone (22 approved translations -> +11 pts for referrer)
        const refUid = typeof uData.referredByUid === 'string' ? uData.referredByUid.trim() : '';
        const alreadyRewarded = Boolean(uData.referralRewarded);
        if (
          decision === 'approved' &&
          refUid &&
          refUid !== sub.userId &&
          !alreadyRewarded &&
          nextTotalCount >= REFERRAL_TARGET_TRANSLATIONS
        ) {
          const referrerRef = doc(db, 'users', refUid);
          const referrerSnap = await getDoc(referrerRef);
          if (referrerSnap.exists()) {
            const rData = referrerSnap.data();
            batch.update(referrerRef, {
              approvedPoints: Math.min(1_000_000, (Number(rData.approvedPoints) || 0) + REFERRAL_BONUS_POINTS),
              updatedAt: serverTimestamp(),
            });
            userPatch.referralRewarded = true;
            referralAwardedNow = true;
          }
        }

        batch.update(targetUserRef, userPatch);
      }

      await batch.commit();
      playSfx('save', theme.soundEnabled);
      const extraMsgs: string[] = [];
      if (autoRejectedCount > 0) extraMsgs.push(`${autoRejectedCount} duplikat ditolak otomatis`);
      if (referralAwardedNow) extraMsgs.push(`bonus referal +${REFERRAL_BONUS_POINTS} poin cair`);
      const suffix = extraMsgs.length > 0 ? ` · ${extraMsgs.join(', ')}` : '';
      showToast(
        decision === 'approved'
          ? `Diterima (+${clampedPts} poin untuk ${sub.displayName})${suffix}.`
          : decision === 'rejected'
            ? `Kiriman ${sub.displayName} ditolak (0 poin).`
            : `Kiriman ${sub.displayName} dikembalikan ke status menunggu.`,
      );
      void refreshLeaderboard();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `submissions/${sub.submissionId}`);
    }
  };

  const handleResubmitRejected = async (sub: SubmissionRecord, nextText: string): Promise<boolean> => {
    if (!firebaseUser) return false;
    const trimmed = nextText.trim();
    if (!trimmed) return false;
    try {
      await updateDoc(doc(db, 'submissions', sub.submissionId), {
        translatedText: trimmed.slice(0, 2000),
        channel: sub.channel,
        status: 'pending',
        awardedPoints: 0,
        reviewNote: '',
        reviewedBy: '',
        updatedAt: serverTimestamp(),
      });
      showToast('Perbaikan berhasil dikirim ulang ke antrean admin.');
      return true;
    } catch (error) {
      showToast(`Gagal mengirim ulang: ${formatFriendlyFirestoreError(error)}`);
      return false;
    }
  };

  const handleMarkSubmissionSent = async (sub: SubmissionRecord) => {
    if (!userProfile?.translatewikiId?.trim()) {
      showToast('Isi ID translatewiki.net di Profil terlebih dahulu.');
      return;
    }
    try {
      await updateDoc(doc(db, 'submissions', sub.submissionId), {
        channel: 'translatewiki',
        updatedAt: serverTimestamp(),
      });
      showToast('Status ditandai sudah dikirim ke translatewiki.net.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `submissions/${sub.submissionId}`);
    }
  };

  const handleDeleteSubmission = async (sub: SubmissionRecord) => {
    try {
      if (isAtmin && sub.status === 'approved' && sub.awardedPoints > 0) {
        const targetUserRef = doc(db, 'users', sub.userId);
        const userSnap = await getDoc(targetUserRef);
        const batch = writeBatch(db);
        batch.delete(doc(db, 'submissions', sub.submissionId));
        if (userSnap.exists()) {
          const uData = userSnap.data();
          batch.update(targetUserRef, {
            approvedPoints: Math.max(0, (Number(uData.approvedPoints) || 0) - sub.awardedPoints),
            approvedCount: Math.max(0, (Number(uData.approvedCount) || 0) - 1),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } else {
        await deleteDoc(doc(db, 'submissions', sub.submissionId));
      }
      showToast('Kiriman dihapus.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `submissions/${sub.submissionId}`);
    }
  };

  const handleSaveCampaign = async (campaign: CampaignPeriod) => {
    if (!assertAtminWriteReady('menyimpan periode & foto hadiah')) {
      throw new Error('Tidak memiliki izin Atmin aktif.');
    }
    if (campaign.imageUrl.length > 350_000) {
      throw new Error('Ukuran foto hadiah terlalu besar. Pilih gambar yang lebih ringan.');
    }
    const cid = sanitizeId(campaign.id);
    const ref = doc(db, 'campaigns', cid);
    const payload = {
      title: campaign.title.trim().slice(0, 100),
      prizeName: campaign.prizeName.trim().slice(0, 100),
      prizeValueIdr: Math.max(0, Math.min(10_000_000, Number(campaign.prizeValueIdr) || 0)),
      targetPoints: Math.max(1, Math.min(100_000, Math.round(Number(campaign.targetPoints) || 1))),
      periodStart: campaign.periodStart.trim().slice(0, 20),
      periodEnd: campaign.periodEnd.trim().slice(0, 20),
      description: campaign.description.trim().slice(0, 500),
      imageUrl: campaign.imageUrl,
      isActive: Boolean(campaign.isActive),
      updatedAt: serverTimestamp(),
    };
    try {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        await updateDoc(ref, payload);
      } else {
        await setDoc(ref, {
          id: cid,
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      if (payload.isActive) {
        const previouslyActive = campaigns.filter((c) => c.id !== cid && c.isActive);
        await Promise.all(
          previouslyActive.map((old) =>
            updateDoc(doc(db, 'campaigns', sanitizeId(old.id)), {
              isActive: false,
              updatedAt: serverTimestamp(),
            }).catch((err) => {
              console.warn('Gagal menonaktifkan periode lama:', old.id, err);
            }),
          ),
        );
      }
      const savedCampaign: CampaignPeriod = {
        id: cid,
        title: payload.title,
        prizeName: payload.prizeName,
        prizeValueIdr: payload.prizeValueIdr,
        targetPoints: payload.targetPoints,
        periodStart: payload.periodStart,
        periodEnd: payload.periodEnd,
        description: payload.description,
        imageUrl: payload.imageUrl,
        isActive: payload.isActive,
      };
      setCampaigns((prev) => {
        const others = prev
          .filter((c) => c.id !== cid)
          .map((c) => (payload.isActive ? {...c, isActive: false} : c));
        return [savedCampaign, ...others];
      });
    } catch (error) {
      console.error('Gagal menyimpan periode hadiah:', error);
      throw new Error(formatFriendlyFirestoreError(error));
    }
  };

  // Profile, Referral, Role Switch (atmin), and End Event & Reset Points (atmin) handlers
  const handleUpdateOwnProfile = async (patch: {
    dialect: string;
    translatewikiId: string;
    gender?: UserGender;
  }) => {
    if (!firebaseUser) return;
    try {
      const payload: Record<string, unknown> = {
        dialect: patch.dialect.trim().slice(0, 60),
        translatewikiId: patch.translatewikiId.trim().slice(0, 80),
        updatedAt: serverTimestamp(),
      };
      if (patch.gender === 'male' || patch.gender === 'female') {
        payload.gender = patch.gender;
        setGuestGender(patch.gender);
        try {
          localStorage.setItem(STORAGE_KEY_GENDER, patch.gender);
        } catch {
          // ignore
        }
      }
      await updateDoc(doc(db, 'users', firebaseUser.uid), payload);
      writeOwnPresence({...playerPosRef.current, moving: false}, true);
      showToast('Profil berhasil disimpan.');
      void refreshLeaderboard();
    } catch (error) {
      const msg = formatFriendlyFirestoreError(error);
      showToast(`Gagal menyimpan profil: ${msg}`);
    }
  };

  const handleChangeGender = (next: UserGender) => {
    setGuestGender(next);
    try {
      localStorage.setItem(STORAGE_KEY_GENDER, next);
    } catch {
      // ignore
    }
    if (firebaseUser && !isAtmin && !userProfile?.isBlocked) {
      setUserProfile((prev) => (prev ? {...prev, gender: next} : prev));
      void updateDoc(doc(db, 'users', firebaseUser.uid), {
        gender: next,
        updatedAt: serverTimestamp(),
      }).catch((err) => {
        console.warn('Gagal simpan gender:', err);
      });
      writeOwnPresence({...playerPosRef.current, moving: false}, true);
    }
    showToast(
      next === 'female'
        ? 'Karakter Bugis Perempuan: hiasan rambut emas & baju bodo.'
        : 'Karakter Bugis Pria: songkok garis emas & jas tutup.',
    );
  };

  const handleApplyReferralCode = async (rawCode: string) => {
    if (!firebaseUser || !userProfile) return;
    const code = rawCode.trim().toUpperCase();
    if (!code) return;
    if (userProfile.referredByCode) {
      showToast('Kode referal sudah pernah digunakan.');
      return;
    }
    if (code === (userProfile.referralCode || getStaticReferralCode(firebaseUser.uid))) {
      showToast('Tidak dapat menggunakan kode referal sendiri.');
      return;
    }
    try {
      const q = query(
        collection(db, 'users'),
        where('approvedPoints', '>=', 0),
        where('referralCode', '==', code),
        limit(1),
      );
      const snap = await getDocs(q);
      if (snap.empty) {
        showToast('Kode referal tidak ditemukan.');
        return;
      }
      const referrerDoc = snap.docs[0];
      const referrerUid = referrerDoc.id;
      if (referrerUid === firebaseUser.uid) {
        showToast('Tidak dapat menggunakan kode referal sendiri.');
        return;
      }
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        referredByCode: code,
        referredByUid: referrerUid,
        updatedAt: serverTimestamp(),
      });
      showToast(
        `Kode referal terpasang! Pengajak akan menerima +${REFERRAL_BONUS_POINTS} poin setelah ${REFERRAL_TARGET_TRANSLATIONS} terjemahanmu diterima.`,
      );
    } catch (error) {
      showToast(`Gagal memakai kode referal: ${formatFriendlyFirestoreError(error)}`);
    }
  };

  const handleToggleUserRole = async (target: UserProfile, nextRole: Exclude<UserRole, 'atmin'>) => {
    if (!isAtmin || !firebaseUser) return;
    if (target.role === 'atmin') {
      showToast('Status Atmin utama tidak bisa diubah dari sini.');
      return;
    }
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', target.uid), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
      const adminMarkerRef = doc(db, 'admins', target.uid);
      if (nextRole === 'admin') {
        batch.set(adminMarkerRef, {
          uid: target.uid,
          addedAt: serverTimestamp(),
        });
      } else {
        batch.delete(adminMarkerRef);
      }
      await batch.commit();
      setAllUsers((prev) => prev.map((u) => (u.uid === target.uid ? {...u, role: nextRole} : u)));
      setLeaderboard((prev) => prev.map((u) => (u.uid === target.uid ? {...u, role: nextRole} : u)));
      showToast(
        nextRole === 'admin'
          ? `${target.displayName} sekarang Admin (bisa memeriksa laporan).`
          : `${target.displayName} dikembalikan menjadi User biasa.`,
      );
    } catch (error) {
      showToast(`Gagal mengubah peran: ${formatFriendlyFirestoreError(error)}`);
    }
  };

  const handleToggleUserBlock = async (target: UserProfile, blocked: boolean) => {
    if (!isAtmin || !firebaseUser) return;
    if (target.role === 'atmin' || target.uid === firebaseUser.uid) {
      showToast('Akun Atmin tidak dapat diblokir.');
      return;
    }
    try {
      await updateDoc(doc(db, 'users', target.uid), {
        isBlocked: blocked,
        updatedAt: serverTimestamp(),
      });
      setAllUsers((prev) => prev.map((u) => (u.uid === target.uid ? {...u, isBlocked: blocked} : u)));
      setLeaderboard((prev) => prev.map((u) => (u.uid === target.uid ? {...u, isBlocked: blocked} : u)));
      showToast(
        blocked
          ? `${target.displayName} diblokir (mode inspect saja).`
          : `Blokir ${target.displayName} dibuka.`,
      );
    } catch (error) {
      showToast(`Gagal mengubah status blokir: ${formatFriendlyFirestoreError(error)}`);
    }
  };

  const handleEndEventAndReset = async (eventTitle: string) => {
    if (!isAtmin || !firebaseUser) return;
    const cleanTitle = eventTitle.trim().slice(0, 120) || activeCampaign.title || 'Laporan Event Bugwiki 3D';
    try {
      const usersSnap = await getDocs(
        query(collection(db, 'users'), where('approvedPoints', '>=', 0), limit(500)),
      );
      const allUsersList = usersSnap.docs.map((docSnap) =>
        mapUserDoc(docSnap.id, docSnap.data() as Record<string, unknown>),
      );

      const topUsers = [...allUsersList]
        .filter((u) => {
          if (!(u.approvedPoints > 0 || u.approvedCount > 0)) return false;
          if (!showStaffInLeaderboardRef.current && (u.role === 'atmin' || u.role === 'admin')) {
            return false;
          }
          return true;
        })
        .sort((a, b) => b.approvedCount - a.approvedCount || b.approvedPoints - a.approvedPoints)
        .slice(0, 15)
        .map((u) => ({
          uid: u.uid,
          displayName: u.displayName,
          dialect: u.dialect || '',
          approvedPoints: u.approvedPoints,
          approvedCount: u.approvedCount,
        }));

      const glossary = computeGlossaryStats(allSubmissions, 60);
      const totalApproved = allSubmissions.filter((s) => s.status === 'approved').length;
      const totalRejected = allSubmissions.filter((s) => s.status === 'rejected').length;
      const reportId = sanitizeId(`event_${Date.now()}`);

      await setDoc(doc(db, 'eventReports', reportId), {
        id: reportId,
        title: cleanTitle,
        isPublic: true,
        totalSubmissions: allSubmissions.length,
        totalApproved,
        totalRejected,
        topUsers,
        glossary,
        endedAt: serverTimestamp(),
      });

      // Reset points & approvedCount for all users in batches of up to 400
      const docsToReset = usersSnap.docs.filter((d) => {
        const data = d.data();
        return (Number(data.approvedPoints) || 0) > 0 || (Number(data.approvedCount) || 0) > 0;
      });
      for (let i = 0; i < docsToReset.length; i += 400) {
        const chunk = docsToReset.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const uDoc of chunk) {
          batch.update(uDoc.ref, {
            approvedPoints: 0,
            approvedCount: 0,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }

      playSfx('save', theme.soundEnabled);
      showToast(`Event "${cleanTitle}" diakhiri. Laporan tersimpan & poin semua pengguna direset.`);
      void refreshLeaderboard();
    } catch (error) {
      showToast(`Gagal mengakhiri event: ${formatFriendlyFirestoreError(error)}`);
    }
  };

  // Bugis exclusive: switching to any non-Bugis language redirects straight to translatewiki.net
  const handleSelectLanguage = (code: string) => {
    const cleanCode = code.trim().toLowerCase();
    if (cleanCode === 'bug' || cleanCode === 'bug-bugi') {
      if (isAtmin) {
        void handleChangeGlobalLang(cleanCode);
      } else {
        const label =
          TARGET_LANG_OPTIONS.find((l) => l.code === langCodeRef.current)?.label ||
          langCodeRef.current;
        playSfx('talk', theme.soundEnabled);
        showToast(`Target terjemahan dikunci global oleh Atmin ke ${label}.`);
      }
      return;
    }
    if (!cleanCode) return;
    const url = buildTranslateWikiUrl(cleanCode, selectedGroup);
    window.open(url, '_blank', 'noopener,noreferrer');
    showToast(`Membuka translatewiki.net untuk bahasa ${cleanCode}.`);
  };

  const handleCopyBeforeOfficial = (text: string) => {
    if (!text.trim()) return;
    navigator.clipboard
      ?.writeText(text)
      .then(() => showToast('Teks disalin — silakan tempel di translatewiki.net.'))
      .catch(() => {
        // ignore clipboard permission errors
      });
  };

  // Exports
  const handleExportHtml = () => {
    const html = buildStandaloneHtml(
      theme,
      content,
      activeLang,
      messages,
      currentDrafts,
      customCss,
      lontaraMacaFont,
    );
    downloadTextFile(`orbitwiki-${activeLang.code}.html`, html, 'text/html;charset=utf-8');
    showToast('File HTML mandiri diunduh.');
  };

  const handleCopyCss = async () => {
    const snippet = buildCssSnippet(theme, customCss);
    try {
      await navigator.clipboard.writeText(snippet);
      showToast('CSS kustom disalin ke clipboard.');
    } catch {
      downloadTextFile('orbitwiki-theme.css', snippet, 'text/css;charset=utf-8');
      showToast('CSS kustom diunduh sebagai file.');
    }
  };

  const handleExportTranslations = () => {
    const payload = {
      language: activeLang.code,
      languageName: activeLang.name,
      exportedAt: new Date().toISOString(),
      drafts: messages
        .filter((m) => Boolean(currentDrafts[m.id]))
        .map((m) => ({
          group: m.groupId,
          key: m.key,
          source: m.source,
          translation: currentDrafts[m.id],
          translateUrl: m.translateUrl,
        })),
    };
    downloadTextFile(
      `mediawiki-drafts-${activeLang.code}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
    showToast('Draf terjemahan JSON diunduh.');
  };

  // Quick logo validation helper when user uploads via CustomizerPanel
  const handleCustomizerUpdateContent = (next: CustomContent) => {
    if (next.stationLogoUrl && next.stationLogoUrl.length > 350_000) {
      showToast('Gunakan gambar logo lebih kecil agar tersimpan ke server.');
      return;
    }
    handleUpdateContent(next);
  };

  // Touch D-Pad helper
  const setPadDir = (dir: keyof VirtualInput, active: boolean) => {
    virtualInputRef.current[dir] = active;
  };

  const headingFont = 'font-pixel';
  const userPoints = userProfile?.approvedPoints ?? 0;
  const targetPoints = activeCampaign.targetPoints || DEFAULT_TARGET_POINTS;
  const progressPct = Math.min(100, Math.round((userPoints / Math.max(1, targetPoints)) * 1000) / 10);
  const pendingAdminCount = allSubmissions.filter((s) => s.status === 'pending').length;

  return (
    <EditableTextProvider
      isAdmin={isAtmin}
      texts={publicTexts}
      saveText={(id, next) => void handleSavePublicText(id, next)}
      deleteText={(id) => void handleResetButtonLabel(id)}
    >
      <div className="crt-viewport-shell">
        <div
          className="crt-tube-screen"
          style={{backgroundColor: theme.spaceBg, color: theme.text}}
        >
        {/* Dynamic user custom CSS injection */}
        {customCss.trim() && <style id="orbitwiki-custom-css">{customCss}</style>}

        {/* Global curved CRT glass reflection & fine scanline sheen covering 3D + entire dashboard */}
        <div className="crt-glass-overlay" aria-hidden="true" />

      {/* Slim Unified Frutiger Aero Bahari × 3D Wood Top Bar */}
      <header
        className="wood-deck-bar z-30 flex h-12 shrink-0 items-center justify-between gap-2 px-3 md:px-4"
        style={{backgroundColor: theme.panel, borderBottom: `2px solid ${theme.border}`}}
      >
        {/* Left: Station logo + name */}
        <button
          type="button"
          onClick={() => {
            setActiveRoom(null);
            setRewardsOpen(false);
            setCustomizerOpen(false);
          }}
          className={`${headingFont} inline-flex min-w-0 shrink-0 items-center gap-2 whitespace-nowrap text-sm tracking-tight md:text-base`}
          style={{color: theme.accent}}
        >
          {content.stationLogoUrl ? (
            <img
              src={content.stationLogoUrl}
              alt=""
              className="h-7 w-7 shrink-0 rounded-md object-contain"
              style={{backgroundColor: theme.surface, border: `1.5px solid ${theme.border}`}}
            />
          ) : (
            <span
              className="wood-icon-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
              style={{color: theme.accent}}
              aria-hidden="true"
            >
              <Ship className="h-4 w-4" />
            </span>
          )}
          <span className="flex items-baseline gap-1.5">
            <EditableTitle
              value={content.stationName}
              isAdmin={isAtmin}
              onSave={(next) => void handleSaveGlobalTitle('stationName', next)}
            />
            <span className="hidden text-[11px] font-semibold opacity-75 sm:inline" style={{color: theme.muted}}>
              Chat 3D Bahari
            </span>
          </span>
        </button>

        {/* Right: Admin Online pill + Single Organized Menu + Account */}
        <div className="flex shrink-0 items-center gap-1.5">
          {isBlockedUser && (
            <div
              className="hidden items-center gap-1 rounded px-2 py-1 text-[10px] font-semibold sm:inline-flex"
              style={{
                backgroundColor: 'rgba(127, 29, 29, 0.9)',
                color: '#fecaca',
                border: '1px solid #b84f5c',
              }}
            >
              <Ban className="h-3 w-3 shrink-0" />
              <span>Inspect</span>
            </div>
          )}

          {/* Online Admin status pill */}
          <button
            type="button"
            onClick={() => {
              if (isBlockedUser) {
                setSelectedProfileUid(null);
                setUsersModalOpen(true);
                void refreshLeaderboard();
                return;
              }
              const firstStaff = onlineStaffList.find((s) => s.uid !== firebaseUser?.uid);
              if (firstStaff && firebaseUser) {
                handleStartChatWithPeer({
                  uid: firstStaff.uid,
                  displayName: firstStaff.displayName,
                  role: firstStaff.role,
                });
              } else {
                setActiveRoom(null);
                setRewardsOpen(false);
                setCustomizerOpen(false);
                setChatOpen(true);
                playSfx('open', theme.soundEnabled);
              }
            }}
            className="pixel-btn inline-flex h-8 items-center gap-1.5 px-2.5 text-[11px] font-bold"
            style={{
              backgroundColor: theme.isLight ? 'rgba(232, 249, 255, 0.92)' : theme.surface,
              color: onlineStaffList.length > 0 ? '#0f766e' : theme.muted,
              borderColor: onlineStaffList.length > 0 ? '#0d9488' : theme.border,
            }}
            title={
              onlineStaffList.length > 0
                ? `${onlineStaffList.length} Admin online — klik untuk chat DM`
                : 'Belum ada Admin online'
            }
          >
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{backgroundColor: onlineStaffList.length > 0 ? '#14b8a6' : '#7b8e99'}}
            />
            <span className="hidden sm:inline">
              {onlineStaffList.length > 0 ? `Admin (${onlineStaffList.length})` : 'Offline'}
            </span>
            <span className="sm:hidden">{onlineStaffList.length}</span>
          </button>

          {/* Single Consolidated Menu Popover */}
          <div ref={quickMenuRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setAccountMenuOpen(false);
                setQuickMenuOpen((v) => !v);
              }}
              aria-expanded={quickMenuOpen}
              aria-haspopup="menu"
              className="pixel-btn inline-flex h-8 items-center gap-1.5 px-2.5 text-xs font-bold"
              style={{
                backgroundColor: quickMenuOpen ? theme.accent : theme.surface,
                color: quickMenuOpen ? theme.accentInk : theme.text,
                borderColor: quickMenuOpen ? theme.accent : theme.border,
              }}
              aria-label="Buka Menu"
            >
              <Menu className="h-3.5 w-3.5" style={{color: quickMenuOpen ? theme.accentInk : theme.accent}} />
              <span>Menu</span>
            </button>

            {quickMenuOpen && (
              <div
                role="menu"
                className="wood-panel absolute right-0 mt-2 w-[268px] overflow-hidden rounded-xl"
                style={{
                  backgroundColor: theme.panel,
                  color: theme.text,
                  borderColor: theme.border,
                  zIndex: 60,
                }}
              >
                <div className="wood-header flex items-center justify-between px-3 py-2 text-[11px] font-bold" style={{color: theme.accent}}>
                  <span className="inline-flex items-center gap-1.5">
                    <Compass className="h-3.5 w-3.5" />
                    Menu Kampung Bugis
                  </span>
                  <span className="font-mono text-[10px] opacity-80">{activeLang.code}</span>
                </div>

                <div className="studio-scroll max-h-[72vh] space-y-2.5 overflow-y-auto p-2.5">
                  {/* Primary features grid */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {!isBlockedUser && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setQuickMenuOpen(false);
                          handleJumpRoom('mediawiki');
                        }}
                        className="pixel-btn flex items-center gap-1.5 px-2.5 py-2 text-left text-xs font-bold"
                        style={{backgroundColor: theme.accent, color: theme.accentInk, borderColor: theme.border}}
                      >
                        <Languages className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{uiTitles.navTranslate || 'Terjemah'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setQuickMenuOpen(false);
                        setLeaderboardOpen(true);
                        void refreshLeaderboard();
                        playSfx('open', theme.soundEnabled);
                      }}
                      className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:opacity-85"
                      style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
                    >
                      <Trophy className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
                      <span className="truncate">
                        Leaderboard{totalUsersCount !== null ? ` (${totalUsersCount})` : ''}
                      </span>
                    </button>
                    {!isBlockedUser && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setQuickMenuOpen(false);
                          handleJumpRoom('languages');
                        }}
                        className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:opacity-85"
                        style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
                      >
                        <Compass className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
                        <span className="truncate">Bahasa ({activeLang.code})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setQuickMenuOpen(false);
                        setMadingOpen(true);
                        playSfx('open', theme.soundEnabled);
                      }}
                      className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:opacity-85"
                      style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
                    >
                      <ClipboardList className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
                      <span className="truncate">Mading</span>
                    </button>
                    {!isBlockedUser && (
                      <>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setQuickMenuOpen(false);
                            openRewardsDrawer('prize');
                          }}
                          className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:opacity-85"
                          style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
                        >
                          <Gift className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
                          <span className="truncate">Poin &amp; Hadiah</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setQuickMenuOpen(false);
                            setGlossaryOpen(true);
                            playSfx('open', theme.soundEnabled);
                          }}
                          className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:opacity-85"
                          style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
                        >
                          <BookOpen className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
                          <span className="truncate">Glosari</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setQuickMenuOpen(false);
                        setUiSuggestionsOpen(true);
                        playSfx('open', theme.soundEnabled);
                      }}
                      className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:opacity-85"
                      style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
                    >
                      <Languages className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
                      <span className="truncate">Saran Bugis</span>
                    </button>
                    {!isBlockedUser && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setQuickMenuOpen(false);
                          setActiveRoom(null);
                          setRewardsOpen(false);
                          setCustomizerOpen(false);
                          setChatOpen(true);
                          playSfx('open', theme.soundEnabled);
                        }}
                        className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:opacity-85"
                        style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
                      >
                        <MessageSquare className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
                        <span className="truncate">
                          Chat DM{unreadChatCount > 0 ? ` (${unreadChatCount})` : ''}
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Secondary utilities */}
                  <div className="grid grid-cols-3 gap-1 border-t pt-2" style={{borderColor: theme.border}}>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleToggleMusic}
                      className="flex flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-[10px] font-semibold hover:opacity-85"
                      style={{backgroundColor: theme.surface, color: musicPlaying ? theme.anomalyMain : theme.muted, border: `1px solid ${theme.border}`}}
                    >
                      {musicPlaying ? <Music className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                      <span>{musicPlaying ? 'Musik ON' : 'Musik'}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setQuickMenuOpen(false);
                        setAboutOpen(true);
                        playSfx('open', theme.soundEnabled);
                      }}
                      className="flex flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-[10px] font-semibold hover:opacity-85"
                      style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
                    >
                      <Info className="h-3.5 w-3.5" style={{color: theme.accent}} />
                      <span>Tentang</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setQuickMenuOpen(false);
                        setTutorialOpen(true);
                        playSfx('open', theme.soundEnabled);
                      }}
                      className="flex flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-[10px] font-semibold hover:opacity-85"
                      style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
                    >
                      <HelpCircle className="h-3.5 w-3.5" style={{color: theme.accent}} />
                      <span>Panduan</span>
                    </button>
                  </div>

                  {/* Character gender quick switch for non-Atmin */}
                  {!isAtmin && (
                    <div className="border-t pt-2" style={{borderColor: theme.border}}>
                      <div className="mb-1 text-[10px] font-bold" style={{color: theme.muted}}>
                        Karakter Bugis
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            handleChangeGender('male');
                            setQuickMenuOpen(false);
                          }}
                          className="rounded-lg px-2 py-1.5 text-[11px] font-bold"
                          style={{
                            backgroundColor: currentUserGender === 'male' ? theme.accent : theme.surface,
                            color: currentUserGender === 'male' ? theme.accentInk : theme.text,
                            border: `1px solid ${theme.border}`,
                          }}
                        >
                          Pria
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleChangeGender('female');
                            setQuickMenuOpen(false);
                          }}
                          className="rounded-lg px-2 py-1.5 text-[11px] font-bold"
                          style={{
                            backgroundColor: currentUserGender === 'female' ? theme.accent : theme.surface,
                            color: currentUserGender === 'female' ? theme.accentInk : theme.text,
                            border: `1px solid ${theme.border}`,
                          }}
                        >
                          Perempuan
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Admin / Atmin Section */}
                  {(isReviewer || isAtmin) && (
                    <div className="space-y-1.5 border-t pt-2" style={{borderColor: theme.border}}>
                      <div className="text-[10px] font-bold" style={{color: theme.muted}}>
                        {isAtmin ? 'Panel Atmin' : 'Panel Admin'}
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {isReviewer && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setQuickMenuOpen(false);
                              setActiveRoom(null);
                              setRewardsOpen(false);
                              setCustomizerOpen(false);
                              setAdminReportOpen(true);
                              playSfx('open', theme.soundEnabled);
                            }}
                            className="flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold"
                            style={{backgroundColor: theme.surface, color: theme.accent, border: `1px solid ${theme.border}`}}
                          >
                            <ShieldCheck className="h-3 w-3 shrink-0" />
                            <span>Admin{pendingAdminCount > 0 ? ` (${pendingAdminCount})` : ''}</span>
                          </button>
                        )}
                        {isAtmin && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setQuickMenuOpen(false);
                              openUploadStudio('dialog');
                            }}
                            className="flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold"
                            style={{backgroundColor: theme.accent, color: theme.accentInk}}
                          >
                            <ImagePlus className="h-3 w-3 shrink-0" />
                            <span>NPC &amp; Papan</span>
                          </button>
                        )}
                      </div>
                      {isAtmin && (
                        <>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setQuickMenuOpen(false);
                              openRewardsDrawer('admin');
                            }}
                            className="flex w-full items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold"
                            style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
                          >
                            <Award className="h-3 w-3 shrink-0" style={{color: theme.accent}} />
                            <span>Kelola Hadiah &amp; Upload Foto</span>
                          </button>
                          <div className="pt-0.5 text-[10px] font-semibold" style={{color: theme.muted}}>
                            Wujud Anomali
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {ANOMALY_SKIN_OPTIONS.map((opt) => {
                              const active = anomalySkin === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => {
                                    void handleChangeAnomalySkin(opt.id);
                                  }}
                                  className="rounded-lg px-1.5 py-1 text-[10px] font-bold"
                                  style={{
                                    backgroundColor: active ? theme.accent : theme.surface,
                                    color: active ? theme.accentInk : theme.text,
                                    border: `1px solid ${active ? theme.accent : theme.border}`,
                                  }}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Account / Sign In */}
          {firebaseUser ? (
            <div ref={accountMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setQuickMenuOpen(false);
                  setAccountMenuOpen((v) => !v);
                }}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                className="pixel-btn inline-flex h-8 items-center gap-1.5 px-2 text-xs font-semibold"
                style={{
                  backgroundColor: accountMenuOpen ? theme.accent : theme.surface,
                  color: accountMenuOpen ? theme.accentInk : theme.text,
                  borderColor: accountMenuOpen ? theme.accent : isAtmin ? '#dc2626' : theme.border,
                }}
                title="Menu Akun"
              >
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
                  style={{
                    backgroundColor: isAtmin ? '#1f2937' : isReviewer ? '#f8fafc' : theme.panel,
                    color: isAtmin ? '#fca5a5' : isReviewer ? '#dc2626' : theme.accent,
                    border: `1px solid ${isAtmin || isReviewer ? '#ef4444' : theme.border}`,
                  }}
                >
                  {(userProfile?.displayName || firebaseUser.displayName || 'U').slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden max-w-[88px] truncate sm:inline">
                  {userProfile?.displayName || firebaseUser.displayName || 'Akun'}
                </span>
                <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${accountMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  className="wood-panel absolute right-0 mt-2 w-56 overflow-hidden rounded-xl"
                  style={{
                    backgroundColor: theme.panel,
                    color: theme.text,
                    borderColor: theme.border,
                    zIndex: 60,
                  }}
                >
                  <div className="wood-header px-3 py-2.5" style={{borderBottom: `1px solid ${theme.border}`}}>
                    <div className="flex items-center gap-1.5">
                      <Anchor className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
                      <span className="truncate text-xs font-bold">
                        {userProfile?.displayName || firebaseUser.displayName || 'Kontributor'}
                      </span>
                      {(isAtmin || isReviewer) && (
                        <span
                          className="shrink-0 rounded px-1 py-0.5 text-[9px] font-bold"
                          style={{
                            backgroundColor: isAtmin ? '#1f2937' : '#f8fafc',
                            color: isAtmin ? '#fca5a5' : '#dc2626',
                            border: '1px solid #ef4444',
                          }}
                        >
                          {isAtmin ? 'Atmin' : 'Admin'}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 truncate text-[10px]" style={{color: theme.muted}}>
                      {firebaseUser.email || ''}
                    </div>
                  </div>
                  <div className="p-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setSelectedProfileUid(firebaseUser.uid);
                        setUsersModalOpen(true);
                        void refreshLeaderboard();
                        playSfx('open', theme.soundEnabled);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-sky-500/10"
                    >
                      <UserIcon className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
                      <span>Profil Saya</span>
                    </button>
                    {!isBlockedUser && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          openRewardsDrawer(isReviewer ? 'admin' : 'prize');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-sky-500/10"
                      >
                        <Award className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
                        <span>Poin Saya ({userPoints.toLocaleString('id-ID')})</span>
                      </button>
                    )}
                    {isAtmin && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          openUploadStudio('theme');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-sky-500/10"
                      >
                        <ImagePlus className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
                        <span>Font, NPC &amp; Papan Nama</span>
                      </button>
                    )}
                    <div className="my-1 border-t" style={{borderColor: theme.border}} />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        void handleSignOut();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-red-500/15"
                      style={{color: '#b91c1c'}}
                    >
                      <LogOut className="h-3.5 w-3.5 shrink-0" />
                      <span>{getButtonLabel(publicTexts, 'btn_header_logout')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled={authLoading}
              onClick={() => void handleSignIn()}
              className="pixel-btn inline-flex h-8 items-center gap-1.5 whitespace-nowrap px-3 text-xs font-bold disabled:opacity-60"
              style={{backgroundColor: theme.accent, color: theme.accentInk}}
            >
              <LogIn className="h-3.5 w-3.5" />
              {getButtonLabel(publicTexts, 'btn_header_login')}
            </button>
          )}
        </div>
      </header>

  {/* Main Interactive Space Station Canvas Stage */}
  <main className="relative min-h-0 flex-1 overflow-hidden">
    <StationCanvas
      theme={theme}
      content={displayContent}
      signLabels={signLabels}
      lontaraFontFamily={lontaraFontFamily}
      lontaraMacaFontFamily={lontaraMacaFontFamily}
      activeRoom={activeRoom}
      anomalyPhase={anomalyPhase}
      anomalyCountdownSec={anomalyCountdownSec}
      anomalySkin={anomalySkin}
      chatPopup={chatPopup}
      virtualInputRef={virtualInputRef}
      teleportTarget={teleportTarget}
      onlineUsers={onlineUsers}
      registeredUsers={allUsers.length > 0 ? allUsers : leaderboard}
      currentUserUid={firebaseUser?.uid}
      currentUserRole={isAtmin ? 'atmin' : userProfile?.role || 'user'}
      currentUserGender={currentUserGender}
      currentUserLabel={userProfile?.displayName || firebaseUser?.displayName || undefined}
      onSelectRoom={handleSelectRoom}
      onNearEntityChange={setNearEntity}
      onNearBoardChange={setNearBoard}
      onOpenMading={() => {
        setMadingOpen(true);
        playSfx('open', theme.soundEnabled);
      }}
      onOpenLeaderboard={() => {
        setLeaderboardOpen(true);
        void refreshLeaderboard();
        playSfx('open', theme.soundEnabled);
      }}
      madingCount={madingPosts.length}
      onStepSound={() => playSfx('step', theme.soundEnabled)}
      onPlayerMove={handlePlayerMove}
      onSelectOnlineUser={(uid) => {
        setSelectedProfileUid(uid);
        setUsersModalOpen(true);
        void refreshLeaderboard();
      }}
    />

    {/* Minimal floating status chip (Anomaly timer + Music) leaving the 3D village unobstructed */}
    <div className="pointer-events-none absolute top-2.5 left-3 z-20 flex items-center gap-1.5">
      <div
        className="wood-deck-bar pointer-events-auto flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px]"
        style={{
          backgroundColor: 'rgba(232, 249, 255, 0.9)',
          border: `1.5px solid ${theme.border}`,
        }}
      >
        {!isBlockedUser && (
          <>
            <button
              type="button"
              onClick={() => handleJumpRoom('anomaly')}
              className={`font-mono font-semibold tabular-nums hover:underline ${
                anomalyPhase === 'asking' ? 'anomaly-glitch-badge' : ''
              }`}
              style={{color: anomalyPhase === 'asking' ? theme.anomalyAlt : theme.anomalyMain}}
              title={displayContent.anomalyName}
            >
              {displayContent.anomalyName}{' '}
              {anomalyPhase === 'asking' ? '!' : formatClock(anomalyCountdownSec)}
            </button>
            <span aria-hidden="true" style={{color: theme.border}}>·</span>
          </>
        )}
        <button
          type="button"
          onClick={handleToggleMusic}
          className="inline-flex items-center transition-opacity hover:opacity-100"
          style={{color: musicPlaying ? theme.anomalyMain : theme.muted}}
          aria-label={musicPlaying ? 'Matikan musik' : 'Nyalakan musik'}
          title={musicPlaying ? 'Musik: ON' : 'Musik: OFF'}
        >
          {musicPlaying ? <Music className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 opacity-80" />}
        </button>
      </div>
    </div>

        {/* Anomaly 5-minute alert callout */}
        {!isBlockedUser && showAnomalyBanner && activeRoom !== 'anomaly' && !customizerOpen && !rewardsOpen && !promoOpen && !leaderboardOpen && (
          <div
            className="wood-panel anomaly-glitch-badge absolute top-12 left-3 right-3 z-20 flex max-w-sm items-center justify-between gap-3 rounded px-3 py-2 text-xs md:right-auto"
            style={{
              backgroundColor: theme.panel,
              borderColor: theme.anomalyAlt,
            }}
          >
            <div className="flex min-w-0 items-center gap-2">
              {content.stationLogoUrl && (
                <img src={content.stationLogoUrl} alt="" className="h-6 w-6 shrink-0 rounded-sm object-contain" />
              )}
              <div className="min-w-0">
                <div className="font-pixel text-[11px]" style={{color: theme.anomalyMain}}>
                  {displayContent.anomalyName}
                </div>
                <div className="truncate" style={{color: theme.text}}>
                  <EditableText id="anomaly_banner_subtitle" fallback="Pertanyaan bonus +2 poin" /> ({activeLang.code})
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowAnomalyBanner(false);
                  handleSelectRoom('anomaly');
                }}
                className="rounded px-2.5 py-1 font-semibold"
                style={{backgroundColor: theme.accent, color: theme.accentInk}}
              >
                Jawab
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAnomalyBanner(false);
                  setAnomalyPhase('searching');
                  setAnomalyCountdownSec(theme.anomalyIntervalSec);
                }}
                className="px-1.5 py-1 opacity-75 hover:opacity-100"
                style={{color: theme.muted}}
              >
                Nanti
              </button>
            </div>
          </div>
        )}

        {/* Compact Desktop Bottom-Left Translate + Points Pill (unobstructed 3D stage!) */}
        {!activeRoom && !customizerOpen && !rewardsOpen && !isBlockedUser && (
          <div className="pointer-events-auto absolute bottom-3 left-3 z-10 hidden items-center gap-1.5 md:flex">
            <button
              type="button"
              onClick={() => handleJumpRoom('mediawiki')}
              className="pixel-btn inline-flex h-10 items-center gap-1.5 px-3.5 text-xs font-bold"
              style={{backgroundColor: theme.accent, color: theme.accentInk}}
            >
              <Languages className="h-4 w-4 shrink-0" />
              <EditableTitle
                value={uiTitles.ctaStart || 'Terjemah'}
                isAdmin={isAtmin}
                onSave={(next) => void handleSaveGlobalTitle('ctaStart', next)}
              />
            </button>
            <button
              type="button"
              onClick={() => openRewardsDrawer('prize')}
              className="pixel-btn inline-flex h-10 items-center gap-1.5 px-3 text-xs font-bold"
              style={{
                backgroundColor: 'rgba(232, 249, 255, 0.94)',
                color: theme.text,
                borderColor: theme.border,
              }}
              title={`Progres hadiah ${activeCampaign.prizeName} (${progressPct}%)`}
            >
              <Award className="h-4 w-4 shrink-0" style={{color: theme.accent}} />
              <span className="font-mono tabular-nums">
                {userPoints}/{targetPoints}
              </span>
            </button>
          </div>
        )}

        {/* Floating Bottom-Center Quick Chat 3D Composer Dock (Desktop) */}
        {!activeRoom && !customizerOpen && !rewardsOpen && !madingOpen && !leaderboardOpen && !chatOpen && (
          <form
            data-no-auto-edit="true"
            onSubmit={handleSendQuickChat3d}
            className="aero-dock pointer-events-auto absolute bottom-3 left-1/2 z-10 hidden w-[min(480px,calc(100vw-540px))] min-w-[300px] -translate-x-1/2 items-center gap-2 p-2 md:flex"
            aria-label="Chat 3D langsung di atas karakter"
          >
            <MessageSquare className="ml-1.5 h-4.5 w-4.5 shrink-0" style={{color: theme.accent}} />
            <input
              type="text"
              value={quickChatText}
              onChange={(e) => setQuickChatText(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              maxLength={140}
              placeholder="Ketik Chat 3D di atas karakter..."
              className="min-w-0 flex-1 bg-transparent px-1.5 py-1 text-base outline-none placeholder:opacity-70 md:text-sm"
              style={{color: theme.text}}
            />
            <button
              type="submit"
              disabled={!quickChatText.trim()}
              className="aero-send-btn inline-flex h-9 shrink-0 items-center gap-1.5 px-3.5 text-sm font-bold disabled:opacity-45"
              style={{backgroundColor: theme.accent, color: theme.accentInk}}
              title="Kirim popup chat 3D di atas karakter"
            >
              <Send className="h-4 w-4" />
              <span>Kirim</span>
            </button>
          </form>
        )}

        {/* Desktop bottom-right Daftar Pengguna, Karakter Bugis & Online menu icon */}
        {!activeRoom && !customizerOpen && !rewardsOpen && (
          <div className="pointer-events-auto absolute right-3 bottom-3 z-10 hidden items-center gap-2 md:flex">
            {!isAtmin && (
              <div
                className="pixel-btn inline-flex items-center gap-0.5 p-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: theme.isLight ? 'rgba(232, 249, 255, 0.94)' : 'rgba(18, 48, 68, 0.92)',
                  borderColor: theme.border,
                }}
                role="group"
                aria-label="Pilih karakter Pria atau Perempuan"
              >
                <button
                  type="button"
                  onClick={() => handleChangeGender('male')}
                  className="rounded px-2 py-1.5 transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: currentUserGender === 'male' ? theme.accent : 'transparent',
                    color: currentUserGender === 'male' ? theme.accentInk : theme.muted,
                  }}
                  title="Pria: Songkok hitam garis emas & jas tutup"
                >
                  Pria
                </button>
                <button
                  type="button"
                  onClick={() => handleChangeGender('female')}
                  className="rounded px-2 py-1.5 transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: currentUserGender === 'female' ? theme.accent : 'transparent',
                    color: currentUserGender === 'female' ? theme.accentInk : theme.muted,
                  }}
                  title="Perempuan: Hiasan rambut emas & baju bodo"
                >
                  Perempuan
                </button>
              </div>
            )}
            {!isBlockedUser && (
              <button
                type="button"
                onClick={() => {
                  setActiveRoom(null);
                  setRewardsOpen(false);
                  setCustomizerOpen(false);
                  setChatOpen(true);
                  playSfx('open', theme.soundEnabled);
                }}
                className="pixel-btn relative inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-transform hover:scale-[1.03]"
                style={{
                  backgroundColor: theme.isLight ? 'rgba(232, 249, 255, 0.94)' : 'rgba(18, 48, 68, 0.92)',
                  color: theme.text,
                  borderColor: unreadChatCount > 0 ? theme.accent : theme.border,
                }}
                aria-label="Obrolan Online"
                title="Chat DM ke Atmin/Admin & Pengguna Online"
              >
                <MessageSquare className="h-4 w-4" style={{color: theme.accent}} />
                <span>DM</span>
                {unreadChatCount > 0 && (
                  <span className="ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[10px] font-bold text-white">
                    {unreadChatCount}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedProfileUid(null);
                setUsersModalOpen(true);
                void refreshLeaderboard();
                playSfx('open', theme.soundEnabled);
              }}
              className="pixel-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-transform hover:scale-[1.03]"
              style={{
                backgroundColor: theme.isLight ? 'rgba(232, 249, 255, 0.94)' : 'rgba(18, 48, 68, 0.92)',
                color: theme.text,
                borderColor: theme.border,
              }}
              aria-label="Daftar Pengguna dan Profil"
              title="Daftar Pengguna, Online & Profil"
            >
              <Users className="h-4 w-4" style={{color: theme.accent}} />
              <span>Warga</span>
            </button>
          </div>
        )}

        {/* Proximity interaction prompt on desktop (sits cleanly above Quick Chat 3D dock) */}
        {(nearBoard || (!isBlockedUser && nearEntity)) && !activeRoom && !customizerOpen && !rewardsOpen && !madingOpen && !leaderboardOpen && (
          <button
            type="button"
            onClick={() => {
              if (nearBoard === 'mading') {
                setMadingOpen(true);
                playSfx('open', theme.soundEnabled);
              } else if (nearBoard === 'leaderboard') {
                setLeaderboardOpen(true);
                void refreshLeaderboard();
                playSfx('open', theme.soundEnabled);
              } else if (nearEntity) {
                handleSelectRoom(nearEntity);
              }
            }}
            className="pixel-btn absolute bottom-[62px] left-1/2 z-10 hidden -translate-x-1/2 items-center gap-2 whitespace-nowrap px-4 py-2 text-xs font-semibold md:flex"
            style={{
              backgroundColor:
                nearBoard === 'leaderboard'
                  ? '#38bdf8'
                  : nearBoard === 'mading'
                    ? '#fbbf24'
                    : nearEntity === 'anomaly'
                      ? theme.anomalyMain
                      : theme.accent,
              color: '#ffffff',
            }}
          >
            {nearBoard === 'mading'
              ? 'Buka Papan Mading [E]'
              : nearBoard === 'leaderboard'
                ? 'Buka Papan Leaderboard [E]'
                : nearEntity === 'anomaly'
                  ? `Bicara: ${displayContent.anomalyName} [E]`
                  : nearEntity
                    ? `Bicara: ${displayContent.rooms[nearEntity].npcName} [E]`
                    : ''}
          </button>
        )}

        {/* Responsive Mobile Quick Chat 3D Bar (docked near top so virtual keyboard never covers it or squeezes the 3D view) */}
        {!activeRoom && !customizerOpen && !rewardsOpen && !madingOpen && !leaderboardOpen && !chatOpen && quickChatOpenMobile && (
          <form
            data-no-auto-edit="true"
            onSubmit={handleSendQuickChat3d}
            className="aero-dock pointer-events-auto absolute inset-x-3 top-3 z-20 flex items-center gap-2 p-2.5 md:hidden"
            aria-label="Chat 3D mobile"
          >
            <MessageSquare className="ml-1 h-4.5 w-4.5 shrink-0" style={{color: theme.accent}} />
            <input
              type="text"
              value={quickChatText}
              onChange={(e) => setQuickChatText(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              maxLength={140}
              autoFocus
              placeholder="Ketik chat 3D..."
              className="min-w-0 flex-1 bg-transparent px-1.5 py-1.5 text-base outline-none placeholder:opacity-70"
              style={{color: theme.text}}
            />
            <button
              type="submit"
              disabled={!quickChatText.trim()}
              className="aero-send-btn inline-flex h-10 shrink-0 items-center gap-1.5 px-3.5 text-sm font-bold disabled:opacity-45"
              style={{backgroundColor: theme.accent, color: theme.accentInk}}
              aria-label="Kirim chat 3D"
            >
              <Send className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setQuickChatOpenMobile(false)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-lg font-bold opacity-75 hover:opacity-100"
              style={{color: theme.muted}}
              aria-label="Tutup chat 3D"
            >
              ×
            </button>
          </form>
        )}

        {/* Responsive Mobile Touch D-Pad + Ergonomic 2-Row Thumb Action Cluster */}
        {!activeRoom && !customizerOpen && !rewardsOpen && (
          <div className="pointer-events-none absolute inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-10 flex items-end justify-between gap-2 md:hidden">
            {/* Bottom-Left Ergonomic D-Pad (44px touch targets) */}
            <div className="pointer-events-auto grid grid-cols-3 gap-1.5">
              <div />
              <button
                type="button"
                aria-label="Jalan ke atas"
                onPointerDown={() => setPadDir('up', true)}
                onPointerUp={() => setPadDir('up', false)}
                onPointerLeave={() => setPadDir('up', false)}
                onPointerCancel={() => setPadDir('up', false)}
                className="wood-icon-btn flex h-11 w-11 items-center justify-center rounded-lg opacity-95 active:scale-95"
              >
                <ChevronUp className="h-6 w-6" />
              </button>
              <div />
              <button
                type="button"
                aria-label="Jalan ke kiri"
                onPointerDown={() => setPadDir('left', true)}
                onPointerUp={() => setPadDir('left', false)}
                onPointerLeave={() => setPadDir('left', false)}
                onPointerCancel={() => setPadDir('left', false)}
                className="wood-icon-btn flex h-11 w-11 items-center justify-center rounded-lg opacity-95 active:scale-95"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                aria-label="Jalan ke bawah"
                onPointerDown={() => setPadDir('down', true)}
                onPointerUp={() => setPadDir('down', false)}
                onPointerLeave={() => setPadDir('down', false)}
                onPointerCancel={() => setPadDir('down', false)}
                className="wood-icon-btn flex h-11 w-11 items-center justify-center rounded-lg opacity-95 active:scale-95"
              >
                <ChevronDown className="h-6 w-6" />
              </button>
              <button
                type="button"
                aria-label="Jalan ke kanan"
                onPointerDown={() => setPadDir('right', true)}
                onPointerUp={() => setPadDir('right', false)}
                onPointerLeave={() => setPadDir('right', false)}
                onPointerCancel={() => setPadDir('right', false)}
                className="wood-icon-btn flex h-11 w-11 items-center justify-center rounded-lg opacity-95 active:scale-95"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </div>

            {/* Bottom-Right Tidy 2-Row Thumb Cluster */}
            <div className="pointer-events-auto flex flex-col items-end gap-2">
              {/* Context Interact Pill (only visible near NPC/Board) */}
              {(nearBoard || (!isBlockedUser && nearEntity)) && (
                <button
                  type="button"
                  onClick={() => {
                    if (nearBoard === 'mading') {
                      setMadingOpen(true);
                      playSfx('open', theme.soundEnabled);
                    } else if (nearBoard === 'leaderboard') {
                      setLeaderboardOpen(true);
                      void refreshLeaderboard();
                      playSfx('open', theme.soundEnabled);
                    } else if (nearEntity) {
                      handleSelectRoom(nearEntity);
                    }
                  }}
                  className="pixel-btn min-h-[42px] px-3.5 py-2 text-xs font-bold shadow-md active:scale-95"
                  style={{
                    backgroundColor:
                      nearBoard === 'leaderboard'
                        ? '#38bdf8'
                        : nearBoard === 'mading'
                          ? '#fbbf24'
                          : nearEntity === 'anomaly'
                            ? theme.anomalyMain
                            : theme.accent,
                    color: '#ffffff',
                  }}
                >
                  {nearBoard === 'mading'
                    ? 'Buka Mading'
                    : nearBoard === 'leaderboard'
                      ? 'Peringkat'
                      : nearEntity === 'anomaly'
                        ? displayContent.anomalyName
                        : nearEntity
                          ? displayContent.rooms[nearEntity].shortLabel
                          : ''}
                </button>
              )}

              {/* Top Mini-Row: Chat 3D, DM, Warga (spacious 44px icon buttons) */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQuickChatOpenMobile((v) => !v)}
                  className="pixel-btn flex h-11 w-11 items-center justify-center rounded-lg text-xs font-bold active:scale-95"
                  style={{
                    backgroundColor: quickChatOpenMobile ? theme.accent : theme.panel,
                    color: quickChatOpenMobile ? theme.accentInk : theme.accent,
                    borderColor: theme.border,
                  }}
                  aria-label="Ketik Chat 3D"
                  title="Ketik Chat 3D di atas karakter"
                >
                  <Send className="h-4 w-4" />
                </button>
                {!isBlockedUser && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveRoom(null);
                      setRewardsOpen(false);
                      setCustomizerOpen(false);
                      setChatOpen(true);
                      playSfx('open', theme.soundEnabled);
                    }}
                    className="pixel-btn relative flex h-11 w-11 items-center justify-center rounded-lg text-xs font-semibold active:scale-95"
                    style={{
                      backgroundColor: theme.panel,
                      borderColor: unreadChatCount > 0 ? theme.accent : theme.border,
                    }}
                    aria-label="Obrolan DM"
                    title="Chat DM ke Atmin/Admin & Pengguna Online"
                  >
                    <MessageSquare className="h-4 w-4" style={{color: theme.accent}} />
                    {unreadChatCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1 font-mono text-[10px] font-bold text-white shadow">
                        {unreadChatCount}
                      </span>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProfileUid(null);
                    setUsersModalOpen(true);
                    void refreshLeaderboard();
                    playSfx('open', theme.soundEnabled);
                  }}
                  className="pixel-btn flex h-11 w-11 items-center justify-center rounded-lg text-xs font-semibold active:scale-95"
                  style={{backgroundColor: theme.panel, borderColor: theme.border}}
                  aria-label="Daftar Pengguna dan Profil"
                  title="Daftar Pengguna & Profil"
                >
                  <Users className="h-4 w-4" style={{color: theme.accent}} />
                </button>
              </div>

              {/* Bottom Primary Row: Compact Points Pill + Prominent Terjemah CTA */}
              {!isBlockedUser && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openRewardsDrawer('prize')}
                    className="pixel-btn flex h-11 items-center justify-center rounded-lg px-3 font-mono text-xs font-bold active:scale-95"
                    style={{backgroundColor: theme.panel, borderColor: theme.border, color: theme.text}}
                    title="Lihat poin & hadiah"
                  >
                    {userPoints}/{targetPoints}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleJumpRoom('mediawiki')}
                    className="pixel-btn flex h-11 items-center justify-center rounded-lg px-4 text-xs font-bold shadow active:scale-95"
                    style={{backgroundColor: theme.accent, color: theme.accentInk}}
                  >
                    {getButtonLabel(publicTexts, 'btn_nav_mobile_translate')}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Active Room Drawer */}
        {activeRoom && (
          <RoomDrawer
            activeRoom={activeRoom}
            theme={theme}
            content={displayContent}
            activeLang={activeLang}
            customLangCode={langCode}
            messages={messages}
            messagesLive={messagesLive}
            messagesLoading={messagesLoading}
            selectedGroup={selectedGroup}
            drafts={currentDrafts}
            stats={stats}
            anomalyPhase={anomalyPhase}
            anomalyCountdownSec={anomalyCountdownSec}
            anomalyMessage={activeAnomalyMessage}
            onClose={() => {
              setActiveRoom(null);
              playSfx('close', theme.soundEnabled);
            }}
            onChangeRoom={handleSelectRoom}
            onSelectLanguage={handleSelectLanguage}
            onChangeGroup={(grp) => void handleChangeGlobalGroup(normalizeTranslationGroup(grp))}
            onChangeTargetLang={(code) => void handleChangeGlobalLang(code)}
            savingGlobalFocus={savingGlobalFocus}
            lontaraFontFamily={lontaraFontFamily}
            onRefreshMessages={() => void fetchLanguageData(langCode, selectedGroup)}
            onSaveDraft={handleSaveDraft}
            onCopyBeforeOfficial={handleCopyBeforeOfficial}
            onSummonAnomaly={() => summonAnomalyQuestion(true)}
            onNextAnomalyMessage={() => {
              const next = pickUntranslatedMessage(anomalyMessageId);
              if (next) {
                setAnomalyMessageId(next.id);
                setAnomalyRevisionOverride(next.isRevision ? next : null);
              }
              playSfx('anomaly', theme.soundEnabled);
            }}
            onPauseToggle={() => setAnomalyPaused((p) => !p)}
            anomalyPaused={anomalyPaused}
            anomalyBonusUsedToday={anomalyBonusUsedToday}
            isSignedIn={Boolean(firebaseUser)}
            userTranslatewikiId={userProfile?.translatewikiId || ''}
            mySubmissions={mySubmissions}
            syncStatusByMsg={syncStatusByMsg}
            onOpenMyProfile={() => {
              if (!firebaseUser) return;
              setSelectedProfileUid(firebaseUser.uid);
              setUsersModalOpen(true);
            }}
            onRetrySync={handleRetrySync}
            onRequestLogin={() => void handleSignIn()}
            isAdmin={isAtmin}
            publicTexts={publicTexts}
            onSaveTitle={(key, next) => void handleSaveGlobalTitle(key, next)}
          />
        )}

        {/* Points, T-Shirt Reward & Admin Review Drawer */}
        {rewardsOpen && (
          <RewardsAdminDrawer
            theme={theme}
            initialTab={rewardsTab}
            activeTab={rewardsTab}
            onTabChange={setRewardsTab}
            onClose={() => {
              setRewardsOpen(false);
              playSfx('close', theme.soundEnabled);
            }}
            user={userProfile}
            authLoading={authLoading}
            isAdmin={isReviewer}
            isAtmin={isAtmin}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
            activeCampaign={activeCampaign}
            campaigns={campaigns}
            leaderboard={displayedLeaderboard}
            mySubmissions={mySubmissions}
            allSubmissions={allSubmissions}
            stationLogoUrl={content.stationLogoUrl}
            stationName={content.stationName}
            drawerTitle={uiTitles.rewardsDrawerTitle || 'Poin & Hadiah'}
            onSaveDrawerTitle={(next) => void handleSaveGlobalTitle('rewardsDrawerTitle', next)}
            onReviewSubmission={handleReviewSubmission}
            onMarkSubmissionSent={handleMarkSubmissionSent}
            onDeleteSubmission={handleDeleteSubmission}
            onResubmitRejected={handleResubmitRejected}
            onSaveCampaign={handleSaveCampaign}
            onSaveStationLogo={handleSaveStationLogo}
            onOpenReportDashboard={() => {
              setRewardsOpen(false);
              setAdminReportOpen(true);
            }}
            onOpenUploadStudio={() => openUploadStudio('theme')}
            onOpenUserProfile={(uid) => {
              setSelectedProfileUid(uid);
              setUsersModalOpen(true);
              void refreshLeaderboard();
            }}
            showStaffInLeaderboard={showStaffInLeaderboard}
            onToggleShowStaffInLeaderboard={(next) => void handleToggleShowStaffInLeaderboard(next)}
            activeTranslationGroup={selectedGroup}
            activeLangCode={langCode}
            savingGlobalFocus={savingGlobalFocus}
            onChangeGlobalGroup={(grp) => void handleChangeGlobalGroup(grp)}
            onChangeGlobalLang={(code) => void handleChangeGlobalLang(code)}
            onNotify={showToast}
          />
        )}

        {/* Dedicated Full-Screen Admin Report & Triage Dashboard (Atmin & Admin moderators) */}
        {isReviewer && (
          <AdminReportDashboard
            open={adminReportOpen}
            theme={theme}
            isAtmin={isAtmin}
            submissions={allSubmissions}
            leaderboard={allUsers.length > 0 ? allUsers : leaderboard}
            eventReports={eventReports}
            totalUsersCount={totalUsersCount}
            activeCampaign={activeCampaign}
            loading={adminSubsLoading}
            errorMessage={adminSubsError}
            onRefresh={() => void refreshAllSubmissions()}
            onClose={() => setAdminReportOpen(false)}
            onReviewSubmission={handleReviewSubmission}
            onDeleteSubmission={handleDeleteSubmission}
            onOpenUserProfile={(uid) => {
              setSelectedProfileUid(uid);
              setUsersModalOpen(true);
              void refreshLeaderboard();
            }}
            onEndEventAndReset={handleEndEventAndReset}
            onOpenCampaignSettings={() => {
              setAdminReportOpen(false);
              openRewardsDrawer('admin');
            }}
            onOpenUploadStudio={() => openUploadStudio('theme')}
            showStaffInLeaderboard={showStaffInLeaderboard}
            onToggleShowStaffInLeaderboard={(next) => void handleToggleShowStaffInLeaderboard(next)}
          />
        )}

        {/* Live Global Theme Studio (Atmin only) */}
        {isAtmin && customizerOpen && (
          <CustomizerPanel
            theme={theme}
            content={displayContent}
            customCss={customCss}
            activeTab={customizerTab}
            canUndo={historyPast.length > 0}
            canRedo={historyFuture.length > 0}
            savingGlobal={savingGlobalTheme}
            hasUnsavedGlobal={hasUnsavedGlobal}
            lontaraFont={lontaraFont}
            lontaraFontFamily={lontaraFontFamily}
            onSaveLontaraFont={(font) => void handleSaveLontaraFont(font)}
            lontaraMacaFont={lontaraMacaFont}
            lontaraMacaFontFamily={lontaraMacaFontFamily}
            onSaveLontaraMacaFont={(font) => void handleSaveLontaraMacaFont(font)}
            onTabChange={setCustomizerTab}
            onClose={() => {
              setCustomizerOpen(false);
              if (lastPublishedThemeRef.current && hasUnsavedGlobal) {
                setTheme({...lastPublishedThemeRef.current, soundEnabled: soundEnabledRef.current});
              }
              playSfx('close', theme.soundEnabled);
            }}
            onUpdateTheme={handleUpdateTheme}
            onApplyPreset={handleApplyPreset}
            onUpdateContent={handleCustomizerUpdateContent}
            onUpdateCss={handleUpdateCss}
            onSaveGlobalTheme={() => void handleSaveGlobalTheme()}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onReset={handleResetStudio}
            onExportHtml={handleExportHtml}
            onCopyCss={() => void handleCopyCss()}
            onExportTranslations={handleExportTranslations}
            onLogoError={showToast}
            publicTexts={publicTexts}
            onSaveButtonLabel={(id, text) => void handleSavePublicText(id, text)}
            onResetButtonLabel={(id) => void handleResetButtonLabel(id)}
            showStaffInLeaderboard={showStaffInLeaderboard}
            onToggleShowStaffInLeaderboard={(next) => void handleToggleShowStaffInLeaderboard(next)}
            anomalySkin={anomalySkin}
            onChangeAnomalySkin={(next) => void handleChangeAnomalySkin(next)}
            onOpenCampaignUpload={() => openRewardsDrawer('admin')}
          />
        )}

        {/* Leaderboard & Total Users Modal */}
        <LeaderboardModal
          open={leaderboardOpen}
          theme={theme}
          leaderboard={displayedLeaderboard}
          totalUsers={totalUsersCount}
          targetPoints={targetPoints}
          currentUid={firebaseUser?.uid}
          loading={leaderboardLoading}
          isAtmin={isAtmin}
          showStaffInLeaderboard={showStaffInLeaderboard}
          onToggleShowStaffInLeaderboard={(next) => void handleToggleShowStaffInLeaderboard(next)}
          inspectOnly={isBlockedUser}
          onRefresh={() => void refreshLeaderboard()}
          onClose={() => {
            setLeaderboardOpen(false);
            playSfx('close', theme.soundEnabled);
          }}
          onOpenUserProfile={(uid) => {
            setLeaderboardOpen(false);
            setSelectedProfileUid(uid);
            setUsersModalOpen(true);
            void refreshLeaderboard();
          }}
          onStartTranslate={() => {
            setLeaderboardOpen(false);
            handleJumpRoom('mediawiki');
          }}
        />

        {/* Glossary Modal (Accepted Bugis Word/Phrase Pairs) */}
        <GlossaryModal
          open={glossaryOpen}
          theme={theme}
          entries={glossaryEntries}
          loading={glossaryLoading}
          approvedCount={glossarySubs.length}
          onClose={() => {
            setGlossaryOpen(false);
            playSfx('close', theme.soundEnabled);
          }}
          onNotify={showToast}
        />

        {/* Orbit Mading Bulletin Board Modal */}
        <MadingModal
          open={madingOpen}
          theme={theme}
          posts={madingPosts}
          loading={madingLoading}
          currentUid={firebaseUser?.uid}
          isAtmin={isAtmin}
          isSignedIn={Boolean(firebaseUser)}
          inspectOnly={isBlockedUser}
          onCreatePost={handleCreateMadingPost}
          onDeletePost={handleDeleteMadingPost}
          onTogglePin={handleTogglePinMadingPost}
          onOpenUserProfile={(uid) => {
            setMadingOpen(false);
            setSelectedProfileUid(uid);
            setUsersModalOpen(true);
            void refreshLeaderboard();
          }}
          onOpenLeaderboard={() => {
            setMadingOpen(false);
            setLeaderboardOpen(true);
            void refreshLeaderboard();
            playSfx('open', theme.soundEnabled);
          }}
          onSignIn={() => {
            setMadingOpen(false);
            void handleSignIn();
          }}
          onClose={() => {
            setMadingOpen(false);
            playSfx('close', theme.soundEnabled);
          }}
        />

        {/* About App Modal */}
        <AboutModal
          open={aboutOpen}
          theme={theme}
          stationName={content.stationName}
          stationLogoUrl={content.stationLogoUrl}
          onOpenUiSuggestions={() => {
            setAboutOpen(false);
            setUiSuggestionsOpen(true);
            playSfx('open', theme.soundEnabled);
          }}
          onClose={() => {
            setAboutOpen(false);
            playSfx('close', theme.soundEnabled);
          }}
        />

        {/* Community Bugis UI Translation Suggestions Modal */}
        <UiSuggestionsModal
          open={uiSuggestionsOpen}
          theme={theme}
          suggestions={uiSuggestions}
          loading={uiSuggestionsLoading}
          currentUid={firebaseUser?.uid}
          isReviewer={isReviewer}
          isAtmin={isAtmin}
          isSignedIn={Boolean(firebaseUser)}
          inspectOnly={isBlockedUser}
          lontaraFontFamily={lontaraFontFamily}
          onCreateSuggestion={handleCreateUiSuggestion}
          onReviewSuggestion={handleReviewUiSuggestion}
          onDeleteSuggestion={handleDeleteUiSuggestion}
          onSignIn={() => {
            setUiSuggestionsOpen(false);
            void handleSignIn();
          }}
          onClose={() => {
            setUiSuggestionsOpen(false);
            playSfx('close', theme.soundEnabled);
          }}
        />

        {/* Users Directory & Profile Modal */}
        <UsersProfileModal
          open={usersModalOpen}
          theme={theme}
          users={allUsers.length > 0 ? allUsers : leaderboard}
          onlineUsers={onlineUsers}
          currentUser={userProfile}
          selectedUid={selectedProfileUid}
          isAtmin={isAtmin}
          loading={leaderboardLoading}
          stationLogoUrl={content.stationLogoUrl}
          onSelectUid={setSelectedProfileUid}
          onRefresh={() => void refreshLeaderboard()}
          onClose={() => {
            setUsersModalOpen(false);
            setSelectedProfileUid(null);
            playSfx('close', theme.soundEnabled);
          }}
          onUpdateOwnProfile={handleUpdateOwnProfile}
          onApplyReferralCode={handleApplyReferralCode}
          onToggleUserRole={handleToggleUserRole}
          onToggleUserBlock={handleToggleUserBlock}
          inspectOnly={isBlockedUser}
          onStartChat={handleStartChatWithPeer}
          onNotify={showToast}
        />

        {/* Live Chat Drawer (Admin/Atmin when online & ephemeral User↔User) */}
        <ChatDrawer
          open={chatOpen}
          theme={theme}
          currentUser={userProfile}
          isSignedIn={Boolean(firebaseUser)}
          isReviewer={isReviewer}
          onlineUsers={onlineUsers}
          users={allUsers.length > 0 ? allUsers : leaderboard}
          stationLogoUrl={content.stationLogoUrl}
          threads={chatThreads}
          selectedThreadId={chatSelectedThreadId}
          pendingPeer={chatPendingPeer}
          messages={chatMessages}
          messagesLoading={chatMessagesLoading}
          lastReadByThread={chatLastReadByThread}
          sending={chatSending}
          onClose={() => {
            setChatOpen(false);
            playSfx('close', theme.soundEnabled);
          }}
          onRequestLogin={() => void handleSignIn()}
          onSelectThread={(threadId) => {
            setChatPendingPeer(null);
            setChatSelectedThreadId(threadId);
          }}
          onStartChatWithPeer={handleStartChatWithPeer}
          onSendMessage={handleSendChatMessage}
          onDeleteTempThread={deleteTempChatThread}
          onOpenUserProfile={(uid) => {
            setChatOpen(false);
            setSelectedProfileUid(uid);
            setUsersModalOpen(true);
            void refreshLeaderboard();
          }}
        />

        {/* Initial Reward Promo Popup Modal */}
        <PromoRewardModal
          open={promoOpen}
          theme={theme}
          campaign={activeCampaign}
          userPoints={userPoints}
          musicPlaying={musicPlaying}
          stationLogoUrl={content.stationLogoUrl}
          isAdmin={isAtmin}
          ctaLabel={uiTitles.promoCta || 'Mulai Terjemah & Kumpulkan Poin'}
          onSaveCtaLabel={(next) => void handleSaveGlobalTitle('promoCta', next)}
          onClose={closePromoModal}
          onStartTranslate={() => {
            closePromoModal();
            if (!musicPlaying) {
              const ok = startDreamcoreMusic();
              setMusicPlaying(ok);
            }
            handleJumpRoom('mediawiki');
          }}
          onOpenDetails={() => {
            closePromoModal();
            openRewardsDrawer('prize');
          }}
          onToggleMusic={handleToggleMusic}
        />

        {/* New Contributor Onboarding Tutorial Modal */}
        <NewUserTutorialModal
          open={tutorialOpen}
          theme={theme}
          userProfile={userProfile}
          campaign={activeCampaign}
          anomalyUsedToday={anomalyBonusUsedToday}
          onSaveProfile={handleUpdateOwnProfile}
          onComplete={(startTranslate) => {
            markTutorialDone();
            setTutorialOpen(false);
            if (startTranslate) {
              handleJumpRoom('mediawiki');
            }
          }}
          onClose={() => {
            markTutorialDone();
            setTutorialOpen(false);
            playSfx('close', theme.soundEnabled);
          }}
        />

        {/* Toast feedback */}
        {toast && (
          <div
            role="status"
            className="pointer-events-none fixed bottom-4 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded px-4 py-2 text-xs font-semibold shadow-lg"
            style={{backgroundColor: theme.accent, color: theme.accentInk}}
          >
            {toast}
          </div>
        )}
      </main>
        </div>
      </div>
    </EditableTextProvider>
  );
}
