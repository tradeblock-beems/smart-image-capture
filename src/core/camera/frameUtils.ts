/**
 * Frame processing utilities for camera capture
 */

/**
 * Resize ImageData to target dimensions
 * Used to prepare frames for ML model input
 */
export function resizeImageData(
  imageData: ImageData,
  targetWidth: number,
  targetHeight: number
): ImageData {
  // Create canvases for resize operation
  const sourceCanvas = document.createElement('canvas');
  const targetCanvas = document.createElement('canvas');

  sourceCanvas.width = imageData.width;
  sourceCanvas.height = imageData.height;
  targetCanvas.width = targetWidth;
  targetCanvas.height = targetHeight;

  const sourceCtx = sourceCanvas.getContext('2d');
  const targetCtx = targetCanvas.getContext('2d');

  if (!sourceCtx || !targetCtx) {
    throw new Error('Failed to get canvas context');
  }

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
