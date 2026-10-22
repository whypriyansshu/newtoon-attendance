/* Newton Attendance — landing page behaviour. No dependencies. */
(function () {
  'use strict';
  var CFG = window.NA_CONFIG || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- downloads counter: initialize early so unrelated UI errors cannot suppress it ---------- */
  var dlBox = document.getElementById('dl-count');
  var dlNum = document.getElementById('dl-count-main');
  var dlLab = document.getElementById('dl-count-label');
  var lastCount = null;

  function loadCount() {
    if (!dlBox || !dlNum || !dlLab || !window.fetch) return Promise.resolve(null);
    var ctl = window.AbortController ? new AbortController() : null;
    var timeout = setTimeout(function () { if (ctl) ctl.abort(); }, 6000);
    return fetch('/api/downloads', { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('http_' + r.status); return r.json(); })
      .then(function (d) {
        var n = d && d.configured ? Number(d.count) : NaN;
        if (!isFinite(n) || n < 0) throw new Error('counter_unavailable');
        dlNum.textContent = n.toLocaleString('en-US');
        dlLab.textContent = n === 1 ? 'Download' : 'Downloads';
        dlBox.classList.remove('is-loading');
        dlBox.hidden = false;
        lastCount = n;
        return n;
      })
      .catch(function () {
        // No fabricated fallback: hide the indicator if the real API is unavailable.
        if (lastCount === null) dlBox.hidden = true;
        return null;
      })
      .then(function (n) { clearTimeout(timeout); return n; }, function (e) { clearTimeout(timeout); throw e; });
  }

  if (dlBox) {
    loadCount();
    // Refresh the count after the download redirect has had time to update Redis.
    document.querySelectorAll('[data-download]').forEach(function (a) {
      a.addEventListener('click', function () {
        var before = lastCount, attempts = 0;
        (function refresh() {
          setTimeout(function () {
            loadCount().then(function (n) {
              if (n !== null && n === before && ++attempts < 3) refresh();
            });
          }, 1200);
        })();
      });
    });
  }

  /* ---------- download wiring (single source of truth: config.js) ---------- */
  var store = (CFG.chromeWebStoreUrl || '').trim();
  var zipUrl = CFG.downloadUrl || '/downloads/newton-attendance.zip';
  var zipName = CFG.downloadFilename || 'newton-attendance.zip';
  $$('[data-download]').forEach(function (a) {
    if (store) { a.href = store; a.removeAttribute('download'); a.target = '_blank'; a.rel = 'noopener'; }
    else { a.href = zipUrl; a.setAttribute('download', zipName); }
  });
  if (store) {
    $$('[data-cta-text]').forEach(function (n) { n.textContent = 'Add Newton Attendance to Chrome'; });
    var note = $('#store-note');
    if (note) { note.hidden = false; note.innerHTML = 'Newton Attendance is on the Chrome Web Store. The steps below are for installing the ZIP manually instead.'; }
    var hn = $('#hero-note-text'); if (hn) hn.innerHTML = 'Install from the Chrome Web Store · or <a href="#installation">install the ZIP manually</a>';
  }
  // Show the real ZIP size (read from the server, so it never goes stale).
  if (window.fetch) {
    fetch(zipUrl, { method: 'HEAD' }).then(function (r) {
      var len = r.ok && Number(r.headers.get('content-length'));
      if (!len) return;
      var txt = '(' + (len / 1024 < 1024 ? Math.round(len / 1024) + ' KB' : (len / 1048576).toFixed(1) + ' MB') + ')';
      $$('[data-zip-size]').forEach(function (n) { n.textContent = txt; });
    }).catch(function () {});
  }
  // Optional support links (hidden unless configured).
  var support = (CFG.supportUrl || '').trim(), feedback = (CFG.feedbackUrl || '').trim();
  var link = support || feedback;
  if (link) {
    var extra = $('#faq-support-extra');
    if (extra) extra.innerHTML = ' You can also reach us <a href="' + link.replace(/"/g, '&quot;') + '" rel="noopener">here</a>.';
    ['#support-link', '#report-link'].forEach(function (s) { var a = $(s); if (a) { a.href = link; if (/^https?:/.test(link)) { a.target = '_blank'; a.rel = 'noopener'; } } });
  }

  /* ---------- nav: mobile menu, active link, theme ---------- */
  var menuBtn = $('#menu-btn'), links = $('#nav-links');
  function closeMenu() { links.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }
  menuBtn.addEventListener('click', function () {
    var open = links.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(open));
  });
  $$('a', links).forEach(function (a) { a.addEventListener('click', closeMenu); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });

  var navAnchors = $$('a[href^="#"]', links);
  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) navAnchors.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    ['features', 'preview', 'installation', 'privacy', 'faq'].forEach(function (id) { var s = document.getElementById(id); if (s) spy.observe(s); });
  }

  $('#theme-toggle').addEventListener('click', function () {
    var cur = document.documentElement.dataset.theme || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    var next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('na-theme', next); } catch (e) {}
  });

  /* ---------- scroll-aware navbar: hides on scroll down, returns on scroll up ---------- */
  (function () {
    var nav = $('.nav'); if (!nav) return;
    var THRESH = 10, TOP = 10, hidden = false, ticking = false, lastY = Math.max(0, window.scrollY || 0), suppressed = true, timer = null;
    function show() { if (hidden) { hidden = false; nav.classList.remove('nav-hidden'); } }
    function hide() { if (!hidden) { hidden = true; nav.classList.add('nav-hidden'); } }
    function update() {
      ticking = false;
      var y = Math.max(0, window.scrollY || 0);
      if (suppressed || y <= TOP || links.classList.contains('open')) { show(); lastY = y; return; }
      var dy = y - lastY;
      if (Math.abs(dy) < THRESH) return;                     // ignore tiny movements
      if (dy > 0 && y > nav.offsetHeight) hide(); else if (dy < 0) show();
      lastY = y;
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    // Keep the bar visible while the page jumps to an anchor (or restores a #hash on load) so headings aren't left under/over it.
    function hold() { suppressed = true; show(); clearTimeout(timer); timer = setTimeout(release, 1200); }
    function release() { suppressed = false; lastY = Math.max(0, window.scrollY || 0); }
    function onClick(e) { var a = e.target.closest && e.target.closest('a[href^="#"]'); if (a && a.getAttribute('href').length > 1) hold(); }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('scrollend', function () { if (suppressed) { clearTimeout(timer); release(); } }, { passive: true });
    window.addEventListener('hashchange', hold);
    document.addEventListener('click', onClick);
    nav.addEventListener('focusin', show);                   // keyboard users never lose the bar
    timer = setTimeout(release, 600);                        // initial load / restored scroll position
    window.addEventListener('pagehide', function () {
      window.removeEventListener('scroll', onScroll); window.removeEventListener('hashchange', hold);
      document.removeEventListener('click', onClick); clearTimeout(timer);
    }, { once: true });
  })();

  /* ---------- scroll reveal ---------- */
  var revealEls = $$('.reveal');
  if (reduce || !('IntersectionObserver' in window)) revealEls.forEach(function (el) { el.classList.add('in'); });
  else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach(function (el) { io.observe(el); });
  }

  /* ---------- copy buttons ---------- */
  $$('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var text = b.getAttribute('data-copy'), orig = b.textContent;
      function done(ok) { b.textContent = ok ? 'Copied ✓' : 'Press Ctrl/Cmd+C'; setTimeout(function () { b.textContent = orig; }, 1800); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      else done(false);
    });
  });

  /* =====================================================================
     Interactive demo — a recreation of the real popup on SAMPLE data.
     calc functions below are ported 1:1 from the extension's src/calc.js
     ===================================================================== */
  var SAFE_MIN = 5, NEAR_MIN = 2;
  var LABEL = { none: 'No data', safe: 'Safe', near: 'Near target', risk: 'At risk', below: 'Below target' };
  function percent(a, n) { return n > 0 ? (100 * a) / n : null; }
  function missable(a, n, t) { if (100 * a < t * n) return 0; return Math.floor((100 * a - t * n) / t); }
  function needed(a, n, t) { if (100 * a >= t * n) return 0; if (t >= 100) return Infinity; return Math.ceil((t * n - 100 * a) / (100 - t)); }
  function statusOf(a, n, t) {
    if (!n) return 'none'; if (100 * a < t * n) return 'below';
    var m = missable(a, n, t); return m >= SAFE_MIN ? 'safe' : m >= NEAR_MIN ? 'near' : 'risk';
  }
  function measure(a, n, t) { return { a: a, n: n, absent: n - a, pct: percent(a, n), status: statusOf(a, n, t), missable: missable(a, n, t), needed: needed(a, n, t) }; }
  var fmt = function (v) { return v == null || !isFinite(v) ? '—' : v.toFixed(1); };
  var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many); };

  // Made-up numbers. Not from any real student.
  var SUBJECTS = [
    { id: 'ds', title: 'Data Structures', a: 31, n: 36, hist: [78, 80, 82, 84, 86.1] },
    { id: 'ma', title: 'Mathematics', a: 22, n: 30, hist: [80, 78, 76, 74.5, 73.3] },
    { id: 'wd', title: 'Web Development', a: 27, n: 32, hist: [82, 83, 84, 85, 84.4] },
    { id: 'db', title: 'Databases', a: 18, n: 26, hist: [76, 74, 72, 70.5, 69.2] },
    { id: 'co', title: 'Communication', a: 13, n: 14, hist: [88, 90, 91, 92, 92.9] }
  ];
  var OVERALL_TREND = [84.6, 83.9, 82.8, 81.7, 80.9, 80.4];

  function sparkline(vals, target, h, label) {
    var w = 348, pad = { l: 4, r: 8, t: 8, b: 8 }, all = vals.concat(target);
    var lo = Math.min.apply(null, all) - 2, hi = Math.max.apply(null, all) + 2;
    var x = function (i) { return pad.l + (i / (vals.length - 1)) * (w - pad.l - pad.r); };
    var y = function (v) { return pad.t + (1 - (v - lo) / (hi - lo)) * (h - pad.t - pad.b); };
    var d = vals.map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(v).toFixed(1); }).join(' ');
    var pts = vals.map(function (v, i) { return '<circle class="pt" cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="2"/>'; }).join('');
    var last = vals[vals.length - 1];
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + label + ': latest ' + last.toFixed(1) + '%, target ' + target + '%">' +
      '<line class="target" x1="' + pad.l + '" x2="' + (w - pad.r) + '" y1="' + y(target).toFixed(1) + '" y2="' + y(target).toFixed(1) + '"/>' +
      '<path class="line" d="' + d + '"/>' + pts + '<circle class="dot" cx="' + x(vals.length - 1).toFixed(1) + '" cy="' + y(last).toFixed(1) + '" r="3.5"/></svg>';
  }
  function runway(pct, target, thin) {
    var w = Math.max(0, Math.min(100, pct || 0));
    return '<div class="runway' + (thin ? ' thin' : '') + '" role="img" aria-label="' + fmt(pct) + '% attended, target ' + target + '%"><div class="fill" style="width:' + w + '%"></div><div class="tick" style="left:' + target + '%"></div></div>';
  }
  function arrow(h) {
    if (h.length < 2) return '';
    var cur = h[h.length - 1];
    for (var i = h.length - 2; i >= 0; i--) if (Math.abs(h[i] - cur) > 0.05) return cur > h[i] ? '<span class="trend up" aria-label="trending up">↑</span>' : '<span class="trend down" aria-label="trending down">↓</span>';
    return '<span class="trend" aria-label="unchanged">→</span>';
  }
  function targetGap(pct, t) {
    if (pct == null) return ''; var d = pct - t;
    if (Math.abs(d) < 0.05) return 'Right on your ' + t + '% target';
    return Math.abs(d).toFixed(1) + ' points ' + (d > 0 ? 'above' : 'below') + ' your ' + t + '% target';
  }
  function guidance(m, t) {
    if (!m.n) return 'No classes recorded yet.';
    if (m.needed > 0) return isFinite(m.needed) ? 'Attend the next ' + plural(m.needed, 'class', 'classes') + ' in a row to reach ' + t + '%.' : 'Target cannot be reached.';
    if (m.missable === 0) return 'Missing the next class would drop you below ' + t + '%.';
    return 'You can miss ' + plural(m.missable, 'more class', 'more classes') + ' and still meet ' + t + '%.';
  }
  function bunk(m, t, compact) {
    var atT = m.status !== 'below' && m.status !== 'none';
    if (compact) {
      if (!m.n) return '';
      return '<div class="buffer-line st-' + m.status + '"><span class="b-label">' + (atT ? 'Bunk buffer' : 'Recovery') + '</span><span class="b-sep">·</span><span>' + (atT ? plural(m.missable, 'class', 'classes') : plural(m.needed, 'class', 'classes') + ' needed') + '</span></div>';
    }
    var dots = '';
    if (atT && m.missable > 0) {
      dots = '<div class="buffer-dots" aria-hidden="true">';
      for (var i = 0; i < 5; i++) dots += '<span class="' + (i < m.missable ? 'on' : '') + '"></span>';
      if (m.missable > 5) dots += '<span class="more">+' + (m.missable - 5) + '</span>';
      dots += '</div>';
    }
    var lines;
    if (m.n && !atT && isFinite(m.needed)) {
      var z = missable(m.a + m.needed, m.n + m.needed, t);
      lines = ['Attend ' + plural(m.needed, 'more class', 'more classes') + ' to reach ' + t + '%.', 'Then you can miss ' + plural(z, 'class', 'classes') + ' and stay at ' + t + '%.'];
    } else if (m.n && atT) {
      var exact = Math.abs((m.pct == null ? t : m.pct) - t) < 0.05;
      lines = ["You're " + (exact ? 'at' : 'above') + ' your ' + t + '% target.', 'You can miss ' + plural(m.missable, 'class', 'classes') + ' and still stay at ' + t + '%.'];
    } else lines = [guidance(m, t)];
    return '<div class="buffer st-' + m.status + '"><div class="buffer-top"><span class="b-label">' + (m.n ? (atT ? 'Your buffer' : 'Build your buffer') : 'Bunk buffer') + '</span>' + (m.n && atT ? '<span class="buffer-num">' + m.missable + '</span>' : '') + '</div>' + dots + lines.map(function (l) { return '<p class="b-sub">' + l + '</p>'; }).join('') + '</div>';
  }
  var stat = function (v, l) { return '<div class="stat"><div class="v">' + v + '</div><div class="l">' + l + '</div></div>'; };

  function createPopup(root, opts) {
    var S = { tab: 'overview', sort: 'lowest', open: null, target: 75, excluded: {}, plan: {}, adj: {}, alertsOn: true };
    var TABS = [['overview', 'Overview'], ['subjects', 'Subjects'], ['alerts', 'Alerts'], ['settings', 'Settings']];
    if (opts && opts.tab) S.tab = opts.tab;

    function model() {
      var t = S.target;
      var subs = SUBJECTS.map(function (s) {
        var adj = S.adj[s.id] || { att: 0, miss: 0 };
        var a = s.a + adj.att, n = s.n + adj.att + adj.miss;
        var m = measure(a, n, t); m.id = s.id; m.title = s.title; m.hist = s.hist; m.adjusted = adj.att + adj.miss > 0; m.included = !S.excluded[s.id];
        return m;
      });
      var inc = subs.filter(function (s) { return s.included; });
      var oa = inc.reduce(function (x, s) { return x + s.a; }, 0), on = inc.reduce(function (x, s) { return x + s.n; }, 0);
      return { t: t, subs: subs, o: measure(oa, on, t) };
    }
    function alerts(m) {
      var out = [];
      m.subs.forEach(function (s) {
        if (!s.included) return;
        if (s.status === 'below') out.push({ lvl: 'important', t: s.title + ' fell below ' + m.t + '%', b: 'At ' + fmt(s.pct) + '% (' + s.a + '/' + s.n + '). Attend the next ' + plural(s.needed, 'class', 'classes') + ' in a row to get back to ' + m.t + '%.' });
        else if (s.status === 'risk') out.push({ lvl: 'important', t: s.title + ' is at risk', b: s.missable === 0 ? 'Missing the next class would put you below ' + m.t + '%.' : 'You can miss only ' + plural(s.missable, 'more class', 'more classes') + ' and stay at ' + m.t + '%.' });
      });
      if (m.o.status === 'below') out.unshift({ lvl: 'critical', t: 'Attendance fell below ' + m.t + '%', b: "You're at " + fmt(m.o.pct) + '% (' + m.o.a + '/' + m.o.n + '). Attend the next ' + plural(m.o.needed, 'class', 'classes') + ' in a row to get back to ' + m.t + '%.' });
      return out;
    }

    function overview(m) {
      var o = m.o, att = m.subs.filter(function (s) { return s.included && s.n; }).sort(function (a, b) { return a.pct - b.pct; }).slice(0, 3);
      var change = (OVERALL_TREND[OVERALL_TREND.length - 1] - OVERALL_TREND[0]);
      return '<div class="pp-view st-' + o.status + '">' +
        '<section class="pp-hero"><div class="hero-row"><div class="hero-pct" aria-label="' + fmt(o.pct) + ' percent overall attendance">' + fmt(o.pct) + '<span class="unit">%</span></div><span class="pp-badge st-' + o.status + '">' + LABEL[o.status] + '</span></div>' +
        '<div class="hero-sub">' + targetGap(o.pct, m.t) + ' · ' + o.a + ' of ' + o.n + '</div>' + runway(o.pct, m.t) +
        '<div class="runway-key"><span class="tk' + (m.t >= 82 ? ' end' : '') + '" style="left:' + m.t + '%">Target ' + m.t + '%</span></div></section>' +
        bunk(o, m.t) +
        '<div class="stats">' + stat(o.a, 'Present') + stat(o.absent, 'Absent') + stat(o.n, 'Total') + '</div>' +
        '<div class="sec-h"><h5>Trend</h5><span class="delta ' + (change >= 0 ? 'up' : 'down') + '">' + (change >= 0 ? '↑' : '↓') + ' ' + Math.abs(change).toFixed(1) + ' pts since last week</span></div>' +
        sparkline(OVERALL_TREND, m.t, 76, 'Attendance trend') +
        '<div class="sec-h"><h5>Needs attention first</h5><button class="link" type="button" data-act="tab" data-v="subjects" data-fid="all">All subjects</button></div>' +
        att.map(function (s) { return '<div class="mini-row st-' + s.status + '"><span class="name">' + s.title + '</span><span class="pct">' + arrow(s.hist) + fmt(s.pct) + '%</span>' + runway(s.pct, m.t, true) + '</div>'; }).join('') + '</div>';
    }
    function subjects(m) {
      var list = m.subs.slice();
      if (S.sort === 'lowest') list.sort(function (a, b) { return (a.pct == null ? 101 : a.pct) - (b.pct == null ? 101 : b.pct); });
      return '<div class="pp-view"><div class="sec-h" style="margin-top:0"><h5>' + plural(list.length, 'subject', 'subjects') + '</h5><div class="seg" role="group" aria-label="Sort subjects">' +
        [['lowest', 'Lowest first'], ['course', 'Course order']].map(function (p) { return '<button type="button" aria-pressed="' + (S.sort === p[0]) + '" data-act="sort" data-v="' + p[0] + '" data-fid="sort-' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div></div>' +
        list.map(function (s) { return subjRow(s, m); }).join('') + '</div>';
    }
    function subjRow(s, m) {
      var open = S.open === s.id;
      return '<div class="subj st-' + s.status + '"><button class="subj-btn" type="button" aria-expanded="' + open + '" data-act="open" data-v="' + s.id + '" data-fid="s-' + s.id + '"><span class="name">' + s.title + (s.adjusted ? '<span class="tag">adjusted</span>' : '') + (!s.included ? '<span class="tag">excluded</span>' : '') + '</span><span class="pct">' + arrow(s.hist) + fmt(s.pct) + '%</span>' + runway(s.pct, m.t, true) + '</button>' + (open ? detail(s, m) : '') + '</div>';
    }
    function detail(s, m) {
      var pl = S.plan[s.id] || { attend: 0, miss: 0 }, pa = s.a + pl.attend, pn = s.n + pl.attend + pl.miss, r = measure(pa, pn, m.t), adj = S.adj[s.id];
      var stepper = function (k, label) { return '<div class="stepper"><span>' + label + '</span><span class="ctl"><button type="button" aria-label="Fewer ' + k + '" data-act="plan" data-k="' + k + '" data-d="-1" data-v="' + s.id + '" data-fid="p-' + k + '-m">−</button><output>' + pl[k] + '</output><button type="button" aria-label="More ' + k + '" data-act="plan" data-k="' + k + '" data-d="1" data-v="' + s.id + '" data-fid="p-' + k + '-p">+</button></span></div>'; };
      return '<div class="detail"><div class="stats tight">' + stat(s.a, 'Present') + stat(s.absent, 'Absent') + stat(s.n, 'Total') + '</div>' +
        '<p class="guide">' + targetGap(s.pct, m.t) + '</p>' + bunk(s, m.t, true) +
        '<div class="sec-h"><h5>What if…</h5></div><div class="plan-row">' + stepper('attend', 'Attend next') + stepper('miss', 'Miss next') + '</div>' +
        '<div class="plan-out" aria-live="polite"><strong class="st-' + r.status + '">' + fmt(percent(pa, pn)) + '%</strong> (' + pa + '/' + pn + ') ' + (r.status === 'below' ? 'is below' : 'meets') + ' ' + m.t + '%</div>' +
        '<div class="sec-h"><h5>Trend</h5></div>' + sparkline(s.hist, m.t, 60, s.title + ' trend') +
        '<div class="sec-h"><h5>Portal running behind?</h5></div><div class="btn-row">' +
        '<button class="pbtn" type="button" data-act="adj" data-k="att" data-v="' + s.id + '" data-fid="a-att">+ Attended class</button>' +
        '<button class="pbtn" type="button" data-act="adj" data-k="miss" data-v="' + s.id + '" data-fid="a-miss">+ Missed class</button>' +
        (adj ? '<button class="pbtn" type="button" data-act="adj" data-k="reset" data-v="' + s.id + '" data-fid="a-reset">Reset</button>' : '') + '</div>' +
        '<p class="muted">' + (adj ? 'Counting ' + adj.att + ' attended and ' + adj.miss + " missed on top of Newton's numbers." : "Add a class Newton hasn't recorded yet. It clears automatically when Newton updates.") + '</p></div>';
    }
    function alertsView(m) {
      if (!S.alertsOn) return '<div class="pp-view empty"><div class="empty-t">Alerts are off</div><p>Turn them on in Settings to be told when attendance crosses your target.</p></div>';
      var list = alerts(m);
      if (!list.length) return '<div class="pp-view empty"><div class="empty-t">All quiet</div><p>You\'ll see a note here when attendance crosses your target or drops sharply.</p></div>';
      return '<div class="pp-view"><div class="sec-h" style="margin-top:0"><h5>Alerts</h5></div>' + list.map(function (a) {
        return '<div class="alert lvl-' + a.lvl + '"><span class="lvl-dot" title="' + a.lvl + '"></span><div><div class="a-t">' + a.t + '</div><div class="sub">' + a.b + '</div><div class="muted">just now · sample</div></div></div>';
      }).join('') + '</div>';
    }
    function settings(m) {
      return '<div class="pp-view"><section class="set-sec"><h5>Attendance</h5>' +
        '<div class="row"><div><div class="lbl">Target</div><div class="hint">Status and every calculation use this.</div></div><div class="range"><input type="range" min="50" max="95" step="1" value="' + S.target + '" aria-label="Target attendance percentage" data-act="target" data-fid="target"><output class="target-out">' + S.target + '%</output></div></div>' +
        '<div class="row col"><div><div class="lbl">Count in overall</div><div class="hint">Untick subjects that shouldn’t affect your overall percentage.</div></div><div class="checks">' +
        SUBJECTS.map(function (s) { return '<label class="check"><input type="checkbox" ' + (S.excluded[s.id] ? '' : 'checked') + ' data-act="inc" data-v="' + s.id + '" data-fid="i-' + s.id + '"><span>' + s.title + '</span></label>'; }).join('') + '</div></div></section>' +
        '<section class="set-sec"><h5>Notifications</h5><div class="row"><div><div class="lbl">Attendance alerts</div><div class="hint">Shown in the Alerts tab and as a toolbar badge.</div></div><label class="check"><input type="checkbox" ' + (S.alertsOn ? 'checked' : '') + ' data-act="alerts" data-fid="alerts-on" aria-label="Attendance alerts"></label></div></section>' +
        '<section class="set-sec"><h5>About</h5><details class="how"><summary>How status works</summary><p>Status looks at how many classes in a row you could still miss and stay at or above your target.</p><ul><li>Safe: ' + SAFE_MIN + ' or more</li><li>Near target: ' + NEAR_MIN + ' to ' + (SAFE_MIN - 1) + '</li><li>At risk: 0 or 1</li><li>Below target: under your target</li></ul></details>' +
        '<p class="muted">The real Settings tab also has theme, dark mode on Newton, refresh, clear history and reset.</p></section></div>';
    }

    function render() {
      var active = document.activeElement, fid = active && active.dataset && active.dataset.fid && root.contains(active) ? active.dataset.fid : null;
      var prevMain = $('.pp-main', root), scroll = prevMain ? prevMain.scrollTop : 0;
      var m = model(), n = S.alertsOn ? alerts(m).length : 0;
      var body = S.tab === 'overview' ? overview(m) : S.tab === 'subjects' ? subjects(m) : S.tab === 'alerts' ? alertsView(m) : settings(m);
      root.innerHTML =
        '<div class="pp-head"><div><h4>Welcome back</h4><div class="pp-meta"><span>Sample course</span><span>·</span><span>Updated just now</span></div></div>' +
        '<span class="pp-ref" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16"><path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v4.5h-4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div>' +
        '<div class="pp-nav" role="tablist" aria-label="Sections">' + TABS.map(function (t) {
          return '<button role="tab" type="button" aria-selected="' + (S.tab === t[0]) + '" data-act="tab" data-v="' + t[0] + '" data-fid="tab-' + t[0] + '">' + t[1] + (t[0] === 'alerts' && n ? '<span class="count">' + n + '</span>' : '') + '</button>';
        }).join('') + '</div>' +
        '<div class="pp-main" role="tabpanel">' + body + '</div><div class="pp-foot"><span>Feedback &amp; support</span></div>';
      var main = $('.pp-main', root); if (main) main.scrollTop = scroll;
      if (fid) { var el = root.querySelector('[data-fid="' + fid + '"]'); if (el) el.focus({ preventScroll: true }); }
    }

    function onAct(el) {
      var act = el.dataset.act, v = el.dataset.v;
      if (act === 'tab') { if (S.tab !== v) { S.tab = v; var main = $('.pp-main', root); if (main) main.scrollTop = 0; render(); } }
      else if (act === 'sort') { S.sort = v; render(); }
      else if (act === 'open') { S.open = S.open === v ? null : v; render(); }
      else if (act === 'plan') { var p = S.plan[v] || (S.plan[v] = { attend: 0, miss: 0 }); p[el.dataset.k] = Math.max(0, Math.min(60, p[el.dataset.k] + Number(el.dataset.d))); render(); }
      else if (act === 'adj') {
        if (el.dataset.k === 'reset') delete S.adj[v]; else { var a = S.adj[v] || (S.adj[v] = { att: 0, miss: 0 }); a[el.dataset.k]++; }
        render();
      }
    }
    root.addEventListener('click', function (e) { var el = e.target.closest('[data-act]'); if (el && root.contains(el) && el.tagName === 'BUTTON') onAct(el); });
    root.addEventListener('input', function (e) {
      if (e.target.dataset.act === 'target') { S.target = Number(e.target.value); var out = $('.target-out', root); if (out) out.textContent = S.target + '%'; }
    });
    root.addEventListener('change', function (e) {
      var d = e.target.dataset;
      if (d.act === 'target') render();
      else if (d.act === 'inc') {
        if (e.target.checked) delete S.excluded[d.v]; else if (Object.keys(S.excluded).length < SUBJECTS.length - 1) S.excluded[d.v] = true; else e.target.checked = true;
        render();
      } else if (d.act === 'alerts') { S.alertsOn = e.target.checked; render(); }
    });
    root.addEventListener('keydown', function (e) {
      if (e.target.getAttribute('role') !== 'tab') return;
      var tabs = $$('[role="tab"]', root), i = tabs.indexOf(e.target), j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1;
      if (j >= 0 && j < tabs.length) { e.preventDefault(); tabs[j].click(); var t2 = root.querySelector('[data-fid="' + tabs[j].dataset.fid + '"]'); if (t2) t2.focus(); }
    });
    render();
    return { go: function (tab) { S.tab = tab; render(); }, setTarget: function (t) { S.target = t; render(); } };
  }

  createPopup($('#hero-popup'), { tab: 'overview' });
  var demo = createPopup($('#demo-popup'), { tab: 'overview' });
  $$('[data-try]').forEach(function (b) {
    b.addEventListener('click', function () {
      var tab = b.getAttribute('data-try');
      if (tab === 'alerts') demo.setTarget(85);
      demo.go(tab);
      var el = $('#demo-popup'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    });
  });

  // WhatsApp community link (from config.js)
  var comm = $('[data-community]'); if (comm && CFG.communityUrl) comm.href = CFG.communityUrl;

})();
