import { isSelectionValid, normalizeSelectionRect } from '../core/crop-math.js';
import type {
  BackgroundToContentMessage,
  ContentToBackgroundMessage,
  SelectionRect,
  TranslationProvider,
} from '../shared/types.js';
import { OVERLAY_CSS } from './overlay-styles.js';

declare global {
  interface Window {
    __SCREENLINGO_INITIALIZED__?: boolean;
  }
}

const HOST_ID = 'screenlingo-extension-host';

const LOGO_SVG = `
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="slGrad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#6366F1"/>
        <stop offset="100%" stop-color="#38BDF8"/>
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="20" height="20" rx="6" fill="url(#slGrad)" fill-opacity="0.2" stroke="url(#slGrad)" stroke-width="1.4"/>
    <path d="M7 9.5V7.5C7 7.22 7.22 7 7.5 7H9.5M14.5 7H16.5C16.78 7 17 7.22 17 7.5V9.5M17 14.5V16.5C17 16.78 16.78 17 16.5 17H14.5M9.5 17H7.5C7.22 17 7 16.78 7 16.5V14.5" stroke="#7DD3FC" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M9.6 14.2L12 9.2L14.4 14.2M10.4 12.7H13.6" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>
`;

const PROVIDER_LABELS: Record<TranslationProvider, string> = {
  'chrome-local': 'Traducción local (Chrome)',
  'google-public': 'Traducción: Google Translate',
  'mymemory-public': 'Traducción: MyMemory',
};

class ScreenLingoController {
  private shadow: ShadowRoot | null = null;

  // Selection overlay elements
  private overlayEl: HTMLDivElement | null = null;
  private dimFullEl: HTMLDivElement | null = null;
  private maskTopEl: HTMLDivElement | null = null;
  private maskRightEl: HTMLDivElement | null = null;
  private maskBottomEl: HTMLDivElement | null = null;
  private maskLeftEl: HTMLDivElement | null = null;
  private selectionBoxEl: HTMLDivElement | null = null;
  private dimensionsEl: HTMLDivElement | null = null;
  private toolbarHintEl: HTMLSpanElement | null = null;

  // Floating window elements
  private winEl: HTMLDivElement | null = null;
  private statusPillEl: HTMLSpanElement | null = null;
  private statusPillTextEl: HTMLSpanElement | null = null;
  private progressWrapEl: HTMLDivElement | null = null;
  private progressTextEl: HTMLSpanElement | null = null;
  private panelsWrapEl: HTMLDivElement | null = null;
  private originalTextEl: HTMLDivElement | null = null;
  private translatedTextEl: HTMLDivElement | null = null;
  private translationErrorEl: HTMLDivElement | null = null;
  private emptyCardEl: HTMLDivElement | null = null;
  private emptyTitleEl: HTMLParagraphElement | null = null;
  private emptyDescEl: HTMLParagraphElement | null = null;
  private btnCopyOriginal: HTMLButtonElement | null = null;
  private btnCopyTranslation: HTMLButtonElement | null = null;
  private btnRetryTranslation: HTMLButtonElement | null = null;
  private btnNewCapture: HTMLButtonElement | null = null;
  private providerNoteEl: HTMLSpanElement | null = null;

  // State
  private isSelecting = false;
  private isDragging = false;
  private startX = 0;
  private startY = 0;
  private latestOriginalText = '';
  private latestTranslatedText = '';

  // Floating window drag state
  private isMovingWindow = false;
  private winDragOffsetX = 0;
  private winDragOffsetY = 0;

  constructor() {
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handleWinDragMove = this.handleWinDragMove.bind(this);
    this.handleWinDragEnd = this.handleWinDragEnd.bind(this);
  }

