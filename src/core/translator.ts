import type { TranslationResult } from '../shared/types.js';
import { splitTextPreservingParagraphs } from './text-format.js';

export type FetchLike = typeof fetch;

interface ChromeTranslatorApi {
  availability?(options: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
  create(options: { sourceLanguage: string; targetLanguage: string }): Promise<{
    translate(text: string): Promise<string>;
    destroy?(): void;
  }>;
}

export interface TranslateOptions {
  fetchImpl?: FetchLike;
  disableChromeLocal?: boolean;
  timeoutMs?: number;
}

async function tryChromeLocalTranslator(text: string): Promise<string | null> {
  const api = (globalThis as unknown as { Translator?: ChromeTranslatorApi }).Translator;
  if (!api || typeof api.create !== 'function') {
    return null;
  }

  try {
    if (typeof api.availability === 'function') {
      const status = await api.availability({ sourceLanguage: 'en', targetLanguage: 'es' });
      if (status !== 'available' && status !== 'readily') {
        return null;
      }
    }

    const translator = await api.create({ sourceLanguage: 'en', targetLanguage: 'es' });
    try {
      const paragraphs = text.split(/\n{2,}/);
      const translated: string[] = [];
      for (const p of paragraphs) {
        translated.push((await translator.translate(p)).trim());
      }
      return translated.join('\n\n');
    } finally {
      translator.destroy?.();
    }
  } catch {
    return null;
  }
}

async function fetchWithTimeout(
  fetchImpl: FetchLike,
  url: string,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, {
      method: 'GET',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function translateViaGooglePublic(
  text: string,
  fetchImpl: FetchLike,
  timeoutMs: number
): Promise<string> {
  const chunks = splitTextPreservingParagraphs(text, 1600);
  const translatedChunks: string[] = [];

  for (const chunk of chunks) {
    const url =
      'https://translate.googleapis.com/translate_a/single' +
      `?client=gtx&sl=en&tl=es&dt=t&q=${encodeURIComponent(chunk)}`;

    const res = await fetchWithTimeout(fetchImpl, url, timeoutMs);
    if (!res.ok) {
      throw new Error(`Google Translate HTTP ${res.status}`);
    }

    const data = (await res.json()) as unknown;
    if (!Array.isArray(data) || !Array.isArray(data[0])) {
      throw new Error('Respuesta inesperada de Google Translate.');
    }

    const segments = data[0] as Array<unknown>;
    let combined = '';
    for (const seg of segments) {
      if (Array.isArray(seg) && typeof seg[0] === 'string') {
        combined += seg[0];
      }
    }

    if (!combined.trim()) {
      throw new Error('Traducción vacía recibida de Google Translate.');
    }

    translatedChunks.push(combined.trim());
  }

  return translatedChunks.join('\n\n');
}

async function translateViaMyMemory(
  text: string,
  fetchImpl: FetchLike,
  timeoutMs: number
): Promise<string> {
  // MyMemory allows up to 500 chars per query chunk
  const paragraphs = text.split(/\n{2,}/);
  const translatedParagraphs: string[] = [];

  for (const para of paragraphs) {
    const chunks = splitTextPreservingParagraphs(para, 450);
    const translatedParts: string[] = [];

    for (const chunk of chunks) {
      const url =
        'https://api.mymemory.translated.net/get' +
        `?q=${encodeURIComponent(chunk)}&langpair=en|es`;
      const res = await fetchWithTimeout(fetchImpl, url, timeoutMs);
      if (!res.ok) {
        throw new Error(`MyMemory HTTP ${res.status}`);
      }

      const json = (await res.json()) as {
        responseStatus?: number;
        responseDetails?: string;
        responseData?: { translatedText?: string };
      };

      const translatedText = json?.responseData?.translatedText?.trim();
      if (json?.responseStatus && json.responseStatus >= 400) {
        throw new Error(json.responseDetails || `MyMemory error ${json.responseStatus}`);
      }
      if (!translatedText) {
        throw new Error('Respuesta vacía de MyMemory.');
      }
      translatedParts.push(translatedText);
    }

    translatedParagraphs.push(translatedParts.join(' ').trim());
  }

  return translatedParagraphs.join('\n\n');
}

/**
 * Translates English text to Spanish independently from OCR.
 * Strategy:
 * 1. Chrome built-in on-device Translator API (100% local, zero network) if ready.
 * 2. Google Translate public client endpoint (free, no key, paragraph-aware).
 * 3. MyMemory public REST API fallback (free, no key, rate-limited).
 * Never throws: always returns a structured TranslationResult so OCR output is preserved.
 */
export async function translateEnToEs(
  text: string,
  options: TranslateOptions = {}
): Promise<TranslationResult> {
  const clean = text.trim();
  if (!clean) {
    return {
      ok: false,
      translatedText: '',
      error: 'No hay texto para traducir.',
    };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 12000;

  if (!options.disableChromeLocal) {
    const localResult = await tryChromeLocalTranslator(clean);
    if (localResult) {
      return {
        ok: true,
        translatedText: localResult,
        provider: 'chrome-local',
      };
    }
  }

  const errors: string[] = [];

  try {
    const googleResult = await translateViaGooglePublic(clean, fetchImpl, timeoutMs);
    return {
      ok: true,
      translatedText: googleResult,
      provider: 'google-public',
    };
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'Fallo en traductor principal');
  }

  try {
    const myMemoryResult = await translateViaMyMemory(clean, fetchImpl, timeoutMs);
    return {
      ok: true,
      translatedText: myMemoryResult,
      provider: 'mymemory-public',
    };
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'Fallo en traductor alternativo');
  }

  return {
    ok: false,
    translatedText: '',
    error: `No se pudo completar la traducción (${errors[0] ?? 'sin conexión'}). Puedes copiar el texto detectado o reintentar.`,
  };
}
