/*
 * common.js — 모든 페이지가 공유하는 UI 유틸리티 (window.RLW)
 *
 * <head>에서 defer 없이 로드한다. 로드 즉시 embed/theme 모드를 <html>에 적용하여
 * 화면 깜빡임을 막고, DOM이 필요한 기능은 함수 호출 시점에 동작한다.
 *
 * URL parameters
 *   ?embed=true          : Embed Mode (헤더/푸터/설명 숨김)
 *   ?theme=light|dark    : 테마 강제 (Notion 테마와 OS 테마가 다를 때 사용)
 */
(function () {
  'use strict';

  const params = new URLSearchParams(window.location.search);
  const isEmbed = ['true', '1', 'yes'].includes((params.get('embed') || '').toLowerCase());
  const themeParam = (params.get('theme') || '').toLowerCase();

  const root = document.documentElement;
  if (isEmbed) root.classList.add('is-embed');

  const THEME_KEY = 'rlw-theme';
  function storedTheme() {
    try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; }
  }
  function applyTheme(theme) {
    if (theme === 'light' || theme === 'dark') root.setAttribute('data-theme', theme);
    else root.removeAttribute('data-theme');
  }
  // URL parameter가 우선, 그 다음 standalone에서 사용자가 고른 값
  applyTheme(['light', 'dark'].includes(themeParam) ? themeParam : isEmbed ? null : storedTheme());

  /* ------------------------------------------------------------ helpers */
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $all(sel, ctx) { return Array.from((ctx || document).querySelectorAll(sel)); }

  function svg(tag, attrs, parent) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) for (const k in attrs) {
      if (attrs[k] === undefined || attrs[k] === null) continue;
      if (k === 'text') el.textContent = attrs[k];
      else el.setAttribute(k, attrs[k]);
    }
    if (parent) parent.appendChild(el);
    return el;
  }

  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }

  function fmt(x, d) {
    return window.RLMath ? window.RLMath.fmt(x, d === undefined ? 2 : d) : String(x);
  }

  function linearScale(d0, d1, r0, r1) {
    const span = d1 - d0 || 1;
    const f = (v) => r0 + ((v - d0) / span) * (r1 - r0);
    f.invert = (p) => d0 + ((p - r0) / (r1 - r0)) * span;
    return f;
  }

  /** 보기 좋은 눈금 값 */
  function niceTicks(min, max, count) {
    count = count || 5;
    if (!isFinite(min) || !isFinite(max)) return [];
    if (min === max) { min -= 1; max += 1; }
    const raw = (max - min) / count;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / mag;
    const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag;
    const start = Math.ceil(min / step - 1e-9) * step;
    const ticks = [];
    for (let v = start; v <= max + step * 1e-9; v += step) ticks.push(Math.abs(v) < step * 1e-9 ? 0 : +v.toFixed(10));
    return ticks;
  }

  function niceDomain(min, max) {
    if (min === max) { const pad = Math.abs(min) * 0.1 || 1; return [min - pad, max + pad]; }
    const t = niceTicks(min, max, 5);
    const step = t.length > 1 ? t[1] - t[0] : (max - min);
    return [Math.min(min, Math.floor(min / step) * step), Math.max(max, Math.ceil(max / step) * step)];
  }

  /* ------------------------------------------------------------ controls */
  /**
   * range 입력과 number 입력을 하나의 값으로 묶는다.
   * HTML: <input type="range" id="ID"> + (선택) <input type="number" data-for="ID">
   * @returns {{get():number, set(v:number, silent?:boolean):void, el:HTMLInputElement}}
   */
  function control(id, onChange) {
    const range = document.getElementById(id);
    const number = document.querySelector('input[type="number"][data-for="' + id + '"]');
    // min/max는 매번 DOM에서 읽는다 (위젯이 range.max를 동적으로 바꿀 수 있음)
    const lo = () => parseFloat(range.min), hi = () => parseFloat(range.max);
    const initial = parseFloat(range.getAttribute('value'));
    let value = initial;

    function decimals() {
      const s = String(range.step || '1');
      return s.includes('.') ? s.split('.')[1].length : 0;
    }
    function sync() {
      range.value = String(value);
      if (number) { number.value = String(+value.toFixed(Math.max(decimals(), 2))); number.removeAttribute('aria-invalid'); }
    }
    function set(v, silent) {
      if (!Number.isFinite(v)) return;
      value = Math.min(hi(), Math.max(lo(), v));
      sync();
      if (!silent && onChange) onChange(value);
    }

    range.addEventListener('input', () => set(parseFloat(range.value)));
    if (number) {
      number.min = range.min; number.max = range.max;
      number.step = number.getAttribute('step') || 'any';
      number.addEventListener('input', () => {
        const v = parseFloat(number.value);
        if (!Number.isFinite(v) || v < lo() || v > hi()) { number.setAttribute('aria-invalid', 'true'); return; }
        number.removeAttribute('aria-invalid');
        value = v; range.value = String(v);
        if (onChange) onChange(value);
      });
      number.addEventListener('change', sync);
    }
    sync();
    return { get: () => value, set, reset: (silent) => set(initial, silent), initial, el: range };
  }

  /* ------------------------------------------------------------ player */
  /**
   * Play/Pause 애니메이션 제어.
   * onTick()이 false를 반환하면 자동으로 정지한다.
   */
  function Player(opts) {
    let timer = null;
    const interval = opts.interval || 500;
    const btn = opts.button || null;
    function render() {
      if (!btn) return;
      btn.textContent = timer ? '❚❚ Pause' : '▶ Play';
      btn.setAttribute('aria-pressed', timer ? 'true' : 'false');
    }
    const api = {
      get playing() { return timer !== null; },
      play() {
        if (timer) return;
        if (opts.onStart && opts.onStart() === false) return;
        timer = setInterval(() => { if (opts.onTick() === false) api.pause(); }, interval);
        render();
      },
      pause() { if (timer) { clearInterval(timer); timer = null; } render(); },
      toggle() { timer ? api.pause() : api.play(); },
    };
    if (btn) btn.addEventListener('click', api.toggle);
    render();
    return api;
  }

  /* ------------------------------------------------------------ clipboard / url */
  function absUrl(rel) { return new URL(rel, document.baseURI).href; }

  function embedUrl(rel) {
    const u = new URL(rel, document.baseURI);
    u.searchParams.set('embed', 'true');
    return u.href;
  }

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(() => true, () => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  /** 버튼 클릭 시 텍스트 복사 + 잠깐 "복사됨" 표시 */
  function copyButton(btn, getText) {
    const label = btn.textContent;
    btn.addEventListener('click', () => {
      copy(getText()).then((ok) => {
        btn.textContent = ok ? '복사됨 ✓' : '복사 실패';
        setTimeout(() => { btn.textContent = label; }, 1400);
      });
    });
  }

  /* ------------------------------------------------------------ theme toggle */
  function initThemeToggle() {
    $all('[data-theme-toggle]').forEach((btn) => {
      const order = ['auto', 'light', 'dark'];
      const labels = { auto: '테마: 자동', light: '테마: 라이트', dark: '테마: 다크' };
      let cur = root.getAttribute('data-theme') || 'auto';
      btn.textContent = labels[cur];
      btn.addEventListener('click', () => {
        cur = order[(order.indexOf(cur) + 1) % order.length];
        applyTheme(cur === 'auto' ? null : cur);
        try { cur === 'auto' ? localStorage.removeItem(THEME_KEY) : localStorage.setItem(THEME_KEY, cur); } catch (e) { /* ignore */ }
        btn.textContent = labels[cur];
        document.dispatchEvent(new CustomEvent('rlw:themechange'));
      });
    });
  }

  /** standalone 페이지에서 "Notion Embed URL 복사" 버튼 */
  function initPageCopyButtons() {
    $all('[data-copy="embed-url"]').forEach((b) => copyButton(b, () => {
      const u = new URL(window.location.href); u.search = ''; u.hash = '';
      u.searchParams.set('embed', 'true'); return u.href;
    }));
    $all('[data-copy="page-url"]').forEach((b) => copyButton(b, () => {
      const u = new URL(window.location.href); u.search = ''; u.hash = ''; return u.href;
    }));
  }

  /* ------------------------------------------------------------ charts */
  /**
   * 세로 막대 차트.
   * bars: [{label, value, className, valueLabel}]
   */
  function barChart(el, bars, opts) {
    opts = opts || {};
    const W = opts.width || 360, H = opts.height || 220;
    const m = { top: 22, right: 12, bottom: 30, left: 40 };
    clear(el);
    el.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    const vals = bars.map((b) => b.value);
    let lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
    if (opts.domain) { lo = Math.min(lo, opts.domain[0]); hi = Math.max(hi, opts.domain[1]); }
    const y = linearScale(lo, hi, H - m.bottom, m.top);
    const gx = svg('g', { class: 'grid' }, el);
    const ga = svg('g', { class: 'axis' }, el);
    niceTicks(lo, hi, 4).forEach((t) => {
      svg('line', { x1: m.left, x2: W - m.right, y1: y(t), y2: y(t) }, gx);
      svg('text', { x: m.left - 6, y: y(t) + 4, 'text-anchor': 'end', text: fmt(t, Number.isInteger(t) ? 0 : 1) }, ga);
    });
    svg('line', { x1: m.left, x2: W - m.right, y1: y(0), y2: y(0), class: 'stroke-border' }, ga);
    const band = (W - m.left - m.right) / bars.length;
    const bw = Math.min(72, band * 0.55);
    bars.forEach((b, i) => {
      const cx = m.left + band * (i + 0.5);
      const y0 = y(0), y1 = y(b.value);
      svg('rect', {
        x: cx - bw / 2, y: Math.min(y0, y1), width: bw, height: Math.max(1, Math.abs(y1 - y0)),
        rx: 2, class: b.className || 'fill-blue',
      }, el);
      svg('text', {
        x: cx, y: (b.value >= 0 ? y1 - 6 : y1 + 14), 'text-anchor': 'middle', class: 'mono',
        'font-weight': 600, text: b.valueLabel !== undefined ? b.valueLabel : fmt(b.value),
      }, el);
      svg('text', { x: cx, y: H - m.bottom + 18, 'text-anchor': 'middle', text: b.label }, el);
    });
    return { y };
  }

  /**
   * 꺾은선 차트.
   * series: [{values:number[], className, dashed, dots}]
   * hlines: [{value, className, label}]
   * marker: index (현재 iteration 표시)
   * yFormat: (tick) => string  (선택, 예: log scale 눈금을 '1e3'으로)
   */
  function lineChart(el, cfg) {
    const W = cfg.width || 600, H = cfg.height || 260;
    const m = { top: 16, right: 16, bottom: 34, left: 52 };
    clear(el);
    el.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    const n = cfg.xMax;
    const all = [];
    cfg.series.forEach((s) => s.values.forEach((v) => { if (Number.isFinite(v)) all.push(v); }));
    (cfg.hlines || []).forEach((h) => { if (Number.isFinite(h.value)) all.push(h.value); });
    let lo = all.length ? Math.min(...all) : 0, hi = all.length ? Math.max(...all) : 1;
    [lo, hi] = niceDomain(lo, hi);
    const x = linearScale(0, Math.max(1, n), m.left, W - m.right);
    const y = linearScale(lo, hi, H - m.bottom, m.top);
    const gx = svg('g', { class: 'grid' }, el);
    const ga = svg('g', { class: 'axis' }, el);
    niceTicks(lo, hi, 5).forEach((t) => {
      svg('line', { x1: m.left, x2: W - m.right, y1: y(t), y2: y(t) }, gx);
      svg('text', { x: m.left - 6, y: y(t) + 4, 'text-anchor': 'end', text: cfg.yFormat ? cfg.yFormat(t) : fmt(t, Math.abs(t) >= 100 || Number.isInteger(t) ? 0 : 1) }, ga);
    });
    niceTicks(0, Math.max(1, n), 6).filter((t) => Number.isInteger(t)).forEach((t) => {
      svg('text', { x: x(t), y: H - m.bottom + 16, 'text-anchor': 'middle', text: String(t) }, ga);
    });
    svg('line', { x1: m.left, x2: W - m.right, y1: H - m.bottom, y2: H - m.bottom }, ga);
    if (cfg.xLabel) svg('text', { x: (m.left + W - m.right) / 2, y: H - 4, 'text-anchor': 'middle', class: 'label-muted', 'font-size': 11, text: cfg.xLabel }, ga);

    (cfg.hlines || []).forEach((h) => {
      if (!Number.isFinite(h.value)) return;
      svg('line', { x1: m.left, x2: W - m.right, y1: y(h.value), y2: y(h.value), class: h.className || 'stroke-green', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }, el);
      if (h.label) svg('text', { x: m.left + 6, y: y(h.value) - 6, 'text-anchor': 'start', 'font-size': 11, class: (h.textClass || 'fill-green') + ' halo', text: h.label }, el);
    });

    if (cfg.marker !== undefined && cfg.marker !== null) {
      svg('line', { x1: x(cfg.marker), x2: x(cfg.marker), y1: m.top, y2: H - m.bottom, class: 'stroke-gray', 'stroke-width': 1, 'stroke-dasharray': '2 3' }, el);
    }

    // 세로 구간 (예: 현재 값과 fixed point 사이의 오차) — segments: [{ x, y1, y2, className, label }]
    (cfg.segments || []).forEach((sg) => {
      if (!Number.isFinite(sg.y1) || !Number.isFinite(sg.y2)) return;
      svg('line', { x1: x(sg.x), x2: x(sg.x), y1: y(sg.y1), y2: y(sg.y2), class: sg.className || 'stroke-orange', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0.85 }, el);
      if (sg.label) svg('text', { x: x(sg.x) + 7, y: (y(sg.y1) + y(sg.y2)) / 2 + 4, 'font-size': 11, class: (sg.textClass || 'fill-orange') + ' halo', text: sg.label }, el);
    });

    cfg.series.forEach((s) => {
      const pts = [];
      s.values.forEach((v, i) => { if (Number.isFinite(v)) pts.push(x(i).toFixed(2) + ',' + y(v).toFixed(2)); });
      if (pts.length) svg('polyline', { points: pts.join(' '), fill: 'none', class: s.className || 'stroke-blue', 'stroke-width': 2, 'stroke-dasharray': s.dashed ? '5 4' : null, 'stroke-linejoin': 'round' }, el);
      if (s.dots && s.values.length <= 60) s.values.forEach((v, i) => {
        if (Number.isFinite(v)) svg('circle', { cx: x(i), cy: y(v), r: 2.5, class: (s.dotClass || 'fill-blue') }, el);
      });
      if (s.highlight !== undefined && Number.isFinite(s.values[s.highlight])) {
        svg('circle', { cx: x(s.highlight), cy: y(s.values[s.highlight]), r: 5, class: s.dotClass || 'fill-blue', stroke: 'var(--bg)', 'stroke-width': 2 }, el);
      }
    });
    return { x, y };
  }

  /**
   * 연속 x축 차트 (함수 그래프, scatter, 보조선).
   * cfg = {
   *   width, height, xDomain:[a,b], yDomain?:[a,b], xLabel, yLabel, xFormat?, yFormat?, xTicks?, yTicks?,
   *   curves:  [{ fn:(x)=>y, className, dashed, samples }],
   *   lines:   [{ points:[[x,y],...], className, dashed, dots, dotClass }],
   *   vlines:  [{ x, className, label, textClass }],   hlines: [{ y, className, label, textClass }],
   *   bands:   [{ x0, x1, className, label }],
   *   guides:  [{ x, y, className }]   // 점에서 x축·y축으로 내리는 점선
   *   points:  [{ x, y, className, r, label, labelClass, ring }]
   * }
   * 그래프 영역 밖의 곡선은 잘라낸다(clipPath). 반환: { x, y } scale
   */
  let clipSeq = 0;
  function xyChart(el, cfg) {
    const W = cfg.width || 560, H = cfg.height || 300;
    const m = { top: 14, right: 16, bottom: cfg.xLabel ? 38 : 26, left: cfg.yLabel ? 58 : 46 };
    clear(el);
    el.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    const [x0, x1] = cfg.xDomain;
    let yd = cfg.yDomain;
    if (!yd) {
      const ys = [];
      (cfg.curves || []).forEach((c) => { for (let i = 0; i <= 60; i++) { const v = c.fn(x0 + ((x1 - x0) * i) / 60); if (Number.isFinite(v)) ys.push(v); } });
      (cfg.lines || []).forEach((l) => l.points.forEach((p) => Number.isFinite(p[1]) && ys.push(p[1])));
      (cfg.points || []).forEach((p) => Number.isFinite(p.y) && ys.push(p.y));
      (cfg.hlines || []).forEach((h) => Number.isFinite(h.y) && ys.push(h.y));
      yd = ys.length ? niceDomain(Math.min(...ys), Math.max(...ys)) : [0, 1];
    }
    const x = linearScale(x0, x1, m.left, W - m.right);
    const y = linearScale(yd[0], yd[1], H - m.bottom, m.top);
    const xf = cfg.xFormat || ((t) => fmt(t, Number.isInteger(t) ? 0 : 1));
    const yf = cfg.yFormat || ((t) => fmt(t, Number.isInteger(t) ? 0 : 1));

    const clipId = 'rlw-clip-' + (++clipSeq);
    const defs = svg('defs', null, el);
    const cp = svg('clipPath', { id: clipId }, defs);
    svg('rect', { x: m.left, y: m.top, width: W - m.left - m.right, height: H - m.top - m.bottom }, cp);

    (cfg.bands || []).forEach((b) => {
      const a = Math.max(x0, b.x0), c = Math.min(x1, b.x1);
      if (c <= a) return;
      svg('rect', { x: x(a), y: m.top, width: x(c) - x(a), height: H - m.top - m.bottom, class: b.className || 'fill-gray-bg' }, el);
      if (b.label) svg('text', { x: (x(a) + x(c)) / 2, y: H - m.bottom - 6, 'text-anchor': 'middle', 'font-size': 11, class: 'label-muted', text: b.label }, el);
    });

    const gx = svg('g', { class: 'grid' }, el);
    const ga = svg('g', { class: 'axis' }, el);
    (cfg.yTicks || niceTicks(yd[0], yd[1], 5)).forEach((t) => {
      svg('line', { x1: m.left, x2: W - m.right, y1: y(t), y2: y(t) }, gx);
      svg('text', { x: m.left - 6, y: y(t) + 4, 'text-anchor': 'end', text: yf(t) }, ga);
    });
    (cfg.xTicks || niceTicks(x0, x1, 6)).forEach((t) => {
      svg('text', { x: x(t), y: H - m.bottom + 16, 'text-anchor': 'middle', text: xf(t) }, ga);
    });
    const yAxisAt = yd[0] <= 0 && yd[1] >= 0 ? 0 : yd[0];
    svg('line', { x1: m.left, x2: W - m.right, y1: y(yAxisAt), y2: y(yAxisAt), class: 'stroke-border' }, ga);
    svg('line', { x1: m.left, x2: m.left, y1: m.top, y2: H - m.bottom, class: 'stroke-border' }, ga);
    if (cfg.xLabel) svg('text', { x: (m.left + W - m.right) / 2, y: H - 4, 'text-anchor': 'middle', 'font-size': 11, class: 'label-muted', text: cfg.xLabel }, ga);
    if (cfg.yLabel) {
      const cy = (m.top + H - m.bottom) / 2;
      svg('text', { x: 12, y: cy, 'text-anchor': 'middle', 'font-size': 11, class: 'label-muted', transform: 'rotate(-90 12 ' + cy + ')', text: cfg.yLabel }, ga);
    }

    const plot = svg('g', { 'clip-path': 'url(#' + clipId + ')' }, el);
    (cfg.vlines || []).forEach((v) => {
      if (!Number.isFinite(v.x)) return;
      svg('line', { x1: x(v.x), x2: x(v.x), y1: m.top, y2: H - m.bottom, class: v.className || 'stroke-gray', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }, plot);
      if (v.label) svg('text', { x: x(v.x) + 5, y: m.top + 12, 'font-size': 11, class: (v.textClass || 'label-muted') + ' halo', text: v.label }, el);
    });
    (cfg.hlines || []).forEach((h) => {
      if (!Number.isFinite(h.y)) return;
      svg('line', { x1: m.left, x2: W - m.right, y1: y(h.y), y2: y(h.y), class: h.className || 'stroke-gray', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }, plot);
      if (h.label) svg('text', { x: W - m.right - 4, y: y(h.y) - 6, 'text-anchor': 'end', 'font-size': 11, class: (h.textClass || 'label-muted') + ' halo', text: h.label }, el);
    });
    (cfg.curves || []).forEach((c) => {
      const N = c.samples || 160, pts = [];
      for (let i = 0; i <= N; i++) {
        const xv = x0 + ((x1 - x0) * i) / N, yv = c.fn(xv);
        if (Number.isFinite(yv)) pts.push(x(xv).toFixed(2) + ',' + y(Math.max(yd[0] - (yd[1] - yd[0]), Math.min(yd[1] + (yd[1] - yd[0]), yv))).toFixed(2));
      }
      svg('polyline', { points: pts.join(' '), fill: 'none', class: c.className || 'stroke-blue', 'stroke-width': 2, 'stroke-dasharray': c.dashed ? '6 4' : null }, plot);
    });
    (cfg.lines || []).forEach((l) => {
      const pts = l.points.filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
      svg('polyline', { points: pts.map((p) => x(p[0]).toFixed(2) + ',' + y(p[1]).toFixed(2)).join(' '), fill: 'none', class: l.className || 'stroke-blue', 'stroke-width': l.width || 2, 'stroke-dasharray': l.dashed ? '5 4' : null, 'stroke-linejoin': 'round' }, plot);
      if (l.dots) pts.forEach((p) => svg('circle', { cx: x(p[0]), cy: y(p[1]), r: 2.5, class: l.dotClass || 'fill-blue' }, plot));
    });
    (cfg.guides || []).forEach((g) => {
      if (!Number.isFinite(g.x) || !Number.isFinite(g.y)) return;
      const cls = g.className || 'stroke-gray';
      svg('line', { x1: x(g.x), x2: x(g.x), y1: y(g.y), y2: y(yAxisAt), class: cls, 'stroke-width': 1.2, 'stroke-dasharray': '3 3' }, plot);
      svg('line', { x1: m.left, x2: x(g.x), y1: y(g.y), y2: y(g.y), class: cls, 'stroke-width': 1.2, 'stroke-dasharray': '3 3' }, plot);
    });
    (cfg.points || []).forEach((p) => {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
      const inside = p.y >= yd[0] && p.y <= yd[1] && p.x >= x0 && p.x <= x1;
      const cy = y(Math.min(yd[1], Math.max(yd[0], p.y)));
      if (p.ring) svg('circle', { cx: x(p.x), cy, r: (p.r || 5) + 1, fill: 'none', class: p.className ? p.className.replace('fill-', 'stroke-') : 'stroke-blue', 'stroke-width': 2 }, el);
      else svg('circle', { cx: x(p.x), cy, r: p.r || 5, class: p.className || 'fill-blue', stroke: 'var(--bg)', 'stroke-width': 2, opacity: inside ? 1 : 0.5 }, el);
      if (p.label) {
        const right = x(p.x) < (W - m.right - 90);
        svg('text', { x: x(p.x) + (right ? 9 : -9), y: cy - 9, 'text-anchor': right ? 'start' : 'end', 'font-size': 11, class: (p.labelClass || 'mono') + ' halo', text: p.label }, el);
      }
    });
    return { x, y, yDomain: yd };
  }

  /* ------------------------------------------------------------ control dock */
  /* 'Controls'로 시작하는 조작 패널이 하나뿐이면 .widget 끝으로 옮겨 화면 아래에 고정한다.
     2열 grid 안에 있던 패널은 페이지가 한 화면보다 길 때만 옮긴다. ?dock=off 로 끌 수 있다. */
  function initControlDock() {
    if ((params.get('dock') || '').toLowerCase() === 'off') return;
    const cands = $all('.widget .panel').filter((p) => {
      const t = p.querySelector(':scope > .panel__title');
      return t && /^Controls/.test(t.textContent.trim()) && p.querySelector('input, button, select');
    });
    if (cands.length !== 1) return;
    const p = cands[0], widget = p.closest('.widget'), parent = p.parentElement;
    if (!widget) return;
    if (parent !== widget) {
      if (document.documentElement.scrollHeight <= window.innerHeight + 80) return;
      widget.appendChild(p);
      if (parent.classList.contains('grid-2') && parent.children.length === 1) parent.classList.add('grid--solo');
    } else if (p !== widget.lastElementChild) widget.appendChild(p);
    p.classList.add('panel--dock');
    const title = p.querySelector(':scope > .panel__title'), btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'dock-toggle'; title.appendChild(btn);
    let collapsed = false;
    try { collapsed = localStorage.getItem('rlw:dock-collapsed') === '1'; } catch (e) { /* storage 불가 */ }
    const apply = () => { p.classList.toggle('is-collapsed', collapsed); btn.textContent = collapsed ? '▴ 조작판 펼치기' : '▾ 접기'; btn.setAttribute('aria-expanded', String(!collapsed)); };
    btn.addEventListener('click', () => { collapsed = !collapsed; apply(); try { localStorage.setItem('rlw:dock-collapsed', collapsed ? '1' : '0'); } catch (e) { /* 무시 */ } });
    apply();
    window.dispatchEvent(new Event('resize'));
  }

  /* ------------------------------------------------------------ init */
  function onReady(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }
  onReady(() => { initThemeToggle(); initPageCopyButtons(); initControlDock(); });

  window.RLW = {
    isEmbed, params, $, $all, svg, clear, fmt, linearScale, niceTicks, niceDomain,
    control, Player, copy, copyButton, absUrl, embedUrl, barChart, lineChart, xyChart, onReady,
  };
})();
