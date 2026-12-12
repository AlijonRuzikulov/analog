/*
 * Sayt karkasi: sarlavha va menyu, marshrutlash, umumiy komponentlar,
 * Bosh sahifa, Katalog (kartochka / jadval / xarita) va analog sahifasi.
 * Ikkala sayt uchun bir xil; farqlar — AB.D (domen) da.
 */
(function () {
    'use strict';
    var AB = window.AB, U = AB.U, Geo = AB.Geo, S = AB.Stats, E = AB.Enum, D = AB.D, esc = U.esc;

    var icon = AB.icon, F = AB.F;

    AB.toast = function (msg, tone) {
        var t = document.createElement('div');
        t.className = 'toast toast-float toast-' + (tone || 'success');
        t.setAttribute('role', tone === 'error' ? 'alert' : 'status');
        t.innerHTML = icon(tone === 'error' ? 'triangle-alert' : 'circle-check', 18) + '<span></span>';
        t.lastChild.textContent = msg;
        document.body.appendChild(t);
        setTimeout(function () { t.classList.add('is-hidden'); }, 3200);
        setTimeout(function () { t.remove(); }, 3600);
    };
    /** Server so'rovi bajarilmadi: xabarni ko'rsatadi. */
    AB.fail = function (err) { AB.toast(err.message, 'error'); };
    AB.copy = function (text, ok) {
        (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { AB.toast(ok || 'Nusxalandi'); }, function () { AB.toast('Nusxalab bo\'lmadi', 'error'); });
    };

    AB.options = function (list, value, empty) {
        return (empty !== undefined ? '<option value="">' + esc(empty) + '</option>' : '') + list.map(function (o) {
            var k = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o;
            return '<option value="' + esc(k) + '"' + (String(value) === String(k) ? ' selected' : '') + '>' + esc(l) + '</option>';
        }).join('');
    };
    AB.regionOptions = function (value, empty) { return AB.options(Geo.regions.map(function (r) { return [r.id, r.name_uz]; }), value, empty); };
    AB.districtOptions = function (rid, value, empty) { return AB.options(rid ? Geo.districtsOf(rid).map(function (d) { return [d.id, d.name_uz]; }) : [], value, empty); };
    AB.catOptions = function (value, empty) { return AB.options(D.categories.map(function (c) { return [c.id, c.label]; }), value, empty); };

    var maps = [];
    AB.map = function (node, center, zoom, opts) {
        if (!window.L) { node.innerHTML = '<p class="empty-note">Xarita kutubxonasi yuklanmadi.</p>'; return null; }
        var m = L.map(node, Object.assign({ scrollWheelZoom: false }, opts || {})).setView(center || [41.3, 64.6], zoom || 6);
        m.attributionControl.setPrefix('Leaflet');
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap', className: 'map-tiles-soft' }).addTo(m);
        maps.push(m);
        return m;
    };
    AB.pin = function () { return L.divIcon({ className: 'map-pin', html: '<span></span>', iconSize: [28, 40], iconAnchor: [14, 40] }); };
    AB.cssVar = function (name) { return getComputedStyle(document.body).getPropertyValue(name).trim(); };

    /** Rasm bo'lmasa — yozuvning o'zidan chizilgan chizma; kichik joyda (mini) — toifa belgisi. */
    AB.drawing = function (a) { return '<span class="ph-art">' + AB.Art.of(a) + '</span>'; };
    AB.media = function (a, size) {
        var ph = (a.photos || [])[0], mini = size === 'mini';
        return '<span class="ph' + (ph ? ' has-photo' : '') + '">' + (ph ? '<img alt="" data-photo="' + esc(ph) + '" data-size="thumb">' : mini ? '<span class="ph-ico">' + icon(D.category(a.category).icon, 20) + '</span>' : AB.drawing(a)) + '</span>';
    };

    /* ------------------------------------------------------------------ */
    /* Komponentlar                                                         */
    /* ------------------------------------------------------------------ */

    var X = AB.X = {
        card: function (p, body) {
            var head = p.title || p.actions ? '<header class="card-head"><div><h2 class="card-title">' + (p.icon ? icon(p.icon) : '') + esc(p.title || '') + '</h2>' +
                (p.sub ? '<p class="card-sub">' + p.sub + '</p>' : '') + '</div>' + (p.actions ? '<div class="card-actions">' + p.actions + '</div>' : '') + '</header>' : '';
            return '<section class="card' + (p.cls ? ' ' + p.cls : '') + '"' + (p.attrs || '') + '>' + head + (p.flush ? body || '' : '<div class="card-body">' + (body || '') + '</div>') + '</section>';
        },
        field: function (p) {
            return '<div class="field span-' + (p.span || 3) + (p.cls ? ' ' + p.cls : '') + '"' + (p.attrs || '') + '>' + (p.label !== null ? '<label' + (p.id ? ' for="' + p.id + '"' : '') + '>' + esc(p.label || '') + (p.req ? '<span class="req">*</span>' : '') + '</label>' : '') +
                p.control + (p.hint ? '<p class="field-hint">' + p.hint + '</p>' : '') + '</div>';
        },
        input: function (name, value, attrs) {
            return '<input class="input" id="f-' + name + '" name="' + name + '" value="' + esc(value === null || value === undefined ? '' : value) + '" ' + (attrs || '') + '>';
        },
        select: function (name, options, attrs) { return '<select class="input" id="f-' + name + '" name="' + name + '" ' + (attrs || '') + '>' + options + '</select>'; },
        checks: function (name, list, checked) {
            return '<div class="check-grid is-compact">' + list.map(function (c) {
                var k = Array.isArray(c) ? c[0] : c, l = Array.isArray(c) ? c[1] : c, on = (checked || []).indexOf(k) >= 0;
                return '<label class="check"><input type="checkbox" name="' + name + '" value="' + esc(k) + '"' + (on ? ' checked' : '') + '><span class="check-box">' + icon('check', 14) + '</span><span>' + esc(l) + '</span></label>';
            }).join('') + '</div>';
        },
        check: function (name, label, on) {
            return '<label class="check"><input type="checkbox" name="' + name + '" value="1"' + (on ? ' checked' : '') + '><span class="check-box">' + icon('check', 14) + '</span><span>' + esc(label) + '</span></label>';
        },
        empty: function (p) {
            return '<div class="empty"><span class="empty-icon">' + icon(p.icon || 'inbox', 26) + '</span><p class="empty-title">' + esc(p.title || 'Hech narsa topilmadi') + '</p>' +
                (p.text ? '<p class="empty-text">' + esc(p.text) + '</p>' : '') + (p.slot || '') + '</div>';
        },
        detail: function (label, value, wide) {
            var dd = value === null || value === undefined || value === '' || value === '—' ? '<span class="muted">—</span>' : value;
            return '<div class="detail' + (wide ? ' detail-wide' : '') + '"><dt>' + esc(label) + '</dt><dd>' + dd + '</dd></div>';
        },
        stat: function (p) {
            return '<div class="card stat"><span class="stat-icon ' + (p.tone || '') + '">' + icon(p.icon, 22) + '</span><div><p class="stat-label">' + esc(p.label) + '</p>' +
                '<p class="stat-value">' + p.value + '</p><p class="stat-note">' + (p.note || '') + '</p></div></div>';
        },
        pagination: function (total, page, per, href) {
            var last = Math.max(1, Math.ceil(total / per));
            if (last <= 1) return '';
            var from = (page - 1) * per + 1, to = Math.min(total, page * per);
            var nums = [], add = function (n) { if (nums.indexOf(n) < 0) nums.push(n); };
            add(1); for (var i = Math.max(2, page - 2); i <= Math.min(last - 1, page + 2); i++) add(i); add(last);
            var html = '<nav class="pagination" aria-label="Sahifalar"><p class="pagination-info">' + F.n(from) + '–' + F.n(to) + ' / ' + F.n(total) + '</p><ul>';
            html += '<li>' + (page > 1 ? '<a class="page-link" href="' + esc(href(page - 1)) + '" rel="prev" aria-label="Oldingi">' + icon('chevron-left', 16) + '</a>' : '<span class="page-link is-disabled">' + icon('chevron-left', 16) + '</span>') + '</li>';
            nums.forEach(function (n, k) {
                if (k && n - nums[k - 1] > 1) html += '<li><span class="page-link is-gap">…</span></li>';
                html += '<li>' + (n === page ? '<span class="page-link is-active" aria-current="page">' + n + '</span>' : '<a class="page-link" href="' + esc(href(n)) + '">' + n + '</a>') + '</li>';
            });
            html += '<li>' + (page < last ? '<a class="page-link" href="' + esc(href(page + 1)) + '" rel="next" aria-label="Keyingi">' + icon('chevron-right', 16) + '</a>' : '<span class="page-link is-disabled">' + icon('chevron-right', 16) + '</span>') + '</li></ul></nav>';
            return html;
        },
        alert: function (tone, html) {
            var ic = { info: 'info', warning: 'triangle-alert', success: 'circle-check', danger: 'circle-x' }[tone] || 'info';
            return '<div class="alert alert-' + tone + '" role="' + (tone === 'warning' || tone === 'danger' ? 'alert' : 'status') + '">' + icon(ic, 18) + '<div>' + html + '</div></div>';
        },
        /** Sahifa sarlavhasi: yo'l (crumbs), nom, izoh, amallar */
        head: function (p) {
            return '<div class="page-top"><div class="wrap">' +
                '<nav class="crumbs" aria-label="Yo\'l"><a href="' + PORTAL + '">Qiyos</a><span>/</span><a href="#/katalog">' + esc(D.section) + '</a>' + (p.crumbs || []).map(function (c) { return '<span>/</span>' + (c[1] ? '<a href="' + esc(c[1]) + '">' + esc(c[0]) + '</a>' : '<b>' + esc(c[0]) + '</b>'); }).join('') + '</nav>' +
                '<div class="page-top-row"><div class="page-top-copy"><h1 class="page-h1">' + esc(p.title) + '</h1>' + (p.sub ? '<div class="page-lead">' + p.sub + '</div>' : '') + '</div>' +
                (p.actions ? '<div class="page-top-actions">' + p.actions + '</div>' : '') + '</div></div></div>';
        },
        catChip: function (cat) { var c = D.category(cat); return '<span class="cat-chip" style="--c:' + c.color + '">' + icon(c.icon, 14) + esc(c.short) + '</span>'; },
        /** Analog kartochkasi (katalog, bosh sahifa, o'xshashlar) */
        acard: function (r, opts) {
            opts = opts || {};
            var href = '#/analog/' + r.id, specs = D.specs(r).slice(0, opts.compact ? 3 : 5), tags = [];
            if (r.deal === 'sale') tags.push('<span class="tag tag-sale">Bitim</span>');
            if (r.status === 'archived') tags.push('<span class="tag tag-muted">Arxivda</span>');
            if (r.$ && r.$.outlierOf) tags.push('<span class="tag tag-warn" title="Guruh medianasi: ' + F.usd(r.$.outlierOf) + '">Chetga chiqqan</span>');
            var n = (r.photos || []).length;
            return '<article class="acard' + (opts.picked ? ' is-picked' : '') + '"><div class="acard-media">' + AB.media(r) + '<span class="acard-tags">' + tags.join('') + '</span>' +
                (n > 1 ? '<span class="acard-count">' + icon('images', 13) + n + '</span>' : '') + '</div>' +
                (opts.select ? '<label class="acard-pick" title="Tanlash"><input type="checkbox" data-sel="' + r.id + '"' + (opts.picked ? ' checked' : '') + ' aria-label="Tanlash #' + r.id + '"><span>' + icon('check', 15) + '</span></label>' : '') +
                '<div class="acard-body"><h3 class="acard-title"><a href="' + href + '">' + esc(F.title(r)) + '</a></h3><p class="acard-place">' + esc(F.placeFull(r) || '—') + '</p>' +
                (specs.length ? '<ul class="acard-specs">' + specs.map(function (s) { return '<li>' + esc(s[1]) + '</li>'; }).join('') + '</ul>' : '') + '</div>' +
                '<div class="acard-foot"><div class="acard-price"><b>' + (r.$ && r.$.usd !== null ? F.usd(r.$.usd) : F.price(r)) + '</b>' +
                '<small>' + (D.unit ? F.unit(r) : (r.$ && r.$.uzs ? F.som(r.$.uzs) : '')) + '</small></div>' +
                '<span class="acard-date">' + (r.listed_at ? F.date(r.listed_at) : 'sanasiz') + '</span></div></article>';
        }
    };

    /* ------------------------------------------------------------------ */
    /* Marshrutlash: #/sahifa/arg?kalit=qiymat                               */
    /* ------------------------------------------------------------------ */

    AB.parse = function () {
        var h = location.hash.replace(/^#\/?/, ''), qi = h.indexOf('?');
        var path = qi >= 0 ? h.slice(0, qi) : h, qs = qi >= 0 ? h.slice(qi + 1) : '', query = {};
        qs.split('&').forEach(function (p) {
            if (!p) return;
            var kv = p.split('=');
            try { query[decodeURIComponent(kv[0])] = decodeURIComponent((kv[1] || '').replace(/\+/g, ' ')); } catch (e) { /* buzuq havola */ }
        });
        return { parts: path.split('/').filter(Boolean), query: query };
    };
    AB.href = function (path, query) {
        var qs = Object.keys(query || {}).filter(function (k) { var v = query[k]; return v !== '' && v !== null && v !== undefined && v !== false; })
            .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(query[k]); }).join('&');
        return '#/' + path + (qs ? '?' + qs : '');
    };
    AB.go = function (hash) { if (location.hash === hash) route(); else location.hash = hash; };
    AB.rerender = function () { route(); };

    var state = AB.state = { sel: {}, dash: {} };
    /** Kirish sahifasi (ikki bo'lim tanlanadigan joy) */
    var PORTAL = AB.PORTAL = D.portal || '../';
    var pages = AB.pages = {};

    /* ------------------------------------------------------------------ */
    /* Karkas: sarlavha va pastki qism                                       */
    /* ------------------------------------------------------------------ */

    var NAV = [['katalog', 'Katalog', 'layout-grid'], ['import', 'Import', 'file-spreadsheet'], ['sozlamalar', 'Sozlamalar', 'settings']];

    function rateHtml() {
        var st = AB.Store.settings();
        return '<button class="rate" type="button" data-rate-refresh title="Markaziy bank kursi — yangilash"><span>1 USD · Markaziy bank</span><b>' + (st.usd_rate ? F.n(st.usd_rate, 2) : '—') + '<small> so\'m</small></b>' + icon('refresh-cw', 14) + '</button>';
    }
    /** Chap menyu: belgi, ikki bo'lim, sahifalar, kurs */
    function header() {
        return '<aside class="side" id="site-nav" aria-label="Menyu"><div class="side-top"><a class="brand" href="' + PORTAL + '" aria-label="Qiyos — bosh sahifa">' + AB.wordmark(30) + '</a>' +
            '<button class="icon-btn side-close" type="button" data-nav-toggle aria-label="Menyuni yopish">' + icon('x', 20) + '</button></div>' +
            secSwitch() +
            '<a class="side-add" href="#/qoshish">' + icon('plus', 17) + '<span>Yangi yozuv</span><kbd>N</kbd></a>' +
            '<p class="side-label">' + esc(D.section) + '</p>' +
            '<nav class="side-nav">' + NAV.map(function (n) { return '<a href="#/' + n[0] + '" data-nav="' + n[0] + '">' + icon(n[2], 18) + '<span>' + n[1] + '</span></a>'; }).join('') + '</nav>' +
            '<div class="side-foot"><div id="rate-slot">' + rateHtml() + '</div>' +
            '<div class="side-tools"><button type="button" data-csv-all>' + icon('file-spreadsheet', 15) + ' Excel</button><button type="button" data-backup>' + icon('download', 15) + ' Zaxira</button></div></div></aside>' +
            '<div class="side-scrim" data-nav-toggle aria-hidden="true"></div>';
    }
    /** Ikki bo'lim: Ko'chmas mulk | Mashina va texnika */
    function secSwitch() {
        var list = [{ id: D.id, label: D.section, icon: D.siteIcon, href: '#/katalog', on: true, order: D.order }, { id: D.id === 'vehicles' ? 'realestate' : 'vehicles', label: D.other.label, icon: D.other.icon, href: D.other.href + '#/katalog', on: false, order: D.other.order }]
            .sort(function (a, b) { return a.order - b.order; });
        return '<nav class="side-sec" aria-label="Bo\'limlar">' + list.map(function (x) {
            return '<a class="ss-' + x.id + (x.on ? ' is-active' : '') + '" href="' + esc(x.href) + '"' + (x.on ? ' aria-current="true"' : '') + '><i>' + icon(x.icon, 17) + '</i><span>' + esc(x.label) + '</span></a>';
        }).join('') + '</nav>';
    }
    /** Yuqori qator: qidiruv va tez amallar */
    function topbar() {
        return '<header class="topbar" id="site-header"><button class="icon-btn nav-toggle" type="button" data-nav-toggle aria-label="Menyu" aria-expanded="false">' + icon('menu', 22) + '</button>' +
            '<a class="brand brand-sm" href="' + PORTAL + '" aria-label="Qiyos — bosh sahifa">' + AB.wordmark(26) + '</a>' +
            '<form class="top-search" role="search" data-search>' + icon('search', 17) + '<input type="search" name="q" autocomplete="off" placeholder="' + (D.id === 'vehicles' ? 'Marka, model yoki hudud' : 'Mo\'ljal, manzil yoki #raqam') + ' bo\'yicha qidirish" aria-label="Qidirish"><kbd>/</kbd></form>' +
            '<div class="top-tools"><a class="top-sec ts-' + D.id + '" href="#/katalog">' + icon(D.siteIcon, 15) + '<span>' + esc(D.section) + '</span></a>' +
            '<a class="btn btn-primary top-add" href="#/qoshish">' + icon('plus', 16) + '<span>Yangi yozuv</span></a></div></header>';
    }
    function footer() {
        return '<footer class="site-footer"><div class="wrap footer-row"><span class="brand">' + AB.wordmark(22) + '</span><span>© ' + new Date().getFullYear() + ' Qiyos · ' + esc(D.tagline) + '</span>' +
            '<span class="grow"></span><a href="' + esc(D.other.href) + '#/katalog">' + esc(D.other.label) + ' ' + icon('arrow-right', 14) + '</a>' +
            '<a href="https://fair-valuejs.greenleaftr.workers.dev/" target="_blank" rel="noopener">Fair Value ' + icon('arrow-up-right', 14) + '</a>' +
            '<span class="muted-light">Kurs: cbu.uz · Xarita: © OpenStreetMap · Yozuvlar umumiy bazada</span></div></footer>';
    }
    function markNav(key) {
        document.querySelectorAll('[data-nav]').forEach(function (a) { a.classList.toggle('is-active', a.dataset.nav === key); });
    }
    AB.view = function (p) {
        document.title = (p.title ? p.title + ' — ' : '') + D.name;
        markNav(p.nav || '');
    };
    AB.refreshChrome = function () { var s = document.getElementById('rate-slot'); if (s) s.innerHTML = rateHtml(); };

    var lastPath = null;
    function route() {
        var r = AB.parse(), name = r.parts[0] || '', args = r.parts.slice(1);
        var alias = { '': 'katalog', dashboard: 'katalog', tahlil: 'katalog', qiyosiy: 'katalog', analoglar: 'katalog', bosh: 'katalog' }; // olib tashlangan sahifalar → katalog
        if (name in alias) name = alias[name];
        var main = document.getElementById('main');
        maps.forEach(function (m) { try { m.remove(); } catch (e) { /* */ } });
        maps = [];
        document.body.classList.remove('nav-open');
        var key = name;
        var fn = pages[key] || pages.notfound;
        main.innerHTML = '';
        main.className = 'site-main page-' + key;
        try { fn(main, args, r.query); } catch (err) {
            console.error(err);
            main.innerHTML = '<div class="wrap section">' + X.alert('danger', 'Sahifani ko\'rsatishda xato: ' + esc(err.message)) + '</div>';
        }
        if (AB.Photos) AB.Photos.hydrate(main);
        var path = r.parts.join('/');
        if (path !== lastPath) window.scrollTo(0, 0);
        lastPath = path;
    }

    /** Brauzerda hali nusxa yo'q va server javobi kutilmoqda (birinchi ochilish). */
    AB.waiting = function () { return !AB.Store.data.synced_at && AB.Store.online !== false; };
    /** Yozuv topilmadi (yoki hali serverdan kelmagan). */
    AB.missing = function (main, id) {
        var wait = AB.waiting();
        AB.view({ title: wait ? 'Yuklanmoqda' : 'Topilmadi', nav: 'katalog' });
        main.innerHTML = X.head({ crumbs: [['Katalog', '#/katalog']], title: wait ? 'Yuklanmoqda…' : 'Yozuv topilmadi' }) + '<div class="wrap section">' +
            (wait ? X.empty({ icon: 'refresh-cw', title: 'Umumiy bazadan yuklanmoqda…' }) : X.empty({ icon: 'circle-help', title: 'Yozuv #' + esc(id) + ' topilmadi', text: 'O\'chirilgan bo\'lishi mumkin.', slot: '<a class="btn" href="#/katalog">Katalogga qaytish</a>' })) + '</div>';
    };
    /** Serverdan yangilarini oladi; o'zgarish bo'lsa sahifa qayta chiziladi (forma to'ldirilayotgan bo'lsa — yo'q). */
    AB.sync = function (quiet) {
        var free = function () {
            var el = document.activeElement;
            return !document.getElementById('analog-form') && !(el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.closest('#main'));
        };
        var first = !AB.Store.data.synced_at; // sahifada "yuklanmoqda" turibdi
        return AB.Store.sync().then(function (n) {
            if ((n || first) && free()) route();
            return n;
        }, function (err) {
            if (!AB.Store.data.synced_at && free()) route(); // "yuklanmoqda" o'rniga aloqa yo'qligi
            if (!quiet) AB.fail(err);
        });
    };

    pages.notfound = function (main) {
        AB.view({ title: 'Topilmadi' });
        main.innerHTML = '<div class="wrap section">' + X.empty({ icon: 'circle-help', title: 'Sahifa topilmadi', slot: '<a class="btn btn-primary" href="#/katalog">Katalog</a> <a class="btn" href="' + PORTAL + '">Bosh sahifa</a>' }) + '</div>';
    };


    /* ------------------------------------------------------------------ */
    /* Katalog                                                               */
    /* ------------------------------------------------------------------ */

    var QUALITY = AB.QUALITY = [
        ['unusable', 'circle-x', 'q-bad', 'To\'liq emas', 'Narx yoki o\'lchovi yo\'q / kurs yo\'q'],
        ['outliers', 'triangle-alert', 'q-warn', 'Chetga chiqqan narx', 'Guruh medianasidan ±' + '%'],
        ['duplicates', 'copy', 'q-warn', 'Takroriy', 'Bir xil toifa, hudud, narx va o\'lchov'],
        ['noDate', 'calendar', 'q-warn', 'Sanasiz', 'Bozor sharoiti tuzatilmaydi'],
        ['stale', 'clock', 'q-warn', 'Eskirgan', 'Arxivlash tavsiya etiladi'],
        ['noDistrict', 'map-pin', 'q-warn', 'Tumani yo\'q', 'O\'xshash obyektlarga kirmaydi'],
        ['noRate', 'banknote', 'q-ok', 'Kursi joriy', 'Sana bo\'yicha kurs yozilmagan'],
        ['noPhoto', 'image', 'q-ok', 'Rasmsiz', 'Kartochkada toifa rasmi ko\'rinadi']
    ].concat(D.map ? [['noCoords', 'locate-fixed', 'q-ok', 'Koordinatasiz', 'Tuman markazi olinadi']] : []);

    var PER = { grid: 24, table: 40 };

    function catalogFilter(q) {
        var f = { category: q.cat, q: q.q, region_id: q.region, district_id: q.district, deal: q.deal, status: q.status || '', from: q.from, to: q.to, priceMin: q.pmin, priceMax: q.pmax, eq: {}, range: {} };
        D.filters.forEach(function (k) { if (q['f_' + k]) f.eq[k] = q['f_' + k]; });
        D.ranges.forEach(function (r) { if (q[r.key + '_min'] || q[r.key + '_max']) f.range[r.key] = [q[r.key + '_min'], q[r.key + '_max']]; });
        return f;
    }
    function sortRows(rows, sort) {
        var by = {
            date: function (a, b) { return (b.listed_at || '').localeCompare(a.listed_at || '') || b.id - a.id; },
            'new': function (a, b) { return (b.created_at || '').localeCompare(a.created_at || '') || b.id - a.id; },
            price: function (a, b) { return (a.$.usd || 9e15) - (b.$.usd || 9e15); },
            '-price': function (a, b) { return (b.$.usd || 0) - (a.$.usd || 0); },
            unit: function (a, b) { return (a.$.unit || 9e15) - (b.$.unit || 9e15); },
            '-unit': function (a, b) { return (b.$.unit || 0) - (a.$.unit || 0); },
            '-measure': function (a, b) { return (b.$.measure || 0) - (a.$.measure || 0); },
            year: function (a, b) { return (a.year_made || 9999) - (b.year_made || 9999); },
            '-year': function (a, b) { return (b.year_made || 0) - (a.year_made || 0); },
            mileage: function (a, b) { return (U.has(a.mileage) ? a.mileage : 9e15) - (U.has(b.mileage) ? b.mileage : 9e15); }
        };
        return rows.sort(by[sort] || by.date);
    }

    pages.katalog = function (main, args, q) {
        var cat = q.cat && D.categories.some(function (c) { return c.id === q.cat; }) ? D.category(q.cat) : null;
        AB.view({ title: cat ? cat.label : 'Katalog', nav: 'katalog' });
        var view = q.view === 'table' || (q.view === 'map' && D.map) ? q.view : 'grid';
        var all = AB.prepared();
        var qual = AB.Quality.run(AB.filter(all, { status: 'all' }));
        var outlierOf = {};
        qual.outliers.forEach(function (r) { outlierOf[r.id] = r.$.outlierOf; });
        all.forEach(function (r) { if (outlierOf[r.id]) r.$.outlierOf = outlierOf[r.id]; });
        var rows = AB.filter(all, catalogFilter(q));
        if (q.quality && qual[q.quality]) { var ids = {}; qual[q.quality].forEach(function (r) { ids[r.id] = true; }); rows = rows.filter(function (r) { return ids[r.id]; }); }
        sortRows(rows, q.sort || 'date');
        var per = PER[view] || 24, page = Math.max(1, Math.min(Number(q.page) || 1, Math.ceil(rows.length / per) || 1));
        var shown = view === 'map' ? rows : rows.slice((page - 1) * per, page * per);
        var link = function (extra) { return AB.href('katalog', Object.assign({}, q, { page: '' }, extra)); };
        var catCount = {}; AB.filter(all, Object.assign(catalogFilter(q), { category: '' })).forEach(function (r) { catCount[r.category] = (catCount[r.category] || 0) + 1; });
        var active = Object.keys(q).filter(function (k) { return ['view', 'sort', 'page', 'cat'].indexOf(k) < 0 && q[k]; }).length;

        var med = S.median(rows.map(function (r) { return r.$.unit; })), fresh = rows.filter(function (r) { return r.listed_at && r.listed_at >= U.ago(1); }).length;
        var h = X.head({ crumbs: [[cat ? cat.label : 'Katalog']], title: cat ? cat.label : 'Katalog', art: cat ? AB.Art.of(rows.filter(function (r) { return r.floors_total > 2 || D.id === 'vehicles'; })[0] || rows[0] || { category: cat.id }) : AB.Art.hero(D.id),
            sub: '<span class="head-facts"><span><b>' + F.n(rows.length) + '</b> ta yozuv</span>' + (med !== null ? '<span>median ' + (D.unit ? '1 m² <b>' + F.usd(med) : 'narx <b>' + F.short(med)) + '</b></span>' : '') + (fresh ? '<span>oxirgi oyda <b>' + F.n(fresh) + '</b></span>' : '') + (active ? '<span><b>' + active + '</b> ta filtr qo\'yilgan</span>' : '') + '</span>' });
        h += '<div class="wrap section-tight"><div class="cat-tabs" role="tablist">' +
            '<a class="cat-tab' + (cat ? '' : ' is-active') + '" href="' + link({ cat: '' }) + '">' + icon('layout-grid', 15) + 'Hammasi <em>' + F.n(Object.keys(catCount).reduce(function (s, k) { return s + catCount[k]; }, 0)) + '</em></a>' +
            D.categories.map(function (c) { return '<a class="cat-tab' + (cat && cat.id === c.id ? ' is-active' : '') + '" style="--c:' + c.color + '" href="' + link({ cat: c.id }) + '">' + icon(c.icon, 15) + esc(c.short) + ' <em>' + F.n(catCount[c.id] || 0) + '</em></a>'; }).join('') + '</div>';

        h += '<div class="cat-layout"><aside class="filters-panel" id="filters-panel"><form id="cat-filter" class="fp-form"><div class="fp-head"><b>' + icon('sliders-horizontal', 16) + ' Filtrlar</b>' + (active ? '<a href="' + AB.href('katalog', { cat: q.cat, view: q.view }) + '">Tozalash</a>' : '') +
            '<button class="icon-btn fp-close" type="button" data-filters-close aria-label="Yopish">' + icon('x', 18) + '</button></div>' +
            fp('Qidirish', '<div class="search-box">' + icon('search', 16) + '<input class="input" type="search" name="q" value="' + esc(q.q || '') + '" placeholder="' + (D.id === 'vehicles' ? 'Marka, model…' : 'Mo\'ljal, manzil, #id…') + '"></div>') +
            fp('Viloyat', '<select class="input" name="region" data-region>' + AB.regionOptions(q.region, 'Hammasi') + '</select>') +
            fp('Tuman / shahar', '<select class="input" name="district">' + AB.districtOptions(q.region, q.district, q.region ? 'Hammasi' : 'Avval viloyat') + '</select>') +
            fp('Narx, USD', '<div class="inline-pair"><input class="input" name="pmin" inputmode="numeric" placeholder="dan" value="' + esc(q.pmin || '') + '"><input class="input" name="pmax" inputmode="numeric" placeholder="gacha" value="' + esc(q.pmax || '') + '"></div>') +
            D.ranges.map(function (rg) { return fp(rg.label, '<div class="inline-pair"><input class="input" name="' + rg.key + '_min" inputmode="numeric" placeholder="dan" value="' + esc(q[rg.key + '_min'] || '') + '"><input class="input" name="' + rg.key + '_max" inputmode="numeric" placeholder="gacha" value="' + esc(q[rg.key + '_max'] || '') + '"></div>'); }).join('') +
            D.filters.map(function (k) {
                var f = AB.Fields.get(k), opts = f.type === 'combo' ? distinct(all, k) : AB.Fields.options(f);
                return fp(f.label, '<select class="input" name="f_' + k + '">' + AB.options(opts, q['f_' + k], 'Hammasi') + '</select>');
            }).join('') +
            fp('Narx turi', '<div class="seg">' + [['', 'Hammasi'], ['offer', 'Taklif'], ['sale', 'Bitim']].map(function (o) { return '<label><input type="radio" name="deal" value="' + o[0] + '"' + ((q.deal || '') === o[0] ? ' checked' : '') + '><span>' + o[1] + '</span></label>'; }).join('') + '</div>') +
            fp('Sana oralig\'i', '<div class="inline-pair"><input class="input" type="date" name="from" value="' + esc(q.from || '') + '" aria-label="Sanadan"><input class="input" type="date" name="to" value="' + esc(q.to || '') + '" aria-label="Sanagacha"></div>') +
            fp('Holati', '<select class="input" name="status">' + AB.options([['', 'Faol'], ['archived', 'Arxivdagi'], ['all', 'Hammasi']], q.status || '') + '</select>') +
            fp('Ma\'lumot sifati', '<select class="input" name="quality">' + AB.options(QUALITY.map(function (x) { return [x[0], x[3] + ' (' + (qual[x[0]] || []).length + ')']; }), q.quality, 'Hammasi') + '</select>') +
            '<input type="hidden" name="cat" value="' + esc(q.cat || '') + '"><input type="hidden" name="sort" value="' + esc(q.sort || '') + '"><input type="hidden" name="view" value="' + esc(q.view || '') + '">' +
            '<button class="btn btn-primary fp-apply" type="submit">' + icon('check', 16) + ' Ko\'rsatish</button></form></aside>';

        h += '<section class="results"><div class="results-bar"><button class="btn filter-open" type="button" data-filters-open>' + icon('sliders-horizontal', 16) + ' Filtrlar' + (active ? ' <span class="badge badge-brand">' + active + '</span>' : '') + '</button>' +
            '<p class="results-count"><b>' + F.n(rows.length) + '</b> ta topildi</p>' +
            '<div class="results-tools"><label class="sort-box">' + icon('arrow-up-down', 15) + '<select data-sort aria-label="Saralash">' + AB.options(D.sorts.concat([['new', 'Qo\'shilgan vaqti']]), q.sort || 'date') + '</select></label>' +
            '<div class="view-switch" role="group" aria-label="Ko\'rinish">' + [['grid', 'layout-grid', 'Kartochkalar'], ['table', 'list', 'Jadval']].concat(D.map ? [['map', 'map', 'Xarita']] : []).map(function (v) {
                return '<a href="' + link({ view: v[0] === 'grid' ? '' : v[0] }) + '" class="' + (view === v[0] ? 'is-active' : '') + '" title="' + v[2] + '" aria-label="' + v[2] + '">' + icon(v[1], 17) + '</a>';
            }).join('') + '</div>' +
            '<button class="btn" type="button" data-export' + (rows.length ? '' : ' disabled') + '>' + icon('file-spreadsheet', 16) + '<span class="hide-sm"> Excel</span></button></div></div>' +
            '<div id="bulk"></div>';

        if (!rows.length && AB.waiting()) {
            h += '<div class="card">' + X.empty({ icon: 'refresh-cw', title: 'Umumiy bazadan yuklanmoqda…' }) + '</div>';
        } else if (!rows.length) {
            var none = !AB.Store.all().length;
            h += '<div class="card">' + X.empty({ icon: D.siteIcon, title: none ? 'Hali yozuvlar yo\'q' : 'Hech narsa topilmadi', text: none ? (AB.Store.online === false ? 'Server bilan aloqa yo\'q — internetni tekshirib, sahifani yangilang.' : 'Birinchi yozuvni qo\'shing yoki Excel faylidan yuklang.') : 'Filtrlarni o\'zgartiring yoki yangi yozuv qo\'shing.',
                slot: '<div class="row-flex" style="justify-content:center"><a class="btn btn-primary" href="#/qoshish">' + icon('plus', 16) + ' Qo\'shish</a>' + (none ? '<a class="btn" href="#/import">' + icon('upload', 16) + ' Excel dan yuklash</a>' : '') + '</div>' }) + '</div>';
        } else if (view === 'grid') {
            h += '<div class="card-grid is-3">' + shown.map(function (r) { return X.acard(r, { select: true, picked: state.sel[r.id] }); }).join('') + '</div>' + X.pagination(rows.length, page, per, function (p) { return link({ page: p }); });
        } else if (view === 'table') {
            h += '<div class="card"><div class="table-wrap"><table class="table cat-table"><thead><tr><th class="t-check"><input type="checkbox" data-all aria-label="Sahifadagilarni tanlash"></th><th>Obyekt</th><th>Hudud</th><th>Ko\'rsatkichlar</th><th class="t-right">Narx</th>' +
                (D.unit ? '<th class="t-right">' + D.unit.per + '</th>' : '') + '<th class="t-right">Sana</th></tr></thead><tbody>' +
                shown.map(function (r) {
                    return '<tr class="' + (state.sel[r.id] ? 'is-picked' : '') + '"><td class="t-check"><input type="checkbox" data-sel="' + r.id + '"' + (state.sel[r.id] ? ' checked' : '') + ' aria-label="Tanlash #' + r.id + '"></td>' +
                        '<td><div class="t-obj"><a class="t-thumb" href="#/analog/' + r.id + '" tabindex="-1">' + AB.media(r, 'mini') + '</a><div><a class="cell-title" href="#/analog/' + r.id + '">' + esc(F.title(r)) + '</a><span class="cell-sub">#' + r.id + ', ' + esc(D.category(r.category).short) + (r.deal === 'sale' ? ', bitim' : '') + '</span></div></div></td>' +
                        '<td>' + esc(F.placeFull(r)) + (r.landmark ? '<span class="cell-sub">' + esc(r.landmark) + '</span>' : '') + '</td>' +
                        '<td><span class="cell-sub">' + esc(D.specs(r).slice(0, 4).map(function (s) { return s[1]; }).join(', ')) + '</span></td>' +
                        '<td class="t-num"><b>' + F.usd(r.$.usd) + '</b>' + (r.currency === 'UZS' ? '<span class="cell-sub">' + F.som(r.price) + '</span>' : '') + '</td>' +
                        (D.unit ? '<td class="t-num">' + F.usd(r.$.unit) + (r.$.outlierOf ? '<span class="cell-sub"><span class="badge badge-danger">chetga chiqqan</span></span>' : '') + '</td>' : '') +
                        '<td class="t-num">' + F.date(r.listed_at) + '</td></tr>';
                }).join('') + '</tbody></table></div></div>' + X.pagination(rows.length, page, per, function (p) { return link({ page: p }); });
        } else {
            h += '<div class="card map-card"><div class="map-canvas is-xl" id="cat-map"></div><div class="legend">' + (D.legend || []).map(function (c) { return '<span><i style="background:' + c[1] + '"></i>' + esc(c[0]) + '</span>'; }).join('') + '</div></div>';
        }
        h += '</section></div></div>';
        main.innerHTML = h;

        var form = document.getElementById('cat-filter');
        var submit = function () {
            var fd = new FormData(form), o = {};
            fd.forEach(function (v, k) { if (String(v).trim() !== '') o[k] = String(v).trim(); });
            AB.go(AB.href('katalog', o));
        };
        form.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
        form.addEventListener('change', function (e) {
            if (e.target.name === 'region') form.district.value = '';
            if (e.target.tagName === 'SELECT' || e.target.type === 'radio' || e.target.type === 'date') submit();
        });
        main.querySelector('[data-sort]').addEventListener('change', function (e) { AB.go(link({ sort: e.target.value === 'date' ? '' : e.target.value })); });
        main.querySelector('[data-filters-open]').addEventListener('click', function () { document.body.classList.add('filters-open'); });
        main.querySelector('[data-filters-close]').addEventListener('click', function () { document.body.classList.remove('filters-open'); });
        var ex = main.querySelector('[data-export]');
        if (ex) ex.addEventListener('click', function () { AB.download(D.id + '-narxlar-' + U.today() + '.csv', AB.CSV.exportAnalogs(rows)); });

        // Tanlash va ommaviy amallar
        var bulk = function () {
            var ids = Object.keys(state.sel).map(Number).filter(function (id) { return AB.Store.get(id); });
            var box = document.getElementById('bulk');
            if (!ids.length) { box.innerHTML = ''; return; }
            box.innerHTML = '<div class="bulk-bar"><b>' + ids.length + ' ta tanlandi</b>' +
                '<button class="btn btn-sm" data-b="fv">' + icon('send', 14) + ' fair-valuejs (JSON)</button>' +
                '<button class="btn btn-sm" data-b="csv">' + icon('file-spreadsheet', 14) + ' Excel</button>' +
                '<button class="btn btn-sm" data-b="archive">' + icon('archive', 14) + ' Arxivga</button>' +
                '<button class="btn btn-sm btn-danger" data-b="delete">' + icon('trash-2', 14) + ' O\'chirish</button>' +
                '<button class="btn btn-sm btn-ghost" data-b="clear">' + icon('x', 14) + ' Bekor</button></div>';
            box.querySelectorAll('[data-b]').forEach(function (b) {
                b.addEventListener('click', function () {
                    var list = ids.map(function (id) { return AB.Store.get(id); });
                    if (b.dataset.b === 'fv') AB.download(D.id + '-fair-value-' + U.today() + '.json', JSON.stringify({ source: 'analog-bazasi', site: D.id, exported_at: new Date().toISOString(), items: list.map(D.toFV) }, null, 2), 'application/json');
                    if (b.dataset.b === 'csv') AB.download(D.id + '-tanlangan-' + U.today() + '.csv', AB.CSV.exportAnalogs(AB.prepared(list)));
                    if (b.dataset.b === 'archive') {
                        b.disabled = true;
                        AB.Store.updateMany(list.map(function (a) { return { id: a.id, changes: { status: 'archived' } }; }))
                            .then(function () { state.sel = {}; AB.toast(list.length + ' ta arxivga olindi'); route(); }, AB.fail);
                    }
                    if (b.dataset.b === 'delete') {
                        if (!confirm(list.length + ' ta yozuv umumiy bazadan butunlay o\'chiriladi. Davom etasizmi?')) return;
                        b.disabled = true;
                        AB.Store.remove(ids).then(function () { state.sel = {}; AB.toast(list.length + ' ta o\'chirildi'); route(); }, AB.fail);
                    }
                    if (b.dataset.b === 'clear') { state.sel = {}; route(); }
                });
            });
        };
        main.querySelectorAll('[data-sel]').forEach(function (cb) {
            cb.addEventListener('change', function () {
                if (cb.checked) state.sel[cb.dataset.sel] = true; else delete state.sel[cb.dataset.sel];
                var holder = cb.closest('.acard, tr'); if (holder) holder.classList.toggle('is-picked', cb.checked);
                bulk();
            });
        });
        var allBox = main.querySelector('[data-all]');
        if (allBox) allBox.addEventListener('change', function () { main.querySelectorAll('[data-sel]').forEach(function (cb) { cb.checked = allBox.checked; cb.dispatchEvent(new Event('change')); }); });
        bulk();

        var cm = document.getElementById('cat-map');
        if (cm) {
            var m = AB.map(cm, [41.4, 64.5], 6);
            if (m) {
                var g = L.featureGroup().addTo(m), n = 0;
                rows.slice(0, 2500).forEach(function (r) {
                    var p = r.$.point; if (!p) return;
                    n++;
                    L.circleMarker([p.lat, p.lng], { radius: 6, weight: 1.5, color: '#fff', fillColor: D.category(r.category).color, fillOpacity: .92 })
                        .bindPopup('<div class="map-pop"><b>' + esc(F.title(r)) + '</b><span>' + esc(F.placeFull(r)) + '</span><em>' + F.usd(r.$.usd) + (D.unit ? ', ' + F.usd(r.$.unit) + ' / m²' : '') + '</em><a href="#/analog/' + r.id + '">Ochish →</a></div>').addTo(g);
                });
                if (n) m.fitBounds(g.getBounds().pad(0.1), { maxZoom: 13 });
            }
        }
        function fp(label, control) { return '<div class="fp-field"><label>' + esc(label) + '</label>' + control + '</div>'; }
    };
    function distinct(rows, key) {
        var seen = {};
        rows.forEach(function (r) { if (U.has(r[key])) seen[r[key]] = (seen[r[key]] || 0) + 1; });
        return Object.keys(seen).sort(function (a, b) { return seen[b] - seen[a]; }).slice(0, 60);
    }
    AB.distinct = distinct;

    /* ------------------------------------------------------------------ */
    /* Analog sahifasi                                                      */
    /* ------------------------------------------------------------------ */

    pages.analog = function (main, args, query) {
        var a = AB.Store.get(args[0]);
        if (!a) { AB.missing(main, args[0]); return; }
        var r = AB.prepared([a])[0], c = r.$, cat = D.category(a.category), st = AB.Store.settings();
        AB.view({ title: F.title(a), nav: 'katalog' });
        var peers = AB.filter(AB.prepared(), { category: a.category, months: 24 }).filter(function (x) { return x.$.unit !== null; });
        var group = peers.filter(function (x) { return D.groupKey(x) === D.groupKey(r); });
        var ref = group.length >= 4 ? { list: group, name: D.unit ? (a.district_id ? Geo.districtName(a.district_id) : Geo.regionName(a.region_id)) : [a.brand, a.model].filter(Boolean).join(' ') } : null;
        if (!ref && D.unit) { var reg = peers.filter(function (x) { return x.region_id === a.region_id; }); if (reg.length >= 4) ref = { list: reg, name: Geo.regionName(a.region_id) }; }
        var photos = a.photos || [];

        var h = X.head({ crumbs: [['Katalog', '#/katalog'], [cat.short, AB.href('katalog', { cat: cat.id })], ['#' + a.id]], title: F.title(a),
            sub: '<span class="head-chips">' + X.catChip(a.category) + (a.deal === 'sale' ? '<span class="tag tag-sale">Bitim narxi</span>' : '<span class="tag">Taklif narxi</span>') +
                (a.status === 'archived' ? '<span class="tag tag-muted">Arxivda</span>' : '') + '</span>' +
                '<span class="head-place">' + esc([F.placeFull(a), a.landmark].filter(Boolean).join(', ') || '—') + '</span>',
            actions: '<a class="btn" href="#/qoshish/' + a.id + '">' + icon('square-pen', 16) + ' Tahrirlash</a><button class="btn" type="button" data-print>' + icon('printer', 16) + '<span class="hide-sm"> Chop etish</span></button>' +
                '<div class="dropdown" data-dropdown><button class="btn btn-icon" type="button" data-dropdown-toggle aria-label="Yana" aria-expanded="false">' + icon('ellipsis', 18) + '</button><div class="dropdown-menu">' +
                '<button class="dropdown-item" type="button" data-archive>' + icon(a.status === 'archived' ? 'archive-restore' : 'archive', 16) + (a.status === 'archived' ? ' Arxivdan qaytarish' : ' Arxivga') + '</button>' +
                '<button class="dropdown-item is-danger" type="button" data-delete>' + icon('trash-2', 16) + ' O\'chirish</button></div></div>' });

        h += '<div class="wrap section-tight"><div class="detail-layout"><div class="detail-main">';
        // Galereya
        if (photos.length) {
            h += '<div class="gallery"><button class="gallery-main" type="button" data-open="0" aria-label="Rasmni kattalashtirish"><span class="ph has-photo"><img alt="" data-photo="' + esc(photos[0]) + '" data-size="full"></span><span class="gallery-zoom">' + icon('maximize-2', 16) + '</span></button>' +
                (photos.length > 1 ? '<div class="gallery-thumbs">' + photos.map(function (p, i) { return '<button type="button" data-open="' + i + '" aria-label="Rasm ' + (i + 1) + '"><span class="ph has-photo"><img alt="" data-photo="' + esc(p) + '"></span></button>'; }).join('') + '</div>' : '') + '</div>';
        } else {
            // Rasm yo'q — chizma varag'i: yozuvdan chizilgan ko'rinish va burchak shtampi
            var st6 = D.id === 'vehicles'
                ? [['Toifa', cat.short], ['Yili', a.year_made], [a.hours ? 'Moto-soat' : 'Probeg', a.hours ? F.n(a.hours) : U.has(a.mileage) ? F.n(a.mileage) + ' km' : null], ['Quvvati', a.power ? F.n(a.power) + ' o.k.' : a.power_kw ? F.n(a.power_kw) + ' kVt' : null], ['Holati', a.condition], ['Sana', a.listed_at ? F.date(a.listed_at) : null]]
                : [['Toifa', cat.short], ['Maydon', D.measure(a) ? F.n(D.measure(a), D.measure(a) % 1 ? 1 : 0) + ' m²' : null], ['Qavat', a.floors_total ? (a.floor && !a.detached ? a.floor + ' / ' : '') + a.floors_total : null], ['Qurilgan', a.year_built], ['Ta\'mir', a.condition], ['Sana', a.listed_at ? F.date(a.listed_at) : null]];
            var cell = function (x) { return '<th>' + x[0] + '</th><td>' + esc(U.has(x[1]) ? String(x[1]) : '—') + '</td>'; };
            h += '<div class="sheet"><div class="sheet-art">' + AB.Art.of(a).replace('class="art"', 'class="art is-fine"') + '</div><a class="sheet-add" href="#/qoshish/' + a.id + '">' + icon('camera', 16) + ' Rasm qo\'shish</a>' +
                '<table class="sheet-stamp"><tbody><tr>' + cell(st6[0]) + cell(st6[1]) + '</tr><tr>' + cell(st6[2]) + cell(st6[3]) + '</tr><tr>' + cell(st6[4]) + cell(st6[5]) + '</tr></tbody></table></div>';
        }

        // Xususiyatlar
        var specRows = [['Toifa', esc(cat.label)]];
        D.sections.forEach(function (sec) {
            D.fields.filter(function (f) { return f.sec === sec.id && AB.Fields.applies(f, a.category) && U.has(a[f.key]); }).forEach(function (f) { specRows.push([f.label, esc(AB.Fields.text(f, a[f.key]))]); });
        });
        h += X.card({ title: 'Xususiyatlar', icon: 'list-checks', sub: 'Maydonlar fair-valuejs dagi ' + (D.id === 'vehicles' ? (cat.fv === 'vehicles' ? 'avtotransport' : 'aktivlar') : 'ko\'chmas mulk') + ' obyekti bilan bir xil' },
            '<dl class="spec-list">' + specRows.map(function (s) { return '<div><dt>' + esc(s[0]) + '</dt><dd>' + s[1] + '</dd></div>'; }).join('') + '</dl>');

        // Joylashuv
        h += X.card({ title: 'Joylashuv', icon: 'map-pin' }, '<dl class="spec-list">' +
            '<div><dt>Viloyat</dt><dd>' + esc(Geo.regionName(a.region_id)) + '</dd></div><div><dt>Tuman / shahar</dt><dd>' + (a.district_id ? esc(Geo.districtName(a.district_id)) : '<span class="badge badge-danger">ko\'rsatilmagan</span>') + '</dd></div>' +
            (D.map ? '<div><dt>Mo\'ljal</dt><dd>' + esc(a.landmark || '—') + '</dd></div>' : '') + '<div><dt>Manzil</dt><dd>' + esc(a.address || '—') + '</dd></div></dl>' +
            (D.map ? '<div class="map-canvas is-short" id="show-map" style="margin-top:14px"></div>' : ''));

        // fair-valuejs uchun
        var fv = JSON.stringify(D.toFV(a), null, 2);
        h += X.card({ title: 'fair-valuejs uchun', icon: 'send', sub: 'Shu yozuv fair-valuejs dagi maydon nomlari bilan — baholash obyektiga tortishga tayyor.',
            actions: '<button class="btn btn-sm" type="button" data-fv-copy>' + icon('copy', 14) + ' Nusxalash</button><button class="btn btn-sm" type="button" data-fv-dl>' + icon('download', 14) + ' JSON</button>' },
            '<details class="code-fold"><summary>Ma\'lumotni ko\'rish</summary><pre class="code">' + esc(fv) + '</pre></details>');
        h += '</div><aside class="detail-side">';

        // Narx
        h += '<div class="price-card"><p class="pc-label">' + (a.deal === 'sale' ? 'Bitim narxi' : 'Taklif narxi') + '</p><p class="pc-value">' + F.usd(c.usd) + '</p>' +
            '<p class="pc-sub">' + (a.currency === 'UZS' ? F.som(a.price) + ', kurs ' + F.n(c.rate, 2) : '≈ ' + F.som(c.uzs)) + (c.rate_estimated ? ' <span class="tag tag-warn">joriy kurs</span>' : '') + '</p>' +
            (D.unit ? '<div class="pc-unit"><span>' + D.unit.name + '</span><b>' + F.usd(c.unit) + '</b><small>' + F.som(c.unit_uzs) + '</small></div>' : '') +
            '<div class="pc-rows"><div><span>Sana</span><b>' + (a.listed_at ? F.date(a.listed_at) : '—') + '</b></div><div><span>Narx turi</span><b>' + (a.deal === 'sale' ? 'bitim' : 'taklif (' + F.pct(st.bargain, 0) + ' savdolashish)') + '</b></div>' +
            '<div><span>Kiritgan</span><b>' + esc(a.author || '—') + '</b></div><div><span>Qo\'shilgan</span><b>' + F.date(a.created_at) + '</b></div></div>';
        if (ref && c.unit) {
            var vals = ref.list.map(function (x) { return x.$.unit; }), med = S.median(vals), q1 = S.quantile(vals, 0.25), q3 = S.quantile(vals, 0.75);
            var lo = Math.min(S.quantile(vals, 0.05), c.unit), hi = Math.max(S.quantile(vals, 0.95), c.unit), pos = function (v) { return U.clamp((v - lo) / (hi - lo || 1) * 100, 0, 100); };
            var diff = (c.unit / med - 1) * 100;
            h += '<div class="pc-meter"><p>' + esc(ref.name) + ' medianasiga nisbatan (' + ref.list.length + ' ta)</p><div class="meter"><span class="meter-band" style="left:' + pos(q1) + '%;width:' + (pos(q3) - pos(q1)) + '%"></span><span class="meter-med" style="left:' + pos(med) + '%"></span><span class="meter-mark" style="left:' + pos(c.unit) + '%"></span></div>' +
                '<div class="meter-scale"><span>' + F.usd(lo) + '</span><b class="' + (Math.abs(diff) > st.outlier ? 'is-bad' : 'is-ok') + '">' + F.pct(diff) + '</b><span>' + F.usd(hi) + '</span></div></div>';
        }
        h += '<div class="pc-actions"><button class="btn btn-primary btn-block" type="button" data-fv-copy>' + icon('copy', 16) + ' fair-valuejs uchun nusxalash</button></div></div>';

        // Tekshiruv
        var checks = [
            [c.usable, 'Narx' + (D.unit ? ' va o\'lchov' : '') + ' bor'], [!!a.listed_at, 'Sana ko\'rsatilgan'], [!!a.district_id, 'Tuman / shahar ko\'rsatilgan'],
            [!c.rate_estimated, 'Sana bo\'yicha kurs yozilgan'], [photos.length > 0, 'Rasm bor']
        ].concat(D.map ? [[U.has(a.lat), 'Xaritada nuqtasi bor']] : []);
        h += X.card({ title: 'Tekshiruv', icon: 'clipboard-check' }, '<ul class="check-rows">' + checks.map(function (x) { return '<li class="' + (x[0] ? 'ok' : 'no') + '">' + icon(x[0] ? 'circle-check' : 'circle-x', 16) + esc(x[1]) + '</li>'; }).join('') + '</ul>');
        h += '</aside></div>';

        // O'xshashlar
        var sim = D.compare.ready(D.compare.fromAnalog(a)) ? D.compare.run(Object.assign(D.compare.fromAnalog(a), { date: U.today() }), { exclude: a.id, max: 4, farOk: true }) : null;
        if (sim && sim.candidates.length) {
            h += '<div class="section-head"><h2>O\'xshash obyektlar</h2></div>' +
                '<div class="card-grid">' + sim.candidates.slice(0, 4).map(function (cd) { return X.acard(cd.row, { compact: true }); }).join('') + '</div>';
        }
        h += '</div>';
        main.innerHTML = h;

        // Xarita
        var sm = document.getElementById('show-map');
        if (sm) {
            var p = c.point, m = AB.map(sm);
            if (m && p) {
                m.setView([p.lat, p.lng], p.exact ? 15 : 11);
                if (p.exact) L.marker([p.lat, p.lng], { icon: AB.pin() }).addTo(m);
                else L.circle([p.lat, p.lng], { radius: 3000, color: AB.cssVar('--brand'), weight: 1, fillOpacity: .08 }).addTo(m).bindTooltip('Tuman markazi (taxminiy)');
            }
        }
        // Galereya
        main.querySelectorAll('[data-open]').forEach(function (b) { b.addEventListener('click', function () { if (photos.length) AB.lightbox(photos, Number(b.dataset.open)); }); });
        main.querySelector('[data-print]').addEventListener('click', function () { window.print(); });
        main.querySelectorAll('[data-fv-copy]').forEach(function (b) { b.addEventListener('click', function () { AB.copy(fv, 'fair-valuejs uchun ma\'lumot nusxalandi'); }); });
        main.querySelector('[data-fv-dl]').addEventListener('click', function () { AB.download(D.id + '-yozuv-' + a.id + '.json', fv, 'application/json'); });
        main.querySelector('[data-archive]').addEventListener('click', function () {
            var to = a.status === 'archived' ? 'active' : 'archived';
            AB.Store.update(a.id, { status: to }).then(function () { AB.toast(to === 'archived' ? 'Arxivga olindi' : 'Arxivdan qaytarildi'); route(); }, AB.fail);
        });
        main.querySelector('[data-delete]').addEventListener('click', function () {
            if (!confirm('Yozuv #' + a.id + ' umumiy bazadan butunlay o\'chiriladi. Davom etasizmi?')) return;
            AB.Store.remove(a.id).then(function () { AB.toast('Yozuv #' + a.id + ' o\'chirildi'); AB.go(AB.href('katalog', { cat: a.category })); }, AB.fail);
        });
        if (query.print) setTimeout(function () { window.print(); }, 400);
    };

    /** Rasmlarni katta ko'rish */
    AB.lightbox = function (ids, start) {
        var i = start || 0, box = document.createElement('div');
        box.className = 'lightbox';
        box.innerHTML = '<button class="lb-close" type="button" aria-label="Yopish">' + icon('x', 24) + '</button>' +
            (ids.length > 1 ? '<button class="lb-prev" type="button" aria-label="Oldingi">' + icon('chevron-left', 28) + '</button><button class="lb-next" type="button" aria-label="Keyingi">' + icon('chevron-right', 28) + '</button>' : '') +
            '<img alt=""><p class="lb-count"></p>';
        document.body.appendChild(box);
        var img = box.querySelector('img');
        var show = function () { box.querySelector('.lb-count').textContent = (i + 1) + ' / ' + ids.length; AB.Photos.get(ids[i]).then(function (r) { if (r) img.src = r.full; }); };
        var close = function () { box.remove(); document.removeEventListener('keydown', key); };
        var key = function (e) { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') { i = (i + 1) % ids.length; show(); } if (e.key === 'ArrowLeft') { i = (i - 1 + ids.length) % ids.length; show(); } };
        box.addEventListener('click', function (e) {
            if (e.target.closest('.lb-close') || e.target === box) close();
            else if (e.target.closest('.lb-next')) { i = (i + 1) % ids.length; show(); }
            else if (e.target.closest('.lb-prev')) { i = (i - 1 + ids.length) % ids.length; show(); }
        });
        document.addEventListener('keydown', key);
        show();
    };

    /* ------------------------------------------------------------------ */
    /* Ishga tushirish                                                      */
    /* ------------------------------------------------------------------ */

    AB.start = function () {
        AB.sprite();
        AB.Store.load();
        document.body.classList.add('site', 'site-' + D.id);
        document.getElementById('app').innerHTML = header() + '<div class="app-main">' + topbar() + '<main id="main" class="site-main"></main>' + footer() + '</div>';
        var search = document.querySelector('[data-search]');
        search.addEventListener('submit', function (e) { e.preventDefault(); var q = search.q.value.trim(); search.q.blur(); AB.go(AB.href('katalog', { q: q })); });
        document.addEventListener('keydown', function (e) {
            var t = e.target, typing = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable;
            if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
            if (e.key === '/') { e.preventDefault(); search.q.focus(); }
            else if (e.key === 'n' || e.key === 'N' || e.key === 'т' || e.key === 'Т') { e.preventDefault(); AB.go('#/qoshish'); }
        });
        var hdr = document.getElementById('site-header');
        window.addEventListener('scroll', function () { hdr.classList.toggle('is-scrolled', window.scrollY > 8); }, { passive: true });

        document.addEventListener('click', function (e) {
            var toggle = e.target.closest('[data-dropdown-toggle]');
            document.querySelectorAll('[data-dropdown].is-open').forEach(function (d) { if (!toggle || !d.contains(toggle)) { d.classList.remove('is-open'); var t = d.querySelector('[data-dropdown-toggle]'); if (t) t.setAttribute('aria-expanded', 'false'); } });
            if (toggle) { var dd = toggle.closest('[data-dropdown]'); var open = !dd.classList.contains('is-open'); dd.classList.toggle('is-open', open); toggle.setAttribute('aria-expanded', String(open)); }
            if (e.target.closest('[data-nav-toggle]')) { e.preventDefault(); document.body.classList.toggle('nav-open'); }
            if (e.target.closest('#site-nav a')) document.body.classList.remove('nav-open');
            if (e.target.closest('[data-rate-refresh]')) {
                AB.Rates.refresh().then(function (rate) { AB.toast(rate ? 'Kurs yangilandi: ' + F.n(rate, 2) + ' so\'m' : 'cbu.uz javob bermadi', rate ? 'success' : 'error'); AB.refreshChrome(); });
            }
            if (e.target.closest('[data-backup]')) AB.Store.exportJSON(true).then(function (t) { AB.download(D.id + '-zaxira-' + U.today() + '.json', t, 'application/json'); });
            if (e.target.closest('[data-csv-all]')) AB.download(D.id + '-narxlar-' + U.today() + '.csv', AB.CSV.exportAnalogs(AB.prepared()));
        });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { document.body.classList.remove('nav-open', 'filters-open'); } });
        window.addEventListener('hashchange', route);
        route();
        // Boshqalar qo'shgan/o'zgartirgan yozuvlar: ochilganda, sahifa almashganda (10 soniyada bir martadan ko'p emas),
        // oynaga qaytilganda va har daqiqada
        AB.sync(false);
        window.addEventListener('hashchange', function () {
            var at = Date.parse(AB.Store.data.synced_at || '') || 0;
            if (Date.now() - at > 10000) AB.sync(true);
        });
        document.addEventListener('visibilitychange', function () { if (!document.hidden) AB.sync(true); });
        setInterval(function () { if (!document.hidden) AB.sync(true); }, 60000);
        var st = AB.Store.settings();
        if (!st.usd_rate || st.usd_rate_day !== U.today()) AB.Rates.refresh().then(function (rate) { if (rate) AB.refreshChrome(); });
    };
})();
