/*
 * Umumiy hisob-kitob: statistika, filtr, hudud indeksi, bozor indeksi (% oyiga), ma'lumot sifati
 * va qiyosiy yondashuvning umumiy qismi (vazn, tarqoqlik, ogohlantirishlar).
 * Saytga xos tanlash va tuzatishlar — domen faylida (AB.D.compare).
 */
(function () {
    'use strict';
    var AB = window.AB, U = AB.U, Geo = AB.Geo;

    /* ------------------------------------------------------------------ */
    /* Statistika                                                          */
    /* ------------------------------------------------------------------ */

    var S = AB.Stats = {
        sorted: function (a) { return a.filter(function (x) { return x !== null && x !== undefined && isFinite(x); }).sort(function (x, y) { return x - y; }); },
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
        /** Chiziqli regressiya: y = a + b·x → { a, b, r2, n } */
        fit: function (pts) {
            if (pts.length < 3) return null;
            var mx = S.mean(pts.map(function (p) { return p[0]; })), my = S.mean(pts.map(function (p) { return p[1]; }));
            var sxy = 0, sxx = 0, syy = 0;
            pts.forEach(function (p) { sxy += (p[0] - mx) * (p[1] - my); sxx += Math.pow(p[0] - mx, 2); syy += Math.pow(p[1] - my, 2); });
            if (!sxx) return null;
            var b = sxy / sxx;
            return { a: my - b * mx, b: b, r2: syy ? (sxy * sxy) / (sxx * syy) : 0, n: pts.length };
        },
        /** Guruh medianasiga nisbat — turli hudud/model aralashmasini tenglashtirish uchun. */
        relative: function (rows) {
            var key = AB.D.groupKey, by = {};
            rows.forEach(function (r) { if (r.$.unit) (by[key(r)] = by[key(r)] || []).push(r.$.unit); });
            var med = {};
            Object.keys(by).forEach(function (k) { if (by[k].length >= 2) med[k] = S.median(by[k]); });
            return rows.map(function (r) { var m = med[key(r)]; return r.$.unit && m ? { row: r, rel: r.$.unit / m } : null; }).filter(Boolean);
        }
    };

    /* ------------------------------------------------------------------ */
    /* Tayyorlash va filtr                                                 */
    /* ------------------------------------------------------------------ */

    /** Har bir yozuvga hisoblangan qiymatlarni ($) qo'shadi. */
    AB.prepared = function (list) {
        return (list || AB.Store.all()).map(function (a) { return Object.assign({ $: AB.calc(a) }, a); });
    };

    /**
     * f: { category, deal, region_id, district_id, months, from, to, q, archived, status,
     *      priceMin, priceMax (USD), eq: { kalit: qiymat }, range: { kalit: [min, max] } }
     */
    AB.filter = function (rows, f) {
        f = f || {};
        var since = f.months ? U.ago(f.months) : null;
        var q = f.q ? String(f.q).toLowerCase().trim() : '';
        return rows.filter(function (r) {
            if (f.status === 'archived') { if (r.status !== 'archived') return false; }
            else if (f.status !== 'all' && !f.archived && r.status === 'archived') return false;
            if (f.category && r.category !== f.category) return false;
            if (f.deal && r.deal !== f.deal) return false;
            if (f.region_id && r.region_id !== Number(f.region_id)) return false;
            if (f.district_id && r.district_id !== Number(f.district_id)) return false;
            if (since && (!r.listed_at || r.listed_at < since)) return false;
            if (f.from && (!r.listed_at || r.listed_at < f.from)) return false;
            if (f.to && (!r.listed_at || r.listed_at > f.to)) return false;
            if (U.has(f.priceMin) && !(r.$.usd >= Number(f.priceMin))) return false;
            if (U.has(f.priceMax) && !(r.$.usd <= Number(f.priceMax))) return false;
            if (f.eq) for (var k in f.eq) {
                if (!U.has(f.eq[k])) continue;
                var v = r[k];
                if (Array.isArray(v) ? v.indexOf(f.eq[k]) < 0 : String(v) !== String(f.eq[k])) return false;
            }
            if (f.range) for (var key in f.range) {
                var rg = f.range[key], x = Number(r[key]);
                if (U.has(rg[0]) && !(x >= Number(rg[0]))) return false;
                if (U.has(rg[1]) && !(x <= Number(rg[1]))) return false;
            }
            if (q) {
                var hay = [AB.D.title(r), r.title, r.address, r.landmark, Geo.regionName(r.region_id), r.district_id ? Geo.districtName(r.district_id) : '', r.author, '#' + r.id]
                    .concat(AB.D.searchText ? AB.D.searchText(r) : []).join(' ').toLowerCase();
                if (q.split(/\s+/).some(function (w) { return hay.indexOf(w) < 0; })) return false;
            }
            return true;
        });
    };

    /* ------------------------------------------------------------------ */
    /* Hududlar narx indeksi                                                */
    /* ------------------------------------------------------------------ */

    /** Bir toifadagi analoglar bo'yicha tuman/shahar va viloyat medianalari. k = L(obyekt) / L(analog). */
    var Index = AB.LocIndex = {
        build: function (rows, minN) {
            minN = minN || 3;
            var d = {}, r = {}, all = [];
            rows.forEach(function (x) {
                if (x.$.unit === null) return;
                all.push(x.$.unit);
                if (x.district_id) (d[x.district_id] = d[x.district_id] || []).push(x.$.unit);
                if (x.region_id) (r[x.region_id] = r[x.region_id] || []).push(x.$.unit);
            });
            var pack = function (obj) {
                var out = {};
                Object.keys(obj).forEach(function (k) { out[k] = { n: obj[k].length, median: S.median(obj[k]), q1: S.quantile(obj[k], 0.25), q3: S.quantile(obj[k], 0.75) }; });
                return out;
            };
            return { minN: minN, district: pack(d), region: pack(r), all: { n: all.length, median: S.median(all) } };
        },
        level: function (idx, districtId, regionId) {
            var dd = districtId ? idx.district[districtId] : null;
            if (dd && dd.n >= idx.minN) return { value: dd.median, n: dd.n, level: 'district', id: Number(districtId), q1: dd.q1, q3: dd.q3 };
            var rr = regionId ? idx.region[regionId] : null;
            if (rr && rr.n >= idx.minN) return { value: rr.median, n: rr.n, level: 'region', id: Number(regionId), q1: rr.q1, q3: rr.q3 };
            return null;
        }
    };

    /* ------------------------------------------------------------------ */
    /* Qiyosiy yondashuv — umumiy qism                                      */
    /* ------------------------------------------------------------------ */

    AB.CompareKit = {
        /** Ketma-ket (ko'paytma) tuzatish: steps = [{ key, label, percent, note }] */
        apply: function (base, steps) {
            var value = base, gross = 0, count = 0;
            steps.forEach(function (s) {
                value *= 1 + s.percent / 100;
                s.after = value;
                gross += Math.abs(s.percent);
                if (Math.abs(s.percent) >= 0.005) count++;
            });
            return { adjusted: value, gross: gross, count: count };
        },
        /** Vazn = 1 / (1 + yalpi tuzatish); natija, oraliq, variatsiya va ogohlantirishlar. */
        finish: function (rows, measure, extraWarnings) {
            var w = rows.map(function (r) { return 1 / (1 + r.gross / 100); });
            var wSum = w.reduce(function (s, v) { return s + v; }, 0);
            rows.forEach(function (r, i) { r.weight = wSum ? w[i] / wSum : 0; });
            var unit = rows.length ? rows.reduce(function (s, r) { return s + r.adjusted * r.weight; }, 0) : null;
            var adj = rows.map(function (r) { return r.adjusted; });
            var st = AB.Store.settings();
            var rate = Number(st.usd_rate) > 0 ? Number(st.usd_rate) : null;
            var cv = S.cv(adj);
            var warnings = [];
            if (rows.length < 3) warnings.push('Kamida 3 ta analog kerak (hozir ' + rows.length + ' ta).');
            if (cv !== null && cv > 20) warnings.push('Tuzatilgan narxlar tarqoqligi yuqori: variatsiya ' + cv.toFixed(1) + ' % (20 % dan oshmasligi tavsiya etiladi).');
            rows.forEach(function (r) {
                if (Math.abs(r.gross) > 40) warnings.push('#' + r.row.id + ': umumiy tuzatish ' + r.gross.toFixed(0) + ' % — analog juda farq qiladi.');
                if (!r.row.listed_at) warnings.push('#' + r.row.id + ': e\'lon/bitim sanasi yo\'q — bozor sharoiti tuzatilmadi.');
            });
            measure = Number(measure) > 0 ? Number(measure) : 1;
            return {
                rows: rows, unit: unit, value_usd: unit !== null ? unit * measure : null, value_uzs: unit !== null && rate ? unit * measure * rate : null, rate: rate,
                min: adj.length ? Math.min.apply(null, adj) : null, max: adj.length ? Math.max.apply(null, adj) : null,
                cv: cv, warnings: (extraWarnings || []).concat(warnings)
            };
        },
        /** Bozor sharoiti tuzatishi: (1 + indeks)^oylar */
        market: function (row, date, index) {
            var months = row.listed_at ? Math.max(0, U.months(row.listed_at, date)) : 0;
            var has = U.has(index) && isFinite(index);
            return { key: 'market', label: 'Bozor sharoiti (vaqt)', percent: has ? (Math.pow(1 + Number(index) / 100, months) - 1) * 100 : 0, note: has ? months.toFixed(1) + ' oy × ' + Number(index).toFixed(2) + ' %' : 'indeks berilmagan' };
        },
        bargain: function (row, bargain) {
            return { key: 'bargain', label: 'Savdolashish', percent: row.deal === 'offer' ? Number(bargain) || 0 : 0, note: row.deal === 'offer' ? 'taklif narxi' : 'bitim narxi' };
        }
    };

    /* ------------------------------------------------------------------ */
    /* Sifat nazorati                                                       */
    /* ------------------------------------------------------------------ */

    AB.Quality = {
        run: function (rows) {
            var st = AB.Store.settings(), D = AB.D;
            var staleDay = U.ago(st.stale);
            var byKey = {}, groups = {};
            var out = { noCoords: [], noDate: [], noDistrict: [], stale: [], outliers: [], duplicates: [], noRate: [], unusable: [], noPhoto: [] };
            rows.forEach(function (r) {
                if (!r.$.usable) out.unusable.push(r);
                if (D.map && !(U.has(r.lat) && U.has(r.lng))) out.noCoords.push(r);
                if (!r.listed_at) out.noDate.push(r); else if (r.listed_at < staleDay) out.stale.push(r);
                if (!r.district_id) out.noDistrict.push(r);
                if (r.$.rate_estimated) out.noRate.push(r);
                if (!(r.photos || []).length) out.noPhoto.push(r);
                var key = D.dupKey(r);
                if (byKey[key]) out.duplicates.push(r); else byKey[key] = r;
                if (r.$.unit !== null) { var g = D.groupKey(r); (groups[g] = groups[g] || []).push(r); }
            });
            Object.keys(groups).forEach(function (g) {
                var list = groups[g];
                if (list.length < 4) return;
                var med = S.median(list.map(function (r) { return r.$.unit; }));
                list.forEach(function (r) { if (Math.abs(r.$.unit / med - 1) * 100 > st.outlier) { r.$.outlierOf = med; out.outliers.push(r); } });
            });
            return out;
        }
    };
})();
