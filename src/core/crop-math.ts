import type { CapturePayload, PixelCropRect, SelectionRect } from '../shared/types.js';

export const MIN_SELECTION_PX = 10;

export function normalizeSelectionRect(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  viewportWidth: number,
  viewportHeight: number
): SelectionRect {
  const clampedStartX = Math.max(0, Math.min(viewportWidth, startX));
  const clampedStartY = Math.max(0, Math.min(viewportHeight, startY));
  const clampedEndX = Math.max(0, Math.min(viewportWidth, endX));
  const clampedEndY = Math.max(0, Math.min(viewportHeight, endY));

  const x = Math.min(clampedStartX, clampedEndX);
  const y = Math.min(clampedStartY, clampedEndY);
  const width = Math.abs(clampedEndX - clampedStartX);
  const height = Math.abs(clampedEndY - clampedStartY);

  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
  };
}

export function isSelectionValid(rect: SelectionRect): boolean {
  return rect.width >= MIN_SELECTION_PX && rect.height >= MIN_SELECTION_PX;
}

/**
 * Computes exact pixel crop coordinates on the captured bitmap.
 * Uses actual image dimensions vs CSS viewport dimensions so Chrome zoom levels
 * and HiDPI displays stay pixel-accurate.
 */
export function computePixelCropRect(
  payload: CapturePayload,
  imageWidth: number,
  imageHeight: number
): PixelCropRect {
  const safeViewportW = Math.max(1, payload.viewportWidth);
  const safeViewportH = Math.max(1, payload.viewportHeight);
  const scaleX = imageWidth / safeViewportW;
  const scaleY = imageHeight / safeViewportH;

  const rawSx = Math.floor(payload.rect.x * scaleX);
  const rawSy = Math.floor(payload.rect.y * scaleY);
  const rawSw = Math.ceil(payload.rect.width * scaleX);
  const rawSh = Math.ceil(payload.rect.height * scaleY);

  const sx = Math.max(0, Math.min(imageWidth - 1, rawSx));
  const sy = Math.max(0, Math.min(imageHeight - 1, rawSy));
  const sw = Math.max(1, Math.min(imageWidth - sx, rawSw));
  const sh = Math.max(1, Math.min(imageHeight - sy, rawSh));

  return { sx, sy, sw, sh };
}

/**
 * Computes an adaptive upscale factor so small UI text or low-res image text
 * reaches optimal character height (~30-40px) for Tesseract LSTM OCR.
 */
export function computeUpscaleFactor(cropWidth: number, cropHeight: number): number {
  const maxOutputDim = 2600;
  let scale = 1;

  if (cropWidth < 450 || cropHeight < 120) {
    scale = 3;
  } else if (cropWidth < 950 || cropHeight < 280) {
    scale = 2;
  } else if (cropWidth < 1400) {
    scale = 1.5;
  }

  const cappedByW = maxOutputDim / Math.max(1, cropWidth);
  const cappedByH = maxOutputDim / Math.max(1, cropHeight);
  const finalScale = Math.min(scale, cappedByW, cappedByH);

  return Math.max(1, Number(finalScale.toFixed(2)));
}
