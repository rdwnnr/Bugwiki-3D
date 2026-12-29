import {DEFAULT_THEME} from '../data/presets';
import type {ThemeConfig} from '../types';

export type GlobalThemePayload = Omit<ThemeConfig, 'soundEnabled'>;

export const THEME_COLOR_KEYS = [
  'bg',
  'spaceBg',
  'floorA',
  'floorB',
  'wallTop',
  'wallFront',
  'wallTrim',
  'panel',
  'surface',
  'border',
  'text',
  'muted',
  'accent',
  'accentInk',
  'anomalyMain',
  'anomalyAlt',
] as const;

export type ThemeColorKey = (typeof THEME_COLOR_KEYS)[number];

/** Lock the entire app to ONE single unified Bugis Frutiger Aero Bahari × 3D Wood theme. */
export function toGlobalThemePayload(theme: ThemeConfig): GlobalThemePayload {
  return {
    presetId: DEFAULT_THEME.presetId,
    isLight: DEFAULT_THEME.isLight,
    bg: DEFAULT_THEME.bg,
    spaceBg: DEFAULT_THEME.spaceBg,
    floorA: DEFAULT_THEME.floorA,
    floorB: DEFAULT_THEME.floorB,
    wallTop: DEFAULT_THEME.wallTop,
    wallFront: DEFAULT_THEME.wallFront,
    wallTrim: DEFAULT_THEME.wallTrim,
    panel: DEFAULT_THEME.panel,
    surface: DEFAULT_THEME.surface,
    border: DEFAULT_THEME.border,
    text: DEFAULT_THEME.text,
    muted: DEFAULT_THEME.muted,
    accent: DEFAULT_THEME.accent,
    accentInk: DEFAULT_THEME.accentInk,
    anomalyMain: DEFAULT_THEME.anomalyMain,
    anomalyAlt: DEFAULT_THEME.anomalyAlt,
    fontMode: 'clean_modern',
    uiRadius: DEFAULT_THEME.uiRadius,
    scanlines: true,
    npcSpeed: Math.min(2, Math.max(0.3, Number(theme.npcSpeed) || DEFAULT_THEME.npcSpeed)),
    glitchIntensity: Math.min(100, Math.max(0, Math.round(Number(theme.glitchIntensity) || DEFAULT_THEME.glitchIntensity))),
    anomalyIntervalSec: Math.min(900, Math.max(60, Math.round(Number(theme.anomalyIntervalSec) || DEFAULT_THEME.anomalyIntervalSec))),
  };
}

export function hydrateThemeFromRemote(
  raw: unknown,
  localSoundEnabled: boolean,
): ThemeConfig | null {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const npcSpeed = Number(src.npcSpeed);
  const glitchIntensity = Number(src.glitchIntensity);
  const anomalyIntervalSec = Number(src.anomalyIntervalSec);
  return {
    ...DEFAULT_THEME,
    fontMode: 'clean_modern',
    scanlines: true,
    npcSpeed: Number.isFinite(npcSpeed) ? Math.min(2, Math.max(0.3, npcSpeed)) : DEFAULT_THEME.npcSpeed,
    glitchIntensity: Number.isFinite(glitchIntensity)
      ? Math.min(100, Math.max(0, Math.round(glitchIntensity)))
      : DEFAULT_THEME.glitchIntensity,
    anomalyIntervalSec: Number.isFinite(anomalyIntervalSec)
      ? Math.min(900, Math.max(60, Math.round(anomalyIntervalSec)))
      : DEFAULT_THEME.anomalyIntervalSec,
    soundEnabled: localSoundEnabled,
  };
}

export function serializeGlobalTheme(theme: ThemeConfig): string {
  return JSON.stringify(toGlobalThemePayload(theme));
}
