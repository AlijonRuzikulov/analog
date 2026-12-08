/*
 * Analoglar bazasi — karkas, marshrutlash, umumiy yordamchilar,
 * Dashboard va Analoglar ro'yxati sahifalari.
 */
(function () {
    'use strict';
    var AB = window.AB, U = AB.U, Geo = AB.Geo, S = AB.Stats, E = AB.Enum, esc = U.esc;

    /* ------------------------------------------------------------------ */
    /* Yordamchilar                                                        */
    /* ------------------------------------------------------------------ */

    var ICONS = {
        dashboard: '<path d="M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z"/>',
        list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
        download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
        scale: '<path d="M12 3v18M7 21h10M3 7h18M6 7l-3 8a4 4 0 0 0 6 0zM18 7l-3 8a4 4 0 0 0 6 0z"/>',
        settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
        edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
        trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
        copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
        archive: '<path d="M21 8v13H3V8M1 3h22v5H1zM10 12h4"/>',
        refresh: '<path d="M23 4v6h-6M1 20v-6h6M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/>',
        link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'
    };
    var icon = AB.icon = function (name, size) {
        return '<svg viewBox="0 0 24 24" width="' + (size || 16) + '" height="' + (size || 16) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
    };

    var F = AB.F = {
        n: function (v, d) { return v === null || v === undefined || !isFinite(v) ? '—' : Number(v).toLocaleString('ru-RU', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); },
        usd: function (v) { return v === null || v === undefined ? '—' : '$' + F.n(v); },
        som: function (v) {
            if (v === null || v === undefined || !isFinite(v)) return '—';
            if (Math.abs(v) >= 1e9) return F.n(v / 1e9, 2) + ' mlrd so\'m';
            if (Math.abs(v) >= 1e6) return F.n(v / 1e6, 1) + ' mln so\'m';
            return F.n(v) + ' so\'m';
        },
        pct: function (v, d) { return v === null || v === undefined || !isFinite(v) ? '—' : (v > 0 ? '+' : '') + F.n(v, d === undefined ? 1 : d) + ' %'; },
        date: function (d) { if (!d) return '—'; var p = String(d).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '.' + p[1] + '.' + p[0] : d; },
        month: function (m) {
            var names = ['yan', 'fev', 'mar', 'apr', 'may', 'iyun', 'iyul', 'avg', 'sen', 'okt', 'noy', 'dek'];
            var p = m.split('-'); return names[Number(p[1]) - 1] + ' ' + p[0].slice(2);
        },
        place: function (a) { return a.district_id ? Geo.districtName(a.district_id) : Geo.regionName(a.region_id); }
    };

    AB.toast = function (msg) {
        var t = document.createElement('div');
        t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
        document.body.appendChild(t);
        setTimeout(function () { t.remove(); }, 3200);
    };

    AB.options = function (list, value, empty) {
        return (empty !== undefined ? '<option value="">' + esc(empty) + '</option>' : '') + list.map(function (o) {
            var k = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o;
            return '<option value="' + esc(k) + '"' + (String(value) === String(k) ? ' selected' : '') + '>' + esc(l) + '</option>';
        }).join('');
    };
    AB.regionOptions = function (value, empty) { return AB.options(Geo.regions.map(function (r) { return [r.id, r.name_uz]; }), value, empty); };
    AB.districtOptions = function (rid, value, empty) { return AB.options(rid ? Geo.districtsOf(rid).map(function (d) { return [d.id, d.name_uz]; }) : [], value, empty); };

    /** Leaflet xaritalari: sahifa almashganda o'chiriladi. */
    var maps = [];
    AB.map = function (node, center, zoom) {
        if (!window.L) { node.innerHTML = '<p class="empty-note">Xarita kutubxonasi yuklanmadi.</p>'; return null; }
        var m = L.map(node, { scrollWheelZoom: false }).setView(center || [41.3, 66.5], zoom || 6);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
        maps.push(m);
        return m;
    };
    AB.cssVar = function (name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); };

    /* ------------------------------------------------------------------ */
    /* Holat va marshrutlash                                               */
    /* ------------------------------------------------------------------ */

    var state = AB.state = {
        dash: { type: 'flat', region: '', months: 12, deal: '', cur: 'usd', allDistricts: false },
        list: { q: '', type: '', region: '', district: '', deal: '', quality: '', archived: false, sort: '-id', page: 1, sel: {} }
    };
    var pages = AB.pages = {};
    var NAV = [
        ['dashboard', 'Dashboard', 'dashboard'], ['analoglar', 'Analoglar', 'list'], ['qoshish', 'Qo\'shish', 'plus'],
        ['import', 'Import (Excel/CSV)', 'upload'], ['qiyosiy', 'Qiyosiy tahlil', 'scale'], ['sozlamalar', 'Sozlamalar', 'settings']
    ];

    function shell() {
        document.getElementById('app').innerHTML =
            '<div class="shell"><aside class="side">' +
            '<div class="brand"><span class="brand-mark">' + icon('scale', 18) + '</span><div>Analoglar bazasi<small>qiyosiy yondashuv uchun</small></div></div>' +
            '<nav class="nav">' + NAV.map(function (n) { return '<a href="#/' + n[0] + '" data-nav="' + n[0] + '">' + icon(n[2], 18) + '<span>' + esc(n[1]) + '</span></a>'; }).join('') + '</nav>' +
            '<div class="side-foot" id="side-foot"></div></aside><main class="main" id="main"></main></div>';
    }
    function foot() {
        var st = AB.Store.settings(), n = AB.Store.all().length, demo = AB.Store.all().filter(function (a) { return a.demo; }).length;
        document.getElementById('side-foot').innerHTML = 'Bazada: <strong>' + F.n(n) + '</strong> ta analog' + (demo ? '<br>shundan namuna: ' + F.n(demo) : '') +
            '<br>USD kursi: <strong>' + (st.usd_rate ? F.n(st.usd_rate, 2) : '—') + '</strong>' + (st.usd_rate_day ? ' (' + F.date(st.usd_rate_day) + ')' : '');
    }

    function route() {
        var h = location.hash.replace(/^#\/?/, '') || 'dashboard';
        var parts = h.split('/');
        var name = pages[parts[0]] ? parts[0] : 'dashboard';
        maps.forEach(function (m) { m.remove(); });
        maps = [];
        AB.Chart.hide();
        document.querySelectorAll('[data-nav]').forEach(function (a) { a.classList.toggle('is-active', a.dataset.nav === name || (name === 'qoshish' && a.dataset.nav === 'qoshish')); });
        var main = document.getElementById('main');
        main.innerHTML = '';
        pages[name](main, parts.slice(1));
        foot();
        window.scrollTo(0, 0);
    }
    AB.go = function (hash) { if (location.hash === hash) route(); else location.hash = hash; };
    AB.rerender = route;

    /* ------------------------------------------------------------------ */
    /* Dashboard                                                           */
    /* ------------------------------------------------------------------ */

    pages.dashboard = function (main) {
        var f = state.dash, st = AB.Store.settings();
        var all = AB.prepared();
        if (!all.length) { main.innerHTML = emptyState(); return; }
        var val = function (r) { return f.cur === 'usd' ? r.$.usd_m2 : r.$.uzs_m2; };
        var fmtM2 = function (v) { return f.cur === 'usd' ? F.usd(v) : F.som(v); };
        var compactM2 = function (v) { return f.cur === 'usd' ? '$' + AB.Chart.compact(v) : AB.Chart.compact(v); };
        var base = AB.filter(all, { type: f.type, region_id: f.region, deal: f.deal });
        var rows = AB.filter(base, { months: f.months });
        var usable = rows.filter(function (r) { return val(r) !== null; });
        var vals = usable.map(val);
        var med = S.median(vals);

        // Oxirgi 3 oy va undan oldingi 3 oy medianasi
        var d3 = U.day(new Date(Date.now() - 3 * 30.4375 * 86400000)), d6 = U.day(new Date(Date.now() - 6 * 30.4375 * 86400000));
        var recent = S.median(base.filter(function (r) { return r.listed_at && r.listed_at >= d3 && val(r) !== null; }).map(val));
        var prior = S.median(base.filter(function (r) { return r.listed_at && r.listed_at >= d6 && r.listed_at < d3 && val(r) !== null; }).map(val));
        var delta = recent && prior ? (recent / prior - 1) * 100 : null;
        var added30 = rows.filter(function (r) { return r.created_at && r.created_at.slice(0, 10) >= U.day(new Date(Date.now() - 30 * 86400000)); }).length;
        var idx = AB.LocIndex.build(usable, st.min_n);
        var scope = f.region ? Geo.districtsOf(f.region) : Geo.regions.reduce(function (acc, r) { return acc.concat(Geo.districtsOf(r.id)); }, []);
        var covered = scope.filter(function (d) { return idx.district[d.id] && idx.district[d.id].n >= st.min_n; }).length;
        var mi = S.marketIndex(usable);
        // Sifat davrsiz tekshiriladi: sanasi yo'q yozuvlar davr filtriga tushmaydi, lekin ular ham kamchilik.
        var q = AB.Quality.run(base);
        var problems = q.unusable.length + q.noDate.length + q.noDistrict.length;
        var completeness = base.length ? (1 - problems / (base.length * 3)) * 100 : 0;

        var typeLabel = E.label(E.TYPES, f.type);
        var h = '<div class="page-head"><div><h1>Dashboard</h1><p>Bazadagi analoglar: narxlar, hududlar va ma\'lumot sifati' + (AB.Store.all().some(function (a) { return a.demo; }) ? ' · <span class="badge badge-warning">namuna ma\'lumotlar bor</span>' : '') + '</p></div>' +
            '<div class="actions"><a class="btn" href="#/qoshish">' + icon('plus') + ' Analog qo\'shish</a><a class="btn btn-primary" href="#/qiyosiy">' + icon('scale') + ' Qiyosiy tahlil</a></div></div>';

        h += '<div class="filters">' +
            '<label>Davr<select class="input" data-f="months">' + AB.options([[3, 'Oxirgi 3 oy'], [6, 'Oxirgi 6 oy'], [12, 'Oxirgi 12 oy'], [24, 'Oxirgi 24 oy'], [0, 'Hammasi']], f.months) + '</select></label>' +
            '<label>Obyekt turi<select class="input" data-f="type">' + AB.options(E.TYPES, f.type) + '</select></label>' +
            '<label>Viloyat<select class="input" data-f="region">' + AB.regionOptions(f.region, 'Butun respublika') + '</select></label>' +
            '<label>Narx turi<select class="input" data-f="deal">' + AB.options(E.DEALS, f.deal, 'Hammasi') + '</select></label>' +
            '<label>Valyuta<span class="seg"><button type="button" data-cur="usd" class="' + (f.cur === 'usd' ? 'is-on' : '') + '">USD</button><button type="button" data-cur="uzs" class="' + (f.cur === 'uzs' ? 'is-on' : '') + '">So\'m</button></span></label>' +
            '</div>';

        h += '<div class="kpis">' +
            '<div class="kpi kpi-hero"><div class="kpi-label">Median narx, 1 m² · ' + esc(typeLabel.toLowerCase()) + (f.region ? ' · ' + esc(Geo.regionName(f.region)) : '') + '</div>' +
            '<div class="kpi-value">' + fmtM2(med) + '</div>' +
            '<div class="kpi-sub">Q1–Q3: ' + fmtM2(S.quantile(vals, 0.25)) + ' – ' + fmtM2(S.quantile(vals, 0.75)) +
            (delta !== null ? ' · <span class="' + (delta >= 0 ? 'delta-up' : 'delta-down') + '">' + (delta >= 0 ? '▲ ' : '▼ ') + F.pct(delta) + '</span> oxirgi 3 oy, oldingi 3 oyga nisbatan' : '') + '</div></div>' +
            kpi('Analoglar', F.n(rows.length), '<b>+' + F.n(added30) + '</b> oxirgi 30 kunda kiritilgan') +
            kpi('Hududlar qamrovi', F.n(covered) + ' / ' + F.n(scope.length), 'tuman va shaharda ≥ ' + st.min_n + ' ta analog') +
            kpi('Bozor indeksi', mi ? F.pct(mi.percent, 2) + ' <span class="muted" style="font-size:14px">/ oy</span>' : '—', mi ? F.n(mi.n) + ' ta analog, ' + F.n(mi.months, 0) + ' oy bo\'yicha' : 'kamida 12 ta sanali analog va 3 oy kerak') +
            kpi('Ma\'lumot to\'liqligi', F.n(completeness, 0) + ' %', '<b>' + F.n(problems) + '</b> ta kamchilik — pastda') +
            '</div>';

        h += '<div class="grid g-2" style="margin-top:14px">' +
            '<section class="card"><div class="card-head"><div><h2>' + (f.region ? 'Tuman va shaharlar' : 'Viloyatlar') + ' bo\'yicha median 1 m²</h2><p>' +
            (f.region ? '' : 'Ustunni bosing — viloyat ichiga kiradi. ') + 'Och rang — ' + st.min_n + ' tadan kam analog (ishonchsiz).</p></div>' +
            (f.region ? '<button class="btn btn-sm" data-up>← Butun respublika</button>' : '') + '</div><div class="chart" id="ch-regions"></div></section>' +
            '<section class="card"><div class="card-head"><div><h2>Oylik median 1 m² narxi</h2><p>E\'lon yoki bitim sanasi bo\'yicha; ko\'rsatkichni oylar bo\'ylab yuriting.</p></div></div><div class="chart" id="ch-trend"></div></section>' +
            '</div>';

        h += '<div class="grid g-3-2" style="margin-top:14px">' +
            '<section class="card"><div class="card-head"><div><h2>Analoglar xaritada</h2><p>Koordinatasi yo\'qlari tuman markazida ko\'rsatiladi.</p></div></div><div class="map" id="dash-map"></div>' +
            '<div class="legend"><span><i style="background:var(--series-1)"></i>aniq koordinata</span><span><i style="background:var(--series-muted)"></i>tuman markazi (taxminiy)</span></div></section>' +
            '<section class="card"><div class="card-head"><div><h2>Ma\'lumot sifati</h2><p>Tanlangan tur va viloyatdagi barcha yozuvlar (davrdan qat\'i nazar). Bosing — ro\'yxatda ochiladi.</p></div></div>' + qualityList(q) + '</section>' +
            '</div>';

        h += '<section class="card" style="margin-top:14px"><div class="card-head"><div><h2>Hududlar narx indeksi — ' + esc(typeLabel.toLowerCase()) + '</h2>' +
            '<p>Yaqin shahardan analog olinganda joylashuv koeffitsienti shu medianalar nisbatidan hisoblanadi: k = obyekt hududi / analog hududi.</p></div>' +
            '<button class="btn btn-sm" data-all-districts>' + (f.allDistricts ? 'Qisqartirish' : 'Hammasini ko\'rsatish') + '</button></div>' +
            indexTable(usable, idx, val, fmtM2, f) + '</section>';

        h += '<div class="grid g-2" style="margin-top:14px">' +
            '<section class="card"><div class="card-head"><div><h2>Turlar bo\'yicha analoglar soni</h2><p>Davr va viloyat filtri bo\'yicha, barcha turlar.</p></div></div><div class="chart" id="ch-types"></div></section>' +
            '<section class="card"><div class="card-head"><div><h2>Oxirgi kiritilganlar</h2></div><a class="btn btn-sm" href="#/analoglar">Hammasi →</a></div>' + recentTable(all) + '</section>' +
            '</div>';

        main.innerHTML = h;

        // Filtrlar
        main.querySelectorAll('[data-f]').forEach(function (s) {
            s.addEventListener('change', function () { var k = s.dataset.f; f[k] = k === 'months' ? Number(s.value) : s.value; route(); });
        });
        main.querySelectorAll('[data-cur]').forEach(function (b) { b.addEventListener('click', function () { f.cur = b.dataset.cur; route(); }); });
        var up = main.querySelector('[data-up]'); if (up) up.addEventListener('click', function () { f.region = ''; route(); });
        main.querySelector('[data-all-districts]').addEventListener('click', function () { f.allDistricts = !f.allDistricts; route(); });
        main.querySelectorAll('[data-quality]').forEach(function (a) {
            a.addEventListener('click', function () {
                Object.assign(state.list, { quality: a.dataset.quality, type: f.type, region: f.region, district: '', deal: f.deal, q: '', page: 1 });
                AB.go('#/analoglar');
            });
        });
        main.querySelectorAll('[data-district-row]').forEach(function (tr) {
            tr.addEventListener('click', function () {
                Object.assign(state.list, { quality: '', type: f.type, region: '', district: tr.dataset.districtRow, deal: f.deal, q: '', page: 1 });
                state.list.region = String(Geo.district(Number(tr.dataset.districtRow)).region_id);
                AB.go('#/analoglar');
            });
        });

        // Hududlar grafigi
        var groups = {};
        usable.forEach(function (r) {
            var k = f.region ? r.district_id : r.region_id;
            if (!k) return;
            (groups[k] = groups[k] || []).push(val(r));
        });
        var items = Object.keys(groups).map(function (k) {
            var list = groups[k], m = S.median(list);
            var label = f.region ? Geo.districtName(Number(k)).replace(/ (tumani|shahri)$/, function (s) { return s === ' shahri' ? ' sh.' : ' t.'; })
                : (Number(k) === 2 ? 'Toshkent vil.' : Geo.regionName(Number(k)).replace(' viloyati', '').replace(' Respublikasi', ''));
            return {
                label: label, value: m, muted: list.length < st.min_n,
                tip: [[fmtM2(m), 'median 1 m²'], [F.n(list.length), 'ta analog'], [fmtM2(S.quantile(list, 0.25)) + ' – ' + fmtM2(S.quantile(list, 0.75)), 'Q1–Q3']],
                onClick: f.region ? null : function () { f.region = k; route(); }
            };
        }).sort(function (a, b) { return b.value - a.value; });
        if (f.region && items.length > 16) items = items.slice(0, 16);
        AB.Chart.hbar(document.getElementById('ch-regions'), items, { format: compactM2, label: 'Median 1 m² narxi' });

        // Trend
        var monthly = S.monthly(usable.map(function (r) { return f.cur === 'usd' ? r : Object.assign({}, r, { $: Object.assign({}, r.$, { usd_m2: r.$.uzs_m2 }) }); }));
        AB.Chart.line(document.getElementById('ch-trend'), monthly.map(function (m) {
            return { x: m.month, short: F.month(m.month), label: F.month(m.month), y: m.median, tip: [[fmtM2(m.median), 'median 1 m²'], [F.n(m.n), 'ta analog']] };
        }), { format: compactM2, label: 'Oylik median narx' });

        // Turlar
        var tRows = AB.filter(all, { region_id: f.region, months: f.months, deal: f.deal });
        AB.Chart.hbar(document.getElementById('ch-types'), E.TYPES.map(function (t) {
            var n = tRows.filter(function (r) { return r.type === t[0]; }).length;
            return { label: t[1], value: n, tip: [[F.n(n), 'ta analog']], onClick: function () { f.type = t[0]; route(); } };
        }), { format: function (v) { return F.n(v); }, label: 'Turlar bo\'yicha soni' });

        // Xarita
        var node = document.getElementById('dash-map');
        var region = f.region ? Geo.districtsOf(f.region).map(function (d) { return Geo.center(d.id); }).filter(Boolean) : null;
        var m = AB.map(node);
        if (m) {
            var c1 = AB.cssVar('--series-1'), c2 = AB.cssVar('--series-muted'), ring = AB.cssVar('--card');
            var bounds = [];
            usable.slice(0, 2500).forEach(function (r) {
                var p = r.$.point;
                if (!p) return;
                var mk = L.circleMarker([p.lat, p.lng], { radius: 5, weight: 1.5, color: ring, fillColor: p.exact ? c1 : c2, fillOpacity: .9 }).addTo(m);
                mk.bindTooltip(esc(r.title || E.label(E.TYPES, r.type)) + '<br>' + esc(F.place(r)) + '<br><b>' + fmtM2(val(r)) + '</b> / m² · ' + F.n(r.area, 1) + ' m²');
                mk.on('click', function () { AB.go('#/qoshish/' + r.id); });
                bounds.push([p.lat, p.lng]);
            });
            if (region && region.length) m.fitBounds(region.map(function (p) { return [p.lat, p.lng]; }), { padding: [20, 20] });
            else if (bounds.length > 1) m.fitBounds(bounds, { padding: [20, 20], maxZoom: 11 });
        }
    };

    function kpi(label, value, sub) {
        return '<div class="kpi"><div class="kpi-label">' + esc(label) + '</div><div class="kpi-value">' + value + '</div><div class="kpi-sub">' + sub + '</div></div>';
    }

    function emptyState() {
        return '<div class="card empty"><h2>Baza hozircha bo\'sh</h2><p>Analoglarni qo\'lda kiriting yoki Excel/CSV fayldan yuklang. Sinab ko\'rish uchun namuna ma\'lumot ham yuklash mumkin.</p>' +
            '<div class="actions" style="justify-content:center;margin-top:14px"><a class="btn btn-primary" href="#/qoshish">' + icon('plus') + ' Qo\'lda qo\'shish</a>' +
            '<a class="btn" href="#/import">' + icon('upload') + ' Excel/CSV dan yuklash</a><a class="btn" href="#/sozlamalar">Namuna ma\'lumot (sinov)</a></div></div>';
    }

    function qualityList(q) {
        var items = [
            ['unusable', 'Narx yoki maydon yo\'q — hisobga kirmaydi', 'bad'],
            ['noDate', 'E\'lon/bitim sanasi yo\'q', 'bad'],
            ['noDistrict', 'Tuman/shahar ko\'rsatilmagan', 'bad'],
            ['outliers', 'Narx tuman medianasidan ±' + AB.Store.settings().outlier + ' % dan ko\'p farq qiladi', 'warn'],
            ['duplicates', 'Takroriy bo\'lishi mumkin (havola yoki narx+maydon bir xil)', 'warn'],
            ['stale', 'Eskirgan: ' + AB.Store.settings().stale + ' oydan eski', 'warn'],
            ['noRate', 'Kurs kiritilmagan — joriy kurs olingan', 'warn'],
            ['noCoords', 'Koordinata yo\'q (tuman markazi olinadi)', 'warn']
        ];
        return '<ul class="quality">' + items.map(function (it) {
            var n = q[it[0]].length, cls = n ? 'q-' + it[2] : 'q-ok';
            return '<li><span class="q-ico ' + cls + '" aria-hidden="true">' + (n ? '!' : '✓') + '</span>' +
                (n ? '<a href="javascript:void 0" data-quality="' + it[0] + '">' + esc(it[1]) + '</a>' : '<span>' + esc(it[1]) + '</span>') +
                '<span class="q-count">' + F.n(n) + '</span><span class="badge ' + (n ? (it[2] === 'bad' ? 'badge-danger' : 'badge-warning') : 'badge-success') + '">' + (n ? (it[2] === 'bad' ? 'Tuzating' : 'Tekshiring') : 'Yaxshi') + '</span></li>';
        }).join('') + '</ul>';
    }

    function indexTable(usable, idx, val, fmtM2, f) {
        var st = AB.Store.settings();
        var by = {};
        usable.forEach(function (r) { if (r.district_id) (by[r.district_id] = by[r.district_id] || []).push(r); });
        var regMed = {};
        usable.forEach(function (r) { (regMed[r.region_id] = regMed[r.region_id] || []).push(val(r)); });
        Object.keys(regMed).forEach(function (k) { regMed[k] = S.median(regMed[k]); });
        var list = Object.keys(by).map(function (k) {
            var rows = by[k], v = rows.map(val);
            var last = rows.map(function (r) { return r.listed_at || ''; }).sort().pop();
            return { id: Number(k), rows: rows, n: rows.length, med: S.median(v), q1: S.quantile(v, 0.25), q3: S.quantile(v, 0.75), last: last, k: regMed[rows[0].region_id] ? S.median(v) / regMed[rows[0].region_id] : null };
        }).sort(function (a, b) { return b.n - a.n || b.med - a.med; });
        if (!list.length) return '<p class="empty-note">Ma\'lumot yo\'q</p>';
        var shown = f.allDistricts ? list : list.slice(0, 12);
        return '<div class="table-wrap"><table class="table"><thead><tr><th>Tuman / shahar</th><th>Viloyat</th><th class="num">Analoglar</th><th class="num">Median 1 m²</th><th class="num">Q1 – Q3</th><th class="num">Viloyat medianasiga nisbati</th><th class="num">Oxirgi sana</th></tr></thead><tbody>' +
            shown.map(function (x) {
                var weak = x.n < st.min_n;
                return '<tr class="is-clickable" data-district-row="' + x.id + '" title="Ro\'yxatda ochish"><td class="cell-main">' + esc(Geo.districtName(x.id)) + (weak ? ' <span class="badge badge-warning">kam ma\'lumot</span>' : '') + '</td>' +
                    '<td class="muted">' + esc(Geo.regionName(Geo.district(x.id).region_id)) + '</td><td class="num">' + F.n(x.n) + '</td><td class="num"><b>' + fmtM2(x.med) + '</b></td>' +
                    '<td class="num muted">' + fmtM2(x.q1) + ' – ' + fmtM2(x.q3) + '</td><td class="num">' + (x.k ? F.n(x.k, 2) : '—') + '</td><td class="num">' + F.date(x.last) + '</td></tr>';
            }).join('') + '</tbody></table></div>' +
            (list.length > shown.length ? '<p class="muted" style="margin:8px 0 0">Yana ' + (list.length - shown.length) + ' ta hudud yashirilgan.</p>' : '');
    }

    function recentTable(all) {
        var list = all.slice().sort(function (a, b) { return (b.created_at || '').localeCompare(a.created_at || '') || b.id - a.id; }).slice(0, 7);
        return '<div class="table-wrap"><table class="table"><thead><tr><th>Analog</th><th class="num">Maydon</th><th class="num">1 m²</th><th class="num">Sana</th></tr></thead><tbody>' +
            list.map(function (r) {
                return '<tr class="is-clickable" onclick="location.hash=\'#/qoshish/' + r.id + '\'"><td><div class="cell-main">' + esc(r.title || E.label(E.TYPES, r.type)) + '</div><div class="cell-sub">' + esc(F.place(r)) + ' · ' + esc(r.source || '—') + '</div></td>' +
                    '<td class="num">' + F.n(r.area, 1) + ' m²</td><td class="num">' + F.usd(r.$.usd_m2) + '</td><td class="num">' + F.date(r.listed_at) + '</td></tr>';
            }).join('') + '</tbody></table></div>';
    }

    /* ------------------------------------------------------------------ */
    /* Analoglar ro'yxati                                                  */
    /* ------------------------------------------------------------------ */

    var QUALITY_LABELS = {
        unusable: 'narx yoki maydon yo\'q', noDate: 'sanasi yo\'q', noDistrict: 'tumani yo\'q', outliers: 'chetga chiqqan narx',
        duplicates: 'takroriy', stale: 'eskirgan', noRate: 'kurs taxminiy', noCoords: 'koordinatasiz'
    };

    pages.analoglar = function (main) {
        var f = state.list, PER = 50;
        var all = AB.prepared();
        var rows = AB.filter(all, { type: f.type, region_id: f.region, district_id: f.district, deal: f.deal, q: f.q, archived: f.archived });
        var q = AB.Quality.run(rows);
        if (f.quality && q[f.quality]) rows = q[f.quality];
        var outlierIds = {}; q.outliers.forEach(function (r) { outlierIds[r.id] = r.$.outlierOf; });
        var key = f.sort.replace('-', ''), dir = f.sort.charAt(0) === '-' ? -1 : 1;
        var get = {
            id: function (r) { return r.id; }, area: function (r) { return r.area || 0; }, price: function (r) { return r.$.usd || 0; },
            m2: function (r) { return r.$.usd_m2 || 0; }, date: function (r) { return r.listed_at || ''; }, place: function (r) { return F.place(r); }
        }[key] || function (r) { return r.id; };
        rows = rows.slice().sort(function (a, b) { var x = get(a), y = get(b); return (x > y ? 1 : x < y ? -1 : 0) * dir; });
        var pages_ = Math.max(1, Math.ceil(rows.length / PER));
        f.page = Math.min(f.page, pages_);
        var shown = rows.slice((f.page - 1) * PER, f.page * PER);
        var selCount = Object.keys(f.sel).filter(function (k) { return f.sel[k]; }).length;
        var th = function (k, label, cls) {
            var on = key === k;
            return '<th class="sortable ' + (cls || '') + '" data-sort="' + k + '">' + label + (on ? (dir < 0 ? ' ↓' : ' ↑') : '') + '</th>';
        };

        var h = '<div class="page-head"><div><h1>Analoglar</h1><p>' + F.n(rows.length) + ' ta topildi' + (f.quality ? ' · filtr: <span class="badge badge-warning">' + esc(QUALITY_LABELS[f.quality]) + '</span> <a href="javascript:void 0" data-clear-q>olib tashlash</a>' : '') + '</p></div>' +
            '<div class="actions"><a class="btn btn-primary" href="#/qoshish">' + icon('plus') + ' Qo\'shish</a>' +
            '<button class="btn" data-export>' + icon('download') + ' CSV (Excel)</button></div></div>';
        h += '<div class="filters">' +
            '<label>Qidirish<input class="input" data-l="q" value="' + esc(f.q) + '" placeholder="manzil, mo\'ljal, manba, #id"></label>' +
            '<label>Turi<select class="input" data-l="type">' + AB.options(E.TYPES, f.type, 'Hammasi') + '</select></label>' +
            '<label>Viloyat<select class="input" data-l="region">' + AB.regionOptions(f.region, 'Hammasi') + '</select></label>' +
            '<label>Tuman / shahar<select class="input" data-l="district">' + AB.districtOptions(f.region, f.district, 'Hammasi') + '</select></label>' +
            '<label>Narx turi<select class="input" data-l="deal">' + AB.options(E.DEALS, f.deal, 'Hammasi') + '</select></label>' +
            '<label class="chip" style="flex-direction:row;align-self:flex-end"><input type="checkbox" data-l="archived"' + (f.archived ? ' checked' : '') + '> Arxivdagilar ham</label>' +
            '</div>';
        if (selCount) {
            h += '<div class="alert alert-info actions">Tanlangan: <b>' + selCount + '</b> ta' +
                '<button class="btn btn-sm" data-bulk="compare">' + icon('scale') + ' Qiyosiy tahlilga</button>' +
                '<button class="btn btn-sm" data-bulk="archive">' + icon('archive') + ' Arxivga / qaytarish</button>' +
                '<button class="btn btn-sm btn-danger" data-bulk="delete">' + icon('trash') + ' O\'chirish</button>' +
                '<button class="btn btn-sm" data-bulk="none">Bekor qilish</button></div>';
        }
        if (!rows.length) {
            h += '<div class="card empty"><h2>Analog topilmadi</h2><p>Filtrlarni o\'zgartiring yoki yangi analog qo\'shing.</p></div>';
        } else {
            h += '<div class="table-wrap"><table class="table"><thead><tr><th><input type="checkbox" data-all aria-label="Hammasini tanlash"></th>' +
                th('id', '#') + '<th>Analog</th>' + th('place', 'Hudud') + th('area', 'Maydon', 'num') + th('price', 'Narx', 'num') + th('m2', '1 m²', 'num') + th('date', 'Sana', 'num') + '<th>Belgilar</th><th></th></tr></thead><tbody>' +
                shown.map(function (r) {
                    var flags = [];
                    if (r.demo) flags.push('<span class="badge badge-warning">namuna</span>');
                    if (r.status === 'archived') flags.push('<span class="badge">arxiv</span>');
                    if (r.deal === 'sale') flags.push('<span class="badge badge-success">bitim</span>');
                    if (outlierIds[r.id]) flags.push('<span class="badge badge-danger" title="Tuman medianasi: ' + F.usd(outlierIds[r.id]) + '">chetga chiqqan</span>');
                    if (!r.listed_at) flags.push('<span class="badge badge-danger">sanasiz</span>');
                    if (!r.$.usable) flags.push('<span class="badge badge-danger">to\'liq emas</span>');
                    var price = r.price ? (r.currency === 'USD' ? F.usd(r.price) : F.som(r.price)) : '—';
                    return '<tr class="' + (f.sel[r.id] ? 'is-picked' : '') + '"><td><input type="checkbox" data-sel="' + r.id + '"' + (f.sel[r.id] ? ' checked' : '') + ' aria-label="Tanlash #' + r.id + '"></td>' +
                        '<td class="muted tnum">' + r.id + '</td>' +
                        '<td><div class="cell-main">' + esc(r.title || E.label(E.TYPES, r.type)) + '</div><div class="cell-sub">' + esc(E.label(E.TYPES, r.type)) +
                        (r.rooms ? ' · ' + r.rooms + ' xona' : '') + (r.floor ? ' · ' + r.floor + '/' + (r.floors_total || '?') + ' qavat' : '') + (r.condition ? ' · ' + esc(r.condition) : '') + '</div>' +
                        '<div class="cell-sub">' + (r.url ? '<a href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer nofollow">' + esc(r.source || 'havola') + '</a>' : esc(r.source || '')) + (r.address ? ' · ' + esc(r.address) : '') + (r.landmark ? ' · ' + esc(r.landmark) : '') + '</div></td>' +
                        '<td><div>' + esc(r.district_id ? Geo.districtName(r.district_id) : '—') + '</div><div class="cell-sub">' + esc(Geo.regionName(r.region_id)) + '</div></td>' +
                        '<td class="num">' + F.n(r.area, 1) + ' m²' + (r.land_area ? '<div class="cell-sub">yer ' + F.n(r.land_area) + ' m²</div>' : '') + '</td>' +
                        '<td class="num">' + price + (r.currency === 'UZS' && r.$.usd ? '<div class="cell-sub">≈ ' + F.usd(r.$.usd) + '</div>' : '') + '</td>' +
                        '<td class="num"><b>' + F.usd(r.$.usd_m2) + '</b><div class="cell-sub">' + F.som(r.$.uzs_m2) + '</div></td>' +
                        '<td class="num">' + F.date(r.listed_at) + '</td><td>' + flags.join(' ') + '</td>' +
                        '<td class="num"><a class="btn btn-sm" href="#/qoshish/' + r.id + '" title="Tahrirlash" aria-label="Tahrirlash">' + icon('edit', 14) + '</a></td></tr>';
                }).join('') + '</tbody></table></div>';
            if (pages_ > 1) {
                h += '<div class="pager">' + ((f.page - 1) * PER + 1) + '–' + Math.min(f.page * PER, rows.length) + ' / ' + rows.length +
                    '<button class="btn btn-sm" data-page="-1"' + (f.page <= 1 ? ' disabled' : '') + '>←</button><button class="btn btn-sm" data-page="1"' + (f.page >= pages_ ? ' disabled' : '') + '>→</button></div>';
            }
        }
        main.innerHTML = h;

        var deb;
        main.querySelectorAll('[data-l]').forEach(function (inp) {
            var ev = inp.tagName === 'INPUT' && inp.type !== 'checkbox' ? 'input' : 'change';
            inp.addEventListener(ev, function () {
                var k = inp.dataset.l;
                f[k] = inp.type === 'checkbox' ? inp.checked : inp.value;
                if (k === 'region') f.district = '';
                f.page = 1;
                clearTimeout(deb);
                deb = setTimeout(function () {
                    route();
                    if (k === 'q') { var s = document.querySelector('[data-l="q"]'); s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
                }, k === 'q' ? 250 : 0);
            });
        });
        var cq = main.querySelector('[data-clear-q]'); if (cq) cq.addEventListener('click', function () { f.quality = ''; route(); });
        main.querySelectorAll('[data-sort]').forEach(function (t) {
            t.addEventListener('click', function () { var k = t.dataset.sort; f.sort = (f.sort === '-' + k ? '' : '-') + k; route(); });
        });
        main.querySelectorAll('[data-page]').forEach(function (b) { b.addEventListener('click', function () { f.page += Number(b.dataset.page); route(); }); });
        main.querySelectorAll('[data-sel]').forEach(function (c) { c.addEventListener('change', function () { f.sel[c.dataset.sel] = c.checked; route(); }); });
        var allBox = main.querySelector('[data-all]');
        if (allBox) allBox.addEventListener('change', function () { shown.forEach(function (r) { f.sel[r.id] = allBox.checked; }); route(); });
        main.querySelector('[data-export]').addEventListener('click', function () {
            AB.download('analoglar-' + U.today() + '.csv', AB.CSV.exportAnalogs(rows));
        });
        main.querySelectorAll('[data-bulk]').forEach(function (b) {
            b.addEventListener('click', function () {
                var ids = Object.keys(f.sel).filter(function (k) { return f.sel[k]; }).map(Number);
                var act = b.dataset.bulk;
                if (act === 'none') { f.sel = {}; route(); return; }
                if (act === 'delete') {
                    if (!confirm(ids.length + ' ta analog butunlay o\'chiriladi. Qaytarib bo\'lmaydi (zaxira nusxangiz bo\'lmasa). Davom etasizmi?')) return;
                    AB.Store.remove(ids); f.sel = {}; AB.toast(ids.length + ' ta analog o\'chirildi'); route(); return;
                }
                if (act === 'archive') {
                    ids.forEach(function (id) { var a = AB.Store.get(id); if (a) a.status = a.status === 'archived' ? 'active' : 'archived'; });
                    AB.Store.save(); f.sel = {}; route(); return;
                }
                if (act === 'compare') {
                    var first = AB.Store.get(ids[0]);
                    AB.state.compare = AB.state.compare || {};
                    AB.state.compare.chosen = ids;
                    if (first) AB.state.compare.subject = Object.assign({}, AB.state.compare.subject || {}, { type: first.type });
                    f.sel = {};
                    AB.go('#/qiyosiy');
                }
            });
        });
    };

    /* ------------------------------------------------------------------ */
    /* Ishga tushirish                                                      */
    /* ------------------------------------------------------------------ */

    AB.start = function () {
        AB.Store.load();
        shell();
        window.addEventListener('hashchange', route);
        var resize;
        window.addEventListener('resize', function () {
            clearTimeout(resize);
            resize = setTimeout(function () { if (/^#\/?(dashboard)?$/.test(location.hash || '#/')) route(); }, 250);
        });
        route();
        // Bugungi kurs (bir kunda bir marta)
        var st = AB.Store.settings();
        if (st.usd_rate_day !== U.today()) AB.Rates.refresh().then(function (r) { if (r) foot(); });
    };
})();
