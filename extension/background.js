import { refresh } from './src/refresh.js';
import { updateBadge } from './src/badge.js';

const ALARM = 'nav-refresh';
const PERIOD_MIN = 60;
const BACKGROUND_MAX_AGE = 30 * 60 * 1000;
const FEEDBACK_ENDPOINT = 'https://script.google.com/macros/s/AKfycbzTl5wScYLAYPbseyDEkzTI2SIgo6rNOQY_crYdsOinj3BzRYczT4t8LyB0MdNppFis/exec';
const FEEDBACK_TIMEOUT_MS = 15000;

function ensureAlarm() {
  chrome.alarms.get(ALARM, (a) => { if (!a) chrome.alarms.create(ALARM, { periodInMinutes: PERIOD_MIN }); });
}
chrome.runtime.onInstalled.addListener(ensureAlarm);
chrome.runtime.onStartup.addListener(() => { ensureAlarm(); updateBadge(); });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === ALARM) refresh({ maxAge: BACKGROUND_MAX_AGE }); });

// Feedback is sent by the service worker so the popup stays responsive and the
// request can finish even if the popup closes during delivery.
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.type !== 'submit-feedback') return false;

  (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FEEDBACK_TIMEOUT_MS);
    try {
      const response = await fetch(FEEDBACK_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(message.payload || {}),
        signal: controller.signal,
        cache: 'no-store'
      });
      const text = await response.text();
      let result = null;
      try { result = text ? JSON.parse(text) : null; } catch (_) {}
      if (!response.ok || !result?.ok) throw new Error(result?.error || `HTTP ${response.status}`);
      sendResponse({ ok: true });
    } catch (error) {
      sendResponse({ ok: false, error: error?.name === 'AbortError' ? 'timeout' : 'send-failed' });
    } finally {
      clearTimeout(timer);
    }
  })();

  return true;
});
