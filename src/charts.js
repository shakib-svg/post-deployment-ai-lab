/* Post-Deployment AI Lab: small canvas plotting helper.
   Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0. */
(function (G) {
  'use strict';
  function css(name) { return getComputedStyle(document.querySelector('.chart') || document.documentElement).getPropertyValue(name).trim() || '#888'; }
  function niceStep(span, n) {
    const raw = span / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
  }
  function ticks(a, b, n) {
    const s = niceStep(b - a, n || 5), out = [];
    for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + s * 1e-9; v += s) out.push(Math.abs(v) < s * 1e-9 ? 0 : v);
    return out;
  }
  class Plot {
    constructor(canvas, opt) {
      opt = opt || {};
      const dpr = Math.min(3, (G.devicePixelRatio || 1));
      const w = opt.w || canvas.clientWidth || 520, h = opt.h || Math.round(w * 0.52);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
      const c = canvas.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.c = c; this.W = w; this.H = h; this.canvas = canvas;
      this.m = Object.assign({ l: 52, r: 14, t: 26, b: 40 }, opt.margin || {});
      this.font = '11.5px "IBM Plex Mono", ui-monospace, Menlo, monospace';
      c.clearRect(0, 0, w, h);
      this.col = { ink: css('--ink'), muted: css('--muted'), grid: css('--grid'), bg: css('--panel') };
      this.legendItems = [];
    }
    static color(k) { return css('--c' + k); }
    frame(o) {
      const c = this.c, m = this.m; this.x0 = o.x[0]; this.x1 = o.x[1]; this.y0 = o.y[0]; this.y1 = o.y[1];
      this.pw = this.W - m.l - m.r; this.ph = this.H - m.t - m.b;
      c.font = this.font; c.lineWidth = 1;
      const xt = o.xticks || ticks(this.x0, this.x1, o.nx || 6), yt = o.yticks || ticks(this.y0, this.y1, o.ny || 5);
      const xf = o.xfmt || ((v) => String(+v.toFixed(6))), yf = o.yfmt || ((v) => String(+v.toFixed(6)));
      c.strokeStyle = this.col.grid; c.fillStyle = this.col.muted;
      c.textAlign = 'right'; c.textBaseline = 'middle';
      for (const v of yt) { const y = this.Y(v); c.beginPath(); c.moveTo(m.l, y); c.lineTo(m.l + this.pw, y); c.stroke(); c.fillText(yf(v), m.l - 6, y); }
      c.textAlign = 'center'; c.textBaseline = 'top';
      for (const v of xt) { const x = this.X(v); c.beginPath(); c.moveTo(x, m.t); c.lineTo(x, m.t + this.ph); c.stroke(); c.fillText(xf(v), x, m.t + this.ph + 5); }
      c.strokeStyle = this.col.muted; c.strokeRect(m.l + 0.5, m.t + 0.5, this.pw, this.ph);
      c.fillStyle = this.col.ink;
      if (o.xlabel) { c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(o.xlabel, m.l + this.pw / 2, this.H - 2); }
      if (o.ylabel) { c.save(); c.translate(12, m.t + this.ph / 2); c.rotate(-Math.PI / 2); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.ylabel, 0, 0); c.restore(); }
      if (o.title) { c.textAlign = 'left'; c.textBaseline = 'top'; c.font = '600 12.5px system-ui, sans-serif'; c.fillText(o.title, m.l, 5); c.font = this.font; }
      return this;
    }
    X(v) { return this.m.l + (v - this.x0) / (this.x1 - this.x0) * this.pw; }
    Y(v) { return this.m.t + this.ph - (v - this.y0) / (this.y1 - this.y0) * this.ph; }
    clip(f) { const c = this.c; c.save(); c.beginPath(); c.rect(this.m.l, this.m.t, this.pw, this.ph); c.clip(); f(c); c.restore(); }
    style(o) { const c = this.c; c.strokeStyle = c.fillStyle = o.color || this.col.ink; c.lineWidth = o.width || 2; c.setLineDash(o.dash || []); c.globalAlpha = o.alpha === undefined ? 1 : o.alpha; }
    line(xs, ys, o) {
      o = o || {}; this.clip((c) => {
        this.style(o); c.beginPath(); let pen = false;
        for (let i = 0; i < xs.length; i++) { const v = ys[i]; if (v === null || !isFinite(v)) { pen = false; continue; } const x = this.X(xs[i]), y = this.Y(v); if (pen) c.lineTo(x, y); else { c.moveTo(x, y); pen = true; } }
        c.stroke();
      });
      if (o.label) this.legendItems.push(o); return this;
    }
    area(xs, lo, hi, o) {
      o = o || {}; this.clip((c) => {
        this.style(Object.assign({ alpha: 0.18 }, o)); c.beginPath();
        for (let i = 0; i < xs.length; i++) { const x = this.X(xs[i]), y = this.Y(hi[i]); i ? c.lineTo(x, y) : c.moveTo(x, y); }
        for (let i = xs.length - 1; i >= 0; i--) c.lineTo(this.X(xs[i]), this.Y(lo[i]));
        c.closePath(); c.fill();
      });
      if (o.label) this.legendItems.push(Object.assign({ box: true }, o)); return this;
    }
    dots(xs, ys, o) {
      o = o || {}; const r = o.r || 2.2; this.clip((c) => {
        this.style(Object.assign({ alpha: 0.75 }, o));
        for (let i = 0; i < xs.length; i++) { if (!isFinite(ys[i])) continue; c.beginPath(); c.arc(this.X(xs[i]), this.Y(ys[i]), r, 0, 6.2832); o.hollow ? c.stroke() : c.fill(); }
      });
      if (o.label) this.legendItems.push(Object.assign({ dot: true }, o)); return this;
    }
    bars(xs, ys, width, o) {
      o = o || {}; this.clip((c) => {
        this.style(Object.assign({ alpha: 0.85 }, o));
        for (let i = 0; i < xs.length; i++) { const x0 = this.X(xs[i] - width / 2), x1 = this.X(xs[i] + width / 2), y = this.Y(ys[i]), yb = this.Y(Math.max(this.y0, 0)); c.fillRect(x0, Math.min(y, yb), x1 - x0, Math.abs(yb - y)); }
      });
      if (o.label) this.legendItems.push(Object.assign({ box: true }, o)); return this;
    }
    errbars(xs, lo, hi, o) {
      o = o || {}; this.clip((c) => {
        this.style(Object.assign({ width: 1.4 }, o));
        for (let i = 0; i < xs.length; i++) { if (!isFinite(lo[i])) continue; const x = this.X(xs[i]); c.beginPath(); c.moveTo(x, this.Y(lo[i])); c.lineTo(x, this.Y(hi[i])); c.moveTo(x - 3, this.Y(lo[i])); c.lineTo(x + 3, this.Y(lo[i])); c.moveTo(x - 3, this.Y(hi[i])); c.lineTo(x + 3, this.Y(hi[i])); c.stroke(); }
      }); return this;
    }
    hist(values, a, b, k, o) {
      o = o || {}; const h = new Array(k).fill(0), wbin = (b - a) / k;
      for (const v of values) { const i = Math.floor((v - a) / wbin); if (i >= 0 && i < k) h[i]++; }
      const tot = values.length || 1, ys = h.map((v) => (o.density ? v / tot / wbin : v));
      this.clip((c) => {
        this.style(Object.assign({ alpha: 0.35 }, o));
        for (let i = 0; i < k; i++) { const x0 = this.X(a + i * wbin), x1 = this.X(a + (i + 1) * wbin), y = this.Y(ys[i]); c.fillRect(x0, y, x1 - x0, this.Y(0) - y); }
        c.globalAlpha = 1; c.lineWidth = 1.3; c.beginPath();
        for (let i = 0; i < k; i++) { const x0 = this.X(a + i * wbin), x1 = this.X(a + (i + 1) * wbin), y = this.Y(ys[i]); i ? c.lineTo(x0, y) : c.moveTo(x0, this.Y(0)); c.lineTo(x0, y); c.lineTo(x1, y); }
        c.stroke();
      });
      if (o.label) this.legendItems.push(Object.assign({ box: true }, o)); return ys;
    }
    hline(v, o) { o = o || {}; return this.line([this.x0, this.x1], [v, v], Object.assign({ width: 1.3, dash: [5, 4] }, o)); }
    vline(v, o) {
      o = o || {}; this.clip((c) => { this.style(Object.assign({ width: 1.3, dash: [5, 4] }, o)); c.beginPath(); c.moveTo(this.X(v), this.m.t); c.lineTo(this.X(v), this.m.t + this.ph); c.stroke(); });
      if (o.text) this.text(v, this.y1, o.text, { dx: 4, dy: 4, align: 'left', base: 'top', color: o.color });
      if (o.label) this.legendItems.push(o); return this;
    }
    vband(a, b, o) { o = o || {}; this.clip((c) => { this.style(Object.assign({ alpha: 0.10 }, o)); c.fillRect(this.X(a), this.m.t, this.X(b) - this.X(a), this.ph); }); return this; }
    text(x, y, s, o) {
      o = o || {}; const c = this.c; c.save(); c.globalAlpha = 1; c.font = o.bold ? '600 12px system-ui, sans-serif' : this.font;
      c.fillStyle = o.color || this.col.ink; c.textAlign = o.align || 'center'; c.textBaseline = o.base || 'middle';
      c.fillText(s, (o.px ? x : this.X(x)) + (o.dx || 0), (o.px ? y : this.Y(y)) + (o.dy || 0)); c.restore(); return this;
    }
    legend(pos, yFrac) { // yFrac: optional distance from the top of the plot, as a fraction of its height
      const c = this.c, items = this.legendItems; if (!items.length) return this;
      c.save(); c.font = this.font; c.globalAlpha = 1; c.setLineDash([]);
      const wmax = Math.max.apply(null, items.map((i) => c.measureText(i.label).width)) + 30, lh = 16;
      const x = pos === 'left' ? this.m.l + 6 : this.m.l + this.pw - wmax - 6, y = this.m.t + 6 + (yFrac || 0) * this.ph;
      c.fillStyle = this.col.bg; c.globalAlpha = 0.86; c.fillRect(x - 4, y - 3, wmax + 6, items.length * lh + 4); c.globalAlpha = 1;
      items.forEach((it, i) => {
        const yy = y + i * lh + 7; c.strokeStyle = c.fillStyle = it.color || this.col.ink;
        if (it.box) { c.globalAlpha = 0.5; c.fillRect(x, yy - 5, 18, 10); c.globalAlpha = 1; }
        else if (it.dot) { c.beginPath(); c.arc(x + 9, yy, 3, 0, 6.2832); c.fill(); }
        else { c.lineWidth = it.width || 2; c.setLineDash(it.dash || []); c.beginPath(); c.moveTo(x, yy); c.lineTo(x + 18, yy); c.stroke(); c.setLineDash([]); }
        c.fillStyle = this.col.ink; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(it.label, x + 24, yy);
      });
      c.restore(); return this;
    }
  }
  G.PDLPlot = Plot;
  G.PDLticks = ticks;
})(typeof globalThis !== 'undefined' ? globalThis : this);
