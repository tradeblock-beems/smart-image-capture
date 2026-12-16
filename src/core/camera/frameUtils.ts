/**
 * Frame processing utilities for camera capture
 */

/**
 * Reusable canvases for the per-frame hot path. iOS Safari caps total canvas
 * memory and frees canvases lazily, so creating one per frame (15 fps) is risky.
 * Every use resets the transform and size-checks; getImageData copies pixels, so
 * sharing is safe for synchronous callers.
 */
const scratch = new Map<string, { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }>();

function scratchCanvas(key: string, width: number, height: number) {
  let entry = scratch.get(key);
  if (!entry) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Failed to get canvas context');
    entry = { canvas, ctx };
    scratch.set(key, entry);
  }
  const { canvas, ctx } = entry;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return entry;
}

/**
 * Whether a frame is blank (undrawn or near-black / near-uniform). Samples a
 * 32×32 grid; Rec.601 luminance on a 0–1 scale. `undrawn` = all sampled alpha 0.
 */
export function isBlankFrame(imageData: ImageData): { blank: boolean; undrawn: boolean } {
  const { data, width, height } = imageData;
  if (width === 0 || height === 0) return { blank: true, undrawn: true };
  const grid = 32;
  let sum = 0, sumSq = 0, n = 0, alpha = 0;
  for (let gy = 0; gy < grid; gy++) {
    const y = Math.floor(((gy + 0.5) * height) / grid);
    for (let gx = 0; gx < grid; gx++) {
      const x = Math.floor(((gx + 0.5) * width) / grid);
      const i = (y * width + x) * 4;
      const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
      sum += lum;
      sumSq += lum * lum;
      alpha += data[i + 3];
      n++;
    }
  }
  const mean = sum / n;
  const std = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
  return { blank: mean < 0.03 || std < 0.01, undrawn: alpha === 0 };
}

/**
 * Resize ImageData to target dimensions
 * Used to prepare frames for ML model input
 */
export function resizeImageData(
  imageData: ImageData,
  targetWidth: number,
  targetHeight: number
): ImageData {
  // Reused canvases (called every frame for the model input)
  const { canvas: sourceCanvas, ctx: sourceCtx } = scratchCanvas('resize-source', imageData.width, imageData.height);
  const { ctx: targetCtx } = scratchCanvas('resize-target', targetWidth, targetHeight);

  // Draw original image data to source canvas
  sourceCtx.putImageData(imageData, 0, 0);

  // Draw scaled to target canvas
  targetCtx.drawImage(
    sourceCanvas,
    0,
    0,
    imageData.width,
    imageData.height,
    0,
    0,
    targetWidth,
    targetHeight
  );

  return targetCtx.getImageData(0, 0, targetWidth, targetHeight);
}

/**
 * Convert ImageData to normalized Float32Array for ML model input
 * Normalizes pixel values from [0, 255] to [0, 1]
 * IMPORTANT: Must match training preprocessing (rescale=1.0/255)
 */
export function normalizeImageData(imageData: ImageData): Float32Array {
  const { data, width, height } = imageData;
  const numPixels = width * height;

  // Create output array (3 channels: RGB)
  const normalized = new Float32Array(numPixels * 3);

  for (let i = 0; i < numPixels; i++) {
    const srcIdx = i * 4; // RGBA
    const dstIdx = i * 3; // RGB

    // Normalize from [0, 255] to [0, 1] - matches training preprocessing
    normalized[dstIdx] = data[srcIdx] / 255.0;           // R
    normalized[dstIdx + 1] = data[srcIdx + 1] / 255.0;   // G
    normalized[dstIdx + 2] = data[srcIdx + 2] / 255.0;   // B
  }

  return normalized;
}

/**
 * Prepare ImageData for model inference
 * Resizes and normalizes in one operation
 */
export function prepareFrameForModel(
  imageData: ImageData,
  inputSize: [number, number]
): Float32Array {
  const resized = resizeImageData(imageData, inputSize[0], inputSize[1]);
  return normalizeImageData(resized);
}

/**
 * Convert ImageData to base64 data URL
 */
export function imageDataToDataUrl(
  imageData: ImageData,
  format: 'image/jpeg' | 'image/png' = 'image/jpeg',
  quality: number = 0.9
): string {
  const canvas = document.createElement('canvas');
  canvas.width = imageData.width;
  canvas.height = imageData.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to get canvas context');

  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL(format, quality);
}

