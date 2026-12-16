/**
 * Touch-up rendering for captured photos: params from a small downsample,
 * applied to the full photo, cached in memory (never stored). See specs/feat-touch-up.md.
 */

import { computeTouchUp, applyTouchUp, isNoticeableTouchUp, TouchUpParams } from '@/core/enhance';
import { imageDataToDataUrl } from '@/core/camera/frameUtils';
import { CapturedImage } from '@/core/capture/types';

/** Params are estimated on a downsample this size (speed) */
const PARAMS_MAX_SIDE = 300;

export interface TouchUpRender {
  /** Image fingerprint the render was made from */
  fingerprint: string;
  params: TouchUpParams;
  /** Touched-up photo (JPEG 0.92, same size as the original) */
  dataUrl: string;
  /** Whether the touch-up visibly changes the photo */
  noticeable: boolean;
}

const cache = new Map<string, TouchUpRender>();

/**
 * Cheap identity for a photo's pixels: length plus samples across the data URL,
 * so a retaken or rotated photo misses the cache
 */
export function fingerprint(dataUrl: string): string {
  let hash = 0;
  const step = Math.max(1, Math.floor(dataUrl.length / 64));
  for (let i = 0; i < dataUrl.length; i += step) {
    hash = (hash * 31 + dataUrl.charCodeAt(i)) | 0;
  }
  return `${dataUrl.length}:${hash}`;
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = dataUrl;
  });
}

function drawToImageData(img: HTMLImageElement, width: number, height: number): ImageData {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to get canvas context');
  ctx.drawImage(img, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height);
}

/** Cached render for a capture, if it's ready and current */
export function getCachedTouchUp(capture: CapturedImage): TouchUpRender | undefined {
  const render = cache.get(capture.angleId);
  return render && render.fingerprint === fingerprint(capture.imageDataUrl) ? render : undefined;
}

/** Render (or reuse) a capture's touch-up */
export async function renderTouchUp(capture: CapturedImage): Promise<TouchUpRender> {
  const cached = getCachedTouchUp(capture);
  if (cached) return cached;

  const img = await loadImage(capture.imageDataUrl);
  const scale = Math.min(1, PARAMS_MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const small = drawToImageData(img, Math.round(img.naturalWidth * scale), Math.round(img.naturalHeight * scale));
  const params = computeTouchUp(small);
  const full = applyTouchUp(drawToImageData(img, img.naturalWidth, img.naturalHeight), params);

  const render: TouchUpRender = {
    fingerprint: fingerprint(capture.imageDataUrl),
    params,
    dataUrl: imageDataToDataUrl(full, 'image/jpeg', 0.92),
    noticeable: isNoticeableTouchUp(params),
  };
  cache.set(capture.angleId, render);
  return render;
}
