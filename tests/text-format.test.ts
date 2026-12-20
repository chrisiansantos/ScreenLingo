import assert from 'node:assert/strict';
import test from 'node:test';
import { formatOcrText, splitTextPreservingParagraphs } from '../src/core/text-format.js';

test('preserves paragraphs, unwraps mid-sentence line breaks, and rejoins hyphenated words', () => {
  const raw = [
    'ScreenLingo captures any region',
    'on the screen and recog-',
    'nizes text accurately.',
    '',
    'Second paragraph stays separated',
    'for clear Spanish translation.',
  ].join('\n');

  const formatted = formatOcrText(raw);
  assert.equal(
    formatted,
    'ScreenLingo captures any region on the screen and recognizes text accurately.\n\nSecond paragraph stays separated for clear Spanish translation.'
  );
});

test('rejects pure OCR border noise and returns empty string', () => {
  assert.equal(formatOcrText('   |  ---  ...  \n\n  ___ '), '');
});

test('splits long text into chunks preserving paragraph boundaries', () => {
  const text = 'First paragraph is short.\n\nSecond paragraph is also short.\n\nThird paragraph here.';
  const chunks = splitTextPreservingParagraphs(text, 60);
  assert.equal(chunks.length, 2);
  assert.ok(chunks[0]?.includes('First paragraph'));
  assert.ok(chunks[0]?.includes('Second paragraph'));
  assert.equal(chunks[1], 'Third paragraph here.');
});
