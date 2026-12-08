/*
 * Kichik SVG grafiklar: gorizontal ustunlar va chiziqli grafik (tooltip bilan).
 * Ranglar CSS o'zgaruvchilaridan: --series-1, --grid, --axis, --ink, --ink-2.
 */
(function () {
    'use strict';
    var AB = window.AB;
    var NS = 'http://www.w3.org/2000/svg';

    function el(name, attrs, parent) {
        var n = document.createElementNS(NS, name);
        Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
        if (parent) parent.appendChild(n);
        return n;
    }
    function text(parent, x, y, str, attrs) {
        var t = el('text', Object.assign({ x: x, y: y }, attrs || {}), parent);
        t.textContent = str;
        return t;
    }
    function niceMax(v) {
        if (!(v > 0)) return 1;
        var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p;
        return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
    }
    function compact(v) {
        if (v >= 1e9) return (v / 1e9).toFixed(v >= 1e10 ? 0 : 1).replace('.0', '') + ' mlrd';
        if (v >= 1e6) return (v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace('.0', '') + ' mln';
        if (v >= 1e4) return Math.round(v / 1e3) + 'K';
        return Math.round(v).toLocaleString('ru-RU');
    }

    /* Yagona tooltip */
    var tip;
    function tooltip() {
        if (tip) return tip;
        tip = document.createElement('div');
        tip.className = 'chart-tip';
        tip.setAttribute('role', 'status');
        document.body.appendChild(tip);
        return tip;
    }
    /** rows: [[qiymat, izoh], ...] — qiymat qalin, izoh ikkinchi darajali. */
    function showTip(evt, title, rows) {
        var t = tooltip();
        t.textContent = '';
        var h = document.createElement('div'); h.className = 'chart-tip-title'; h.textContent = title; t.appendChild(h);
        rows.forEach(function (r) {
            var line = document.createElement('div'); line.className = 'chart-tip-row';
            var b = document.createElement('strong'); b.textContent = r[0];
            var s = document.createElement('span'); s.textContent = r[1];
            line.appendChild(b); line.appendChild(s); t.appendChild(line);
        });
        t.style.display = 'block';
        var rect = evt.target.getBoundingClientRect ? evt.target.getBoundingClientRect() : null;
        var x = evt.clientX !== undefined && evt.clientX ? evt.clientX : (rect ? rect.left + rect.width / 2 : 0);
        var y = evt.clientY !== undefined && evt.clientY ? evt.clientY : (rect ? rect.top : 0);
        var w = t.offsetWidth, hgt = t.offsetHeight;
        var left = Math.min(window.innerWidth - w - 8, Math.max(8, x + 14));
        var top = y - hgt - 12 < 8 ? y + 16 : y - hgt - 12;
        t.style.left = left + 'px';
        t.style.top = top + 'px';
    }
    function hideTip() { if (tip) tip.style.display = 'none'; }

    AB.Chart = {
        compact: compact,
        /**
         * Gorizontal ustunlar. items: [{ label, value, tip: [[qiymat, izoh]], muted }]
         * opts: { format(v), unit }
         */
        hbar: function (host, items, opts) {
            opts = opts || {};
            host.textContent = '';
            if (!items.length) { host.innerHTML = '<p class="empty-note">Ma\'lumot yo\'q</p>'; return; }
            var fmt = opts.format || compact;
            var W = Math.max(280, host.clientWidth || 520), rowH = 30, bar = 18, padT = 6, labelW = Math.min(170, Math.round(W * 0.34)), valueW = 74;
            var H = padT + items.length * rowH + 22;
            var plotW = W - labelW - valueW - 8;
            var max = niceMax(Math.max.apply(null, items.map(function (i) { return i.value || 0; })));
            var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', height: H, role: 'img', 'aria-label': opts.label || '' }, host);
            // To'r chiziqlari: yozuvlar ustma-ust tushmasligi uchun kenglikka qarab 2 yoki 4 ta
            var ticks = plotW < 300 ? 2 : 4;
            for (var g = 0; g <= ticks; g++) {
                var gx = labelW + plotW * g / ticks;
                el('line', { x1: gx, x2: gx, y1: padT, y2: H - 20, class: g === 0 ? 'c-axis' : 'c-grid' }, svg);
                text(svg, gx, H - 6, fmt(max * g / ticks), { class: 'c-tick', 'text-anchor': g === 0 ? 'start' : 'middle' });
            }
            items.forEach(function (it, i) {
                var y = padT + i * rowH + (rowH - bar) / 2;
                var w = Math.max(2, plotW * (it.value || 0) / max);
                var lab = it.label.length > 24 ? it.label.slice(0, 23) + '…' : it.label;
                text(svg, labelW - 10, y + bar / 2 + 4, lab, { class: 'c-label', 'text-anchor': 'end' });
                // 4px yumaloq uch, asosi to'g'ri burchak
                var r = Math.min(4, w / 2);
                var d = 'M' + labelW + ',' + y + 'H' + (labelW + w - r) + 'Q' + (labelW + w) + ',' + y + ' ' + (labelW + w) + ',' + (y + r) +
                    'V' + (y + bar - r) + 'Q' + (labelW + w) + ',' + (y + bar) + ' ' + (labelW + w - r) + ',' + (y + bar) + 'H' + labelW + 'Z';
                el('path', { d: d, class: it.muted ? 'c-bar c-bar-muted' : 'c-bar' }, svg);
                text(svg, labelW + w + 6, y + bar / 2 + 4, fmt(it.value), { class: 'c-value' });
                var hit = el('rect', { x: 0, y: padT + i * rowH, width: W, height: rowH, class: 'c-hit', tabindex: 0, 'aria-label': it.label + ': ' + fmt(it.value) }, svg);
                var on = function (e) { hit.classList.add('is-hover'); showTip(e, it.label, it.tip || [[fmt(it.value), opts.unit || '']]); };
                hit.addEventListener('pointermove', on);
                hit.addEventListener('focus', on);
                hit.addEventListener('pointerleave', function () { hit.classList.remove('is-hover'); hideTip(); });
                hit.addEventListener('blur', function () { hit.classList.remove('is-hover'); hideTip(); });
                if (it.onClick) { hit.style.cursor = 'pointer'; hit.addEventListener('click', it.onClick); }
            });
        },

        /**
         * Chiziqli grafik. points: [{ x: '2026-03', label: 'Mart 2026', y, tip: [[qiymat, izoh]] }]
         */
        line: function (host, points, opts) {
            opts = opts || {};
            host.textContent = '';
            if (points.length < 2) { host.innerHTML = '<p class="empty-note">Trend uchun kamida 2 oylik ma\'lumot kerak</p>'; return; }
            var fmt = opts.format || compact;
            var W = Math.max(280, host.clientWidth || 520), H = opts.height || 220, padL = 52, padR = 56, padT = 12, padB = 26;
            var ys = points.map(function (p) { return p.y; });
            var max = niceMax(Math.max.apply(null, ys) * 1.05);
            var minRaw = Math.min.apply(null, ys);
            var min = minRaw > max * 0.5 ? Math.floor(minRaw * 0.9 / (max / 10)) * (max / 10) : 0;
            var X = function (i) { return padL + (W - padL - padR) * i / (points.length - 1); };
            var Y = function (v) { return padT + (H - padT - padB) * (1 - (v - min) / (max - min)); };
            var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', height: H, role: 'img', 'aria-label': opts.label || '' }, host);
            for (var g = 0; g <= 4; g++) {
                var v = min + (max - min) * g / 4, gy = Y(v);
                el('line', { x1: padL, x2: W - padR, y1: gy, y2: gy, class: g === 0 ? 'c-axis' : 'c-grid' }, svg);
                text(svg, padL - 8, gy + 4, fmt(v), { class: 'c-tick', 'text-anchor': 'end' });
            }
            var step = Math.max(1, Math.ceil(points.length / Math.floor((W - padL - padR) / 64)));
            var lastI = points.length - 1;
            points.forEach(function (p, i) {
                // Oxirgi oy yozuvi oldingisiga juda yaqin bo'lsa, chiqarilmaydi.
                var show = i % step === 0 || (i === lastI && lastI % step >= Math.max(1, step * 0.6));
                if (show) text(svg, X(i), H - 8, p.short || p.x, { class: 'c-tick', 'text-anchor': 'middle' });
            });
            var area = 'M' + X(0) + ',' + Y(min) + points.map(function (p, i) { return 'L' + X(i) + ',' + Y(p.y); }).join('') + 'L' + X(points.length - 1) + ',' + Y(min) + 'Z';
            el('path', { d: area, class: 'c-area' }, svg);
            el('path', { d: points.map(function (p, i) { return (i ? 'L' : 'M') + X(i) + ',' + Y(p.y); }).join(''), class: 'c-line' }, svg);
            var last = points[points.length - 1];
            el('circle', { cx: X(points.length - 1), cy: Y(last.y), r: 4.5, class: 'c-dot' }, svg);
            text(svg, X(points.length - 1) + 9, Y(last.y) + 4, fmt(last.y), { class: 'c-value' });
            var cross = el('line', { x1: 0, x2: 0, y1: padT, y2: H - padB, class: 'c-cross', visibility: 'hidden' }, svg);
            var hover = el('circle', { cx: 0, cy: 0, r: 4.5, class: 'c-dot', visibility: 'hidden' }, svg);
            var hit = el('rect', { x: padL, y: padT, width: W - padL - padR, height: H - padT - padB, class: 'c-hit', tabindex: 0, 'aria-label': opts.label || '' }, svg);
            var focusIdx = points.length - 1;
            function at(i, e) {
                var p = points[i];
                cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); cross.setAttribute('visibility', 'visible');
                hover.setAttribute('cx', X(i)); hover.setAttribute('cy', Y(p.y)); hover.setAttribute('visibility', 'visible');
                showTip(e, p.label || p.x, p.tip || [[fmt(p.y), '']]);
            }
            hit.addEventListener('pointermove', function (e) {
                var box = svg.getBoundingClientRect(), sx = (e.clientX - box.left) * W / box.width;
                var i = Math.round((sx - padL) / ((W - padL - padR) / (points.length - 1)));
                focusIdx = Math.max(0, Math.min(points.length - 1, i));
                at(focusIdx, e);
            });
            hit.addEventListener('keydown', function (e) {
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                    focusIdx = Math.max(0, Math.min(points.length - 1, focusIdx + (e.key === 'ArrowLeft' ? -1 : 1)));
                    var box = svg.getBoundingClientRect();
                    at(focusIdx, { clientX: box.left + X(focusIdx) * box.width / W, clientY: box.top + Y(points[focusIdx].y) * box.height / H });
                    e.preventDefault();
                }
            });
            hit.addEventListener('focus', function () { var box = svg.getBoundingClientRect(); at(focusIdx, { clientX: box.left + X(focusIdx) * box.width / W, clientY: box.top + Y(points[focusIdx].y) * box.height / H }); });
            var off = function () { cross.setAttribute('visibility', 'hidden'); hover.setAttribute('visibility', 'hidden'); hideTip(); };
            hit.addEventListener('pointerleave', off);
            hit.addEventListener('blur', off);
        },
        hide: hideTip
    };
})();
