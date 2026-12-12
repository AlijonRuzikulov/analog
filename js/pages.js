/*
 * Sahifalar: yozuv qo'shish/tahrirlash, Excel/CSV import, sozlamalar.
 * Maydonlar va hisob domendan (AB.D) olinadi — ikkala sayt uchun bir xil kod.
 */
(function () {
    'use strict';
    var AB = window.AB, U = AB.U, Geo = AB.Geo, S = AB.Stats, E = AB.Enum, F = AB.F, X = AB.X, D = AB.D, Fields = AB.Fields, esc = U.esc, icon = AB.icon;
    var pages = AB.pages, state = AB.state;

    function suffix(control, text) { return '<div class="input-wrap has-suffix">' + control + '<span class="input-suffix">' + esc(text) + '</span></div>'; }
    function fld(name, label, control, span, hint, req) { return X.field({ id: 'f-' + name, label: label, control: control, span: span || 3, hint: hint, req: req }); }
    function debounce(fn, ms) { var t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; }

    /** Domen maydonining boshqaruv elementi */
    function control(f, value, cat, rec) {
        var id = 'f-' + f.key, ph = f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : '';
        switch (f.type) {
            case 'select':
                return '<select class="input" id="' + id + '" name="' + f.key + '">' + AB.options(Fields.options(f), value, '— tanlang —') + '</select>';
            case 'combo':
                return '<input class="input" id="' + id + '" name="' + f.key + '" data-combo="' + f.key + '" autocomplete="off" value="' + esc(value || '') + '"' + (ph || ' placeholder="Tanlang"') + '>';
            case 'multi':
                return X.checks(f.key, Fields.options(f), value || []);
            case 'check':
                return '<div class="check-line">' + X.check(f.key, f.label, value === true) + '</div>';
            case 'num': case 'pct': case 'int': case 'year': {
                var attrs = 'inputmode="' + (f.type === 'num' || f.type === 'pct' ? 'decimal' : 'numeric') + '" autocomplete="off"' + ph;
                var inp = X.input(f.key, value === null || value === undefined ? '' : value, attrs);
                return f.unit ? suffix(inp, f.unit) : inp;
            }
            default:
                return X.input(f.key, value, 'maxlength="' + (f.max || 250) + '"' + ph);
        }
    }
    function fieldHtml(f, value, cat, rec) {
        var on = Fields.applies(f, cat);
        return X.field({ id: f.type === 'multi' || f.type === 'check' ? null : 'f-' + f.key, label: f.type === 'check' ? null : f.label, span: f.span || 4, req: f.req, hint: f.hint,
            control: control(f, value, cat, rec), cls: 'dyn', attrs: ' data-field="' + f.key + '"' + (on ? '' : ' hidden') });
    }
    /** Toifa o'zgarganda maydonlarni ko'rsatish/yashirish (yashiringanlari formaga kirmaydi) */
    function applyCategory(form, cat) {
        form.querySelectorAll('[data-field]').forEach(function (el) {
            var f = Fields.get(el.dataset.field), on = !f || Fields.applies(f, cat);
            el.hidden = !on;
            el.querySelectorAll('input, select, textarea').forEach(function (x) { x.disabled = !on; });
        });
    }
    /** Formadagi qiymatlar */
    function collect(form) {
        var out = {}, fd = new FormData(form);
        fd.forEach(function (v, k) { var f = Fields.get(k); if (f && f.type === 'multi') (out[k] = out[k] || []).push(v); else out[k] = v; });
        Fields.list().forEach(function (f) {
            var el = form.querySelector('[data-field="' + f.key + '"]');
            if (!el || el.hidden) return;
            if (f.type === 'check') out[f.key] = !!form.querySelector('[name="' + f.key + '"]:checked');
            if (f.type === 'multi' && !out[f.key]) out[f.key] = [];
        });
        return out;
    }
    /** Ochiladigan ro'yxat elementlari: domendagi ro'yxat (ommaboplari avval) + bazada uchraganlari, har biri nechta yozuvda borligi bilan */
    function comboItems(f, form) {
        var c = form.querySelector('[name="category"]:checked') || form.querySelector('select[name="category"]');
        var cat = c ? c.value : D.categories[0].id, brand = form.brand ? form.brand.value.trim() : '';
        if (f.after && !brand) return [];
        var base = typeof f.options === 'function' ? f.options(cat, { brand: brand }) : (f.options || []), top = f.top ? f.top(cat) : 0;
        var rows = AB.Store.all().filter(function (a) { return a.category === cat && (!f.after || U.key(a.brand) === U.key(brand)); });
        var cnt = {}; rows.forEach(function (a) { if (U.has(a[f.key])) { var k = U.key(a[f.key]); cnt[k] = (cnt[k] || 0) + 1; } });
        var seen = {}, out = [], mono = f.key === 'brand';
        base.forEach(function (v, i) { seen[U.key(v)] = 1; out.push({ v: v, g: top ? (i < top ? 'O\'zbekistonda ommabop' : 'Boshqa markalar') : null, n: cnt[U.key(v)] || 0, mono: mono }); });
        AB.distinct(rows, f.key).forEach(function (v) { if (!seen[U.key(v)]) { seen[U.key(v)] = 1; out.push({ v: v, g: base.length ? 'Bazada uchragan' : null, n: cnt[U.key(v)] || 0, mono: mono }); } });
        return out;
    }
    function bindCombos(form) {
        form.querySelectorAll('input[data-combo]').forEach(function (inp) {
            var f = Fields.get(inp.dataset.combo);
            if (f) AB.combo(inp, function () { return comboItems(f, form); }, { empty: function () { return f.after && !(form.brand && form.brand.value.trim()) ? 'Avval markani tanlang.' : 'Ro\'yxatda yo\'q — yozganingiz shundayligicha saqlanadi.'; } });
        });
    }
    AB.formKit = { control: control, fieldHtml: fieldHtml, applyCategory: applyCategory, collect: collect, bindCombos: bindCombos };

    /* ------------------------------------------------------------------ */
    /* Qo'shish / tahrirlash                                               */
    /* ------------------------------------------------------------------ */

    pages.qoshish = function (main, args, query) {
        var st = AB.Store.settings();
        var id = args[0] ? Number(args[0]) : null;
        var a = id ? AB.Store.get(id) : null;
        if (id && !a) { AB.missing(main, id); return; }
        var last = state.lastForm || {};
        var v = a ? Object.assign({}, a) : Object.assign({ category: D.categories[0].id, deal: 'offer', currency: 'USD' }, last, query.cat ? { category: query.cat } : {});
        var photos = (v.photos || []).slice(), removed = [];
        AB.view({ title: a ? 'Yozuv #' + a.id + ' — tahrirlash' : 'Yangi yozuv', nav: '' });

        var secHtml = {};
        D.sections.forEach(function (s) { secHtml[s.id] = ''; });
        secHtml.main = '<div class="field span-12"><label>Toifa<span class="req">*</span></label><div class="cat-pick" role="radiogroup" aria-label="Toifa">' + D.categories.map(function (c) {
            return '<label class="cat-opt" style="--c:' + c.color + '"><input type="radio" name="category" value="' + c.id + '"' + (v.category === c.id ? ' checked' : '') + '><span>' + AB.Art.of({ category: c.id }) + '<b>' + esc(c.short) + '</b></span></label>';
        }).join('') + '</div></div>' +
            '<div class="field span-6"><label>Narx turi</label><div class="seg is-wide">' + E.DEALS.map(function (o) { return '<label><input type="radio" name="deal" value="' + o[0] + '"' + (v.deal === o[0] ? ' checked' : '') + '><span>' + (o[0] === 'sale' ? 'Bitim (sotilgan)' : 'Taklif (e\'lon)') + '</span></label>'; }).join('') + '</div><p class="field-hint">Taklif narxiga savdolashish tuzatishi qo\'llanadi</p></div>' +
            fld('title', D.id === 'vehicles' ? 'Nomi' : 'Obyekt nomi', X.input('title', v.title, 'maxlength="250" placeholder="' + (D.id === 'vehicles' ? 'bo\'sh: marka, model va yildan' : 'Do\'kon, 1-qavat, Chilonzor') + '"'), 6, D.id === 'vehicles' ? 'Uskunalar uchun majburiy' : 'Bo\'sh bo\'lsa — toifa va maydondan');
        secHtml.location = D.map
            ? AB.mapPickerHtml(v) + fld('region_id', 'Viloyat', X.select('region_id', AB.regionOptions(v.region_id, '— tanlang —')), 6, null, true) +
                fld('district_id', 'Tuman / shahar', X.select('district_id', AB.districtOptions(v.region_id, v.district_id, '— tanlang —')), 6) +
                fld('landmark', 'Mo\'ljal', X.input('landmark', v.landmark, 'maxlength="250" placeholder="ro\'yxatdan tanlang yoki yozing"'), 6) +
                fld('address', 'Manzil', X.input('address', v.address, 'maxlength="250" placeholder="xaritadagi nuqtadan o\'zi yoziladi"'), 6)
            : fld('region_id', 'Viloyat', X.select('region_id', AB.regionOptions(v.region_id, '— tanlang —')), 4, null, true) +
                fld('district_id', 'Tuman / shahar', X.select('district_id', AB.districtOptions(v.region_id, v.district_id, '— tanlang —')), 4) +
                fld('address', 'Manzil / joy', X.input('address', v.address, 'maxlength="250" placeholder="avtobozor, maydon…"'), 4);
        secHtml.price = fld('price', 'Narx', X.input('price', v.price, 'inputmode="decimal" autocomplete="off" placeholder="65 000"'), 4, null, true) +
            '<div class="field span-2"><label>Valyuta</label><div class="seg">' + E.CURRENCIES.map(function (o) { return '<label><input type="radio" name="currency" value="' + o[0] + '"' + (v.currency === o[0] ? ' checked' : '') + '><span>' + o[1] + '</span></label>'; }).join('') + '</div></div>' +
            fld('listed_at', 'E\'lon / bitim sanasi', X.input('listed_at', v.listed_at, 'type="date" max="' + U.today() + '"'), 3, 'Bozor sharoiti tuzatishi shundan') +
            fld('usd_rate', 'USD kursi', X.input('usd_rate', v.usd_rate, 'inputmode="decimal" placeholder="avtomatik"'), 3, 'Bo\'sh: sana bo\'yicha cbu.uz dan');
        D.fields.forEach(function (f) { secHtml[f.sec] = (secHtml[f.sec] || '') + fieldHtml(f, v[f.key], v.category, v); });
        secHtml.photos = '<div class="field span-12"><label class="dropzone" id="dropzone"><input type="file" accept="image/*" multiple hidden data-files>' + icon('images', 30) +
            '<b>Rasmlarni shu yerga tashlang yoki tanlang</b><span>JPG, PNG, WebP · 12 tagacha · kichraytirib umumiy bazaga yuklanadi</span></label><div class="photo-grid" id="photo-grid"></div></div>';

        var h = X.head({ crumbs: [['Katalog', '#/katalog']].concat(a ? [['#' + a.id, '#/analog/' + a.id], ['Tahrirlash']] : [['Yangi yozuv']]),
            title: a ? 'Yozuv #' + a.id + ' — tahrirlash' : 'Yangi yozuv', icon: a ? 'square-pen' : 'plus',
            sub: a ? esc(F.title(a)) : 'Majburiy: toifa, viloyat, narx va ' + (D.id === 'vehicles' ? 'marka, model, yili' : 'maydon') + '. Maydonlar fair-valuejs bilan bir xil.',
            actions: a ? '<a class="btn" href="#/analog/' + a.id + '">' + icon('eye', 16) + ' Ko\'rish</a>' : '' });
        h += '<div class="wrap section-tight"><div class="form-layout"><nav class="form-nav" aria-label="Bo\'limlar">' + D.sections.map(function (s) {
            return '<a href="#" data-jump="' + s.id + '">' + icon(s.icon, 16) + '<span>' + esc(s.title) + '</span><i data-dot="' + s.id + '"></i></a>';
        }).join('') + '</nav>' +
            '<form id="analog-form" class="form-cards" novalidate>' + D.sections.map(function (s) {
                return '<section class="card form-sec" id="sec-' + s.id + '"><header class="form-sec-head"><span class="form-sec-ico">' + icon(s.icon, 18) + '</span><h2>' + esc(s.title) + '</h2></header><div class="card-body"><div class="form-grid">' + secHtml[s.id] + '</div></div></section>';
            }).join('') +
            '<input type="hidden" name="author" value="' + esc(a ? (a.author || st.author || '') : (st.author || '')) + '">' +
            '<div id="form-errors"></div>' +
            '<div class="form-bar">' + (a ? '<button class="btn btn-ghost" type="button" data-delete>' + icon('trash-2', 16) + '<span class="hide-sm"> O\'chirish</span></button>' : '') + '<span class="grow"></span>' +
            '<a class="btn btn-ghost" href="' + (a ? '#/analog/' + a.id : '#/katalog') + '">Bekor qilish</a>' +
            (a ? '' : '<button class="btn" type="submit" name="go" value="again">' + icon('plus', 16) + '<span class="hide-sm"> Saqlash va yana</span></button>') +
            '<button class="btn btn-primary" type="submit" name="go" value="show">' + icon('check', 16) + ' Saqlash</button></div></form>' +
            '<aside class="form-side"><div class="sheet sheet-live"><div class="sheet-art" id="live-art" aria-hidden="true"></div></div>' + X.card({ title: 'Tezkor tekshiruv', icon: 'gauge', sub: 'Narx shu guruhdagi boshqa analoglarga mosmi?' }, '<div id="live-check" class="live-check muted">Narx va asosiy ma\'lumotni kiriting.</div>') +
            X.card({ title: 'To\'ldirilganlik', icon: 'badge-check', sub: 'fair-valuejs obyektiga mos maydonlar' }, '<ul class="fill-list" id="fill-list"></ul>') + '</aside></div></div>';
        main.innerHTML = h;

        var form = document.getElementById('analog-form');
        var cat = function () { var c = form.querySelector('[name="category"]:checked'); return c ? c.value : D.categories[0].id; };
        applyCategory(form, cat());
        bindCombos(form);
        form.querySelectorAll('[name="category"]').forEach(function (r) {
            r.addEventListener('change', function () { applyCategory(form, cat()); check(); });
        });
        if (D.map) AB.locationPicker(form, check);
        else {
            form.region_id.addEventListener('change', function () { form.district_id.innerHTML = AB.districtOptions(form.region_id.value, '', '— tanlang —'); check(); });
        }
        form.addEventListener('input', debounce(check, 200));
        form.addEventListener('change', check);
        ['input', 'change'].forEach(function (ev) { form.addEventListener(ev, function (e) { if (e.target.classList) e.target.classList.remove('is-invalid'); }); });
        main.querySelectorAll('[data-jump]').forEach(function (l) {
            l.addEventListener('click', function (e) { e.preventDefault(); var t = document.getElementById('sec-' + l.dataset.jump); if (t) window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - 90, behavior: 'smooth' }); });
        });

        // Rasmlar
        var grid = document.getElementById('photo-grid'), drop = document.getElementById('dropzone');
        function drawPhotos() {
            grid.innerHTML = photos.map(function (p, i) {
                return '<div class="photo-item' + (i === 0 ? ' is-cover' : '') + '"><span class="ph has-photo"><img alt="" data-photo="' + esc(p) + '"></span>' + (i === 0 ? '<em>Asosiy</em>' : '') +
                    '<div class="photo-acts">' + (i ? '<button type="button" data-cover="' + i + '" title="Asosiy qilish" aria-label="Asosiy qilish">' + icon('star', 14) + '</button>' : '') + '<button type="button" data-rm="' + i + '" title="O\'chirish" aria-label="Rasmni o\'chirish">' + icon('trash-2', 14) + '</button></div></div>';
            }).join('');
            AB.Photos.hydrate(grid);
            grid.querySelectorAll('[data-rm]').forEach(function (b) { b.addEventListener('click', function () { removed.push(photos.splice(+b.dataset.rm, 1)[0]); drawPhotos(); check(); }); });
            grid.querySelectorAll('[data-cover]').forEach(function (b) { b.addEventListener('click', function () { var p = photos.splice(+b.dataset.cover, 1)[0]; photos.unshift(p); drawPhotos(); }); });
        }
        function addFiles(files) {
            var list = Array.prototype.slice.call(files || []).slice(0, Math.max(0, 12 - photos.length));
            if (!list.length) return;
            drop.classList.add('is-busy');
            Promise.all(list.map(function (f) { return AB.Photos.add(f).then(function (pid) { photos.push(pid); }, function (err) { AB.toast(err.message, 'error'); }); }))
                .then(function () { drop.classList.remove('is-busy'); drawPhotos(); check(); });
        }
        drop.querySelector('[data-files]').addEventListener('change', function (e) { addFiles(e.target.files); e.target.value = ''; });
        ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-over'); }); });
        ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('is-over'); }); });
        drop.addEventListener('drop', function (e) { addFiles(e.dataTransfer.files); });
        drawPhotos();

        function data() { var d = collect(form); d.photos = photos.slice(); return d; }
        function check() {
            if (!form.isConnected) return; // sahifa allaqachon almashgan
            var rec = AB.Store.clean(data()), c = AB.calc(rec);
            // Chizma kiritilayotgan ma'lumotga qarab o'zgaradi: toifa, qavatlar, qavat, kuzov
            var ak = [rec.category, rec.floors_total, rec.floor, rec.detached, rec.body_type].join('|'), la = document.getElementById('live-art');
            if (la && la.dataset.k !== ak) { la.dataset.k = ak; la.innerHTML = AB.Art.of(rec); }
            var keys = D.fields.filter(function (f) { return Fields.applies(f, rec.category); });
            var val = function (f) { return f.type === 'check' ? rec[f.key] === true : U.has(rec[f.key]); };
            var filled = keys.filter(val).length;
            var base = [['Toifa', !!rec.category], ['Viloyat va tuman', !!(rec.region_id && rec.district_id)], ['Narx va sana', !!(rec.price && rec.listed_at)], ['Rasm', photos.length > 0]];
            document.getElementById('fill-list').innerHTML = base.map(function (b) { return '<li class="' + (b[1] ? 'ok' : '') + '">' + icon(b[1] ? 'circle-check' : 'circle-help', 15) + b[0] + '</li>'; }).join('') +
                '<li class="' + (filled === keys.length ? 'ok' : '') + '">' + icon(filled === keys.length ? 'circle-check' : 'circle-help', 15) + 'Xususiyatlar: ' + filled + ' / ' + keys.length + '</li>' +
                '<li class="fill-bar"><i style="--w:' + Math.round((base.filter(function (b) { return b[1]; }).length + filled) / (base.length + keys.length) * 100) + '%"></i></li>';
            D.sections.forEach(function (s) {
                var dot = main.querySelector('[data-dot="' + s.id + '"]');
                var fs = keys.filter(function (f) { return f.sec === s.id; });
                var done = s.id === 'location' ? !!rec.region_id : s.id === 'price' ? !!rec.price : s.id === 'photos' ? photos.length > 0 : s.id === 'main' ? !!rec.category : fs.length && fs.some(val);
                if (dot) dot.className = done ? 'is-done' : '';
            });
            var box = document.getElementById('live-check');
            if (!c.usable || !rec.region_id) { box.className = 'live-check muted'; box.textContent = 'Narx, viloyat va asosiy ko\'rsatkichlarni kiriting.'; return; }
            var peers = AB.filter(AB.prepared(), { category: rec.category, months: 24 }).filter(function (r) { return r.id !== id && r.$.unit !== null; });
            var g = peers.filter(function (r) { return D.groupKey(r) === D.groupKey(rec); });
            var ref = g.length >= 3 ? { list: g, name: D.unit ? (rec.district_id ? Geo.districtName(rec.district_id) : Geo.regionName(rec.region_id)) : [rec.brand, rec.model].filter(Boolean).join(' ') } : null;
            if (!ref && D.unit) { var rg = peers.filter(function (r) { return r.region_id === rec.region_id; }); if (rg.length >= 3) ref = { list: rg, name: Geo.regionName(rec.region_id) }; }
            var html = '<div class="live-value">' + (D.unit ? F.usd(c.unit) + ' <small>/ ' + D.unit.label + '</small>' : F.usd(c.usd)) + '</div>' +
                '<div class="muted-note">' + (D.unit ? F.som(c.unit_uzs) + ' / ' + D.unit.label + ' · jami ' + F.usd(c.usd) : F.som(c.uzs)) + (c.rate_estimated ? ' (joriy kurs)' : '') + '</div>';
            if (ref) {
                var med = S.median(ref.list.map(function (r) { return r.$.unit; })), diff = (c.unit / med - 1) * 100, bad = Math.abs(diff) > st.outlier;
                html += X.alert(bad ? 'warning' : 'success', esc(ref.name) + ' medianasi (' + ref.list.length + ' ta): <b>' + F.usd(med) + '</b>. Bu yozuv: <b>' + F.pct(diff) + '</b>' + (bad ? ' — juda farq qiladi, narx / o\'lchov / valyutani tekshiring.' : ' — me\'yorda.'));
            } else html += X.alert('info', 'Bu guruhda solishtirish uchun hali yetarli narx yo\'q.');
            box.className = 'live-check'; box.innerHTML = html;
        }
        check();

        var go = 'show';
        form.querySelectorAll('button[type=submit]').forEach(function (b) { b.addEventListener('click', function () { go = b.value; }); });
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            var d = data(), errors = [];
            var need = function (ok, key, msg) { if (!ok) errors.push({ key: key, msg: msg }); };
            need(U.has(d.category), 'category', 'Toifani tanlang.');
            need(U.has(d.region_id), 'region_id', 'Viloyatni tanlang.');
            need(U.num(d.price) > 0, 'price', 'Narxni kiriting.');
            if (d.currency === 'UZS' && U.num(d.price) > 0 && U.num(d.price) < 100000) errors.push({ key: 'price', msg: 'So\'mdagi narx juda kichik — valyutani tekshiring.' });
            if (d.currency === 'USD' && U.num(d.price) > 50000000) errors.push({ key: 'price', msg: 'Dollardagi narx juda katta — valyutani tekshiring.' });
            errors = errors.concat(D.validate(AB.Store.clean(d)));
            form.querySelectorAll('.is-invalid').forEach(function (x) { x.classList.remove('is-invalid'); });
            errors.forEach(function (er) { var el = form.querySelector('[name="' + er.key + '"]'); if (el) el.classList.add('is-invalid'); });
            var box = document.getElementById('form-errors');
            if (errors.length) {
                box.innerHTML = X.alert('warning', '<b>Tekshiring:</b><ul>' + errors.map(function (x) { return '<li>' + esc(x.msg) + '</li>'; }).join('') + '</ul>');
                var first = form.querySelector('[name="' + errors[0].key + '"]');
                if (first) { first.focus({ preventScroll: true }); first.scrollIntoView({ block: 'center' }); }
                return;
            }
            box.innerHTML = '';
            var buttons = form.querySelectorAll('.form-bar button');
            buttons.forEach(function (b) { b.disabled = true; });
            // Kursi kiritilmagan bo'lsa — e'lon sanasidagi Markaziy bank kursi bilan birga saqlanadi.
            (U.num(d.usd_rate) > 0 ? Promise.resolve(null) : AB.Rates.fetch(d.listed_at || U.today())).then(function (rate) {
                if (rate) d.usd_rate = rate;
                if (!a) return AB.Store.add(d);
                // Faqat o'zgargan maydonlar yuboriladi: shu orada boshqa kishi o'zgartirgan maydonlar ustiga yozilmaydi.
                var before = AB.Store.clean(a), after = AB.Store.clean(d), changes = {};
                Object.keys(after).forEach(function (k) { if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) changes[k] = after[k]; });
                return Object.keys(changes).length ? AB.Store.update(a.id, changes) : a;
            }).then(function (saved) {
                removed.forEach(function (p) { if (photos.indexOf(p) < 0) AB.Photos.remove(p); });
                state.lastForm = { category: d.category, deal: d.deal, region_id: d.region_id, district_id: d.district_id, currency: d.currency, listed_at: d.listed_at };
                AB.toast(a ? 'O\'zgarishlar saqlandi' : 'Yozuv #' + saved.id + ' qo\'shildi');
                AB.go(go === 'again' ? '#/qoshish?cat=' + d.category : '#/analog/' + saved.id);
            }, function (err) {
                buttons.forEach(function (b) { b.disabled = false; });
                box.innerHTML = X.alert('danger', '<b>Saqlanmadi:</b> ' + esc(err.message) + (err.status === 401 ? ' <a href="#/sozlamalar">Sozlamalar</a>' : ''));
                box.scrollIntoView({ block: 'center' });
            });
        });
        var del = form.querySelector('[data-delete]');
        if (del) del.addEventListener('click', function () {
            if (!confirm('Yozuv #' + a.id + ' umumiy bazadan butunlay o\'chiriladi. Davom etasizmi?')) return;
            del.disabled = true;
            AB.Store.remove(a.id).then(function () { AB.toast('Yozuv #' + a.id + ' o\'chirildi'); AB.go(AB.href('katalog', { cat: a.category })); },
                function (err) { del.disabled = false; AB.fail(err); });
        });
    };

    /* ------------------------------------------------------------------ */
    /* Import                                                               */
    /* ------------------------------------------------------------------ */

    pages['import'] = function (main) {
        AB.view({ title: 'Import (Excel / CSV)', nav: 'import' });
        var st = AB.Store.settings(), imp = state.imp = state.imp || { text: '', category: '', region: '', author: st.author, preview: null };
        var cols = AB.CSV.columns();
        var REQ = ['category', 'region', 'price'].concat(D.fields.filter(function (f) { return f.req && !f.when; }).map(function (f) { return f.key; }));
        var descr = function (c) {
            if (c.key === 'category') return D.categories.map(function (x) { return x.short; }).join(' / ');
            if (c.key === 'deal') return 'taklif yoki bitim (bo\'sh — taklif)';
            if (c.key === 'currency') return 'USD yoki so\'m';
            if (c.key === 'usd_rate') return 'bo\'sh — cbu.uz dan sana bo\'yicha';
            if (c.key === 'listed_at') return '15.11.2026 yoki 2026-11-15';
            if (c.key === 'region') return 'Samarqand viloyati';
            if (c.key === 'district') return 'Kattaqo\'rg\'on shahri';
            if (c.key === 'title') return 'ixtiyoriy';
            var f = c.field;
            if (!f) return '';
            if (f.type === 'select') return Fields.options(f).map(function (o) { return o[1]; }).join(' / ');
            if (f.type === 'multi') return '";" bilan: ' + Fields.options(f).slice(0, 2).map(function (o) { return o[1]; }).join('; ') + '…';
            if (f.type === 'check') return 'ha / yo\'q';
            return f.label + (f.unit ? ', ' + f.unit : '');
        };
        var h = X.head({ art: AB.Art.of(D.id === 'vehicles' ? { category: 'machinery', body_type: 'Qadoqlash liniyasi' } : { category: 'warehouse' }), crumbs: [['Import']], title: 'Excel / CSV dan yuklash', icon: 'file-spreadsheet', sub: 'Ko\'p analogni bir yo\'la: ustunlar avtomatik taniladi, xatolar qatorma-qator ko\'rsatiladi.' });
        h += '<div class="wrap section-tight"><div class="grid grid-side">' +
            X.card({ title: '1. Shablon', icon: 'file-text', flush: true, sub: 'Ustun nomlari shunday bo\'lsin (rus / o\'zbek sinonimlari ham taniladi). Tartibi muhim emas.',
                actions: '<button class="btn btn-sm" type="button" data-template>' + icon('download', 14) + ' Shablon</button>' },
                '<div class="table-wrap"><table class="table table-sm cols-table"><thead><tr><th>Ustun</th><th>Qanday yoziladi</th></tr></thead><tbody>' +
                cols.map(function (c) { return '<tr><td><code>' + esc(c.csv[0]) + '</code>' + (REQ.indexOf(c.key) >= 0 ? '<span class="req">*</span>' : '') + '</td><td class="muted">' + esc(descr(c)) + '</td></tr>'; }).join('') +
                '</tbody></table></div>') +
            '<div class="stack">' + X.card({ title: '2. Ma\'lumotni bering', icon: 'upload', sub: '.xlsx faylni Excel\'da "Saqlash → CSV UTF-8" qiling yoki jadvalni sarlavhasi bilan belgilab shu yerga qo\'ying (Ctrl+V).' },
                '<div class="form-grid">' +
                X.field({ label: 'CSV fayl', span: 12, control: '<label class="dropzone is-small">' + icon('upload', 22) + '<b>CSV faylni tanlang</b><span>yoki ustiga tashlang</span><input type="file" accept=".csv,.txt,.tsv,text/csv" data-file hidden></label>' }) +
                X.field({ id: 'imp-text', label: 'yoki Excel\'dan nusxa', span: 12, control: '<textarea class="input" id="imp-text" rows="8" data-text placeholder="' + esc(cols.slice(0, 6).map(AB.CSV.head).join('    ') + ' …') + '">' + esc(imp.text) + '</textarea>' }) +
                X.field({ id: 'imp-cat', label: 'Toifa (ustun bo\'lmasa)', span: 4, control: '<select class="input" id="imp-cat" data-def="category">' + AB.catOptions(imp.category, '— faylda —') + '</select>' }) +
                X.field({ id: 'imp-region', label: 'Viloyat (ustun bo\'lmasa)', span: 4, control: '<select class="input" id="imp-region" data-def="region">' + AB.regionOptions(imp.region, '— faylda —') + '</select>' }) +
                X.field({ id: 'imp-author', label: 'Kiritgan', span: 4, control: '<input class="input" id="imp-author" data-def="author" value="' + esc(imp.author || '') + '">' }) +
                '</div><div class="row-flex" style="margin-top:18px;justify-content:flex-end"><button class="btn btn-primary" type="button" data-preview>' + icon('file-search', 16) + ' Ko\'rib chiqish</button></div>') + '</div></div>' +
            '<div id="imp-preview" style="margin-top:20px"></div></div>';
        main.innerHTML = h;

        main.querySelector('[data-template]').addEventListener('click', function () { AB.download(D.id + '-shablon.csv', AB.CSV.template()); });
        var readFile = function (file) {
            if (!file) return;
            if (/\.xlsx?$/i.test(file.name)) { AB.toast('Excel faylni avval CSV qilib saqlang yoki jadvalni nusxa qilib qo\'ying', 'error'); return; }
            var r = new FileReader();
            r.onload = function () { imp.text = String(r.result); main.querySelector('[data-text]').value = imp.text.slice(0, 200000); preview(); };
            r.readAsText(file, 'utf-8');
        };
        main.querySelector('[data-file]').addEventListener('change', function (e) { readFile(e.target.files[0]); });
        var dz = main.querySelector('.dropzone');
        ['dragenter', 'dragover'].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.add('is-over'); }); });
        ['dragleave', 'drop'].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.remove('is-over'); }); });
        dz.addEventListener('drop', function (e) { readFile(e.dataTransfer.files[0]); });
        main.querySelector('[data-text]').addEventListener('input', function (e) { imp.text = e.target.value; });
        main.querySelectorAll('[data-def]').forEach(function (s) { s.addEventListener('change', function () { imp[s.dataset.def] = s.value; }); });
        main.querySelector('[data-preview]').addEventListener('click', preview);
        if (imp.preview) preview();

        function preview() {
            var table = AB.CSV.parse(imp.text), box = document.getElementById('imp-preview');
            if (table.length < 2) { box.innerHTML = X.alert('warning', 'Kamida sarlavha qatori va bitta ma\'lumot qatori kerak.'); return; }
            var res = AB.CSV.toRecords(table, { category: imp.category || null, region_id: imp.region ? Number(imp.region) : null, author: imp.author || null });
            imp.preview = res;
            var ok = res.rows.filter(function (r) { return !r.errors.length; });
            var warn = ok.filter(function (r) { return r.warnings.length; }).length, bad = res.rows.length - ok.length;
            box.innerHTML = X.card({ title: '3. Tekshiruv natijasi', icon: 'list-checks', flush: true,
                sub: 'Tanilgan ustunlar: ' + esc(res.mapped.join(', ') || '—') + (res.unknown.length ? ' · <span class="badge badge-warning">tanilmadi: ' + esc(res.unknown.join(', ')) + '</span>' : ''),
                actions: '<button class="btn btn-primary" type="button" data-do-import' + (ok.length ? '' : ' disabled') + '>' + icon('upload', 16) + ' ' + ok.length + ' ta yozuvni import qilish</button>' },
                '<div class="list-toolbar"><p class="list-total">Jami: <strong>' + F.n(res.rows.length) + '</strong></p><div class="row-flex"><span class="badge badge-success">' + ok.length + ' ta tayyor</span>' +
                (warn ? '<span class="badge badge-warning">' + warn + ' ta ogohlantirish bilan</span>' : '') + (bad ? '<span class="badge badge-danger">' + bad + ' ta xato — o\'tkaziladi</span>' : '') + '</div></div>' +
                '<div class="table-wrap"><table class="table table-sm"><thead><tr><th class="t-right">Qator</th><th>Holat</th><th>Toifa</th><th>Obyekt</th><th>Hudud</th><th class="t-right">Narx</th><th class="t-right">Sana</th><th>Xabarlar</th></tr></thead><tbody>' +
                res.rows.slice(0, 300).map(function (r) {
                    var x = AB.Store.clean(r.rec);
                    return '<tr><td class="t-num muted">' + r.line + '</td><td>' + (r.errors.length ? '<span class="badge badge-danger">xato</span>' : r.warnings.length ? '<span class="badge badge-warning">ogohl.</span>' : '<span class="badge badge-success">OK</span>') + '</td>' +
                        '<td>' + esc(r.rec.category ? D.category(r.rec.category).short : '—') + '</td><td>' + esc(D.title(x)) + '</td><td>' + esc(x.district_id ? Geo.districtName(x.district_id) : (x.region_id ? Geo.regionName(x.region_id) : '—')) + '</td>' +
                        '<td class="t-num">' + F.price(x) + '</td><td class="t-num">' + F.date(x.listed_at) + '</td><td><span class="cell-sub">' + esc(r.errors.concat(r.warnings).join('; ')) + '</span></td></tr>';
                }).join('') + '</tbody></table></div>' + (res.rows.length > 300 ? '<p class="empty-note">Birinchi 300 qator ko\'rsatildi (jami ' + res.rows.length + ').</p>' : ''));
            // Har qatorga o'z vaqt belgisi: yuklash yarmida uzilsa, qayta bosilganda yuklanganlari takrorlanmaydi.
            var t0 = Date.now(), recs = ok.map(function (r, i) { return Object.assign({}, r.rec, { created_at: new Date(t0 + i).toISOString() }); });
            var btn = box.querySelector('[data-do-import]');
            btn.addEventListener('click', function () {
                btn.disabled = true;
                btn.textContent = 'Kurslar olinmoqda…';
                AB.Rates.fill(recs, function (d, n) { btn.textContent = 'Kurslar olinmoqda: ' + d + ' / ' + n; }).then(function (filled) {
                    btn.textContent = 'Serverga yuklanmoqda…';
                    return AB.Store.addMany(AB.Store.fresh(recs), { progress: function (d, n) { btn.textContent = 'Serverga yuklanmoqda: ' + d + ' / ' + n; } }).then(function (added) {
                        imp.text = ''; imp.preview = null;
                        AB.toast(added.length + ' ta yozuv import qilindi' + (filled.length ? ', ' + filled.length + ' tasiga sana bo\'yicha kurs yozildi' : ''));
                        AB.go('#/katalog?sort=new');
                    });
                }).then(null, function (err) {
                    btn.disabled = false;
                    btn.innerHTML = icon('upload', 16) + ' Qayta urinish';
                    AB.fail(err);
                });
            });
        }
    };

    /* ------------------------------------------------------------------ */
    /* Sozlamalar                                                            */
    /* ------------------------------------------------------------------ */

    pages.sozlamalar = function (main) {
        AB.view({ title: 'Sozlamalar', nav: '' });
        var st = AB.Store.settings(), all = AB.Store.all(), local = AB.Store.local(), synced = AB.Store.data.synced_at;
        var noRate = all.filter(function (a) { return !(Number(a.usd_rate) > 0); }).length;
        var numF = function (k, label, unit, span, hint) { var i = X.input(k, st[k], 'inputmode="decimal"'); return fld(k, label, unit ? suffix(i, unit) : i, span || 6, hint); };
        var status = AB.Store.online === false ? X.alert('warning', 'Server bilan aloqa yo\'q — ' + (synced ? 'oxirgi nusxa ko\'rsatilmoqda (' + F.date(synced) + ').' : 'internetni tekshiring.'))
            : '<p class="muted">' + (synced ? 'Bazada <b>' + F.n(all.length) + '</b> ta yozuv · yangilangan ' + esc(new Date(synced).toLocaleTimeString('uz', { hour: '2-digit', minute: '2-digit' })) : 'Server bilan bog\'lanilmoqda…') + '</p>';
        var h = X.head({ art: AB.Art.of(D.id === 'vehicles' ? { category: 'machinery' } : { category: 'house', floors_total: 2 }), crumbs: [['Sozlamalar']], title: 'Sozlamalar', icon: 'settings', sub: 'Hisob parametrlari, kurs, umumiy baza, zaxira nusxa' });
        h += '<div class="wrap section-tight"><div class="grid grid-2"><form class="card" id="set-form" novalidate>' +
            '<header class="card-head"><div><h2 class="card-title">' + icon('sliders-horizontal', 18) + 'Parametrlar</h2><p class="card-sub">Narx belgilari va yangi yozuv uchun standart qiymatlar.</p></div></header>' +
            '<div class="card-body"><div class="form-grid">' +
            numF('bargain', 'Savdolashish', '%', 6, 'taklif narxiga (fair-valuejs: −5 %)') +
            numF('outlier', 'Chetga chiqqan narx', '±%', 6) + numF('stale', 'Eskirgan', 'oy', 6) +
            fld('author', 'Baholovchi (standart)', X.input('author', st.author, 'maxlength="100"'), 6) +
            '</div></div><div class="form-actions"><button class="btn btn-primary" type="submit">' + icon('check', 16) + ' Saqlash</button></div></form>' +
            '<div class="stack">' +
            X.card({ title: 'Umumiy baza', icon: 'server', sub: 'Yozuvlar serverda: bir kompyuterda qo\'shilgani hammaga ko\'rinadi. Ko\'rish ochiq, qo\'shish va o\'zgartirish — kalit bilan.' },
                status +
                '<div class="form-grid" style="margin-top:12px">' + X.field({ id: 's-key', label: 'Yozish kaliti', span: 8, hint: 'Shu brauzerda saqlanadi, ikkala bo\'limga ham. Kalitni administrator beradi.',
                    control: '<input class="input" id="s-key" type="password" autocomplete="off" spellcheck="false" value="' + esc(AB.Api.key()) + '">' }) +
                '<div class="field span-4" style="justify-content:flex-start;padding-top:22px"><button class="btn" type="button" data-key-save>' + icon('key-round', 16) + ' Saqlash</button></div></div>' +
                '<div class="row-flex" style="margin-top:14px"><button class="btn" type="button" data-sync>' + icon('refresh-cw', 16) + ' Serverdan yangilash</button></div>' +
                (local.length ? '<div style="margin-top:16px">' + X.alert('warning', 'Bu brauzerda umumiy bazagacha kiritilgan <b>' + F.n(local.length) + ' ta</b> yozuv bor — ular hali serverga yuklanmagan va boshqalarga ko\'rinmaydi.') +
                    '<button class="btn btn-primary" type="button" data-upload-local style="margin-top:10px">' + icon('upload', 16) + ' ' + F.n(local.length) + ' ta yozuvni serverga yuklash (rasmlari bilan)</button></div>' : '')) +
            X.card({ title: 'USD kursi', icon: 'banknote', sub: 'Markaziy bank (cbu.uz). Kursi yo\'q yozuvlar joriy kurs bilan hisoblanadi.' },
                '<div class="form-grid">' + X.field({ id: 's-rate', label: 'Joriy kurs, so\'m', span: 6, control: '<input class="input" id="s-rate" data-rate value="' + esc(st.usd_rate || '') + '" inputmode="decimal">', hint: st.usd_rate_day ? 'cbu.uz, ' + F.date(st.usd_rate_day) : 'qo\'lda kiritilgan yoki yo\'q' }) +
                '<div class="field span-6" style="justify-content:flex-start;padding-top:22px"><div class="row-flex"><button class="btn" type="button" data-rate-save>Saqlash</button><button class="btn" type="button" data-rate-refresh>' + icon('refresh-cw', 16) + ' cbu.uz</button></div></div></div>' +
                (noRate ? '<div class="row-flex" style="margin-top:14px"><button class="btn" type="button" data-rate-fill>' + icon('calendar', 16) + ' ' + noRate + ' ta yozuvga sanasidagi kursni yozish</button></div>' : '')) +
            X.card({ title: 'Zaxira nusxa', icon: 'database', sub: 'Bazadagi barcha yozuvlar rasmlari bilan bitta JSON faylga. Tiklashda fayldagi yozuvlar umumiy bazaga qo\'shiladi (bazada borlari takrorlanmaydi).' },
                '<div class="row-flex"><button class="btn" type="button" data-json>' + icon('download', 16) + ' JSON zaxira</button><button class="btn" type="button" data-csv-all>' + icon('file-spreadsheet', 16) + ' Hammasi Excel (CSV)</button>' +
                '<label class="btn" data-restore-label>' + icon('upload', 16) + ' <span>Zaxiradan tiklash</span><input type="file" accept=".json,application/json" data-restore hidden></label></div>') +
            X.card({ title: 'Bazani tozalash', icon: 'triangle-alert', sub: 'Umumiy bazadagi shu bo\'limning barcha yozuvlari hamma uchun o\'chiriladi. Avval zaxira oling.' }, '<button class="btn btn-danger" type="button" data-wipe>' + icon('trash-2', 16) + ' Hammasini o\'chirish</button>') +
            '</div></div></div>';
        main.innerHTML = h;

        var form = document.getElementById('set-form');
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            var fd = new FormData(form), changes = {};
            fd.forEach(function (v, k) { if (k === 'author') changes.author = String(v); else { var n = U.num(v); if (n !== null) changes[k] = n; } });
            AB.Store.setSettings(changes);
            AB.toast('Sozlamalar saqlandi');
            AB.rerender();
        });
        main.querySelector('[data-rate-save]').addEventListener('click', function () {
            var v = U.num(main.querySelector('[data-rate]').value);
            if (!(v > 0)) { AB.toast('Kursni kiriting', 'error'); return; }
            AB.Store.setSettings({ usd_rate: v, usd_rate_day: null }); AB.toast('Kurs saqlandi'); AB.refreshChrome(); AB.rerender();
        });
        var fill = main.querySelector('[data-rate-fill]');
        if (fill) fill.addEventListener('click', function () {
            fill.disabled = true;
            var rows = AB.Store.all().map(function (a) { return { id: a.id, listed_at: a.listed_at, usd_rate: a.usd_rate }; });
            AB.Rates.fill(rows, function (d, n) { fill.textContent = 'Olinmoqda: ' + d + ' / ' + n; }).then(function (filled) {
                fill.textContent = 'Serverga yozilmoqda…';
                return AB.Store.updateMany(filled.map(function (a) { return { id: a.id, changes: { usd_rate: a.usd_rate } }; })).then(function () { AB.toast(filled.length + ' ta yozuvga kurs yozildi'); });
            }).then(null, AB.fail).then(function () { AB.rerender(); });
        });
        main.querySelector('[data-key-save]').addEventListener('click', function () {
            var k = main.querySelector('#s-key').value.trim();
            AB.Api.setKey(k);
            if (!k) { AB.toast('Kalit olib tashlandi'); return; }
            AB.Api.call('GET', '/auth').then(function () { AB.toast('Kalit to\'g\'ri — yozuv qo\'shish mumkin'); }, AB.fail);
        });
        main.querySelector('[data-sync]').addEventListener('click', function (e) {
            e.currentTarget.disabled = true;
            AB.Store.sync().then(function (n) { AB.toast(n ? n + ' ta o\'zgarish olindi' : 'Yangi o\'zgarish yo\'q'); }, AB.fail).then(function () { AB.rerender(); });
        });
        var up = main.querySelector('[data-upload-local]');
        if (up) up.addEventListener('click', function () {
            up.disabled = true;
            up.textContent = 'Yuklanmoqda…';
            AB.Store.uploadLocal(function (d, n) { up.textContent = 'Yuklanmoqda: ' + d + ' / ' + n; }).then(function (r) {
                AB.toast(r.added + ' ta yozuv serverga yuklandi' + (r.total > r.added ? ' (' + (r.total - r.added) + ' tasi bazada bor edi)' : ''));
            }, AB.fail).then(function () { AB.rerender(); });
        });
        main.querySelector('[data-json]').addEventListener('click', function () { AB.Store.exportJSON(true).then(function (t) { AB.download(D.id + '-zaxira-' + U.today() + '.json', t, 'application/json'); }); });
        main.querySelector('[data-restore]').addEventListener('change', function (e) {
            var file = e.target.files[0], label = main.querySelector('[data-restore-label] span');
            if (!file) return;
            var r = new FileReader();
            r.onload = function () {
                var obj;
                try { obj = JSON.parse(String(r.result)); } catch (err) { AB.toast('Fayl JSON emas', 'error'); return; }
                label.textContent = 'Tiklanmoqda…';
                AB.Store.restoreJSON(obj, function (d, n) { label.textContent = 'Tiklanmoqda: ' + d + ' / ' + n; }).then(function (res) {
                    AB.toast(res.added + ' ta yozuv tiklandi' + (res.skipped ? ', ' + res.skipped + ' tasi bazada bor edi' : ''));
                }, AB.fail).then(function () { AB.rerender(); });
            };
            r.readAsText(file, 'utf-8');
        });
        main.querySelector('[data-wipe]').addEventListener('click', function () {
            if (!confirm('Umumiy bazadagi barcha ' + AB.Store.all().length + ' ta yozuv HAMMA UCHUN butunlay o\'chiriladi. Zaxira nusxangiz bormi?')) return;
            if (!confirm('Rostdan ham hammasini o\'chirasizmi? Qaytarib bo\'lmaydi.')) return;
            AB.Store.remove(AB.Store.all().map(function (a) { return a.id; })).then(function () { AB.toast('Baza tozalandi'); }, AB.fail).then(function () { AB.rerender(); });
        });
    };
})();
