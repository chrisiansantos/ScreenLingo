export const OVERLAY_CSS = `
:host {
  all: initial;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif;
  color: #f1f5f9;
  font-size: 13px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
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

/* ==================== SNIPPING OVERLAY (Win + Shift + S) ==================== */
.sl-overlay {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  cursor: crosshair;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
  animation: slFadeIn 140ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.sl-dim-full {
  position: fixed;
  inset: 0;
  background: rgba(8, 12, 20, 0.48);
  pointer-events: none;
}

.sl-mask {
  position: fixed;
  background: rgba(8, 12, 20, 0.48);
  pointer-events: none;
}

.sl-selection-box {
  position: fixed;
  border: 2px solid #38bdf8;
  box-shadow:
    0 0 0 1px rgba(15, 23, 42, 0.55),
    0 0 22px rgba(56, 189, 248, 0.28);
  pointer-events: none;
  border-radius: 2px;
}

.sl-corner {
  position: absolute;
  width: 9px;
  height: 9px;
  border: 2px solid #ffffff;
  border-radius: 1.5px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
}

.sl-corner.tl { top: -3px; left: -3px; border-right: none; border-bottom: none; }
.sl-corner.tr { top: -3px; right: -3px; border-left: none; border-bottom: none; }
.sl-corner.bl { bottom: -3px; left: -3px; border-right: none; border-top: none; }
.sl-corner.br { bottom: -3px; right: -3px; border-left: none; border-top: none; }

.sl-dimensions {
  position: fixed;
  padding: 3px 8px;
  border-radius: 6px;
  background: rgba(11, 15, 23, 0.92);
  border: 1px solid rgba(56, 189, 248, 0.45);
  color: #e0f2fe;
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
  pointer-events: none;
  white-space: nowrap;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
}

.sl-toolbar {
  position: fixed;
  top: 18px;
  left: 50%;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 8px 10px 8px 14px;
  border-radius: 999px;
  background: rgba(13, 18, 28, 0.92);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow:
    0 14px 36px rgba(0, 0, 0, 0.45),
    0 0 0 1px rgba(56, 189, 248, 0.16);
  cursor: default;
  z-index: 2;
  animation: slSlideDown 180ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.sl-toolbar-brand {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  font-weight: 700;
  color: #f8fafc;
  letter-spacing: -0.01em;
}

.sl-toolbar-divider {
  width: 1px;
  height: 16px;
  background: rgba(255, 255, 255, 0.14);
}

.sl-toolbar-hint {
  font-size: 12px;
  color: #cbd5e1;
  white-space: nowrap;
}

.sl-toolbar-cancel {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.06);
  color: #f1f5f9;
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease;
}

.sl-toolbar-cancel:hover {
  background: rgba(239, 68, 68, 0.2);
  border-color: rgba(248, 113, 113, 0.45);
  color: #fecaca;
}

.sl-kbd {
  font-size: 10px;
  font-weight: 600;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
}

/* ==================== FLOATING RESULT WINDOW ==================== */
.sl-window {
  position: fixed;
  top: 24px;
  right: 24px;
  width: min(448px, calc(100vw - 32px));
  max-height: calc(100vh - 48px);
  display: flex;
  flex-direction: column;
  border-radius: 16px;
  background: rgba(11, 15, 23, 0.96);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow:
    0 24px 64px -12px rgba(0, 0, 0, 0.65),
    0 0 0 1px rgba(56, 189, 248, 0.12),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  z-index: 2147483647;
  overflow: hidden;
  animation: slPopIn 200ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.sl-win-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 13px 14px 12px 16px;
  background: linear-gradient(180deg, rgba(30, 41, 59, 0.55) 0%, rgba(15, 23, 42, 0.2) 100%);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  cursor: grab;
  user-select: none;
}

.sl-win-header:active {
  cursor: grabbing;
}

.sl-win-brand {
  display: flex;
  align-items: center;
  gap: 9px;
}

.sl-logo {
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
}

.sl-logo svg {
  width: 24px;
  height: 24px;
}

.sl-win-title {
  font-size: 14.5px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: #f8fafc;
}

.sl-win-header-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sl-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.28);
  color: #7dd3fc;
}

.sl-status-pill.is-done {
  background: rgba(52, 211, 153, 0.12);
  border-color: rgba(52, 211, 153, 0.28);
  color: #6ee7b7;
}

.sl-status-pill.is-warn {
  background: rgba(251, 191, 36, 0.12);
  border-color: rgba(251, 191, 36, 0.30);
  color: #fde68a;
}

.sl-status-pill.is-error {
  background: rgba(248, 113, 113, 0.12);
  border-color: rgba(248, 113, 113, 0.30);
  color: #fca5a5;
}

.sl-status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.sl-status-pill.is-loading .sl-status-dot {
  animation: slPulse 1s ease-in-out infinite;
}

.sl-icon-close {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}

.sl-icon-close:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #f8fafc;
}

/* Progress strip */
.sl-progress-wrap {
  padding: 12px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
  background: rgba(15, 23, 42, 0.6);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sl-progress-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #cbd5e1;
}

.sl-spinner {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid rgba(56, 189, 248, 0.25);
  border-top-color: #38bdf8;
  animation: slSpin 700ms linear infinite;
  flex-shrink: 0;
}

.sl-progress-bar {
  height: 3px;
  width: 100%;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
  position: relative;
}

.sl-progress-bar::after {
  content: '';
  position: absolute;
  inset: 0;
  width: 42%;
  border-radius: 999px;
  background: linear-gradient(90deg, #6366f1, #38bdf8);
  animation: slIndeterminate 1.2s ease-in-out infinite;
}

/* Body panels */
.sl-win-body {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
}

.sl-panel {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 11px 12px;
  border-radius: 12px;
  background: #131926;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.sl-panel.is-translation {
  background: linear-gradient(180deg, rgba(30, 41, 59, 0.55) 0%, #131926 100%);
  border-color: rgba(56, 189, 248, 0.22);
}

.sl-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.sl-panel-label {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.055em;
  color: #94a3b8;
}

.sl-panel.is-translation .sl-panel-label {
  color: #7dd3fc;
}

.sl-copy-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.10);
  background: rgba(255, 255, 255, 0.04);
  color: #cbd5e1;
  font-family: inherit;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}

.sl-copy-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.10);
  border-color: rgba(255, 255, 255, 0.18);
  color: #ffffff;
}

.sl-copy-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.sl-copy-btn.is-copied {
  background: rgba(52, 211, 153, 0.16);
  border-color: rgba(52, 211, 153, 0.40);
  color: #6ee7b7;
}

.sl-text-content {
  font-size: 13.5px;
  line-height: 1.58;
  color: #f1f5f9;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 175px;
  overflow-y: auto;
  user-select: text;
  -webkit-user-select: text;
  padding-right: 4px;
}

.sl-text-content.is-muted {
  color: #94a3b8;
  font-style: italic;
  font-size: 12.5px;
}

.sl-text-content::-webkit-scrollbar,
.sl-win-body::-webkit-scrollbar {
  width: 5px;
}

.sl-text-content::-webkit-scrollbar-thumb,
.sl-win-body::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.16);
  border-radius: 999px;
}

.sl-inline-error {
  padding: 9px 10px;
  border-radius: 8px;
  background: rgba(248, 113, 113, 0.10);
  border: 1px solid rgba(248, 113, 113, 0.28);
  color: #fecaca;
  font-size: 12px;
  line-height: 1.45;
}

/* Empty / Error state card */
.sl-empty-card {
  padding: 20px 16px;
  border-radius: 12px;
  background: #131926;
  border: 1px dashed rgba(255, 255, 255, 0.14);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.sl-empty-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #f8fafc;
}

.sl-empty-desc {
  font-size: 12px;
  color: #94a3b8;
  line-height: 1.48;
  max-width: 340px;
}

/* Footer actions */
.sl-win-footer {
  padding: 11px 16px 13px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(9, 13, 21, 0.72);
  display: flex;
  flex-direction: column;
  gap: 9px;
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
  height: 34px;
  padding: 0 12px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.11);
  background: #161e2e;
  color: #e2e8f0;
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease, transform 120ms ease, opacity 140ms ease;
  white-space: nowrap;
}

.sl-btn:hover:not(:disabled) {
  background: #1f2a40;
  border-color: rgba(255, 255, 255, 0.2);
}

.sl-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.sl-btn-primary {
  flex: 1;
  border: none;
  color: #ffffff;
  background: linear-gradient(135deg, #4f46e5 0%, #0284c7 100%);
  box-shadow: 0 6px 16px -6px rgba(56, 189, 248, 0.55);
}

.sl-btn-primary:hover:not(:disabled) {
  background: linear-gradient(135deg, #5b52f0 0%, #0ea5e9 100%);
  transform: translateY(-1px);
}

.sl-btn-retry {
  flex: 1;
}

.sl-meta-note {
  font-size: 10.5px;
  color: #64748b;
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
  from { opacity: 0; transform: translate(-50%, -8px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}

@keyframes slPopIn {
  from { opacity: 0; transform: translateY(8px) scale(0.98); }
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
