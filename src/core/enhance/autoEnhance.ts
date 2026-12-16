/**
 * Touch-up: lighting and color correction only (no sharpening, no retouching).
 * See specs/feat-touch-up.md and docs/research/auto-enhance-photo-lighting.md.
 *
 * 1. White balance (Shades-of-Gray, p = 6) from low-saturation pixels only, with
 *    capped, blended gains. The 0.35 cutoff admits white/gray surfaces under a
 *    moderate yellow cast but excludes strongly colored subjects (a gum sole is
 *    ~0.6), so colorways aren't "corrected" toward gray. Very strong casts are
 *    left alone: when pixels can't tell light color from object color, do nothing.
 *    (A two-pass variant was tried and re-grayed a gum sole that filled the frame.)
 * 2. Auto-levels on luminance with a capped stretch.
 * 3. Brighten-only gamma: photos are never darkened.
 *
 * Parameters are first guesses checked on Beems's device-test photos, not tuned.
 */

export interface TouchUpParams {
  /** Per-channel white-balance gains (R, G, B) */
  gains: [number, number, number];
  /** Luminance black point (0-1) */
  lo: number;
  /** Luminance white point (0-1) */
  hi: number;
  /** Gamma exponent (≤ 1 brightens) */
  gamma: number;
}

const LUMA = [0.2126, 0.7152, 0.0722] as const;
const MINKOWSKI_P = 6;
const GAIN_MIN = 0.8;
const GAIN_MAX = 1.25;
const GAIN_STRENGTH = 0.7;
const NEUTRAL_MAX_SATURATION = 0.35;
const NEUTRAL_MIN_FRACTION = 0.05;
const NEUTRAL_LUM_RANGE = [0.08, 0.95] as const;
const LEVELS_PERCENTILES = [0.005, 0.995] as const;
const LEVELS_MAX_LO = 0.1;
const LEVELS_MIN_HI = 0.8;
const TARGET_MEAN = 0.45;
const GAMMA_MIN = 0.8;

export const IDENTITY_TOUCH_UP: TouchUpParams = { gains: [1, 1, 1], lo: 0, hi: 1, gamma: 1 };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Percentile of a 256-bin histogram (fraction 0-1), as a 0-1 value */
function histogramPercentile(hist: Uint32Array, total: number, fraction: number): number {
  const target = fraction * total;
  let cumulative = 0;
  for (let i = 0; i < hist.length; i++) {
    cumulative += hist[i];
    if (cumulative >= target) return i / 255;
  }
  return 1;
}

/** Gray-world gains for an illuminant estimate, capped */
function rawGains(illum: number[]): [number, number, number] {
  const mean = (illum[0] + illum[1] + illum[2]) / 3;
  return illum.map((c) => (c > 0 ? clamp(mean / c, GAIN_MIN, GAIN_MAX) : 1)) as [number, number, number];
}

/** Shades-of-Gray illuminant over mid-luminance, low-saturation pixels */
function estimateNeutralIlluminant(data: Uint8ClampedArray): { illum: number[]; count: number } | null {
  const sums = [0, 0, 0];
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
    const lum = LUMA[0] * r + LUMA[1] * g + LUMA[2] * b;
    if (lum <= NEUTRAL_LUM_RANGE[0] || lum >= NEUTRAL_LUM_RANGE[1]) continue;
    const max = Math.max(r, g, b);
    if ((max - Math.min(r, g, b)) / max >= NEUTRAL_MAX_SATURATION) continue;
    sums[0] += r ** MINKOWSKI_P;
    sums[1] += g ** MINKOWSKI_P;
    sums[2] += b ** MINKOWSKI_P;
    count++;
  }
  if (count === 0) return null;
  return { illum: sums.map((v) => (v / count) ** (1 / MINKOWSKI_P)), count };
}

/**
 * Compute touch-up parameters from the original photo
 */
export function computeTouchUp(img: ImageData): TouchUpParams {
  const { data } = img;
  const pixels = data.length / 4;
  if (pixels === 0) return IDENTITY_TOUCH_UP;

  // 1. White balance from low-saturation pixels
  const neutral = estimateNeutralIlluminant(data);
  let gains: [number, number, number] = [1, 1, 1];
  if (neutral && neutral.count / pixels >= NEUTRAL_MIN_FRACTION) {
    gains = rawGains(neutral.illum).map((g) => 1 + (g - 1) * GAIN_STRENGTH) as [number, number, number];
  }

  // 2. Levels on luminance after white balance
  const hist = new Uint32Array(256);
  for (let i = 0; i < data.length; i += 4) {
    const r = Math.min(1, (data[i] / 255) * gains[0]);
    const g = Math.min(1, (data[i + 1] / 255) * gains[1]);
    const b = Math.min(1, (data[i + 2] / 255) * gains[2]);
    hist[Math.round((LUMA[0] * r + LUMA[1] * g + LUMA[2] * b) * 255)]++;
  }
  const lo = Math.min(histogramPercentile(hist, pixels, LEVELS_PERCENTILES[0]), LEVELS_MAX_LO);
  const hi = Math.max(histogramPercentile(hist, pixels, LEVELS_PERCENTILES[1]), LEVELS_MIN_HI);

  // 3. Brighten-only gamma toward the target mean (mean after levels)
  let lumSum = 0;
  for (let i = 0; i < 256; i++) {
    lumSum += hist[i] * clamp((i / 255 - lo) / (hi - lo), 0, 1);
  }
  const meanAfterLevels = Math.max(lumSum / pixels, 1e-3);
  const rawGamma = Math.log(TARGET_MEAN) / Math.log(meanAfterLevels);
  const gamma = Number.isFinite(rawGamma) ? clamp(rawGamma, GAMMA_MIN, 1) : 1;

  return { gains, lo, hi, gamma };
}

/**
 * Apply touch-up parameters (returns a new ImageData)
 */
export function applyTouchUp(img: ImageData, p: TouchUpParams): ImageData {
  // Precompute a per-channel lookup: gain → levels → gamma
  const luts = p.gains.map((gain) => {
    const lut = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) {
      const balanced = Math.min(1, (v / 255) * gain);
      const leveled = clamp((balanced - p.lo) / (p.hi - p.lo), 0, 1);
      lut[v] = Math.round(leveled ** p.gamma * 255);
    }
    return lut;
  });

  const out = new ImageData(img.width, img.height);
  const src = img.data, dst = out.data;
  for (let i = 0; i < src.length; i += 4) {
    dst[i] = luts[0][src[i]];
    dst[i + 1] = luts[1][src[i + 1]];
    dst[i + 2] = luts[2][src[i + 2]];
    dst[i + 3] = src[i + 3];
  }
  return out;
}

/**
 * Whether the touch-up would visibly change the photo (any param beyond 2% of identity)
 */
export function isNoticeableTouchUp(p: TouchUpParams): boolean {
  return (
    p.gains.some((g) => Math.abs(g - 1) > 0.02) ||
    p.lo > 0.02 ||
    p.hi < 0.98 ||
    Math.abs(p.gamma - 1) > 0.02
  );
}
