/**
 * Test-run export: photos + tester notes + capture details in one zip,
 * handed to the OS share sheet (AirDrop) or downloaded. Nothing is uploaded (SC3).
 */

import { zipSync, strToU8 } from 'fflate';
import { CapturedImage } from '@/core/capture/types';
import { ObjectProfile } from '@/profiles/types';
import { CaptureNotes, RUN_NOTE_KEY, TouchUpState } from './storage';
import { TouchUpParams } from '@/core/enhance';

/** The version of a photo that's shown and saved */
export interface FinalPhoto {
  dataUrl: string;
  touchedUp: boolean;
  params?: TouchUpParams;
}

interface PhotoEntry {
  file: string;
  angleId: string;
  angle: string;
  capture: 'auto' | 'manual';
  /** Angle score when captured (manual: last score seen, 0 if none); raw, uncalibrated */
  targetScoreAtCapture: number;
  capturedAt: string;
  width: number | null;
  height: number | null;
  note: string;
  touchedUp: boolean;
  /** The untouched photo, when the saved one is touched up */
  originalFile: string | null;
  touchUpParams: TouchUpParams | null;
  autoRotated: number;
  orientationReading: { beta: number; gamma: number } | null;
  sourceSize: string | null;
  blankFramesSkipped: number;
  blankAlphaZero: boolean;
  cameraInfo: string | null;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function runId(date: Date): string {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(
    date.getHours()
  )}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export type ImageSizes = Record<string, { width: number; height: number }>;

function imageSize(dataUrl: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

/**
 * Measure captured photos ahead of export, so the share call can run
 * directly in the tap handler (iOS Safari requires a user gesture)
 */
export async function measureCaptures(captures: CapturedImage[]): Promise<ImageSizes> {
  const sizes: ImageSizes = {};
  for (const capture of captures) {
    const size = await imageSize(capture.imageDataUrl);
    if (size) sizes[capture.angleId] = size;
  }
  return sizes;
}

function buildMarkdown(
  id: string,
  exportedAt: Date,
  runNote: string,
  photos: PhotoEntry[],
  missing: string[],
  touchUpChoice: TouchUpState['choice']
): string {
  const lines = [
    `# Smart Capture test run ${id}`,
    '',
    `- Exported: ${exportedAt.toISOString()}`,
    `- Device: ${navigator.userAgent}`,
    `- Screen: ${window.screen.width}×${window.screen.height} @${window.devicePixelRatio}x`,
    `- Photos: ${photos.length} (${photos.filter((p) => p.capture === 'manual').length} manual)`,
    `- Missing: ${missing.length > 0 ? missing.join(', ') : 'none'}`,
    `- Touch-up choice: ${touchUpChoice ?? 'not asked'} (${photos.filter((p) => p.touchedUp).length} photos touched up)`,
    '- Angle scores are raw, uncalibrated model output: sides sum both side classes; front is the best of upright and rotated copies',
    '',
    '## Run notes',
    '',
    runNote.trim() || '_(none)_',
    '',
  ];
  for (const p of photos) {
    lines.push(
      `## ${p.angle} (${p.file})`,
      '',
      `- ${p.capture === 'auto' ? 'Auto-captured' : 'Manual capture'} at ${p.capturedAt}`,
      `- Size: ${p.width && p.height ? `${p.width}×${p.height}` : 'unknown'}`,
      p.capture === 'auto'
        ? `- Angle score at capture: ${p.targetScoreAtCapture.toFixed(2)}`
        : `- Last angle score before tapping (0 if the model wasn't running): ${p.targetScoreAtCapture.toFixed(2)}`,
      `- Touch-up: ${p.touchedUp ? `on (original: ${p.originalFile})` : 'off'}${
        p.touchUpParams
          ? `; gains R${p.touchUpParams.gains[0].toFixed(2)} G${p.touchUpParams.gains[1].toFixed(2)} B${p.touchUpParams.gains[2].toFixed(2)}, levels ${p.touchUpParams.lo.toFixed(2)}–${p.touchUpParams.hi.toFixed(2)}, gamma ${p.touchUpParams.gamma.toFixed(2)}`
          : ''
      }`,
      `- Auto-rotated: ${p.autoRotated}°${
        p.orientationReading
          ? ` (beta ${p.orientationReading.beta.toFixed(0)}, gamma ${p.orientationReading.gamma.toFixed(0)})`
          : ' (no motion reading)'
      }; camera stream ${p.sourceSize ?? 'unknown'}`,
      `- Blank frames skipped: ${p.blankFramesSkipped}${p.blankAlphaZero ? ' (some undrawn)' : ''}; camera: ${p.cameraInfo ?? 'unknown'}`,
      '',
      p.note.trim() || '_(no note)_',
      ''
    );
  }
  return lines.join('\n');
}

/**
 * Build the test-run zip: NN-angle.jpg files, run.md (readable) and run.json (structured).
 * Synchronous on purpose: see measureCaptures.
 */
export function buildTestRunZip(
  captures: CapturedImage[],
  notes: CaptureNotes,
  sizes: ImageSizes,
  profile: ObjectProfile,
  finals: Record<string, FinalPhoto> = {},
  touchUpChoice: TouchUpState['choice'] = null
): File {
  const exportedAt = new Date();
  const id = runId(exportedAt);
  const files: Record<string, Uint8Array | [Uint8Array, { level: 0 }]> = {};
  const photos: PhotoEntry[] = [];
  const missing: string[] = [];

  profile.angles.forEach((angle, index) => {
    const capture = captures.find((c) => c.angleId === angle.id);
    if (!capture) {
      missing.push(angle.displayName);
      return;
    }
    const file = `${pad(index + 1)}-${angle.id}.jpg`;
    const final = finals[angle.id];
    const touchedUp = Boolean(final?.touchedUp && final.dataUrl !== capture.imageDataUrl);
    const originalFile = touchedUp ? `${pad(index + 1)}-${angle.id}.original.jpg` : null;
    // JPEGs are already compressed; store them as-is
    files[file] = [dataUrlToBytes(touchedUp ? final.dataUrl : capture.imageDataUrl), { level: 0 }];
    if (originalFile) files[originalFile] = [dataUrlToBytes(capture.imageDataUrl), { level: 0 }];
    photos.push({
      file,
      angleId: angle.id,
      angle: angle.displayName,
      capture: capture.wasManual ? 'manual' : 'auto',
      targetScoreAtCapture: capture.confidence,
      capturedAt: new Date(capture.timestamp).toISOString(),
      width: sizes[angle.id]?.width ?? null,
      height: sizes[angle.id]?.height ?? null,
      note: notes[angle.id] ?? '',
      touchedUp,
      originalFile,
      touchUpParams: final?.params ?? null,
      autoRotated: capture.autoRotated ?? 0,
      orientationReading: capture.orientationReading ?? null,
      sourceSize: capture.sourceSize ?? null,
      blankFramesSkipped: capture.blankFramesSkipped ?? 0,
      blankAlphaZero: capture.blankAlphaZero ?? false,
      cameraInfo: capture.cameraInfo ?? null,
    });
  });

  const runNote = notes[RUN_NOTE_KEY] ?? '';
  const json = {
    runId: id,
    profileId: profile.id,
    exportedAt: exportedAt.toISOString(),
    userAgent: navigator.userAgent,
    screen: {
      width: window.screen.width,
      height: window.screen.height,
      devicePixelRatio: window.devicePixelRatio,
    },
    runNote,
    touchUpChoice,
    missing,
    photos,
  };

  files['run.md'] = strToU8(buildMarkdown(id, exportedAt, runNote, photos, missing, touchUpChoice));
  files['run.json'] = strToU8(JSON.stringify(json, null, 2));

  const zipped = zipSync(files);
  return new File([zipped as Uint8Array<ArrayBuffer>], `smart-capture-run-${id}.zip`, { type: 'application/zip' });
}

/**
 * Hand the zip to the share sheet when the browser can share files, else download it.
 * Returns how it was delivered; 'cancelled' if the user closed the share sheet.
 */
export async function shareOrDownload(file: File): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return 'shared';
    } catch (error) {
      if ((error as DOMException).name === 'AbortError') return 'cancelled';
      console.error('Share failed, downloading instead:', error);
    }
  }

  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
