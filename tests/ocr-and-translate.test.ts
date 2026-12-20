import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createWorker, OEM } from 'tesseract.js';
import { extractStructuredOcrText } from '../src/core/text-format.js';
import { translateEnToEs, type FetchLike } from '../src/core/translator.js';

function renderEnglishSamplePng(
  outputPath: string,
  paragraphs: string[],
  theme: 'light' | 'dark'
): void {
  const bg = theme === 'light' ? 'White' : 'FromArgb(18, 24, 38)';
  const fg = theme === 'light' ? 'Black' : 'White';
  const drawCalls = paragraphs
    .map((p, idx) => {
      const escaped = p.replace(/"/g, '`"');
      const y = 32 + idx * 140;
      return `$g.DrawString("${escaped}", $font, $brush, (New-Object System.Drawing.RectangleF(36, ${y}, 848, 120)))`;
    })
    .join('\n');

  const psScript = `
Add-Type -AssemblyName System.Drawing
$bmp = New-Object System.Drawing.Bitmap(920, 340)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$bgColor = [System.Drawing.Color]::${bg}
$fgColor = [System.Drawing.Color]::${fg}
$g.Clear($bgColor)
$font = New-Object System.Drawing.Font('Arial', 24, [System.Drawing.FontStyle]::Regular)
$brush = New-Object System.Drawing.SolidBrush($fgColor)
${drawCalls}
$bmp.Save('${outputPath.replace(/'/g, "''")}', [System.Drawing.Imaging.ImageFormat]::Png)
$brush.Dispose()
$font.Dispose()
$g.Dispose()
$bmp.Dispose()
`;

  const res = spawnSync('powershell.exe', ['-NoProfile', '-Command', psScript], {
    encoding: 'utf8',
  });
  if (res.status !== 0) {
    throw new Error(`Failed rendering test PNG: ${res.stderr}`);
  }
}

test('real Tesseract.js OCR extracts multi-paragraph English text from light & dark PNGs and translates to Spanish', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'screenlingo-test-'));
  const lightPng = path.join(tmpDir, 'sample-light.png');
  const darkPng = path.join(tmpDir, 'sample-dark.png');
  const langDir = path.resolve('node_modules/@tesseract.js-data/eng/4.0.0_best_int');

  const paragraphs = [
    'ScreenLingo reads text from any region on the screen.',
    'It preserves paragraphs and translates everything into Spanish.',
  ];

  renderEnglishSamplePng(lightPng, paragraphs, 'light');
  renderEnglishSamplePng(darkPng, ['Dark mode images are also recognized accurately.'], 'dark');

  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    langPath: langDir,
    gzip: true,
    cacheMethod: 'none',
  });

  try {
    // 1. Multi-paragraph light image OCR + real Spanish translation
    const result = await worker.recognize(lightPng, {}, { blocks: true });
    const cleaned = extractStructuredOcrText(result.data);

    assert.ok(cleaned.toLowerCase().includes('screenlingo'), `Expected OCR to detect ScreenLingo, got: ${cleaned}`);
    assert.ok(cleaned.toLowerCase().includes('region'), `Expected OCR to detect region, got: ${cleaned}`);
    assert.ok(cleaned.toLowerCase().includes('paragraphs'), `Expected OCR to detect paragraphs, got: ${cleaned}`);
    assert.ok(cleaned.includes('\n\n'), `Expected paragraph break to be preserved, got: ${JSON.stringify(cleaned)}`);

    const translation = await translateEnToEs(cleaned, { disableChromeLocal: true });
    assert.equal(translation.ok, true, `Translation failed: ${translation.error}`);
    assert.ok(
      translation.translatedText.toLowerCase().includes('español') ||
        translation.translatedText.toLowerCase().includes('espanol'),
      `Expected Spanish translation, got: ${translation.translatedText}`
    );
    assert.ok(
      translation.translatedText.includes('\n\n'),
      `Expected translated paragraphs to keep separation, got: ${JSON.stringify(translation.translatedText)}`
    );

    // 2. Dark-mode image OCR verification
    const darkRes = await worker.recognize(darkPng, {}, { blocks: true });
    const darkCleaned = extractStructuredOcrText(darkRes.data);
    assert.ok(
      darkCleaned.toLowerCase().includes('dark mode') && darkCleaned.toLowerCase().includes('recognized'),
      `Expected dark-mode OCR text, got: ${darkCleaned}`
    );
  } finally {
    await worker.terminate();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('translator falls back cleanly to MyMemory if primary fails, and returns structured error when offline', async () => {
  // 1. Primary fails -> fallback MyMemory succeeds
  const fallbackFetch: FetchLike = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes('translate.googleapis.com')) {
      return new Response('Rate limited', { status: 429 });
    }
    return new Response(
      JSON.stringify({
        responseStatus: 200,
        responseData: { translatedText: 'Hola mundo' },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );
  }) as FetchLike;

  const fallbackRes = await translateEnToEs('Hello world', {
    fetchImpl: fallbackFetch,
    disableChromeLocal: true,
  });
  assert.equal(fallbackRes.ok, true);
  assert.equal(fallbackRes.provider, 'mymemory-public');
  assert.equal(fallbackRes.translatedText, 'Hola mundo');

  // 2. Both fail -> returns structured error without throwing (decoupled from OCR)
  const offlineFetch: FetchLike = (async () => {
    throw new Error('Network offline');
  }) as FetchLike;

  const failedRes = await translateEnToEs('Hello world', {
    fetchImpl: offlineFetch,
    disableChromeLocal: true,
  });
  assert.equal(failedRes.ok, false);
  assert.ok(failedRes.error && failedRes.error.length > 0);
});
