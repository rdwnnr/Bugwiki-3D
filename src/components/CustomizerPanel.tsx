import React, {useEffect, useRef, useState} from 'react';
import {Check, ImagePlus, Info, RotateCcw, Save, Signpost, Trash2, Type, Users, X} from 'lucide-react';
import {ANOMALY_SKIN_OPTIONS, DEFAULT_CONTENT} from '../data/presets';
import {DEFAULT_SIGNBOARD_LABELS, type SignboardKey} from '../three/bugisWorld';
import {readFontFileAsConfig} from '../utils/font';
import {compressImageToDataUrl} from '../utils/points';
import type {
  AnomalySkin,
  CustomContent,
  CustomizerTab,
  LontaraFontConfig,
  ThemeConfig,
} from '../types';

interface CustomizerPanelProps {
  theme: ThemeConfig;
  content: CustomContent;
  customCss?: string;
  activeTab?: CustomizerTab;
  canUndo?: boolean;
  canRedo?: boolean;
  savingGlobal: boolean;
  hasUnsavedGlobal: boolean;
  lontaraFont: LontaraFontConfig | null;
  lontaraFontFamily?: string | null;
  onSaveLontaraFont: (font: LontaraFontConfig | null) => void;
  lontaraMacaFont: LontaraFontConfig | null;
  lontaraMacaFontFamily?: string | null;
  onSaveLontaraMacaFont: (font: LontaraFontConfig | null) => void;
  publicTexts?: Record<string, string>;
  onSaveButtonLabel?: (id: string, text: string) => void;
  onResetButtonLabel?: (id: string) => void;
  onTabChange?: (tab: CustomizerTab) => void;
  onClose: () => void;
  onUpdateTheme?: (patch: Partial<ThemeConfig>) => void;
  onApplyPreset?: (presetId: string) => void;
  onUpdateContent: (next: CustomContent) => void;
  onUpdateCss?: (css: string) => void;
  onSaveGlobalTheme: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onReset?: () => void;
  onExportHtml?: () => void;
  onCopyCss?: () => void;
  onExportTranslations?: () => void;
  onLogoError: (msg: string) => void;
  showStaffInLeaderboard?: boolean;
  onToggleShowStaffInLeaderboard?: (next: boolean) => void;
  anomalySkin?: AnomalySkin;
  onChangeAnomalySkin?: (skin: AnomalySkin) => void;
  onOpenCampaignUpload?: () => void;
}

type StudioSection = 'media' | 'labels';

const NPC_FIELDS: Array<{id: string; zoneLabel: string; fallback: string; hint?: string}> = [
  {id: 'npc_home', zoneLabel: 'Rumah Panggung Utama', fallback: DEFAULT_CONTENT.rooms.home.npcName},
  {id: 'npc_mediawiki', zoneLabel: 'Dermaga MediaWiki', fallback: DEFAULT_CONTENT.rooms.mediawiki.npcName},
  {id: 'npc_languages', zoneLabel: 'Mercusuar Bahasa', fallback: DEFAULT_CONTENT.rooms.languages.npcName},
  {id: 'npc_stats', zoneLabel: 'Ruang Kompas (Statistik)', fallback: DEFAULT_CONTENT.rooms.stats.npcName},
  {id: 'npc_guide', zoneLabel: 'Balai Panduan', fallback: DEFAULT_CONTENT.rooms.guide.npcName},
  {id: 'npc_sumangeq', zoneLabel: 'Balai-Balai (Ejaan Bugis)', fallback: DEFAULT_CONTENT.rooms.sumangeq.npcName},
  {
    id: 'npc_anomaly',
    zoneLabel: 'Karakter Anomali',
    fallback: '',
    hint: 'Kosongkan / Reset agar otomatis mengikuti wujud hewan yang dipilih.',
  },
];

