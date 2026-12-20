import { createWorker, OEM, PSM, type Worker } from 'tesseract.js';
import { computePixelCropRect, computeUpscaleFactor } from '../core/crop-math.js';
import { preprocessRgbaForOcr } from '../core/image-preprocess.js';
import { extractStructuredOcrText } from '../core/text-format.js';
import type {
  BackgroundToOffscreenMessage,
  CapturePayload,
  OffscreenOcrResponse,
} from '../shared/types.js';

let workerPromise: Promise<Worker> | null = null;

async function getOcrWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const worker = await createWorker('eng', OEM.LSTM_ONLY, {
        workerPath: chrome.runtime.getURL('tesseract/worker.min.js'),
        corePath: chrome.runtime.getURL('tesseract/core/'),
        langPath: chrome.runtime.getURL('tesseract/lang/'),
        workerBlobURL: false,
        cacheMethod: 'none',
        gzip: true,
      });

      await worker.setParameters({
        tessedit_pageseg_mode: PSM.AUTO,
        preserve_interword_spaces: '1',
      });

      return worker;
    })().catch((err) => {
      workerPromise = null;
      throw err;
    });
  }

  return workerPromise;
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo decodificar la captura de pantalla.'));
    img.src = dataUrl;
  });
}

function createCroppedCanvas(
  img: HTMLImageElement,
  payload: CapturePayload
): {
  enhancedCanvas: HTMLCanvasElement;
  rawPaddedCanvas: HTMLCanvasElement;
} {
  const crop = computePixelCropRect(payload, img.naturalWidth, img.naturalHeight);
  const scale = computeUpscaleFactor(crop.sw, crop.sh);
  const scaledW = Math.max(1, Math.round(crop.sw * scale));
  const scaledH = Math.max(1, Math.round(crop.sh * scale));

  // Draw cropped + upscaled region
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = scaledW;
  baseCanvas.height = scaledH;
  const baseCtx = baseCanvas.getContext('2d', { willReadFrequently: true });
  if (!baseCtx) {
    throw new Error('No se pudo inicializar el contexto de imagen 2D.');
  }
  baseCtx.imageSmoothingEnabled = true;
  baseCtx.imageSmoothingQuality = 'high';
  baseCtx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, scaledW, scaledH);

  // Variant A: luminance-normalized, dark-mode-aware, contrast-stretched + quiet-zone padding
  const paddingPx = 24;
  const rawImageData = baseCtx.getImageData(0, 0, scaledW, scaledH);
  const { image: enhanced } = preprocessRgbaForOcr(
    { width: scaledW, height: scaledH, data: rawImageData.data },
    paddingPx
  );

  const enhancedCanvas = document.createElement('canvas');
  enhancedCanvas.width = enhanced.width;
  enhancedCanvas.height = enhanced.height;
  const enhancedCtx = enhancedCanvas.getContext('2d');
  if (!enhancedCtx) {
    throw new Error('No se pudo generar la imagen preprocesada.');
  }
  const outImageData = enhancedCtx.createImageData(enhanced.width, enhanced.height);
  outImageData.data.set(enhanced.data);
  enhancedCtx.putImageData(outImageData, 0, 0);

  // Variant B: original colors with clean white quiet-zone padding (fallback for complex graphics)
  const rawPaddedCanvas = document.createElement('canvas');
  rawPaddedCanvas.width = scaledW + paddingPx * 2;
  rawPaddedCanvas.height = scaledH + paddingPx * 2;
  const rawPaddedCtx = rawPaddedCanvas.getContext('2d');
  if (!rawPaddedCtx) {
    throw new Error('No se pudo generar la imagen auxiliar.');
  }
  rawPaddedCtx.fillStyle = '#FFFFFF';
  rawPaddedCtx.fillRect(0, 0, rawPaddedCanvas.width, rawPaddedCanvas.height);
  rawPaddedCtx.drawImage(baseCanvas, paddingPx, paddingPx);

  return { enhancedCanvas, rawPaddedCanvas };
}

async function runOcrOnCapture(
  dataUrl: string,
  payload: CapturePayload
): Promise<OffscreenOcrResponse> {
  const img = await loadImage(dataUrl);
  const { enhancedCanvas, rawPaddedCanvas } = createCroppedCanvas(img, payload);
  const worker = await getOcrWorker();

  const primary = await worker.recognize(enhancedCanvas, {}, { blocks: true });
  const primaryText = extractStructuredOcrText(primary.data);
  const primaryConfidence = Number(primary.data.confidence ?? 0);

  // If primary enhanced pass produced solid text, return immediately.
  if (primaryText.length > 0 && primaryConfidence >= 55) {
    return {
      ok: true,
      text: primaryText,
      confidence: Math.round(primaryConfidence),
    };
  }

  // Fallback pass on raw padded image (helps with complex colored text or mixed backgrounds)
  const fallback = await worker.recognize(rawPaddedCanvas, {}, { blocks: true });
  const fallbackText = extractStructuredOcrText(fallback.data);
  const fallbackConfidence = Number(fallback.data.confidence ?? 0);

  if (fallbackText.length > 0 && (primaryText.length === 0 || fallbackConfidence > primaryConfidence + 6)) {
    return {
      ok: true,
      text: fallbackText,
      confidence: Math.round(fallbackConfidence),
    };
  }

  return {
    ok: true,
    text: primaryText,
    confidence: Math.round(primaryConfidence),
  };
}

chrome.runtime.onMessage.addListener((message: BackgroundToOffscreenMessage, _sender, sendResponse) => {
  if (!message || message.type !== 'OFFSCREEN_RUN_OCR') {
    return false;
  }

  runOcrOnCapture(message.dataUrl, message.payload)
    .then((result) => sendResponse(result))
    .catch((err: unknown) => {
      const errorMsg = err instanceof Error ? err.message : 'Error al ejecutar OCR local.';
      sendResponse({
        ok: false,
        text: '',
        confidence: 0,
        error: errorMsg,
      } satisfies OffscreenOcrResponse);
    });

  return true;
});
