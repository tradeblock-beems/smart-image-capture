'use client';

import { useCallback } from 'react';

type HapticPattern = 'success' | 'warning' | 'error' | 'light' | 'medium' | 'heavy';

interface UseHapticsReturn {
  /** Trigger haptic feedback */
  vibrate: (pattern?: HapticPattern) => void;
  /** Whether haptics are supported */
  isSupported: boolean;
}

/**
 * Hook for haptic feedback using the Vibration API
 */
export function useHaptics(): UseHapticsReturn {
  const isSupported = typeof navigator !== 'undefined' && 'vibrate' in navigator;

  const vibrate = useCallback(
    (pattern: HapticPattern = 'light') => {
      if (!isSupported) return;

      // Define vibration patterns (in milliseconds)
      const patterns: Record<HapticPattern, number | number[]> = {
        light: 10,
        medium: 25,
        heavy: 50,
        success: [10, 50, 20], // Short, pause, short
        warning: [25, 25, 25], // Three medium pulses
        error: [50, 100, 50, 100, 50], // Three heavy pulses
      };

      const vibrationPattern = patterns[pattern];

      try {
        navigator.vibrate(vibrationPattern);
      } catch {
        // Silently fail if vibration is not available
      }
    },
    [isSupported]
  );

  return {
    vibrate,
    isSupported,
  };
}
