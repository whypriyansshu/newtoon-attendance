// Runs on my.newtonschool.co. Two jobs:
//  1. Hand the signed-in session token and current course hash to the extension.
//  2. Optional dark mode for the Newton site itself (not lecture/playground).
(() => {
  const COURSE_RE = /\/course\/([^/]+)\/details/;
  const DARK_CLASS = 'nav-portal-dark';
  const DARK_EXCLUDED = ['/playground/', '/lecture/'];
  let last = { token: null, hash: null };
  let portalDark = false;

  const alive = () => Boolean(chrome.runtime && chrome.runtime.id);

  function readToken() {
    try {
      const raw = localStorage.getItem('auth-token');
      if (raw) return raw.replace(/^"|"$/g, '');
    } catch (_) {}
    const m = document.cookie.match(/(?:^|;\s*)access_token_ns_student_web=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : null;
  }

  function syncSession() {
    const token = readToken();
    const hash = (location.pathname.match(COURSE_RE) || [])[1] || null;
    const patch = {};
    if (token && token !== last.token) patch.authToken = token;
    if (hash && hash !== last.hash) patch.courseHash = hash;
    if (Object.keys(patch).length) {
      chrome.storage.local.set(patch);
      last = { token: token || last.token, hash: hash || last.hash };
    }
  }

  // Inject the stylesheet once. Toggling a class avoids repeatedly adding/removing
  // style elements, which was causing visible flashes during portal navigation.
  const DARK_CSS = `
    html.nav-portal-dark{filter:invert(92%) hue-rotate(180deg)!important;background:#fff!important}
    html.nav-portal-dark img,html.nav-portal-dark video,html.nav-portal-dark iframe,html.nav-portal-dark canvas,html.nav-portal-dark picture,html.nav-portal-dark svg image,html.nav-portal-dark [style*="background-image"]{filter:invert(100%) hue-rotate(180deg)!important}`;

  function ensureDarkStyle() {
    if (document.getElementById('nav-portal-dark-style')) return;
    const style = document.createElement('style');
    style.id = 'nav-portal-dark-style';
    style.textContent = DARK_CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function applyDark() {
    if (!alive()) return;
    ensureDarkStyle();
    const excluded = DARK_EXCLUDED.some((p) => location.pathname.includes(p));
    const want = portalDark && !excluded;
    document.documentElement.classList.toggle(DARK_CLASS, want);
  }

  function syncAll() {
    if (!alive()) return;
    syncSession();
    applyDark();
  }

  chrome.storage.local.get('settings').then(({ settings }) => {
    portalDark = Boolean(settings && settings.portalDark);
    applyDark();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.settings) {
      portalDark = Boolean(changes.settings.newValue && changes.settings.newValue.portalDark);
      applyDark();
    }
  });

  const notifyRoute = () => setTimeout(syncAll, 0);
  window.addEventListener('popstate', notifyRoute);
  window.addEventListener('hashchange', notifyRoute);
  const originalPush = history.pushState;
  const originalReplace = history.replaceState;
  history.pushState = function (...args) { const r = originalPush.apply(this, args); notifyRoute(); return r; };
  history.replaceState = function (...args) { const r = originalReplace.apply(this, args); notifyRoute(); return r; };

  syncAll();
})();
