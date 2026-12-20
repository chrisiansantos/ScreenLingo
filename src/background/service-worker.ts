import { translateEnToEs } from '../core/translator.js';
import type {
  BackgroundToContentMessage,
  BackgroundToOffscreenMessage,
  CapturePayload,
  ContentToBackgroundMessage,
  OffscreenOcrResponse,
} from '../shared/types.js';
import { checkUrlCapturable } from '../shared/url-guard.js';

const OFFSCREEN_DOCUMENT_PATH = 'offscreen.html';
let creatingOffscreen: Promise<void> | null = null;

async function ensureOffscreenDocument(): Promise<void> {
  const offscreenUrl = chrome.runtime.getURL(OFFSCREEN_DOCUMENT_PATH);
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    documentUrls: [offscreenUrl],
  });

  if (existingContexts.length > 0) {
    return;
  }

  if (!creatingOffscreen) {
    creatingOffscreen = chrome.offscreen
      .createDocument({
        url: OFFSCREEN_DOCUMENT_PATH,
        reasons: [chrome.offscreen.Reason.WORKERS, chrome.offscreen.Reason.BLOBS],
        justification: 'Procesamiento local de imágenes y OCR con Tesseract.js aislado del CSP de las páginas.',
      })
      .finally(() => {
        creatingOffscreen = null;
      });
  }

  await creatingOffscreen;
}

async function openNoticeWindow(title: string, detail: string): Promise<void> {
  const params = new URLSearchParams({ title, detail });
  const url = `${chrome.runtime.getURL('notice.html')}?${params.toString()}`;
  await chrome.windows.create({
    url,
    type: 'popup',
    width: 430,
    height: 255,
    focused: true,
  });
}

async function notifyTab(tabId: number, message: BackgroundToContentMessage): Promise<void> {
  try {
    await chrome.tabs.sendMessage(tabId, message);
  } catch {
    // Tab may have navigated or closed while processing.
  }
}

async function activateOverlayOnTab(tab: chrome.tabs.Tab): Promise<void> {
  if (tab.id === undefined) return;

  const check = checkUrlCapturable(tab.url);
  if (!check.allowed) {
    await openNoticeWindow(
      check.reasonTitle ?? 'Página protegida',
      check.reasonDetail ?? 'Chrome no permite capturar esta página.'
    );
    return;
  }

  // Try messaging existing injected overlay first to stay idempotent
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'START_SELECTION' } satisfies BackgroundToContentMessage);
    return;
  } catch {
    // Overlay not injected yet; inject now.
  }

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['overlay.js'],
    });
    await chrome.tabs.sendMessage(tab.id, { type: 'START_SELECTION' } satisfies BackgroundToContentMessage);
  } catch (err) {
    const isFileUrl = (tab.url ?? '').toLowerCase().startsWith('file://');
    const detail = isFileUrl
      ? 'Para usar ScreenLingo en archivos locales (file://), abre chrome://extensions/, entra en Detalles de ScreenLingo y activa «Permitir acceso a las URL de archivo».'
      : `Chrome no permitió activar la selección en esta página (${err instanceof Error ? err.message : 'restricción del navegador'}). Prueba en una página web estándar.`;
    await openNoticeWindow('No se puede capturar esta pestaña', detail);
  }
}

