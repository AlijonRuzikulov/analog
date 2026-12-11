/*
 * Umumiy ko'rinish yordamchilari: ikonkalar, belgi, son/narx/sana formatlari.
 * Kirish sahifasi ham, bo'limlar ham foydalanadi; AB.D (domen) chaqirilgan paytda olinadi.
 */
(function () {
    'use strict';
    var AB = window.AB, Geo = AB.Geo;

    /* ------------------------------------------------------------------ */
    /* Ikonkalar (fair-valuejs Lucide to'plami + qo'shimchalar)              */
    /* ------------------------------------------------------------------ */

    var sym = function (id, body) { return '<symbol id="i-' + id + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + body + '</symbol>'; };
    var EXTRA_ICONS =
        sym('archive', '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>') +
        sym('archive-restore', '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h2"/><path d="M20 8v11a2 2 0 0 1-2 2h-2"/><path d="m9 15 3-3 3 3"/><path d="M12 12v9"/>') +
        sym('truck', '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>') +
        sym('bus', '<path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/>') +
        sym('tractor', '<path d="m10 11 11 .9a1 1 0 0 1 .8 1.1l-.665 4.158a1 1 0 0 1-.988.842H20"/><path d="M16 18h-5"/><path d="M18 5a1 1 0 0 0-1 1v5.573"/><path d="M3 4h8.129a1 1 0 0 1 .99.863L13 11.246"/><path d="M4 11V4"/><path d="M7 15h.01"/><path d="M8 10.1V4"/><circle cx="18" cy="18" r="2"/><circle cx="7" cy="15" r="5"/>') +
        sym('forklift', '<path d="M12 12H5a2 2 0 0 0-2 2v5"/><circle cx="13" cy="19" r="2"/><circle cx="5" cy="19" r="2"/><path d="M8 19h3m5-17v17h6M6 12V7c0-1.1.9-2 2-2h3l5 5"/>') +
        sym('fuel', '<line x1="3" x2="15" y1="22" y2="22"/><line x1="4" x2="14" y1="9" y2="9"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/>') +
        sym('layout-grid', '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>') +
        sym('zap', '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>') +
        sym('images', '<path d="M18 22H4a2 2 0 0 1-2-2V6"/><path d="m22 13-1.296-1.296a2.41 2.41 0 0 0-3.408 0L11 18"/><circle cx="12" cy="8" r="2"/><rect width="16" height="16" x="6" y="2" rx="2"/>') +
        sym('maximize-2', '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/>') +
        sym('arrow-right-left', '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>');

    AB.icon = function (name, size, cls) {
        size = size || 18;
        return '<svg class="icon' + (cls ? ' ' + cls : '') + '" width="' + size + '" height="' + size + '" aria-hidden="true" focusable="false"><use href="#i-' + name + '"></use></svg>';
    };

    /** Qiyos belgisi: ikki halqa (ikki narx yonma-yon) va ularning kesishmasi — qiyos; o'ngdagi dum "Q" harfini beradi */
    var gid = 0;
    AB.NAME = 'Qiyos';
    AB.logo = function (size) {
        var id = 'qg' + (++gid);
        return '<svg class="mark" width="' + size + '" height="' + size + '" viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34d399"/><stop offset="1" stop-color="#8f7dff"/></linearGradient></defs>' +
            '<circle cx="14.5" cy="19" r="10.5" fill="none" stroke="currentColor" stroke-width="2.6"/><circle cx="24.5" cy="19" r="10.5" fill="none" stroke="currentColor" stroke-width="2.6"/>' +
            '<path d="M19.5 9.77A10.5 10.5 0 0 1 19.5 28.23A10.5 10.5 0 0 1 19.5 9.77Z" fill="url(#' + id + ')"/><path d="M30.6 26.6 36 32" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>';
    };
    AB.wordmark = function (size) { return '<span class="brand-mark">' + AB.logo(size || 30) + '<b>qiyos</b></span>'; };

    /* ------------------------------------------------------------------ */
    /* Ochiladigan ro'yxat (marka, model, kuzov…): yozib qidirish, guruhlar, */
    /* klaviatura. get() → [{ v, g (guruh), n (bazada nechta), mono }]       */
    /* ------------------------------------------------------------------ */

    var fold = function (t) { return String(t || '').toLowerCase().replace(/[‘’ʻʼ'`\s.\-()/]/g, ''); };
    var monogram = function (v) {
        var w = String(v).replace(/\(.*?\)/g, '').split(/[\s\-]+/).filter(Boolean);
        var t = w.length > 1 ? w[0][0] + w[1][0] : (w[0] || '?').slice(0, 2);
        var h = 0; for (var i = 0; i < v.length; i++) h = (h * 31 + v.charCodeAt(i)) % 360;
        return '<i class="mono" style="--h:' + h + '">' + U.esc(t.charAt(0).toUpperCase() + t.slice(1)) + '</i>';
    };
    var U = AB.U;
    AB.combo = function (input, get, opts) {
        if (input.dataset.comboOn) return;
        input.dataset.comboOn = '1';
        opts = opts || {};
        var wrap = document.createElement('div');
        wrap.className = 'combo';
        input.parentNode.insertBefore(wrap, input);
        wrap.appendChild(input);
        var btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'combo-btn'; btn.tabIndex = -1; btn.setAttribute('aria-label', 'Ro\'yxatni ochish');
        btn.innerHTML = AB.icon('chevron-down', 16);
        wrap.appendChild(btn);
        var list = document.createElement('div');
        list.className = 'combo-list'; list.id = (input.id || input.name) + '-list'; list.setAttribute('role', 'listbox'); list.hidden = true;
        wrap.appendChild(list);
        input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-controls', list.id); input.setAttribute('aria-expanded', 'false');
        input.setAttribute('autocomplete', 'off');
        var shown = [], focus = -1, quiet = false;
        function close() { list.hidden = true; list.innerHTML = ''; focus = -1; wrap.classList.remove('is-open'); input.setAttribute('aria-expanded', 'false'); }
        function reveal() {
            var o = list.querySelectorAll('.combo-option');
            o.forEach(function (x, i) { x.classList.toggle('is-focused', i === focus); });
            var c = o[focus]; if (!c) return;
            if (c.offsetTop < list.scrollTop + 30) list.scrollTop = c.offsetTop - 34;
            else if (c.offsetTop + c.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = c.offsetTop + c.offsetHeight - list.clientHeight + 6;
        }
        function open(all) {
            var items = get() || [], q = all ? '' : fold(input.value), cur = fold(input.value);
            shown = q ? items.filter(function (it) { return fold(it.v).indexOf(q) >= 0; }).sort(function (a, b) { return (fold(a.v).indexOf(q) === 0 ? 0 : 1) - (fold(b.v).indexOf(q) === 0 ? 0 : 1); }) : items;
            if (q) shown = shown.map(function (it) { return Object.assign({}, it, { g: null }); });
            focus = -1;
            var html = '', g = null;
            shown.forEach(function (it, i) {
                if (it.g && it.g !== g) { g = it.g; html += '<div class="combo-group">' + U.esc(g) + '</div>'; }
                var on = fold(it.v) === cur && cur;
                if (on) focus = i;
                html += '<button type="button" tabindex="-1" class="combo-option' + (on ? ' is-current' : '') + '" role="option" aria-selected="' + !!on + '" data-i="' + i + '">' +
                    (it.mono ? monogram(it.v) : '') + '<span>' + U.esc(it.v) + '</span>' + (it.n ? '<small>' + it.n + ' ta</small>' : '') + (on ? AB.icon('check', 15) : '') + '</button>';
            });
            list.innerHTML = html || '<div class="combo-empty">' + U.esc(opts.empty ? opts.empty() : 'Ro\'yxatda yo\'q.') + '</div>';
            list.hidden = false; wrap.classList.add('is-open'); input.setAttribute('aria-expanded', 'true');
            if (focus >= 0) reveal(); else list.scrollTop = 0;
        }
        function pick(i) {
            var it = shown[i]; if (!it) return;
            input.value = it.v; close();
            quiet = true;
            if (document.activeElement !== input) input.focus();
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
            quiet = false;
        }
        function move(step) {
            if (list.hidden) { open(true); return; }
            if (!shown.length) return;
            focus = focus < 0 ? (step > 0 ? 0 : shown.length - 1) : Math.max(0, Math.min(shown.length - 1, focus + step));
            reveal();
        }
        input.addEventListener('focus', function () { if (!quiet) open(true); });
        input.addEventListener('mousedown', function () { if (list.hidden && document.activeElement === input) open(true); });
        input.addEventListener('input', function () { if (!quiet) open(false); });
        input.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); move(e.key === 'ArrowDown' ? 1 : -1); }
            else if (e.key === 'Enter' && !list.hidden && focus >= 0) { e.preventDefault(); pick(focus); }
            else if (e.key === 'Escape' && !list.hidden) { e.preventDefault(); e.stopPropagation(); close(); }
            else if (e.key === 'Tab') close();
        });
        btn.addEventListener('mousedown', function (e) { e.preventDefault(); if (list.hidden) { if (document.activeElement !== input) input.focus(); else open(true); } else close(); });
        list.addEventListener('mousedown', function (e) { var o = e.target.closest('.combo-option'); e.preventDefault(); if (o) pick(+o.dataset.i); });
        input.addEventListener('blur', function () { setTimeout(function () { if (document.activeElement !== input) close(); }, 0); });
    };

    /** Ikonkalar to'plamini sahifaga qo'yadi */
    AB.sprite = function () {
        var holder = document.createElement('div');
        holder.style.display = 'none';
        holder.innerHTML = (window.FV_ICONS || '').replace('</svg>', EXTRA_ICONS + '</svg>');
        document.body.insertBefore(holder, document.body.firstChild);
    };

    /* ------------------------------------------------------------------ */
    /* Formatlar                                                            */
    /* ------------------------------------------------------------------ */

    var F = AB.F = {
        n: function (v, d) { return v === null || v === undefined || v === '' || !isFinite(v) ? '—' : Number(v).toLocaleString('ru-RU', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); },
        usd: function (v) { return v === null || v === undefined || !isFinite(v) ? '—' : '$' + F.n(v); },
        som: function (v) {
            if (v === null || v === undefined || !isFinite(v)) return '—';
            if (Math.abs(v) >= 1e9) return F.n(v / 1e9, 2) + ' mlrd so\'m';
            if (Math.abs(v) >= 1e6) return F.n(v / 1e6, 1) + ' mln so\'m';
            return F.n(v) + ' so\'m';
        },
        short: function (v) {
            if (v === null || v === undefined || !isFinite(v)) return '—';
            if (Math.abs(v) >= 1e6) return '$' + F.n(v / 1e6, 2) + ' mln';
            if (Math.abs(v) >= 1e4) return '$' + F.n(v / 1e3, 0) + ' ming';
            return F.usd(v);
        },
        pct: function (v, d) { return v === null || v === undefined || !isFinite(v) ? '—' : (v > 0 ? '+' : '') + F.n(v, d === undefined ? 1 : d) + ' %'; },
        date: function (d) { if (!d) return '—'; var p = String(d).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '.' + p[1] + '.' + p[0] : d; },
        month: function (m) { var names = ['yan', 'fev', 'mar', 'apr', 'may', 'iyun', 'iyul', 'avg', 'sen', 'okt', 'noy', 'dek']; var p = m.split('-'); return names[Number(p[1]) - 1] + ' ' + p[0].slice(2); },
        place: function (a) { return a.district_id ? Geo.districtName(a.district_id) : Geo.regionName(a.region_id); },
        placeFull: function (a) { return [a.district_id ? Geo.districtName(a.district_id) : null, a.region_id ? (a.region_id === 1 ? (a.district_id ? 'Toshkent sh.' : 'Toshkent shahri') : Geo.regionShort(a.region_id)) : null].filter(Boolean).join(', '); },
        price: function (a) { return a.price ? (a.currency === 'USD' ? F.usd(a.price) : F.som(a.price)) : '—'; },
        unit: function (r) { return AB.D.unit && r.$ && r.$.unit !== null ? F.usd(r.$.unit) + ' / ' + AB.D.unit.label : ''; },
        title: function (a) { return AB.D.title(a); }
    };
})();
