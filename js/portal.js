/*
 * Qiyos — kirish sahifasi: bitta ekran.
 *   O'zbekiston nuqtali xaritasi (canvas, 3D): chegara ichidagi nuqtalar to'ri, viloyatlar chegarasi va nomlari; o'z yozuvlaringiz bor tumanlar
 *   cho'qqi bo'lib ko'tariladi, nur navbatma-navbat shu tumanlar ustida turadi.
 *   Ikki bo'lim: Ko'chmas mulk va Mashina va texnika — har biri o'z jadvaliga, qo'shish va Excel dan yuklash.
 */
(function () {
    'use strict';
    var AB = window.AB, U = AB.U, Geo = AB.Geo, F = AB.F, icon = AB.icon, esc = U.esc, DOM = AB.DOMAINS;

    // Eski havolalar (#/analog/5, #/katalog …) ko'chmas mulk bo'limiga o'tadi.
    if (/^#\/.+/.test(location.hash)) { location.replace('mulk/' + location.hash); return; }

    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

    var SEC = [
        { id: 're', D: DOM.realestate, href: 'mulk/', title: 'Ko\'chmas mulk', icon: 'building', rgb: [52, 211, 153] },
        { id: 'tx', D: DOM.vehicles, href: 'texnika/', title: 'Mashina va texnika', icon: 'car-front', rgb: [169, 155, 255] }
    ];
    // Har bo'lim: yozuvlar soni va tumanlar bo'yicha soni. Avval oxirgi ma'lum qiymat (brauzerda),
    // so'ng umumiy bazadan (/api/summary) — farq qilsa sonlar va xarita yangilanadi.
    function counts(sum) {
        SEC.forEach(function (sec) {
            var s = sum && sum[sec.D.id];
            if (s) { sec.count = s.count; sec.by = s.by; return; }
            AB.D = sec.D;
            AB.Store.load();
            var all = AB.Store.all(), by = {};
            all.forEach(function (r) { if (r.district_id) by[r.district_id] = (by[r.district_id] || 0) + 1; });
            sec.count = all.length; sec.by = by;
        });
        return JSON.stringify(SEC.map(function (s) { return [s.count, s.by]; }));
    }
    var SUMMARY = 'qiyos-summary', shown;
    try { shown = counts(JSON.parse(localStorage.getItem(SUMMARY) || 'null')); } catch (e) { shown = counts(null); }
    function refresh() {
        fetch(AB.Api.base + '/summary', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (sum) {
            if (!sum) return;
            try { localStorage.setItem(SUMMARY, JSON.stringify(sum)); } catch (e) { /* */ }
            var now = counts(sum);
            if (now === shown) return;
            shown = now;
            document.querySelectorAll('.hdoor').forEach(function (el, i) { el.querySelector('.hdoor-main small').textContent = SEC[i].count ? F.n(SEC[i].count) + ' ta yozuv' : 'Hali yozuv yo\'q'; });
            if (AB.terrainRefresh) AB.terrainRefresh();
        }).catch(function () { /* internet yo'q — oxirgi ma'lum sonlar qoladi */ });
    }

    // shortcut: soddalashtirilgan chegara (~60 nuqta, ±15 km) va So'x anklavi; aniqroq kerak bo'lsa GeoJSON bilan almashtiring
    var BORDER = [
        [[66.52, 37.36], [66.55, 37.97], [65.22, 38.40], [64.17, 38.89], [63.52, 39.36], [62.37, 40.05], [61.88, 41.08], [61.40, 41.02], [61.05, 41.22], [60.47, 41.22],
            [60.08, 41.43], [59.98, 42.22], [59.45, 42.30], [58.63, 42.75], [57.79, 42.17], [56.93, 41.83], [57.10, 41.32], [55.97, 41.31], [55.93, 45.00], [58.50, 45.59],
            [58.69, 45.50], [60.24, 44.78], [61.06, 44.41], [62.01, 43.50], [63.19, 43.65], [64.90, 43.73], [66.10, 43.00], [66.02, 41.99], [66.51, 41.99], [66.71, 41.17],
            [67.99, 41.14], [68.26, 40.66], [68.63, 40.67], [68.55, 40.95], [69.07, 41.38], [70.39, 42.08], [70.96, 42.27], [71.26, 42.17], [70.42, 41.52], [71.16, 41.14],
            [71.87, 41.39], [73.06, 40.87], [73.13, 40.78], [71.77, 40.15], [71.01, 40.24], [70.60, 40.22], [70.46, 40.50], [70.67, 40.96], [69.33, 40.73], [69.37, 40.30],
            [69.30, 40.10], [68.98, 40.04], [68.54, 39.53], [67.70, 39.58], [67.44, 39.14], [68.18, 38.90], [68.39, 38.16], [67.83, 37.14], [67.30, 37.19], [67.08, 37.36]],
        [[70.98, 40.02], [71.12, 40.06], [71.27, 39.99], [71.20, 39.90], [71.04, 39.90]]
    ];

    /* ------------------------------------------------------------------ */
    /* Belgilash                                                            */
    /* ------------------------------------------------------------------ */

    function page() {
        var more = SEC[1].count > SEC[0].count ? 1 : 0;
        return '<header class="q-nav"><div class="wrap q-nav-in"><a class="brand" href="./" aria-label="Qiyos — bosh sahifa">' + AB.wordmark(30) + '</a></div></header>' +
            '<main class="page-portal"><section class="hero" data-sec="' + more + '"><canvas class="terrain" id="terrain" aria-hidden="true"></canvas><div class="hero-fade" aria-hidden="true"></div>' +
            '<div class="wrap hero-in"><div class="hero-copy" data-rv>' +
            '<h1>O\'zbekiston bo\'ylab narxlar</h1>' +
            '<p class="hero-lead">Ko\'chmas mulk, mashina va texnika narxlari — tumani, sanasi, rasmi va xususiyatlari bilan. Xaritada qaysi tumanda nechta yozuv borligi ko\'rinadi.</p>' +
            '<div class="hero-doors">' + SEC.map(function (s, i) {
                return '<div class="hdoor hdoor-' + s.id + '" data-sec="' + i + '">' +
                    '<a class="hdoor-main" href="' + s.href + '#/katalog"><i>' + icon(s.icon, 20) + '</i><span><b>' + esc(s.title) + '</b><small>' + (s.count ? F.n(s.count) + ' ta yozuv' : 'Hali yozuv yo\'q') + '</small></span>' + icon('arrow-right', 18) + '</a>' +
                    '<div class="hdoor-acts"><a href="' + s.href + '#/qoshish">' + icon('plus', 16) + 'Qo\'shish</a><a href="' + s.href + '#/import">' + icon('upload', 16) + 'Excel dan yuklash</a></div></div>';
            }).join('') + '</div></div></div>' +
            '<div class="hero-space" aria-hidden="true"></div>' +
            '<p class="wrap hero-note" data-rv style="--d:.12s">Yozuvlar umumiy bazada: bir kompyuterda qo\'shilgani hammaga ko\'rinadi. Qo\'shish uchun kalit — har bo\'limning Sozlamalar sahifasida.</p>' +
            '</section></main>';
    }

    /* ------------------------------------------------------------------ */
    /* Xarita (canvas)                                                      */
    /* ------------------------------------------------------------------ */

    var ease = function (t) { return t < 0 ? 0 : t > 1 ? 1 : 1 - Math.pow(1 - t, 3); };
    var easeIO = function (t) { return t < 0 ? 0 : t > 1 ? 1 : t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

    function terrain() {
        var cv = document.getElementById('terrain'), hero = cv.parentNode, ctx = cv.getContext('2d');
        var copy = hero.querySelector('.hero-copy'), space = hero.querySelector('.hero-space'), note = hero.querySelector('.hero-note');
        var LAT0 = 41, LNG0 = 64.6, KX = 111.32 * Math.cos(41 * Math.PI / 180), KZ = 110.6;
        var SH = BORDER.map(function (poly) { return poly.map(function (p) { return [(p[0] - LNG0) * KX, (LAT0 - p[1]) * KZ]; }); });
        var minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
        SH[0].forEach(function (p) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); });
        var CX = (minX + maxX) / 2, CZ = (minZ + maxZ) / 2, SPAN = maxX - minX;
        SH.forEach(function (poly) { poly.forEach(function (p) { p[0] -= CX; p[1] -= CZ; }); });
        var at = function (lng, lat) { return { x: (lng - LNG0) * KX - CX, z: (LAT0 - lat) * KZ - CZ }; };
        function inside(x, z) {
            var c = false;
            SH.forEach(function (poly) {
                for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
                    var a = poly[i], b = poly[j];
                    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
                }
            });
            return c;
        }
        var DS = Geo.allDistricts().map(function (d) { var c = Geo.center(d.id); return c ? Object.assign(at(c.lng, c.lat), { id: d.id, d: d }) : null; }).filter(Boolean);
        var off = DS.filter(function (p) { return !inside(p.x, p.z); });
        if (off.length) console.warn('Qiyos xaritasi: chegaradan tashqaridagi tuman markazlari', off.map(function (p) { return p.id; }));

        // Nuqtalar to'ri chegara ichida; kirish to'lqini Toshkentdan tarqaladi
        // Har nuqta eng yaqin tuman markazining viloyatiga tegishli
        var TAS = at(69.28, 41.31), STEP = innerWidth < 860 ? 10 : 6.4, SIG = 24, S2 = 2 * SIG * SIG, R3 = 9 * SIG * SIG, P = [], GRID = {};
        for (var ix = 0, gx = minX - CX; gx <= maxX - CX; gx = minX - CX + ++ix * STEP) {
            for (var iz = 0, gz = minZ - CZ; gz <= maxZ - CZ; gz = minZ - CZ + ++iz * STEP) {
                if (!inside(gx, gz)) continue;
                var nb = [], nr = 0, nd = 1e12;
                for (var i = 0; i < DS.length; i++) { var dx = gx - DS[i].x, dz = gz - DS[i].z, dd = dx * dx + dz * dz; if (dd < R3) nb.push(i, Math.exp(-dd / S2)); if (dd < nd) { nd = dd; nr = i; } }
                var r = Math.sqrt((gx - TAS.x) * (gx - TAS.x) + (gz - TAS.z) * (gz - TAS.z));
                var pt = { x: gx, z: gz, nb: nb, r: r, dl: r * .8 + Math.random() * 140, rg: DS[nr].d.region_id, ix: ix, iz: iz };
                P.push(pt); GRID[ix + ',' + iz] = pt.rg;
            }
        }
        var N = P.length;
        // Viloyatlar chegarasi: o'ng yoki pastki qo'shnisi boshqa viloyatda bo'lgan nuqtalar (nuqta-chiziq)
        P.forEach(function (p) { var a = GRID[(p.ix + 1) + ',' + p.iz], b = GRID[p.ix + ',' + (p.iz + 1)]; p.edge = (a !== undefined && a !== p.rg) || (b !== undefined && b !== p.rg); });
        // Viloyat nomlari nuqtalarining o'rtasida; kichik viloyat birinchi (kattasida surilishga joy ko'p). Toshkent shahri alohida yozilmaydi (viloyati "Toshkent")
        var RG = {};
        P.forEach(function (p) { var g = RG[p.rg] = RG[p.rg] || { x: 0, z: 0, n: 0 }; g.x += p.x; g.z += p.z; g.n++; });
        var LABELS = Object.keys(RG).filter(function (k) { return +k !== 1; }).map(function (k) { var g = RG[k]; return { x: g.x / g.n, z: g.z / g.n, n: +k === 2 ? 0 : g.n, name: Geo.regionName(+k).replace(/ (viloyati|Respublikasi)$/, '') }; })
            .sort(function (a, b) { return a.n - b.n; }); // Toshkent har doim birinchi
        var CITIES = [['Toshkent', 41.31, 69.28], ['Samarqand', 39.65, 66.96], ['Buxoro', 39.77, 64.42], ['Farg\'ona', 40.38, 71.79], ['Nukus', 42.46, 59.6]]
            .map(function (c) { return Object.assign(at(c[2], c[1]), { name: c[0] }); });
        var near = function (c) { var best = null, bd = 1e12; DS.forEach(function (p, i) { var dd = (p.x - c.x) * (p.x - c.x) + (p.z - c.z) * (p.z - c.z); if (dd < bd) { bd = dd; best = i; } }); return best; };

        // Har bo'lim uchun cho'qqilar; umumiy bazadan yangi sonlar kelsa qayta hisoblanadi (AB.terrainRefresh).
        var build = function () { return SEC.map(function (sec) {
            var w = DS.map(function (p) { return Math.sqrt(sec.by[p.id] || 0); });
            var raw = P.map(function (p) { var s = 0; for (var k = 0; k < p.nb.length; k += 2) s += w[p.nb[k]] * p.nb[k + 1]; return s; });
            var mx = Math.max.apply(null, raw), h = new Float32Array(N);
            if (mx > 0) raw.forEach(function (v, i) { h[i] = Math.pow(v / mx, .72); });
            var top = DS.map(function (p, i) { return { p: p, i: i, n: sec.by[p.id] || 0, sec: sec }; }).filter(function (t) { return t.n; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 12);
            top.forEach(function (t) {
                var s = 0;
                DS.forEach(function (q, j) { var dx = t.p.x - q.x, dz = t.p.z - q.z, dd = dx * dx + dz * dz; if (dd < R3) s += w[j] * Math.exp(-dd / S2); });
                t.h = Math.pow(s / mx, .72);
            });
            // Yozuv yo'q bo'lsa nur katta shaharlarni ko'rsatadi
            var tour = top.length ? top : CITIES.map(function (c) { var i = near(c); return { p: DS[i], i: i, n: 0, h: 0, sec: sec }; });
            return { sec: sec, h: h, top: top, tour: tour, rgb: sec.rgb };
        }); };
        var sets = build();
        AB.terrainRefresh = function () { sets = build(); hl = null; cyc = -1; kick(); };

        var W, H, dpr, cx, cy, s0, FL, DC = 2600, HMAX = 250, mobile = false, copyR = 0, topT = 84, footT = 0;
        var PIT = .98, yaw = -.1, pitch = PIT, yawT = -.1, pitchT = PIT, cyw, syw, cp, sp;
        var cur = +hero.dataset.sec || 0, from = cur, morphT = -1, t0 = -1, running = false, raf = 0, hl = null, hover = null, hlAt = 0, cyc = -1;
        var NB = 12, bx = [], bn = new Int32Array(NB + 1), col = []; // oxirgi to'plam — viloyat chegarasi nuqtalari
        for (var b = 0; b <= NB; b++) bx.push(new Float32Array(N * 3));
        var o = {}, o2 = {};

        function size() {
            var rc = hero.getBoundingClientRect();
            W = rc.width; H = rc.height; dpr = Math.min(2, window.devicePixelRatio || 1); mobile = W < 860;
            cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
            copyR = mobile ? 0 : copy.getBoundingClientRect().right - rc.left + 24;
            // Telefonda xarita matn ostidagi bo'sh joyda turadi
            var sr = space.getBoundingClientRect();
            topT = mobile ? sr.top - rc.top : 84;
            footT = mobile ? sr.bottom - rc.top : note.getBoundingClientRect().top - rc.top;
            // Xaritani bo'sh joyga sig'diramiz: matndan o'ngda (telefonda matn ostida), cho'qqilar uchun tepada joy qoladi
            var box = mobile ? [16, topT + 40, W - 16, footT - 8] : [copyR, 84 + 96, W - 40, footT - 40];
            // Telefonda xarita tepadan ko'proq ko'rinadi — viloyat nomlariga balandlikda joy ko'proq
            if (PIT !== (PIT = mobile ? 1.2 : .98)) pitch = pitchT = PIT;
            cyw = Math.cos(-.1); syw = Math.sin(-.1); cp = Math.cos(PIT); sp = Math.sin(PIT);
            s0 = 1; FL = DC; cx = 0; cy = 0;
            var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
            SH[0].forEach(function (q) { proj(q[0], 0, q[1], o); x0 = Math.min(x0, o.x); x1 = Math.max(x1, o.x); y0 = Math.min(y0, o.y); y1 = Math.max(y1, o.y); });
            s0 = Math.min((box[2] - box[0]) / (x1 - x0), (box[3] - box[1]) / (y1 - y0)) * .96;
            FL = s0 * DC; cx = (box[0] + box[2]) / 2 - (x0 + x1) / 2 * s0; cy = (box[1] + box[3]) / 2 - (y0 + y1) / 2 * s0;
        }
        function proj(x, y, z, out) {
            var xr = x * cyw + z * syw, zr = -x * syw + z * cyw;
            var y2 = y * cp - zr * sp, z2 = y * sp + zr * cp, k = FL / (DC - z2);
            out.x = cx + xr * k; out.y = cy - y2 * k; out.k = k / s0;
            return out;
        }
        var BASE = [150, 168, 196];
        function palette(rgb) {
            for (var b = 0; b < NB; b++) {
                var t = b / (NB - 1), f = U.clamp((t - .03) / .5, 0, 1), c = [0, 1, 2].map(function (k) { return BASE[k] + (rgb[k] - BASE[k]) * f; });
                if (t > .72) c = c.map(function (v) { return v + (255 - v) * (t - .72) / .28 * .6; });
                col[b] = 'rgba(' + c.map(Math.round).join(',') + ',' + (.6 + .4 * Math.pow(t, .7)).toFixed(3) + ')';
            }
            col[NB] = 'rgba(226,234,246,.95)';
        }
        var rgba = function (c, a) { return 'rgba(' + c.map(Math.round).join(',') + ',' + a + ')'; };

        function frame(now) {
            raf = 0;
            if (t0 < 0) t0 = now;
            var t = calm ? 1e9 : now - t0;
            yaw += (yawT + (calm ? 0 : Math.sin(now * .00011) * .085) - yaw) * .05; pitch += (pitchT - pitch) * .05;
            cyw = Math.cos(yaw); syw = Math.sin(yaw); cp = Math.cos(pitch); sp = Math.sin(pitch);
            var m = morphT < 0 || calm ? 1 : easeIO((now - morphT) / 950), A = sets[from], B = sets[cur];
            var rgb = [0, 1, 2].map(function (k) { return A.rgb[k] + (B.rgb[k] - A.rgb[k]) * m; });
            palette(rgb);
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, cv.width, cv.height);
            ctx.globalCompositeOperation = 'lighter';
            bn.fill(0);
            // Toshkentdan tarqaladigan sekin to'lqin (har ~6 soniyada)
            var R = calm ? -1e4 : (t * .3) % 1900 - 120, sz = STEP * s0 * dpr, i, hv, g; // nuqta o'lchami to'r qadamiga bog'liq — qo'shilib ketmaydi
            for (i = 0; i < N; i++) {
                var p = P[i];
                g = calm ? 1 : ease((t - p.dl) / 1300);
                if (g <= 0) continue;
                var wd = (p.r - R) / 80, wv = wd > -3 && wd < 3 ? Math.exp(-wd * wd) * .08 : 0;
                hv = ((A.h[i] + (B.h[i] - A.h[i]) * m) + wv) * g;
                proj(p.x, hv * HMAX, p.z, o);
                if (o.x < -8 || o.x > W + 8 || o.y < -8 || o.y > H + 8) continue;
                var bi = p.edge ? NB : Math.min(NB - 1, (hv * (NB - 1) + .5) | 0), arr = bx[bi], n = bn[bi];
                // Qurilma pikseliga tekislangan kvadrat nuqta — tiniq
                arr[n] = Math.round(o.x * dpr); arr[n + 1] = Math.round(o.y * dpr); arr[n + 2] = Math.max(1, Math.round((.5 + .55 * hv) * o.k * sz * Math.min(1, g * 1.4)));
                bn[bi] = n + 3;
            }
            for (var b = 0; b <= NB; b++) {
                if (!bn[b]) continue;
                ctx.fillStyle = col[b];
                var a = bx[b];
                for (var k = 0; k < bn[b]; k += 3) { var s = a[k + 2]; ctx.fillRect(a[k] - (s >> 1), a[k + 1] - (s >> 1), s, s); }
            }
            ctx.globalCompositeOperation = 'source-over';
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            // Davlat chegarasi
            var gAll = calm ? 1 : ease((t - 700) / 1200);
            ctx.strokeStyle = 'rgba(220,230,244,' + (.5 * gAll).toFixed(3) + ')'; ctx.lineWidth = 1; ctx.lineJoin = 'round';
            SH.forEach(function (poly) {
                ctx.beginPath();
                poly.forEach(function (q, j) { proj(q[0], 0, q[1], o); if (j) ctx.lineTo(o.x, o.y); else ctx.moveTo(o.x, o.y); });
                ctx.closePath(); ctx.stroke();
            });
            // Ustunlar: eng ko'p yozuv bor tumanlar
            ctx.globalCompositeOperation = 'lighter';
            (A === B ? [[B, 1]] : [[A, 1 - m], [B, m]]).forEach(function (z) {
                if (z[1] < .02) return;
                z[0].top.forEach(function (tp, j) {
                    if (j > (mobile ? 7 : 11)) return;
                    var top = (tp.h * HMAX + 34) * gAll;
                    proj(tp.p.x, 0, tp.p.z, o); proj(tp.p.x, top, tp.p.z, o2);
                    var gr = ctx.createLinearGradient(o.x, o.y, o2.x, o2.y);
                    gr.addColorStop(0, rgba(z[0].rgb, 0)); gr.addColorStop(1, rgba(z[0].rgb, (.8 * z[1]).toFixed(3)));
                    ctx.strokeStyle = gr; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o2.x, o2.y); ctx.stroke();
                    ctx.fillStyle = rgba([255, 255, 255], (.85 * z[1] * gAll).toFixed(3)); ctx.beginPath(); ctx.arc(o2.x, o2.y, 1.8, 0, 6.283); ctx.fill();
                });
            });
            // Tanlangan tuman: nur, halqa va karta
            if (!hover && !calm && now - hlAt > 3800 && gAll >= 1) { cyc = (cyc + 1) % Math.min(8, B.tour.length); hl = B.tour[cyc]; hlAt = now; }
            if (calm && !hl) hl = B.tour[0];
            var on = hover || hl;
            if (on && gAll > .5) {
                var top2 = (on.h * HMAX + 60) * gAll, ph = calm ? .4 : ((now - hlAt) % 1900) / 1900;
                proj(on.p.x, 0, on.p.z, o); proj(on.p.x, top2, on.p.z, o2);
                var gb = ctx.createLinearGradient(o.x, o.y, o2.x, o2.y);
                gb.addColorStop(0, rgba(rgb, .1)); gb.addColorStop(1, 'rgba(255,255,255,.95)');
                ctx.strokeStyle = gb; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o2.x, o2.y); ctx.stroke();
                for (var q = 0; q < 2; q++) {
                    var pr = (ph + q * .5) % 1, rad = 10 + pr * 46;
                    ctx.strokeStyle = rgba(rgb, (.75 * (1 - pr)).toFixed(3)); ctx.lineWidth = 1.2; ctx.beginPath();
                    for (var a2 = 0; a2 <= 28; a2++) { var an = a2 / 28 * 6.2832, oo = proj(on.p.x + Math.cos(an) * rad, 0, on.p.z + Math.sin(an) * rad, {}); if (a2) ctx.lineTo(oo.x, oo.y); else ctx.moveTo(oo.x, oo.y); }
                    ctx.stroke();
                }
                ctx.globalCompositeOperation = 'source-over';
                ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(o2.x, o2.y, 3.4, 0, 6.283); ctx.fill();
            }
            // Viloyat nomlari: ustma-ust tushsa nom suriladi, joy umuman bo'lmasa tushib qoladi
            ctx.globalCompositeOperation = 'source-over';
            ctx.font = '500 ' + (mobile ? 9.5 : 12) + 'px Manrope, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
            var la = calm ? 1 : ease((t - 1300) / 900), used = [], fh = mobile ? 12 : 15;
            if (la > 0) LABELS.forEach(function (g) {
                proj(g.x, 0, g.z, o);
                if (o.x < copyR) return;
                // Joy band bo'lsa — biroz pastroq, yuqoriroq yoki yonroqda
                var hw = ctx.measureText(g.name).width / 2 + 2, bb = null;
                (mobile ? [[0, 0], [0, 11], [0, -11], [14, 0], [-14, 0], [10, 11], [-10, -11], [10, -11], [-10, 11], [0, -21], [0, 21]] : [[0, 0], [0, 16], [0, -16], [0, 30], [0, -30]]).some(function (d) {
                    var b2 = [o.x + d[0] - hw, o.y + d[1] - fh * .6, o.x + d[0] + hw, o.y + d[1] + fh * .4];
                    if (used.some(function (q) { return b2[0] < q[2] && b2[2] > q[0] && b2[1] < q[3] && b2[3] > q[1]; })) return false;
                    bb = b2; return true;
                });
                if (!bb) return;
                used.push(bb);
                var lx = (bb[0] + bb[2]) / 2, ly = bb[1] + fh * .6 + 4;
                ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(11,13,18,' + (.8 * la).toFixed(3) + ')'; ctx.strokeText(g.name, lx, ly);
                ctx.fillStyle = 'rgba(236,240,246,' + (.86 * la).toFixed(3) + ')'; ctx.fillText(g.name, lx, ly);
            });
            if (!calm && running) raf = requestAnimationFrame(frame);
        }
        function kick() { if (!raf) raf = requestAnimationFrame(frame); }
        function show(k) {
            if (k === cur) return;
            from = cur; cur = k; morphT = performance.now(); hl = null; hover = null; cyc = -1; hlAt = 0;
            hero.dataset.sec = k; kick();
        }
        size();
        window.addEventListener('resize', function () { size(); kick(); });
        // Bo'lim ustiga kelganda xarita shu bo'lim yozuvlarini ko'rsatadi
        hero.querySelectorAll('.hdoor').forEach(function (d) {
            var go = function () { show(+d.dataset.sec); };
            d.addEventListener('pointerenter', go); d.addEventListener('focusin', go);
        });
        hero.addEventListener('pointermove', function (e) {
            var rc = hero.getBoundingClientRect(), mx = (e.clientX - rc.left) / rc.width, my = (e.clientY - rc.top) / rc.height;
            if (!calm && e.pointerType !== 'touch') { yawT = -.1 + (mx - .5) * .32; pitchT = PIT + (my - .5) * .1; }
            if (e.target.closest('a, button, .hero-copy, .hero-note')) { hover = null; hero.classList.remove('is-pick'); hero.title = ''; kick(); return; }
            var best = null, bd = 34 * 34, x = e.clientX - rc.left, y = e.clientY - rc.top;
            sets[cur].top.forEach(function (tp) { proj(tp.p.x, 0, tp.p.z, o); var dx = o.x - x, dy = o.y - y, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = tp; } });
            if (best !== hover) { hover = best; hlAt = performance.now(); }
            hero.classList.toggle('is-pick', !!hover);
            hero.title = hover ? hover.p.d.name_uz + ' — ' + F.n(hover.n) + ' ta yozuv' : '';
            kick();
        });
        hero.addEventListener('pointerleave', function () { hover = null; yawT = -.1; pitchT = PIT; hero.classList.remove('is-pick'); hero.title = ''; kick(); });
        hero.addEventListener('click', function (e) {
            if (!hover || e.target.closest('a, button')) return;
            var d = hover.p.d;
            location.href = hover.sec.href + '#/katalog?region=' + d.region_id + '&district=' + d.id;
        });
        if (calm) { kick(); return; }
        running = true;
        if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { running = es[0].isIntersecting && !document.hidden; kick(); }).observe(hero);
        document.addEventListener('visibilitychange', function () { running = !document.hidden && hero.getBoundingClientRect().bottom > 0; kick(); });
        kick();
    }

    /* ------------------------------------------------------------------ */
    /* Ishga tushirish                                                      */
    /* ------------------------------------------------------------------ */

    AB.sprite();
    document.body.classList.add('site', 'site-portal');
    document.getElementById('app').innerHTML = page();
    terrain();
    refresh();
    if (!calm) requestAnimationFrame(function () { document.querySelectorAll('[data-rv]').forEach(function (n) { n.classList.add('is-in'); }); });
    else document.querySelectorAll('[data-rv]').forEach(function (n) { n.classList.add('is-in'); });
})();