  private ensureMounted(): void {
    const existing = document.getElementById(HOST_ID) as HTMLDivElement | null;
    if (existing && this.shadow) {
      return;
    }
    if (existing) {
      existing.remove();
    }

    const host = document.createElement('div');
    host.id = HOST_ID;
    const shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = OVERLAY_CSS;
    shadow.appendChild(style);

    const container = document.createElement('div');
    container.innerHTML = `
      <div class="sl-overlay hidden" id="sl-overlay">
        <div class="sl-dim-full" id="sl-dim-full"></div>
        <div class="sl-mask hidden" id="sl-mask-top"></div>
        <div class="sl-mask hidden" id="sl-mask-right"></div>
        <div class="sl-mask hidden" id="sl-mask-bottom"></div>
        <div class="sl-mask hidden" id="sl-mask-left"></div>
        <div class="sl-selection-box hidden" id="sl-selection-box">
          <span class="sl-corner tl"></span>
          <span class="sl-corner tr"></span>
          <span class="sl-corner bl"></span>
          <span class="sl-corner br"></span>
        </div>
        <div class="sl-dimensions hidden" id="sl-dimensions">0 × 0 px</div>
        <div class="sl-toolbar" id="sl-toolbar">
          <span class="sl-toolbar-brand">
            <span class="sl-logo">${LOGO_SVG}</span>
            <span>ScreenLingo</span>
          </span>
          <span class="sl-toolbar-divider"></span>
          <span class="sl-toolbar-hint" id="sl-toolbar-hint">Arrastra para seleccionar un área</span>
          <button class="sl-toolbar-cancel" id="sl-btn-cancel" type="button">
            <span>Cancelar</span>
            <span class="sl-kbd">Esc</span>
          </button>
        </div>
      </div>

      <section class="sl-window hidden" id="sl-window" role="dialog" aria-label="ScreenLingo">
        <header class="sl-win-header" id="sl-win-header">
          <div class="sl-win-brand">
            <span class="sl-logo">${LOGO_SVG}</span>
            <h1 class="sl-win-title">ScreenLingo</h1>
          </div>
          <div class="sl-win-header-right">
            <span class="sl-status-pill is-loading" id="sl-status-pill">
              <span class="sl-status-dot"></span>
              <span id="sl-status-pill-text">Procesando</span>
            </span>
            <button class="sl-icon-close" id="sl-btn-close-x" type="button" title="Cerrar (Esc)" aria-label="Cerrar">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
              </svg>
            </button>
          </div>
        </header>

        <div class="sl-progress-wrap hidden" id="sl-progress-wrap">
          <div class="sl-progress-row">
            <span class="sl-spinner"></span>
            <span id="sl-progress-text">Analizando captura…</span>
          </div>
          <div class="sl-progress-bar"></div>
        </div>

        <div class="sl-win-body">
          <div id="sl-panels-wrap" class="hidden" style="display:flex;flex-direction:column;gap:12px;">
            <div class="sl-panel is-translation">
              <div class="sl-panel-header">
                <span class="sl-panel-label">Traducción (Español)</span>
                <button class="sl-copy-btn" id="sl-btn-copy-translation" type="button" disabled>
                  Copiar traducción
                </button>
              </div>
              <div class="sl-text-content" id="sl-translated-text"></div>
              <div class="sl-inline-error hidden" id="sl-translation-error"></div>
            </div>

            <div class="sl-panel">
              <div class="sl-panel-header">
                <span class="sl-panel-label">Texto original detectado</span>
                <button class="sl-copy-btn" id="sl-btn-copy-original" type="button" disabled>
                  Copiar original
                </button>
              </div>
              <div class="sl-text-content" id="sl-original-text"></div>
            </div>
          </div>

          <div class="sl-empty-card hidden" id="sl-empty-card">
            <p class="sl-empty-title" id="sl-empty-title">No se detectó texto</p>
            <p class="sl-empty-desc" id="sl-empty-desc">
              Asegúrate de seleccionar un área nítida con texto visible y vuelve a intentarlo.
            </p>
          </div>
        </div>

        <footer class="sl-win-footer">
          <div class="sl-actions-row">
            <button class="sl-btn sl-btn-retry" id="sl-btn-retry" type="button" disabled>
              Repetir traducción
            </button>
            <button class="sl-btn sl-btn-primary" id="sl-btn-new-capture" type="button">
              Nueva captura
            </button>
            <button class="sl-btn" id="sl-btn-close" type="button">
              Cerrar
            </button>
          </div>
          <div class="sl-meta-note">
            <span>OCR 100% local (la imagen no sale de tu navegador)</span>
            <span id="sl-provider-note"></span>
          </div>
        </footer>
      </section>
    `;

    shadow.appendChild(container);
    (document.documentElement || document.body).appendChild(host);

    this.shadow = shadow;
    this.bindElements(shadow);
  }

