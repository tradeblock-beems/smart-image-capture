/**
 * General utility functions
 */

/**
 * Format a date as a human-readable string
 */
export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

/**
 * Format duration in seconds as mm:ss
 */
export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Clamp a number between min and max
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Linear interpolation between two values
 */
export function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

/**
 * Convert a hex color to RGB values
 */
export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : null;
}

/**
 * Interpolate between two colors based on progress (0-1)
 */
export function interpolateColor(
  color1: string,
  color2: string,
  progress: number
): string {
  const rgb1 = hexToRgb(color1);
  const rgb2 = hexToRgb(color2);

  if (!rgb1 || !rgb2) return color1;

  const r = Math.round(lerp(rgb1.r, rgb2.r, progress));
  const g = Math.round(lerp(rgb1.g, rgb2.g, progress));
  const b = Math.round(lerp(rgb1.b, rgb2.b, progress));

  return `rgb(${r}, ${g}, ${b})`;
}

/** Default confidence threshold - should match profile settings */
export const DEFAULT_CONFIDENCE_THRESHOLD = 0.55;

/**
 * Get confidence color based on value and lock state
 * @param confidence - Confidence value (0-1)
 * @param threshold - Confidence threshold from profile (default 0.55)
 * @param isLocked - Whether capture is locked (always returns success color)
 */
export function getConfidenceColor(
  confidence: number,
  threshold: number = DEFAULT_CONFIDENCE_THRESHOLD,
  isLocked: boolean = false
): string {
  if (isLocked) return '#34C759'; // Success green
  if (confidence >= threshold) return '#34C759'; // Success green
  if (confidence >= threshold * 0.7) return '#FFCC00'; // Warning yellow (70% of threshold)
  return '#007AFF'; // Blue
}

/**
 * Debounce a function
 */
export function debounce<T extends (...args: Parameters<T>) => void>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Throttle a function
 */
export function throttle<T extends (...args: Parameters<T>) => void>(
  fn: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle = false;
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      fn(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}

/**
 * Check if we're running on mobile
 */
export function isMobile(): boolean {
  if (typeof window === 'undefined') return false;
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
}

/**
 * Check if we're running in a PWA
 */
export function isPWA(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches;
}
