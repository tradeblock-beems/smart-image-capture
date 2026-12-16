'use client';

import { useEffect, useRef } from 'react';

/** Quarter-turn rotation, clockwise (top of the phone turned right = 90) */
export type QuarterTurn = 0 | 90 | 180 | 270;

/** How far past a bucket boundary (45°) the reading must go before switching */
const HYSTERESIS_DEG = 15;
/** |gravity z| above this means the phone is near flat: rotation is ambiguous */
const FLAT_Z = 0.8;

interface DeviceOrientationEventWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

/**
 * Ask for motion access (iOS Safari prompts; other browsers don't need it).
 * Call synchronously at the start of a tap handler, before any await.
 */
export function requestMotionPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof DeviceOrientationEvent === 'undefined') {
    return Promise.resolve(false);
  }
  const ctor = DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission;
  if (typeof ctor.requestPermission !== 'function') return Promise.resolve(true);
  return ctor
    .requestPermission()
    .then((result) => result === 'granted')
    .catch(() => false);
}

/**
 * Phone rotation relative to upright portrait from W3C Euler angles (degrees),
 * via the gravity direction in the screen plane. null when near flat.
 */
export function rotationFromEuler(
  beta: number,
  gamma: number,
  previous: QuarterTurn | null
): QuarterTurn | null {
  const b = (beta * Math.PI) / 180;
  const g = (gamma * Math.PI) / 180;
  const gx = Math.cos(b) * Math.sin(g);
  const gy = -Math.sin(b);
  const gz = -Math.cos(b) * Math.cos(g);
  if (Math.abs(gz) > FLAT_Z) return null;

  const deg = (((Math.atan2(gx, -gy) * 180) / Math.PI) + 360) % 360;
  if (previous !== null) {
    // Stay on the previous bucket until clearly past its boundary
    const distance = Math.abs(((deg - previous + 540) % 360) - 180);
    if (distance <= 45 + HYSTERESIS_DEG) return previous;
  }
  return ((Math.round(deg / 90) * 90) % 360) as QuarterTurn;
}

/**
 * Current phone rotation from deviceorientation events, as a ref (read at
 * capture time; no re-renders). null until a usable reading arrives.
 */
export function useDeviceRotation() {
  const rotationRef = useRef<QuarterTurn | null>(null);
  const readingRef = useRef<{ beta: number; gamma: number } | null>(null);

  useEffect(() => {
    const onOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta === null || event.gamma === null) return;
      readingRef.current = { beta: event.beta, gamma: event.gamma };
      rotationRef.current = rotationFromEuler(event.beta, event.gamma, rotationRef.current);
    };
    window.addEventListener('deviceorientation', onOrientation);
    return () => window.removeEventListener('deviceorientation', onOrientation);
  }, []);

  return { rotationRef, readingRef };
}
