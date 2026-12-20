import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computePixelCropRect,
  computeUpscaleFactor,
  isSelectionValid,
  normalizeSelectionRect,
} from '../src/core/crop-math.js';

test('normalizes reverse-drag selection rects and clamps to viewport bounds', () => {
  const rect = normalizeSelectionRect(500, 400, 120, 80, 1280, 720);
  assert.deepEqual(rect, { x: 120, y: 80, width: 380, height: 320 });
  assert.equal(isSelectionValid(rect), true);

  const clamped = normalizeSelectionRect(-25, -10, 1400, 900, 1280, 720);
  assert.deepEqual(clamped, { x: 0, y: 0, width: 1280, height: 720 });

  const tiny = normalizeSelectionRect(100, 100, 105, 104, 1280, 720);
  assert.equal(isSelectionValid(tiny), false);
});

test('computes accurate pixel crop rects across HiDPI displays and page zoom', () => {
  const crop = computePixelCropRect(
    {
      rect: { x: 100, y: 50, width: 300, height: 150 },
      viewportWidth: 1200,
      viewportHeight: 800,
      devicePixelRatio: 1.5,
    },
    1800,
    1200
  );

  assert.deepEqual(crop, { sx: 150, sy: 75, sw: 450, sh: 225 });
});

test('computes adaptive upscale factors for small vs large captures', () => {
  assert.equal(computeUpscaleFactor(200, 60), 3);
  assert.equal(computeUpscaleFactor(600, 200), 2);
  assert.equal(computeUpscaleFactor(1800, 900), 1);
});
