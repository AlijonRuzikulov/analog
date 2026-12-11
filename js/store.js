/*
 * Analoglar bazasi — umumiy yadro: yordamchilar, hududlar, ombor (localStorage), Markaziy bank kursi,
 * CSV/JSON import-eksport. Ikkala sayt (ko'chmas mulk va texnika) shu fayldan foydalanadi;
 * saytga xos maydonlar, toifalar va hisob — domen faylida (js/domain-*.js, AB.D).
 *
 * Har bir analogning umumiy maydonlari:
 *   id, category, deal, title, region_id, district_id, address, landmark, lat, lng,
 *   price, currency, usd_rate, listed_at, photos[], status, author, created_at, updated_at
 * qolganlari — domen maydonlari (AB.D.fields), nomlari fair-valuejs jadvallari bilan bir xil.
 */
(function () {
    'use strict';
    var AB = window.AB = window.AB || {};

    /* ------------------------------------------------------------------ */
    /* Yordamchilar                                                        */
    /* ------------------------------------------------------------------ */

    var U = AB.U = {
        has: function (v) { return v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length); },
        today: function () { return U.day(new Date()); },
        day: function (d) {
            d = d instanceof Date ? d : new Date(d);
            if (!d || isNaN(d)) return null;
            var p = function (n) { return (n < 10 ? '0' : '') + n; };
            return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
        },
        parseDay: function (s) {
            if (!U.has(s)) return null;
            var m = String(s).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
            if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
            m = String(s).trim().match(/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})$/);
            if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
            if (/^\d{5}$/.test(String(s).trim())) return new Date(Date.UTC(1899, 11, 30) + Number(s) * 86400000); // Excel kun raqami
            return null;
        },
        months: function (from, to) {
            var a = U.parseDay(from), b = U.parseDay(to);
            if (!a || !b) return null;
            return (b - a) / 86400000 / 30.4375;
        },
        ago: function (months) { return U.day(new Date(Date.now() - months * 30.4375 * 86400000)); },
        /** "1 250 000", "1,250,000", "65,5", "$ 45 000" → son. */
        num: function (v) {
            if (v === null || v === undefined) return null;
            if (typeof v === 'number') return isFinite(v) ? v : null;
            var s = String(v).replace(/[\s  ']/g, '').replace(/[^\d.,\-]/g, '');
            if (s === '' || s === '-') return null;
            var dot = s.lastIndexOf('.'), comma = s.lastIndexOf(',');
            if (dot >= 0 && comma >= 0) s = dot > comma ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.');
            else if (comma >= 0) s = /^-?\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
            else if (dot >= 0 && /^-?\d{1,3}(\.\d{3}){2,}$/.test(s)) s = s.replace(/\./g, '');
            var n = Number(s);
            return isFinite(n) ? n : null;
        },
        /** So'z kaliti: kichik harf, tutuq belgisiz. */
        key: function (s) {
            return String(s || '').toLowerCase().replace(/[‘’ʻʼ`´']/g, '').replace(/ё/g, 'е')
                .replace(/[^a-zа-яўқғҳ0-9$]+/g, ' ').trim();
        },
        /** Joy nomi kaliti: "tumani", "shahri", "район"... so'zlarisiz. */
        fold: function (s) {
            var stop = ['tumani', 'shahri', 'viloyati', 'respublikasi', 'tuman', 'shahar', 'viloyat', 'тумани', 'шаҳри', 'вилояти',
                'республикаси', 'район', 'область', 'г', 'город', 'республика'];
            return U.key(s).split(' ').filter(function (w) { return w && stop.indexOf(w) < 0; }).join(' ');
        },
        esc: function (s) {
            return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
                return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
            });
        },
        uid: function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); },
        clamp: function (v, a, b) { return Math.max(a, Math.min(b, v)); }
    };

    /* ------------------------------------------------------------------ */
    /* Umumiy ma'lumotnomalar                                              */
    /* ------------------------------------------------------------------ */

    AB.Enum = {
        DEALS: [['offer', 'Taklif narxi (e\'lon)'], ['sale', 'Bitim narxi (sotilgan)']],
        CURRENCIES: [['USD', 'USD'], ['UZS', 'so\'m']],
        label: function (list, key) {
            for (var i = 0; i < list.length; i++) {
                var o = list[i];
                if ((Array.isArray(o) ? o[0] : o) === key) return Array.isArray(o) ? o[1] : o;
            }
            return key || '—';
        }
    };

    /* ------------------------------------------------------------------ */
    /* Hududlar va masofa                                                  */
    /* ------------------------------------------------------------------ */

    var REG = window.FV_REGIONS || { regions: [], districts: [] };
    var CENTERS = window.AB_CENTERS || {};
    var regionById = {}, districtById = {};
    REG.regions.forEach(function (r) { regionById[r.id] = r; });
    REG.districts.forEach(function (d) { districtById[d.id] = d; });

    var Geo = AB.Geo = {
        regions: REG.regions.slice().sort(function (a, b) { return a.sort - b.sort; }),
        region: function (id) { return regionById[id] || null; },
        district: function (id) { return districtById[id] || null; },
        regionName: function (id) { var r = regionById[id]; return r ? r.name_uz : '—'; },
        regionShort: function (id) { var r = regionById[id]; return r ? (Number(id) === 2 ? 'Toshkent vil.' : r.name_uz.replace(/ viloyati$| Respublikasi$/, '')) : '—'; },
        districtName: function (id) { var d = districtById[id]; return d ? d.name_uz : '—'; },
        allDistricts: function () { return REG.districts; },
        districtsOf: function (rid) { return REG.districts.filter(function (d) { return d.region_id === Number(rid); }); },
        isCity: function (id) { var d = districtById[id]; return !!d && / shahri$/.test(d.name_uz); },
        center: function (did) { var c = CENTERS[did]; return c ? { lat: c[0], lng: c[1], exact: false } : null; },
        regionCenter: function (rid) {
            var list = Geo.districtsOf(rid).map(function (d) { return Geo.center(d.id); }).filter(Boolean);
            if (!list.length) return null;
            return { lat: list.reduce(function (s, p) { return s + p.lat; }, 0) / list.length, lng: list.reduce(function (s, p) { return s + p.lng; }, 0) / list.length, exact: false };
        },
        /** Analog yoki obyekt nuqtasi: o'z koordinatasi, bo'lmasa tuman (viloyat) markazi. */
        point: function (a) {
            if (U.has(a.lat) && U.has(a.lng) && isFinite(a.lat) && isFinite(a.lng)) return { lat: Number(a.lat), lng: Number(a.lng), exact: true };
            return a.district_id ? Geo.center(a.district_id) : (a.region_id ? Geo.regionCenter(a.region_id) : null);
        },
        km: function (p, q) {
            if (!p || !q) return null;
            var R = 6371, rad = Math.PI / 180;
            var dLat = (q.lat - p.lat) * rad, dLng = (q.lng - p.lng) * rad;
            var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(p.lat * rad) * Math.cos(q.lat * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
            return 2 * R * Math.asin(Math.sqrt(h));
        },
        matchRegion: function (text) {
            var f = U.fold(text);
            if (!f) return null;
            var hit = REG.regions.filter(function (r) {
                return [r.name_uz, r.name_oz, r.name_ru].some(function (n) { var g = U.fold(n); return g === f || g.indexOf(f) === 0 || f.indexOf(g) === 0; });
            });
            // "Toshkent" ham shahar, ham viloyat — "shahri/г." bo'lsa shahar, aks holda viloyat.
            if (hit.length > 1) {
                var city = /shahri|шаҳри|г\./i.test(text);
                hit = hit.filter(function (r) { return city ? r.id === 1 : r.id !== 1; });
            }
            return hit.length ? hit[0].id : null;
        },
        matchDistrict: function (text, rid) {
            var f = U.fold(text);
            if (!f) return null;
            // Faqat "Samarqand" deb yozilgan bo'lsa — shahar deb olinadi; "tumani/район" bo'lsa — tuman.
            var city = !/tuman|тумани|туман|район/i.test(text);
            var list = REG.districts.filter(function (d) { return !rid || d.region_id === Number(rid); });
            var hit = list.filter(function (d) { return [d.name_uz, d.name_oz, d.name_ru].some(function (n) { return U.fold(n) === f; }); });
            if (hit.length > 1) {
                var pick = hit.filter(function (d) { return Geo.isCity(d.id) === city; });
                if (pick.length) hit = pick;
            }
            return hit.length ? hit[0].id : null;
        }
    };

    /* ------------------------------------------------------------------ */
    /* Maydonlar (domen bo'yicha)                                          */
    /* ------------------------------------------------------------------ */

    var Fields = AB.Fields = {
        list: function () { return (AB.D && AB.D.fields) || []; },
        get: function (key) { return Fields.list().filter(function (f) { return f.key === key; })[0] || null; },
        /** Toifaga tegishlimi (f.when bo'lmasa — hammasiga). */
        applies: function (f, category) { return !f.when || f.when(category); },
        options: function (f) {
            return (typeof f.options === 'function' ? f.options() : f.options || []).map(function (o) { return Array.isArray(o) ? o : [o, o]; });
        },
        /** Qiymatni turiga ko'ra tozalash. */
        clean: function (f, v) {
            var s = function (x, max) { x = U.has(x) ? String(x).trim() : ''; return x ? x.slice(0, max || 250) : null; };
            switch (f.type) {
                case 'num': case 'pct': { var n = U.num(v); return n === null ? null : n; }
                case 'int': case 'year': { var i = U.num(v); return i === null ? null : Math.round(i); }
                case 'check': return v === true || v === 1 || /^(1|true|on|ha|bor|yes|да|\+)$/i.test(String(v || '').trim()) ? true : (U.has(v) ? false : null);
                case 'multi': {
                    var arr = Array.isArray(v) ? v : (U.has(v) ? String(v).split(/[;|]+/) : []);
                    arr = arr.map(function (x) { return String(x).trim(); }).filter(Boolean);
                    return arr.length ? arr.filter(function (x, k) { return arr.indexOf(x) === k; }) : null;
                }
                case 'select': {
                    if (!U.has(v)) return null;
                    var opts = Fields.options(f), t = String(v).trim();
                    var hit = opts.filter(function (o) { return String(o[0]) === t; })[0] || opts.filter(function (o) { return U.key(o[0]) === U.key(t) || U.key(o[1]) === U.key(t); })[0];
                    if (hit) return hit[0];
                    if (f.match) { var m = f.match(t); if (m) return m; }
                    return f.strict ? null : s(t);
                }
                default: return s(v, f.max);
            }
        },
        /** Ko'rsatish uchun matn. */
        text: function (f, v) {
            if (!U.has(v)) return '';
            if (f.type === 'check') return v ? 'Ha' : 'Yo\'q';
            if (f.type === 'multi') return v.join(', ');
            if (f.type === 'select') return AB.Enum.label(Fields.options(f), v);
            if (f.type === 'num' || f.type === 'pct') return AB.F.n(v, f.dec || (v % 1 ? 1 : 0)) + (f.unit ? ' ' + f.unit : (f.type === 'pct' ? ' %' : ''));
            if (f.type === 'int') return AB.F.n(v) + (f.unit ? ' ' + f.unit : '');
            return String(v);
        }
    };

    /* ------------------------------------------------------------------ */
    /* Ombor                                                               */
    /* ------------------------------------------------------------------ */

    var BASE_SETTINGS = {
        usd_rate: null, usd_rate_day: null,
        bargain: -5,      // taklif narxidan savdolashish, % (fair-valuejs bilan bir xil)
        max_analogs: 6,
        period: 12,       // qancha oylik analoglar olinadi
        outlier: 35,      // guruh medianasi atrofidan ±% — chetga chiqqan
        stale: 12,        // necha oydan keyin analog eskirgan
        author: ''
    };
    function defaults() { return Object.assign({}, BASE_SETTINGS, (AB.D && AB.D.settings) || {}); }

    var Store = AB.Store = {
        data: null,
        listeners: [],
        key: function () { return (AB.D && AB.D.storageKey) || 'analog-bank-v1'; },
        load: function () {
            var raw = null;
            try { raw = JSON.parse(localStorage.getItem(Store.key()) || 'null'); } catch (err) { raw = null; }
            Store.data = Object.assign({ version: 2, seq: 0, analogs: [], rates: {} }, raw || {});
            Store.data.settings = Object.assign(defaults(), (raw && raw.settings) || {});
            // Eski (1-versiya) yozuvlar domen qoidasi bilan yangilanadi.
            if (AB.D && AB.D.migrate && (!raw || raw.version !== 2)) {
                Store.data.analogs = Store.data.analogs.map(function (a) { return Object.assign({}, a, Store.clean(AB.D.migrate(a)), { id: a.id, created_at: a.created_at, updated_at: a.updated_at }); });
                Store.data.version = 2;
            }
            // Namuna (sinov) yozuvlari olib tashlangan — eski brauzerda qolganlari o'chiriladi.
            var had = Store.data.analogs.length;
            Store.data.analogs = Store.data.analogs.filter(function (a) { return !a.demo; });
            if (Store.data.analogs.length < had) Store.save();
            return Store.data;
        },
        save: function () {
            try { localStorage.setItem(Store.key(), JSON.stringify(Store.data)); }
            catch (err) { alert('Brauzer xotirasi to\'ldi yoki yopiq: ' + err.message + '\nSozlamalar → Zaxira nusxa orqali ma\'lumotni saqlab oling.'); }
            Store.listeners.forEach(function (fn) { fn(); });
        },
        onChange: function (fn) { Store.listeners.push(fn); },
        settings: function () { return Store.data.settings; },
        setSettings: function (changes) { Object.assign(Store.data.settings, changes); Store.save(); },
        all: function () { return Store.data.analogs; },
        get: function (id) { id = Number(id); return Store.data.analogs.filter(function (a) { return a.id === id; })[0] || null; },
        clean: function (rec) {
            var n = U.num, s = function (v, max) { v = U.has(v) ? String(v).trim() : ''; return v ? v.slice(0, max || 250) : null; };
            var D = AB.D || { categories: [] };
            var cat = D.categories.some(function (c) { return c.id === rec.category; }) ? rec.category : (D.categories[0] ? D.categories[0].id : null);
            var out = {
                category: cat,
                deal: rec.deal === 'sale' ? 'sale' : 'offer',
                title: s(rec.title),
                region_id: n(rec.region_id), district_id: n(rec.district_id),
                address: s(rec.address), landmark: s(rec.landmark),
                lat: n(rec.lat), lng: n(rec.lng),
                price: n(rec.price), currency: rec.currency === 'UZS' ? 'UZS' : 'USD', usd_rate: n(rec.usd_rate),
                listed_at: rec.listed_at ? U.day(U.parseDay(rec.listed_at)) : null,
                photos: Array.isArray(rec.photos) ? rec.photos.filter(Boolean).slice(0, 12) : [],
                status: rec.status === 'archived' ? 'archived' : 'active',
                author: s(rec.author, 100)
            };
            Fields.list().forEach(function (f) {
                if (f.key in out) return;
                out[f.key] = Fields.applies(f, cat) ? Fields.clean(f, rec[f.key]) : null;
            });
            if (D.normalize) D.normalize(out);
            return out;
        },
        add: function (rec, opts) {
            var now = new Date().toISOString();
            var row = Object.assign(Store.clean(rec), { id: ++Store.data.seq, created_at: rec.created_at || now, updated_at: now });
            Store.data.analogs.push(row);
            if (!opts || !opts.noSave) Store.save();
            return row;
        },
        update: function (id, changes) {
            var a = Store.get(id);
            if (!a) return null;
            Object.assign(a, Store.clean(Object.assign({}, a, changes)), { updated_at: new Date().toISOString() });
            Store.save();
            return a;
        },
        remove: function (ids) {
            ids = [].concat(ids).map(Number);
            var gone = Store.data.analogs.filter(function (a) { return ids.indexOf(a.id) >= 0; });
            Store.data.analogs = Store.data.analogs.filter(function (a) { return ids.indexOf(a.id) < 0; });
            Store.save();
            if (AB.Photos) gone.forEach(function (a) { (a.photos || []).forEach(function (p) { AB.Photos.remove(p); }); });
        },
        exportJSON: function (withPhotos) {
            var base = { app: 'analog-bank', site: AB.D ? AB.D.id : null, version: 2, exported_at: new Date().toISOString(), analogs: Store.data.analogs, settings: Store.data.settings, rates: Store.data.rates };
            if (!withPhotos || !AB.Photos) return Promise.resolve(JSON.stringify(base));
            var ids = [];
            Store.data.analogs.forEach(function (a) { (a.photos || []).forEach(function (p) { ids.push(p); }); });
            return AB.Photos.many(ids).then(function (map) { base.photos = map; return JSON.stringify(base); });
        },
        restoreJSON: function (obj, mode) {
            if (!obj || !Array.isArray(obj.analogs)) throw new Error('Fayl bu bazaning zaxira nusxasi emas.');
            if (obj.site && AB.D && obj.site !== AB.D.id) throw new Error('Bu zaxira boshqa saytniki (' + obj.site + ').');
            if (mode === 'replace') { Store.data.analogs = []; Store.data.seq = 0; }
            var added = 0;
            obj.analogs.filter(function (a) { return !a.demo; }).forEach(function (a) { Store.add(AB.D && AB.D.migrate && obj.version !== 2 ? AB.D.migrate(a) : a, { noSave: true }); added++; });
            if (obj.rates) Object.assign(Store.data.rates, obj.rates);
            if (mode === 'replace' && obj.settings) Store.data.settings = Object.assign(defaults(), obj.settings);
            if (obj.photos && AB.Photos) Object.keys(obj.photos).forEach(function (id) { AB.Photos.putRaw(id, obj.photos[id]); });
            Store.save();
            return added;
        }
    };

    /* ------------------------------------------------------------------ */
    /* Hisoblangan qiymatlar                                               */
    /* ------------------------------------------------------------------ */

    /**
     * Narx USD va so'mda, birlik narxi (ko'chmas mulkda 1 m², texnikada 1 dona) — saqlanmaydi.
     */
    AB.calc = function (a) {
        var st = Store.settings();
        var rate = Number(a.usd_rate) > 0 ? Number(a.usd_rate) : (Number(st.usd_rate) > 0 ? Number(st.usd_rate) : null);
        var price = Number(a.price) > 0 ? Number(a.price) : null;
        var measure = AB.D && AB.D.measure ? AB.D.measure(a) : 1;
        measure = Number(measure) > 0 ? Number(measure) : null;
        var usd = price === null ? null : (a.currency === 'USD' ? price : (rate ? price / rate : null));
        var uzs = price === null ? null : (a.currency === 'UZS' ? price : (rate ? price * rate : null));
        return {
            rate: rate, rate_estimated: !(Number(a.usd_rate) > 0),
            usd: usd, uzs: uzs, measure: measure,
            unit: usd !== null && measure ? usd / measure : null,
            unit_uzs: uzs !== null && measure ? uzs / measure : null,
            usable: usd !== null && measure !== null,
            point: Geo.point(a)
        };
    };

    /* ------------------------------------------------------------------ */
    /* Markaziy bank kursi (cbu.uz)                                         */
    /* ------------------------------------------------------------------ */

    AB.Rates = {
        known: function (day) { return Store.data.rates[day] || null; },
        fetch: function (day) {
            day = day || U.today();
            if (Store.data.rates[day]) return Promise.resolve(Store.data.rates[day]);
            return fetch('https://cbu.uz/uz/arkhiv-kursov-valyut/json/USD/' + day + '/', { cache: 'no-store' })
                .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
                .then(function (list) {
                    var row = (list || []).filter(function (x) { return x.Ccy === 'USD'; })[0];
                    var rate = row ? Number(row.Rate) : null;
                    if (rate > 0) Store.data.rates[day] = rate;
                    return rate > 0 ? rate : null;
                })
                .catch(function () { return null; });
        },
        refresh: function () {
            return AB.Rates.fetch(U.today()).then(function (rate) {
                if (rate) { Store.data.settings.usd_rate = rate; Store.data.settings.usd_rate_day = U.today(); Store.save(); }
                return rate;
            });
        },
        /** Kursi yo'q yozuvlarga e'lon sanasidagi kursni yozadi (bir vaqtda 4 tadan). */
        fill: function (rows, onProgress) {
            var need = rows.filter(function (a) { return !(Number(a.usd_rate) > 0); });
            var days = {};
            need.forEach(function (a) { days[a.listed_at || U.today()] = true; });
            var list = Object.keys(days).slice(0, 120), done = 0, queue = list.slice();
            function worker() {
                var d = queue.shift();
                if (!d) return Promise.resolve();
                return AB.Rates.fetch(d).then(function () { done++; if (onProgress) onProgress(done, list.length); return worker(); });
            }
            return Promise.all([worker(), worker(), worker(), worker()]).then(function () {
                var filled = 0;
                need.forEach(function (a) { var r = Store.data.rates[a.listed_at || U.today()]; if (r) { a.usd_rate = r; filled++; } });
                Store.save();
                return filled;
            });
        }
    };

    /* ------------------------------------------------------------------ */
    /* CSV                                                                  */
    /* ------------------------------------------------------------------ */

    var BASE_COLUMNS = [
        { key: 'category', csv: ['tur', 'toifa', 'turi', 'category', 'тип', 'категория'] },
        { key: 'deal', csv: ['narx_turi', 'deal', 'bitim', 'holat'] },
        { key: 'title', csv: ['nomi', 'title', 'name', 'название', 'наименование'] },
        { key: 'region', csv: ['viloyat', 'region', 'область', 'вилоят'] },
        { key: 'district', csv: ['tuman_shahar', 'district', 'tuman', 'shahar', 'район', 'город', 'туман'] },
        { key: 'address', csv: ['manzil', 'address', 'адрес'] },
        { key: 'landmark', csv: ['moljal', 'mo\'ljal', 'ориентир'], map: true },
        { key: 'lat', csv: ['lat', 'kenglik', 'latitude'], map: true },
        { key: 'lng', csv: ['lng', 'uzunlik', 'longitude', 'lon'], map: true },
        { key: 'price', csv: ['narx', 'price', 'цена', 'стоимость'] },
        { key: 'currency', csv: ['valyuta', 'currency', 'валюта'] },
        { key: 'usd_rate', csv: ['kurs', 'usd_rate', 'курс'] },
        { key: 'listed_at', csv: ['sana', 'listed_at', 'date', 'дата'] },
        { key: 'author', csv: ['kiritgan', 'author', 'baholovchi'] }
    ];
    var SYN = {
        deal: { sale: ['bitim', 'sotilgan', 'sale', 'сделка', 'продано', 'битим'], offer: ['taklif', 'elon', 'offer', 'предложение', 'объявление', 'таклиф'] },
        currency: { USD: ['usd', '$', 'dollar', 'доллар', 'уе', 'ye', 'у е', 'y e'], UZS: ['uzs', 'som', 'sum', 'сум', 'сўм', 'so m'] }
    };
    function synonym(map, text) {
        var f = U.key(text);
        if (!f) return null;
        var keys = Object.keys(map);
        for (var i = 0; i < keys.length; i++) {
            if (keys[i].toLowerCase() === f) return keys[i];
            if (map[keys[i]].some(function (w) { var g = U.key(w); return g === f || (g.length > 2 && f.indexOf(g) === 0); })) return keys[i];
        }
        return null;
    }
    function categoryOf(text) {
        var f = U.key(text);
        if (!f || !AB.D) return null;
        var hit = AB.D.categories.filter(function (c) {
            return [c.id, c.label, c.short].concat(c.syn || []).some(function (w) { var g = U.key(w); return g && (g === f || (g.length > 3 && f.indexOf(g) === 0)); });
        })[0];
        return hit ? hit.id : null;
    }

    var CSV = AB.CSV = {
        /** Ustunlar: umumiylar + domen maydonlari (f.csv — sarlavha va sinonimlar). */
        columns: function () {
            var D = AB.D || {};
            var base = BASE_COLUMNS.filter(function (c) { return !c.map || D.map; });
            var dom = Fields.list().filter(function (f) { return f.csv; }).map(function (f) { return { key: f.key, csv: f.csv, field: f }; });
            var tailKeys = ['price', 'currency', 'usd_rate', 'listed_at', 'author'];
            var isTail = function (c) { return tailKeys.indexOf(c.key) >= 0; };
            return base.filter(function (c) { return !isTail(c); }).concat(dom).concat(base.filter(isTail));
        },
        head: function (c) { return c.csv[0]; },
        parse: function (text) {
            text = String(text || '').replace(/^﻿/, '');
            var first = text.split(/\r?\n/)[0] || '';
            var counts = { '\t': (first.match(/\t/g) || []).length, ';': (first.match(/;/g) || []).length, ',': (first.match(/,/g) || []).length };
            var sep = counts['\t'] ? '\t' : (counts[';'] >= counts[','] ? ';' : ',');
            var rows = [], row = [], cell = '', q = false;
            for (var i = 0; i < text.length; i++) {
                var c = text[i];
                if (q) {
                    if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c;
                } else if (c === '"' && cell === '') q = true;
                else if (c === sep) { row.push(cell); cell = ''; }
                else if (c === '\n' || c === '\r') {
                    if (c === '\r' && text[i + 1] === '\n') i++;
                    row.push(cell); rows.push(row); row = []; cell = '';
                } else cell += c;
            }
            if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
            return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
        },
        /** Jadval qatorlarini analog yozuvlariga aylantiradi: { rows: [{ rec, errors, warnings, line }], unknown, mapped } */
        toRecords: function (table, defaults) {
            if (!table.length) return { rows: [], unknown: [], mapped: [] };
            var cols = CSV.columns(), D = AB.D;
            var head = table[0].map(function (h) { return U.key(h); });
            var map = {}, unknown = [], mapped = [];
            head.forEach(function (h, i) {
                var col = cols.filter(function (c) { return c.csv.some(function (n) { return U.key(n) === h; }); })[0];
                if (col && !(col.key in map)) { map[col.key] = i; mapped.push(col.csv[0]); } else if (h) unknown.push(table[0][i]);
            });
            var out = [];
            table.slice(1).forEach(function (cells, k) {
                if (String(cells[0] || '').trim().charAt(0) === '#') return; // namuna qatorlari
                var v = function (key) { return key in map ? String(cells[map[key]] === undefined ? '' : cells[map[key]]).trim() : ''; };
                var errors = [], warnings = [];
                var region = Geo.matchRegion(v('region')) || (defaults && defaults.region_id) || null;
                var district = Geo.matchDistrict(v('district'), region) || Geo.matchDistrict(v('district'), null);
                if (district) region = Geo.district(district).region_id;
                if (!region) errors.push('viloyat topilmadi: "' + v('region') + '"');
                if (v('district') && !district) warnings.push('tuman/shahar topilmadi: "' + v('district') + '"');
                var category = categoryOf(v('category')) || (defaults && defaults.category) || null;
                if (!category) errors.push('toifasi noma\'lum: "' + v('category') + '"');
                var price = U.num(v('price'));
                if (!(price > 0)) errors.push('narx yo\'q');
                var currency = synonym(SYN.currency, v('currency')) || (price > 0 && price < 5000000 ? 'USD' : 'UZS');
                if (!v('currency')) warnings.push('valyuta taxmin qilindi: ' + currency);
                var day = v('listed_at') ? U.parseDay(v('listed_at')) : null;
                if (v('listed_at') && !day) warnings.push('sana o\'qilmadi: "' + v('listed_at') + '"');
                if (!day) warnings.push('sana yo\'q');
                var rec = {
                    category: category, deal: synonym(SYN.deal, v('deal')) || 'offer', title: v('title'),
                    region_id: region, district_id: district, address: v('address'), landmark: v('landmark'), lat: U.num(v('lat')), lng: U.num(v('lng')),
                    price: price, currency: currency, usd_rate: U.num(v('usd_rate')), listed_at: day ? U.day(day) : null,
                    author: v('author') || (defaults && defaults.author) || null
                };
                Fields.list().forEach(function (f) { if (f.csv && v(f.key) !== '') rec[f.key] = f.type === 'multi' ? v(f.key).split(/[,;|]+/) : v(f.key); });
                if (D && D.validate) D.validate(Store.clean(rec)).forEach(function (e) { errors.push(e.msg.toLowerCase()); });
                out.push({ line: k + 2, errors: errors.filter(function (e, i) { return errors.indexOf(e) === i; }), warnings: warnings, rec: rec });
            });
            return { rows: out, unknown: unknown, mapped: mapped };
        },
        cell: function (v) {
            v = v === null || v === undefined ? '' : String(v);
            return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
        },
        /** Excel o'qiydigan CSV (UTF-8 BOM, ";" ajratgich). */
        build: function (header, rows) {
            return '﻿' + [header].concat(rows).map(function (r) { return r.map(CSV.cell).join(';'); }).join('\r\n');
        },
        valueOf: function (a, c) {
            switch (c.key) {
                case 'category': return AB.D.categoryLabel(a.category);
                case 'deal': return a.deal === 'sale' ? 'bitim' : 'taklif';
                case 'region': return Geo.regionName(a.region_id);
                case 'district': return a.district_id ? Geo.districtName(a.district_id) : '';
                default:
                    if (c.field) return c.field.type === 'multi' ? (a[c.key] || []).join('; ') : (c.field.type === 'check' ? (a[c.key] === true ? 'ha' : a[c.key] === false ? 'yo\'q' : '') : a[c.key]);
                    return a[c.key];
            }
        },
        exportAnalogs: function (list) {
            var cols = CSV.columns(), unit = AB.D.unit;
            var header = ['id'].concat(cols.map(CSV.head)).concat(['narx_usd', 'narx_som']).concat(unit ? ['usd_' + unit.csv, 'som_' + unit.csv] : []);
            var rows = list.map(function (a) {
                var c = AB.calc(a);
                return [a.id].concat(cols.map(function (col) { return CSV.valueOf(a, col); }))
                    .concat([c.usd !== null ? Math.round(c.usd) : '', c.uzs !== null ? Math.round(c.uzs) : ''])
                    .concat(unit ? [c.unit !== null ? c.unit.toFixed(2) : '', c.unit_uzs !== null ? Math.round(c.unit_uzs) : ''] : []);
            });
            return CSV.build(header, rows);
        },
        template: function () {
            var cols = CSV.columns();
            var ex = (AB.D.csvExamples || []).map(function (e) { return cols.map(function (c) { return e[c.key] === undefined ? '' : e[c.key]; }); });
            return CSV.build(cols.map(CSV.head), ex);
        }
    };

    AB.download = function (name, text, type) {
        var blob = text instanceof Blob ? text : new Blob([text], { type: type || 'text/csv;charset=utf-8' });
        var url = URL.createObjectURL(blob), link = document.createElement('a');
        link.href = url; link.download = name;
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    };
})();
