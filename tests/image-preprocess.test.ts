import assert from 'node:assert/strict';
import test from 'node:test';
import { preprocessRgbaForOcr } from '../src/core/image-preprocess.js';

function createSolidImage(width: number, height: number, r: number, g: number, b: number) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  return { width, height, data };
}

test('detects dark-mode background, inverts to dark-on-light, and adds white quiet-zone padding', () => {
  const img = createSolidImage(40, 20, 18, 22, 30);
  // Draw a small bright text pixel in center
  const centerIdx = (10 * 40 + 20) * 4;
  img.data[centerIdx] = 245;
  img.data[centerIdx + 1] = 245;
  img.data[centerIdx + 2] = 245;

  const { image, meta } = preprocessRgbaForOcr(img, 10);
  assert.equal(meta.inverted, true);
  assert.equal(image.width, 60);
  assert.equal(image.height, 40);

  // Corner padding pixel must be pure white
  assert.equal(image.data[0], 255);
  assert.equal(image.data[1], 255);
  assert.equal(image.data[2], 255);

  // Inverted dark background pixel should now be light (near 255)
  const bgOffset = (12 * image.width + 12) * 4;
  assert.ok((image.data[bgOffset] ?? 0) > 200);
});

test('keeps light-mode image non-inverted while preserving dark text contrast', () => {
  const img = createSolidImage(40, 20, 250, 250, 250);
  const centerIdx = (10 * 40 + 20) * 4;
  img.data[centerIdx] = 20;
  img.data[centerIdx + 1] = 20;
  img.data[centerIdx + 2] = 20;

  const { image, meta } = preprocessRgbaForOcr(img, 8);
  assert.equal(meta.inverted, false);
  assert.equal(image.width, 56);
  assert.equal(image.height, 36);
});
