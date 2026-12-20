export interface RgbaImage {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface PreprocessMetadata {
  inverted: boolean;
  averageLuminance: number;
  paddedWidth: number;
  paddedHeight: number;
}

/**
 * Enhances a cropped RGBA screenshot for maximum Tesseract LSTM OCR accuracy:
 * 1. Computes luminance using Rec. 709 coefficients (handling alpha over white).
 * 2. Automatically detects dark-mode regions (avg luminance < 122) and inverts them
 *    into dark-text-on-light-background.
 * 3. Applies gentle percentile contrast stretching (2nd to 98th percentile) so
 *    low-contrast text, colored text, and anti-aliased fonts become crisp without
 *    destroying thin strokes.
 * 4. Adds a clean white quiet-zone padding border so Tesseract does not drop edge glyphs.
 */
export function preprocessRgbaForOcr(
  input: RgbaImage,
  paddingPx = 20
): { image: RgbaImage; meta: PreprocessMetadata } {
  const { width, height, data } = input;
  const pixelCount = width * height;
  const gray = new Uint8Array(pixelCount);

  let lumSum = 0;
  for (let i = 0; i < pixelCount; i += 1) {
    const off = i * 4;
    const alpha = (data[off + 3] ?? 255) / 255;
    // Composite against white if semi-transparent
    const r = (data[off] ?? 255) * alpha + 255 * (1 - alpha);
    const g = (data[off + 1] ?? 255) * alpha + 255 * (1 - alpha);
    const b = (data[off + 2] ?? 255) * alpha + 255 * (1 - alpha);
    const lum = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
    gray[i] = lum;
    lumSum += lum;
  }

  const avgLum = pixelCount > 0 ? lumSum / pixelCount : 255;
  const inverted = avgLum < 122;

  // Build histogram after optional inversion for percentile contrast stretch
  const histogram = new Uint32Array(256);
  for (let i = 0; i < pixelCount; i += 1) {
    const val = inverted ? 255 - (gray[i] ?? 0) : (gray[i] ?? 0);
    gray[i] = val;
    histogram[val] = (histogram[val] ?? 0) + 1;
  }

  const lowTarget = Math.floor(pixelCount * 0.015);
  const highTarget = Math.floor(pixelCount * 0.985);
  let lowVal = 0;
  let highVal = 255;
  let acc = 0;

  for (let v = 0; v < 256; v += 1) {
    acc += histogram[v] ?? 0;
    if (acc >= lowTarget) {
      lowVal = v;
      break;
    }
  }

  acc = 0;
  for (let v = 0; v < 256; v += 1) {
    acc += histogram[v] ?? 0;
    if (acc >= highTarget) {
      highVal = v;
      break;
    }
  }

  const range = highVal - lowVal;
  const paddedWidth = width + paddingPx * 2;
  const paddedHeight = height + paddingPx * 2;
  const outData = new Uint8ClampedArray(paddedWidth * paddedHeight * 4);

  // Fill entire output buffer with clean pure white (quiet zone)
  outData.fill(255);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let v = gray[y * width + x] ?? 255;
      if (range >= 12) {
        v = Math.round(((v - lowVal) * 255) / range);
        if (v < 0) v = 0;
        if (v > 255) v = 255;
      }
      // Subtle S-curve boost to sharpen text edges while preserving anti-aliasing
      const norm = v / 255;
      const boosted = norm < 0.5
        ? 0.5 * Math.pow(norm * 2, 1.15)
        : 1 - 0.5 * Math.pow((1 - norm) * 2, 1.15);
      const finalVal = Math.max(0, Math.min(255, Math.round(boosted * 255)));

      const outOffset = ((y + paddingPx) * paddedWidth + (x + paddingPx)) * 4;
      outData[outOffset] = finalVal;
      outData[outOffset + 1] = finalVal;
      outData[outOffset + 2] = finalVal;
      outData[outOffset + 3] = 255;
    }
  }

  return {
    image: {
      width: paddedWidth,
      height: paddedHeight,
      data: outData,
    },
    meta: {
      inverted,
      averageLuminance: Math.round(avgLum),
      paddedWidth,
      paddedHeight,
    },
  };
}
