/**
 * Local Storage utilities for capture session persistence
 */

import { CapturedImage } from '@/core/capture/types';

const STORAGE_KEY = 'smart-capture-session';

interface StoredSession {
  captures: CapturedImage[];
  profileId: string;
  timestamp: string;
}

/**
 * Save captures to localStorage
 */
export function saveCaptures(captures: CapturedImage[], profileId: string): void {
  try {
    const session: StoredSession = {
      captures,
      profileId,
      timestamp: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch (error) {
    console.error('Failed to save captures:', error);
  }
}

/**
 * Get captures from localStorage
 */
export function getCaptures(): CapturedImage[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];

    const session: StoredSession = JSON.parse(stored);
    // Restore Date objects
    return session.captures.map((c) => ({
      ...c,
      timestamp: new Date(c.timestamp),
    }));
  } catch (error) {
    console.error('Failed to get captures:', error);
    return [];
  }
}

/**
 * Clear captures from localStorage
 */
export function clearCaptures(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.error('Failed to clear captures:', error);
  }
}

/**
 * Get the stored session
 */
export function getStoredSession(): StoredSession | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    return JSON.parse(stored);
  } catch (error) {
    console.error('Failed to get session:', error);
    return null;
  }
}

/**
 * Add a single capture to storage
 */
export function addCapture(capture: CapturedImage, profileId: string): void {
  const existing = getCaptures();
  // Replace if same angle already exists
  const filtered = existing.filter((c) => c.angleId !== capture.angleId);
  saveCaptures([...filtered, capture], profileId);
}

/**
 * Remove a capture by angle ID
 */
export function removeCapture(angleId: string): void {
  const session = getStoredSession();
  if (!session) return;

  const filtered = session.captures.filter((c) => c.angleId !== angleId);
  saveCaptures(filtered, session.profileId);
}

/**
 * Download all captures as a ZIP file
 * Note: Requires JSZip library for full implementation
 * This is a simplified version that downloads images individually
 */
export async function downloadCaptures(captures: CapturedImage[]): Promise<void> {
  for (const capture of captures) {
    const link = document.createElement('a');
    link.href = capture.imageDataUrl;
    link.download = `${capture.angleId}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    // Small delay between downloads
    await new Promise((r) => setTimeout(r, 100));
  }
}
