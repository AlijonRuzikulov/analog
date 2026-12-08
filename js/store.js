/*
 * Analoglar bazasi — ma'lumotlar ombori (brauzer localStorage), ma'lumotnomalar,
 * hududlar, Markaziy bank kursi va CSV/JSON import-eksport.
 *
 * Analog yozuvi (bitta qator):
 *   id, type, deal, region_id, district_id, address, landmark, lat, lng,
 *   price, currency, usd_rate, area, land_area, rooms, floor, floors_total,
 *   year_built, wall_material, condition, communications[], source, url,
 *   listed_at (YYYY-MM-DD), title, note, status, author, created_at, updated_at, demo
 * Maydon nomlari fair-valuejs dagi `analogs` jadvali bilan mos (price, currency,
 * usd_rate, area, rooms, floor, floors_total, condition, wall_material,
 * communications, listed_at, url) — keyin baholash obyektiga o'tkazish oson.
 */
(function () {
    'use strict';
    var AB = window.AB = window.AB || {};

    /* ------------------------------------------------------------------ */
    /* Ma'lumotnomalar                                                     */
    /* ------------------------------------------------------------------ */

    AB.Enum = {
        TYPES: [
            ['flat', 'Kvartira'], ['house', 'Hovli uy'], ['commercial', 'Noturar (ofis, savdo)'],
            ['warehouse', 'Ombor / ishlab chiqarish'], ['land', 'Yer uchastkasi']
        ],
        DEALS: [['offer', 'Taklif narxi (e\'lon)'], ['sale', 'Bitim narxi (sotilgan)']],
        CONDITIONS: ['Juda yaxshi', 'Yaxshi', 'Qoniqarli', 'Qoniqarsiz', 'Avariya holatda'],
        WALLS: ['Pishgan g\'isht', 'Temirbeton panellar', 'Monolit temirbeton', 'Gazoblok', 'Paxsa', 'Sendvich-panellar'],
        COMMS: [['electricity', 'Elektr'], ['gas', 'Gaz'], ['water', 'Suv'], ['sewerage', 'Kanalizatsiya'], ['heating', 'Isitish'], ['hot_water', 'Issiq suv']],
        SOURCES: ['olx.uz', 'uybor.uz', 'realt24.uz', 'domtut.uz', 'Rieltor / agent', 'Notarial bitim', 'Boshqa'],
        /* Eskirish, % — fair-valuejs ComparativeCalculator::WEAR bilan bir xil. */
        WEAR: { 'Juda yaxshi': 5, 'Yaxshi': 15, 'Qoniqarli': 30, 'Qoniqarsiz': 40, 'Avariya holatda': 40 },
        label: function (list, key) {
            for (var i = 0; i < list.length; i++) if (list[i][0] === key) return list[i][1];
            return key || '—';
        }
    };

    /* ------------------------------------------------------------------ */
    /* Yordamchilar                                                        */
    /* ------------------------------------------------------------------ */

    var U = AB.U = {
        has: function (v) { return v !== null && v !== undefined && v !== ''; },
        today: function () { return U.day(new Date()); },
        day: function (d) {
            d = d instanceof Date ? d : new Date(d);
            if (isNaN(d)) return null;
            var p = function (n) { return (n < 10 ? '0' : '') + n; };
            return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
        },
        parseDay: function (s) {
            if (!U.has(s)) return null;
            var m = String(s).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
            if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
            m = String(s).trim().match(/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})$/);
            if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
            if (/^\d{5}$/.test(String(s).trim())) { // Excel kun raqami
                return new Date(Date.UTC(1899, 11, 30) + Number(s) * 86400000);
            }
            return null;
        },
        months: function (from, to) {
            var a = U.parseDay(from), b = U.parseDay(to);
            if (!a || !b) return null;
            return (b - a) / 86400000 / 30.4375;
        },
        /** "1 250 000", "1,250,000", "65,5", "$ 45 000" → son. */
        num: function (v) {
            if (v === null || v === undefined) return null;
            if (typeof v === 'number') return isFinite(v) ? v : null;
            var s = String(v).replace(/[\s  ']/g, '').replace(/[^\d.,\-]/g, '');
            if (s === '' || s === '-') return null;
            var dot = s.lastIndexOf('.'), comma = s.lastIndexOf(',');
            if (dot >= 0 && comma >= 0) {
                s = dot > comma ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.');
            } else if (comma >= 0) {
                s = /^-?\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
            } else if (dot >= 0 && /^-?\d{1,3}(\.\d{3}){2,}$/.test(s)) {
                s = s.replace(/\./g, '');
            }
            var n = Number(s);
            return isFinite(n) ? n : null;
        },
        /** Sarlavha/so'z kaliti: kichik harf, tutuq belgisiz. */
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
        uid: function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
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
        districtName: function (id) { var d = districtById[id]; return d ? d.name_uz : '—'; },
        districtsOf: function (rid) { return REG.districts.filter(function (d) { return d.region_id === Number(rid); }); },
        isCity: function (id) { var d = districtById[id]; return !!d && / shahri$/.test(d.name_uz); },
        center: function (did) { var c = CENTERS[did]; return c ? { lat: c[0], lng: c[1], exact: false } : null; },
        /** Analog yoki obyekt nuqtasi: o'z koordinatasi, bo'lmasa tuman markazi. */
        point: function (a) {
            if (U.has(a.lat) && U.has(a.lng) && isFinite(a.lat) && isFinite(a.lng)) return { lat: Number(a.lat), lng: Number(a.lng), exact: true };
            return a.district_id ? Geo.center(a.district_id) : null;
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
            var hit = list.filter(function (d) {
                return [d.name_uz, d.name_oz, d.name_ru].some(function (n) { return U.fold(n) === f; });
            });
            if (hit.length > 1) {
                var pick = hit.filter(function (d) { return Geo.isCity(d.id) === city; });
                if (pick.length) hit = pick;
            }
            return hit.length ? hit[0].id : null;
        }
    };

    /* ------------------------------------------------------------------ */
    /* Ombor                                                               */
    /* ------------------------------------------------------------------ */

    var KEY = 'analog-bank-v1';
    var DEFAULT_SETTINGS = {
        usd_rate: null,          // joriy kurs (cbu.uz dan, yoki qo'lda)
        usd_rate_day: null,
        bargain: -5,             // taklif narxidan savdolashish, % (fair-valuejs bilan bir xil)
        size_b: 0.10,            // maydon bo'yicha "tormozlanish" darajasi: (S_a / S_o)^b
        min_n: 3,                // hudud indeksi uchun kamida nechta analog
        radius: 60,              // yaqin shaharlar radiusi, km
        max_analogs: 6,
        period: 12,              // qancha oylik analoglar olinadi
        outlier: 35,             // mediana atrofidan ±% — chetga chiqqan
        stale: 12,               // necha oydan keyin analog eskirgan hisoblanadi
        author: ''
    };

    var Store = AB.Store = {
        data: null,
        listeners: [],
        load: function () {
            var raw = null;
            try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (err) { raw = null; }
            Store.data = Object.assign({ version: 1, seq: 0, analogs: [], rates: {} }, raw || {});
            Store.data.settings = Object.assign({}, DEFAULT_SETTINGS, (raw && raw.settings) || {});
            return Store.data;
        },
        save: function () {
            try {
                localStorage.setItem(KEY, JSON.stringify(Store.data));
            } catch (err) {
                alert('Brauzer xotirasi to\'ldi yoki yopiq: ' + err.message + '\nSozlamalar → Zaxira nusxa orqali ma\'lumotni saqlab oling.');
            }
            Store.listeners.forEach(function (fn) { fn(); });
        },
        onChange: function (fn) { Store.listeners.push(fn); },
        settings: function () { return Store.data.settings; },
        setSettings: function (changes) { Object.assign(Store.data.settings, changes); Store.save(); },
        all: function () { return Store.data.analogs; },
        get: function (id) { id = Number(id); return Store.data.analogs.filter(function (a) { return a.id === id; })[0] || null; },
        clean: function (rec) {
            var n = U.num, s = function (v, max) { v = U.has(v) ? String(v).trim() : ''; return v ? v.slice(0, max || 250) : null; };
            var i = function (v) { v = n(v); return v === null ? null : Math.round(v); };
            var comms = Array.isArray(rec.communications) ? rec.communications.filter(function (c) {
                return AB.Enum.COMMS.some(function (x) { return x[0] === c; });
            }) : null;
            return {
                type: AB.Enum.TYPES.some(function (t) { return t[0] === rec.type; }) ? rec.type : 'flat',
                deal: rec.deal === 'sale' ? 'sale' : 'offer',
                region_id: n(rec.region_id), district_id: n(rec.district_id),
                address: s(rec.address), landmark: s(rec.landmark),
                lat: n(rec.lat), lng: n(rec.lng),
                price: n(rec.price), currency: rec.currency === 'UZS' ? 'UZS' : 'USD', usd_rate: n(rec.usd_rate),
                area: n(rec.area), land_area: n(rec.land_area),
                rooms: i(rec.rooms), floor: i(rec.floor), floors_total: i(rec.floors_total), year_built: i(rec.year_built),
                wall_material: s(rec.wall_material), condition: s(rec.condition),
                communications: comms && comms.length ? comms : null,
                source: s(rec.source, 100), url: s(rec.url, 2000),
                listed_at: rec.listed_at ? U.day(U.parseDay(rec.listed_at)) : null,
                title: s(rec.title), note: s(rec.note, 1000),
                status: rec.status === 'archived' ? 'archived' : 'active',
                author: s(rec.author, 100), demo: !!rec.demo
            };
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
            Store.data.analogs = Store.data.analogs.filter(function (a) { return ids.indexOf(a.id) < 0; });
            Store.save();
        },
        clearDemo: function () {
            Store.data.analogs = Store.data.analogs.filter(function (a) { return !a.demo; });
            Store.save();
        },
        exportJSON: function () {
            return JSON.stringify({ app: 'analog-bank', version: 1, exported_at: new Date().toISOString(), analogs: Store.data.analogs, settings: Store.data.settings, rates: Store.data.rates }, null, 1);
        },
        restoreJSON: function (obj, mode) {
            if (!obj || !Array.isArray(obj.analogs)) throw new Error('Fayl analoglar bazasining zaxira nusxasi emas.');
            if (mode === 'replace') { Store.data.analogs = []; Store.data.seq = 0; }
            var added = 0;
            obj.analogs.forEach(function (a) { Store.add(a, { noSave: true }); added++; });
            if (obj.rates) Object.assign(Store.data.rates, obj.rates);
            if (mode === 'replace' && obj.settings) Store.data.settings = Object.assign({}, DEFAULT_SETTINGS, obj.settings);
            Store.save();
            return added;
        }
    };

    /* ------------------------------------------------------------------ */
    /* Hisoblangan qiymatlar                                               */
    /* ------------------------------------------------------------------ */

    /** Analogning USD va so'mdagi narxi, 1 m² narxi — saqlanmaydi, har safar hisoblanadi. */
    AB.calc = function (a) {
        var rate = Number(a.usd_rate) > 0 ? Number(a.usd_rate) : (Number(Store.settings().usd_rate) > 0 ? Number(Store.settings().usd_rate) : null);
        var price = Number(a.price) > 0 ? Number(a.price) : null, area = Number(a.area) > 0 ? Number(a.area) : null;
        var usd = price === null ? null : (a.currency === 'USD' ? price : (rate ? price / rate : null));
        var uzs = price === null ? null : (a.currency === 'UZS' ? price : (rate ? price * rate : null));
        return {
            rate: rate, rate_estimated: !(Number(a.usd_rate) > 0),
            usd: usd, uzs: uzs,
            usd_m2: usd !== null && area ? usd / area : null,
            uzs_m2: uzs !== null && area ? uzs / area : null,
            usable: usd !== null && area !== null,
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
        /** Bugungi kurs — sozlamaga yoziladi (qo'lda kiritilgan bo'lsa ham yangilanadi). */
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
            var list = Object.keys(days).slice(0, 120), done = 0;
            var queue = list.slice();
            function worker() {
                var d = queue.shift();
                if (!d) return Promise.resolve();
                return AB.Rates.fetch(d).then(function () { done++; if (onProgress) onProgress(done, list.length); return worker(); });
            }
            return Promise.all([worker(), worker(), worker(), worker()]).then(function () {
                var filled = 0;
                need.forEach(function (a) {
                    var r = Store.data.rates[a.listed_at || U.today()];
                    if (r) { a.usd_rate = r; filled++; }
                });
                Store.save();
                return filled;
            });
        }
    };

    /* ------------------------------------------------------------------ */
    /* CSV                                                                  */
    /* ------------------------------------------------------------------ */

    /* CSV ustunlari: [kalit, sarlavha, sinonimlar...] */
    var COLUMNS = [
        ['type', 'tur', 'type', 'obyekt turi', 'тип'],
        ['deal', 'narx_turi', 'deal', 'bitim', 'holat'],
        ['region', 'viloyat', 'region', 'область', 'вилоят'],
        ['district', 'tuman_shahar', 'district', 'tuman', 'shahar', 'район', 'город', 'туман'],
        ['address', 'manzil', 'address', 'адрес'],
        ['landmark', 'moljal', 'mo\'ljal', 'ориентир'],
        ['lat', 'lat', 'kenglik', 'latitude'],
        ['lng', 'lng', 'uzunlik', 'longitude', 'lon'],
        ['price', 'narx', 'price', 'цена'],
        ['currency', 'valyuta', 'currency', 'валюта'],
        ['usd_rate', 'kurs', 'usd_rate', 'курс'],
        ['area', 'maydon_m2', 'maydon', 'area', 'площадь', 'umumiy maydon'],
        ['land_area', 'yer_m2', 'yer maydoni', 'land_area', 'участок'],
        ['rooms', 'xonalar', 'xona', 'rooms', 'комнат'],
        ['floor', 'qavat', 'floor', 'этаж'],
        ['floors_total', 'qavatlar', 'floors_total', 'этажность'],
        ['year_built', 'qurilgan_yil', 'year_built', 'год постройки'],
        ['wall_material', 'devor', 'wall_material', 'материал стен'],
        ['condition', 'tamir', 'ta\'mir', 'condition', 'ремонт', 'holati'],
        ['communications', 'kommunikatsiyalar', 'communications', 'коммуникации'],
        ['source', 'manba', 'source', 'источник'],
        ['url', 'havola', 'url', 'link', 'ссылка'],
        ['listed_at', 'sana', 'listed_at', 'date', 'дата'],
        ['title', 'nomi', 'title', 'название'],
        ['note', 'izoh', 'note', 'примечание'],
        ['author', 'kiritgan', 'author', 'baholovchi']
    ];
    var SYN = {
        type: {
            flat: ['kvartira', 'flat', 'квартира', 'xonadon', 'хонадон', 'apartment'],
            house: ['hovli', 'hovli uy', 'uy', 'house', 'дом', 'частный дом', 'ҳовли', 'коттедж', 'hovli-joy'],
            commercial: ['noturar', 'ofis', 'savdo', 'dokon', 'commercial', 'нежилое', 'офис', 'магазин', 'нотурар'],
            warehouse: ['ombor', 'sklad', 'склад', 'ishlab chiqarish', 'производство', 'warehouse', 'цех'],
            land: ['yer', 'yer uchastkasi', 'участок', 'земля', 'land', 'ер']
        },
        deal: { sale: ['bitim', 'sotilgan', 'sale', 'сделка', 'продано', 'битим'], offer: ['taklif', 'elon', 'offer', 'предложение', 'объявление', 'таклиф'] },
        currency: { USD: ['usd', '$', 'dollar', 'доллар', 'уе', 'ye', 'у е', 'y e'], UZS: ['uzs', 'som', 'sum', 'сум', 'сўм', 'so m'] },
        communications: {
            electricity: ['elektr', 'svet', 'свет', 'электричество', 'электр'], gas: ['gaz', 'газ'], water: ['suv', 'вода', 'сув'],
            sewerage: ['kanalizatsiya', 'канализация', 'канализ'], heating: ['isitish', 'otoplenie', 'отопление', 'иситиш'], hot_water: ['issiq suv', 'горячая вода']
        }
    };
    function synonym(group, text) {
        var f = U.key(text);
        if (!f) return null;
        var map = SYN[group], keys = Object.keys(map);
        for (var i = 0; i < keys.length; i++) {
            if (keys[i].toLowerCase() === f) return keys[i];
            if (map[keys[i]].some(function (w) { var g = U.key(w); return g === f || (g.length > 2 && f.indexOf(g) === 0); })) return keys[i];
        }
        return null;
    }
    function condition(text) {
        var t = String(text || '').replace(/[‘’ʻʼ`]/g, "'").toLowerCase();
        if (!t.trim()) return null;
        var hit = AB.Enum.CONDITIONS.filter(function (c) { return c.toLowerCase() === t.trim(); })[0];
        if (hit) return hit;
        if (/avariya|аварий/.test(t)) return 'Avariya holatda';
        if (/juda\s*yaxshi|a'lo|отличн|evro|euro|евро|dizayn|дизайн/.test(t)) return 'Juda yaxshi';
        if (/qoniqarsiz|ta'mir\s*talab|требует|qora\s*suvoq|черн|без\s*ремонт/.test(t)) return 'Qoniqarsiz';
        if (/qoniqarli|o'rtacha|средн|удовлет|kosmetik|космет/.test(t)) return 'Qoniqarli';
        if (/yaxshi|хорош|ta'mirlangan|с\s*ремонт/.test(t)) return 'Yaxshi';
        return String(text).trim();
    }

    var CSV = AB.CSV = {
        COLUMNS: COLUMNS,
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
        /** Jadval qatorlarini analog yozuvlariga aylantiradi: { rows: [{ rec, errors, warnings, line }], unknown: [...] } */
        toRecords: function (table, defaults) {
            if (!table.length) return { rows: [], unknown: [], mapped: [] };
            var head = table[0].map(function (h) { return U.key(h); });
            var map = {}, unknown = [], mapped = [];
            head.forEach(function (h, i) {
                var col = COLUMNS.filter(function (c) { return c.slice(1).some(function (n) { return U.key(n) === h; }); })[0];
                if (col && !(col[0] in map)) { map[col[0]] = i; mapped.push(col[1]); } else if (h) unknown.push(table[0][i]);
            });
            var out = [];
            table.slice(1).forEach(function (cells, k) {
                if (String(cells[0] || '').trim().charAt(0) === '#') return; // namuna qatorlari
                var v = function (key) { return key in map ? String(cells[map[key]] === undefined ? '' : cells[map[key]]).trim() : ''; };
                var errors = [], warnings = [];
                var region = Geo.matchRegion(v('region')) || (defaults && defaults.region_id) || null;
                // Tuman boshqa viloyatda topilsa ("Toshkent" + "Chilonzor") — viloyat tumanga qarab tuzatiladi.
                var district = Geo.matchDistrict(v('district'), region) || Geo.matchDistrict(v('district'), null);
                if (district) region = Geo.district(district).region_id;
                if (!region) errors.push('viloyat topilmadi: "' + v('region') + '"');
                if (v('district') && !district) warnings.push('tuman/shahar topilmadi: "' + v('district') + '"');
                if (!v('district')) warnings.push('tuman/shahar yo\'q');
                var type = synonym('type', v('type')) || (defaults && defaults.type) || null;
                if (!type) errors.push('turi noma\'lum: "' + v('type') + '"');
                var price = U.num(v('price')), area = U.num(v('area'));
                if (!(price > 0)) errors.push('narx yo\'q');
                if (!(area > 0)) errors.push('maydon yo\'q');
                var currency = synonym('currency', v('currency')) || (price > 0 && price < 5000000 ? 'USD' : 'UZS');
                if (!v('currency')) warnings.push('valyuta taxmin qilindi: ' + currency);
                var day = v('listed_at') ? U.parseDay(v('listed_at')) : null;
                if (v('listed_at') && !day) warnings.push('sana o\'qilmadi: "' + v('listed_at') + '"');
                if (!day) warnings.push('sana yo\'q — bugungi kun olinmaydi, bo\'sh qoladi');
                var comms = v('communications') ? v('communications').split(/[,;\/|]+/).map(function (x) { return synonym('communications', x); }).filter(Boolean) : null;
                out.push({
                    line: k + 2, errors: errors, warnings: warnings,
                    rec: {
                        type: type, deal: synonym('deal', v('deal')) || (/notar|bitim|сделк/i.test(v('source')) ? 'sale' : 'offer'), region_id: region, district_id: district,
                        address: v('address'), landmark: v('landmark'), lat: U.num(v('lat')), lng: U.num(v('lng')),
                        price: price, currency: currency, usd_rate: U.num(v('usd_rate')), area: area, land_area: U.num(v('land_area')),
                        rooms: U.num(v('rooms')), floor: U.num(v('floor')), floors_total: U.num(v('floors_total')), year_built: U.num(v('year_built')),
                        wall_material: v('wall_material'), condition: condition(v('condition')), communications: comms,
                        source: v('source') || (v('url') ? (function () { try { return new URL(v('url')).hostname.replace(/^www\./, ''); } catch (e) { return null; } })() : null),
                        url: v('url'), listed_at: day ? U.day(day) : null, title: v('title'), note: v('note'),
                        author: v('author') || (defaults && defaults.author) || null
                    }
                });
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
        exportAnalogs: function (list) {
            var header = ['id'].concat(COLUMNS.map(function (c) { return c[1]; })).concat(['narx_usd', 'usd_m2', 'narx_som', 'som_m2']);
            var rows = list.map(function (a) {
                var c = AB.calc(a);
                return [a.id, AB.Enum.label(AB.Enum.TYPES, a.type), a.deal === 'sale' ? 'bitim' : 'taklif', Geo.regionName(a.region_id),
                    a.district_id ? Geo.districtName(a.district_id) : '', a.address, a.landmark, a.lat, a.lng, a.price, a.currency, a.usd_rate,
                    a.area, a.land_area, a.rooms, a.floor, a.floors_total, a.year_built, a.wall_material, a.condition,
                    (a.communications || []).map(function (k) { return AB.Enum.label(AB.Enum.COMMS, k); }).join(', '),
                    a.source, a.url, a.listed_at, a.title, a.note, a.author,
                    c.usd !== null ? Math.round(c.usd) : '', c.usd_m2 !== null ? c.usd_m2.toFixed(2) : '',
                    c.uzs !== null ? Math.round(c.uzs) : '', c.uzs_m2 !== null ? Math.round(c.uzs_m2) : ''];
            });
            return CSV.build(header, rows);
        },
        template: function () {
            var header = COLUMNS.map(function (c) { return c[1]; });
            var ex1 = ['#kvartira', 'taklif', 'Samarqand viloyati', 'Samarqand shahri', 'Gagarin ko\'chasi 12', 'Registon yaqinida', '', '', '62 000', 'USD', '',
                '68,5', '', '3', '4', '9', '2015', 'Pishgan g\'isht', 'Yaxshi', 'elektr, gaz, suv, kanalizatsiya', 'olx.uz', 'https://www.olx.uz/d/obyavlenie/...', '15.11.2026', '3 xonali kvartira', 'NAMUNA — # bilan boshlangan qator o\'qilmaydi', ''];
            var ex2 = ['#hovli', 'bitim', 'Toshkent viloyati', 'Chirchiq shahri', '', 'Bozor yonida', '41.47', '69.58', '780 000 000', 'so\'m', '12 050',
                '140', '600', '5', '', '1', '1998', 'Paxsa', 'Qoniqarli', 'elektr, gaz, suv', 'Notarial bitim', '', '2026-10-02', '', 'NAMUNA', ''];
            return CSV.build(header, [ex1, ex2]);
        }
    };

    AB.download = function (name, text, type) {
        var blob = new Blob([text], { type: type || 'text/csv;charset=utf-8' });
        var url = URL.createObjectURL(blob), link = document.createElement('a');
        link.href = url; link.download = name;
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    };
})();
