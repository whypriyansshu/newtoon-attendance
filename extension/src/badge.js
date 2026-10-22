import { loadAll } from './store.js';
export async function updateBadge() {
  try {
    const { alerts, settings } = await loadAll();
    const n = settings.alerts ? alerts.filter((a) => !a.read && a.level !== 'info').length : 0;
    await chrome.action.setBadgeText({ text: n ? String(n) : '' });
    await chrome.action.setBadgeBackgroundColor({ color: '#B3261E' });
  } catch (_) { /* badge is cosmetic */ }
}
