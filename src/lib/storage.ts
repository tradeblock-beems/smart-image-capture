/**
 * Local Storage utilities for capture session persistence
 */

import { CapturedImage } from '@/core/capture/types';

const STORAGE_KEY = 'smart-capture-session';
const NOTES_KEY = 'smart-capture-notes';
const TOUCH_UP_KEY = 'smart-capture-touchup';

/** Tester notes: one per angle, plus RUN_NOTE_KEY for the whole run */
export type CaptureNotes = Record<string, string>;
export const RUN_NOTE_KEY = '_run';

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
    localStorage.removeItem(NOTES_KEY);
    localStorage.removeItem(TOUCH_UP_KEY);
  } catch (error) {
    console.error('Failed to clear captures:', error);
  }
}

/**
 * Get tester notes from localStorage
 */
export function getNotes(): CaptureNotes {
  try {
    const stored = localStorage.getItem(NOTES_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch (error) {
    console.error('Failed to get notes:', error);
    return {};
  }
}

/**
 * Save tester notes to localStorage
 */
export function saveNotes(notes: CaptureNotes): void {
  try {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
  } catch (error) {
    console.error('Failed to save notes:', error);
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

  // A new photo follows the run's touch-up choice, not the old photo's toggle
  const touchUp = getTouchUpState();
  if (capture.angleId in touchUp.overrides) {
    const overrides = { ...touchUp.overrides };
    delete overrides[capture.angleId];
    saveTouchUpState({ ...touchUp, overrides });
  }
}

/**
 * Touch-up decision: the run-wide choice (null = not asked yet) plus per-photo
 * overrides from the review screen's wand. Rendered photos are never stored.
 */
export interface TouchUpState {
  choice: 'on' | 'off' | null;
  overrides: Record<string, boolean>;
}

export function getTouchUpState(): TouchUpState {
  try {
    const stored = localStorage.getItem(TOUCH_UP_KEY);
    if (stored) return { choice: null, overrides: {}, ...JSON.parse(stored) };
  } catch (error) {
    console.error('Failed to get touch-up state:', error);
  }
  return { choice: null, overrides: {} };
}

export function saveTouchUpState(state: TouchUpState): void {
  try {
    localStorage.setItem(TOUCH_UP_KEY, JSON.stringify(state));
  } catch (error) {
    console.error('Failed to save touch-up state:', error);
  }
}

/** Whether a photo is shown and saved touched up */
export function isTouchedUp(state: TouchUpState, angleId: string): boolean {
  return state.overrides[angleId] ?? state.choice === 'on';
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
