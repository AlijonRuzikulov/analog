/*
 * Analoglar bazasi — umumiy yadro: yordamchilar, hududlar, ombor (umumiy server bazasi + brauzerdagi nusxasi),
 * Markaziy bank kursi, CSV/JSON import-eksport. Ikkala sayt (ko'chmas mulk va texnika) shu fayldan foydalanadi;
 * saytga xos maydonlar, toifalar va hisob — domen faylida (js/domain-*.js, AB.D).
 * Server (worker/index.js) ham shu faylni ishlatadi (AB.Store.clean), shuning uchun yuklanishda brauzer API lariga tegmaydi.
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

    function readJSON(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (err) { return null; } }
    function writeJSON(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
    function chunks(list, n) { var out = []; for (var i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out; }
    /** Bo'laklar ketma-ket yuboriladi (biri tugagach keyingisi); natijalar bitta ro'yxatga. */
    function series(parts, fn) {
        var out = [];
        return parts.reduce(function (p, part) { return p.then(function () { return fn(part).then(function (r) { out = out.concat(r || []); }); }); }, Promise.resolve())
            .then(function () { return out; });
    }
    /** Bir yozuvni ikki marta yuklamaslik uchun belgisi: qo'shilgan vaqti, toifa, narx, viloyat. */
    function fingerprint(a) { return [a.created_at || '', a.category, Number(a.price) || 0, a.region_id || ''].join('|'); }

    /* ------------------------------------------------------------------ */
    /* Umumiy baza (Cloudflare Worker, /api) bilan aloqa                    */
    /* ------------------------------------------------------------------ */

    var Api = AB.Api = {
        base: '/api',
        /** Yozish kaliti — shu brauzerda bir marta kiritiladi (Sozlamalar → Umumiy baza), ikkala bo'limga umumiy. */
        key: function () { try { return localStorage.getItem('qiyos-key') || ''; } catch (err) { return ''; } },
        setKey: function (k) { try { if (k) localStorage.setItem('qiyos-key', k); else localStorage.removeItem('qiyos-key'); } catch (err) { /* xotira yopiq */ } },
        /** So'rov → JSON. Xato bo'lsa Error: xabari foydalanuvchiga ko'rsatiladigan matn, status — HTTP kodi. */
        call: function (method, path, body) {
            var headers = {}, k = Api.key(), payload;
            if (k) headers['X-Qiyos-Key'] = k;
            if (body instanceof Blob) { payload = body; headers['Content-Type'] = body.type; }
            else if (body !== undefined) { payload = JSON.stringify(body); headers['Content-Type'] = 'application/json'; }
            return fetch(Api.base + path, { method: method, headers: headers, body: payload, cache: 'no-store' }).then(function (r) {
                return r.json().then(null, function () { return {}; }).then(function (j) {
                    if (r.ok) return j;
                    var e = new Error(j.error || ('Server xatosi (HTTP ' + r.status + ')'));
                    e.status = r.status;
                    throw e;
                });
            }, function () { throw new Error('Server bilan aloqa yo\'q — internetni tekshiring.'); });
        }
    };

    /*
     * Yozuvlar umumiy bazada (server). Brauzerda — ularning nusxasi (internet yo'qda ham ko'rinadi) va shu
     * foydalanuvchining sozlamalari. load/all/get/save sinxron, yozish (add/update/remove) — Promise.
     */
    var Store = AB.Store = {
        data: null,
        listeners: [],
        online: null, // oxirgi sinxronlash: true — server javob berdi, false — javob yo'q, null — hali so'ralmagan
        site: function () { return (AB.D && AB.D.id) || 'realestate'; },
        key: function () { return 'qiyos-cache-' + Store.site(); },
        settingsKey: function () { return 'qiyos-settings-' + Store.site(); },
        /** Umumiy bazagacha yozuvlar faqat shu brauzerda, shu kalitda turardi (Sozlamalar → "Serverga yuklash"). */
        legacyKey: function () { return (AB.D && AB.D.storageKey) || 'analog-bank-v1'; },
        load: function () {
            var cache = readJSON(Store.key()) || {}, legacy = readJSON(Store.legacyKey());
            Store.data = {
                analogs: Array.isArray(cache.analogs) ? cache.analogs : [],
                rev: cache.rev || 0,
                synced_at: cache.synced_at || null,
                rates: Object.assign({}, legacy && legacy.rates, cache.rates),
                settings: Object.assign(defaults(), readJSON(Store.settingsKey()) || (legacy && legacy.settings) || {})
            };
            return Store.data;
        },
        /** Nusxa va sozlamalarni brauzerga yozadi (serverga emas). */
        save: function () {
            var d = Store.data;
            try {
                writeJSON(Store.key(), { analogs: d.analogs, rev: d.rev, synced_at: d.synced_at, rates: d.rates });
                writeJSON(Store.settingsKey(), d.settings);
            } catch (err) { if (window.console) console.warn('Brauzer nusxasi saqlanmadi: ' + err.message); } // asosiysi serverda
            Store.listeners.forEach(function (fn) { fn(); });
        },
        onChange: function (fn) { Store.listeners.push(fn); },
        /** Serverdan kelganlarni nusxaga qo'shadi/almashtiradi, o'chirilganlarini olib tashlaydi. */
        merge: function (rows, gone) {
            var list = Store.data.analogs, at = {};
            list.forEach(function (a, i) { at[a.id] = i; });
            (rows || []).forEach(function (r) { if (at[r.id] !== undefined) list[at[r.id]] = r; else { at[r.id] = list.length; list.push(r); } });
            if (gone && gone.length) Store.data.analogs = list.filter(function (a) { return gone.indexOf(a.id) < 0; });
        },
        /** Serverdan oxirgi sinxronlashdan beri o'zgarganlarni oladi → o'zgarishlar soni. */
        sync: function () {
            if (Store.pending) return Store.pending;
            var n = 0;
            function page(since) {
                return Api.call('GET', '/' + Store.site() + '/records?since=' + since).then(function (res) {
                    if (res.reset) { Store.data.analogs = []; Store.data.rev = 0; n++; return page(0); } // baza almashgan
                    Store.merge(res.records, res.deleted);
                    n += res.records.length + res.deleted.length;
                    Store.data.rev = res.rev;
                    return res.more ? page(res.rev) : null;
                });
            }
            Store.pending = page(Store.data.rev || 0).then(function () {
                Store.pending = null; Store.online = true;
                Store.data.synced_at = new Date().toISOString();
                Store.save();
                return n;
            }, function (err) { Store.pending = null; Store.online = false; throw err; });
            return Store.pending;
        },
        /** Bazada hali yo'qlari (zaxira/eski yozuvlarni qayta yuklamaslik uchun). */
        fresh: function (recs) {
            var seen = {};
            Store.data.analogs.forEach(function (a) { seen[fingerprint(a)] = true; });
            return recs.filter(function (r) {
                if (!r.created_at) return true;
                var f = fingerprint(Object.assign(Store.clean(r), { created_at: r.created_at }));
                if (seen[f]) return false;
                seen[f] = true;
                return true;
            });
        },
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
        /** Yozuvlarni serverga qo'shadi (raqamini server beradi), 50 tadan. opts.progress(done, total). → qo'shilganlar */
        addMany: function (recs, opts) {
            opts = opts || {};
            var done = 0;
            return series(chunks(recs, 50), function (part) {
                return Api.call('POST', '/' + Store.site() + '/records', { records: part }).then(function (res) {
                    Store.merge(res.records);
                    Store.save();
                    done += part.length;
                    if (opts.progress) opts.progress(done, recs.length);
                    return res.records;
                });
            });
        },
        add: function (rec) { return Store.addMany([rec]).then(function (rows) { return rows[0]; }); },
        /** Faqat berilgan maydonlar o'zgaradi (boshqa kishi bir vaqtda o'zgartirgan maydonlar saqlanib qoladi). */
        update: function (id, changes) {
            return Api.call('PATCH', '/' + Store.site() + '/records/' + Number(id), { changes: changes }).then(function (res) {
                Store.merge([res.record]);
                Store.save();
                return res.record;
            });
        },
        /** items: [{ id, changes }] */
        updateMany: function (items) {
            return series(chunks(items, 100), function (part) {
                return Api.call('PATCH', '/' + Store.site() + '/records', { items: part }).then(function (res) {
                    Store.merge(res.records, res.missing);
                    Store.save();
                    return res.records;
                });
            });
        },
        /** O'chirish (rasmlari ham serverdan o'chadi). */
        remove: function (ids) {
            ids = [].concat(ids).map(Number);
            return series(chunks(ids, 100), function (part) {
                return Api.call('DELETE', '/' + Store.site() + '/records?ids=' + part.join(',')).then(function (res) {
                    Store.merge([], part);
                    Store.save();
                    return res.deleted;
                });
            });
        },
        exportJSON: function (withPhotos) {
            var base = { app: 'analog-bank', site: AB.D ? AB.D.id : null, version: 2, exported_at: new Date().toISOString(), analogs: Store.data.analogs, settings: Store.data.settings, rates: Store.data.rates };
            if (!withPhotos || !AB.Photos) return Promise.resolve(JSON.stringify(base));
            var ids = [];
            Store.data.analogs.forEach(function (a) { (a.photos || []).forEach(function (p) { ids.push(p); }); });
            return AB.Photos.many(ids).then(function (map) { base.photos = map; return JSON.stringify(base); });
        },
        /** Zaxira fayldagi yozuvlar (rasmlari bilan) serverga qo'shiladi; bazada borlari takrorlanmaydi. → { added, skipped } */
        restoreJSON: function (obj, progress) {
            if (!obj || !Array.isArray(obj.analogs)) return Promise.reject(new Error('Fayl bu bazaning zaxira nusxasi emas.'));
            if (obj.site && AB.D && obj.site !== AB.D.id) return Promise.reject(new Error('Bu zaxira boshqa bo\'limniki (' + obj.site + ').'));
            var recs = obj.analogs.filter(function (a) { return !a.demo; }).map(function (a) { return AB.D && AB.D.migrate && obj.version !== 2 ? AB.D.migrate(a) : a; });
            if (obj.rates) Object.assign(Store.data.rates, obj.rates);
            return Store.sync().then(function () {
                var todo = Store.fresh(recs), photos = {};
                todo.forEach(function (a) { (a.photos || []).forEach(function (p) { if (obj.photos && obj.photos[p]) photos[p] = obj.photos[p]; }); });
                return (AB.Photos ? AB.Photos.pushMany(photos) : Promise.resolve())
                    .then(function () { return Store.addMany(todo, { progress: progress }); })
                    .then(function (rows) { return { added: rows.length, skipped: recs.length - todo.length }; });
            });
        },
        /** Umumiy bazagacha shu brauzerda kiritilgan va hali serverga yuklanmagan yozuvlar. */
        local: function () {
            var raw = readJSON(Store.legacyKey());
            return raw && Array.isArray(raw.analogs) ? raw.analogs.filter(function (a) { return !a.demo && !a.uploaded_at; }) : [];
        },
        /** Shu brauzerdagi eski yozuvlarni (rasmlari bilan) serverga yuklaydi, 25 tadan; yuklanganlari belgilanadi. → { added, total } */
        uploadLocal: function (progress) {
            var raw = readJSON(Store.legacyKey()) || { analogs: [] }, done = 0;
            var todo = raw.analogs.filter(function (a) { return !a.demo && !a.uploaded_at; });
            var migrate = function (a) { return AB.D && AB.D.migrate && raw.version !== 2 ? AB.D.migrate(a) : a; };
            return Store.sync().then(function () {
                return series(chunks(todo, 25), function (part) {
                    var fresh = Store.fresh(part.map(migrate)), photos = [];
                    fresh.forEach(function (a) { (a.photos || []).forEach(function (p) { photos.push(p); }); });
                    return (AB.Photos ? AB.Photos.pushLocal(photos) : Promise.resolve())
                        .then(function () { return fresh.length ? Store.addMany(fresh) : []; })
                        .then(function (rows) {
                            var at = new Date().toISOString();
                            part.forEach(function (a) { a.uploaded_at = at; });
                            try { writeJSON(Store.legacyKey(), raw); } catch (err) { /* qayta urinishda baribir takrorlanmaydi */ }
                            done += part.length;
                            if (progress) progress(done, todo.length);
                            return rows;
                        });
                });
            }).then(function (rows) { return { added: rows.length, total: todo.length }; });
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
            var ctl = window.AbortController ? new AbortController() : null, timer = ctl && setTimeout(function () { ctl.abort(); }, 8000);
            return fetch('https://cbu.uz/uz/arkhiv-kursov-valyut/json/USD/' + day + '/', { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
                .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
                .then(function (list) {
                    var row = (list || []).filter(function (x) { return x.Ccy === 'USD'; })[0];
                    var rate = row ? Number(row.Rate) : null;
                    if (rate > 0) Store.data.rates[day] = rate;
                    return rate > 0 ? rate : null;
                })
                .catch(function () { return null; })
                .then(function (rate) { clearTimeout(timer); return rate; });
        },
        refresh: function () {
            return AB.Rates.fetch(U.today()).then(function (rate) {
                if (rate) { Store.data.settings.usd_rate = rate; Store.data.settings.usd_rate_day = U.today(); Store.save(); }
                return rate;
            });
        },
        /** Kursi yo'q yozuvlarga e'lon sanasidagi kursni yozadi (bir vaqtda 4 tadan) → kurs yozilganlar. Serverga yubormaydi. */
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
                var filled = [];
                need.forEach(function (a) { var r = Store.data.rates[a.listed_at || U.today()]; if (r) { a.usd_rate = r; filled.push(a); } });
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