  private bindElements(shadow: ShadowRoot): void {
    this.overlayEl = shadow.getElementById('sl-overlay') as HTMLDivElement;
    this.dimFullEl = shadow.getElementById('sl-dim-full') as HTMLDivElement;
    this.maskTopEl = shadow.getElementById('sl-mask-top') as HTMLDivElement;
    this.maskRightEl = shadow.getElementById('sl-mask-right') as HTMLDivElement;
    this.maskBottomEl = shadow.getElementById('sl-mask-bottom') as HTMLDivElement;
    this.maskLeftEl = shadow.getElementById('sl-mask-left') as HTMLDivElement;
    this.selectionBoxEl = shadow.getElementById('sl-selection-box') as HTMLDivElement;
    this.dimensionsEl = shadow.getElementById('sl-dimensions') as HTMLDivElement;
    this.toolbarHintEl = shadow.getElementById('sl-toolbar-hint') as HTMLSpanElement;

    this.winEl = shadow.getElementById('sl-window') as HTMLDivElement;
    this.statusPillEl = shadow.getElementById('sl-status-pill') as HTMLSpanElement;
    this.statusPillTextEl = shadow.getElementById('sl-status-pill-text') as HTMLSpanElement;
    this.progressWrapEl = shadow.getElementById('sl-progress-wrap') as HTMLDivElement;
    this.progressTextEl = shadow.getElementById('sl-progress-text') as HTMLSpanElement;
    this.panelsWrapEl = shadow.getElementById('sl-panels-wrap') as HTMLDivElement;
    this.originalTextEl = shadow.getElementById('sl-original-text') as HTMLDivElement;
    this.translatedTextEl = shadow.getElementById('sl-translated-text') as HTMLDivElement;
    this.translationErrorEl = shadow.getElementById('sl-translation-error') as HTMLDivElement;
    this.emptyCardEl = shadow.getElementById('sl-empty-card') as HTMLDivElement;
    this.emptyTitleEl = shadow.getElementById('sl-empty-title') as HTMLParagraphElement;
    this.emptyDescEl = shadow.getElementById('sl-empty-desc') as HTMLParagraphElement;
    this.btnCopyOriginal = shadow.getElementById('sl-btn-copy-original') as HTMLButtonElement;
    this.btnCopyTranslation = shadow.getElementById('sl-btn-copy-translation') as HTMLButtonElement;
    this.btnRetryTranslation = shadow.getElementById('sl-btn-retry') as HTMLButtonElement;
    this.btnNewCapture = shadow.getElementById('sl-btn-new-capture') as HTMLButtonElement;
    this.providerNoteEl = shadow.getElementById('sl-provider-note') as HTMLSpanElement;

    const toolbar = shadow.getElementById('sl-toolbar');
    const cancelBtn = shadow.getElementById('sl-btn-cancel');
    const closeXBtn = shadow.getElementById('sl-btn-close-x');
    const closeBtn = shadow.getElementById('sl-btn-close');
    const winHeader = shadow.getElementById('sl-win-header');

    toolbar?.addEventListener('pointerdown', (e) => e.stopPropagation());
    cancelBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.cancelSelection();
    });

    this.overlayEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      this.startDrag(e.clientX, e.clientY);
    });

    closeXBtn?.addEventListener('click', () => this.closeWindow());
    closeBtn?.addEventListener('click', () => this.closeWindow());

    this.btnNewCapture.addEventListener('click', () => {
      this.startSelection();
    });

    this.btnRetryTranslation.addEventListener('click', () => {
      if (!this.latestOriginalText) return;
      const msg: ContentToBackgroundMessage = {
        type: 'RETRY_TRANSLATION',
        text: this.latestOriginalText,
      };
      void chrome.runtime.sendMessage(msg);
    });

    this.btnCopyOriginal.addEventListener('click', () => {
      if (this.latestOriginalText && this.btnCopyOriginal) {
        void this.copyTextWithFeedback(this.latestOriginalText, this.btnCopyOriginal, 'Copiar original');
      }
    });

    this.btnCopyTranslation.addEventListener('click', () => {
      if (this.latestTranslatedText && this.btnCopyTranslation) {
        void this.copyTextWithFeedback(this.latestTranslatedText, this.btnCopyTranslation, 'Copiar traducción');
      }
    });

    // Make floating window draggable by header
    winHeader?.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      if (!this.winEl) return;
      e.preventDefault();
      const rect = this.winEl.getBoundingClientRect();
      this.isMovingWindow = true;
      this.winDragOffsetX = e.clientX - rect.left;
      this.winDragOffsetY = e.clientY - rect.top;
      this.winEl.style.right = 'auto';
      this.winEl.style.left = `${rect.left}px`;
      this.winEl.style.top = `${rect.top}px`;
      window.addEventListener('pointermove', this.handleWinDragMove, true);
      window.addEventListener('pointerup', this.handleWinDragEnd, true);
    });
  }

  private handleWinDragMove(e: PointerEvent): void {
    if (!this.isMovingWindow || !this.winEl) return;
    const width = this.winEl.offsetWidth;
    const height = this.winEl.offsetHeight;
    const nextLeft = Math.max(8, Math.min(window.innerWidth - width - 8, e.clientX - this.winDragOffsetX));
    const nextTop = Math.max(8, Math.min(window.innerHeight - Math.min(height, 120), e.clientY - this.winDragOffsetY));
    this.winEl.style.left = `${nextLeft}px`;
    this.winEl.style.top = `${nextTop}px`;
  }

  private handleWinDragEnd(): void {
    this.isMovingWindow = false;
    window.removeEventListener('pointermove', this.handleWinDragMove, true);
    window.removeEventListener('pointerup', this.handleWinDragEnd, true);
  }

  public startSelection(): void {
    this.ensureMounted();
    this.hideWindow();
    this.resetSelectionVisuals();

    this.isSelecting = true;
    this.isDragging = false;

    if (this.toolbarHintEl) {
      this.toolbarHintEl.textContent = 'Arrastra para seleccionar un área';
    }
    this.overlayEl?.classList.remove('hidden');
    window.addEventListener('keydown', this.handleKeyDown, true);
  }

  private cancelSelection(): void {
    this.isSelecting = false;
    this.isDragging = false;
    this.overlayEl?.classList.add('hidden');
    this.resetSelectionVisuals();
    window.removeEventListener('pointermove', this.handlePointerMove, true);
    window.removeEventListener('pointerup', this.handlePointerUp, true);
    if (this.winEl?.classList.contains('hidden')) {
      window.removeEventListener('keydown', this.handleKeyDown, true);
    }
  }

  private resetSelectionVisuals(): void {
    this.dimFullEl?.classList.remove('hidden');
    this.maskTopEl?.classList.add('hidden');
    this.maskRightEl?.classList.add('hidden');
    this.maskBottomEl?.classList.add('hidden');
    this.maskLeftEl?.classList.add('hidden');
    this.selectionBoxEl?.classList.add('hidden');
    this.dimensionsEl?.classList.add('hidden');
  }

  private startDrag(clientX: number, clientY: number): void {
    this.isDragging = true;
    this.startX = clientX;
    this.startY = clientY;

    window.addEventListener('pointermove', this.handlePointerMove, true);
    window.addEventListener('pointerup', this.handlePointerUp, true);
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.isDragging) return;
    e.preventDefault();
    const rect = normalizeSelectionRect(
      this.startX,
      this.startY,
      e.clientX,
      e.clientY,
      window.innerWidth,
      window.innerHeight
    );
    this.renderSelectionRect(rect);
  }

  private renderSelectionRect(rect: SelectionRect): void {
    if (rect.width < 2 && rect.height < 2) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    this.dimFullEl?.classList.add('hidden');
    this.maskTopEl?.classList.remove('hidden');
    this.maskRightEl?.classList.remove('hidden');
    this.maskBottomEl?.classList.remove('hidden');
    this.maskLeftEl?.classList.remove('hidden');
    this.selectionBoxEl?.classList.remove('hidden');
    this.dimensionsEl?.classList.remove('hidden');

    if (this.maskTopEl) {
      this.maskTopEl.style.left = '0px';
      this.maskTopEl.style.top = '0px';
      this.maskTopEl.style.width = `${vw}px`;
      this.maskTopEl.style.height = `${rect.y}px`;
    }
    if (this.maskBottomEl) {
      this.maskBottomEl.style.left = '0px';
      this.maskBottomEl.style.top = `${rect.y + rect.height}px`;
      this.maskBottomEl.style.width = `${vw}px`;
      this.maskBottomEl.style.height = `${Math.max(0, vh - (rect.y + rect.height))}px`;
    }
    if (this.maskLeftEl) {
      this.maskLeftEl.style.left = '0px';
      this.maskLeftEl.style.top = `${rect.y}px`;
      this.maskLeftEl.style.width = `${rect.x}px`;
      this.maskLeftEl.style.height = `${rect.height}px`;
    }
    if (this.maskRightEl) {
      this.maskRightEl.style.left = `${rect.x + rect.width}px`;
      this.maskRightEl.style.top = `${rect.y}px`;
      this.maskRightEl.style.width = `${Math.max(0, vw - (rect.x + rect.width))}px`;
      this.maskRightEl.style.height = `${rect.height}px`;
    }

    if (this.selectionBoxEl) {
      this.selectionBoxEl.style.left = `${rect.x}px`;
      this.selectionBoxEl.style.top = `${rect.y}px`;
      this.selectionBoxEl.style.width = `${rect.width}px`;
      this.selectionBoxEl.style.height = `${rect.height}px`;
    }

    if (this.dimensionsEl) {
      this.dimensionsEl.textContent = `${rect.width} × ${rect.height} px`;
      const badgeW = 92;
      const badgeH = 24;
      let bx = rect.x + rect.width - badgeW;
      let by = rect.y + rect.height + 8;
      if (bx < 8) bx = rect.x;
      if (bx + badgeW > vw - 8) bx = vw - badgeW - 8;
      if (by + badgeH > vh - 8) by = Math.max(8, rect.y - badgeH - 8);
      this.dimensionsEl.style.left = `${bx}px`;
      this.dimensionsEl.style.top = `${by}px`;
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    if (!this.isDragging) return;
    e.preventDefault();
    this.isDragging = false;
    window.removeEventListener('pointermove', this.handlePointerMove, true);
    window.removeEventListener('pointerup', this.handlePointerUp, true);

    const rect = normalizeSelectionRect(
      this.startX,
      this.startY,
      e.clientX,
      e.clientY,
      window.innerWidth,
      window.innerHeight
    );

    if (!isSelectionValid(rect)) {
      this.resetSelectionVisuals();
      if (this.toolbarHintEl) {
        this.toolbarHintEl.textContent = 'Área muy pequeña · Arrastra para seleccionar mejor';
      }
      return;
    }

    // Hide overlay completely and wait 2 animation frames so captureVisibleTab gets clean pixels
    this.isSelecting = false;
    this.overlayEl?.classList.add('hidden');
    this.resetSelectionVisuals();

    const payload = {
      rect,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      devicePixelRatio: window.devicePixelRatio || 1,
    };

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const msg: ContentToBackgroundMessage = {
          type: 'CAPTURE_AND_PROCESS',
          payload,
        };
        void chrome.runtime.sendMessage(msg);
      });
    });
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      if (this.isSelecting) {
        e.preventDefault();
        this.cancelSelection();
      } else if (this.winEl && !this.winEl.classList.contains('hidden')) {
        e.preventDefault();
        this.closeWindow();
      }
    }
  }

  private showWindow(): void {
    this.ensureMounted();
    this.winEl?.classList.remove('hidden');
    window.addEventListener('keydown', this.handleKeyDown, true);
  }

  private hideWindow(): void {
    this.winEl?.classList.add('hidden');
  }

  private closeWindow(): void {
    this.hideWindow();
    if (!this.isSelecting) {
      window.removeEventListener('keydown', this.handleKeyDown, true);
    }
  }

  private setStatusPill(label: string, variant: 'loading' | 'done' | 'warn' | 'error'): void {
    if (!this.statusPillEl || !this.statusPillTextEl) return;
    this.statusPillEl.classList.remove('is-loading', 'is-done', 'is-warn', 'is-error');
    this.statusPillEl.classList.add(`is-${variant}`);
    this.statusPillTextEl.textContent = label;
  }

  public handleProcessUpdate(msg: Extract<BackgroundToContentMessage, { type: 'PROCESS_UPDATE' }>): void {
    this.showWindow();

    if (msg.stage === 'capturing' || msg.stage === 'ocr') {
      this.latestOriginalText = '';
      this.latestTranslatedText = '';
      this.setStatusPill(msg.stage === 'capturing' ? 'Capturando' : 'Leyendo OCR', 'loading');
      this.progressWrapEl?.classList.remove('hidden');
      if (this.progressTextEl) {
        this.progressTextEl.textContent = msg.statusText ?? 'Procesando imagen…';
      }
      this.panelsWrapEl?.classList.add('hidden');
      this.emptyCardEl?.classList.add('hidden');
      this.translationErrorEl?.classList.add('hidden');
      if (this.btnCopyOriginal) this.btnCopyOriginal.disabled = true;
      if (this.btnCopyTranslation) this.btnCopyTranslation.disabled = true;
      if (this.btnRetryTranslation) this.btnRetryTranslation.disabled = true;
      if (this.btnNewCapture) this.btnNewCapture.textContent = 'Nueva captura';
      if (this.providerNoteEl) this.providerNoteEl.textContent = '';
      return;
    }

    if (msg.stage === 'translating') {
      this.latestOriginalText = msg.originalText ?? this.latestOriginalText;
      this.latestTranslatedText = '';
      this.setStatusPill('Traduciendo', 'loading');
      this.progressWrapEl?.classList.remove('hidden');
      if (this.progressTextEl) {
        this.progressTextEl.textContent = msg.statusText ?? 'Traduciendo al español…';
      }
      this.emptyCardEl?.classList.add('hidden');
      this.panelsWrapEl?.classList.remove('hidden');
      this.translationErrorEl?.classList.add('hidden');

      if (this.originalTextEl) {
        this.originalTextEl.textContent = this.latestOriginalText;
        this.originalTextEl.classList.remove('is-muted');
      }
      if (this.translatedTextEl) {
        this.translatedTextEl.textContent = 'Traduciendo al español…';
        this.translatedTextEl.classList.add('is-muted');
      }
      if (this.btnCopyOriginal) this.btnCopyOriginal.disabled = !this.latestOriginalText;
      if (this.btnCopyTranslation) this.btnCopyTranslation.disabled = true;
      if (this.btnRetryTranslation) this.btnRetryTranslation.disabled = true;
      return;
    }

    if (msg.stage === 'done') {
      this.latestOriginalText = msg.originalText ?? this.latestOriginalText;
      this.latestTranslatedText = msg.translatedText ?? '';
      this.progressWrapEl?.classList.add('hidden');
      this.emptyCardEl?.classList.add('hidden');
      this.panelsWrapEl?.classList.remove('hidden');

      if (this.originalTextEl) {
        this.originalTextEl.textContent = this.latestOriginalText;
        this.originalTextEl.classList.remove('is-muted');
      }

      if (msg.translationError) {
        this.setStatusPill('Solo OCR', 'warn');
        if (this.translatedTextEl) {
          this.translatedTextEl.textContent = '';
          this.translatedTextEl.classList.add('hidden');
        }
        if (this.translationErrorEl) {
          this.translationErrorEl.textContent = msg.translationError;
          this.translationErrorEl.classList.remove('hidden');
        }
        if (this.providerNoteEl) this.providerNoteEl.textContent = 'Traducción no disponible';
      } else {
        this.setStatusPill('Listo', 'done');
        this.translationErrorEl?.classList.add('hidden');
        if (this.translatedTextEl) {
          this.translatedTextEl.classList.remove('hidden', 'is-muted');
          this.translatedTextEl.textContent = this.latestTranslatedText;
        }
        if (this.providerNoteEl) {
          this.providerNoteEl.textContent = msg.provider ? PROVIDER_LABELS[msg.provider] : '';
        }
      }

      if (this.btnCopyOriginal) this.btnCopyOriginal.disabled = !this.latestOriginalText;
      if (this.btnCopyTranslation) this.btnCopyTranslation.disabled = !this.latestTranslatedText;
      if (this.btnRetryTranslation) this.btnRetryTranslation.disabled = !this.latestOriginalText;
      return;
    }

    if (msg.stage === 'no-text') {
      this.progressWrapEl?.classList.add('hidden');
      this.panelsWrapEl?.classList.add('hidden');
      this.emptyCardEl?.classList.remove('hidden');
      this.setStatusPill('Sin texto', 'warn');
      if (this.emptyTitleEl) {
        this.emptyTitleEl.textContent = 'No se detectó texto en el área seleccionada';
      }
      if (this.emptyDescEl) {
        this.emptyDescEl.textContent =
          'Prueba seleccionando un recuadro un poco más amplio alrededor del texto o con mayor nitidez.';
      }
      if (this.btnRetryTranslation) this.btnRetryTranslation.disabled = true;
      if (this.btnNewCapture) this.btnNewCapture.textContent = 'Volver a seleccionar';
      return;
    }

    if (msg.stage === 'error') {
      this.progressWrapEl?.classList.add('hidden');
      this.panelsWrapEl?.classList.add('hidden');
      this.emptyCardEl?.classList.remove('hidden');
      this.setStatusPill('Error', 'error');
      if (this.emptyTitleEl) {
        this.emptyTitleEl.textContent = 'No se pudo procesar la captura';
      }
      if (this.emptyDescEl) {
        this.emptyDescEl.textContent =
          msg.ocrError ?? 'Ocurrió un problema inesperado durante la captura o el OCR.';
      }
      if (this.btnRetryTranslation) this.btnRetryTranslation.disabled = true;
      if (this.btnNewCapture) this.btnNewCapture.textContent = 'Volver a intentar';
    }
  }

  private async copyTextWithFeedback(
    text: string,
    button: HTMLButtonElement,
    defaultLabel: string
  ): Promise<void> {
    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      // Fallback for pages with strict clipboard permissions
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        ta.remove();
      } catch {
        copied = false;
      }
    }

    button.textContent = copied ? 'Copiado ✓' : 'Error al copiar';
    if (copied) {
      button.classList.add('is-copied');
    }
    window.setTimeout(() => {
      button.textContent = defaultLabel;
      button.classList.remove('is-copied');
    }, 1800);
  }
}

if (!window.__SCREENLINGO_INITIALIZED__) {
  window.__SCREENLINGO_INITIALIZED__ = true;
  const controller = new ScreenLingoController();

  chrome.runtime.onMessage.addListener((message: BackgroundToContentMessage) => {
    if (!message || typeof message !== 'object' || !('type' in message)) {
      return;
    }
    if (message.type === 'START_SELECTION') {
      controller.startSelection();
    } else if (message.type === 'PROCESS_UPDATE') {
      controller.handleProcessUpdate(message);
    }
  });
}
