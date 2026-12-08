/*
 * Hisob-kitob: statistika, hududlar narx indeksi (joylashuv koeffitsienti),
 * bozor indeksi (% oyiga) va qiyosiy yondashuv uchun yaqin analoglarni tanlash.
 */
(function () {
    'use strict';
    var AB = window.AB, U = AB.U, Geo = AB.Geo;

    /* ------------------------------------------------------------------ */
    /* Statistika                                                          */
    /* ------------------------------------------------------------------ */

    var S = AB.Stats = {
        sorted: function (a) { return a.filter(function (x) { return x !== null && isFinite(x); }).sort(function (x, y) { return x - y; }); },
        quantile: function (arr, q) {
            var a = S.sorted(arr);
            if (!a.length) return null;
            var pos = (a.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
            return a[lo] + (a[hi] - a[lo]) * (pos - lo);
        },
        median: function (arr) { return S.quantile(arr, 0.5); },
        mean: function (arr) { var a = S.sorted(arr); return a.length ? a.reduce(function (s, v) { return s + v; }, 0) / a.length : null; },
        cv: function (arr) {
            var a = S.sorted(arr), m = S.mean(a);
            if (a.length < 2 || !m) return null;
            var v = a.reduce(function (s, x) { return s + Math.pow(x - m, 2); }, 0) / (a.length - 1);
            return Math.sqrt(v) / m * 100;
        },
        /** Oylar bo'yicha mediana: [{ month: '2026-03', median, n }] */
        monthly: function (rows) {
            var by = {};
            rows.forEach(function (r) {
                if (!r.listed_at || r.$.usd_m2 === null) return;
                var m = r.listed_at.slice(0, 7);
                (by[m] = by[m] || []).push(r.$.usd_m2);
            });
            return Object.keys(by).sort().map(function (m) { return { month: m, median: S.median(by[m]), n: by[m].length }; });
        },
        /**
         * Bozor indeksi, % oyiga: ln(narx/m²) ning vaqt bo'yicha regressiyasi.
         * Hududlar aralashmasi ta'sirini kamaytirish uchun har bir narx o'z tumani medianasiga bo'linadi.
         */
        marketIndex: function (rows) {
            var byD = {};
            rows.forEach(function (r) { if (r.$.usd_m2 && r.listed_at) (byD[r.district_id || ('r' + r.region_id)] = byD[r.district_id || ('r' + r.region_id)] || []).push(r.$.usd_m2); });
            var med = {};
            Object.keys(byD).forEach(function (k) { if (byD[k].length >= 2) med[k] = S.median(byD[k]); });
            var pts = [];
            rows.forEach(function (r) {
                var k = r.district_id || ('r' + r.region_id);
                if (!r.$.usd_m2 || !r.listed_at || !med[k]) return;
                var t = U.months('2000-01-01', r.listed_at);
                pts.push([t, Math.log(r.$.usd_m2 / med[k])]);
            });
            if (pts.length < 12) return null;
            var tMin = Math.min.apply(null, pts.map(function (p) { return p[0]; })), tMax = Math.max.apply(null, pts.map(function (p) { return p[0]; }));
            if (tMax - tMin < 3) return null; // 3 oydan qisqa davr — ishonchsiz
            var mx = S.mean(pts.map(function (p) { return p[0]; })), my = S.mean(pts.map(function (p) { return p[1]; }));
            var num = 0, den = 0;
            pts.forEach(function (p) { num += (p[0] - mx) * (p[1] - my); den += Math.pow(p[0] - mx, 2); });
            if (!den) return null;
            return { percent: (Math.exp(num / den) - 1) * 100, n: pts.length, months: tMax - tMin };
        }
    };

    /* ------------------------------------------------------------------ */
    /* Tayyorlash va filtr                                                 */
    /* ------------------------------------------------------------------ */

    /** Har bir yozuvga hisoblangan qiymatlarni ($) qo'shadi. */
    AB.prepared = function (list) {
        return (list || AB.Store.all()).map(function (a) { return Object.assign({ $: AB.calc(a) }, a); });
    };

    AB.filter = function (rows, f) {
        f = f || {};
        var since = f.months ? U.day(new Date(Date.now() - f.months * 30.4375 * 86400000)) : null;
        return rows.filter(function (r) {
            if (!f.archived && r.status === 'archived') return false;
            if (f.type && r.type !== f.type) return false;
            if (f.deal && r.deal !== f.deal) return false;
            if (f.region_id && r.region_id !== Number(f.region_id)) return false;
            if (f.district_id && r.district_id !== Number(f.district_id)) return false;
            if (since && (!r.listed_at || r.listed_at < since)) return false;
            if (f.q) {
                var hay = [r.title, r.address, r.landmark, r.note, r.source, r.url, Geo.regionName(r.region_id), r.district_id ? Geo.districtName(r.district_id) : '', r.author, '#' + r.id].join(' ').toLowerCase();
                if (hay.indexOf(String(f.q).toLowerCase()) < 0) return false;
            }
            return true;
        });
    };

    /* ------------------------------------------------------------------ */
    /* Hududlar narx indeksi                                                */
    /* ------------------------------------------------------------------ */

    /**
     * Bir turdagi analoglar bo'yicha tuman/shahar va viloyat medianalari.
     * Joylashuv koeffitsienti: k = L(obyekt hududi) / L(analog hududi).
     */
    var Index = AB.LocIndex = {
        build: function (rows, minN) {
            minN = minN || 3;
            var d = {}, r = {}, all = [];
            rows.forEach(function (x) {
                if (x.$.usd_m2 === null) return;
                all.push(x.$.usd_m2);
                if (x.district_id) (d[x.district_id] = d[x.district_id] || []).push(x.$.usd_m2);
                if (x.region_id) (r[x.region_id] = r[x.region_id] || []).push(x.$.usd_m2);
            });
            var pack = function (obj) {
                var out = {};
                Object.keys(obj).forEach(function (k) { out[k] = { n: obj[k].length, median: S.median(obj[k]), q1: S.quantile(obj[k], 0.25), q3: S.quantile(obj[k], 0.75) }; });
                return out;
            };
            return { minN: minN, district: pack(d), region: pack(r), all: { n: all.length, median: S.median(all) } };
        },
        /** Hudud darajasi: avval tuman, ma'lumot kam bo'lsa viloyat. */
        level: function (idx, districtId, regionId) {
            var dd = districtId ? idx.district[districtId] : null;
            if (dd && dd.n >= idx.minN) return { value: dd.median, n: dd.n, level: 'district', id: Number(districtId) };
            var rr = regionId ? idx.region[regionId] : null;
            if (rr && rr.n >= idx.minN) return { value: rr.median, n: rr.n, level: 'region', id: Number(regionId) };
            return null;
        }
    };

    /* ------------------------------------------------------------------ */
    /* Qiyosiy yondashuv: yaqin analoglarni tanlash                        */
    /* ------------------------------------------------------------------ */

    var WEAR = AB.Enum.WEAR;
    function wear(text) { return text && WEAR[text] !== undefined ? WEAR[text] : null; }

    AB.Compare = {
        /**
         * subject: { type, region_id, district_id, lat, lng, area, rooms, floor, floors_total, condition, communications, date }
         * opts:    { radius, months, deal, bargain, size_b, index, max, min_n, manualK: { id: k }, chosen: [id] | null, farOk }
         */
        run: function (subject, opts) {
            var st = AB.Store.settings();
            opts = Object.assign({ radius: st.radius, months: st.period, bargain: st.bargain, size_b: st.size_b, max: st.max_analogs, min_n: st.min_n, manualK: {}, chosen: null }, opts || {});
            var date = subject.date || U.today();
            var all = AB.filter(AB.prepared(), { type: subject.type });
            var idx = Index.build(AB.filter(all, { months: Math.max(opts.months, 12) }), opts.min_n);
            var home = Index.level(idx, subject.district_id, subject.region_id);
            var sp = Geo.point(subject);
            var sWear = wear(subject.condition), sComms = subject.communications || [];
            var since = U.day(new Date(Date.now() - opts.months * 30.4375 * 86400000));
            var area = Number(subject.area) > 0 ? Number(subject.area) : null;

            var cands = all.filter(function (r) {
                if (!r.$.usable) return false;
                if (opts.deal && r.deal !== opts.deal) return false;
                if (r.listed_at && r.listed_at < since) return false;
                return true;
            }).map(function (r) {
                var km = Geo.km(sp, r.$.point);
                var tier = r.district_id && r.district_id === Number(subject.district_id) ? 0
                    : (km !== null && km <= opts.radius ? (r.region_id === Number(subject.region_id) ? 1 : 2) : 3);
                // O'xshashlik: maydon, xonalar, holat, masofa, e'lon yoshi — 0..100.
                var age = r.listed_at ? Math.max(0, U.months(r.listed_at, date)) : 12;
                var d = 0;
                if (area) d += 1.2 * Math.abs(Math.log(Number(r.area) / area));
                if (subject.rooms && r.rooms) d += 0.12 * Math.abs(subject.rooms - r.rooms);
                if (sWear !== null && wear(r.condition) !== null) d += Math.abs(sWear - wear(r.condition)) / 50;
                if (km !== null) d += 0.35 * Math.min(km, 300) / Math.max(10, opts.radius);
                d += 0.15 * age / 12;
                // Bozor darajasi boshqa hudud (masalan, Parkent uchun Toshkent shahri): masofa yaqin bo'lsa ham
                // katta joylashuv tuzatishi kerak bo'ladi — shuning uchun pastroq o'ringa tushadi.
                var loc = AB.Compare.locK(r, tier, idx, home, opts.manualK);
                if (loc.k > 0) d += 1.0 * Math.abs(Math.log(loc.k));
                if (subject.type === 'flat' && subject.floor && r.floor) {
                    var cls = function (f, t) { return f <= 1 ? 'first' : (t && f >= t ? 'last' : 'mid'); };
                    if (cls(subject.floor, subject.floors_total) !== cls(r.floor, r.floors_total)) d += 0.1;
                }
                return { row: r, km: km, tier: tier, score: Math.round(100 * Math.exp(-d)), age: age, loc: loc };
            }).filter(function (c) { return opts.farOk || c.tier < 3; });

            // Avval o'z tumani (tier 0), keyin radius ichidagilar o'xshashlik bo'yicha.
            cands.sort(function (a, b) {
                var ta = a.tier === 0 ? 0 : 1, tb = b.tier === 0 ? 0 : 1;
                return ta !== tb ? ta - tb : b.score - a.score;
            });

            var chosen = opts.chosen ? cands.filter(function (c) { return opts.chosen.indexOf(c.row.id) >= 0; }) : cands.slice(0, opts.max);
            var rows = chosen.map(function (c) { return AB.Compare.adjust(c, subject, opts, idx, home, sWear, sComms, area, date); });

            var w = rows.map(function (r) { return 1 / (1 + r.gross / 100); });
            var wSum = w.reduce(function (s, v) { return s + v; }, 0);
            rows.forEach(function (r, i) { r.weight = wSum ? w[i] / wSum : 0; });
            var m2 = rows.length ? rows.reduce(function (s, r) { return s + r.adjusted * r.weight; }, 0) : null;
            var adj = rows.map(function (r) { return r.adjusted; });
            var rate = Number(st.usd_rate) > 0 ? Number(st.usd_rate) : null;
            var warnings = [];
            if (rows.length < 3) warnings.push('Kamida 3 ta analog kerak (hozir ' + rows.length + ' ta).');
            var cv = S.cv(adj);
            if (cv !== null && cv > 20) warnings.push('Tuzatilgan narxlar tarqoqligi yuqori: variatsiya ' + cv.toFixed(1) + ' % (20 % dan oshmasligi tavsiya etiladi).');
            if (!home) warnings.push('Obyekt hududi bo\'yicha bazada ' + opts.min_n + ' tadan kam analog bor — boshqa shaharlardan olinganlar uchun joylashuv koeffitsientini qo\'lda tekshiring.');
            rows.forEach(function (r) {
                if (Math.abs(r.gross) > 40) warnings.push('#' + r.row.id + ': umumiy tuzatish ' + r.gross.toFixed(0) + ' % — analog juda farq qiladi.');
                if (!r.row.listed_at) warnings.push('#' + r.row.id + ': e\'lon/bitim sanasi yo\'q — bozor sharoiti tuzatilmadi.');
            });

            return {
                candidates: cands, rows: rows, index: idx, home: home, subject: subject, opts: opts,
                usd_m2: m2, value_usd: m2 !== null && area ? m2 * area : null,
                value_uzs: m2 !== null && area && rate ? m2 * area * rate : null, rate: rate,
                min: adj.length ? Math.min.apply(null, adj) : null, max: adj.length ? Math.max.apply(null, adj) : null,
                cv: cv, warnings: warnings
            };
        },

        /** Joylashuv koeffitsienti: qo'lda kiritilgan, shu hudud (1) yoki hududlar medianasi nisbati. */
        locK: function (r, tier, idx, home, manualK) {
            if (manualK && U.has(manualK[r.id])) return { k: Number(manualK[r.id]), note: 'qo\'lda', auto: false };
            if (tier === 0) return { k: 1, note: 'shu hudud', auto: true };
            var there = Index.level(idx, r.district_id, r.region_id);
            if (home && there && there.value > 0) {
                // Ikkalasi ham bir xil viloyat medianasiga tushsa — farqni o'lchab bo'lmaydi (k = 1).
                if (home.level === 'region' && there.level === 'region' && home.id === there.id) {
                    return { k: 1, note: 'bir viloyat; tumanlar bo\'yicha ma\'lumot kam', auto: true };
                }
                var name = function (l) { return l.level === 'district' ? 'tuman' : 'viloyat'; };
                return { k: home.value / there.value, auto: true, note: name(home) + ' ' + Math.round(home.value) + ' / ' + name(there) + ' ' + Math.round(there.value) + ' $/m²' };
            }
            return { k: 1, note: 'indeks uchun ma\'lumot yetarli emas', auto: true };
        },

        /** Bitta analog uchun tuzatishlar (ketma-ket, ko'paytma usulida — fair-valuejs kabi). */
        adjust: function (c, subject, opts, idx, home, sWear, sComms, area, date) {
            var r = c.row, steps = [];
            var add = function (key, label, percent, note) { steps.push({ key: key, label: label, percent: percent, note: note || '' }); };
            add('bargain', 'Savdolashish', r.deal === 'offer' ? Number(opts.bargain) || 0 : 0, r.deal === 'offer' ? 'taklif narxi' : 'bitim narxi');
            var months = r.listed_at ? Math.max(0, U.months(r.listed_at, date)) : 0;
            var index = U.has(opts.index) ? Number(opts.index) : null;
            add('market', 'Bozor sharoiti (vaqt)', index !== null ? (Math.pow(1 + index / 100, months) - 1) * 100 : 0,
                index !== null ? months.toFixed(1) + ' oy × ' + index.toFixed(2) + ' %' : 'indeks berilmagan');

            var k = c.loc.k;
            add('location', 'Joylashuv (shahar/tuman)', (k - 1) * 100, c.loc.note);

            var b = Number(opts.size_b) || 0;
            add('area', 'Maydon', area && b ? (Math.pow(Number(r.area) / area, b) - 1) * 100 : 0,
                area ? Math.round(r.area) + ' → ' + Math.round(area) + ' m²' : '');
            var aWear = wear(r.condition);
            add('condition', 'Ta\'mir holati', sWear !== null && aWear !== null ? -(sWear - aWear) : 0,
                (r.condition || '—') + ' → ' + (subject.condition || '—'));
            var aComms = r.communications;
            add('amenities', 'Kommunikatsiyalar', aComms && sComms.length ? (sComms.length - aComms.length) * 1.0 : 0,
                aComms ? aComms.length + ' → ' + sComms.length : 'ma\'lumot yo\'q');

            var value = r.$.usd_m2, gross = 0, count = 0;
            steps.forEach(function (s) {
                value *= 1 + s.percent / 100;
                s.after = value;
                gross += Math.abs(s.percent);
                if (Math.abs(s.percent) >= 0.005) count++;
            });
            return { row: r, km: c.km, tier: c.tier, score: c.score, k: k, steps: steps, base: r.$.usd_m2, adjusted: value, gross: gross, count: count };
        }
    };

    /* ------------------------------------------------------------------ */
    /* Sifat nazorati                                                       */
    /* ------------------------------------------------------------------ */

    AB.Quality = {
        run: function (rows) {
            var st = AB.Store.settings();
            var staleDay = U.day(new Date(Date.now() - st.stale * 30.4375 * 86400000));
            var byKey = {}, out = { noCoords: [], noDate: [], noDistrict: [], stale: [], outliers: [], duplicates: [], noRate: [], unusable: [] };
            var groups = {};
            rows.forEach(function (r) {
                if (!r.$.usable) out.unusable.push(r);
                if (!(U.has(r.lat) && U.has(r.lng))) out.noCoords.push(r);
                if (!r.listed_at) out.noDate.push(r); else if (r.listed_at < staleDay) out.stale.push(r);
                if (!r.district_id) out.noDistrict.push(r);
                if (r.$.rate_estimated) out.noRate.push(r);
                var key = r.url ? 'u:' + r.url : 'p:' + r.type + '|' + r.district_id + '|' + r.price + '|' + r.area;
                if (byKey[key]) out.duplicates.push(r); else byKey[key] = r;
                if (r.$.usd_m2 !== null) { var g = r.type + '|' + (r.district_id || 'r' + r.region_id); (groups[g] = groups[g] || []).push(r); }
            });
            Object.keys(groups).forEach(function (g) {
                var list = groups[g];
                if (list.length < 4) return;
                var med = S.median(list.map(function (r) { return r.$.usd_m2; }));
                list.forEach(function (r) { if (Math.abs(r.$.usd_m2 / med - 1) * 100 > st.outlier) { r.$.outlierOf = med; out.outliers.push(r); } });
            });
            return out;
        }
    };
})();
