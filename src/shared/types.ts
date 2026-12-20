export interface SelectionRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CapturePayload {
  rect: SelectionRect;
  viewportWidth: number;
  viewportHeight: number;
  devicePixelRatio: number;
}

export interface PixelCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface OcrResult {
  ok: boolean;
  text: string;
  confidence: number;
  error?: string;
}

export type TranslationProvider = 'chrome-local' | 'google-public' | 'mymemory-public';

export interface TranslationResult {
  ok: boolean;
  translatedText: string;
  provider?: TranslationProvider;
  error?: string;
}

export type CaptureStage =
  | 'capturing'
  | 'ocr'
  | 'translating'
  | 'done'
  | 'no-text'
  | 'error';

export type ContentToBackgroundMessage =
  | { type: 'CAPTURE_AND_PROCESS'; payload: CapturePayload }
  | { type: 'RETRY_TRANSLATION'; text: string };

export type BackgroundToContentMessage =
  | { type: 'START_SELECTION' }
  | { type: 'PROCESS_UPDATE'; stage: CaptureStage; progress?: number; statusText?: string; originalText?: string; translatedText?: string; provider?: TranslationProvider; ocrError?: string; translationError?: string };

export type BackgroundToOffscreenMessage = {
  type: 'OFFSCREEN_RUN_OCR';
  dataUrl: string;
  payload: CapturePayload;
};

export interface OffscreenOcrResponse {
  ok: boolean;
  text: string;
  confidence: number;
  error?: string;
}
