/* OIR Data Viewer (web) — application (views, state, UI).  No external dependencies. */
(function () {
  'use strict';
  const O = window.OIR, I18N = window.OIR_I18N, Chart = window.OIRChart;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mkStore = (st, pre) => ({
    get(k, d) { try { const v = st.getItem(pre + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { st.setItem(pre + k, JSON.stringify(v)); } catch (e) { } },
    del(k) { try { st.removeItem(pre + k); } catch (e) { } }
  });
  const LS = mkStore(window.localStorage, 'oir.v1.'), SS = mkStore(window.sessionStorage, 'oir.v1.');
  const touchUI = matchMedia('(pointer: coarse)').matches;

  /* ================================================================== state */
  const S = {
    settings: Object.assign({ lang: /^ko/i.test(navigator.language || '') ? 'ko' : 'en', theme: 'auto', font: 1, sig: 2, num: 'E' }, LS.get('settings', {})),
    meta: null, key: null, M: null, byId: {}, ids: [], cache: new Map(), page: 'mix', chart: null
  };
  const t = (k, ...a) => { const d = I18N[S.settings.lang] || I18N.en; const v = d[k] ?? I18N.en[k] ?? k; return typeof v === 'function' ? v(...a) : v; };
  const L = o => (S.settings.lang === 'ko' ? (o.ko || o.en) : o.en);          // localized organ/region label
  const fmt = x => O.fmtNum(x, S.settings.sig, S.settings.num);
  const fmtP = x => (x > 0 ? fmt(x) : t('na'));
  const saveSettings = () => LS.set('settings', S.settings);
  const isDark = () => S.settings.theme === 'dark' || (S.settings.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);

  /* series identity: colour & marker follow the region, never its rank */
  const PAL_L = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
  const PAL_D = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];
  const SRC_STYLE = { 5: [0, 'square'], 6: [1, 'triUp'], 7: [2, 'triDown'], 4: [3, 'circle'], 0: [5, 'triLeft'], 2: [6, 'triRight'], 3: [4, 'diamond'], 1: [7, 'star'] };
  const srcColor = b => (isDark() ? PAL_D : PAL_L)[SRC_STYLE[b][0]];

  /* ================================================================== small UI helpers */
  function toast(msg, kind) {
    const el = $('#toast'); el.textContent = msg; el.className = 'toast show' + (kind ? ' ' + kind : '');
    clearTimeout(toast._t); toast._t = setTimeout(() => { el.className = 'toast'; }, 2200);
  }
  async function copyText(s) {
    try { await navigator.clipboard.writeText(s); toast(t('copied')); }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = s; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (_) { }
      ta.remove(); toast(ok ? t('copied') : t('copyFail'), ok ? '' : 'err');
    }
  }
  function download(name, data, type) {
    const blob = data instanceof Blob ? data : new Blob([data], { type });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  const csvCell = v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
  const toCSV = rows => '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  const toTSV = rows => rows.map(r => r.map(v => String(v).replace(/[\t\n]/g, ' ')).join('\t')).join('\r\n');
  const stamp = () => new Date().toISOString().slice(0, 10);
  function selectHTML(opts, value, attrs = '') {
    return `<select ${attrs}>${opts.map(o => `<option value="${esc(o.v)}"${String(o.v) === String(value) ? ' selected' : ''}${o.d ? ' disabled' : ''}>${esc(o.l)}</option>`).join('')}</select>`;
  }
  const unitOpts = o => Object.keys(o).map(k => ({ v: k, l: k }));
  const ICON = {
    plus: '<path d="M12 5v14M5 12h14"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    top: '<path d="M5 4h14M12 20V8M6 14l6-6 6 6"/>', bottom: '<path d="M5 20h14M12 4v12M6 10l6 6 6-6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>', dl: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    up2: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', back: '<path d="M15 6l-6 6 6 6"/>', fwd: '<path d="M9 6l6 6-6 6"/>',
    fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', grid: '<path d="M4 4h16v16H4zM4 12h16M12 4v16"/>', legend: '<path d="M4 6h3M10 6h10M4 12h3M10 12h10M4 18h3M10 18h10"/>',
    line: '<path d="M3 17l5-6 4 3 8-9"/>', img: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 6"/>', full: '<path d="M4 9V4h5M20 15v5h-5M15 4h5v5M9 20H4v-5"/>',
    mix: '<path d="M4 6h16M4 12h16M4 18h10"/><circle cx="18" cy="18" r="2"/>', mat: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', dpum: '<path d="M3 20h18M5 16l4-6 4 3 6-9"/>', radon: '<path d="M12 3c3 4 6 6.5 6 10a6 6 0 0 1-12 0c0-3.5 3-6 6-10z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>', calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M12 12h2M16 12h0M8 16h2M12 16h2"/>',
    file: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'
  };
  const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ''}</svg>`;
  const ibtn = (act, ic, title, extra = '') => `<button type="button" class="ibtn" data-act="${act}" title="${esc(title)}" aria-label="${esc(title)}" ${extra}>${icon(ic)}</button>`;

  function openDialog(html, { cls = '', onClose } = {}) {
    const d = document.createElement('dialog'); d.className = 'dlg ' + cls; d.innerHTML = html;
    document.body.appendChild(d);
    d.addEventListener('close', () => { onClose && onClose(d.returnValue); d.remove(); });
    d.addEventListener('click', e => { if (e.target === d) d.close('cancel'); if (e.target.closest('[data-close]')) d.close(e.target.closest('[data-close]').dataset.close || 'cancel'); });
    d.showModal(); return d;
  }
  function confirmBox(msg) {
    return new Promise(res => {
      openDialog(`<form method="dialog" class="dlg-body"><p>${esc(msg)}</p><div class="dlg-foot"><button value="cancel" class="btn">${t('cancel')}</button><button value="ok" class="btn primary">${t('ok')}</button></div></form>`,
        { cls: 'small', onClose: v => res(v === 'ok') });
    });
  }

  /* ================================================================== data access */
  async function fetchBin(path) {
    const r = await fetch(path, { cache: 'force-cache' }); if (!r.ok) throw new Error(path + ' ' + r.status); return r.arrayBuffer();
  }
  async function loadManifest() {
    const raw = await O.openSealed(S.key, await fetchBin('data/manifest.bin?v=' + S.meta.stamp));
    S.M = JSON.parse(new TextDecoder().decode(raw));
    S.M.nuclides.sort((a, b) => O.cmpNuc(a.id, b.id));
    S.byId = {}; S.M.nuclides.forEach(n => { S.byId[n.id] = n; n.mats = O.materialsOf(n.sum); });
    S.ids = S.M.nuclides.map(n => n.id);
  }
  function getNuc(id) {
    if (!S.cache.has(id)) {
      const n = S.byId[id]; if (!n) return Promise.reject(new Error('unknown nuclide ' + id));
      const p = fetchBin('data/' + n.f).then(b => O.openSealed(S.key, b)).then(O.parseIrd);
      p.catch(() => S.cache.delete(id)); S.cache.set(id, p);
    }
    return S.cache.get(id);
  }
  const routesOf = n => ['inj', 'ing', 'inh'].filter(r => n.mats[r].length);
  const matKey = m => m.src + ':' + m.idx;
  const findMat = (n, route, mk) => (n.mats[route] || []).find(m => matKey(m) === mk) || (n.mats[route] || [])[0];
  function defaultExposure(n) {
    const route = n.mats.inh.length ? 'inh' : n.mats.ing.length ? 'ing' : 'inj';
    const mats = n.mats[route]; const m = mats.find(x => /^\(M\)/.test(x.name)) || mats[0];
    return { route, mk: matKey(m), amad: O.AMAD_DEFAULT };
  }
  const routeName = (r, short) => t((short ? r + 'S' : r));

  /* ================================================================== auth */
  function showLogin(err, fatal) {
    $('#boot').hidden = true; $('#app').hidden = true; const L_ = $('#login'); L_.hidden = false;
    $('#login-title').textContent = t('loginTitle'); $('#login-desc').textContent = t('loginDesc');
    $('#pw-label').textContent = t('password'); $('#remember-label').textContent = t('remember');
    $('#login-btn').textContent = t('enter'); $('#login-note').textContent = t('licenseNote');
    $('#login-sub').textContent = t('appSub');
    const e = $('#login-err'); e.textContent = err || ''; e.hidden = !err;
    $('#login-form').querySelectorAll('input,button').forEach(x => { x.disabled = !!fatal; });
    if (!fatal) setTimeout(() => $('#pw').focus(), 50);
  }
  async function onLogin(ev) {
    ev.preventDefault();
    const pw = $('#pw').value, btn = $('#login-btn');
    if (!pw) return;
    btn.disabled = true; btn.textContent = t('checking'); $('#login-err').hidden = true;
    try {
      S.key = await O.deriveKey(pw, S.meta);
      await loadManifest();
    } catch (e) {
      S.key = null; btn.disabled = false; btn.textContent = t('enter');
      const er = $('#login-err'); er.textContent = e && e.name === 'OperationError' ? t('wrongPw') : t('loadFail') + ': ' + e.message; er.hidden = false;
      $('#pw').select(); $('#login-card').classList.remove('shake'); void $('#login-card').offsetWidth; $('#login-card').classList.add('shake');
      return;
    }
    const k = { k: await O.exportKey(S.key), stamp: S.meta.stamp };
    if ($('#remember').checked) LS.set('key', k); else { SS.set('key', k); LS.del('key'); }
    $('#pw').value = ''; btn.disabled = false;
    startApp();
  }
  function lock() {
    LS.del('key'); SS.del('key'); S.key = null; S.M = null; S.cache.clear();
    if (S.chart) { S.chart.destroy(); S.chart = null; }
    $('#view').innerHTML = ''; showLogin(); toast(t('locked'));
  }

  async function boot() {
    applySettings();
    $('#login-form').addEventListener('submit', onLogin);
    if (!window.isSecureContext || !window.crypto || !crypto.subtle || typeof DecompressionStream === 'undefined') { showLogin(t('noCrypto'), true); return; }
    try { S.meta = await fetch('data/meta.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }); }
    catch (e) { showLogin(t('loadFail') + ' (data/meta.json)', true); return; }
    const kb = LS.get('key') || SS.get('key');
    if (kb && kb.stamp === S.meta.stamp) {
      try { S.key = await O.importKey(kb.k); await loadManifest(); $('#remember').checked = !!LS.get('key'); return startApp(); }
      catch (e) { LS.del('key'); SS.del('key'); S.key = null; }
    }
    showLogin();
  }

  /* ================================================================== settings / theme */
  function applySettings() {
    const h = document.documentElement, st = S.settings;
    if (st.theme === 'auto') h.removeAttribute('data-theme'); else h.setAttribute('data-theme', st.theme);
    h.style.fontSize = (100 * st.font) + '%'; h.lang = st.lang;
    const meta = $('meta[name="theme-color"]'); if (meta) meta.content = isDark() ? '#12161c' : '#ffffff';
  }
  function openSettings() {
    const st = S.settings, M = S.M;
    const seg = (name, opts, val) => `<div class="seg" role="radiogroup">${opts.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}"${String(v) === String(val) ? ' checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>`;
    const d = openDialog(`<div class="dlg-head"><h2>${icon('gear')} ${t('settings')}</h2><button class="ibtn" data-close>${icon('x')}</button></div>
      <div class="dlg-body form">
        <div class="frow"><span class="flabel">${t('setLang')}</span>${seg('lang', [['ko', '한국어'], ['en', 'English']], st.lang)}</div>
        <div class="frow"><span class="flabel">${t('setTheme')}</span>${seg('theme', [['auto', t('auto')], ['light', t('light')], ['dark', t('dark')]], st.theme)}</div>
        <div class="frow"><span class="flabel">${t('setFont')} <b id="fontv">${Math.round(st.font * 100)}%</b></span><input type="range" name="font" min="0.85" max="1.35" step="0.05" value="${st.font}"></div>
        <div class="frow"><span class="flabel">${t('setSig')}</span>${seg('sig', [[2, '2'], [3, '3'], [4, '4']], st.sig)}</div>
        <div class="frow"><span class="flabel">${t('setNum')}</span>${seg('num', [['E', '3.2E-9'], ['x10', '3.2×10⁻⁹']], st.num)}</div>
        <div class="frow"><span class="flabel">${t('setKeys')}</span><span class="muted">${esc(t('keysList'))}</span></div>
        <div class="frow"><span class="flabel">${t('setData')}</span><span class="muted">${t('nNuc', M.nuclides.length)} · ${esc(t('built'))}: ${esc(M.built)} · AES-256-GCM</span></div>
        <div class="frow"><button class="btn" data-act="reset">${t('setReset')}</button></div>
      </div>`, { cls: 'settings' });
    d.addEventListener('input', e => {
      const n = e.target.name; if (!n) return;
      if (n === 'font') { st.font = +e.target.value; $('#fontv', d).textContent = Math.round(st.font * 100) + '%'; }
      else st[n] = n === 'sig' ? +e.target.value : e.target.value;
      saveSettings(); applySettings();
      if (n === 'lang') { buildShell(); }
      render();
    });
    d.addEventListener('click', e => {
      if (e.target.closest('[data-act="reset"]')) { ['mix', 'mat', 'dpum', 'radon', 'chart'].forEach(k => LS.del(k)); loadPageStates(); render(); toast(t('setResetDone')); }
    });
  }

  /* ================================================================== shell */
  const PAGES = [['mix', 'mix', 'tabMix', 'tabMixS'], ['mat', 'mat', 'tabMat', 'tabMatS'], ['dpum', 'dpum', 'tabDpum', 'tabDpumS'], ['radon', 'radon', 'tabRadon', 'tabRadonS']];
  function buildShell() {
    $('#brand-title').textContent = t('appTitle'); $('#brand-sub').textContent = t('appSub');
    $('#topnav').innerHTML = PAGES.map(([p, ic, l, sh]) => `<a href="#/${p}" data-page="${p}" class="tab" title="${esc(t(l))}">${icon(ic)}<span class="long">${t(l)}</span><span class="short">${t(sh)}</span></a>`).join('');
    $('#bottomnav').innerHTML = PAGES.map(([p, ic, , s]) => `<a href="#/${p}" data-page="${p}">${icon(ic)}<span>${t(s)}</span></a>`).join('');
    $('#qs').placeholder = t('search');
    $('#btn-settings').title = $('#btn-settings').ariaLabel = t('settings');
    $('#btn-help').title = $('#btn-help').ariaLabel = t('help');
    $('#btn-lock').title = $('#btn-lock').ariaLabel = t('lock');
    $('#btn-search').title = t('search');
    markNav();
  }
  function markNav() { $$('[data-page]').forEach(a => a.classList.toggle('active', a.dataset.page === S.page)); $$('[data-page]').forEach(a => a.toggleAttribute('aria-current', a.dataset.page === S.page)); }
  let shellBound = false;
  function startApp() {
    $('#login').hidden = true; $('#boot').hidden = true; $('#app').hidden = false;
    loadPageStates(); buildShell();
    if (!shellBound) {
      shellBound = true;
      $('#btn-settings').addEventListener('click', openSettings);
      $('#btn-help').addEventListener('click', () => openHelp());
      $('#btn-lock').addEventListener('click', lock);
      $('#btn-search').addEventListener('click', () => { document.body.classList.add('search-open'); $('#qs').focus(); });
      window.addEventListener('hashchange', () => route());
      setupQuickSearch(); setupKeys();
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applySettings(); render(); });
    }
    route(true);
  }
  function loadPageStates() {
    const first = id => S.byId[id] ? id : S.ids[0];
    const def = id => Object.assign({ nuc: id }, defaultExposure(S.byId[id]));
    let mix = LS.get('mix', null);
    if (!mix) {
      const pick = ['Co-60', 'Cs-137', 'Zr-95'].filter(i => S.byId[i]); if (!pick.length) pick.push(S.ids[0]);
      mix = { du: 'mSv', au: 'Bq', rows: pick.map(id => Object.assign({ id: uid(), intake: '' }, def(id))) };
    }
    mix.rows = (mix.rows || []).filter(r => S.byId[r.nuc]).map(r => normRow(r));
    S.mix = Object.assign({ du: 'Sv', au: 'Bq', sel: -1 }, mix);
    S.mat = Object.assign({ nuc: first('Co-60'), du: 'Sv', au: 'Bq', amad: [O.AMAD_DEFAULT], inj: false, showHT: false, sex: 'both', tr: false, off: {} }, LS.get('mat', {}));
    if (!S.byId[S.mat.nuc]) S.mat.nuc = S.ids[0];
    const dp = LS.get('dpum', {});
    S.dpum = Object.assign({ fn: 'z', D: 1, du: 'Sv', cu: 'Bq', iu: 'Bq', tu: 'd', intDays: false, hide: [], calc: { b: 5, v: '', vu: 'Bq', tm: '', tmu: 'd' } }, def(first('Co-60')), dp);
    if (!S.byId[S.dpum.nuc]) Object.assign(S.dpum, def(S.ids[0]));
    S.radon = Object.assign({ type: 0, showHT: false }, LS.get('radon', {}));
    S.chartOpt = Object.assign({ xLog: true, yLog: true, hGrid: 1, vGrid: 1, legend: 'side', lines: false }, LS.get('chart', {}));
    S.hist = { list: [], pos: -1 };
  }
  const persist = () => { LS.set('mix', { du: S.mix.du, au: S.mix.au, rows: S.mix.rows }); LS.set('mat', S.mat); LS.set('dpum', S.dpum); LS.set('radon', S.radon); LS.set('chart', S.chartOpt); };
  let _uid = Date.now() % 1e6; const uid = () => 'r' + (++_uid).toString(36);
  function normRow(r) {
    const n = S.byId[r.nuc]; const rt = routesOf(n).includes(r.route) ? r.route : defaultExposure(n).route;
    const m = findMat(n, rt, r.mk); return { id: r.id || uid(), nuc: r.nuc, route: rt, mk: matKey(m), amad: r.amad ?? O.AMAD_DEFAULT, intake: r.intake ?? '' };
  }

  /* ----------------------------------------------------------- routing (hash) */
  function route(initial) {
    const h = location.hash.replace(/^#\/?/, ''); const [p, q] = h.split('?'); const qs = new URLSearchParams(q || '');
    const page = PAGES.some(x => x[0] === p) ? p : (initial ? (LS.get('page') || 'mix') : 'mix');
    if (qs.get('n') && S.byId[qs.get('n')]) {
      const n = qs.get('n');
      if (page === 'mat') S.mat.nuc = n;
      if (page === 'dpum') {
        const nn = S.byId[n]; Object.assign(S.dpum, { nuc: n });
        const r = qs.get('r'); S.dpum.route = routesOf(nn).includes(r) ? r : defaultExposure(nn).route;
        S.dpum.mk = matKey(findMat(nn, S.dpum.route, qs.get('m'))); const a = +qs.get('a'); if (a >= 0 && a < 11 && qs.has('a')) S.dpum.amad = a;
        if (['z', 'c', 'm'].includes(qs.get('f'))) S.dpum.fn = qs.get('f');
      }
    }
    if (page === 'radon' && qs.has('t')) S.radon.type = Math.max(0, Math.min(5, +qs.get('t') || 0));
    S.page = page; LS.set('page', page); markNav(); render();
  }
  function syncHash() {
    let h = '#/' + S.page;
    if (S.page === 'mat') h += '?n=' + encodeURIComponent(S.mat.nuc);
    if (S.page === 'dpum') { const d = S.dpum; h += `?n=${encodeURIComponent(d.nuc)}&r=${d.route}&m=${d.mk}&a=${d.amad}&f=${d.fn}`; }
    if (S.page === 'radon') h += '?t=' + S.radon.type;
    if (location.hash !== h) history.replaceState(null, '', h);
    persist();
  }

  function render() {
    if (!S.M) return;
    if (S.chart && S.page !== 'dpum') { S.chart.destroy(); S.chart = null; }
    const v = $('#view'); v.dataset.page = S.page;
    ({ mix: renderMix, mat: renderMat, dpum: renderDpum, radon: renderRadon })[S.page](v);
    syncHash();
  }

  /* ----------------------------------------------------------- quick search & keys */
  function searchNuc(q) {
    q = q.trim().toLowerCase().replace(/[\s_]/g, ''); if (!q) return [];
    const res = [];
    for (const n of S.M.nuclides) {
      const id = n.id.toLowerCase(), compact = id.replace('-', ''), name = (O.EL_NAME[n.el] || '').toLowerCase();
      let score = -1;
      if (id === q || compact === q) score = 0; else if (compact.startsWith(q) || id.startsWith(q)) score = 1;
      else if (n.el.toLowerCase() === q) score = 2; else if (name.startsWith(q)) score = 3; else if (compact.includes(q)) score = 4;
      if (score >= 0) res.push([score, n]);
    }
    return res.sort((a, b) => a[0] - b[0] || O.cmpNuc(a[1].id, b[1].id)).slice(0, 12).map(x => x[1]);
  }
  function setupQuickSearch() {
    const inp = $('#qs'), box = $('#qs-list'); let items = [], act = 0;
    const draw = () => {
      box.hidden = !items.length;
      box.innerHTML = items.map((n, i) => `<li role="option" data-id="${n.id}" class="${i === act ? 'act' : ''}" aria-selected="${i === act}"><b>${n.id}</b><span>${esc(O.EL_NAME[n.el] || '')}</span><em>${esc(O.fmtHL(n.hl))}</em></li>`).join('');
    };
    const choose = id => {
      inp.value = ''; items = []; draw(); inp.blur(); document.body.classList.remove('search-open');
      if (S.page === 'mix') { addMixRows([id]); }
      else if (S.page === 'mat') { setMatNuc(id); }
      else { if (S.page !== 'dpum') { if (S.chart) { S.chart.destroy(); S.chart = null; } S.page = 'dpum'; markNav(); LS.set('page', 'dpum'); } setDpumNuc(id); }
    };
    inp.addEventListener('input', () => { items = searchNuc(inp.value); act = 0; draw(); });
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { act = Math.min(items.length - 1, act + 1); draw(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { act = Math.max(0, act - 1); draw(); e.preventDefault(); }
      else if (e.key === 'Enter' && items[act]) { choose(items[act].id); e.preventDefault(); }
      else if (e.key === 'Escape') { inp.value = ''; items = []; draw(); inp.blur(); document.body.classList.remove('search-open'); }
    });
    inp.addEventListener('blur', () => setTimeout(() => { box.hidden = true; document.body.classList.remove('search-open'); }, 180));
    inp.addEventListener('focus', () => { if (items.length) box.hidden = false; });
    box.addEventListener('mousedown', e => { const li = e.target.closest('li'); if (li) { e.preventDefault(); choose(li.dataset.id); } });
  }
  function setupKeys() {
    document.addEventListener('keydown', e => {
      if (e.target.closest('input,select,textarea,[contenteditable]') || e.ctrlKey || e.metaKey || e.altKey || $('dialog[open]') || $('#app').hidden) return;
      const k = e.key;
      if (k >= '1' && k <= '4' && !e.target.closest('.chart-plot')) { location.hash = '#/' + PAGES[+k - 1][0]; e.preventDefault(); }
      else if (k === '/') { document.body.classList.add('search-open'); $('#qs').focus(); e.preventDefault(); }
      else if (k === '?') { openHelp(); e.preventDefault(); }
    });
  }

  /* ================================================================== nuclide picker */
  function nucButton(id, opts = {}) {
    const n = S.byId[id];
    return `<div class="nucpick">
      ${opts.hist ? ibtn('hist-back', 'back', t('prevNuc'), S.hist.pos > 0 ? '' : 'disabled') : ''}
      <button type="button" class="nucbtn" data-act="pick" aria-label="${t('pick')}: ${id}">
        <span class="nb-el">${esc(n.el)}</span><span class="nb-id"><b>${esc(id)}</b><small>${t('hl')} ${esc(O.fmtHL(n.hl) || '–')}</small></span><span class="nb-caret">▾</span>
      </button>
      ${opts.hist ? ibtn('hist-fwd', 'fwd', t('nextNuc'), S.hist.pos < S.hist.list.length - 1 ? '' : 'disabled') : ''}
    </div>`;
  }
  function pushHist(id) { const h = S.hist; if (h.list[h.pos] === id) return; h.list = h.list.slice(0, h.pos + 1); h.list.push(id); h.pos = h.list.length - 1; }
  function histStep(d) { const h = S.hist; const p = h.pos + d; if (p < 0 || p >= h.list.length) return null; h.pos = p; return h.list[p]; }

  function openNucDialog({ multi = false, current = null } = {}) {
    return new Promise(resolve => {
      let sort = LS.get('nucsort', 'pt'), q = '', chosen = [];
      const d = openDialog(`<div class="dlg-head"><h2>${multi ? t('addNuc') : t('pick')}</h2><button class="ibtn" data-close>${icon('x')}</button></div>
        <div class="nd-tools"><label class="search-in">${icon('search')}<input type="search" placeholder="${esc(t('search'))}" autocomplete="off" spellcheck="false"></label>
          <label class="inline">${t('sortBy')} ${selectHTML([{ v: 'pt', l: t('sortPT') }, { v: 'abc', l: t('sortABC') }, { v: 'mass', l: t('sortMass') }], sort, 'class="nd-sort"')}</label></div>
        <div class="nd-body"><div class="nd-list" role="listbox" aria-multiselectable="${multi}"></div>
        ${multi ? `<div class="nd-sel"><div class="nd-sel-h">${t('selected')} <b class="nd-count">0</b></div><ol class="nd-chosen"></ol></div>` : ''}</div>
        ${multi ? `<div class="dlg-foot"><button class="btn" data-act="all">${t('addAll')}</button><span class="sp"></span><button class="btn" data-close>${t('cancel')}</button><button class="btn primary" data-act="ok">${t('ok')}</button></div>` : ''}`,
        { cls: 'nucdlg' + (multi ? ' multi' : ''), onClose: v => resolve(v === 'ok' ? (multi ? chosen.slice() : chosenOne) : null) });
      let chosenOne = null;
      const list = $('.nd-list', d), inp = $('input[type=search]', d);
      const draw = () => {
        let ns = S.M.nuclides.filter(n => !q || n.id.toLowerCase().replace('-', '').includes(q) || (O.EL_NAME[n.el] || '').toLowerCase().startsWith(q) || n.el.toLowerCase() === q);
        if (sort === 'abc') ns = ns.slice().sort((a, b) => a.el.localeCompare(b.el) || O.cmpNuc(a.id, b.id));
        if (sort === 'mass') ns = ns.slice().sort((a, b) => parseInt(a.A) - parseInt(b.A) || O.cmpNuc(a.id, b.id));
        let html = '', lastEl = null;
        for (const n of ns) {
          if (sort !== 'mass' && n.el !== lastEl) {
            lastEl = n.el; const grp = ns.filter(x => x.el === n.el);
            html += `<div class="nd-grp"><span class="nd-sym">${n.el}</span><span>${esc(O.EL_NAME[n.el] || '')}</span><small>Z=${n.Z}</small>${multi ? `<button class="lnk" data-grp="${n.el}">+${grp.length}</button>` : ''}</div>`;
          }
          const on = multi ? chosen.includes(n.id) : n.id === current;
          html += `<button type="button" class="nd-item${on ? ' on' : ''}" data-id="${n.id}" role="option" aria-selected="${on}"><b>${n.id}</b><span>${esc(O.fmtHL(n.hl))}</span><small>${routesOf(n).map(r => routeName(r, true)).join(' · ')}</small></button>`;
        }
        list.innerHTML = html || `<p class="muted pad">–</p>`;
        if (multi) {
          $('.nd-count', d).textContent = chosen.length;
          $('.nd-chosen', d).innerHTML = chosen.map((id, i) => `<li><b>${id}</b><span class="sp"></span>${ibtn('cu', 'up', t('moveUp'), `data-i="${i}"`)}${ibtn('cd', 'down', t('moveDown'), `data-i="${i}"`)}${ibtn('cx', 'x', t('remove'), `data-i="${i}"`)}</li>`).join('');
        }
      };
      inp.addEventListener('input', () => { q = inp.value.trim().toLowerCase().replace(/[\s-]/g, ''); draw(); });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const f = $('.nd-item', list); if (f) f.click(); e.preventDefault(); } });
      $('.nd-sort', d).addEventListener('change', e => { sort = e.target.value; LS.set('nucsort', sort); draw(); });
      d.addEventListener('click', e => {
        const it = e.target.closest('.nd-item'), g = e.target.closest('[data-grp]'), a = e.target.closest('[data-act]');
        if (it) { if (multi) { const id = it.dataset.id; chosen = chosen.includes(id) ? chosen.filter(x => x !== id) : chosen.concat(id); draw(); } else { chosenOne = it.dataset.id; d.close('ok'); } }
        else if (g) { S.M.nuclides.filter(n => n.el === g.dataset.grp).forEach(n => { if (!chosen.includes(n.id)) chosen.push(n.id); }); draw(); }
        else if (a) {
          const i = +a.dataset.i;
          if (a.dataset.act === 'ok') d.close('ok');
          else if (a.dataset.act === 'all') { chosen = S.ids.slice(); d.close('ok'); }
          else if (a.dataset.act === 'cx') { chosen.splice(i, 1); draw(); }
          else if (a.dataset.act === 'cu' && i > 0) { [chosen[i - 1], chosen[i]] = [chosen[i], chosen[i - 1]]; draw(); }
          else if (a.dataset.act === 'cd' && i < chosen.length - 1) { [chosen[i + 1], chosen[i]] = [chosen[i], chosen[i + 1]]; draw(); }
        }
      });
      draw(); if (!touchUI) inp.focus();
      if (current) { const el = $(`.nd-item[data-id="${current}"]`, list); if (el) el.scrollIntoView({ block: 'center' }); }
    });
  }

  /* ================================================================== page: Radionuclides (mixture) */
  function mixCalc(r) {
    const n = S.byId[r.nuc], m = findMat(n, r.route, r.mk);
    const eSI = O.eSummary(n.sum, m.src, m.idx, m.aerosol ? r.amad : null);
    const coef = eSI * O.ACT_UNITS[S.mix.au] / O.DOSE_UNITS[S.mix.du];
    const I = parseFloat(String(r.intake).replace(',', '.'));
    const dose = I >= 0 && String(r.intake).trim() !== '' ? I * coef : NaN;
    return { n, m, eSI, coef, dose };
  }
  function renderMix(v) {
    const mx = S.mix, rows = mx.rows;
    const elOpts = [...new Set(S.M.nuclides.map(n => n.el))].map(e => ({ v: e, l: e }));
    const body = rows.map((r, i) => {
      const { n, m } = mixCalc(r);
      const nucOpts = S.M.nuclides.filter(x => x.el === n.el).map(x => ({ v: x.id, l: x.id }));
      const rOpts = routesOf(n).map(x => ({ v: x, l: routeName(x, true) }));
      const mOpts = n.mats[r.route].map(x => ({ v: matKey(x), l: O.materialLabel(x) }));
      const aOpts = O.AMAD.map((a, k) => ({ v: k, l: String(a) }));
      return `<tr data-i="${i}" class="${i === mx.sel ? 'sel' : ''}">
        <td class="c-no" data-label="#"><span class="rowno">${i + 1}</span><span class="card-title"><b>${n.id}</b> · ${esc(routeName(r.route, true))}</span>
          <span class="rowact">${ibtn('rup', 'up', t('moveUp'))}${ibtn('rdown', 'down', t('moveDown'))}${ibtn('rdel', 'x', t('remove'))}</span></td>
        <td class="c-el" data-label="${t('element')}">${selectHTML(elOpts, n.el, 'data-f="el" aria-label="' + t('element') + '"')}</td>
        <td class="c-nuc" data-label="${t('nuclide')}">${selectHTML(nucOpts, n.id, 'data-f="nuc" aria-label="' + t('nuclide') + '"')}</td>
        <td class="c-route" data-label="${t('route')}">${selectHTML(rOpts, r.route, 'data-f="route" aria-label="' + t('route') + '"')}</td>
        <td class="c-mat" data-label="${t('material')}">${selectHTML(mOpts, r.mk, 'data-f="mat" aria-label="' + t('material') + '" title="' + esc(O.materialLabel(m)) + '"')}</td>
        <td class="c-amad" data-label="${t('amad')}">${m.aerosol ? selectHTML(aOpts, r.amad, 'data-f="amad" aria-label="AMAD"') : '<span class="muted">–</span>'}</td>
        <td class="c-in num" data-label="${t('intake')}, ${mx.au}"><input type="text" inputmode="decimal" data-f="intake" value="${esc(r.intake)}" placeholder="${esc(t('intakePh'))}" aria-label="${t('intake')}"></td>
        <td class="c-e num" data-label="e(50), ${mx.du}/${mx.au}"></td>
        <td class="c-d num" data-label="${t('committed')}, ${mx.du}"></td>
        <td class="c-p num" data-label="${t('share')}"></td></tr>`;
    }).join('');
    v.innerHTML = `<div class="page">
      <div class="page-head"><div><p class="eyebrow">${t('grpDPUI')}</p><h1>${t('tabMix')}</h1></div>
        <div class="units">${t('units')} ${selectHTML(unitOpts(O.DOSE_UNITS), mx.du, 'data-u="du" aria-label="' + t('dose') + '"')}<span>/</span>${selectHTML(unitOpts(O.ACT_UNITS), mx.au, 'data-u="au" aria-label="' + t('activity') + '"')}</div></div>
      <div class="toolbar" role="toolbar">
        <button class="btn primary" data-act="add">${icon('plus')}<span>${t('addNuc')}</span></button>
        <span class="tb-group">${ibtn('top', 'top', t('moveTop'))}${ibtn('up', 'up', t('moveUp'))}${ibtn('down', 'down', t('moveDown'))}${ibtn('bottom', 'bottom', t('moveBottom'))}</span>
        <span class="tb-group">${ibtn('del', 'x', t('remove'))}${ibtn('clear', 'trash', t('clear'))}</span>
        <button class="btn" data-act="bulk">${t('bulk')}</button>
        <span class="sp"></span>
        <details class="more"${matchMedia('(max-width: 820px)').matches ? '' : ' open'}><summary class="btn" aria-label="${t('copy')} / ${t('csv')}">${icon('dl')}<span>${t('copy')} · ${t('csv')} · ${t('exportJson')}</span></summary>
          <div class="more-menu">
            <button class="btn" data-act="copy">${icon('copy')}<span>${t('copy')}</span></button>
            <button class="btn" data-act="csv">${icon('dl')}<span>${t('csv')}</span></button>
            <button class="btn" data-act="save">${icon('dl')}<span>${t('exportJson')}</span></button>
            <label class="btn">${icon('up2')}<span>${t('importJson')}</span><input type="file" accept=".json,application/json" data-act="load" hidden></label>
          </div></details>
      </div>
      <div class="hero" id="mixHero" aria-live="polite"></div>
      ${rows.length ? `<div class="table-wrap"><table class="grid mix">
        <thead><tr><th class="c-no">#</th><th>${t('element')}</th><th>${t('nuclide')}</th><th>${t('route')}</th><th class="c-mat">${t('material')}</th><th>${t('amad')}</th>
        <th class="num">${t('intake')}<small>${mx.au}</small></th><th class="num">${t('dc')}<small>${mx.du}/${mx.au}</small></th><th class="num">${t('committed')}<small>${mx.du}</small></th><th class="num">%</th></tr></thead>
        <tbody>${body}</tbody><tfoot><tr><td colspan="8" class="num">${t('total')}</td><td class="num" id="mixTot"></td><td class="num"></td></tr></tfoot></table></div>`
        : `<div class="empty"><p><b>${t('mixEmpty')}</b></p><p class="muted">${t('mixEmptyHint')}</p><button class="btn primary" data-act="add">${icon('plus')}<span>${t('addNuc')}</span></button></div>`}
    </div>`;
    updateMixCalc(v);
    v.onchange = e => onMixChange(e, v); v.oninput = e => { if (e.target.dataset.f === 'intake') { rows[+e.target.closest('tr').dataset.i].intake = e.target.value; updateMixCalc(v); persist(); } };
    v.onclick = e => onMixClick(e, v);
  }
  function updateMixCalc(v) {
    const rows = S.mix.rows, calc = rows.map(mixCalc);
    const tot = calc.reduce((s, c) => s + (isFinite(c.dose) ? c.dose : 0), 0), any = calc.some(c => isFinite(c.dose));
    const maxLog = calc.filter(c => c.dose > 0);
    $$('tbody tr', v).forEach((tr, i) => {
      const c = calc[i];
      $('.c-e', tr).textContent = fmt(c.coef);
      $('.c-d', tr).textContent = isFinite(c.dose) ? fmt(c.dose) : t('na');
      const p = tot > 0 && isFinite(c.dose) ? c.dose / tot * 100 : NaN;
      const pc = $('.c-p', tr); pc.innerHTML = isFinite(p) ? `<span class="bar" style="--w:${p.toFixed(1)}%"></span><span>${p >= 10 ? p.toFixed(1) : p.toPrecision(2)}</span>` : t('na');
    });
    const tc = $('#mixTot', v); if (tc) tc.textContent = any ? fmt(tot) : t('na');
    const h = $('#mixHero', v);
    if (h) h.innerHTML = rows.length ? `<div class="hero-num"><span class="hero-l">${t('totalDose')}</span><b>${any ? fmt(tot) : t('na')}</b><span class="hero-u">${S.mix.du}</span></div>
      <div class="hero-meta">${t('nNuc', rows.length)}${maxLog.length ? ` · max ${esc(S.byId[rows[calc.indexOf(maxLog.reduce((a, b) => (b.dose > a.dose ? b : a)))].nuc].id)}` : ''}</div>` : '';
  }
  function onMixChange(e, v) {
    const el = e.target;
    if (el.dataset.u) { S.mix[el.dataset.u] = el.value; persist(); renderMix(v); return; }
    if (el.dataset.act === 'load') { importMix(el.files[0]); el.value = ''; return; }
    const f = el.dataset.f; if (!f || f === 'intake') return;
    const i = +el.closest('tr').dataset.i, r = S.mix.rows[i];
    if (f === 'el') { const n = S.M.nuclides.find(x => x.el === el.value); Object.assign(r, { nuc: n.id }); Object.assign(r, normRow(r)); }
    if (f === 'nuc') { r.nuc = el.value; Object.assign(r, normRow(r)); }
    if (f === 'route') { r.route = el.value; r.mk = matKey(findMat(S.byId[r.nuc], r.route)); }
    if (f === 'mat') r.mk = el.value;
    if (f === 'amad') r.amad = +el.value;
    S.mix.sel = i; persist(); renderMix(v);
    const sel = $(`tbody tr[data-i="${i}"] [data-f="${f}"]`, v); if (sel && !touchUI) sel.focus();
  }
  async function onMixClick(e, v) {
    const tr = e.target.closest('tbody tr'), b = e.target.closest('[data-act]'); const mx = S.mix, rows = mx.rows;
    if (tr && !b) { mx.sel = +tr.dataset.i; $$('tbody tr', v).forEach(x => x.classList.toggle('sel', x === tr)); }
    if (!b || b.tagName === 'INPUT') return;
    const a = b.dataset.act, ri = tr ? +tr.dataset.i : mx.sel;
    const dm = b.closest('details.more'); if (dm && matchMedia('(max-width: 820px)').matches) dm.open = false;
    const move = (i, j) => { if (i < 0 || i >= rows.length || j < 0 || j >= rows.length || i === j) return; const [x] = rows.splice(i, 1); rows.splice(j, 0, x); mx.sel = j; persist(); renderMix(v); };
    switch (a) {
      case 'add': { const ids = await openNucDialog({ multi: true }); if (ids && ids.length) addMixRows(ids); break; }
      case 'top': move(mx.sel, 0); break; case 'bottom': move(mx.sel, rows.length - 1); break;
      case 'up': move(mx.sel, mx.sel - 1); break; case 'down': move(mx.sel, mx.sel + 1); break;
      case 'rup': move(ri, ri - 1); break; case 'rdown': move(ri, ri + 1); break;
      case 'del': case 'rdel': if (ri >= 0 && ri < rows.length) { rows.splice(ri, 1); mx.sel = Math.min(ri, rows.length - 1); persist(); renderMix(v); } break;
      case 'clear': if (rows.length && await confirmBox(t('confirmClear'))) { rows.length = 0; mx.sel = -1; persist(); renderMix(v); } break;
      case 'copy': copyText(toTSV(mixTable(false))); break;
      case 'csv': download(`OIR_radionuclides_${stamp()}.csv`, toCSV(mixTable(true)), 'text/csv'); break;
      case 'save': download(`OIR_radionuclide_list_${stamp()}.json`, JSON.stringify({ app: 'OIR Data Viewer web', du: mx.du, au: mx.au, rows: rows.map(({ id, ...r }) => r) }, null, 1), 'application/json'); break;
      case 'bulk': openBulk(); break;
    }
  }
  function addMixRows(ids) {
    ids.forEach(id => S.mix.rows.push(Object.assign({ id: uid(), nuc: id, intake: '' }, defaultExposure(S.byId[id]))));
    S.mix.sel = S.mix.rows.length - 1; persist(); if (S.page === 'mix') renderMix($('#view'));
  }
  function mixTable(full) {
    const mx = S.mix, f = full ? (x => (isFinite(x) ? x : '')) : (x => (isFinite(x) ? fmt(x) : ''));
    const out = [[t('element'), t('nuclide'), t('route'), t('material'), 'AMTD/AMAD, µm', `${t('intake')}, ${mx.au}`, `e(50), ${mx.du}/${mx.au}`, `${t('committed')}, ${mx.du}`, '%']];
    const calc = mx.rows.map(mixCalc), tot = calc.reduce((s, c) => s + (isFinite(c.dose) ? c.dose : 0), 0);
    mx.rows.forEach((r, i) => { const c = calc[i]; out.push([c.n.el, c.n.id, routeName(r.route, true), O.materialLabel(c.m), c.m.aerosol ? O.AMAD[r.amad] : '-', r.intake, f(c.coef), f(c.dose), isFinite(c.dose) && tot > 0 ? (c.dose / tot * 100).toFixed(2) : '']); });
    out.push(['', '', '', '', '', '', t('total'), f(tot), '']);
    return out;
  }
  function importMix(file) {
    if (!file) return; const rd = new FileReader();
    rd.onload = () => {
      try {
        const j = JSON.parse(rd.result); const rows = (j.rows || []).filter(r => S.byId[r.nuc]).map(normRow);
        if (j.du in O.DOSE_UNITS) S.mix.du = j.du; if (j.au in O.ACT_UNITS) S.mix.au = j.au;
        S.mix.rows = rows; persist(); renderMix($('#view')); toast(t('rowsCount', rows.length));
      } catch (e) { toast(t('loadFail'), 'err'); }
    };
    rd.readAsText(file);
  }
  function openBulk() {
    const types = ['F', 'M', 'S', 'V'];
    const d = openDialog(`<div class="dlg-head"><h2>${t('bulk')}</h2><button class="ibtn" data-close>${icon('x')}</button></div>
      <form method="dialog" class="dlg-body form"><p class="muted">${t('bulkDesc')}</p>
      <div class="frow"><span class="flabel">${t('route')}</span>${selectHTML([{ v: '', l: t('keep') }, { v: 'inj', l: routeName('inj') }, { v: 'ing', l: routeName('ing') }, { v: 'inh', l: routeName('inh') }], '', 'name="route"')}</div>
      <div class="frow"><span class="flabel">${t('absType')}</span>${selectHTML([{ v: '', l: t('keep') }].concat(types.map(x => ({ v: x, l: 'Type ' + x }))), '', 'name="type"')}</div>
      <div class="frow"><span class="flabel">${t('amad')}</span>${selectHTML([{ v: '', l: t('keep') }].concat(O.AMAD.map((a, k) => ({ v: k, l: String(a) }))), '', 'name="amad"')}</div>
      <div class="frow"><span class="flabel">${t('intake')} (${S.mix.au})</span><input type="text" inputmode="decimal" name="intake" placeholder="${t('keep')}"></div>
      <div class="dlg-foot"><button class="btn" value="cancel">${t('cancel')}</button><button class="btn primary" value="ok">${t('apply')}</button></div></form>`,
      {
        cls: 'small', onClose: val => {
          if (val !== 'ok') return; const f = new FormData($('form', d));
          S.mix.rows.forEach(r => {
            const n = S.byId[r.nuc];
            if (f.get('route') && routesOf(n).includes(f.get('route'))) { r.route = f.get('route'); r.mk = matKey(findMat(n, r.route)); }
            if (f.get('type') && r.route === 'inh') { const m = n.mats.inh.find(x => new RegExp('^\\(' + f.get('type') + '\\)').test(x.name)); if (m) r.mk = matKey(m); }
            if (f.get('amad') !== '') r.amad = +f.get('amad');
            if (String(f.get('intake')).trim() !== '') r.intake = String(f.get('intake')).trim();
          });
          persist(); renderMix($('#view'));
        }
      });
  }

  /* ================================================================== page: Materials (DPUI) */
  function setMatNuc(id) { if (!S.byId[id]) return; S.mat.nuc = id; pushHist(id); if (S.page === 'mat') renderMat($('#view')); syncHash(); }
  function matRows() {
    const st = S.mat, n = S.byId[st.nuc], off = st.off[st.nuc] || {}, rows = [];
    n.mats.ing.forEach(m => { if (!off[matKey(m)]) rows.push({ m, amad: null, label: `${routeName('ing', true)}, ${O.materialLabel(m)}` }); });
    n.mats.inh.forEach(m => {
      if (off[matKey(m)]) return;
      if (m.aerosol) st.amad.slice().sort((a, b) => a - b).forEach(a => rows.push({ m, amad: a, label: `${routeName('inh', true)}, ${O.materialLabel(m)}, ${O.AMAD[a]} µm` }));
      else rows.push({ m, amad: null, label: `${routeName('inh', true)}, ${O.materialLabel(m)}` });
    });
    if (st.inj && n.mats.inj.length) rows.push({ m: n.mats.inj[0], amad: null, label: routeName('inj', true) });
    rows.forEach(r => { r.e = O.eSummary(n.sum, r.m.src, r.m.idx, r.m.aerosol ? r.amad : null); });
    return rows;
  }
  function renderMat(v) {
    const st = S.mat, n = S.byId[st.nuc], off = st.off[st.nuc] || {}, conv = O.ACT_UNITS[st.au] / O.DOSE_UNITS[st.du];
    if (!S.hist.list.length) pushHist(st.nuc);
    const chk = (m) => `<label class="chk"><input type="checkbox" data-mk="${matKey(m)}"${off[matKey(m)] ? '' : ' checked'}><span>${esc(O.materialLabel(m)).replace(/fA=/, 'f<sub>A</sub>=')}</span></label>`;
    const panel = (title, list, grp) => list.length ? `<fieldset class="card pick"><legend>${title}</legend>
      <div class="pick-tools"><button class="lnk" data-all="${grp}">${t('selAll')}</button><button class="lnk" data-none="${grp}">${t('selNone')}</button></div>${list.map(chk).join('')}</fieldset>` : '';
    const anyAerosol = n.mats.inh.some(m => m.aerosol);
    v.innerHTML = `<div class="page">
      <div class="page-head"><div><p class="eyebrow">${t('grpDPUI')}</p><h1>${t('tabMat')}</h1></div>
        <div class="units">${t('units')} ${selectHTML(unitOpts(O.DOSE_UNITS), st.du, 'data-u="du"')}<span>/</span>${selectHTML(unitOpts(O.ACT_UNITS), st.au, 'data-u="au"')}</div></div>
      <div class="mat-top">${nucButton(st.nuc, { hist: true })}
        <div class="mat-opts">
          <label class="switch"><input type="checkbox" data-o="showHT"${st.showHT ? ' checked' : ''}><span>${t('showHT')}</span></label>
          ${st.showHT ? `<span class="inline">${t('sex')} ${selectHTML([{ v: 'both', l: t('both') }, { v: 'm', l: t('male') }, { v: 'f', l: t('female') }, { v: 'avg', l: t('avg') }], st.sex, 'data-o="sex"')}</span>
          <label class="switch"><input type="checkbox" data-o="tr"${st.tr ? ' checked' : ''}><span>${t('transpose')}</span></label>` : ''}
        </div>
        <span class="sp"></span><button class="btn" data-act="copy">${icon('copy')}<span>${t('copy')}</span></button><button class="btn" data-act="csv">${icon('dl')}<span>${t('csv')}</span></button>
      </div>
      <details class="pick-wrap"${st.pickOpen ?? !matchMedia('(max-width: 760px)').matches ? ' open' : ''}><summary><b>${t('material')} · ${t('amad')}</b><span class="muted" id="pickSum"></span></summary>
      <div class="pick-grid">
        ${panel(t('ingested'), n.mats.ing, 'ing')}
        ${panel(t('inhaled'), n.mats.inh, 'inh')}
        <fieldset class="card pick small"><legend>${t('injection')}</legend><label class="chk"><input type="checkbox" data-o="inj"${st.inj ? ' checked' : ''}${n.mats.inj.length ? '' : ' disabled'}><span>${t('inj')}</span></label></fieldset>
        ${anyAerosol ? `<fieldset class="card pick amad"><legend>${t('amad')} <button class="lnk q" data-help="keyterms#b_AMAD" title="AMTD/AMAD">${icon('info')}</button></legend>
          <div class="pick-tools"><button class="lnk" data-amad="all">${t('selAll')}</button><button class="lnk" data-amad="none">${t('selNone')}</button></div>
          <div class="chips">${O.AMAD.map((a, k) => `<button type="button" class="chip${st.amad.includes(k) ? ' on' : ''}" data-a="${k}" aria-pressed="${st.amad.includes(k)}" title="${a < 0.3 ? 'AMTD' : 'AMAD'}">${a}</button>`).join('')}</div></fieldset>` : ''}
      </div></details>
      <div id="matOut" class="mat-out"></div>
    </div>`;
    drawMatTable(v, conv);
    const pw = $('.pick-wrap', v); pw.addEventListener('toggle', () => { st.pickOpen = pw.open; persist(); });
    v.onchange = e => {
      const el = e.target;
      if (el.dataset.u) { st[el.dataset.u] = el.value; persist(); renderMat(v); }
      else if (el.dataset.mk) { (st.off[st.nuc] = st.off[st.nuc] || {})[el.dataset.mk] = !el.checked; persist(); drawMatTable(v, conv); }
      else if (el.dataset.o) { st[el.dataset.o] = el.type === 'checkbox' ? el.checked : el.value; persist(); el.dataset.o === 'inj' ? drawMatTable(v, conv) : renderMat(v); }
    };
    v.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a !== undefined) { const k = +b.dataset.a; st.amad = st.amad.includes(k) ? st.amad.filter(x => x !== k) : st.amad.concat(k); b.classList.toggle('on'); b.setAttribute('aria-pressed', st.amad.includes(k)); persist(); drawMatTable(v, conv); return; }
      if (b.dataset.amad) { st.amad = b.dataset.amad === 'all' ? O.AMAD.map((_, k) => k) : []; persist(); renderMat(v); return; }
      if (b.dataset.all || b.dataset.none) { const g = b.dataset.all || b.dataset.none, o = (st.off[st.nuc] = st.off[st.nuc] || {}); n.mats[g].forEach(m => { o[matKey(m)] = !!b.dataset.none; }); persist(); renderMat(v); return; }
      if (b.dataset.help) { const [p, a] = b.dataset.help.split('#'); openHelp(p, a); return; }
      const a = b.dataset.act;
      if (a === 'pick') { const id = await openNucDialog({ current: st.nuc }); if (id) setMatNuc(id); }
      if (a === 'hist-back' || a === 'hist-fwd') { const id = histStep(a === 'hist-back' ? -1 : 1); if (id) { st.nuc = id; renderMat(v); syncHash(); } }
      if (a === 'copy') copyText(toTSV(await matTable(false)));
      if (a === 'csv') download(`OIR_materials_${st.nuc}_${stamp()}.csv`, toCSV(await matTable(true)), 'text/csv');
      if (a === 'sort') { st.sort = st.sort === 'desc' ? 'asc' : st.sort === 'asc' ? null : 'desc'; persist(); drawMatTable(v, conv); }
    };
  }
  async function drawMatTable(v, conv) {
    const st = S.mat, out = $('#matOut', v), rows = matRows(), myNuc = st.nuc;
    const ps = $('#pickSum', v); if (ps) ps.textContent = `${t('rowsCount', rows.length)} · ${st.amad.length ? st.amad.slice().sort((a, b) => a - b).map(k => O.AMAD[k]).join(', ') + ' µm' : ''}`;
    if (st.sort) rows.sort((a, b) => st.sort === 'desc' ? b.e - a.e : a.e - b.e);
    if (!rows.length) { out.innerHTML = `<div class="empty"><p>${t('matNone')}</p></div>`; return; }
    const lmin = Math.log10(Math.min(...rows.map(r => r.e).filter(x => x > 0))), lmax = Math.log10(Math.max(...rows.map(r => r.e)));
    const barW = e => (lmax > lmin ? 12 + 88 * (Math.log10(e) - lmin) / (lmax - lmin) : 100).toFixed(1);
    const sortIc = st.sort === 'desc' ? ' ↓' : st.sort === 'asc' ? ' ↑' : '';
    const unit = `${st.du}/${st.au}`;
    if (!st.showHT) {
      out.innerHTML = `<div class="table-wrap"><table class="grid mat"><thead><tr><th>${t('material')}</th><th class="num"><button class="th-sort" data-act="sort">${t('dc')}${sortIc}</button><small>${unit}</small></th></tr></thead>
        <tbody>${rows.map(r => `<tr><td class="c-matl" data-label="${t('material')}">${esc(r.label)}</td><td class="num big" data-label="e(50), ${unit}"><span class="dbar" style="--w:${barW(r.e)}%"></span><b>${fmt(r.e * conv)}</b></td></tr>`).join('')}</tbody></table></div>`;
      return;
    }
    out.innerHTML = `<div class="loading">${t('loading')}</div>`;
    let data; try { data = await getNuc(myNuc); } catch (e) { out.innerHTML = `<div class="empty err">${t('loadFail')}: ${esc(e.message)}</div>`; return; }
    if (S.page !== 'mat' || S.mat.nuc !== myNuc) return;
    const sexes = st.sex === 'both' ? ['m', 'f'] : [st.sex];
    const hv = (rec, o, s) => { const m = rec.dose[o], f = rec.dose[30 + o]; return (s === 'm' ? m : s === 'f' ? f : (m + f) / 2) * conv; };
    const sexL = s => ({ m: t('male'), f: t('female'), avg: t('avg') }[s]);
    rows.forEach(r => { r.rec = O.recordOf(data, r.m.src, r.m.idx, r.amad); });
    let html;
    if (!st.tr) {
      html = `<table class="grid mat wide"><thead><tr><th class="stick">${t('material')}</th><th class="num">e(50)<small>${unit}</small></th>${sexes.length > 1 ? `<th>${t('sex')}</th>` : ''}
        ${O.ORGANS.map(o => `<th class="num organ" title="${esc(o.en)}">${esc(L(o))}<small>h<sub>T</sub></small></th>`).join('')}</tr></thead><tbody>
        ${rows.map(r => sexes.map((s, k) => `<tr class="${k === sexes.length - 1 ? 'grp-end' : ''}">${k === 0 ? `<td class="stick c-matl" rowspan="${sexes.length}">${esc(r.label)}</td><td class="num big" rowspan="${sexes.length}"><b>${fmt(r.e * conv)}</b></td>` : ''}
          ${sexes.length > 1 ? `<td class="sex">${sexL(s)}</td>` : ''}${O.ORGANS.map(o => `<td class="num">${fmtP(hv(r.rec, o.i, s))}</td>`).join('')}</tr>`).join('')).join('')}</tbody></table>`;
    } else {
      html = `<table class="grid mat wide tr"><thead><tr><th class="stick">${t('dose')}, ${unit}</th>${rows.map(r => `<th class="num mcol" colspan="${sexes.length}" title="${esc(r.label)}">${esc(r.label)}</th>`).join('')}</tr>
        ${sexes.length > 1 ? `<tr><th class="stick"></th>${rows.map(() => sexes.map(s => `<th class="num sex">${sexL(s)}</th>`).join('')).join('')}</tr>` : ''}</thead><tbody>
        <tr class="eff"><th class="stick">e(50)</th>${rows.map(r => `<td class="num big" colspan="${sexes.length}"><b>${fmt(r.e * conv)}</b></td>`).join('')}</tr>
        ${O.ORGANS.map(o => `<tr><th class="stick organ" title="${esc(o.en)}">h<sub>T</sub> ${esc(L(o))}</th>${rows.map(r => sexes.map(s => `<td class="num">${fmtP(hv(r.rec, o.i, s))}</td>`).join('')).join('')}</tr>`).join('')}</tbody></table>`;
    }
    out.innerHTML = `<div class="table-wrap scroll-x">${html}</div><p class="note">${t('sex')}: ${esc(sexes.map(sexL).join(', '))} · h<sub>T</sub>(50) ${unit} · ${t('na')} = 0</p>`;
  }
  async function matTable(full) {
    const st = S.mat, rows = matRows(), conv = O.ACT_UNITS[st.au] / O.DOSE_UNITS[st.du], f = full ? (x => x) : fmt, unit = `${st.du}/${st.au}`;
    if (!st.showHT) return [[t('material'), `e(50), ${unit}`]].concat(rows.map(r => [r.label, f(r.e * conv)]));
    const data = await getNuc(st.nuc); const sexes = st.sex === 'both' ? ['m', 'f'] : [st.sex];
    const out = [[t('material'), `e(50), ${unit}`, t('sex')].concat(O.ORGANS.map(o => `hT ${o.en}, ${unit}`))];
    rows.forEach(r => { const rec = O.recordOf(data, r.m.src, r.m.idx, r.amad); sexes.forEach(s => out.push([r.label, f(r.e * conv), s].concat(O.ORGANS.map(o => { const m = rec.dose[o.i], fe = rec.dose[30 + o.i]; return f((s === 'm' ? m : s === 'f' ? fe : (m + fe) / 2) * conv); })))); });
    return out;
  }

  /* ================================================================== page: Dose per content & bioassay (DPUM) */
  function setDpumNuc(id, noHist) {
    const n = S.byId[id]; if (!n) return; const d = S.dpum;
    const keepRoute = routesOf(n).includes(d.route) ? d.route : defaultExposure(n).route;
    const old = d.nuc === id ? findMat(n, keepRoute, d.mk) : null;
    let m = old;
    if (!m && keepRoute === 'inh') { const prevType = (/^\(([A-Z])\)/.exec((findMat(S.byId[d.nuc] || n, d.route, d.mk) || {}).name || '') || [])[1]; m = n.mats.inh.find(x => prevType && x.name.startsWith('(' + prevType + ')')) || findMat(n, 'inh', defaultExposure(n).mk); }
    if (!m) m = n.mats[keepRoute][0];
    Object.assign(d, { nuc: id, route: keepRoute, mk: matKey(m), meas: null }); if (!noHist) pushHist(id);
    if (S.page === 'dpum') renderDpum($('#view')); syncHash();
  }
  function dpumSeries(data) {
    const d = S.dpum, n = S.byId[d.nuc], m = findMat(n, d.route, d.mk);
    const rec = O.recordOf(data, m.src, m.idx, m.aerosol ? d.amad : null); if (!rec) return null;
    const e = rec.dose[60];
    const blocks = rec.content; if (!blocks.length) return { m, rec, e, cols: [], blk: null };
    const blk = blocks.find(b => b.measured === d.meas) || blocks[blocks.length - 1];
    const cA = O.ACT_UNITS[d.cu], iA = O.ACT_UNITS[d.iu], dS = O.DOSE_UNITS[d.du];
    const DSI = d.D * 1e-3;
    const f = d.fn === 'z' ? (x => e / x * cA / dS) : d.fn === 'c' ? (x => DSI * x / e / cA) : (x => x * iA / cA);
    const cols = O.SRC_ORDER.filter(b => blk.series[b]).map(b => {
      const arr = blk.series[b], vals = new Float64Array(O.T.length);
      for (let i = 0; i < O.T.length; i++) { const x = i < arr.length ? arr[i] : 0; vals[i] = x > 0 ? f(x) : NaN; }
      return { bit: b, arr, vals };
    });
    return { m, rec, e, blk, blocks, cols };
  }
  function renderDpum(v) {
    const d = S.dpum, n = S.byId[d.nuc];
    if (!S.hist.list.length) pushHist(d.nuc);
    const m = findMat(n, d.route, d.mk);
    const rOpts = routesOf(n).map(x => ({ v: x, l: routeName(x) }));
    const mOpts = n.mats[d.route].map(x => ({ v: matKey(x), l: O.materialLabel(x) }));
    const aOpts = O.AMAD.map((a, k) => ({ v: k, l: String(a) + (a < 0.3 ? ' (AMTD)' : '') }));
    const fnSeg = [['z', 'fnZ'], ['c', 'fnC'], ['m', 'fnM']].map(([k, l]) => `<label><input type="radio" name="fn" value="${k}"${d.fn === k ? ' checked' : ''}><span><span class="long">${t(l)}</span><span class="short">${t(l + 's')}</span></span></label>`).join('');
    const cbtn = (o, ic, title, on) => `<button type="button" class="ibtn tgl${on ? ' on' : ''}" data-ch="${o}" title="${esc(title)}" aria-label="${esc(title)}" aria-pressed="${!!on}">${icon(ic)}${o === 'xLog' ? '<i>X</i>' : o === 'yLog' ? '<i>Y</i>' : o === 'hGrid' ? '<i>—</i>' : o === 'vGrid' ? '<i>|</i>' : ''}</button>`;
    const co = S.chartOpt;
    if (S.chart) { S.chart.destroy(); S.chart = null; }
    v.innerHTML = `<div class="page dpum">
      <div class="page-head"><div><p class="eyebrow">ICRP OIR</p><h1>${t('tabDpum')}</h1></div>
        <button class="btn ghost" data-help="dpum">${icon('help')}<span>${t('help')}</span></button></div>
      <section class="card params" aria-label="${t('intakePar')}">
        <div class="p-nuc"><span class="flabel">${t('nuclide')}</span>${nucButton(d.nuc, { hist: true })}</div>
        <label class="p-route"><span class="flabel">${t('route')}</span>${selectHTML(rOpts, d.route, 'data-p="route"')}</label>
        <label class="p-mat"><span class="flabel">${t('material')}</span>${selectHTML(mOpts, d.mk, 'data-p="mk"')}</label>
        <label class="p-amad"><span class="flabel">${t('amad')}</span>${m.aerosol ? selectHTML(aOpts, d.amad, 'data-p="amad"') : '<select disabled><option>–</option></select>'}</label>
        <label class="p-meas" id="measWrap" hidden><span class="flabel">${t('measured')}</span><select data-p="meas"></select></label>
      </section>
      <section class="card fnbar">
        <div class="seg fn" role="radiogroup" aria-label="${t('displayed')}">${fnSeg}</div>
        <div class="fn-extra">
          ${d.fn === 'c' ? `<label class="inline">${t('specDose')} <input type="number" class="dose-in" data-p="D" min="0.0001" step="0.1" value="${d.D}"> mSv</label>` : ''}
          <span class="inline">${t('dose')} ${selectHTML(unitOpts(O.DOSE_UNITS), d.du, 'data-p="du"')}</span>
          <span class="inline">${t('contentAct')} ${selectHTML(unitOpts(O.ACT_UNITS), d.cu, 'data-p="cu"')}</span>
          <span class="inline">${t('intakeAct')} ${selectHTML(unitOpts(O.ACT_UNITS), d.iu, 'data-p="iu"')}</span>
          <span class="inline">${t('time')} ${selectHTML([{ v: 'd', l: t('days') }, { v: 'h', l: t('hours') }, { v: 'y', l: t('years') }], d.tu, 'data-p="tu"')}</span>
          <label class="switch"><input type="checkbox" data-p="intDays"${d.intDays ? ' checked' : ''}><span>${t('intDays')}</span></label>
        </div>
      </section>
      <div class="dpum-main">
        <section class="card chart-card">
          <div class="chart-tools" role="toolbar">
            ${cbtn('auto', 'fit', t('chAuto'))}${cbtn('xLog', 'line', t('chXlog'), co.xLog)}${cbtn('yLog', 'line', t('chYlog'), co.yLog)}
            ${cbtn('hGrid', 'grid', t('chHgrid'), co.hGrid)}${cbtn('vGrid', 'grid', t('chVgrid'), co.vGrid)}${cbtn('legend', 'legend', t('chLegend'), co.legend !== 'off')}${cbtn('lines', 'line', t('chLines'), co.lines)}
            <span class="sp"></span>${cbtn('png', 'img', t('chPng'))}${cbtn('svg', 'dl', t('chSvg'))}${cbtn('copyimg', 'copy', t('chCopy'))}${cbtn('full', 'full', t('chFull'))}
          </div>
          <div id="chart" class="chart-host"></div>
          <p class="hint">${esc(touchUI ? t('chHintTouch') : t('chHint'))}</p>
        </section>
        <section class="card table-card">
          <h2 class="tcap" id="tcap"></h2>
          <div class="t-tools"><label class="inline">${t('jumpTime')} <input type="number" id="jump" min="0" step="any" inputmode="decimal" placeholder="${d.tu === 'h' ? t('hours') : d.tu === 'y' ? t('years') : t('days')}"></label>
            <span class="sp"></span><button class="btn" data-act="copy">${icon('copy')}<span>${t('copy')}</span></button><button class="btn" data-act="csv">${icon('dl')}<span>${t('csv')}</span></button></div>
          <div class="table-wrap tscroll" id="tbox"><div class="loading">${t('loading')}</div></div>
          <p class="note" id="tnote"></p>
        </section>
      </div>
      <section class="card calc" id="calc"></section>
    </div>`;
    S.chart = new Chart($('#chart', v), {
      state: co, labels: { empty: t('noData'), x: t('time'), y: '' },
      fmtX: x => `${+x.toPrecision(6)} ${d.tu === 'h' ? t('hours') : d.tu === 'y' ? t('years') : t('days')}`, fmtY: y => fmt(y),
      onPoint: p => highlightRow(v, p.index), onState: (o, vis) => { if (vis) { const all = (S._dp && S._dp.cols.map(c => c.bit)) || []; d.hide = all.filter(b => !vis.includes('b' + b)); persist(); drawDpumTable(v); } }
    });
    bindDpum(v);
    loadDpum(v);
  }
  async function loadDpum(v) {
    const d = S.dpum, id = d.nuc; let data;
    try { data = await getNuc(id); } catch (e) { $('#tbox', v).innerHTML = `<div class="empty err">${t('loadFail')}: ${esc(e.message)}</div>`; return; }
    if (S.page !== 'dpum' || S.dpum.nuc !== id || !document.contains($('#tbox', v))) return;
    S._data = data; updateDpum(v);
  }
  function updateDpum(v, keepView) {
    const d = S.dpum, n = S.byId[d.nuc], dp = dpumSeries(S._data); S._dp = dp; if (!dp) return;
    // measured selector
    const mw = $('#measWrap', v);
    if (dp.blocks && dp.blocks.length > 1) {
      mw.hidden = false; $('select', mw).innerHTML = dp.blocks.map(b => `<option value="${b.measured}"${b === dp.blk ? ' selected' : ''}>${b.measured}${b.measured === n.id ? '' : ' (progeny)'}</option>`).join('');
    } else mw.hidden = true;
    const tu = d.tu, xs = Float64Array.from(O.T, x => x / O.TIME_UNITS[tu]);
    const sub = dp.blk && dp.blk.measured !== n.id ? `(${dp.blk.measured})` : '';
    const keep = O.T.map((x, i) => !d.intDays || Math.abs(x - Math.round(x)) < 1e-9);
    const series = dp.cols.map(c => ({
      key: 'b' + c.bit, name: L(O.SRC[c.bit]), sub, color: srcColor(c.bit), marker: SRC_STYLE[c.bit][1], visible: !d.hide.includes(c.bit),
      x: xs.filter((_, i) => keep[i]), y: c.vals.filter((_, i) => keep[i])
    }));
    const unitY = d.fn === 'z' ? `${d.du}/${d.cu}` : d.fn === 'c' ? d.cu : `${d.cu}/${d.iu}`;
    const yl = { z: 'yZ', c: 'yC', m: 'yM' }[d.fn];
    const tl = tu === 'h' ? t('hours') : tu === 'y' ? t('years') : t('days');
    const title = `${n.id} · ${routeName(d.route, true)} · ${O.materialLabel(dp.m)}${dp.m.aerosol ? ', ' + O.AMAD[d.amad] + ' µm' : ''}`;
    S.chart.labels.y = t(yl);
    S.chart.setData(series, { xLabel: `${t('time')}, ${tl}`, yLabel: `${t(yl)}, ${unitY}`, title, keepView });
    drawDpumTable(v); drawCalc(v);
  }
  function drawDpumTable(v) {
    const d = S.dpum, dp = S._dp, n = S.byId[d.nuc]; if (!dp) return;
    const cap = { z: 'capZ', c: 'capC', m: 'capM' }[d.fn];
    const unitY = d.fn === 'z' ? `${d.du}/${d.cu}` : d.fn === 'c' ? d.cu : `${d.cu}/${d.iu}`;
    $('#tcap', v).innerHTML = `${esc(t(cap))}${d.fn === 'c' ? ` (${d.D} mSv)` : ''}, <span class="u">${esc(unitY)}</span><small>e(50) = ${fmt(dp.e)} Sv/Bq</small>`;
    const cols = dp.cols.filter(c => !d.hide.includes(c.bit));
    const sub = dp.blk && dp.blk.measured !== n.id ? `<em>(${dp.blk.measured})</em>` : '';
    const tl = d.tu === 'h' ? t('hours') : d.tu === 'y' ? t('years') : t('days');
    let rows = '';
    for (let i = 0; i < O.T.length; i++) {
      if (d.intDays && Math.abs(O.T[i] - Math.round(O.T[i])) > 1e-9) continue;
      rows += `<tr data-i="${i}"><th class="stick">${O.fmtTime(O.T[i], d.tu)}</th>${cols.map(c => `<td class="num">${isFinite(c.vals[i]) ? fmt(c.vals[i]) : '<span class="muted">–</span>'}</td>`).join('')}</tr>`;
    }
    const chips = dp.cols.map(c => `<button type="button" class="chip sm${d.hide.includes(c.bit) ? '' : ' on'}" data-col="${c.bit}" aria-pressed="${!d.hide.includes(c.bit)}"><span class="leg-mark">${Chart.markerSVG(SRC_STYLE[c.bit][1], srcColor(c.bit), 12)}</span>${esc(L(O.SRC[c.bit]))}</button>`).join('');
    const tbox = $('#tbox', v), st = tbox.scrollTop;
    tbox.innerHTML = dp.cols.length ? `<table class="grid dp"><thead><tr><th class="stick">${t('time')}<small>${tl}</small></th>${cols.map(c => `<th class="num" title="${esc(O.SRC[c.bit].hint)}">${esc(L(O.SRC[c.bit]))}${sub}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>` : `<div class="empty">${t('noData')}</div>`;
    tbox.scrollTop = st;
    $('#tnote', v).innerHTML = `<span class="colpick"><span class="flabel">${t('columns')}</span>${chips}</span><br>${esc(t('keyTermNote'))} <button class="lnk" data-help="keyterms#b_predcontent">Key Terms</button> ${esc(t('notAllNote'))}${sub ? '<br>' + esc(t('progenyNote')) : ''}`;
    if (S._hl != null) highlightRow(v, S._hl, true);
  }
  function highlightRow(v, i, noScroll) {
    S._hl = i; const tbox = $('#tbox', v); $$('tr.hl', tbox).forEach(r => r.classList.remove('hl'));
    const tr = $(`tr[data-i="${i}"]`, tbox); if (tr) { tr.classList.add('hl'); if (!noScroll) tbox.scrollTo({ top: tr.offsetTop - tbox.clientHeight / 2, behavior: 'smooth' }); }
    S.chart && S.chart.setHighlightX(O.T[i] / O.TIME_UNITS[S.dpum.tu]);
  }
  function bindDpum(v) {
    const d = S.dpum;
    v.onchange = e => {
      const el = e.target, p = el.dataset.p;
      if (el.name === 'fn') { d.fn = el.value; persist(); renderDpum(v); return; }
      if (!p) { if (el.closest('#calc')) calcInput(v, el); return; }
      if (p === 'route') { d.route = el.value; d.mk = matKey(findMat(S.byId[d.nuc], d.route)); persist(); renderDpum(v); return; }
      if (p === 'mk') { d.mk = el.value; persist(); renderDpum(v); return; }
      if (p === 'amad') d.amad = +el.value;
      else if (p === 'meas') d.meas = el.value;
      else if (p === 'intDays') d.intDays = el.checked;
      else if (p === 'D') { const x = parseFloat(el.value); if (x > 0) d.D = x; }
      else d[p] = el.value;
      persist(); syncHash();
      if (p === 'tu') { renderDpum(v); return; }
      updateDpum(v, p === 'meas' || p === 'intDays');
    };
    v.oninput = e => { if (e.target.closest('#calc')) calcInput(v, e.target); };
    v.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.help) { const [p, a] = b.dataset.help.split('#'); openHelp(p, a); return; }
      if (b.dataset.col !== undefined) { const bit = +b.dataset.col; d.hide = d.hide.includes(bit) ? d.hide.filter(x => x !== bit) : d.hide.concat(bit); S.chart.setVisible('b' + bit, !d.hide.includes(bit)); persist(); drawDpumTable(v); return; }
      const ch = b.dataset.ch, co = S.chartOpt;
      if (ch) {
        if (ch === 'auto') S.chart.autoscale();
        else if (ch === 'xLog' || ch === 'yLog' || ch === 'lines') { co[ch] = !co[ch]; S.chart.setOpt({ [ch]: co[ch] }); }
        else if (ch === 'hGrid' || ch === 'vGrid') { co[ch] = (co[ch] + 1) % 3; S.chart.setOpt({ [ch]: co[ch] }); }
        else if (ch === 'legend') { co.legend = { side: 'over', over: 'off', off: 'side' }[co.legend]; S.chart.setOpt({ legend: co.legend }); }
        else if (ch === 'png') { download(`OIR_${d.nuc}_${d.fn}_${stamp()}.png`, await S.chart.toPNGBlob(2)); }
        else if (ch === 'svg') { download(`OIR_${d.nuc}_${d.fn}_${stamp()}.svg`, S.chart.toSVG(), 'image/svg+xml'); }
        else if (ch === 'copyimg') {
          try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': S.chart.toPNGBlob(2) })]); toast(t('copied')); }
          catch (er) { toast(t('copyFail'), 'err'); }
        }
        else if (ch === 'full') { const card = b.closest('.chart-card'); card.classList.toggle('is-full'); $('#chart', v).classList.toggle('is-full', card.classList.contains('is-full')); document.body.classList.toggle('noscroll', card.classList.contains('is-full')); }
        if (['xLog', 'yLog', 'lines', 'hGrid', 'vGrid', 'legend'].includes(ch)) { b.classList.toggle('on', ch === 'legend' ? co.legend !== 'off' : !!co[ch]); b.setAttribute('aria-pressed', b.classList.contains('on')); b.dataset.state = co[ch]; persist(); }
        return;
      }
      const a = b.dataset.act;
      if (a === 'pick') { const id = await openNucDialog({ current: d.nuc }); if (id) setDpumNuc(id); }
      if (a === 'hist-back' || a === 'hist-fwd') { const id = histStep(a === 'hist-back' ? -1 : 1); if (id) { setDpumNucNoHist(id); } }
      if (a === 'copy') copyText(toTSV(dpumTable(false)));
      if (a === 'csv') download(`OIR_${d.nuc}_${d.fn}_${stamp()}.csv`, toCSV(dpumTable(true)), 'text/csv');
    };
    $('#tbox', v).addEventListener('click', e => { const tr = e.target.closest('tbody tr'); if (tr) highlightRow(v, +tr.dataset.i, true); });
    const jump = $('#jump', v);
    jump.addEventListener('change', () => {
      const x = parseFloat(jump.value) * O.TIME_UNITS[d.tu]; if (!(x >= 0)) return; let best = 0, bd = Infinity;
      O.T.forEach((tt, i) => { if (d.intDays && Math.abs(tt - Math.round(tt)) > 1e-9) return; const dd = Math.abs(Math.log((tt || 1e-4)) - Math.log(x || 1e-4)); if (dd < bd) { bd = dd; best = i; } });
      highlightRow(v, best);
    });
    document.onkeydown = e => { if (e.key === 'Escape') { const c = $('.chart-card.is-full', v); if (c) { c.classList.remove('is-full'); $('#chart', v).classList.remove('is-full'); document.body.classList.remove('noscroll'); } } };
  }
  function setDpumNucNoHist(id) { setDpumNuc(id, true); }
  function dpumTable(full) {
    const d = S.dpum, dp = S._dp; if (!dp) return [];
    const cols = dp.cols.filter(c => !d.hide.includes(c.bit)), sub = dp.blk && dp.blk.measured !== d.nuc ? ` (${dp.blk.measured})` : '';
    const unitY = d.fn === 'z' ? `${d.du}/${d.cu}` : d.fn === 'c' ? d.cu : `${d.cu}/${d.iu}`;
    const tl = d.tu === 'h' ? 'hours' : d.tu === 'y' ? 'years' : 'days';
    const out = [[`# ${d.nuc}; ${routeName(d.route, true)}; ${O.materialLabel(dp.m)}${dp.m.aerosol ? '; ' + O.AMAD[d.amad] + ' um' : ''}; ${t({ z: 'capZ', c: 'capC', m: 'capM' }[d.fn])}${d.fn === 'c' ? ' (' + d.D + ' mSv)' : ''}, ${unitY}`],
    [`Time, ${tl}`].concat(cols.map(c => O.SRC[c.bit].en + sub))];
    O.T.forEach((tt, i) => { if (d.intDays && Math.abs(tt - Math.round(tt)) > 1e-9) return; out.push([O.fmtTime(tt, d.tu)].concat(cols.map(c => isFinite(c.vals[i]) ? (full ? c.vals[i] : fmt(c.vals[i])) : '-'))); });
    return out;
  }

  /* -------- measurement interpretation calculator */
  function interpM(arr, tDays) {
    const T = O.T, val = i => (i < arr.length ? arr[i] : 0);
    if (!(tDays >= 0) || tDays > T[T.length - 1] + 1e-9) return null;
    let lo = 0, hi = T.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (T[mid] <= tDays) lo = mid; else hi = mid; }
    if (Math.abs(T[hi] - tDays) < 1e-9) lo = hi;
    if (Math.abs(T[lo] - tDays) < 1e-9) { const m = val(lo); return m > 0 ? { m, exact: true } : null; }
    const m0 = val(lo), m1 = val(lo + 1); if (!(m0 > 0 && m1 > 0)) return null;
    const f = (tDays - T[lo]) / (T[lo + 1] - T[lo]); return { m: Math.exp(Math.log(m0) + f * (Math.log(m1) - Math.log(m0))), exact: false };
  }
  function drawCalc(v) {
    const d = S.dpum, dp = S._dp, c = d.calc, box = $('#calc', v); if (!dp || !dp.cols.length) { box.hidden = true; return; }
    box.hidden = false;
    if (!dp.cols.some(x => x.bit === c.b)) c.b = dp.cols[0].bit;
    box.innerHTML = `<h2>${icon('calc')} ${t('calcTitle')}</h2><p class="muted">${t('calcDesc')}</p>
      <div class="calc-grid">
        <label><span class="flabel">${t('calcOrgan')}</span>${selectHTML(dp.cols.map(x => ({ v: x.bit, l: L(O.SRC[x.bit]) })), c.b, 'data-c="b"')}</label>
        <label><span class="flabel">${t('calcValue')}</span><span class="join"><input type="text" inputmode="decimal" data-c="v" value="${esc(c.v)}" placeholder="0">${selectHTML(unitOpts(O.ACT_UNITS), c.vu, 'data-c="vu"')}</span></label>
        <label><span class="flabel">${t('calcTime')}</span><span class="join"><input type="text" inputmode="decimal" data-c="tm" value="${esc(c.tm)}" placeholder="0">${selectHTML([{ v: 'd', l: t('days') }, { v: 'h', l: t('hours') }], c.tmu, 'data-c="tmu"')}</span></label>
      </div><div class="calc-out" id="calcOut" aria-live="polite"></div>`;
    calcResult(v);
  }
  function calcInput(v, el) { const k = el.dataset.c; if (!k) return; S.dpum.calc[k] = k === 'b' ? +el.value : el.value; persist(); calcResult(v); }
  function calcResult(v) {
    const d = S.dpum, dp = S._dp, c = d.calc, out = $('#calcOut', v); if (!out || !dp) return;
    const col = dp.cols.find(x => x.bit === c.b); const M = parseFloat(String(c.v).replace(',', '.')); let tm = parseFloat(String(c.tm).replace(',', '.'));
    if (!col || !(M >= 0) || !(tm >= 0)) { out.innerHTML = `<p class="muted">${esc(t('calcValue'))} · ${esc(t('calcTime'))} →</p>`; return; }
    let tD = c.tmu === 'h' ? tm / 24 : tm, note = '';
    if (O.SRC[c.b].excreta) { const r = Math.max(1, Math.round(tD)); if (Math.abs(r - tD) > 1e-9) note = t('calcRounded'); tD = r; }
    const r = interpM(col.arr, tD);
    if (!r) { out.innerHTML = `<p class="warn">${t('calcOut')}</p>`; return; }
    const MBq = M * O.ACT_UNITS[c.vu], IBq = MBq / r.m, E = IBq * dp.e;
    out.innerHTML = `<div class="kpis">
        <div class="kpi"><span>${t('calcIntake')}</span><b>${fmt(IBq / O.ACT_UNITS[d.iu])}</b><em>${d.iu}</em></div>
        <div class="kpi accent"><span>${t('calcDose')}</span><b>${fmt(E / O.DOSE_UNITS[d.du])}</b><em>${d.du}</em></div>
        <div class="kpi"><span>${t('calcM')} (t = ${+tD.toPrecision(6)} d)</span><b>${fmt(r.m)}</b><em>Bq/Bq</em></div>
        <div class="kpi"><span>${t('calcZ')}</span><b>${fmt(dp.e / r.m)}</b><em>Sv/Bq</em></div></div>
      <p class="muted small">E(50) = M × z(t) = M × e(50) / m(t); e(50) = ${fmt(dp.e)} Sv/Bq · ${esc(r.exact ? t('calcExact') : t('calcInterp'))}${note ? ' · ' + esc(note) : ''}${dp.blk.measured !== d.nuc ? ' · ' + esc(t('measured')) + ': ' + dp.blk.measured : ''}</p>`;
  }

  /* ================================================================== page: Radon */
  function radonData() { if (S.M.radon) return { data: S.M.radon, local: false }; const r = LS.get('radonLocal', null); return r ? { data: r, local: true } : null; }
  function renderRadon(v) {
    const st = S.radon, R = radonData();
    const types = t('radonTypes');
    v.innerHTML = `<div class="page">
      <div class="page-head"><div><p class="eyebrow">ICRP OIR Part 3</p><h1>${t('tabRadon')}</h1></div><button class="btn ghost" data-help="radon">${icon('help')}<span>${t('help')}</span></button></div>
      <section class="card"><div class="radio-list" role="radiogroup">${types.map((l, i) => `<label class="radio-row${i === st.type ? ' on' : ''}"><input type="radio" name="rt" value="${i}"${i === st.type ? ' checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div></section>
      <div id="radonOut"></div></div>`;
    const out = $('#radonOut', v);
    if (!R) {
      out.innerHTML = `<section class="card notice">${icon('info')}<div><p><b>${t('radonMissing')}</b></p><p class="muted">${t('radonMissingDesc')}</p>
        <label class="btn primary">${icon('file')}<span>${t('radonLoad')}</span><input type="file" accept=".txt,text/plain" id="radonFile" hidden></label></div></section>
        <p class="note">${esc(t('radonConvGas'))}<br>${esc(t('radonConvProg'))}</p>`;
    } else {
      const key = O.RADON_TYPES[st.type], D = R.data[key], gas = st.type === 0;
      const rowsL = gas ? ['Ingestion Rn-222 (radon)', 'Inhalation Rn-222 (radon)', 'Inhalation Rn-220 (thoron)'] : [t('unattached'), t('attached'), t('totalR')];
      const effAt = r => gas ? D.eff[r] : (r === 2 ? D.eff[0] : NaN);
      const K = 2600 * 3.858e-3 / 24;
      const orgs = O.ORGANS.slice(0, 29);
      let html = `<div class="table-wrap scroll-x"><table class="grid wide"><thead><tr><th class="stick"></th><th class="num">${gas ? t('radonEffGas') : t('radonEffProg')}</th><th class="num">${gas ? t('radonPerExp') : t('radonWLM')}</th>
        ${st.showHT ? `<th>${t('sex')}</th>${orgs.map(o => `<th class="num organ">${esc(L(o))}</th>`).join('')}` : ''}</tr></thead><tbody>`;
      rowsL.forEach((lab, r) => {
        const e = effAt(r), conv = gas ? (r === 0 ? NaN : e * K) : e * 3.54;
        const sx = st.showHT ? ['male', 'female'] : [null];
        sx.forEach((s, k) => {
          html += `<tr class="${k === sx.length - 1 ? 'grp-end' : ''}">${k === 0 ? `<th class="stick" rowspan="${sx.length}">${esc(lab)}</th><td class="num big" rowspan="${sx.length}"><b>${isFinite(e) ? fmt(e) : '–'}</b></td><td class="num" rowspan="${sx.length}">${isFinite(conv) ? fmt(conv) : '–'}</td>` : ''}
            ${s ? `<td class="sex">${t(s)}</td>${orgs.map(o => `<td class="num">${fmtP(D[s][r][o.i])}</td>`).join('')}` : ''}</tr>`;
        });
      });
      html += `</tbody></table></div>`;
      out.innerHTML = `<section class="card"><div class="t-tools"><label class="switch"><input type="checkbox" id="rHT"${st.showHT ? ' checked' : ''}><span>${t('showHT')}</span></label><span class="sp"></span>
        <button class="btn" data-act="copy">${icon('copy')}<span>${t('copy')}</span></button><button class="btn" data-act="csv">${icon('dl')}<span>${t('csv')}</span></button></div>
        ${html}<p class="note">${esc(gas ? t('radonConvGas') : t('radonConvProg'))}${R.local ? '<br>' + esc(t('radonLocal')) + ` <button class="lnk" data-act="forget">${t('radonForget')}</button>` : ''}</p></section>`;
      S._radonTable = () => {
        const head = ['', gas ? 'e(50), Sv/Bq' : 'E, mSv per mJ h m-3', gas ? 'Sv per Bq h m-3' : 'mSv/WLM'].concat(st.showHT ? ['Sex'].concat(orgs.map(o => o.en)) : []);
        const out2 = [[types[st.type]], head];
        rowsL.forEach((lab, r) => { const e = effAt(r), cv = gas ? (r === 0 ? NaN : e * K) : e * 3.54; (st.showHT ? ['male', 'female'] : [null]).forEach(s => out2.push([lab, isFinite(e) ? fmt(e) : '-', isFinite(cv) ? fmt(cv) : '-'].concat(s ? [s].concat(orgs.map(o => fmtP(D[s][r][o.i]))) : []))); });
        return out2;
      };
    }
    v.onchange = e => {
      if (e.target.name === 'rt') { st.type = +e.target.value; persist(); renderRadon(v); syncHash(); }
      if (e.target.id === 'rHT') { st.showHT = e.target.checked; persist(); renderRadon(v); }
      if (e.target.id === 'radonFile') {
        const f = e.target.files[0]; if (!f) return; const rd = new FileReader();
        rd.onload = () => { try { LS.set('radonLocal', O.parseRadon(rd.result)); renderRadon(v); } catch (er) { toast(t('loadFail') + ': ' + er.message, 'err'); } };
        rd.readAsText(f);
      }
    };
    v.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.help) { openHelp(b.dataset.help); return; }
      if (b.dataset.act === 'copy') copyText(toTSV(S._radonTable()));
      if (b.dataset.act === 'csv') download(`OIR_radon_${O.RADON_TYPES[st.type]}_${stamp()}.csv`, toCSV(S._radonTable()), 'text/csv');
      if (b.dataset.act === 'forget') { LS.del('radonLocal'); renderRadon(v); }
    };
  }

  /* ================================================================== help */
  function guideHTML() {
    if (S.settings.lang === 'ko') return `
      <h3>이 앱은</h3><p>ICRP 직업적 방사성핵종 섭취(OIR) 시리즈(Publication 134·137·141) 전자부록의 <b>OIR Data Viewer</b>(Windows, v4.01.04.19)를 웹으로 옮긴 것입니다. 원본과 같은 데이터 파일(.ird)을 그대로 읽어 계산하며, 데이터는 AES-256-GCM으로 암호화되어 비밀번호가 있어야만 브라우저 안에서 복호화됩니다.</p>
      <h3>화면 구성</h3><ul>
      <li><b>핵종별 선량</b> (원본: Dose per Intake › Radionuclides): 여러 핵종의 e(50)을 한 표에서 비교하고, 섭취량을 넣으면 예탁유효선량 합계와 기여율을 계산합니다. 행 추가·이동·삭제, 일괄 설정, 복사(엑셀 붙여넣기), CSV, 목록 저장/불러오기를 지원합니다.</li>
      <li><b>물질별 선량</b> (원본: Materials): 한 핵종의 경구·흡입 물질과 입자 크기(AMTD/AMAD)를 골라 e(50)을 비교합니다. “장기별 등가선량”을 켜면 30개 조직의 h<sub>T</sub>(50)을 남/여/평균으로 보여 주며, 행/열 전환으로 모바일에서도 읽기 쉽게 볼 수 있습니다.</li>
      <li><b>함량당 선량·생체분석</b> (원본: Dose per Content &amp; Reference Bioassay Functions): z(t), 지정 선량에 해당하는 함량, m(t)을 표와 그래프로 보여 줍니다. 표의 행을 누르면 그래프에 해당 시점이 표시되고, 그래프의 점을 누르면 표의 행으로 이동합니다. 아래 <b>측정값 해석 계산기</b>로 측정값과 경과시간에서 섭취량과 E(50)을 바로 추정할 수 있습니다.</li>
      <li><b>라돈</b>: 라돈·토론 가스와 자손 피폭에 대한 선량(원본과 같이 RadonData.txt 필요).</li></ul>
      <h3>그래프 조작</h3><p>마우스: 드래그로 영역 확대, 우클릭 또는 Shift+드래그로 이동, Ctrl+휠로 확대/축소, 더블클릭으로 원래대로. 터치: 두 손가락으로 확대/축소, 가로로 끌어 이동, 탭으로 값 보기, 두 번 탭으로 원래대로. 도구 모음에서 축(로그/선형), 격자(없음/주/주+보조), 범례(아래/그래프 위/숨김), 선 표시, PNG·SVG 저장, 이미지 복사, 전체 화면을 바꿀 수 있습니다.</p>
      <h3>편의 기능</h3><ul><li>상단 검색(단축키 <kbd>/</kbd>)으로 핵종을 바로 찾습니다. 현재 화면에 맞게 열리거나(물질별·생체분석) 목록에 추가됩니다(핵종별).</li>
      <li>주소(URL)에 현재 선택이 저장되어 즐겨찾기·공유가 가능합니다. 화면 상태와 단위는 이 기기에 저장됩니다.</li>
      <li>설정에서 언어, 밝기 테마, 글자 크기, 유효숫자(2–4), 숫자 표기(3.2E-9 / 3.2×10⁻⁹)를 바꿀 수 있습니다.</li>
      <li>홈 화면에 추가하면 앱처럼 실행되고, 한 번 연 데이터는 오프라인에서도 열립니다.</li></ul>
      <h3>해석 시 유의</h3><p class="muted">값은 ICRP 기준 작업자(Reference Worker)에 대한 것입니다. 계산기의 보간은 표 격자점 사이의 지수(로그-선형) 보간이며, 배설물은 24시간 시료이므로 정수 일로 처리합니다. 공식 평가에는 원 출판물의 값과 절차를 확인하십시오.</p>`;
    return `
      <h3>About this app</h3><p>A web port of the <b>OIR Data Viewer</b> (Windows, v4.01.04.19) accompanying ICRP Publications 134, 137 and 141. It reads the original .ird data files; the data are encrypted with AES-256-GCM and decrypted in your browser only after the password is entered.</p>
      <h3>Pages</h3><ul>
      <li><b>Radionuclides</b>: e(50) for many nuclides in one table; enter intakes to get committed doses, the total and each nuclide’s share. Add/move/remove rows, set conditions for all rows, copy (Excel-ready), CSV, save/load lists.</li>
      <li><b>Materials</b>: compare e(50) for the ingested/inhaled materials and particle sizes of one nuclide; switch on organ equivalent doses hT(50) (male/female/averaged) and transpose for narrow screens.</li>
      <li><b>Bioassay</b>: z(t), content for a specified dose and m(t) as table and chart, linked both ways. The <b>measurement interpretation</b> calculator estimates intake and E(50) from one measurement.</li>
      <li><b>Radon</b>: radon/thoron gas and progeny doses (needs RadonData.txt, as the original).</li></ul>
      <h3>Chart</h3><p>Mouse: drag to zoom, right/Shift-drag to pan, Ctrl+wheel to zoom, double-click to reset. Touch: pinch to zoom, drag sideways to pan, tap for values, double-tap to reset. The toolbar toggles axes, grids, legend, lines, PNG/SVG export, image copy and full screen.</p>
      <h3>Conveniences</h3><ul><li>Quick search (<kbd>/</kbd>), deep links in the URL, state and units remembered on this device, language/theme/text size/significant digits, installable and offline-capable.</li></ul>
      <h3>Caveat</h3><p class="muted">Values refer to the ICRP Reference Worker. The calculator interpolates exponentially between grid points; excreta use integer days (24-h samples). Check the publications for formal assessments.</p>`;
  }
  function openHelp(page = 'guide', anchor) {
    const H = (S.M && S.M.help) || null;
    const tabs = [['guide', t('helpGuide')], ['keyterms', t('helpKeyTerms')], ['pages', t('helpPages')], ['about', t('helpAbout')], ['idc', t('helpIdc')], ['licence', t('helpLic')]];
    let cur = ['dpum', 'radon', 'dpui_rad', 'dpui_mat', 'addrn', 'interface'].includes(page) ? 'pages' : page;
    const pageSec = (S.page === 'dpum' ? ['dpum'] : S.page === 'radon' ? ['radon'] : S.page === 'mat' ? ['dpui_mat'] : ['dpui_rad', 'addrn']).concat(['interface', 'dpui_rad', 'dpui_mat', 'dpum', 'radon']).filter((x, i, a) => a.indexOf(x) === i);
    const body = k => {
      if (k === 'guide') return guideHTML();
      if (!H) return `<p class="muted">${t('helpNone')}</p>`;
      if (k === 'pages') return pageSec.filter(x => H[x]).map(x => `<section class="hsec" id="h-${x}">${H[x]}</section>`).join('<hr>');
      return H[k] || `<p class="muted">${t('helpNone')}</p>`;
    };
    const d = openDialog(`<div class="dlg-head"><h2>${icon('help')} ${t('help')}</h2><button class="ibtn" data-close>${icon('x')}</button></div>
      <nav class="help-tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-h="${k}" class="${k === cur ? 'on' : ''}" aria-selected="${k === cur}">${esc(l)}</button>`).join('')}</nav>
      <article class="help-body" lang="${cur === 'guide' ? S.settings.lang : 'en'}"></article>`, { cls: 'helpdlg' });
    const art = $('.help-body', d);
    const show = (k, a) => {
      cur = k; $$('.help-tabs button', d).forEach(b => { b.classList.toggle('on', b.dataset.h === k); b.setAttribute('aria-selected', b.dataset.h === k); });
      art.innerHTML = body(k); art.lang = k === 'guide' ? S.settings.lang : 'en'; art.scrollTop = 0;
      if (a) { const el = art.querySelector('#' + CSS.escape(a)) || art.querySelector(`#h-${a}`); if (el) { el.scrollIntoView({ block: 'start' }); el.classList.add('flash'); } }
    };
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-h]'); if (b) { show(b.dataset.h); return; }
      const a = e.target.closest('a[href^="#"]'); if (a) { e.preventDefault(); const id = a.getAttribute('href').slice(1); if (cur !== 'keyterms' && H && H.keyterms && H.keyterms.includes(`id="${id}"`)) show('keyterms', id); else show(cur, id); }
    });
    show(cur, page === 'pages' ? null : (['dpum', 'radon', 'dpui_rad', 'dpui_mat', 'addrn', 'interface'].includes(page) ? page : anchor));
  }

  /* ================================================================== start */
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
  document.addEventListener('DOMContentLoaded', boot);
  window.OIRApp = { S, render };
})();
