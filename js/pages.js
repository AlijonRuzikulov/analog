/*
 * Sahifalar: analog qo'shish/tahrirlash, Excel/CSV import, qiyosiy tahlil, sozlamalar.
 */
(function () {
    'use strict';
    var AB = window.AB, U = AB.U, Geo = AB.Geo, S = AB.Stats, E = AB.Enum, F = AB.F, esc = U.esc, icon = AB.icon;
    var pages = AB.pages, state = AB.state;

    function fld(name, label, control, span, hint, required) {
        return '<label class="field s-' + (span || 3) + '"><span>' + esc(label) + (required ? ' <i>*</i>' : '') + '</span>' + control + (hint ? '<span class="hint">' + hint + '</span>' : '') + '</label>';
    }
    function inp(name, value, attrs) {
        return '<input class="input" name="' + name + '" value="' + esc(value === null || value === undefined ? '' : value) + '" ' + (attrs || '') + '>';
    }
    function sel(name, options) { return '<select class="input" name="' + name + '">' + options + '</select>'; }
    function comms(name, list) {
        return '<div class="chips">' + E.COMMS.map(function (c) {
            return '<label class="chip"><input type="checkbox" name="' + name + '" value="' + c[0] + '"' + ((list || []).indexOf(c[0]) >= 0 ? ' checked' : '') + '> ' + esc(c[1]) + '</label>';
        }).join('') + '</div>';
    }
    function formData(form) {
        var out = {}, fd = new FormData(form);
        fd.forEach(function (v, k) { if (k === 'communications') (out[k] = out[k] || []).push(v); else out[k] = v; });
        return out;
    }

    /* ------------------------------------------------------------------ */
    /* Qo'shish / tahrirlash                                               */
    /* ------------------------------------------------------------------ */

    pages.qoshish = function (main, args) {
        var st = AB.Store.settings();
        var id = args[0] ? Number(args[0]) : null;
        var a = id ? AB.Store.get(id) : null;
        if (id && !a) { main.innerHTML = '<div class="card empty"><h2>Analog topilmadi</h2><a href="#/analoglar">Ro\'yxatga qaytish</a></div>'; return; }
        var last = state.lastForm || {};
        var v = a || Object.assign({ type: 'flat', deal: 'offer', currency: 'USD', communications: ['electricity', 'gas', 'water', 'sewerage'], author: st.author }, last);

        var h = '<div class="page-head"><div><h1>' + (a ? 'Analog #' + a.id : 'Yangi analog') + '</h1><p>' +
            (a ? 'Kiritilgan: ' + F.date(a.created_at) + (a.author ? ' · ' + esc(a.author) : '') + (a.demo ? ' · <span class="badge badge-warning">namuna</span>' : '') : 'Majburiy: turi, viloyat, narx va maydon. Qolgani — qancha to\'liq bo\'lsa, tahlil shuncha aniq.') + '</p></div>' +
            '<div class="actions"><a class="btn" href="#/analoglar">← Ro\'yxat</a></div></div>';
        h += '<div class="grid g-3-2"><form class="card" id="analog-form" novalidate><div class="form-grid">' +
            '<div class="section-title">Asosiy</div>' +
            fld('type', 'Obyekt turi', sel('type', AB.options(E.TYPES, v.type)), 4, null, true) +
            fld('deal', 'Narx turi', sel('deal', AB.options(E.DEALS, v.deal)), 4, 'Bitim narxi ishonchliroq; taklif narxiga savdolashish tuzatishi qo\'llanadi') +
            fld('title', 'Qisqa nomi', inp('title', v.title, 'maxlength="250" placeholder="3 xonali kvartira, Chilonzor 9-kvartal"'), 4) +
            '<div class="section-title">Joylashuv</div>' +
            fld('region_id', 'Viloyat', sel('region_id', AB.regionOptions(v.region_id, '— tanlang —')), 4, null, true) +
            fld('district_id', 'Tuman / shahar', sel('district_id', AB.districtOptions(v.region_id, v.district_id, '— tanlang —')), 4, 'Yaqin shaharlarni topish va hudud indeksi uchun kerak') +
            fld('address', 'Manzil', inp('address', v.address, 'maxlength="250"'), 4) +
            fld('landmark', 'Mo\'ljal', inp('landmark', v.landmark, 'maxlength="250" placeholder="bozor, metro, maktab…"'), 6) +
            fld('lat', 'Kenglik (lat)', inp('lat', v.lat, 'inputmode="decimal" placeholder="41.3111"'), 3, 'Xaritadan bosib tanlang') +
            fld('lng', 'Uzunlik (lng)', inp('lng', v.lng, 'inputmode="decimal" placeholder="69.2797"'), 3) +
            '<div class="section-title">Narx</div>' +
            fld('price', 'Narx', inp('price', v.price, 'inputmode="decimal" placeholder="65 000"'), 4, null, true) +
            fld('currency', 'Valyuta', sel('currency', AB.options([['USD', 'USD'], ['UZS', 'so\'m']], v.currency)), 2) +
            fld('listed_at', 'E\'lon / bitim sanasi', inp('listed_at', v.listed_at, 'type="date" max="' + U.today() + '"'), 3, 'Bozor sharoiti tuzatishi shu sanadan') +
            fld('usd_rate', 'USD kursi', inp('usd_rate', v.usd_rate, 'inputmode="decimal" placeholder="avtomatik — cbu.uz"'), 3, 'Bo\'sh qoldiring: sana bo\'yicha olinadi') +
            '<div class="section-title">Tavsif</div>' +
            fld('area', 'Umumiy maydon, m²', inp('area', v.area, 'inputmode="decimal"'), 3, null, true) +
            fld('land_area', 'Yer maydoni, m²', inp('land_area', v.land_area, 'inputmode="decimal" placeholder="hovli/yer uchun"'), 3) +
            fld('rooms', 'Xonalar', inp('rooms', v.rooms, 'type="number" min="0" max="100"'), 2) +
            fld('floor', 'Qavat', inp('floor', v.floor, 'type="number" min="-5" max="200"'), 2) +
            fld('floors_total', 'Qavatlar soni', inp('floors_total', v.floors_total, 'type="number" min="1" max="200"'), 2) +
            fld('year_built', 'Qurilgan yili', inp('year_built', v.year_built, 'type="number" min="1800" max="2100"'), 3) +
            fld('wall_material', 'Devor materiali', inp('wall_material', v.wall_material, 'list="walls" maxlength="250"'), 4) +
            fld('condition', 'Ta\'mir holati', sel('condition', AB.options(E.CONDITIONS, v.condition, '— noma\'lum —')), 5) +
            '<div class="field s-12"><span>Kommunikatsiyalar</span>' + comms('communications', v.communications) + '</div>' +
            '<div class="section-title">Manba</div>' +
            fld('source', 'Manba', inp('source', v.source, 'list="sources" maxlength="100"'), 4) +
            fld('url', 'Havola', inp('url', v.url, 'type="url" maxlength="2000" placeholder="https://"'), 8) +
            fld('note', 'Izoh', '<textarea class="input" name="note" maxlength="1000" rows="2">' + esc(v.note || '') + '</textarea>', 8) +
            fld('author', 'Kiritgan baholovchi', inp('author', v.author, 'maxlength="100"'), 4) +
            '</div><datalist id="walls">' + E.WALLS.map(function (w) { return '<option value="' + esc(w) + '">'; }).join('') + '</datalist>' +
            '<datalist id="sources">' + E.SOURCES.map(function (w) { return '<option value="' + esc(w) + '">'; }).join('') + '</datalist>' +
            '<div id="form-errors"></div>' +
            '<div class="actions" style="margin-top:16px"><button class="btn btn-primary" type="submit" name="go" value="list">Saqlash</button>' +
            (a ? '' : '<button class="btn" type="submit" name="go" value="again">Saqlash va yana qo\'shish</button>') +
            (a ? '<button class="btn" type="button" data-archive>' + icon('archive') + (a.status === 'archived' ? ' Arxivdan qaytarish' : ' Arxivga') + '</button><button class="btn btn-danger" type="button" data-delete>' + icon('trash') + ' O\'chirish</button>' : '') +
            '</div></form>' +
            '<div class="stack"><section class="card"><div class="card-head"><div><h2>Tezkor tekshiruv</h2><p>Narx shu hududdagi boshqa analoglarga mosmi?</p></div></div><div id="live-check" class="muted">Narx, maydon va hududni kiriting.</div></section>' +
            '<section class="card"><div class="card-head"><div><h2>Xaritada joyi</h2><p>Bosing — koordinata yoziladi.</p></div></div><div class="map map-sm" id="form-map"></div></section></div></div>';
        main.innerHTML = h;

        var form = document.getElementById('analog-form');
        var regionSel = form.region_id, districtSel = form.district_id;
        regionSel.addEventListener('change', function () { districtSel.innerHTML = AB.districtOptions(regionSel.value, '', '— tanlang —'); check(); centerMap(); });
        districtSel.addEventListener('change', function () { check(); centerMap(); });
        ['price', 'currency', 'area', 'usd_rate', 'type'].forEach(function (k) { form[k].addEventListener('input', check); form[k].addEventListener('change', check); });

        // Xarita
        var map = AB.map(document.getElementById('form-map')), marker = null;
        function setMarker(lat, lng) {
            if (!map) return;
            if (marker) marker.setLatLng([lat, lng]); else marker = L.marker([lat, lng], { draggable: true }).addTo(map).on('dragend', function () { var p = marker.getLatLng(); form.lat.value = p.lat.toFixed(5); form.lng.value = p.lng.toFixed(5); });
        }
        function centerMap() {
            if (!map) return;
            if (U.has(form.lat.value) && U.has(form.lng.value)) { setMarker(Number(form.lat.value), Number(form.lng.value)); map.setView([Number(form.lat.value), Number(form.lng.value)], 14); return; }
            var c = districtSel.value ? Geo.center(Number(districtSel.value)) : null;
            if (c) map.setView([c.lat, c.lng], Geo.isCity(Number(districtSel.value)) || Number(regionSel.value) === 1 ? 12 : 11);
        }
        if (map) {
            map.on('click', function (e) { form.lat.value = e.latlng.lat.toFixed(5); form.lng.value = e.latlng.lng.toFixed(5); setMarker(e.latlng.lat, e.latlng.lng); });
            centerMap();
        }
        ['lat', 'lng'].forEach(function (k) { form[k].addEventListener('change', centerMap); });

        function check() {
            var d = formData(form);
            var rec = AB.Store.clean(d);
            var c = AB.calc(rec);
            var box = document.getElementById('live-check');
            if (!c.usable || !rec.region_id) { box.className = 'muted'; box.textContent = 'Narx, maydon va hududni kiriting.'; return; }
            var peers = AB.filter(AB.prepared(), { type: rec.type, months: 12 }).filter(function (r) { return r.id !== id && r.$.usd_m2 !== null; });
            var inD = rec.district_id ? peers.filter(function (r) { return r.district_id === rec.district_id; }) : [];
            var inR = peers.filter(function (r) { return r.region_id === rec.region_id; });
            var ref = inD.length >= st.min_n ? { list: inD, name: Geo.districtName(rec.district_id) } : (inR.length >= st.min_n ? { list: inR, name: Geo.regionName(rec.region_id) } : null);
            var html = '<div style="font-size:26px;font-weight:800">' + F.usd(c.usd_m2) + ' <span class="muted" style="font-size:14px">/ m²</span></div>' +
                '<div class="muted">' + F.som(c.uzs_m2) + ' / m² · jami ' + F.usd(c.usd) + (c.rate_estimated ? ' (joriy kurs bo\'yicha)' : '') + '</div>';
            if (ref) {
                var med = S.median(ref.list.map(function (r) { return r.$.usd_m2; }));
                var diff = (c.usd_m2 / med - 1) * 100;
                var bad = Math.abs(diff) > st.outlier;
                html += '<div class="alert ' + (bad ? 'alert-warning' : 'alert-success') + '" style="margin:10px 0 0">' + esc(ref.name) + ' medianasi (oxirgi 12 oy, ' + ref.list.length + ' ta): <b>' + F.usd(med) + '</b>. Bu analog: <b>' + F.pct(diff) + '</b>' +
                    (bad ? ' — juda farq qiladi, narx/maydonni tekshiring.' : ' — me\'yorda.') + '</div>';
            } else {
                html += '<div class="alert alert-info" style="margin:10px 0 0">Bu hududda solishtirish uchun hali ' + st.min_n + ' ta analog yo\'q.</div>';
            }
            box.className = ''; box.innerHTML = html;
        }
        check();

        var go = 'list';
        form.querySelectorAll('button[type=submit]').forEach(function (b) { b.addEventListener('click', function () { go = b.value; }); });
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            var d = formData(form);
            if (!d.communications) d.communications = [];
            var errors = [];
            if (!U.has(d.region_id)) errors.push('Viloyatni tanlang.');
            if (!(U.num(d.price) > 0)) errors.push('Narxni kiriting.');
            if (!(U.num(d.area) > 0)) errors.push('Maydonni kiriting.');
            if (U.has(d.url) && !/^https?:\/\/\S+$/i.test(d.url)) errors.push('Havola https:// bilan boshlanishi kerak.');
            if (U.has(d.lat) !== U.has(d.lng)) errors.push('Kenglik va uzunlikni birga kiriting.');
            if (d.currency === 'UZS' && U.num(d.price) > 0 && U.num(d.price) < 100000) errors.push('So\'mdagi narx juda kichik — valyutani tekshiring.');
            if (d.currency === 'USD' && U.num(d.price) > 50000000) errors.push('Dollardagi narx juda katta — valyutani tekshiring.');
            var box = document.getElementById('form-errors');
            if (errors.length) { box.innerHTML = '<div class="alert alert-warning" style="margin-top:12px"><b>Tekshiring:</b><ul>' + errors.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>'; return; }
            var saved = a ? AB.Store.update(a.id, d) : AB.Store.add(d);
            if (d.author) AB.Store.setSettings({ author: d.author });
            state.lastForm = { type: d.type, deal: d.deal, region_id: d.region_id, district_id: d.district_id, currency: d.currency, listed_at: d.listed_at, source: d.source, communications: d.communications, author: d.author };
            if (!(Number(saved.usd_rate) > 0)) {
                AB.Rates.fetch(saved.listed_at || U.today()).then(function (rate) { if (rate) { saved.usd_rate = rate; AB.Store.save(); } });
            }
            AB.toast(a ? 'O\'zgarishlar saqlandi' : 'Analog #' + saved.id + ' qo\'shildi');
            AB.go(go === 'again' ? '#/qoshish' : '#/analoglar');
        });
        var del = form.querySelector('[data-delete]');
        if (del) del.addEventListener('click', function () {
            if (!confirm('Analog #' + a.id + ' butunlay o\'chiriladi. Davom etasizmi?')) return;
            AB.Store.remove(a.id); AB.toast('O\'chirildi'); AB.go('#/analoglar');
        });
        var arc = form.querySelector('[data-archive]');
        if (arc) arc.addEventListener('click', function () { AB.Store.update(a.id, { status: a.status === 'archived' ? 'active' : 'archived' }); AB.toast('Saqlandi'); AB.go('#/analoglar'); });
    };

    /* ------------------------------------------------------------------ */
    /* Import                                                               */
    /* ------------------------------------------------------------------ */

    var DESCR = {
        tur: 'kvartira / hovli / noturar / ombor / yer', narx_turi: 'taklif yoki bitim (bo\'sh — taklif)', viloyat: 'masalan: Samarqand viloyati', tuman_shahar: 'masalan: Kattaqo\'rg\'on shahri',
        manzil: '', moljal: '', lat: 'ixtiyoriy, 41.311', lng: 'ixtiyoriy, 69.279', narx: '65 000 yoki 780 000 000', valyuta: 'USD yoki so\'m', kurs: 'bo\'sh — cbu.uz dan sana bo\'yicha',
        maydon_m2: 'umumiy maydon', yer_m2: 'hovli/yer uchun', xonalar: '', qavat: '', qavatlar: '', qurilgan_yil: '', devor: '', tamir: 'Juda yaxshi / Yaxshi / Qoniqarli / Qoniqarsiz',
        kommunikatsiyalar: 'elektr, gaz, suv, kanalizatsiya, isitish, issiq suv', manba: 'olx.uz, uybor.uz…', havola: '', sana: '15.11.2026 yoki 2026-11-15', nomi: '', izoh: '', kiritgan: 'baholovchi'
    };

    pages['import'] = function (main) {
        var st = AB.Store.settings(), imp = state.imp = state.imp || { text: '', type: '', region: '', author: st.author, preview: null };
        var h = '<div class="page-head"><div><h1>Import (Excel / CSV)</h1><p>Ko\'p analogni bir yo\'la yuklash: Excel jadvalidan nusxa olib qo\'ying yoki CSV fayl tanlang.</p></div></div>';
        h += '<div class="grid g-2-3"><section class="card"><div class="card-head"><div><h2>1. Shablon</h2><p>Ustun nomlari shunday bo\'lsin (rus/o\'zbek sinonimlari ham taniladi). Tartibi muhim emas.</p></div>' +
            '<button class="btn btn-sm" data-template>' + icon('download') + ' Shablon (CSV)</button></div>' +
            '<div class="table-wrap"><table class="table"><thead><tr><th>Ustun</th><th>Izoh</th></tr></thead><tbody>' +
            AB.CSV.COLUMNS.map(function (c) { return '<tr><td><code>' + esc(c[1]) + '</code>' + (['tur', 'viloyat', 'narx', 'maydon_m2'].indexOf(c[1]) >= 0 ? ' <span class="badge badge-accent">majburiy</span>' : '') + '</td><td class="muted">' + esc(DESCR[c[1]] || '') + '</td></tr>'; }).join('') +
            '</tbody></table></div></section>' +
            '<section class="card"><div class="card-head"><div><h2>2. Ma\'lumotni bering</h2><p>.xlsx faylni Excel\'da "Saqlash → CSV UTF-8" qiling yoki jadvalni sarlavhasi bilan belgilab, shu yerga qo\'ying (Ctrl+V).</p></div></div>' +
            '<div class="form-grid">' +
            '<label class="field s-12"><span>CSV fayl</span><input class="input" type="file" accept=".csv,.txt,.tsv,text/csv" data-file></label>' +
            '<label class="field s-12"><span>yoki Excel\'dan nusxa</span><textarea class="input" rows="7" data-text placeholder="tur	viloyat	tuman_shahar	narx	valyuta	maydon_m2	sana …">' + esc(imp.text) + '</textarea></label>' +
            fld('', 'Tur (ustun bo\'lmasa)', '<select class="input" data-def="type">' + AB.options(E.TYPES, imp.type, '— faylda —') + '</select>', 4) +
            fld('', 'Viloyat (ustun bo\'lmasa)', '<select class="input" data-def="region">' + AB.regionOptions(imp.region, '— faylda —') + '</select>', 4) +
            fld('', 'Kiritgan', '<input class="input" data-def="author" value="' + esc(imp.author || '') + '">', 4) +
            '</div><div class="actions" style="margin-top:14px"><button class="btn btn-primary" data-preview>Ko\'rib chiqish</button></div></section></div>';
        h += '<div id="imp-preview" style="margin-top:14px"></div>';
        main.innerHTML = h;

        main.querySelector('[data-template]').addEventListener('click', function () { AB.download('analog-shablon.csv', AB.CSV.template()); });
        main.querySelector('[data-file]').addEventListener('change', function (e) {
            var file = e.target.files[0];
            if (!file) return;
            if (/\.xlsx?$/i.test(file.name)) { AB.toast('Excel faylni avval CSV qilib saqlang yoki jadvalni nusxa qilib qo\'ying'); return; }
            var r = new FileReader();
            r.onload = function () { imp.text = String(r.result); main.querySelector('[data-text]').value = imp.text.slice(0, 200000); preview(); };
            r.readAsText(file, 'utf-8');
        });
        main.querySelector('[data-text]').addEventListener('input', function (e) { imp.text = e.target.value; });
        main.querySelectorAll('[data-def]').forEach(function (s) { s.addEventListener('change', function () { imp[s.dataset.def] = s.value; }); });
        main.querySelector('[data-preview]').addEventListener('click', preview);
        if (imp.preview) preview();

        function preview() {
            var table = AB.CSV.parse(imp.text);
            var box = document.getElementById('imp-preview');
            if (table.length < 2) { box.innerHTML = '<div class="alert alert-warning">Kamida sarlavha qatori va bitta ma\'lumot qatori kerak.</div>'; return; }
            var res = AB.CSV.toRecords(table, { type: imp.type || null, region_id: imp.region ? Number(imp.region) : null, author: imp.author || null });
            imp.preview = res;
            var ok = res.rows.filter(function (r) { return !r.errors.length; });
            var warn = ok.filter(function (r) { return r.warnings.length; }).length;
            var bad = res.rows.length - ok.length;
            var h2 = '<section class="card"><div class="card-head"><div><h2>3. Tekshiruv natijasi</h2><p>Tanilgan ustunlar: ' + esc(res.mapped.join(', ') || '—') +
                (res.unknown.length ? ' · <span class="badge badge-warning">tanilmadi: ' + esc(res.unknown.join(', ')) + '</span>' : '') + '</p></div>' +
                '<div class="actions"><span class="badge badge-success">' + ok.length + ' ta tayyor</span>' + (warn ? '<span class="badge badge-warning">' + warn + ' ta ogohlantirish bilan</span>' : '') +
                (bad ? '<span class="badge badge-danger">' + bad + ' ta xato — o\'tkazib yuboriladi</span>' : '') +
                '<button class="btn btn-primary" data-do-import' + (ok.length ? '' : ' disabled') + '>' + icon('upload') + ' ' + ok.length + ' ta analogni import qilish</button></div></div>' +
                '<div class="table-wrap"><table class="table"><thead><tr><th class="num">Qator</th><th>Holat</th><th>Tur</th><th>Hudud</th><th class="num">Narx</th><th class="num">Maydon</th><th class="num">Sana</th><th>Xabarlar</th></tr></thead><tbody>' +
                res.rows.slice(0, 300).map(function (r) {
                    var x = r.rec;
                    return '<tr><td class="num muted">' + r.line + '</td><td>' + (r.errors.length ? '<span class="badge badge-danger">xato</span>' : r.warnings.length ? '<span class="badge badge-warning">ogohl.</span>' : '<span class="badge badge-success">OK</span>') + '</td>' +
                        '<td>' + esc(x.type ? E.label(E.TYPES, x.type) : '—') + '</td><td>' + esc(x.district_id ? Geo.districtName(x.district_id) : (x.region_id ? Geo.regionName(x.region_id) : '—')) + '</td>' +
                        '<td class="num">' + (x.price ? (x.currency === 'USD' ? F.usd(x.price) : F.som(x.price)) : '—') + '</td><td class="num">' + F.n(x.area, 1) + '</td><td class="num">' + F.date(x.listed_at) + '</td>' +
                        '<td class="cell-sub">' + esc(r.errors.concat(r.warnings).join('; ')) + '</td></tr>';
                }).join('') + '</tbody></table></div>' + (res.rows.length > 300 ? '<p class="muted">Birinchi 300 qator ko\'rsatildi (jami ' + res.rows.length + ').</p>' : '') + '</section>';
            box.innerHTML = h2;
            var btn = box.querySelector('[data-do-import]');
            btn.addEventListener('click', function () {
                btn.disabled = true;
                var added = ok.map(function (r) { return AB.Store.add(r.rec, { noSave: true }); });
                AB.Store.save();
                btn.textContent = 'Kurslar olinmoqda…';
                AB.Rates.fill(added, function (d, n) { btn.textContent = 'Kurslar olinmoqda: ' + d + ' / ' + n; }).then(function (filled) {
                    imp.text = ''; imp.preview = null;
                    AB.toast(added.length + ' ta analog import qilindi' + (filled ? ', ' + filled + ' tasiga sana bo\'yicha kurs yozildi' : ''));
                    Object.assign(state.list, { quality: '', q: '', type: '', region: '', district: '', deal: '', page: 1, sort: '-id' });
                    AB.go('#/analoglar');
                });
            });
        }
    };

    /* ------------------------------------------------------------------ */
    /* Qiyosiy tahlil                                                       */
    /* ------------------------------------------------------------------ */

    var TIER = [['Shu hudud', 'tier-0'], ['Viloyat ichida', 'tier-1'], ['Qo\'shni viloyat', 'tier-2'], ['Radiusdan tashqari', 'tier-3']];

    pages.qiyosiy = function (main) {
        var st = AB.Store.settings();
        var c = state.compare = state.compare || {};
        c.subject = Object.assign({ type: 'flat', region_id: '', district_id: '', area: '', rooms: '', floor: '', floors_total: '', land_area: '', condition: 'Yaxshi', communications: ['electricity', 'gas', 'water', 'sewerage', 'heating'], date: U.today(), lat: '', lng: '' }, c.subject || {});
        c.opts = Object.assign({ radius: st.radius, months: st.period, deal: '', max: st.max_analogs, bargain: st.bargain, size_b: st.size_b, index: '', farOk: false }, c.opts || {});
        c.manualK = c.manualK || {};
        var s = c.subject, o = c.opts;

        var h = '<div class="page-head"><div><h1>Qiyosiy tahlil</h1><p>Obyektni kiriting — baza shu hudud va yaqin shaharlardagi eng o\'xshash analoglarni tanlaydi, tuzatishlarni hisoblaydi.</p></div></div>';
        h += '<div class="grid g-2"><form class="card" id="cmp-form" onsubmit="return false"><div class="card-head"><div><h2>Baholanayotgan obyekt</h2></div></div><div class="form-grid">' +
            fld('', 'Turi', '<select class="input" name="type">' + AB.options(E.TYPES, s.type) + '</select>', 4) +
            fld('', 'Viloyat', '<select class="input" name="region_id">' + AB.regionOptions(s.region_id, '— tanlang —') + '</select>', 4, null, true) +
            fld('', 'Tuman / shahar', '<select class="input" name="district_id">' + AB.districtOptions(s.region_id, s.district_id, '— tanlang —') + '</select>', 4, null, true) +
            fld('', 'Maydon, m²', inp('area', s.area, 'inputmode="decimal"'), 3, null, true) +
            fld('', 'Xonalar', inp('rooms', s.rooms, 'type="number" min="0"'), 3) +
            fld('', 'Qavat / qavatlar', '<div style="display:flex;gap:6px">' + inp('floor', s.floor, 'type="number" placeholder="qavat"') + inp('floors_total', s.floors_total, 'type="number" placeholder="jami"') + '</div>', 3) +
            fld('', 'Baholash sanasi', inp('date', s.date, 'type="date"'), 3) +
            fld('', 'Ta\'mir holati', '<select class="input" name="condition">' + AB.options(E.CONDITIONS, s.condition, '— noma\'lum —') + '</select>', 4) +
            '<div class="field s-8"><span>Kommunikatsiyalar</span>' + comms('communications', s.communications) + '</div>' +
            '<div class="section-title">Tanlash shartlari</div>' +
            fld('', 'Radius, km', inp('radius', o.radius, 'type="number" min="1" max="600"'), 3, 'yaqin shaharlar') +
            fld('', 'Davr, oy', inp('months', o.months, 'type="number" min="1" max="120"'), 3) +
            fld('', 'Analoglar soni', inp('max', o.max, 'type="number" min="1" max="12"'), 3) +
            fld('', 'Narx turi', '<select class="input" name="deal">' + AB.options(E.DEALS, o.deal, 'Hammasi') + '</select>', 3) +
            fld('', 'Savdolashish, %', inp('bargain', o.bargain, 'inputmode="decimal"'), 3, 'taklif narxiga') +
            fld('', 'Maydon darajasi b', inp('size_b', o.size_b, 'inputmode="decimal"'), 3, '(S analog / S obyekt)^b') +
            fld('', 'Bozor indeksi, %/oy', '<div style="display:flex;gap:6px">' + inp('index', o.index, 'inputmode="decimal" placeholder="—"') + '<button class="btn btn-sm" type="button" data-index title="Bazadagi analoglardan hisoblash">bazadan</button></div>', 3) +
            '<label class="field s-3"><span>&nbsp;</span><span class="chip"><input type="checkbox" name="farOk"' + (o.farOk ? ' checked' : '') + '> radiusdan tashqari ham</span></label>' +
            '</div><p class="muted" style="margin:12px 0 0">Obyekt koordinatasi: xaritani bosing (bo\'lmasa tuman markazi olinadi). ' +
            '<span id="cmp-point">' + (s.lat ? esc(s.lat + ', ' + s.lng) + ' <a href="javascript:void 0" data-clear-point>olib tashlash</a>' : '') + '</span></p></form>' +
            '<section class="card"><div class="card-head"><div><h2>Xarita</h2><p>Doira — qidiruv radiusi. To\'q nuqtalar — tanlangan analoglar.</p></div></div><div class="map" id="cmp-map" style="height:420px"></div>' +
            '<div class="legend"><span><i style="background:var(--accent)"></i>obyekt</span><span><i style="background:var(--series-1)"></i>tanlangan analog</span><span><i style="background:var(--series-muted)"></i>nomzod</span></div></section></div>' +
            '<div id="cmp-results" style="margin-top:14px"></div>';
        main.innerHTML = h;

        var form = document.getElementById('cmp-form');
        var map = AB.map(document.getElementById('cmp-map')), layer = map ? L.layerGroup().addTo(map) : null;
        if (map) map.on('click', function (e) { s.lat = e.latlng.lat.toFixed(5); s.lng = e.latlng.lng.toFixed(5); pointNote(); update(true); });
        function pointNote() {
            document.getElementById('cmp-point').innerHTML = s.lat ? esc(s.lat + ', ' + s.lng) + ' <a href="javascript:void 0" data-clear-point>olib tashlash</a>' : '';
            var cl = document.querySelector('[data-clear-point]');
            if (cl) cl.addEventListener('click', function () { s.lat = ''; s.lng = ''; pointNote(); update(true); });
        }
        pointNote();

        form.region_id.addEventListener('change', function () { form.district_id.innerHTML = AB.districtOptions(form.region_id.value, '', '— tanlang —'); });
        var deb;
        form.addEventListener('input', function () { clearTimeout(deb); deb = setTimeout(function () { read(); update(false); }, 200); });
        form.addEventListener('change', function (e) { read(); update(e.target.name === 'district_id' || e.target.name === 'region_id' || e.target.name === 'radius'); });
        form.querySelector('[data-index]').addEventListener('click', function () {
            read();
            var rows = AB.filter(AB.prepared(), { type: s.type, region_id: s.region_id, months: 24 }).filter(function (r) { return r.$.usable; });
            var mi = S.marketIndex(rows), scope = 'viloyat';
            if (!mi) { mi = S.marketIndex(AB.filter(AB.prepared(), { type: s.type, months: 24 }).filter(function (r) { return r.$.usable; })); scope = 'respublika'; }
            if (!mi) { AB.toast('Bozor indeksi uchun sanali analoglar yetarli emas'); return; }
            form.index.value = mi.percent.toFixed(2);
            AB.toast('Bozor indeksi (' + scope + ', ' + mi.n + ' ta analog): ' + F.pct(mi.percent, 2) + ' oyiga');
            read(); update(false);
        });

        function read() {
            var d = formData(form);
            ['type', 'region_id', 'district_id', 'area', 'rooms', 'floor', 'floors_total', 'date', 'condition'].forEach(function (k) { s[k] = d[k] || ''; });
            s.communications = d.communications || [];
            o.radius = U.num(d.radius) || st.radius; o.months = U.num(d.months) || st.period; o.max = U.num(d.max) || st.max_analogs;
            o.deal = d.deal || ''; o.bargain = U.has(d.bargain) ? U.num(d.bargain) : st.bargain; o.size_b = U.has(d.size_b) ? U.num(d.size_b) : st.size_b;
            o.index = U.has(d.index) ? U.num(d.index) : ''; o.farOk = !!d.farOk;
        }

        function update(fit) {
            var box = document.getElementById('cmp-results');
            if (!s.region_id || !s.district_id || !(U.num(s.area) > 0)) {
                box.innerHTML = '<div class="card empty"><h2>Obyektni kiriting</h2><p>Viloyat, tuman/shahar va maydon kerak.</p></div>';
                drawMap(null, fit);
                return;
            }
            var subject = {
                type: s.type, region_id: Number(s.region_id), district_id: Number(s.district_id), area: U.num(s.area), rooms: U.num(s.rooms),
                floor: U.num(s.floor), floors_total: U.num(s.floors_total), condition: s.condition || null, communications: s.communications,
                date: s.date || U.today(), lat: s.lat ? Number(s.lat) : null, lng: s.lng ? Number(s.lng) : null
            };
            var res = AB.Compare.run(subject, { radius: o.radius, months: o.months, deal: o.deal, bargain: o.bargain, size_b: o.size_b, index: o.index, max: o.max, manualK: c.manualK, chosen: c.chosen || null, farOk: o.farOk });
            c.last = res;
            box.innerHTML = results(res);
            bindResults(box, res);
            drawMap(res, fit);
        }

        function drawMap(res, fit) {
            if (!map) return;
            layer.clearLayers();
            var sp = s.district_id ? Geo.point({ lat: s.lat || null, lng: s.lng || null, district_id: Number(s.district_id) }) : null;
            if (!sp) return;
            var acc = AB.cssVar('--accent'), c1 = AB.cssVar('--series-1'), c2 = AB.cssVar('--series-muted'), ring = AB.cssVar('--card');
            L.circle([sp.lat, sp.lng], { radius: o.radius * 1000, color: acc, weight: 1, fillOpacity: .04 }).addTo(layer);
            var chosen = {};
            if (res) res.rows.forEach(function (r) { chosen[r.row.id] = true; });
            if (res) res.candidates.slice(0, 200).forEach(function (cd) {
                var p = cd.row.$.point; if (!p) return;
                var on = chosen[cd.row.id];
                L.circleMarker([p.lat, p.lng], { radius: on ? 7 : 5, weight: 2, color: ring, fillColor: on ? c1 : c2, fillOpacity: on ? 1 : .8 })
                    .bindTooltip('#' + cd.row.id + ' · ' + esc(F.place(cd.row)) + '<br>' + F.usd(cd.row.$.usd_m2) + ' / m² · ' + (cd.km !== null ? F.n(cd.km, 0) + ' km' : '')).addTo(layer);
            });
            L.circleMarker([sp.lat, sp.lng], { radius: 9, weight: 3, color: ring, fillColor: acc, fillOpacity: 1 }).bindTooltip('Baholanayotgan obyekt').addTo(layer);
            if (fit) map.setView([sp.lat, sp.lng], o.radius > 150 ? 6 : o.radius > 60 ? 8 : o.radius > 25 ? 9 : 10);
        }

        function results(res) {
            var h2 = '';
            var subjectLevel = res.home ? (res.home.level === 'district' ? Geo.districtName(Number(s.district_id)) : Geo.regionName(Number(s.region_id)) + ' (tumanda ma\'lumot kam)') + ' medianasi: <b>' + F.usd(res.home.value) + '</b> / m² (' + res.home.n + ' ta)' : 'Obyekt hududi uchun narx indeksi yo\'q';
            // Natija
            h2 += '<section class="card"><div class="card-head"><div><h2>Natija — qiyosiy yondashuv (dastlabki)</h2><p>' + subjectLevel + '. Yakuniy hisob fair-valuejs dagi analoglar jadvalida qilinadi.</p></div>' +
                '<div class="actions"><button class="btn btn-sm" data-copy>' + icon('copy') + ' Jadvalni nusxalash</button><button class="btn btn-sm" data-csv>' + icon('download') + ' CSV</button>' +
                (c.chosen ? '<button class="btn btn-sm" data-auto>Avtomatik tanlashga qaytish</button>' : '') + '</div></div>';
            if (res.rows.length) {
                h2 += '<div class="result-hero"><div><div class="kpi-label">Bozor qiymati</div><div class="big">' + F.usd(res.value_usd) + '</div><div class="muted">' + F.som(res.value_uzs) + (res.rate ? ' · kurs ' + F.n(res.rate, 2) : '') + '</div></div>' +
                    '<div><div class="kpi-label">1 m² narxi (vaznli)</div><div class="mid">' + F.usd(res.usd_m2) + '</div><div class="muted">oraliq ' + F.usd(res.min) + ' – ' + F.usd(res.max) + '</div></div>' +
                    '<div><div class="kpi-label">Variatsiya</div><div class="mid">' + (res.cv !== null ? F.n(res.cv, 1) + ' %' : '—') + '</div><div class="muted">' + res.rows.length + ' ta analog</div></div></div>';
            }
            if (res.warnings.length) h2 += '<div class="alert alert-warning" style="margin:14px 0 0"><b>Diqqat:</b><ul>' + res.warnings.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul></div>';
            h2 += '</section>';

            // Tuzatishlar jadvali
            if (res.rows.length) {
                var cols = res.rows;
                var cell = function (fn) { return cols.map(function (r, i) { return '<td class="num">' + fn(r, i) + '</td>'; }).join(''); };
                h2 += '<section class="card" style="margin-top:14px"><div class="card-head"><div><h2>Tuzatishlar jadvali</h2><p>Tuzatishlar ketma-ket ko\'paytiriladi (fair-valuejs kabi). Joylashuv koeffitsientini qo\'lda o\'zgartirish mumkin.</p></div></div>' +
                    '<div class="table-wrap"><table class="table adj-grid"><thead><tr><th>Element</th>' + cols.map(function (r, i) { return '<th class="num">Analog ' + (i + 1) + '<div class="cell-sub" style="text-transform:none">#' + r.row.id + '</div></th>'; }).join('') + '</tr></thead><tbody>' +
                    '<tr><td class="step-name">Hudud</td>' + cell(function (r) { return esc(F.place(r.row)) + '<div><span class="badge ' + TIER[r.tier][1] + '">' + TIER[r.tier][0] + '</span></div>'; }) + '</tr>' +
                    '<tr><td class="step-name">Masofa</td>' + cell(function (r) { return r.km !== null ? F.n(r.km, 0) + ' km' : '—'; }) + '</tr>' +
                    '<tr><td class="step-name">Narx turi · sana</td>' + cell(function (r) { return (r.row.deal === 'sale' ? 'bitim' : 'taklif') + ' · ' + F.date(r.row.listed_at); }) + '</tr>' +
                    '<tr><td class="step-name">Maydon</td>' + cell(function (r) { return F.n(r.row.area, 1) + ' m²'; }) + '</tr>' +
                    '<tr><td class="step-name">Narx, jami</td>' + cell(function (r) { return F.usd(r.row.$.usd); }) + '</tr>' +
                    '<tr class="total"><td class="step-name">1 m² narxi</td>' + cell(function (r) { return F.usd(r.base); }) + '</tr>' +
                    cols[0].steps.map(function (stp, k) {
                        return '<tr><td class="step-name">' + esc(stp.label) + '</td>' + cell(function (r) {
                            var x = r.steps[k];
                            var extra = x.key === 'location' ? '<div style="margin-top:4px"><input class="input" data-k="' + r.row.id + '" value="' + (U.has(c.manualK[r.row.id]) ? esc(c.manualK[r.row.id]) : '') + '" placeholder="k=' + F.n(r.k, 3) + '" aria-label="Joylashuv koeffitsienti #' + r.row.id + '"></div>' : '';
                            return '<b>' + F.pct(x.percent, 2) + '</b><div class="cell-sub">' + esc(x.note) + '</div>' + extra;
                        }) + '</tr>';
                    }).join('') +
                    '<tr class="total"><td class="step-name">Tuzatilgan 1 m²</td>' + cell(function (r) { return F.usd(r.adjusted); }) + '</tr>' +
                    '<tr><td class="step-name">Yalpi tuzatish</td>' + cell(function (r) { return F.n(r.gross, 1) + ' %'; }) + '</tr>' +
                    '<tr><td class="step-name">Vazn</td>' + cell(function (r) { return F.n(r.weight * 100, 1) + ' %'; }) + '</tr>' +
                    '</tbody></table></div></section>';
            }

            // Nomzodlar
            var list = res.candidates.slice(0, 40), picked = {};
            res.rows.forEach(function (r) { picked[r.row.id] = true; });
            h2 += '<section class="card" style="margin-top:14px"><div class="card-head"><div><h2>Analog nomzodlari</h2><p>' + res.candidates.length + ' ta topildi: avval shu hudud, keyin radius ichidagilar o\'xshashlik bo\'yicha. Belgilab o\'zingiz tanlang.</p></div></div>';
            if (!list.length) {
                h2 += '<p class="empty-note">Mos analog yo\'q — radiusni yoki davrni kattalashtiring, yoki shu turdagi analoglarni bazaga qo\'shing.</p>';
            } else {
                h2 += '<div class="table-wrap"><table class="table"><thead><tr><th></th><th>#</th><th>Analog</th><th>Hudud</th><th class="num">Masofa</th><th class="num">Maydon</th><th class="num">1 m²</th><th class="num">Sana</th><th class="num">O\'xshashlik</th></tr></thead><tbody>' +
                    list.map(function (cd) {
                        var r = cd.row;
                        return '<tr class="' + (picked[r.id] ? 'is-picked' : '') + '"><td><input type="checkbox" data-pick="' + r.id + '"' + (picked[r.id] ? ' checked' : '') + ' aria-label="Tanlash #' + r.id + '"></td>' +
                            '<td class="muted tnum">' + r.id + '</td><td><div class="cell-main">' + esc(r.title || E.label(E.TYPES, r.type)) + '</div><div class="cell-sub">' + esc(r.source || '') + (r.condition ? ' · ' + esc(r.condition) : '') + (r.rooms ? ' · ' + r.rooms + ' xona' : '') + '</div></td>' +
                            '<td>' + esc(F.place(r)) + ' <span class="badge ' + TIER[cd.tier][1] + '">' + TIER[cd.tier][0] + '</span></td>' +
                            '<td class="num">' + (cd.km !== null ? F.n(cd.km, 0) + ' km' : '—') + '</td><td class="num">' + F.n(r.area, 1) + '</td><td class="num"><b>' + F.usd(r.$.usd_m2) + '</b></td>' +
                            '<td class="num">' + F.date(r.listed_at) + '</td><td class="num">' + cd.score + '</td></tr>';
                    }).join('') + '</tbody></table></div>';
            }
            h2 += '</section>';
            return h2;
        }

        function bindResults(box, res) {
            box.querySelectorAll('[data-pick]').forEach(function (cb) {
                cb.addEventListener('change', function () {
                    if (!c.chosen) c.chosen = res.rows.map(function (r) { return r.row.id; });
                    var idn = Number(cb.dataset.pick);
                    c.chosen = cb.checked ? c.chosen.concat([idn]) : c.chosen.filter(function (x) { return x !== idn; });
                    update(false);
                });
            });
            box.querySelectorAll('[data-k]').forEach(function (k) {
                k.addEventListener('change', function () {
                    var v = U.num(k.value);
                    if (v !== null && v > 0 && v < 5) c.manualK[k.dataset.k] = v; else delete c.manualK[k.dataset.k];
                    update(false);
                });
            });
            var auto = box.querySelector('[data-auto]');
            if (auto) auto.addEventListener('click', function () { c.chosen = null; update(false); });
            var tableRows = function () {
                var out = [['Element'].concat(res.rows.map(function (r, i) { return 'Analog ' + (i + 1) + ' (#' + r.row.id + ')'; }))];
                var add = function (label, fn) { out.push([label].concat(res.rows.map(fn))); };
                add('Hudud', function (r) { return F.place(r.row) + ', ' + Geo.regionName(r.row.region_id); });
                add('Masofa, km', function (r) { return r.km !== null ? Math.round(r.km) : ''; });
                add('Manba', function (r) { return r.row.url || r.row.source || ''; });
                add('Narx turi', function (r) { return r.row.deal === 'sale' ? 'bitim' : 'taklif'; });
                add('Sana', function (r) { return F.date(r.row.listed_at); });
                add('Maydon, m²', function (r) { return r.row.area; });
                add('Narx, USD', function (r) { return Math.round(r.row.$.usd); });
                add('1 m², USD', function (r) { return r.base.toFixed(2); });
                res.rows[0].steps.forEach(function (stp, k) { add(stp.label + ', %', function (r) { return r.steps[k].percent.toFixed(2); }); });
                add('Tuzatilgan 1 m², USD', function (r) { return r.adjusted.toFixed(2); });
                add('Vazn, %', function (r) { return (r.weight * 100).toFixed(1); });
                out.push(['1 m² (vaznli), USD', res.usd_m2 !== null ? res.usd_m2.toFixed(2) : '']);
                out.push(['Maydon, m²', s.area]);
                out.push(['Qiymat, USD', res.value_usd !== null ? Math.round(res.value_usd) : '']);
                out.push(['Qiymat, so\'m', res.value_uzs !== null ? Math.round(res.value_uzs) : '']);
                return out;
            };
            var copy = box.querySelector('[data-copy]');
            if (copy) copy.addEventListener('click', function () {
                if (!res.rows.length) return;
                var tsv = tableRows().map(function (r) { return r.join('\t'); }).join('\n');
                (navigator.clipboard ? navigator.clipboard.writeText(tsv) : Promise.reject()).then(function () { AB.toast('Jadval nusxalandi — Excel yoki Word\'ga qo\'ying'); }, function () { AB.toast('Nusxalab bo\'lmadi — CSV ni yuklab oling'); });
            });
            var csv = box.querySelector('[data-csv]');
            if (csv) csv.addEventListener('click', function () {
                if (!res.rows.length) return;
                var t = tableRows();
                AB.download('qiyosiy-' + U.today() + '.csv', AB.CSV.build(t[0], t.slice(1)));
            });
        }

        read();
        update(true);
    };

    /* ------------------------------------------------------------------ */
    /* Sozlamalar                                                            */
    /* ------------------------------------------------------------------ */

    pages.sozlamalar = function (main) {
        var st = AB.Store.settings(), all = AB.Store.all(), demo = all.filter(function (a) { return a.demo; }).length;
        var noRate = all.filter(function (a) { return !(Number(a.usd_rate) > 0); }).length;
        var h = '<div class="page-head"><div><h1>Sozlamalar</h1><p>Hisob parametrlari, kurs, zaxira nusxa.</p></div></div>';
        h += '<div class="grid g-2"><form class="card" id="set-form" novalidate><div class="card-head"><div><h2>Qiyosiy hisob parametrlari</h2><p>Qiyosiy tahlil sahifasida standart qiymat sifatida olinadi.</p></div></div><div class="form-grid">' +
            fld('', 'Savdolashish, %', inp('bargain', st.bargain, 'inputmode="decimal"'), 4, 'taklif narxiga (fair-valuejs: −5 %)') +
            fld('', 'Maydon darajasi b', inp('size_b', st.size_b, 'inputmode="decimal"'), 4, '0 — o\'chirilgan; odatda 0,05–0,20') +
            fld('', 'Hudud indeksi uchun kamida', inp('min_n', st.min_n, 'type="number" min="2" max="50"'), 4, 'ta analog') +
            fld('', 'Yaqin shaharlar radiusi, km', inp('radius', st.radius, 'type="number" min="1" max="600"'), 4) +
            fld('', 'Analoglar soni', inp('max_analogs', st.max_analogs, 'type="number" min="1" max="12"'), 4) +
            fld('', 'Davr, oy', inp('period', st.period, 'type="number" min="1" max="120"'), 4) +
            fld('', 'Chetga chiqqan narx, ±%', inp('outlier', st.outlier, 'type="number" min="5" max="200"'), 4) +
            fld('', 'Eskirgan, oy', inp('stale', st.stale, 'type="number" min="1" max="120"'), 4) +
            fld('', 'Baholovchi (standart)', inp('author', st.author, 'maxlength="100"'), 4) +
            '</div><div class="actions" style="margin-top:14px"><button class="btn btn-primary" type="submit">Saqlash</button></div></form>' +
            '<div class="stack"><section class="card"><div class="card-head"><div><h2>USD kursi</h2><p>Markaziy bank (cbu.uz). Kursi yo\'q yozuvlar shu joriy kurs bilan hisoblanadi.</p></div></div>' +
            '<div class="form-grid">' + fld('', 'Joriy kurs, so\'m', '<input class="input" data-rate value="' + esc(st.usd_rate || '') + '" inputmode="decimal">', 6, st.usd_rate_day ? 'cbu.uz, ' + F.date(st.usd_rate_day) : 'qo\'lda kiritilgan yoki yo\'q') +
            '<div class="field s-6" style="justify-content:flex-end"><div class="actions"><button class="btn" data-rate-save>Saqlash</button><button class="btn" data-rate-refresh>' + icon('refresh') + ' cbu.uz</button></div></div></div>' +
            (noRate ? '<div class="actions" style="margin-top:12px"><button class="btn" data-rate-fill>' + noRate + ' ta yozuvga sanasidagi kursni yozish</button></div>' : '') + '</section>' +
            '<section class="card"><div class="card-head"><div><h2>Zaxira nusxa</h2><p>Ma\'lumot faqat shu brauzerda saqlanadi — muntazam nusxa oling.</p></div></div>' +
            '<div class="actions"><button class="btn" data-json>' + icon('download') + ' JSON zaxira</button><button class="btn" data-csv-all>' + icon('download') + ' Hammasi CSV</button>' +
            '<label class="btn">' + icon('upload') + ' Zaxiradan tiklash<input type="file" accept=".json,application/json" data-restore hidden></label></div></section>' +
            '<section class="card"><div class="card-head"><div><h2>Namuna ma\'lumot (sinov)</h2><p>Dashboard va qiyosiy tahlilni sinab ko\'rish uchun 450 ta to\'qima analog. Haqiqiy narxlar emas.</p></div></div>' +
            '<div class="actions"><button class="btn" data-demo>Namuna yuklash</button>' + (demo ? '<button class="btn btn-danger" data-demo-clear>Namunalarni o\'chirish (' + demo + ')</button>' : '') + '</div></section>' +
            '<section class="card"><div class="card-head"><div><h2>Bazani tozalash</h2><p>Barcha analoglar o\'chiriladi. Avval zaxira oling.</p></div></div><button class="btn btn-danger" data-wipe>' + icon('trash') + ' Hammasini o\'chirish</button></section>' +
            '</div></div>';
        main.innerHTML = h;

        var form = document.getElementById('set-form');
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            var d = formData(form), changes = {};
            ['bargain', 'size_b', 'min_n', 'radius', 'max_analogs', 'period', 'outlier', 'stale'].forEach(function (k) { var v = U.num(d[k]); if (v !== null) changes[k] = v; });
            changes.author = d.author || '';
            changes.min_n = Math.max(2, changes.min_n || 3);
            AB.Store.setSettings(changes);
            state.compare && (state.compare.opts = null);
            AB.toast('Sozlamalar saqlandi');
        });
        main.querySelector('[data-rate-save]').addEventListener('click', function () {
            var v = U.num(main.querySelector('[data-rate]').value);
            if (!(v > 0)) { AB.toast('Kursni kiriting'); return; }
            AB.Store.setSettings({ usd_rate: v, usd_rate_day: null }); AB.toast('Kurs saqlandi'); AB.rerender();
        });
        main.querySelector('[data-rate-refresh]').addEventListener('click', function () {
            AB.Rates.refresh().then(function (r) { AB.toast(r ? 'cbu.uz kursi: ' + F.n(r, 2) : 'cbu.uz ga ulanib bo\'lmadi — kursni qo\'lda kiriting'); AB.rerender(); });
        });
        var fill = main.querySelector('[data-rate-fill]');
        if (fill) fill.addEventListener('click', function () {
            fill.disabled = true;
            AB.Rates.fill(AB.Store.all(), function (d, n) { fill.textContent = 'Olinmoqda: ' + d + ' / ' + n; }).then(function (n) { AB.toast(n + ' ta yozuvga kurs yozildi'); AB.rerender(); });
        });
        main.querySelector('[data-json]').addEventListener('click', function () { AB.download('analoglar-zaxira-' + U.today() + '.json', AB.Store.exportJSON(), 'application/json'); });
        main.querySelector('[data-csv-all]').addEventListener('click', function () { AB.download('analoglar-' + U.today() + '.csv', AB.CSV.exportAnalogs(AB.Store.all())); });
        main.querySelector('[data-restore]').addEventListener('change', function (e) {
            var file = e.target.files[0]; if (!file) return;
            var r = new FileReader();
            r.onload = function () {
                try {
                    var obj = JSON.parse(String(r.result));
                    var replace = confirm('Bazani zaxiradagi bilan ALMASHTIRISHmi?\nOK — almashtirish (hozirgilar o\'chadi), Bekor — qo\'shib qo\'yish.');
                    var n = AB.Store.restoreJSON(obj, replace ? 'replace' : 'merge');
                    AB.toast(n + ' ta analog tiklandi'); AB.rerender();
                } catch (err) { alert(err.message); }
            };
            r.readAsText(file, 'utf-8');
        });
        main.querySelector('[data-demo]').addEventListener('click', function () {
            if (demo && !confirm('Namuna ma\'lumotlar allaqachon bor. Yana qo\'shilsinmi?')) return;
            AB.Demo.load(450); AB.toast('450 ta namuna analog yuklandi'); AB.go('#/dashboard');
        });
        var dc = main.querySelector('[data-demo-clear]');
        if (dc) dc.addEventListener('click', function () { AB.Store.clearDemo(); AB.toast('Namunalar o\'chirildi'); AB.rerender(); });
        main.querySelector('[data-wipe]').addEventListener('click', function () {
            if (!confirm('Barcha ' + AB.Store.all().length + ' ta analog butunlay o\'chiriladi. Zaxira nusxangiz bormi?')) return;
            if (!confirm('Rostdan ham hammasini o\'chirasizmi? Qaytarib bo\'lmaydi.')) return;
            AB.Store.data.analogs = []; AB.Store.save(); AB.toast('Baza tozalandi'); AB.rerender();
        });
    };
})();
