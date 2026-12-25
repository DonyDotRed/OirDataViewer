/* OIR Data Viewer (web) — dependency-free canvas chart for bioassay curves.
 * Log/linear axes, box-zoom, pan, wheel/pinch zoom, tooltips, legend with toggles,
 * major/minor grids, PNG/SVG export, clipboard copy, keyboard control.               */
(function (G) {
  'use strict';
  const DPR = () => Math.min(3, G.devicePixelRatio || 1);
  const lg = Math.log10;

  /* ------------------------------------------------------------- SVG recording context */
  class SvgCtx {
    constructor(w, h) {
      this.w = w; this.h = h; this.out = []; this.defs = []; this.stack = []; this.path = ''; this.nclip = 0;
      this.st = { fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '12px sans-serif', textAlign: 'left',
        textBaseline: 'alphabetic', globalAlpha: 1, dash: [], clip: null, tf: '' };
      this.m = document.createElement('canvas').getContext('2d');
      ['fillStyle', 'strokeStyle', 'lineWidth', 'font', 'textAlign', 'textBaseline', 'globalAlpha', 'lineJoin', 'lineCap']
        .forEach(k => Object.defineProperty(this, k, { get: () => this.st[k], set: v => { this.st[k] = v; } }));
    }
    save() { this.stack.push(Object.assign({}, this.st, { dash: this.st.dash.slice() })); }
    restore() { this.st = this.stack.pop() || this.st; }
    translate(x, y) { this.st.tf += ` translate(${r(x)} ${r(y)})`; }
    rotate(a) { this.st.tf += ` rotate(${r(a * 180 / Math.PI)})`; }
    setLineDash(d) { this.st.dash = d.slice(); }
    beginPath() { this.path = ''; }
    moveTo(x, y) { this.path += `M${r(x)} ${r(y)}`; }
    lineTo(x, y) { this.path += `L${r(x)} ${r(y)}`; }
    closePath() { this.path += 'Z'; }
    rect(x, y, w, h) { this.path += `M${r(x)} ${r(y)}h${r(w)}v${r(h)}h${r(-w)}Z`; }
    arc(x, y, rad) { this.path += `M${r(x - rad)} ${r(y)}a${r(rad)} ${r(rad)} 0 1 0 ${r(2 * rad)} 0a${r(rad)} ${r(rad)} 0 1 0 ${r(-2 * rad)} 0`; }
    attrs() {
      let a = '';
      if (this.st.clip) a += ` clip-path="url(#${this.st.clip})"`;
      if (this.st.globalAlpha < 1) a += ` opacity="${this.st.globalAlpha}"`;
      if (this.st.tf) a += ` transform="${this.st.tf.trim()}"`;
      return a;
    }
    fill() { if (this.path) this.out.push(`<path d="${this.path}" fill="${this.st.fillStyle}"${this.attrs()}/>`); }
    stroke() {
      if (!this.path) return;
      const d = this.st.dash.length ? ` stroke-dasharray="${this.st.dash.join(' ')}"` : '';
      this.out.push(`<path d="${this.path}" fill="none" stroke="${this.st.strokeStyle}" stroke-width="${this.st.lineWidth}" stroke-linejoin="round"${d}${this.attrs()}/>`);
    }
    fillRect(x, y, w, h) { const p = this.path; this.path = ''; this.rect(x, y, w, h); this.fill(); this.path = p; }
    strokeRect(x, y, w, h) { const p = this.path; this.path = ''; this.rect(x, y, w, h); this.stroke(); this.path = p; }
    clip() { const id = 'c' + (++this.nclip); this.defs.push(`<clipPath id="${id}"><path d="${this.path}"/></clipPath>`); this.st.clip = id; }
    measureText(t) { this.m.font = this.st.font; return this.m.measureText(t); }
    fillText(t, x, y) {
      const anchor = { left: 'start', start: 'start', center: 'middle', right: 'end', end: 'end' }[this.st.textAlign] || 'start';
      const base = { middle: 'central', top: 'hanging', hanging: 'hanging', bottom: 'text-after-edge' }[this.st.textBaseline] || 'auto';
      this.out.push(`<text x="${r(x)}" y="${r(y)}" fill="${this.st.fillStyle}" text-anchor="${anchor}" dominant-baseline="${base}" style="font:${this.st.font}"${this.attrs()}>${esc(t)}</text>`);
    }
    toString() {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" viewBox="0 0 ${this.w} ${this.h}"><defs>${this.defs.join('')}</defs>${this.out.join('')}</svg>`;
    }
  }
  const r = v => Math.round(v * 100) / 100;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ------------------------------------------------------------- markers */
  function marker(ctx, shape, x, y, s) {
    ctx.beginPath();
    switch (shape) {
      case 'circle': ctx.arc(x, y, s * 0.95, 0, 2 * Math.PI); break;
      case 'triUp': ctx.moveTo(x, y - s * 1.15); ctx.lineTo(x + s * 1.1, y + s * 0.85); ctx.lineTo(x - s * 1.1, y + s * 0.85); ctx.closePath(); break;
      case 'triDown': ctx.moveTo(x, y + s * 1.15); ctx.lineTo(x + s * 1.1, y - s * 0.85); ctx.lineTo(x - s * 1.1, y - s * 0.85); ctx.closePath(); break;
      case 'triLeft': ctx.moveTo(x - s * 1.15, y); ctx.lineTo(x + s * 0.85, y - s * 1.1); ctx.lineTo(x + s * 0.85, y + s * 1.1); ctx.closePath(); break;
      case 'triRight': ctx.moveTo(x + s * 1.15, y); ctx.lineTo(x - s * 0.85, y - s * 1.1); ctx.lineTo(x - s * 0.85, y + s * 1.1); ctx.closePath(); break;
      case 'diamond': ctx.moveTo(x, y - s * 1.25); ctx.lineTo(x + s * 1.05, y); ctx.lineTo(x, y + s * 1.25); ctx.lineTo(x - s * 1.05, y); ctx.closePath(); break;
      case 'star': {
        for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? s * 0.55 : s * 1.3; k ? ctx.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)) : ctx.moveTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); }
        ctx.closePath(); break;
      }
      default: ctx.rect(x - s * 0.85, y - s * 0.85, s * 1.7, s * 1.7);
    }
  }
  function markerSVG(shape, color, size = 14) {
    const c = new SvgCtx(size, size); c.fillStyle = color; marker(c, shape, size / 2, size / 2, size * 0.32); c.fill();
    return c.toString();
  }

  /* ------------------------------------------------------------- ticks */
  function niceStep(span, n) {
    const raw = span / n, p = Math.pow(10, Math.floor(lg(raw))), f = raw / p;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
  }
  function fmtTick(v, log) {
    if (v === 0) return '0';
    if (log) { const e = Math.round(lg(v)); return '1E' + e; }
    const a = Math.abs(v);
    if (a >= 1e5 || a < 1e-3) { const [m, e] = v.toExponential(1).split('e'); return (+m) + 'E' + (+e); }
    return String(+v.toPrecision(6));
  }

  /* ------------------------------------------------------------- chart */
  class Chart {
    constructor(host, opt = {}) {
      this.host = host;
      this.opt = Object.assign({ xLog: true, yLog: true, hGrid: 1, vGrid: 1, legend: 'side', lines: false, markers: true }, opt.state || {});
      this.fmtX = opt.fmtX || (v => String(+v.toPrecision(4)));
      this.fmtY = opt.fmtY || (v => v.toExponential(2));
      this.onPoint = opt.onPoint || (() => {});
      this.onState = opt.onState || (() => {});
      this.labels = opt.labels || {};
      this.series = []; this.view = null; this.hx = null; this.hover = null; this.xLabel = ''; this.yLabel = ''; this.title = '';
      host.classList.add('chart');
      host.innerHTML = `<div class="chart-plot" tabindex="0" role="img"><canvas></canvas><div class="chart-sel" hidden></div><div class="chart-tip" hidden></div><div class="chart-empty" hidden></div></div><div class="chart-legend" role="group"></div>`;
      this.plotEl = host.querySelector('.chart-plot'); this.cv = host.querySelector('canvas');
      this.selEl = host.querySelector('.chart-sel'); this.tipEl = host.querySelector('.chart-tip');
      this.emptyEl = host.querySelector('.chart-empty'); this.legEl = host.querySelector('.chart-legend');
      this.ro = new ResizeObserver(() => this.schedule()); this.ro.observe(this.plotEl);
      this.bind();
    }
    /* ---------------- data / options */
    setData(series, { xLabel = '', yLabel = '', title = '', keepView = false } = {}) {
      const vis = {}; this.series.forEach(s => { vis[s.key] = s.visible; });
      this.series = series.map(s => Object.assign({}, s, { visible: s.key in vis ? vis[s.key] : s.visible !== false }));
      this.hover = null; this.tipEl.hidden = true;
      this.xLabel = xLabel; this.yLabel = yLabel; this.title = title;
      if (!keepView) this.view = null;
      this.renderLegend(); this.schedule();
    }
    setOpt(o) { Object.assign(this.opt, o); if ('xLog' in o || 'yLog' in o) this.view = null; this.renderLegend(); this.schedule(); this.onState(this.opt); }
    setHighlightX(x) { this.hx = x; this.schedule(); }
    autoscale() { this.view = null; this.schedule(); }
    setVisible(key, v) { const s = this.series.find(s => s.key === key); if (s) { s.visible = v; this.renderLegend(); this.schedule(); } }
    visibleKeys() { return this.series.filter(s => s.visible).map(s => s.key); }

    /* ---------------- scales */
    tf(v, log) { return log ? lg(v) : v; }
    itf(v, log) { return log ? Math.pow(10, v) : v; }
    autoRange() {
      const { xLog, yLog } = this.opt; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const s of this.series) if (s.visible) for (let i = 0; i < s.x.length; i++) {
        const x = s.x[i], y = s.y[i];
        if (!(isFinite(x) && isFinite(y)) || (xLog && x <= 0) || (yLog && y <= 0)) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
      if (x0 === Infinity) return null;
      const pad = (a, b, log) => {
        if (log) { let l0 = Math.floor(lg(a)), l1 = Math.ceil(lg(b)); if (l0 === l1) { l0--; l1++; } return [Math.pow(10, l0), Math.pow(10, l1)]; }
        if (a === b) { a -= Math.abs(a) * 0.1 || 1; b += Math.abs(b) * 0.1 || 1; }
        const st = niceStep(b - a, 6); return [Math.min(0, Math.floor(a / st) * st) === 0 && a >= 0 ? 0 : Math.floor(a / st) * st, Math.ceil(b / st) * st];
      };
      const [X0, X1] = pad(x0, x1, xLog), [Y0, Y1] = pad(y0, y1, yLog);
      return { x0: X0, x1: X1, y0: Y0, y1: Y1 };
    }
    range() { return this.view || this.autoRange(); }
    ticks(a, b, log, px) {
      const maj = [], min = [];
      if (log) {
        const l0 = Math.floor(lg(a) + 1e-9), l1 = Math.ceil(lg(b) - 1e-9), n = l1 - l0;
        const every = Math.max(1, Math.ceil(n / Math.max(2, px / 34)));
        for (let k = l0; k <= l1; k++) {
          const v = Math.pow(10, k);
          if (v >= a * (1 - 1e-9) && v <= b * (1 + 1e-9)) maj.push({ v, label: (k - l0) % every === 0 });
          if (n <= 14) for (let m = 2; m <= 9; m++) { const w = m * v; if (w > a && w < b) min.push(w); }
        }
        if (maj.length < 2 && n <= 1) { // narrow log zoom: add 2,5 labels
          for (let k = l0 - 1; k <= l1; k++) for (const m of [2, 5]) { const w = m * Math.pow(10, k); if (w > a && w < b) maj.push({ v: w, label: true }); }
        }
      } else {
        const st = niceStep(b - a, Math.max(2, Math.min(10, px / 70)));
        for (let v = Math.ceil(a / st) * st; v <= b + st * 1e-6; v += st) maj.push({ v: Math.abs(v) < st * 1e-9 ? 0 : v, label: true });
        const ms = st / 5; for (let v = Math.ceil(a / ms) * ms; v <= b; v += ms) min.push(v);
      }
      return { maj, min };
    }

    /* ---------------- drawing */
    colors() {
      const cs = getComputedStyle(this.host);
      const g = k => cs.getPropertyValue(k).trim();
      return { bg: g('--chart-bg') || '#fff', fg: g('--chart-fg') || '#222', muted: g('--chart-muted') || '#666',
        grid: g('--chart-grid') || '#ddd', grid2: g('--chart-grid2') || '#eee', hl: g('--chart-hl') || '#c00', font: g('--chart-font') || 'system-ui, sans-serif' };
    }
    schedule() { if (this._raf) return; this._raf = requestAnimationFrame(() => { this._raf = 0; this.paint(); }); }
    paint() {
      const W = this.plotEl.clientWidth, H = this.plotEl.clientHeight; if (!W || !H) return;
      const d = DPR(); if (this.cv.width !== Math.round(W * d) || this.cv.height !== Math.round(H * d)) { this.cv.width = Math.round(W * d); this.cv.height = Math.round(H * d); }
      const ctx = this.cv.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, W, H);
      this.geo = this.draw(ctx, W, H, { legendInside: this.opt.legend === 'over', bg: false });
      const empty = !this.series.some(s => s.visible && s.x.length);
      this.emptyEl.hidden = !empty; this.emptyEl.textContent = this.labels.empty || 'No data';
    }
    draw(ctx, W, H, o) {
      const C = this.colors(), { xLog, yLog, hGrid, vGrid } = this.opt;
      const fs = Math.max(11, Math.min(13, W / 48)); const font = `${fs}px ${C.font}`, bold = `600 ${fs}px ${C.font}`;
      if (o.bg) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); }
      const R = this.range();
      const top = (o.title ? fs * 2.2 : 0) + 10;
      ctx.font = font;
      let yTicks = R ? this.ticks(R.y0, R.y1, yLog, H) : { maj: [], min: [] };
      const ylw = Math.max(24, ...yTicks.maj.filter(t => t.label).map(t => ctx.measureText(fmtTick(t.v, yLog)).width));
      const left = ylw + fs * 2.4, bottom = fs * 3.4, right = 14;
      const px0 = left, px1 = W - right, py0 = top, py1 = H - bottom;
      const geo = { px0, px1, py0, py1, R, legend: [] };
      if (o.title) { ctx.fillStyle = C.fg; ctx.font = bold; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.title, W / 2, fs * 1.1); }
      if (!R || px1 - px0 < 40 || py1 - py0 < 40) return geo;
      const X0 = this.tf(R.x0, xLog), X1 = this.tf(R.x1, xLog), Y0 = this.tf(R.y0, yLog), Y1 = this.tf(R.y1, yLog);
      const sx = v => px0 + (this.tf(v, xLog) - X0) / (X1 - X0) * (px1 - px0);
      const sy = v => py1 - (this.tf(v, yLog) - Y0) / (Y1 - Y0) * (py1 - py0);
      geo.sx = sx; geo.sy = sy;
      geo.ix = px => this.itf(X0 + (px - px0) / (px1 - px0) * (X1 - X0), xLog);
      geo.iy = py => this.itf(Y0 + (py1 - py) / (py1 - py0) * (Y1 - Y0), yLog);
      const xTicks = this.ticks(R.x0, R.x1, xLog, px1 - px0);
      // grids
      ctx.lineWidth = 1;
      if (vGrid === 2) { ctx.strokeStyle = C.grid2; ctx.beginPath(); xTicks.min.forEach(v => { const x = Math.round(sx(v)) + .5; ctx.moveTo(x, py0); ctx.lineTo(x, py1); }); ctx.stroke(); }
      if (hGrid === 2) { ctx.strokeStyle = C.grid2; ctx.beginPath(); yTicks.min.forEach(v => { const y = Math.round(sy(v)) + .5; ctx.moveTo(px0, y); ctx.lineTo(px1, y); }); ctx.stroke(); }
      if (vGrid >= 1) { ctx.strokeStyle = C.grid; ctx.beginPath(); xTicks.maj.forEach(t => { const x = Math.round(sx(t.v)) + .5; ctx.moveTo(x, py0); ctx.lineTo(x, py1); }); ctx.stroke(); }
      if (hGrid >= 1) { ctx.strokeStyle = C.grid; ctx.beginPath(); yTicks.maj.forEach(t => { const y = Math.round(sy(t.v)) + .5; ctx.moveTo(px0, y); ctx.lineTo(px1, y); }); ctx.stroke(); }
      // frame
      ctx.strokeStyle = C.muted; ctx.strokeRect(px0 + .5, py0 + .5, px1 - px0 - 1, py1 - py0 - 1);
      // tick labels
      ctx.fillStyle = C.muted; ctx.font = font;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      let lastX = -1e9;
      xTicks.maj.forEach(t => { if (!t.label) return; const x = sx(t.v), s = fmtTick(t.v, xLog), w = ctx.measureText(s).width; if (x - w / 2 < lastX + 6) return; ctx.fillText(s, x, py1 + 5); lastX = x + w / 2; });
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      yTicks.maj.forEach(t => { if (t.label) ctx.fillText(fmtTick(t.v, yLog), px0 - 6, sy(t.v)); });
      ctx.strokeStyle = C.muted; ctx.beginPath();
      xTicks.maj.forEach(t => { const x = Math.round(sx(t.v)) + .5; ctx.moveTo(x, py1); ctx.lineTo(x, py1 + 4); });
      yTicks.maj.forEach(t => { const y = Math.round(sy(t.v)) + .5; ctx.moveTo(px0 - 4, y); ctx.lineTo(px0, y); });
      ctx.stroke();
      // axis titles
      ctx.fillStyle = C.fg; ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText(this.xLabel, (px0 + px1) / 2, H - 4);
      ctx.save(); ctx.translate(fs * 0.9 + 2, (py0 + py1) / 2); ctx.rotate(-Math.PI / 2); ctx.textBaseline = 'middle';
      ctx.fillText(fit(ctx, this.yLabel, py1 - py0), 0, 0); ctx.restore();
      // data (clipped)
      ctx.save(); ctx.beginPath(); ctx.rect(px0 + 1, py0 + 1, px1 - px0 - 2, py1 - py0 - 2); ctx.clip();
      if (this.hx != null && (!xLog || this.hx > 0)) {
        const x = sx(this.hx); ctx.strokeStyle = C.hl; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, py0); ctx.lineTo(x, py1); ctx.stroke(); ctx.setLineDash([]);
      }
      const ms = Math.max(3.4, Math.min(4.6, W / 170));
      for (const s of this.series) {
        if (!s.visible) continue;
        if (this.opt.lines) {
          ctx.strokeStyle = s.color; ctx.lineWidth = 2; ctx.beginPath(); let pen = false;
          for (let i = 0; i < s.x.length; i++) {
            const x = s.x[i], y = s.y[i];
            if (!(isFinite(y)) || (xLog && x <= 0) || (yLog && y <= 0)) { pen = false; continue; }
            const X = sx(x), Y = sy(y); pen ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); pen = true;
          }
          ctx.stroke();
        }
        if (this.opt.markers) {
          ctx.fillStyle = s.color;
          for (let i = 0; i < s.x.length; i++) {
            const x = s.x[i], y = s.y[i];
            if (!(isFinite(y)) || (xLog && x <= 0) || (yLog && y <= 0)) continue;
            const X = sx(x), Y = sy(y); if (X < px0 - 8 || X > px1 + 8 || Y < py0 - 8 || Y > py1 + 8) continue;
            marker(ctx, s.marker, X, Y, ms); ctx.fill();
          }
        }
      }
      if (this.hover && o.interactive !== false && !o.bg) {
        const { s, i } = this.hover, X = sx(s.x[i]), Y = sy(s.y[i]);
        ctx.strokeStyle = C.fg; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X, Y, ms + 4, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
      if (o.legendInside) geo.legend = this.drawLegend(ctx, px0, py0, px1, py1, font, C);
      return geo;
    }
    drawLegend(ctx, px0, py0, px1, py1, font, C) {
      const items = this.series.filter(s => s.x.length); if (!items.length) return [];
      ctx.font = font; const fsz = parseFloat(font); const lh = fsz * 1.55;
      const labels = items.map(s => s.name + (s.sub ? ' ' + s.sub : ''));
      const w = Math.min((px1 - px0) * 0.62, Math.max(...labels.map(l => ctx.measureText(l).width)) + fsz * 2.6);
      const h = items.length * lh + fsz * 0.6; const x = px1 - w - 8, y = py0 + 8;
      ctx.globalAlpha = 0.92; ctx.fillStyle = C.bg; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1;
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, w - 1, h - 1);
      const out = [];
      items.forEach((s, k) => {
        const cy = y + fsz * 0.3 + lh * (k + 0.5);
        ctx.globalAlpha = s.visible ? 1 : 0.35;
        ctx.fillStyle = s.color; marker(ctx, s.marker, x + fsz * 0.9, cy, fsz * 0.34); ctx.fill();
        ctx.fillStyle = C.fg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(fit(ctx, labels[k], w - fsz * 2.2), x + fsz * 1.8, cy);
        ctx.globalAlpha = 1; out.push({ key: s.key, x, y: cy - lh / 2, w, h: lh });
      });
      return out;
    }
    renderLegend() {
      const show = this.opt.legend === 'side';
      this.legEl.hidden = !show; if (!show) return;
      const items = this.series.filter(s => s.x.length);
      this.legEl.innerHTML = items.map(s => `<button type="button" class="leg-item${s.visible ? '' : ' off'}" data-key="${esc(s.key)}" aria-pressed="${s.visible}">
        <span class="leg-mark">${markerSVG(s.marker, s.color)}</span><span class="leg-name">${esc(s.name)}</span>${s.sub ? `<span class="leg-sub">${esc(s.sub)}</span>` : ''}</button>`).join('');
    }

    /* ---------------- hit testing / tooltip */
    nearest(px, py, maxd) {
      const g = this.geo; if (!g || !g.sx) return null; const { xLog, yLog } = this.opt; let best = null, bd = maxd * maxd;
      for (const s of this.series) {
        if (!s.visible) continue;
        for (let i = 0; i < s.x.length; i++) {
          const x = s.x[i], y = s.y[i]; if (!isFinite(y) || (xLog && x <= 0) || (yLog && y <= 0)) continue;
          const dx = g.sx(x) - px, dy = g.sy(y) - py, d = dx * dx + dy * dy;
          if (d < bd) { bd = d; best = { s, i }; }
        }
      }
      return best;
    }
    showTip(h) {
      this.hover = h; this.schedule();
      if (!h) { this.tipEl.hidden = true; return; }
      const g = this.geo, X = g.sx(h.s.x[h.i]), Y = g.sy(h.s.y[h.i]);
      this.tipEl.innerHTML = `<div class="tip-h"><span class="leg-mark">${markerSVG(h.s.marker, h.s.color, 12)}</span>${esc(h.s.name)}${h.s.sub ? ' <small>' + esc(h.s.sub) + '</small>' : ''}</div>
        <div><span>${esc(this.labels.x || 'X')}</span><b>${esc(this.fmtX(h.s.x[h.i]))}</b></div><div><span>${esc(this.labels.y || 'Y')}</span><b>${esc(this.fmtY(h.s.y[h.i]))}</b></div>`;
      this.tipEl.hidden = false;
      const W = this.plotEl.clientWidth, tw = this.tipEl.offsetWidth, th = this.tipEl.offsetHeight;
      let left = X + 14, top = Y - th - 10; if (left + tw > W - 4) left = X - tw - 14; if (left < 4) left = 4; if (top < 4) top = Y + 14;
      this.tipEl.style.transform = `translate(${Math.round(left)}px,${Math.round(top)}px)`;
    }

    /* ---------------- view changes (in transformed space) */
    zoomAt(px, py, fx, fy) {
      const g = this.geo; if (!g || !g.sx) return; const R = this.range(); const { xLog, yLog } = this.opt;
      const cx = this.tf(g.ix(px), xLog), cy = this.tf(g.iy(py), yLog);
      const X0 = this.tf(R.x0, xLog), X1 = this.tf(R.x1, xLog), Y0 = this.tf(R.y0, yLog), Y1 = this.tf(R.y1, yLog);
      this.view = { x0: this.itf(cx + (X0 - cx) * fx, xLog), x1: this.itf(cx + (X1 - cx) * fx, xLog), y0: this.itf(cy + (Y0 - cy) * fy, yLog), y1: this.itf(cy + (Y1 - cy) * fy, yLog) };
      this.schedule();
    }
    panBy(dxPx, dyPx) {
      const g = this.geo; if (!g || !g.sx) return; const R = this.range(); const { xLog, yLog } = this.opt;
      const X0 = this.tf(R.x0, xLog), X1 = this.tf(R.x1, xLog), Y0 = this.tf(R.y0, yLog), Y1 = this.tf(R.y1, yLog);
      const dx = dxPx / (g.px1 - g.px0) * (X1 - X0), dy = dyPx / (g.py1 - g.py0) * (Y1 - Y0);
      this.view = { x0: this.itf(X0 - dx, xLog), x1: this.itf(X1 - dx, xLog), y0: this.itf(Y0 + dy, yLog), y1: this.itf(Y1 + dy, yLog) };
      this.schedule();
    }
    zoomBox(ax, ay, bx, by) {
      const g = this.geo; const x0 = g.ix(Math.min(ax, bx)), x1 = g.ix(Math.max(ax, bx)), y0 = g.iy(Math.max(ay, by)), y1 = g.iy(Math.min(ay, by));
      if (x1 > x0 && y1 > y0) { this.view = { x0, x1, y0, y1 }; this.schedule(); }
    }

    /* ---------------- events */
    bind() {
      const el = this.plotEl, ptrs = new Map(); let drag = null, lastTap = 0, pinch = null;
      const pos = e => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
      el.addEventListener('contextmenu', e => e.preventDefault());
      el.addEventListener('pointerdown', e => {
        el.focus({ preventScroll: true });
        const [x, y] = pos(e); ptrs.set(e.pointerId, { x, y, x0: x, y0: y, t: performance.now() });
        if (this.opt.legend === 'over' && this.geo) {
          const it = this.geo.legend.find(l => x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + l.h);
          if (it) { this.setVisible(it.key, !this.series.find(s => s.key === it.key).visible); this.onState(this.opt, this.visibleKeys()); e.preventDefault(); return; }
        }
        if (e.pointerType === 'mouse') {
          el.setPointerCapture(e.pointerId);
          drag = { mode: (e.button === 2 || e.button === 1 || e.shiftKey) ? 'pan' : 'box', x, y, lx: x, ly: y, moved: false };
        } else if (ptrs.size === 2) {
          const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
          drag = null;
        } else { drag = { mode: 'pan', x, y, lx: x, ly: y, moved: false, touch: true }; }
      });
      el.addEventListener('pointermove', e => {
        const [x, y] = pos(e); const p = ptrs.get(e.pointerId);
        if (p) { p.x = x; p.y = y; }
        if (pinch && ptrs.size === 2) {
          const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          if (d > 10) { const f = pinch.d / d; this.panBy(mx - pinch.mx, my - pinch.my); this.zoomAt(mx, my, f, f); }
          pinch = { d, mx, my }; this.showTip(null); return;
        }
        if (drag) {
          if (Math.hypot(x - drag.x, y - drag.y) > 5) drag.moved = true;
          if (!drag.moved) return;
          if (drag.mode === 'pan') { this.panBy(x - drag.lx, y - drag.ly); drag.lx = x; drag.ly = y; this.showTip(null); }
          else { const s = this.selEl.style; this.selEl.hidden = false; s.left = Math.min(x, drag.x) + 'px'; s.top = Math.min(y, drag.y) + 'px'; s.width = Math.abs(x - drag.x) + 'px'; s.height = Math.abs(y - drag.y) + 'px'; }
          return;
        }
        if (e.pointerType === 'mouse') this.showTip(this.nearest(x, y, 16));
      });
      const end = e => {
        const [x, y] = pos(e); const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId);
        if (pinch) { if (ptrs.size < 2) pinch = null; drag = null; return; }
        if (!drag) return; const d = drag; drag = null; this.selEl.hidden = true;
        if (e.type === 'pointercancel') return;
        if (d.moved) { if (d.mode === 'box') this.zoomBox(d.x, d.y, x, y); return; }
        // click / tap
        const now = performance.now();
        if (e.pointerType !== 'mouse' && now - lastTap < 320) { this.autoscale(); lastTap = 0; return; }
        lastTap = now;
        const h = this.nearest(x, y, e.pointerType === 'mouse' ? 16 : 28);
        this.showTip(h); if (h) this.onPoint({ key: h.s.key, index: h.i, x: h.s.x[h.i], y: h.s.y[h.i] });
      };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
      el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !drag) this.showTip(null); });
      el.addEventListener('dblclick', () => this.autoscale());
      el.addEventListener('wheel', e => {
        if (!(e.ctrlKey || e.metaKey || this.host.classList.contains('is-full'))) return;
        e.preventDefault(); const [x, y] = pos(e); const f = Math.exp(Math.sign(e.deltaY) * Math.min(0.25, Math.abs(e.deltaY) / 400));
        this.zoomAt(x, y, f, f);
      }, { passive: false });
      el.addEventListener('keydown', e => {
        const W = el.clientWidth, H = el.clientHeight, k = e.key;
        if (k === '+' || k === '=') this.zoomAt(W / 2, H / 2, 0.8, 0.8);
        else if (k === '-' || k === '_') this.zoomAt(W / 2, H / 2, 1.25, 1.25);
        else if (k === '0' || k === 'Home') this.autoscale();
        else if (k === 'ArrowLeft') this.panBy(40, 0); else if (k === 'ArrowRight') this.panBy(-40, 0);
        else if (k === 'ArrowUp') this.panBy(0, 40); else if (k === 'ArrowDown') this.panBy(0, -40);
        else if (k === 'Escape') this.showTip(null);
        else return;
        e.preventDefault();
      });
      this.legEl.addEventListener('click', e => {
        const b = e.target.closest('.leg-item'); if (!b) return;
        const s = this.series.find(s => s.key === b.dataset.key); if (!s) return;
        if (e.altKey || e.detail === 2) { this.series.forEach(z => { z.visible = z === s; }); this.renderLegend(); this.schedule(); }
        else this.setVisible(s.key, !s.visible);
        this.onState(this.opt, this.visibleKeys());
      });
    }

    /* ---------------- export */
    exportSize() { const W = Math.max(720, this.plotEl.clientWidth), H = Math.round(W * 0.68); return [W, H]; }
    toCanvas(scale = 2) {
      const [W, H] = this.exportSize(); const c = document.createElement('canvas'); c.width = W * scale; c.height = H * scale;
      const ctx = c.getContext('2d'); ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const h = this.hover; this.hover = null; this.draw(ctx, W, H, { legendInside: this.opt.legend !== 'off', bg: true, title: this.title }); this.hover = h;
      return c;
    }
    toPNGBlob(scale = 2) { return new Promise(res => this.toCanvas(scale).toBlob(res, 'image/png')); }
    toSVG() {
      const [W, H] = this.exportSize(); const c = new SvgCtx(W, H);
      this.draw(c, W, H, { legendInside: this.opt.legend !== 'off', bg: true, title: this.title });
      return c.toString();
    }
    destroy() { this.ro.disconnect(); }
  }
  function fit(ctx, s, w) {
    if (ctx.measureText(s).width <= w) return s;
    let lo = 0, hi = s.length; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (ctx.measureText(s.slice(0, m) + '…').width <= w) lo = m; else hi = m - 1; }
    return s.slice(0, lo) + '…';
  }

  G.OIRChart = Chart; G.OIRChart.markerSVG = markerSVG;
})(window);