/**
 * Convert base64 data URL to ImageData
 */
export async function dataUrlToImageData(dataUrl: string): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Failed to get canvas context'));
        return;
      }

      ctx.drawImage(img, 0, 0);
      resolve(ctx.getImageData(0, 0, img.width, img.height));
    };
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = dataUrl;
  });
}

/**
 * Rotate ImageData clockwise by a quarter-turn multiple (sync, for capture)
 */
export function rotateImageData(imageData: ImageData, degrees: 90 | 180 | 270): ImageData {
  const { canvas: input, ctx: inputCtx } = scratchCanvas('rotate-source', imageData.width, imageData.height);
  inputCtx.putImageData(imageData, 0, 0);

  const sideways = degrees !== 180;
  const { canvas, ctx } = scratchCanvas(
    'rotate-target',
    sideways ? imageData.height : imageData.width,
    sideways ? imageData.width : imageData.height
  );

  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((degrees * Math.PI) / 180);
  ctx.drawImage(input, -imageData.width / 2, -imageData.height / 2);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/**
 * Rotate a photo data URL 90° clockwise (JPEG at quality 0.92, like captures)
 */
export async function rotateDataUrlClockwise(dataUrl: string): Promise<string> {
  const rotated = rotateImageData(await dataUrlToImageData(dataUrl), 90);
  return imageDataToDataUrl(rotated, 'image/jpeg', 0.92);
}

/**
 * Calculate center crop coordinates to get a square from a rectangle
 */
export function getCenterCropCoordinates(
  width: number,
  height: number
): { x: number; y: number; size: number } {
  const size = Math.min(width, height);
  const x = Math.floor((width - size) / 2);
  const y = Math.floor((height - size) / 2);
  return { x, y, size };
}

/**
 * Center crop ImageData to a square
 */
export function centerCropToSquare(imageData: ImageData): ImageData {
  const { x, y, size } = getCenterCropCoordinates(
    imageData.width,
    imageData.height
  );

  const canvas = document.createElement('canvas');
  canvas.width = imageData.width;
  canvas.height = imageData.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to get canvas context');

  ctx.putImageData(imageData, 0, 0);
  return ctx.getImageData(x, y, size, size);
}

/**
 * Map an on-screen region to source-video pixels for a video rendered with
 * `object-fit: cover` (centered). Returns the rect in video pixel coordinates.
 * If the region spills past the video, the rect keeps the region's aspect ratio
 * (shrunk around its center, then shifted inside) so a square frame stays square.
 */
export function getCoverSourceRect(
  videoWidth: number,
  videoHeight: number,
  videoRect: { left: number; top: number; width: number; height: number },
  regionRect: { left: number; top: number; width: number; height: number }
): { x: number; y: number; width: number; height: number } {
  const scale = Math.max(videoRect.width / videoWidth, videoRect.height / videoHeight);
  const offsetX = (videoRect.width - videoWidth * scale) / 2;
  const offsetY = (videoRect.height - videoHeight * scale) / 2;

  let width = regionRect.width / scale;
  let height = regionRect.height / scale;
  const centerX = (regionRect.left - videoRect.left - offsetX) / scale + width / 2;
  const centerY = (regionRect.top - videoRect.top - offsetY) / scale + height / 2;

  const fit = Math.min(1, videoWidth / width, videoHeight / height);
  width *= fit;
  height *= fit;
  const x = Math.min(Math.max(0, centerX - width / 2), videoWidth - width);
  const y = Math.min(Math.max(0, centerY - height / 2), videoHeight - height);

  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}

/**
 * Grab the part of a playing video that sits under an on-screen element
 * (e.g. the capture frame), at the video's native resolution.
 */
export function captureVideoRegion(
  video: HTMLVideoElement,
  region: HTMLElement
): ImageData | null {
  if (!video.videoWidth || !video.videoHeight) return null;

  const rect = getCoverSourceRect(
    video.videoWidth,
    video.videoHeight,
    video.getBoundingClientRect(),
    region.getBoundingClientRect()
  );
  if (rect.width <= 0 || rect.height <= 0) return null;

  let ctx: CanvasRenderingContext2D;
  try {
    ({ ctx } = scratchCanvas('video-region', rect.width, rect.height));
  } catch {
    return null;
  }

  ctx.drawImage(video, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height);
  return ctx.getImageData(0, 0, rect.width, rect.height);
}
