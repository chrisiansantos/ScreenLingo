import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import { generateIcons } from './generate-icons.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');
const distDir = path.join(rootDir, 'dist');
const nodeModulesDir = path.join(rootDir, 'node_modules');

async function build() {
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });

  await Promise.all([
    esbuild.build({
      entryPoints: [path.join(srcDir, 'background', 'service-worker.ts')],
      bundle: true,
      format: 'esm',
      target: ['chrome120'],
      outfile: path.join(distDir, 'background.js'),
      minify: true,
      legalComments: 'none',
    }),
    esbuild.build({
      entryPoints: [path.join(srcDir, 'offscreen', 'offscreen.ts')],
      bundle: true,
      format: 'esm',
      target: ['chrome120'],
      outfile: path.join(distDir, 'offscreen.js'),
      minify: true,
      legalComments: 'none',
    }),
    esbuild.build({
      entryPoints: [path.join(srcDir, 'content', 'overlay.ts')],
      bundle: true,
      format: 'iife',
      target: ['chrome120'],
      outfile: path.join(distDir, 'overlay.js'),
      minify: true,
      legalComments: 'none',
    }),
    esbuild.build({
      entryPoints: [path.join(srcDir, 'notice', 'notice.ts')],
      bundle: true,
      format: 'esm',
      target: ['chrome120'],
      outfile: path.join(distDir, 'notice.js'),
      minify: true,
      legalComments: 'none',
    }),
  ]);

  // Copy static extension pages & manifest
  fs.copyFileSync(path.join(srcDir, 'manifest.json'), path.join(distDir, 'manifest.json'));
  fs.copyFileSync(path.join(srcDir, 'offscreen', 'offscreen.html'), path.join(distDir, 'offscreen.html'));
  fs.copyFileSync(path.join(srcDir, 'notice', 'notice.html'), path.join(distDir, 'notice.html'));

  // Bundle local Tesseract.js worker, LSTM WASM cores, and quantized best English model (100% offline OCR)
  const tessDir = path.join(distDir, 'tesseract');
  const tessCoreDir = path.join(tessDir, 'core');
  const tessLangDir = path.join(tessDir, 'lang');
  fs.mkdirSync(tessCoreDir, { recursive: true });
  fs.mkdirSync(tessLangDir, { recursive: true });

  fs.copyFileSync(
    path.join(nodeModulesDir, 'tesseract.js', 'dist', 'worker.min.js'),
    path.join(tessDir, 'worker.min.js')
  );
  fs.copyFileSync(
    path.join(nodeModulesDir, 'tesseract.js-core', 'tesseract-core-simd-lstm.wasm.js'),
    path.join(tessCoreDir, 'tesseract-core-simd-lstm.wasm.js')
  );
  fs.copyFileSync(
    path.join(nodeModulesDir, 'tesseract.js-core', 'tesseract-core-lstm.wasm.js'),
    path.join(tessCoreDir, 'tesseract-core-lstm.wasm.js')
  );
  fs.copyFileSync(
    path.join(nodeModulesDir, '@tesseract.js-data', 'eng', '4.0.0_best_int', 'eng.traineddata.gz'),
    path.join(tessLangDir, 'eng.traineddata.gz')
  );

  // Generate crisp icons
  generateIcons(path.join(distDir, 'icons'));

  console.log('Build completed successfully ->', distDir);
}

build().catch((err) => {
  console.error('Build failed:', err);
  process.exit(1);
});
