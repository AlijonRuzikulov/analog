/*
 * NAMUNA (sinov) ma'lumotlari — haqiqiy bozor narxlari EMAS.
 * Faqat dashboard va qiyosiy tahlilni sinab ko'rish uchun; har bir yozuvda demo: true,
 * "Sozlamalar → Namunalarni o'chirish" bilan bir bosishda o'chadi.
 */
(function () {
    'use strict';
    var AB = window.AB, U = AB.U, Geo = AB.Geo;

    function rng(seed) {
        return function () {
            seed |= 0; seed = seed + 0x6D2B79F5 | 0;
            var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
            t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }

    // Viloyat bo'yicha shartli bazaviy daraja ($/m², kvartira) — sinov uchun.
    var BASE = { 1: 1150, 2: 620, 3: 520, 4: 560, 5: 520, 6: 430, 7: 470, 8: 500, 9: 480, 10: 450, 11: 650, 12: 400, 13: 420, 14: 400 };
    var DISTRICT = {
        3: 1.35, 9: 1.3, 4: 1.15, 11: 1.15, 7: 1.05, 2: 1.0, 5: 0.95, 10: 0.95, 8: 0.85, 6: 0.8, 1: 0.75, 12: 0.75,
        15: 0.95, 18: 0.9, 16: 0.85, 13: 0.65, 19: 0.85, 24: 1.0, 33: 0.95, 34: 0.9, 17: 0.7, 14: 0.7, 65: 0.85, 66: 0.8, 52: 0.75, 150: 0.7, 134: 0.8
    };
    var TYPE = { flat: 1, house: 0.72, commercial: 1.45, warehouse: 0.42, land: 0.2 };
    var AREA = { flat: [35, 120], house: [80, 320], commercial: [30, 450], warehouse: [200, 2500], land: [300, 2000] };

    AB.Demo = {
        build: function (count) {
            var r = rng(20261208), pick = function (list) { return list[Math.floor(r() * list.length)]; };
            var gauss = function () { var u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
            // Qayerda ko'proq analog bo'lishi: Toshkent shahri, viloyat markazlari, Toshkent viloyati shaharlari.
            var pool = [];
            Geo.regions.forEach(function (reg) {
                Geo.districtsOf(reg.id).forEach(function (d) {
                    var w = reg.id === 1 ? 7 : Geo.isCity(d.id) ? (reg.id === 2 ? 4 : 6) : (reg.id === 2 ? 2 : 1);
                    for (var i = 0; i < w; i++) pool.push(d);
                });
            });
            var types = ['flat', 'flat', 'flat', 'flat', 'flat', 'house', 'house', 'commercial', 'warehouse', 'land'];
            var sources = ['olx.uz', 'olx.uz', 'olx.uz', 'olx.uz', 'uybor.uz', 'uybor.uz', 'uybor.uz', 'realt24.uz', 'domtut.uz', 'Rieltor / agent', 'Notarial bitim'];
            var conds = ['Juda yaxshi', 'Yaxshi', 'Yaxshi', 'Yaxshi', 'Qoniqarli', 'Qoniqarli', 'Qoniqarsiz'];
            var walls = ['Pishgan g\'isht', 'Pishgan g\'isht', 'Temirbeton panellar', 'Monolit temirbeton', 'Gazoblok', 'Paxsa'];
            var now = new Date();
            var out = [];
            for (var i = 0; i < count; i++) {
                var d = pick(pool), type = pick(types);
                var city = Geo.isCity(d.id) || d.region_id === 1;
                var mult = DISTRICT[d.id] || (city ? 1 : 0.66);
                var monthsAgo = Math.floor(r() * 24);
                // Har doim bugundan oldin: monthsAgo oy + 0..28 kun orqaga.
                var day = new Date(now.getTime() - (monthsAgo * 30.4375 + r() * 28) * 86400000);
                var trend = Math.pow(1.006, -monthsAgo);
                var cond = pick(conds);
                var condF = { 'Juda yaxshi': 1.1, 'Yaxshi': 1, 'Qoniqarli': 0.9, 'Qoniqarsiz': 0.8 }[cond];
                var a = AREA[type], area = Math.round(a[0] * Math.pow(a[1] / a[0], r()) * 10) / 10;
                var sizeF = Math.pow(area / ((a[0] + a[1]) / 2), -0.08);
                var m2 = BASE[d.region_id] * mult * TYPE[type] * trend * condF * sizeF * Math.exp(0.12 * gauss());
                var usd = Math.round(m2 * area / 100) * 100;
                var rate = Math.round((12100 + 700 * (monthsAgo / 24) + 80 * gauss()) * 100) / 100;
                var src = pick(sources), uzs = r() < 0.15;
                var c = Geo.center(d.id), exact = r() < 0.6 && c;
                var rooms = type === 'flat' ? Math.max(1, Math.min(5, Math.round(area / 24))) : type === 'house' ? Math.max(2, Math.round(area / 35)) : null;
                var floors = type === 'flat' ? pick([4, 5, 9, 9, 12, 16]) : type === 'house' ? pick([1, 1, 2]) : null;
                out.push({
                    demo: true, type: type, deal: src === 'Notarial bitim' ? 'sale' : 'offer',
                    region_id: d.region_id, district_id: d.id,
                    title: (rooms ? rooms + ' xonali ' : '') + AB.Enum.label(AB.Enum.TYPES, type).toLowerCase() + ' (namuna)',
                    lat: exact ? Math.round((c.lat + (r() - 0.5) * 0.05) * 1e5) / 1e5 : null,
                    lng: exact ? Math.round((c.lng + (r() - 0.5) * 0.06) * 1e5) / 1e5 : null,
                    price: uzs ? Math.round(usd * rate / 1e6) * 1e6 : usd, currency: uzs ? 'UZS' : 'USD', usd_rate: rate,
                    area: area, land_area: type === 'house' ? Math.round(200 + r() * 800) : (type === 'land' ? null : null),
                    rooms: rooms, floor: type === 'flat' ? 1 + Math.floor(r() * floors) : null, floors_total: floors,
                    year_built: type === 'land' ? null : 1965 + Math.floor(r() * 60),
                    wall_material: type === 'land' ? null : pick(walls), condition: type === 'land' ? null : cond,
                    communications: type === 'land' ? ['electricity'] : ['electricity', 'gas', 'water', 'sewerage', 'heating', 'hot_water'].slice(0, 3 + Math.floor(r() * 4)),
                    source: src, url: null, listed_at: r() < 0.94 ? U.day(day) : null,
                    note: 'Sinov uchun namuna — haqiqiy e\'lon emas', author: 'Namuna'
                });
            }
            return out;
        },
        load: function (count) {
            AB.Demo.build(count || 450).forEach(function (rec) { AB.Store.add(rec, { noSave: true }); });
            AB.Store.save();
        }
    };
})();
