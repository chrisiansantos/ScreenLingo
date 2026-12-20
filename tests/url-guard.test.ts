import assert from 'node:assert/strict';
import test from 'node:test';
import { checkUrlCapturable } from '../src/shared/url-guard.js';

test('blocks internal Chrome URLs and Chrome Web Store with clear Spanish reasons', () => {
  const internal = checkUrlCapturable('chrome://extensions/');
  assert.equal(internal.allowed, false);
  assert.ok(internal.reasonDetail?.includes('Chrome'));

  const store = checkUrlCapturable('https://chromewebstore.google.com/detail/example');
  assert.equal(store.allowed, false);
  assert.ok(store.reasonTitle?.includes('Tienda'));
});

test('allows standard websites and file URLs', () => {
  assert.equal(checkUrlCapturable('https://developer.chrome.com/docs/extensions/').allowed, true);
  assert.equal(checkUrlCapturable('file:///C:/Users/jamir/test.pdf').allowed, true);
});
