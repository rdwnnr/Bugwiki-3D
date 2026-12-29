import React, {useEffect} from 'react';
import {
  BookOpen,
  ClipboardList,
  Globe2,
  Info,
  Languages,
  MessageSquare,
  ShieldCheck,
  Ship,
  Sparkles,
  Trophy,
  Waves,
  X,
} from 'lucide-react';
import type {ThemeConfig} from '../types';

interface AboutModalProps {
  open: boolean;
  theme: ThemeConfig;
  stationName: string;
  stationLogoUrl?: string;
  onOpenUiSuggestions?: () => void;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({
  open,
  theme,
  stationName,
  stationLogoUrl,
  onOpenUiSuggestions,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const headingFont = 'font-pixel';

  const features = [
    {
      icon: Waves,
      title: 'Kampung Pantai Chat 3D Bahari',
      desc: 'Ngobrol langsung dengan gelembung chat 3D di atas avatar bergaya PS2 berpakaian adat Bugis di sekitar Rumah Panggung, balai-balai pantai, dan Kapal Pinisi.',
    },
    {
      icon: Globe2,
      title: 'Sinkronisasi translatewiki.net',
      desc: 'Mengambil pesan dan statistik resmi MediaWiki Core, VisualEditor, MobileFrontend, dan Echo secara live, mendukung Bugis Latin (bug) maupun Aksara Lontara (bug-bugi).',
    },
    {
      icon: Sparkles,
      title: 'Karakter Anomali Tiap 5 Menit',
      desc: 'Teman hewan (Kucing Hitam, Ayam Jago, atau Hiu Emas) yang berjalan di halaman dan membawa tantangan terjemahan atau revisi untuk poin bonus harian.',
    },
    {
      icon: ClipboardList,
      title: 'Mading Pantai & Papan Peringkat',
      desc: 'Papan Mading Pantai untuk topik singkat dan Papan Leaderboard berdiri berdampingan di pelataran tengah kampung pantai untuk diskusi ringan dan memantau peringkat.',
    },
    {
      icon: BookOpen,
      title: 'Glosari Bugis Otomatis',
      desc: 'Kumpulan padanan kata yang sering digunakan dari terjemahan yang telah diterima agar istilah tetap seragam.',
    },
    {
      icon: MessageSquare,
      title: 'Obrolan Real-Time & Kehadiran',
      desc: 'Pantau status online admin/atmin dan sesama kontributor secara langsung serta kirim pesan cepat ketika sedang aktif.',
    },
    {
      icon: ShieldCheck,
      title: 'Tiga Tingkat Peran & Kurasi',
      desc: 'Struktur atmin (pengendali global), admin (peninjau terjemahan), dan pengguna (kontributor) menjaga kualitas hasil terjemahan dan kenyamanan komunitas.',
    },
    {
      icon: Languages,
      title: 'Usulan Lokalisasi Antarmuka',
      desc: 'Pengguna bisa mengusulkan terjemahan Bahasa Bugis untuk nama menu, tombol, istilah teknis, dan teks penjelasan aplikasi.',
    },
  ];

  return (
    <div
      className="wood-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Tentang Aplikasi Bugwiki 3D"
    >
      <div
        className="wood-panel relative flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden"
        style={{
          color: theme.text,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="wood-header flex shrink-0 items-center justify-between gap-2 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {stationLogoUrl ? (
              <img
                src={stationLogoUrl}
                alt={stationName}
                className="h-8 w-8 shrink-0 rounded object-cover"
                style={{border: `1.5px solid ${theme.border}`}}
              />
            ) : (
              <div
                className="wood-icon-btn flex h-8 w-8 shrink-0 items-center justify-center"
                style={{backgroundColor: theme.panel, color: theme.accent}}
              >
                <Ship className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className={`${headingFont} truncate text-sm`} style={{color: theme.accent}}>
                Tentang {stationName}
              </h2>
              <p className="truncate text-[10px]" style={{color: theme.muted}}>
                Kampung bahari 3D penerjemahan MediaWiki · Bahasa Bugis (bug & bug-bugi)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="wood-icon-btn flex h-8 w-8 shrink-0 items-center justify-center hover:opacity-85"
            style={{backgroundColor: theme.panel, color: theme.text}}
            aria-label="Tutup tentang aplikasi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="studio-scroll flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <div
            className="space-y-2 rounded p-3.5 text-xs leading-relaxed"
            style={{backgroundColor: theme.surface, border: `1.5px solid ${theme.border}`}}
          >
            <p className="font-semibold" style={{color: theme.text}}>
              Apa itu {stationName}?
            </p>
            <p style={{color: theme.muted}}>
              <strong>{stationName}</strong> adalah kampung bahari 3D dengan Rumah Panggung, balai-balai kayu,
              dan kapal Pinisi untuk menerjemahkan antarmuka <strong>MediaWiki</strong> di{' '}
              <strong>translatewiki.net</strong> secara ramah, kolaboratif, dan menyenangkan—berfokus pada
              pelestarian <strong>Bahasa Bugis</strong> baik Latin (<code>bug</code>) maupun Aksara Lontara
              (<code>bug-bugi</code> · <span className="font-lontara">ᨅᨔ ᨕᨘᨁᨗ</span>).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded p-3"
                  style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold" style={{color: theme.accent}}>
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{feat.title}</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed" style={{color: theme.muted}}>
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded p-3 text-[11px]"
            style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
          >
            <div className="flex items-center gap-2" style={{color: theme.muted}}>
              <Trophy className="h-4 w-4 shrink-0" style={{color: theme.accent}} />
              <span>Bantu menerjemahkan nama menu & istilah teknis aplikasi ini ke Bahasa Bugis!</span>
            </div>
            {onOpenUiSuggestions && (
              <button
                type="button"
                onClick={onOpenUiSuggestions}
                className="pixel-btn shrink-0 px-3 py-1.5 text-[11px] font-bold"
                style={{backgroundColor: theme.accent, color: theme.accentInk}}
              >
                Beri Saran Bahasa
              </button>
            )}
          </div>
        </div>

        <div
          className="shrink-0 px-4 py-2 text-center text-[10px]"
          style={{color: theme.muted, borderTop: `1px solid ${theme.border}`}}
        >
          Terhubung dengan translatewiki.net · Dibangun untuk komunitas kontributor Bahasa Bugis.
        </div>
      </div>
    </div>
  );
};
