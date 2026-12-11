/*
 * KO'CHMAS MULK sayti — domen: toifalar, maydonlar, hisob va fair-valuejs ga eksport.
 * Maydon nomlari va tanlov ro'yxatlari fair-valuejs dagi `real_estates` jadvali va
 * RealEstateReport.OPTIONS bilan AYNAN bir xil — analog obyektga tortilganda xususiyatlari mos keladi.
 */
(function () {
    'use strict';
    var AB = window.AB, U = AB.U, Geo = AB.Geo, S = AB.Stats;

    /* fair-valuejs: js/fv/report.js → R.OPTIONS */
    var OPT = {
        construction: ['Pishiq g\'isht', 'Xom g\'isht', 'Panel beton', 'Pishiq g\'isht va xom g\'isht', 'Yog\'och (daraxt)', 'Shlakablok', 'Gazablok', 'Aralash', 'Metall', 'Sendvich panel'],
        repair: ['Juda yaxshi', 'Yaxshi', 'Qoniqarli', 'Qoniqarsiz', 'Avariya holatda'],
        architecture: ['Oddiy', 'Evro', 'Xaytek'],
        amenities: ['Asosiy yo\'l yoqasida joylashgan', 'Markaziy bozor hududida', 'Metro stansiyasidan 200 metr radius oralig\'ida joylashgan', 'Komfort (uy atrofi qo\'riqlanadigan,...)', 'Alohida qulaylik mavjud emas'],
        land_rights: ['Egalik huquqi', 'Ijara huquqi', 'Doimiy foydalanish', 'Mavjud emas'],
        ownership_form: ['Xususiy mulk', 'Davlat mulki', 'Jamiyat mulki', 'Jamoa mulki']
    };
    /* Eskirish, % — fair-valuejs ComparativeCalculator::WEAR */
    var WEAR = { 'Juda yaxshi': 5, 'Yaxshi': 15, 'Qoniqarli': 30, 'Qoniqarsiz': 40, 'Avariya holatda': 40 };

    /* Toifalar = fair-valuejs "Foydalanish maqsadi" (function) ro'yxati */
    var CATS = [
        { id: 'retail', label: 'Noturar joy (savdo)', short: 'Savdo', icon: 'store', kind: 'nonresidential', color: '#257de0', syn: ['savdo', 'dokon', 'do\'kon', 'магазин', 'торговое', 'commercial'] },
        { id: 'office', label: 'Noturar joy (ofis)', short: 'Ofis', icon: 'briefcase', kind: 'nonresidential', color: '#257de0', syn: ['ofis', 'офис', 'office'] },
        { id: 'nonresidential', label: 'Noturar joy', short: 'Noturar joy', icon: 'building', kind: 'nonresidential', color: '#257de0', syn: ['noturar', 'нежилое', 'нотурар'] },
        { id: 'warehouse', label: 'Ombor', short: 'Ombor', icon: 'warehouse', kind: 'nonresidential', color: '#257de0', syn: ['ombor', 'sklad', 'склад', 'warehouse'] },
        { id: 'industrial', label: 'Ishlab chiqarish binosi', short: 'Ishlab chiqarish', icon: 'factory', kind: 'nonresidential', color: '#257de0', syn: ['ishlab chiqarish', 'производство', 'цех', 'zavod', 'industrial'] },
        { id: 'apartment', label: 'Ko\'p qavatli turar joy', short: 'Kvartira', icon: 'building-2', kind: 'residential', color: '#f47230', syn: ['kvartira', 'квартира', 'flat', 'xonadon', 'хонадон', 'apartment'] },
        { id: 'house', label: 'Turar joy (hovli)', short: 'Hovli uy', icon: 'house', kind: 'residential', color: '#f47230', syn: ['hovli', 'uy', 'дом', 'house', 'коттедж', 'ҳовли'] },
        { id: 'land', label: 'Yer uchastkasi', short: 'Yer', icon: 'map', kind: 'land', color: '#00b894', syn: ['yer', 'участок', 'земля', 'land'] }
    ];
    var byId = {};
    CATS.forEach(function (c) { byId[c.id] = c; });
    var kind = function (cat) { return byId[cat] ? byId[cat].kind : 'nonresidential'; };
    var isLand = function (c) { return c === 'land'; };
    var building = function (c) { return !isLand(c); };
    var nonres = function (c) { return kind(c) === 'nonresidential'; };
    var resid = function (c) { return kind(c) === 'residential'; };

    function wallMatch(t) {
        var k = U.key(t);
        if (/pish|пиш|жжен|kirpich|кирпич|g ?isht|гишт/.test(k)) return /xom|хом|сырц/.test(k) ? 'Xom g\'isht' : 'Pishiq g\'isht';
        if (/panel|панел/.test(k)) return /sendvich|сэндвич|сендвич/.test(k) ? 'Sendvich panel' : 'Panel beton';
        if (/monolit|монолит|beton|бетон/.test(k)) return 'Panel beton';
        if (/gazo|газо|gazab|газаб/.test(k)) return 'Gazablok';
        if (/shlak|шлак/.test(k)) return 'Shlakablok';
        if (/paxsa|пахса|xom|сырц/.test(k)) return 'Xom g\'isht';
        if (/metall|металл/.test(k)) return 'Metall';
        if (/yog|дерев/.test(k)) return 'Yog\'och (daraxt)';
        return null;
    }
    function repairMatch(t) {
        t = String(t || '').replace(/[‘’ʻʼ`]/g, '\'').toLowerCase();
        if (/avariya|аварий/.test(t)) return 'Avariya holatda';
        if (/juda\s*yaxshi|a'lo|отличн|evro|euro|евро|dizayn|дизайн/.test(t)) return 'Juda yaxshi';
        if (/qoniqarsiz|ta'mir\s*talab|требует|qora\s*suvoq|черн|без\s*ремонт/.test(t)) return 'Qoniqarsiz';
        if (/qoniqarli|o'rtacha|средн|удовлет|kosmetik|космет/.test(t)) return 'Qoniqarli';
        if (/yaxshi|хорош|ta'mirlangan|с\s*ремонт/.test(t)) return 'Yaxshi';
        return null;
    }

    var FIELDS = [
        { key: 'cadastral_number', label: 'Kadastr raqami', type: 'text', sec: 'main', span: 6, max: 40, placeholder: '10:01:05:01:02:0123', csv: ['kadastr_raqami', 'kadastr', 'cadastral_number', 'кадастровый номер'] },
        { key: 'total_area', label: 'Umumiy maydon', type: 'num', unit: 'm²', sec: 'specs', span: 3, when: building, req: true, fv: 'total_area', csv: ['umumiy_maydon', 'maydon_m2', 'maydon', 'total_area', 'area', 'площадь', 'общая площадь'] },
        { key: 'useful_area', label: 'Foydali maydon', type: 'num', unit: 'm²', sec: 'specs', span: 3, when: building, csv: ['foydali_maydon', 'useful_area', 'полезная площадь'] },
        { key: 'built_up_area', label: 'Qurilish osti maydoni', type: 'num', unit: 'm²', sec: 'specs', span: 3, when: function (c) { return nonres(c) || c === 'house'; }, csv: ['qurilish_osti_maydoni', 'built_up_area', 'площадь застройки'] },
        { key: 'living_area', label: 'Yashash maydoni', type: 'num', unit: 'm²', sec: 'specs', span: 3, when: resid, csv: ['yashash_maydoni', 'living_area', 'жилая площадь'] },
        { key: 'land_area', label: 'Yer maydoni', type: 'num', unit: 'm²', sec: 'specs', span: 3, when: function (c) { return c !== 'apartment'; }, csv: ['yer_maydoni', 'yer_m2', 'land_area', 'участок м2', 'площадь участка'] },
        { key: 'rooms', label: 'Xonalar soni', type: 'int', sec: 'specs', span: 2, when: resid, csv: ['xonalar', 'rooms', 'комнат'] },
        { key: 'floors_total', label: 'Qavatlar soni', type: 'int', sec: 'specs', span: 2, when: building, csv: ['qavatlar', 'floors_total', 'этажность'] },
        { key: 'floor', label: 'Qavati', type: 'int', sec: 'specs', span: 2, when: function (c) { return building(c) && c !== 'house'; }, csv: ['qavat', 'floor', 'этаж'] },
        { key: 'detached', label: 'Alohida bino', type: 'check', sec: 'specs', span: 3, when: nonres, csv: ['alohida_bino', 'detached', 'отдельное здание'] },
        { key: 'year_built', label: 'Qurilgan yili', type: 'year', sec: 'build', span: 3, when: building, csv: ['qurilgan_yil', 'year_built', 'год постройки'] },
        { key: 'wall_material', label: 'Qurilish turi', type: 'select', options: OPT.construction, match: wallMatch, sec: 'build', span: 5, when: building, fv: 'wall_material', csv: ['qurilish_turi', 'devor', 'wall_material', 'материал стен'] },
        { key: 'condition', label: 'Ta\'mir holati', type: 'select', options: OPT.repair, match: repairMatch, strict: true, sec: 'build', span: 4, when: building, fv: 'repair', csv: ['tamir', 'ta\'mir', 'condition', 'ремонт', 'holati'] },
        { key: 'architecture', label: 'Arxitektura uslubi (fasad)', type: 'select', options: OPT.architecture, sec: 'build', span: 4, when: building, csv: ['arxitektura', 'architecture', 'фасад'] },
        { key: 'completion', label: 'Qurilish tugallangan', type: 'pct', unit: '%', sec: 'build', span: 4, when: building, placeholder: '100', csv: ['tugallanganlik', 'completion', 'готовность'] },
        { key: 'amenities', label: 'Maxsus qulayliklar', type: 'multi', options: OPT.amenities, sec: 'rights', span: 12, csv: ['maxsus_qulayliklar', 'amenities', 'удобства'] },
        { key: 'land_rights', label: 'Yer uchastkasiga huquq', type: 'select', options: OPT.land_rights, sec: 'rights', span: 6, csv: ['yer_huquqi', 'land_rights', 'право на землю'] },
        { key: 'ownership_form', label: 'Mulkchilik shakli', type: 'select', options: OPT.ownership_form, sec: 'rights', span: 6, csv: ['mulkchilik_shakli', 'ownership_form', 'форма собственности'] }
    ];

    var D = AB.D = {
        id: 'realestate',
        storageKey: 'analog-bank-v1',
        name: 'Qiyos — Ko\'chmas mulk',
        brand: 'QIYOS',
        section: 'Ko\'chmas mulk',
        order: 0,
        tagline: 'Ko\'chmas mulk narxlari: savdo, ofis, ombor, sex, uy-joy va yer',
        siteIcon: 'building',
        other: { label: 'Mashina va texnika', icon: 'truck', href: '../texnika/', order: 1 },
        map: true,
        unit: { label: 'm²', per: '1 m²', csv: 'm2', name: '1 m² narxi' },
        categories: CATS,
        /* Xaritada rang — foydalanish guruhi (3 rang: bir-biridan ishonchli ajraladi) */
        legend: [['Noturar joy', '#257de0'], ['Turar joy', '#f47230'], ['Yer', '#00b894']],
        category: function (id) { return byId[id] || CATS[0]; },
        categoryLabel: function (id) { return byId[id] ? byId[id].label : (id || '—'); },
        kind: kind,
        fields: FIELDS,
        OPT: OPT, WEAR: WEAR,
        sections: [
            { id: 'main', title: 'Asosiy', icon: 'file-text' },
            { id: 'location', title: 'Joylashuv', icon: 'map-pin' },
            { id: 'specs', title: 'O\'lchamlar', icon: 'ruler' },
            { id: 'build', title: 'Qurilish va holati', icon: 'hammer' },
            { id: 'rights', title: 'Qulayliklar va huquqlar', icon: 'shield-check' },
            { id: 'price', title: 'Narx', icon: 'banknote' },
            { id: 'photos', title: 'Rasmlar', icon: 'image' }
        ],
        settings: { min_n: 3, radius: 60, size_b: 0.10 },

        measure: function (a) { return isLand(a.category) ? a.land_area : a.total_area; },
        measureLabel: function (a) { return isLand(a && a.category) ? 'Yer maydoni' : 'Umumiy maydon'; },
        title: function (a) {
            if (a.title) return a.title;
            var c = byId[a.category], m = D.measure(a);
            return (c ? c.short : 'Obyekt') + (m ? ', ' + AB.F.n(m, m % 1 ? 1 : 0) + ' m²' : '');
        },
        searchText: function (a) { return [a.cadastral_number, a.wall_material, a.condition, (a.amenities || []).join(' ')]; },
        /** Kartochkadagi qisqa ko'rsatkichlar */
        specs: function (a) {
            var out = [], m = D.measure(a);
            if (m) out.push(['ruler', AB.F.n(m, m % 1 ? 1 : 0) + ' m²']);
            if (a.land_area && !isLand(a.category)) out.push(['map', AB.F.n(a.land_area) + ' m² yer']);
            if (a.rooms) out.push(['house', a.rooms + ' xona']);
            if (a.floors_total) out.push(['layers', (a.floor && a.category !== 'house' && !a.detached ? a.floor + '/' : '') + a.floors_total + ' qavat']);
            if (a.year_built) out.push(['calendar', a.year_built + ' y.']);
            if (a.condition) out.push(['sparkles', a.condition]);
            return out;
        },
        groupKey: function (r) { return r.category + '|' + (r.district_id || 'r' + r.region_id); },
        dupKey: function (r) { return r.category + '|' + r.district_id + '|' + r.price + '|' + D.measure(r) + '|' + (r.floor || ''); },
        filters: ['wall_material', 'condition', 'architecture'],
        ranges: [{ key: 'total_area', label: 'Maydon, m²' }, { key: 'year_built', label: 'Qurilgan yili' }],
        sorts: [['date', 'Eng yangi'], ['price', 'Narx: arzonidan'], ['-price', 'Narx: qimmatidan'], ['unit', '1 m²: arzonidan'], ['-unit', '1 m²: qimmatidan'], ['-measure', 'Maydon: kattasidan']],

        validate: function (d) {
            var e = [];
            if (isLand(d.category)) { if (!(U.num(d.land_area) > 0)) e.push({ key: 'land_area', msg: 'Yer maydonini kiriting.' }); }
            else if (!(U.num(d.total_area) > 0)) e.push({ key: 'total_area', msg: 'Umumiy maydonni kiriting.' });
            if (U.num(d.floor) && U.num(d.floors_total) && U.num(d.floor) > U.num(d.floors_total)) e.push({ key: 'floor', msg: 'Qavat qavatlar sonidan katta bo\'lmasin.' });
            if (U.num(d.useful_area) && U.num(d.total_area) && U.num(d.useful_area) > U.num(d.total_area) * 1.001) e.push({ key: 'useful_area', msg: 'Foydali maydon umumiydan katta bo\'lmasin.' });
            if (U.num(d.completion) !== null && (U.num(d.completion) < 0 || U.num(d.completion) > 100)) e.push({ key: 'completion', msg: 'Tugallanganlik 0–100 % oralig\'ida bo\'lsin.' });
            return e;
        },
        normalize: function (o) { if (o.detached) o.floor = null; },

        /** 1-versiya (kvartira/hovli/noturar/ombor/yer) yozuvlari */
        migrate: function (a) {
            if (a.category) return a;
            var map = { flat: 'apartment', house: 'house', commercial: 'nonresidential', warehouse: 'warehouse', land: 'land' };
            var out = Object.assign({}, a, { category: map[a.type] || 'nonresidential' });
            if (out.category === 'land') out.land_area = a.land_area || a.area; else out.total_area = a.area;
            if (a.wall_material) out.wall_material = wallMatch(a.wall_material) || a.wall_material;
            return out;
        },

        csvExamples: [
            { category: '#Noturar joy (savdo)', deal: 'taklif', title: 'Do\'kon, birinchi qavat (NAMUNA — # bilan boshlangan qator o\'qilmaydi)', region: 'Samarqand viloyati', district: 'Samarqand shahri', address: 'Gagarin ko\'chasi 12', landmark: 'Registon', total_area: '86,5', useful_area: '80', floors_total: '5', floor: '1', year_built: '2012', wall_material: 'Pishiq g\'isht', condition: 'Yaxshi', architecture: 'Evro', amenities: 'Asosiy yo\'l yoqasida joylashgan', price: '145 000', currency: 'USD', listed_at: '15.11.2026' },
            { category: '#Ombor', deal: 'bitim', title: 'NAMUNA', region: 'Toshkent viloyati', district: 'Chirchiq shahri', landmark: 'Bozor yonida', lat: '41.47', lng: '69.58', total_area: '1200', built_up_area: '1250', land_area: '3000', floors_total: '1', detached: 'ha', year_built: '1988', wall_material: 'Metall', condition: 'Qoniqarli', land_rights: 'Ijara huquqi', price: '3 600 000 000', currency: 'so\'m', usd_rate: '12 050', listed_at: '2026-10-02' }
        ],

        /** fair-valuejs ga: analogs jadvali qatori + real_estates obyekti ko'rinishi */
        toFV: function (a) {
            var c = AB.calc(a), cat = byId[a.category];
            var place = [a.district_id ? Geo.districtName(a.district_id) : Geo.regionName(a.region_id), a.landmark].filter(Boolean).join(', ');
            return {
                analog: {
                    object_type: 'real_estate', status: 'ready', included: true, source: 'analog-bazasi', url: null,
                    title: D.title(a), price: a.price, currency: a.currency, usd_rate: c.rate, price_uzs: c.uzs !== null ? Math.round(c.uzs) : null,
                    area: D.measure(a), rooms: a.rooms, floor: a.floor, floors_total: a.floors_total, location: place,
                    condition: a.condition, listed_at: a.listed_at, wall_material: a.wall_material, communications: null, image_url: null, photo_path: null,
                    adjustments: { land_area: a.land_area, completion: U.has(a.completion) ? a.completion : 100 },
                    note: 'Qiyos #' + a.id
                },
                real_estate: {
                    kind: cat && cat.kind !== 'land' ? cat.kind : 'nonresidential', name: D.title(a), cadastral_number: a.cadastral_number,
                    total_area: a.total_area, useful_area: a.useful_area, living_area: a.living_area, land_area: a.land_area, built_up_area: a.built_up_area,
                    floors_total: a.floors_total, floor: a.floor, rooms: a.rooms, year_built: a.year_built, wall_material: a.wall_material, condition: a.condition,
                    region_id: a.region_id, district_id: a.district_id, address: a.address, landmark: a.landmark, latitude: a.lat, longitude: a.lng,
                    report: { 'function': cat && cat.kind !== 'land' ? cat.label : null, repair: a.condition, architecture: a.architecture, amenities: a.amenities || [],
                        completion: U.has(a.completion) ? a.completion : 100, land_rights: a.land_rights, ownership_form: a.ownership_form, detached: !!a.detached }
                }
            };
        }
    };

    /* ------------------------------------------------------------------ */
    /* Qiyosiy yondashuv: yaqin analoglarni tanlash va tuzatishlar          */
    /* ------------------------------------------------------------------ */

    var Index = AB.LocIndex, Kit = AB.CompareKit;
    var wear = function (t) { return t && WEAR[t] !== undefined ? WEAR[t] : null; };

    function locK(r, tier, idx, home, manualK) {
        if (manualK && U.has(manualK[r.id])) return { k: Number(manualK[r.id]), note: 'qo\'lda', auto: false };
        if (tier === 0) return { k: 1, note: 'shu hudud', auto: true };
        var there = Index.level(idx, r.district_id, r.region_id);
        if (home && there && there.value > 0) {
            if (home.level === 'region' && there.level === 'region' && home.id === there.id) return { k: 1, note: 'bir viloyat; tumanlar bo\'yicha ma\'lumot kam', auto: true };
            var name = function (l) { return l.level === 'district' ? 'tuman' : 'viloyat'; };
            return { k: home.value / there.value, auto: true, note: name(home) + ' ' + Math.round(home.value) + ' / ' + name(there) + ' ' + Math.round(there.value) + ' $/m²' };
        }
        return { k: 1, note: 'indeks uchun ma\'lumot yetarli emas', auto: true };
    }

    D.compare = {
        fromAnalog: function (a) {
            return { category: a.category, region_id: a.region_id, district_id: a.district_id, total_area: a.total_area, land_area: a.land_area, floor: a.floor, floors_total: a.floors_total,
                condition: a.condition, completion: a.completion, lat: a.lat, lng: a.lng };
        },
        measure: function (s) { return D.measure(s); },
        ready: function (s) { return s.region_id && s.district_id && Number(D.measure(s)) > 0; },
        run: function (subject, opts) {
            var st = AB.Store.settings();
            opts = Object.assign({ radius: st.radius, months: st.period, bargain: st.bargain, size_b: st.size_b, max: st.max_analogs, min_n: st.min_n, manualK: {}, chosen: null }, opts || {});
            var date = subject.date || U.today();
            var all = AB.filter(AB.prepared(), { category: subject.category });
            var idx = Index.build(AB.filter(all, { months: Math.max(opts.months, 12) }), opts.min_n);
            var home = Index.level(idx, subject.district_id, subject.region_id);
            var sp = Geo.point(subject), sWear = wear(subject.condition);
            var since = U.ago(opts.months), area = Number(D.measure(subject)) > 0 ? Number(D.measure(subject)) : null;
            var sDone = U.has(subject.completion) ? Number(subject.completion) : 100;

            var cands = all.filter(function (r) {
                if (!r.$.usable || (opts.exclude && r.id === opts.exclude)) return false;
                if (opts.deal && r.deal !== opts.deal) return false;
                return !(r.listed_at && r.listed_at < since);
            }).map(function (r) {
                var km = Geo.km(sp, r.$.point);
                var tier = r.district_id && r.district_id === Number(subject.district_id) ? 0 : (km !== null && km <= opts.radius ? (r.region_id === Number(subject.region_id) ? 1 : 2) : 3);
                var age = r.listed_at ? Math.max(0, U.months(r.listed_at, date)) : 12;
                var d = 0;
                if (area) d += 1.2 * Math.abs(Math.log(Number(D.measure(r)) / area));
                if (sWear !== null && wear(r.condition) !== null) d += Math.abs(sWear - wear(r.condition)) / 50;
                if (km !== null) d += 0.35 * Math.min(km, 300) / Math.max(10, opts.radius);
                d += 0.15 * age / 12;
                d += Math.abs(sDone - (U.has(r.completion) ? r.completion : 100)) / 100;
                // Bozor darajasi boshqa hudud (masalan, Parkent uchun Toshkent shahri) — katta joylashuv tuzatishi, pastroq o'rin.
                var loc = locK(r, tier, idx, home, opts.manualK);
                if (loc.k > 0) d += Math.abs(Math.log(loc.k));
                if (subject.floor && r.floor) {
                    var cls = function (f, t) { return f <= 1 ? 'first' : (t && f >= t ? 'last' : 'mid'); };
                    if (cls(subject.floor, subject.floors_total) !== cls(r.floor, r.floors_total)) d += 0.12;
                }
                return { row: r, km: km, tier: tier, score: Math.round(100 * Math.exp(-d)), age: age, loc: loc };
            }).filter(function (c) { return opts.farOk || c.tier < 3; });
            cands.sort(function (a, b) { var ta = a.tier === 0 ? 0 : 1, tb = b.tier === 0 ? 0 : 1; return ta !== tb ? ta - tb : b.score - a.score; });

            var chosen = opts.chosen ? cands.filter(function (c) { return opts.chosen.indexOf(c.row.id) >= 0; }) : cands.slice(0, opts.max);
            var rows = chosen.map(function (c) {
                var r = c.row, steps = [];
                steps.push(Kit.bargain(r, opts.bargain));
                steps.push(Kit.market(r, date, opts.index));
                steps.push({ key: 'location', label: 'Joylashuv (shahar/tuman)', percent: (c.loc.k - 1) * 100, note: c.loc.note, input: 'k', k: c.loc.k });
                var b = Number(opts.size_b) || 0, m = Number(D.measure(r));
                steps.push({ key: 'area', label: 'Maydon', percent: area && b ? (Math.pow(m / area, b) - 1) * 100 : 0, note: area ? Math.round(m) + ' → ' + Math.round(area) + ' m²' : '' });
                var aWear = wear(r.condition);
                steps.push({ key: 'condition', label: 'Ta\'mir holati', percent: sWear !== null && aWear !== null ? -(sWear - aWear) : 0, note: (r.condition || '—') + ' → ' + (subject.condition || '—') });
                var aDone = U.has(r.completion) ? Number(r.completion) : 100;
                steps.push({ key: 'completion', label: 'Qurilish tugallanganligi', percent: sDone - aDone, note: aDone + ' % → ' + sDone + ' %' });
                var res = Kit.apply(r.$.unit, steps);
                return Object.assign({ row: r, km: c.km, tier: c.tier, score: c.score, k: c.loc.k, steps: steps, base: r.$.unit }, res);
            });
            var warn = home ? [] : ['Obyekt hududi bo\'yicha bazada ' + opts.min_n + ' tadan kam analog bor — boshqa shaharlardan olinganlar uchun joylashuv koeffitsientini qo\'lda tekshiring.'];
            var out = Kit.finish(rows, area, warn);
            out.candidates = cands; out.home = home; out.index = idx;
            out.homeText = home ? (home.level === 'district' ? Geo.districtName(Number(subject.district_id)) : Geo.regionName(Number(subject.region_id)) + ' (tumanda ma\'lumot kam)') + ' medianasi: <b>' + AB.F.usd(home.value) + '</b> / m² (' + home.n + ' ta)' : 'Obyekt hududi uchun narx indeksi yo\'q';
            return out;
        }
    };

})();
