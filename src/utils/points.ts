export const DEFAULT_TARGET_POINTS = 2211;
export const DEFAULT_PRIZE_VALUE_IDR = 150000;
export const ANOMALY_BONUS_POINTS = 2;
export const ANOMALY_DAILY_BONUS_LIMIT = 5;

export function getLocalDayStartMs(now: Date = new Date()): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

export interface PointBreakdown {
  basePoints: number;
  wikiBonus: number;
  anomalyBonus: number;
  totalPoints: number;
  tierLabel: 'Singkat' | 'Sedang' | 'Panjang';
  wordCount: number;
}

/**
 * Skema poin adil menuju 2.211 poin = 1 Hadiah Rp150.000 (~Rp68/poin):
 * - Pesan singkat (1–3 kata): 3 poin (~Rp203)
 * - Pesan sedang (4–10 kata): 6 poin (~Rp407)
 * - Pesan panjang (>10 kata): 12 poin (~Rp814)
 * - Bonus kirim resmi ke translatewiki.net: +2 poin
 * - Bonus tantangan karakter Anomali: +2 poin (maks 5× per hari)
 */
export function calculateSuggestedPoints(
  sourceText: string,
  channel: 'draft' | 'translatewiki',
  fromAnomaly = false,
): PointBreakdown {
  const wordCount = sourceText.trim().split(/\s+/).filter(Boolean).length;
  let basePoints = 3;
  let tierLabel: 'Singkat' | 'Sedang' | 'Panjang' = 'Singkat';
  if (wordCount > 10) {
    basePoints = 12;
    tierLabel = 'Panjang';
  } else if (wordCount >= 4) {
    basePoints = 6;
    tierLabel = 'Sedang';
  }
  const wikiBonus = channel === 'translatewiki' ? 2 : 0;
  const anomalyBonus = fromAnomaly ? 2 : 0;
  return {
    basePoints,
    wikiBonus,
    anomalyBonus,
    totalPoints: Math.min(30, basePoints + wikiBonus + anomalyBonus),
    tierLabel,
    wordCount,
  };
}

export function formatIdr(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

/** Rasio acuan default: Rp150.000 / 2.211 poin ≈ Rp67,84 per poin */
export const TARGET_RATE_IDR_PER_POINT = DEFAULT_PRIZE_VALUE_IDR / DEFAULT_TARGET_POINTS;

export function calculateTargetPointsFromPrizeValue(prizeValueIdr: number): number {
  const safeValue = Math.max(0, Number(prizeValueIdr) || 0);
  if (safeValue <= 0) return DEFAULT_TARGET_POINTS;
  return Math.max(1, Math.min(100_000, Math.round(safeValue / TARGET_RATE_IDR_PER_POINT)));
}

export function calculateRupiahPerPoint(prizeValueIdr: number, targetPoints: number): number {
  const safeValue = Math.max(0, Number(prizeValueIdr) || 0);
  const safeTarget = Math.max(1, Number(targetPoints) || DEFAULT_TARGET_POINTS);
  return Math.round(safeValue / safeTarget);
}

export const MAX_IMAGE_DATA_URL_LEN = 340_000;

function isSupportedImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  return /\.(png|jpe?g|webp|gif|svg|bmp)$/i.test(file.name || '');
}

/**
 * Compress uploaded images (logo / reward T-shirt photo) client-side so
 * they stay well within Firestore document size limits without corruption.
 */
export function compressImageToDataUrl(
  file: File,
  maxDimension = 480,
  quality = 0.8,
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!isSupportedImageFile(file)) {
      reject(new Error('Pilih file gambar (PNG, JPG, WebP, GIF, atau SVG).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Isi gambar tidak valid.'));
        return;
      }
      const isSvg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '');
      if (isSvg && src.length <= 200_000) {
        resolve(src);
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung atau file rusak.'));
      img.onload = () => {
        const isPng = file.type === 'image/png' || /\.png$/i.test(file.name || '');
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia di browser ini.'));
          return;
        }

        const drawScaled = (dim: number) => {
          const scale = Math.min(1, dim / Math.max(1, img.width, img.height));
          const width = Math.max(1, Math.round(img.width * scale));
          const height = Math.max(1, Math.round(img.height * scale));
          canvas.width = width;
          canvas.height = height;
          ctx.clearRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          return {width, height};
        };

        const {width, height} = drawScaled(maxDimension);
        if (isPng && width <= 256 && height <= 256) {
          const pngUrl = canvas.toDataURL('image/png');
          if (pngUrl.length <= MAX_IMAGE_DATA_URL_LEN) {
            resolve(pngUrl);
            return;
          }
        }

        const qualities = [quality, 0.72, 0.6, 0.48, 0.36];
        for (const q of qualities) {
          const jpegUrl = canvas.toDataURL('image/jpeg', q);
          if (jpegUrl.length <= MAX_IMAGE_DATA_URL_LEN) {
            resolve(jpegUrl);
            return;
          }
        }

        // Fall back to smaller dimensions if image is still above limit
        const fallbackDims = [Math.min(maxDimension, 360), 280, 200, 160];
        for (const dim of fallbackDims) {
          drawScaled(dim);
          const jpegUrl = canvas.toDataURL('image/jpeg', 0.6);
          if (jpegUrl.length <= MAX_IMAGE_DATA_URL_LEN) {
            resolve(jpegUrl);
            return;
          }
        }

        reject(new Error('Ukuran gambar terlalu besar untuk disimpan. Pilih gambar yang lebih ringan.'));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export function sanitizeId(input: string): string {
  const cleaned = input.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}
