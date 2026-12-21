export const OVERLAY_CSS = `
:host {
  all: initial;
  --sl-bg: #111317;
  --sl-surface: #181b21;
  --sl-surface-subtle: #14171c;
  --sl-border: rgba(255, 255, 255, 0.09);
  --sl-border-strong: rgba(255, 255, 255, 0.16);
  --sl-text: #f3f4f6;
  --sl-text-secondary: #9ca3af;
  --sl-text-muted: #6b7280;
  --sl-accent: #3b82f6;
  --sl-accent-hover: #2563eb;
  --sl-accent-soft: rgba(59, 130, 246, 0.12);
  --sl-success: #22c55e;
  --sl-success-soft: rgba(34, 197, 94, 0.12);
  --sl-warn: #eab308;
  --sl-warn-soft: rgba(234, 179, 8, 0.12);
  --sl-danger: #ef4444;
  --sl-danger-soft: rgba(239, 68, 68, 0.10);
  --sl-shadow: 0 18px 48px -12px rgba(0, 0, 0, 0.55), 0 0 0 1px var(--sl-border);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif;
  color: var(--sl-text);
  font-size: 13px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}

@media (prefers-color-scheme: light) {
  :host {
    --sl-bg: #ffffff;
    --sl-surface: #f8f9fb;
    --sl-surface-subtle: #f3f4f6;
    --sl-border: rgba(17, 24, 39, 0.09);
    --sl-border-strong: rgba(17, 24, 39, 0.16);
    --sl-text: #111827;
    --sl-text-secondary: #4b5563;
    --sl-text-muted: #6b7280;
    --sl-accent: #2563eb;
    --sl-accent-hover: #1d4ed8;
    --sl-accent-soft: rgba(37, 99, 235, 0.08);
    --sl-success: #16a34a;
    --sl-success-soft: rgba(22, 163, 74, 0.10);
    --sl-warn: #ca8a04;
    --sl-warn-soft: rgba(202, 138, 4, 0.10);
    --sl-danger: #dc2626;
    --sl-danger-soft: rgba(220, 38, 38, 0.08);
    --sl-shadow: 0 18px 44px -12px rgba(15, 23, 42, 0.18), 0 0 0 1px var(--sl-border);
  }
}

*,
*::before,
*::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

.hidden {
  display: none !important;
}

/* ==================== SNIPPING OVERLAY ==================== */
.sl-overlay {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  cursor: crosshair;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
  animation: slFadeIn 120ms ease-out;
}

.sl-dim-full,
.sl-mask {
  position: fixed;
  background: rgba(10, 12, 16, 0.42);
  pointer-events: none;
}

.sl-dim-full {
  inset: 0;
}

.sl-selection-box {
  position: fixed;
  border: 1.5px solid #ffffff;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.35);
  pointer-events: none;
  border-radius: 2px;
}

.sl-corner {
  position: absolute;
  width: 7px;
  height: 7px;
  background: #ffffff;
  border: 1px solid rgba(0, 0, 0, 0.35);
  border-radius: 1px;
}

.sl-corner.tl { top: -4px; left: -4px; }
.sl-corner.tr { top: -4px; right: -4px; }
.sl-corner.bl { bottom: -4px; left: -4px; }
.sl-corner.br { bottom: -4px; right: -4px; }

.sl-dimensions {
  position: fixed;
  padding: 3px 7px;
  border-radius: 5px;
  background: #111317;
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #f3f4f6;
  font-size: 11px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
  white-space: nowrap;
}

.sl-toolbar {
  position: fixed;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px 6px 12px;
  border-radius: 999px;
  background: var(--sl-bg);
  border: 1px solid var(--sl-border-strong);
  box-shadow: var(--sl-shadow);
  cursor: default;
  z-index: 2;
  animation: slSlideDown 150ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.sl-toolbar-brand {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  font-weight: 600;
  color: var(--sl-text);
  letter-spacing: -0.01em;
}

.sl-toolbar-divider {
  width: 1px;
  height: 14px;
  background: var(--sl-border);
}

.sl-toolbar-hint {
  font-size: 12px;
  color: var(--sl-text-secondary);
  white-space: nowrap;
}

.sl-toolbar-cancel {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--sl-border);
  background: var(--sl-surface);
  color: var(--sl-text);
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.sl-toolbar-cancel:hover {
  background: var(--sl-danger-soft);
  border-color: rgba(239, 68, 68, 0.35);
  color: var(--sl-danger);
}

.sl-kbd {
  font-size: 10px;
  font-weight: 600;
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--sl-surface-subtle);
  color: var(--sl-text-secondary);
}

/* ==================== FLOATING RESULT WINDOW ==================== */
.sl-window {
  position: fixed;
  top: 20px;
  right: 20px;
  width: min(412px, calc(100vw - 24px));
  max-height: calc(100vh - 40px);
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  background: var(--sl-bg);
  box-shadow: var(--sl-shadow);
  z-index: 2147483647;
  overflow: hidden;
  animation: slPopIn 160ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.sl-win-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 12px 11px 16px;
  border-bottom: 1px solid var(--sl-border);
  cursor: grab;
  user-select: none;
}

.sl-win-header:active {
  cursor: grabbing;
}

.sl-win-brand {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sl-logo {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  color: var(--sl-accent);
}

.sl-logo svg {
  width: 20px;
  height: 20px;
}

.sl-win-title {
  font-size: 13.5px;
  font-weight: 600;
  letter-spacing: -0.015em;
  color: var(--sl-text);
}

.sl-win-header-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.sl-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  background: var(--sl-accent-soft);
  color: var(--sl-accent);
}

.sl-status-pill.is-done {
  background: var(--sl-success-soft);
  color: var(--sl-success);
}

.sl-status-pill.is-warn {
  background: var(--sl-warn-soft);
  color: var(--sl-warn);
}

.sl-status-pill.is-error {
  background: var(--sl-danger-soft);
  color: var(--sl-danger);
}

.sl-status-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
}

.sl-status-pill.is-loading .sl-status-dot {
  animation: slPulse 1s ease-in-out infinite;
}

.sl-icon-close {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: var(--sl-text-secondary);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}

.sl-icon-close:hover {
  background: var(--sl-surface-subtle);
  color: var(--sl-text);
}

/* Progress strip */
.sl-progress-wrap {
  padding: 12px 16px;
  border-bottom: 1px solid var(--sl-border);
  background: var(--sl-surface-subtle);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sl-progress-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--sl-text-secondary);
}

.sl-spinner {
  width: 13px;
  height: 13px;
  border-radius: 50%;
  border: 2px solid var(--sl-border-strong);
  border-top-color: var(--sl-accent);
  animation: slSpin 650ms linear infinite;
  flex-shrink: 0;
}

.sl-progress-bar {
  height: 2px;
  width: 100%;
  border-radius: 999px;
  background: var(--sl-border);
  overflow: hidden;
  position: relative;
}

.sl-progress-bar::after {
  content: '';
  position: absolute;
  inset: 0;
  width: 38%;
  border-radius: 999px;
  background: var(--sl-accent);
  animation: slIndeterminate 1.15s ease-in-out infinite;
}

/* Body */
.sl-win-body {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
}

.sl-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 13px;
  border-radius: 10px;
  background: var(--sl-surface);
  border: 1px solid var(--sl-border);
}

.sl-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.sl-panel-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--sl-text-secondary);
}

.sl-copy-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 6px;
  border: 1px solid var(--sl-border);
  background: var(--sl-bg);
  color: var(--sl-text-secondary);
  font-family: inherit;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
}

.sl-copy-btn:hover:not(:disabled) {
  border-color: var(--sl-border-strong);
  color: var(--sl-text);
}

.sl-copy-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.sl-copy-btn.is-copied {
  background: var(--sl-success-soft);
  border-color: transparent;
  color: var(--sl-success);
}

.sl-text-content {
  font-size: 14px;
  line-height: 1.6;
  color: var(--sl-text);
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 210px;
  overflow-y: auto;
  user-select: text;
  -webkit-user-select: text;
  padding-right: 4px;
}

.sl-text-content.is-secondary {
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--sl-text-secondary);
  max-height: 140px;
}

.sl-text-content.is-muted {
  color: var(--sl-text-muted);
  font-style: italic;
  font-size: 13px;
}

.sl-text-content::-webkit-scrollbar,
.sl-win-body::-webkit-scrollbar {
  width: 5px;
}

.sl-text-content::-webkit-scrollbar-thumb,
.sl-win-body::-webkit-scrollbar-thumb {
  background: var(--sl-border-strong);
  border-radius: 999px;
}

/* Collapsible original text */
.sl-original-details {
  border-radius: 10px;
  border: 1px solid var(--sl-border);
  background: var(--sl-surface-subtle);
}

.sl-original-summary {
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 12px;
  cursor: pointer;
  user-select: none;
}

.sl-original-summary::-webkit-details-marker {
  display: none;
}

.sl-summary-left {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 500;
  color: var(--sl-text-secondary);
}

.sl-chevron {
  width: 14px;
  height: 14px;
  transition: transform 150ms ease;
}

.sl-original-details[open] .sl-chevron {
  transform: rotate(90deg);
}

.sl-original-body {
  padding: 0 12px 11px;
  border-top: 1px solid var(--sl-border);
  padding-top: 9px;
}

.sl-inline-error {
  padding: 9px 10px;
  border-radius: 8px;
  background: var(--sl-danger-soft);
  color: var(--sl-danger);
  font-size: 12px;
  line-height: 1.45;
}

/* Empty / Error state card */
.sl-empty-card {
  padding: 20px 16px;
  border-radius: 10px;
  background: var(--sl-surface);
  border: 1px dashed var(--sl-border-strong);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.sl-empty-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--sl-text);
}

.sl-empty-desc {
  font-size: 12px;
  color: var(--sl-text-secondary);
  line-height: 1.48;
  max-width: 320px;
}

/* Footer actions */
.sl-win-footer {
  padding: 11px 16px 12px;
  border-top: 1px solid var(--sl-border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sl-actions-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sl-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 33px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--sl-border);
  background: var(--sl-surface);
  color: var(--sl-text);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease, opacity 120ms ease;
  white-space: nowrap;
}

.sl-btn:hover:not(:disabled) {
  background: var(--sl-surface-subtle);
  border-color: var(--sl-border-strong);
}

.sl-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.sl-btn-primary {
  flex: 1;
  border: none;
  color: #ffffff;
  font-weight: 600;
  background: var(--sl-accent);
}

.sl-btn-primary:hover:not(:disabled) {
  background: var(--sl-accent-hover);
}

.sl-btn-retry {
  flex: 0 0 auto;
}

.sl-meta-note {
  font-size: 11px;
  color: var(--sl-text-muted);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

@keyframes slFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes slSlideDown {
  from { opacity: 0; transform: translate(-50%, -6px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}

@keyframes slPopIn {
  from { opacity: 0; transform: translateY(6px) scale(0.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes slSpin {
  to { transform: rotate(360deg); }
}

@keyframes slPulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}

@keyframes slIndeterminate {
  0% { transform: translateX(-110%); }
  100% { transform: translateX(260%); }
}
`;