async function handleCaptureAndProcess(
  tabId: number,
  windowId: number,
  payload: CapturePayload
): Promise<void> {
  await notifyTab(tabId, {
    type: 'PROCESS_UPDATE',
    stage: 'capturing',
    statusText: 'Capturando área seleccionada…',
  });

  let dataUrl: string;
  try {
    dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: 'png' });
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Error al capturar la pestaña visible.';
    await notifyTab(tabId, {
      type: 'PROCESS_UPDATE',
      stage: 'error',
      ocrError: `No se pudo capturar la región seleccionada (${detail}).`,
    });
    return;
  }

  await notifyTab(tabId, {
    type: 'PROCESS_UPDATE',
    stage: 'ocr',
    statusText: 'Reconociendo texto con OCR local…',
  });

  let ocrResponse: OffscreenOcrResponse;
  try {
    await ensureOffscreenDocument();
    const msg: BackgroundToOffscreenMessage = {
      type: 'OFFSCREEN_RUN_OCR',
      dataUrl,
      payload,
    };
    ocrResponse = (await chrome.runtime.sendMessage(msg)) as OffscreenOcrResponse;
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Error interno del motor OCR.';
    await notifyTab(tabId, {
      type: 'PROCESS_UPDATE',
      stage: 'error',
      ocrError: `Error en el reconocimiento de texto (OCR): ${detail}`,
    });
    return;
  }

  if (!ocrResponse || !ocrResponse.ok) {
    await notifyTab(tabId, {
      type: 'PROCESS_UPDATE',
      stage: 'error',
      ocrError: ocrResponse?.error ?? 'No se pudo completar el reconocimiento OCR.',
    });
    return;
  }

  const originalText = ocrResponse.text.trim();
  if (!originalText) {
    await notifyTab(tabId, {
      type: 'PROCESS_UPDATE',
      stage: 'no-text',
      statusText: 'No se detectó texto en el área seleccionada.',
    });
    return;
  }

  // OCR succeeded: immediately display extracted text while translation runs independently.
  await notifyTab(tabId, {
    type: 'PROCESS_UPDATE',
    stage: 'translating',
    statusText: 'Traduciendo del inglés al español…',
    originalText,
  });

  const translation = await translateEnToEs(originalText);
  if (translation.ok) {
    await notifyTab(tabId, {
      type: 'PROCESS_UPDATE',
      stage: 'done',
      originalText,
      translatedText: translation.translatedText,
      provider: translation.provider,
    });
  } else {
    // Keep OCR text intact even if translation failed!
    await notifyTab(tabId, {
      type: 'PROCESS_UPDATE',
      stage: 'done',
      originalText,
      translatedText: '',
      translationError: translation.error ?? 'No se pudo traducir el texto detectado.',
    });
  }
}

async function handleRetryTranslation(tabId: number, text: string): Promise<void> {
  const cleanText = text.trim();
  if (!cleanText) return;

  await notifyTab(tabId, {
    type: 'PROCESS_UPDATE',
    stage: 'translating',
    statusText: 'Repitiendo traducción al español…',
    originalText: cleanText,
  });

  const translation = await translateEnToEs(cleanText);
  if (translation.ok) {
    await notifyTab(tabId, {
      type: 'PROCESS_UPDATE',
      stage: 'done',
      originalText: cleanText,
      translatedText: translation.translatedText,
      provider: translation.provider,
    });
  } else {
    await notifyTab(tabId, {
      type: 'PROCESS_UPDATE',
      stage: 'done',
      originalText: cleanText,
      translatedText: '',
      translationError: translation.error ?? 'No se pudo completar la traducción.',
    });
  }
}

chrome.action.onClicked.addListener((tab) => {
  void activateOverlayOnTab(tab);
});

chrome.runtime.onMessage.addListener((message: ContentToBackgroundMessage, sender, sendResponse) => {
  if (!message || typeof message !== 'object' || !('type' in message)) {
    return false;
  }

  const tabId = sender.tab?.id;
  const windowId = sender.tab?.windowId;

  if (message.type === 'CAPTURE_AND_PROCESS' && tabId !== undefined && windowId !== undefined) {
    sendResponse({ accepted: true });
    void handleCaptureAndProcess(tabId, windowId, message.payload);
    return false;
  }

  if (message.type === 'RETRY_TRANSLATION' && tabId !== undefined) {
    sendResponse({ accepted: true });
    void handleRetryTranslation(tabId, message.text);
    return false;
  }

  return false;
});