const SIGNBOARD_FIELDS: Array<{key: SignboardKey; id: string; desc: string}> = [
  {key: 'gapura', id: 'sign_gapura', desc: 'Gapura Pintu Masuk'},
  {key: 'home', id: 'sign_home', desc: 'Papan Rumah Panggung'},
  {key: 'sumangeq', id: 'sign_sumangeq', desc: 'Papan Balai-Balai Tengah'},
  {key: 'mediawiki', id: 'sign_mediawiki', desc: 'Papan Dermaga MediaWiki'},
  {key: 'languages', id: 'sign_languages', desc: 'Papan Mercusuar Bahasa'},
  {key: 'stats', id: 'sign_stats', desc: 'Papan Ruang Kompas'},
  {key: 'guide', id: 'sign_guide', desc: 'Papan Balai Panduan'},
  {key: 'mading', id: 'sign_mading', desc: 'Papan Mading Pantai'},
  {key: 'leaderboard', id: 'sign_leaderboard', desc: 'Papan Peringkat'},
];

const LabelEditRow: React.FC<{
  id: string;
  label: string;
  hint?: string;
  savedValue: string;
  placeholder: string;
  isOverridden: boolean;
  maxLength?: number;
  theme: ThemeConfig;
  onSave: (id: string, next: string) => void;
  onReset: (id: string) => void;
}> = ({id, label, hint, savedValue, placeholder, isOverridden, maxLength = 48, theme, onSave, onReset}) => {
  const [draft, setDraft] = useState(savedValue);

  useEffect(() => {
    setDraft(savedValue);
  }, [savedValue]);

  const trimmed = draft.trim();
  const isDirty = trimmed.length > 0 && trimmed !== savedValue;

  const submit = () => {
    if (!trimmed || trimmed === savedValue) return;
    onSave(id, trimmed.slice(0, maxLength));
  };

  return (
    <div
      className="space-y-1.5 rounded-lg p-2.5"
      style={{
        backgroundColor: theme.surface,
        border: `1px solid ${isOverridden ? theme.accent : theme.border}`,
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-bold" style={{color: theme.text}}>
          {label}
        </span>
        {isOverridden && (
          <button
            type="button"
            onClick={() => onReset(id)}
            className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold hover:opacity-80"
            style={{backgroundColor: theme.panel, color: theme.muted, border: `1px solid ${theme.border}`}}
            title="Kembalikan ke nama bawaan"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            Reset
          </button>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={draft}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') {
              e.preventDefault();
              submit();
            }
          }}
          className="min-w-0 flex-1 rounded-md px-2.5 py-1.5 text-base outline-none md:text-xs"
          style={{
            backgroundColor: theme.panel,
            color: theme.text,
            border: `1px solid ${theme.border}`,
          }}
        />
        <button
          type="button"
          disabled={!isDirty}
          onClick={submit}
          className="pixel-btn inline-flex h-[32px] shrink-0 items-center gap-1 px-2.5 text-[11px] font-bold disabled:opacity-40"
          style={{backgroundColor: theme.accent, color: theme.accentInk}}
        >
          <Check className="h-3 w-3" />
          Simpan
        </button>
      </div>
      {hint && (
        <div className="text-[10px] leading-snug" style={{color: theme.muted}}>
          {hint}
        </div>
      )}
    </div>
  );
};

export const CustomizerPanel: React.FC<CustomizerPanelProps> = ({
  theme,
  content,
  activeTab,
  savingGlobal,
  hasUnsavedGlobal,
  lontaraFont,
  lontaraFontFamily,
  onSaveLontaraFont,
  lontaraMacaFont,
  lontaraMacaFontFamily,
  onSaveLontaraMacaFont,
  publicTexts = {},
  onSaveButtonLabel,
  onResetButtonLabel,
  onTabChange,
  onClose,
  onUpdateContent,
  onSaveGlobalTheme,
  onLogoError,
  showStaffInLeaderboard = true,
  onToggleShowStaffInLeaderboard,
  anomalySkin = 'kucing',
  onChangeAnomalySkin,
  onOpenCampaignUpload,
}) => {
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const titleFontInputRef = useRef<HTMLInputElement | null>(null);
  const bodyFontInputRef = useRef<HTMLInputElement | null>(null);

  const initialSection: StudioSection =
    activeTab === 'dialog' || activeTab === 'buttons' ? 'labels' : 'media';
  const [section, setSection] = useState<StudioSection>(initialSection);

  useEffect(() => {
    if (activeTab === 'dialog' || activeTab === 'buttons') {
      setSection('labels');
    } else if (activeTab === 'theme') {
      setSection('media');
    }
  }, [activeTab]);

  const switchSection = (next: StudioSection) => {
    setSection(next);
    onTabChange?.(next === 'labels' ? 'dialog' : 'theme');
  };

  const handleLontaraTitleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const cfg = await readFontFileAsConfig(file);
      onSaveLontaraFont(cfg);
    } catch (err) {
      onLogoError(err instanceof Error ? err.message : 'Gagal memuat file font Lontara Judul.');
    }
  };

  const handleLontaraBodyUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const cfg = await readFontFileAsConfig(file);
      onSaveLontaraMacaFont(cfg);
    } catch (err) {
      onLogoError(err instanceof Error ? err.message : 'Gagal memuat file font Lontara Paragraf.');
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file, 256, 0.85);
      onUpdateContent({...content, stationLogoUrl: compressed});
    } catch (err) {
      onLogoError(err instanceof Error ? err.message : 'Gagal memuat gambar logo.');
    }
  };

  const currentSkinLabel =
    ANOMALY_SKIN_OPTIONS.find((o) => o.id === anomalySkin)?.label || 'Kucing Hitam';

  return (
    <aside
      data-no-auto-edit="true"
      className="wood-panel fixed inset-y-0 right-0 z-40 flex w-full max-w-sm flex-col shadow-2xl"
      style={{
        backgroundColor: theme.panel,
        color: theme.text,
        borderLeft: `2px solid ${theme.border}`,
        borderRadius: 0,
      }}
      aria-label="Pengaturan Atmin: Font, NPC & Papan Nama"
    >
      {/* Header */}
      <div className="wood-header flex items-center justify-between gap-2 px-4 py-3">
        <div className="min-w-0">
          <div className="font-pixel truncate text-sm font-bold" style={{color: theme.accent}}>
            Pengaturan Kampung
          </div>
          <div className="truncate text-[11px]" style={{color: theme.muted}}>
            Font Lontara, Logo, NPC &amp; Papan Nama 3D
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="wood-icon-btn flex h-8 w-8 shrink-0 items-center justify-center"
          aria-label="Tutup panel pengaturan"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tab Bar */}
      <div
        className="grid shrink-0 grid-cols-2 gap-1.5 border-b px-3 py-2"
        style={{backgroundColor: theme.surface, borderColor: theme.border}}
      >
        <button
          type="button"
          onClick={() => switchSection('media')}
          className="pixel-btn inline-flex items-center justify-center gap-1.5 px-2 py-2 text-xs font-bold"
          style={{
            backgroundColor: section === 'media' ? theme.accent : theme.panel,
            color: section === 'media' ? theme.accentInk : theme.text,
            borderColor: section === 'media' ? theme.accent : theme.border,
          }}
        >
          <Type className="h-3.5 w-3.5 shrink-0" />
          <span>Font &amp; Media</span>
        </button>
        <button
          type="button"
          onClick={() => switchSection('labels')}
          className="pixel-btn inline-flex items-center justify-center gap-1.5 px-2 py-2 text-xs font-bold"
          style={{
            backgroundColor: section === 'labels' ? theme.accent : theme.panel,
            color: section === 'labels' ? theme.accentInk : theme.text,
            borderColor: section === 'labels' ? theme.accent : theme.border,
          }}
        >
          <Signpost className="h-3.5 w-3.5 shrink-0" />
          <span>NPC &amp; Papan</span>
        </button>
      </div>

      {/* Body */}
      {section === 'labels' ? (
        <div className="studio-scroll flex-1 space-y-4 overflow-y-auto px-4 py-4 text-sm">
          <div
            className="flex items-start gap-2 rounded-lg p-2.5 text-[11px] leading-relaxed"
            style={{
              backgroundColor: theme.surface,
              border: `1.5px solid ${theme.border}`,
              color: theme.muted,
            }}
          >
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
            <span>
              Semua perubahan langsung tampil di dunia 3D dan tersimpan secara global untuk seluruh warga.
            </span>
          </div>

          {/* Section: Popup Nama Karakter NPC */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style={{color: theme.accent}}>
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span>Popup Nama Karakter NPC</span>
            </div>
            <div className="space-y-2">
              {NPC_FIELDS.map((item) => {
                const rawOverride = publicTexts[item.id];
                const isOverridden = Boolean(rawOverride && rawOverride.trim());
                const fallbackVal = item.id === 'npc_anomaly' ? currentSkinLabel : item.fallback;
                return (
                  <LabelEditRow
                    key={item.id}
                    id={item.id}
                    label={item.zoneLabel}
                    hint={item.hint}
                    savedValue={isOverridden ? rawOverride : fallbackVal}
                    placeholder={fallbackVal}
                    isOverridden={isOverridden}
                    maxLength={40}
                    theme={theme}
                    onSave={(id, next) => onSaveButtonLabel?.(id, next)}
                    onReset={(id) => onResetButtonLabel?.(id)}
                  />
                );
              })}
            </div>
          </section>

          {/* Section: Papan Nama 3D Kampung */}
          <section className="space-y-2.5 border-t pt-4" style={{borderColor: theme.border}}>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style={{color: theme.accent}}>
              <Signpost className="h-3.5 w-3.5 shrink-0" />
              <span>Papan Nama 3D Kampung</span>
            </div>
            <div className="space-y-2">
              {SIGNBOARD_FIELDS.map((item) => {
                const rawOverride = publicTexts[item.id];
                const isOverridden = Boolean(rawOverride && rawOverride.trim());
                const fallbackVal = DEFAULT_SIGNBOARD_LABELS[item.key];
                return (
                  <LabelEditRow
                    key={item.id}
                    id={item.id}
                    label={item.desc}
                    savedValue={isOverridden ? rawOverride : fallbackVal}
                    placeholder={fallbackVal}
                    isOverridden={isOverridden}
                    maxLength={36}
                    theme={theme}
                    onSave={(id, next) => onSaveButtonLabel?.(id, next)}
                    onReset={(id) => onResetButtonLabel?.(id)}
                  />
                );
              })}
            </div>
          </section>
        </div>
      ) : (
        <div className="studio-scroll flex-1 space-y-4 overflow-y-auto px-4 py-4 text-sm">
          {/* Saran Upload Font Lontara */}
          <div
            className="space-y-1.5 rounded-lg p-3 text-xs leading-relaxed"
            style={{
              backgroundColor: theme.surface,
              border: `1.5px solid ${theme.border}`,
              color: theme.text,
            }}
          >
            <div className="flex items-center gap-1.5 font-bold" style={{color: theme.accent}}>
              <Info className="h-3.5 w-3.5 shrink-0" />
              <span>Saran Font Teks Lontara</span>
            </div>
            <ul className="list-disc space-y-1 pl-4 text-[11px]" style={{color: theme.muted}}>
              <li>
                <strong>Font Judul</strong> (dipadukan dengan <em>Outfit</em>): disarankan font Lontara yang tegas &amp; tebal agar judul mudah dibaca.
              </li>
              <li>
                <strong>Font Paragraf</strong> (dipadukan dengan <em>Nunito</em>): disarankan font Lontara yang rapi &amp; nyaman dibaca di chat dan terjemahan panjang.
              </li>
              <li>
                Format didukung: <code>.woff2</code> (paling ringan), <code>.woff</code>, <code>.ttf</code>, atau <code>.otf</code> (maks 330 KB/file).
              </li>
            </ul>
          </div>

          {/* Slot 1: Font Lontara Judul */}
          <div className="space-y-2 border-b pb-4" style={{borderColor: theme.border}}>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold" style={{color: theme.text}}>
                Font Lontara — Judul
              </span>
              <span
                className="max-w-[140px] truncate font-mono text-[10px]"
                style={{color: lontaraFont ? theme.accent : theme.muted}}
                title={lontaraFont?.name}
              >
                {lontaraFont ? `✓ ${lontaraFont.name}` : 'Bawaan Noto Buginese'}
              </span>
            </div>
            <div
              key={lontaraFontFamily || 'default-lontara-title'}
              className="rounded-lg px-3 py-2.5"
              style={{
                backgroundColor: theme.surface,
                border: `1.5px solid ${lontaraFont ? theme.accent : theme.border}`,
              }}
            >
              <div
                className="truncate text-base font-bold leading-snug"
                style={{
                  fontFamily: lontaraFontFamily
                    ? `"Outfit", "${lontaraFontFamily}", "Noto Sans Buginese", sans-serif`
                    : '"Outfit", var(--font-lontara-custom, "Noto Sans Buginese"), sans-serif',
                  color: theme.text,
                }}
              >
                Bugwiki 3D · ᨅᨔ ᨕᨘᨁᨗ
              </div>
              <div className="mt-0.5 font-mono text-[10px]" style={{color: theme.muted}}>
                Padanan: Outfit + {lontaraFont ? lontaraFont.name : 'Noto Sans Buginese'}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={titleFontInputRef}
                type="file"
                accept=".woff2,.woff,.ttf,.otf,font/woff2,font/woff,font/ttf,font/otf,application/font-woff,application/font-woff2,application/x-font-ttf,application/x-font-opentype,application/octet-stream"
                onChange={(e) => void handleLontaraTitleUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => titleFontInputRef.current?.click()}
                className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold"
                style={{backgroundColor: theme.accent, color: theme.accentInk}}
              >
                <Type className="h-3.5 w-3.5" />
                {lontaraFont ? 'Ganti Font Judul' : 'Unggah Font Judul'}
              </button>
              {lontaraFont && (
                <button
                  type="button"
                  onClick={() => onSaveLontaraFont(null)}
                  className="inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-semibold"
                  style={{backgroundColor: theme.surface, color: theme.muted, border: `1px solid ${theme.border}`}}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Slot 2: Font Lontara Paragraf */}
          <div className="space-y-2 border-b pb-4" style={{borderColor: theme.border}}>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold" style={{color: theme.text}}>
                Font Lontara — Paragraf
              </span>
              <span
                className="max-w-[140px] truncate font-mono text-[10px]"
                style={{color: lontaraMacaFont ? theme.accent : theme.muted}}
                title={lontaraMacaFont?.name}
              >
                {lontaraMacaFont ? `✓ ${lontaraMacaFont.name}` : 'Bawaan Noto Buginese'}
              </span>
            </div>
            <div
              key={lontaraMacaFontFamily || 'default-lontara-body'}
              className="rounded-lg px-3 py-2.5"
              style={{
                backgroundColor: theme.surface,
                border: `1.5px solid ${lontaraMacaFont ? theme.accent : theme.border}`,
              }}
            >
              <div
                className="text-sm leading-relaxed"
                style={{
                  fontFamily: lontaraMacaFontFamily
                    ? `"${lontaraMacaFontFamily}", "Noto Sans Buginese", "Nunito", sans-serif`
                    : 'var(--font-lontara-maca, "Noto Sans Buginese"), "Nunito", sans-serif',
                  color: theme.text,
                }}
              >
                Paragraf chat &amp; terjemahan · ᨅᨔ ᨕᨘᨁᨗ ᨆᨔᨚᨒᨚ ᨑᨗ ᨕᨚᨑᨛ
              </div>
              <div className="mt-0.5 font-mono text-[10px]" style={{color: theme.muted}}>
                Padanan: Nunito + {lontaraMacaFont ? lontaraMacaFont.name : 'Noto Sans Buginese'}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={bodyFontInputRef}
                type="file"
                accept=".woff2,.woff,.ttf,.otf,font/woff2,font/woff,font/ttf,font/otf,application/font-woff,application/font-woff2,application/x-font-ttf,application/x-font-opentype,application/octet-stream"
                onChange={(e) => void handleLontaraBodyUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => bodyFontInputRef.current?.click()}
                className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold"
                style={{backgroundColor: theme.accent, color: theme.accentInk}}
              >
                <Type className="h-3.5 w-3.5" />
                {lontaraMacaFont ? 'Ganti Font Paragraf' : 'Unggah Font Paragraf'}
              </button>
              {lontaraMacaFont && (
                <button
                  type="button"
                  onClick={() => onSaveLontaraMacaFont(null)}
                  className="inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-semibold"
                  style={{backgroundColor: theme.surface, color: theme.muted, border: `1px solid ${theme.border}`}}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Wujud Anomali (Kucing, Ayam, Ikan Hiu) */}
          {onChangeAnomalySkin && (
            <div className="space-y-2 border-b pb-4" style={{borderColor: theme.border}}>
              <div className="text-xs font-bold" style={{color: theme.text}}>
                Wujud Karakter Anomali
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {ANOMALY_SKIN_OPTIONS.map((opt) => {
                  const active = anomalySkin === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeAnomalySkin(opt.id)}
                      className="pixel-btn px-2 py-2 text-center text-xs font-bold"
                      style={{
                        backgroundColor: active ? theme.accent : theme.surface,
                        color: active ? theme.accentInk : theme.text,
                        borderColor: active ? theme.accent : theme.border,
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Logo Kampung & Shortcut Foto Hadiah */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold" style={{color: theme.text}}>
              Logo Kampung (opsional)
            </div>
            <div className="flex items-center gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg"
                style={{backgroundColor: theme.surface, border: `1.5px solid ${theme.border}`}}
              >
                {content.stationLogoUrl ? (
                  <img
                    src={content.stationLogoUrl}
                    alt={content.stationName}
                    className="h-full w-full object-contain p-1"
                  />
                ) : (
                  <ImagePlus className="h-4 w-4 opacity-45" />
                )}
              </div>
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleLogoUpload(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="pixel-btn px-3 py-1.5 text-xs font-semibold"
                  style={{backgroundColor: theme.surface, color: theme.text, borderColor: theme.border}}
                >
                  {content.stationLogoUrl ? 'Ganti Logo' : 'Unggah Logo'}
                </button>
                {content.stationLogoUrl && (
                  <button
                    type="button"
                    onClick={() => onUpdateContent({...content, stationLogoUrl: undefined})}
                    className="inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs"
                    style={{backgroundColor: theme.surface, color: theme.muted}}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus
                  </button>
                )}
              </div>
            </div>

            {hasUnsavedGlobal && (
              <button
                type="button"
                disabled={savingGlobal}
                onClick={onSaveGlobalTheme}
                className="pixel-btn inline-flex w-full items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold disabled:opacity-60"
                style={{backgroundColor: theme.accent, color: theme.accentInk}}
              >
                <Save className="h-3.5 w-3.5" />
                {savingGlobal ? 'Menyimpan logo...' : 'Simpan Perubahan Logo'}
              </button>
            )}
            {!hasUnsavedGlobal && (
              <div className="flex items-center gap-1.5 text-[11px]" style={{color: theme.muted}}>
                <Check className="h-3.5 w-3.5 shrink-0" style={{color: theme.anomalyMain}} />
                <span>Font &amp; logo tersinkron otomatis untuk semua warga.</span>
              </div>
            )}

            {onOpenCampaignUpload && (
              <button
                type="button"
                onClick={onOpenCampaignUpload}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold hover:opacity-85"
                style={{
                  backgroundColor: theme.surface,
                  color: theme.accent,
                  border: `1.5px solid ${theme.border}`,
                }}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                Buka Upload Foto Hadiah
              </button>
            )}

            {onToggleShowStaffInLeaderboard && (
              <label
                className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs"
                style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
              >
                <span style={{color: theme.text}}>Tampilkan Admin di Leaderboard</span>
                <input
                  type="checkbox"
                  checked={showStaffInLeaderboard}
                  onChange={(e) => onToggleShowStaffInLeaderboard(e.target.checked)}
                  className="h-4 w-4 accent-sky-600"
                />
              </label>
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
