/*
 * Chizmalar: rasm bo'lmagan analoglar uchun texnik chizma (fasad, yon ko'rinish, yer rejasi).
 * Chizma yozuvning o'zidan olinadi: qavatlar soni, analog turgan qavat (rang bilan), bino turi,
 * avtomobil kuzovi, texnika turi. Kirish sahifasidagi ikki katta chizma ham shu yerda.
 *   AB.Art.of(analog) → <svg>     AB.Art.hero('realestate' | 'vehicles') → <svg>
 * Chiziq turlari: a — asosiy kontur, b — mayda detal, d — o'lcham chizig'i, h — ajratilgan joy.
 */
(function () {
    'use strict';
    var AB = window.AB = window.AB || {};

    var f1 = function (n) { return Math.round(n * 10) / 10; };
    var R = function (x, y, w, h, c, r) { return '<rect x="' + f1(x) + '" y="' + f1(y) + '" width="' + f1(w) + '" height="' + f1(h) + '"' + (r ? ' rx="' + r + '"' : '') + ' class="' + (c || 'a') + '" pathLength="1"/>'; };
    var L = function (x1, y1, x2, y2, c) { return '<line x1="' + f1(x1) + '" y1="' + f1(y1) + '" x2="' + f1(x2) + '" y2="' + f1(y2) + '" class="' + (c || 'b') + '" pathLength="1"/>'; };
    var C = function (x, y, r, c) { return '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(r) + '" class="' + (c || 'a') + '" pathLength="1"/>'; };
    var P = function (d, c) { return '<path d="' + d + '" class="' + (c || 'a') + '" pathLength="1"/>'; };
    var rep = function (n, fn) { var s = ''; for (var i = 0; i < n; i++) s += fn(i); return s; };
    var T = function (x, y, text, anchor, c) { return '<text x="' + f1(x) + '" y="' + f1(y) + '" text-anchor="' + (anchor || 'middle') + '" class="' + (c || 't') + '">' + text + '</text>'; };
    var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

    /* ---------- Umumiy bo'laklar ------------------------------------------- */

    /** O'lcham chizig'i: uchlarida qiya kertik (chizmachilikdagidek) */
    function dimH(x1, x2, y, from) {
        var tick = function (x) { return L(x - 3, y + 3, x + 3, y - 3, 'd'); };
        return (from ? L(x1, from, x1, y + 5, 'd') + L(x2, from, x2, y + 5, 'd') : '') + L(x1 - 5, y, x2 + 5, y, 'd') + tick(x1) + tick(x2);
    }
    function dimV(x, y1, y2, n, from) {
        var tick = function (y) { return L(x - 3, y + 3, x + 3, y - 3, 'd'); }, s = L(x, y1 - 5, x, y2 + 5, 'd');
        for (var i = 0; i <= n; i++) s += tick(y2 - (y2 - y1) * i / n);
        return s + (from ? L(from, y1, x + 5, y1, 'd') + L(from, y2, x + 5, y2, 'd') : '');
    }
    /** Daraxt — arxitektura fasadidagidek */
    function tree(x, g, h) {
        var r = h * .34, cy = g - h + r;
        return L(x, g, x, cy - r * .35, 'b') + C(x, cy, r, 'b') + L(x, cy + r * .45, x - r * .5, cy, 'b') + L(x, cy + r * .15, x + r * .5, cy - r * .3, 'b') + L(x, cy + r * .7, x + r * .6, cy + r * .3, 'b');
    }
    function windows(x, y, w, h, cols, o) {
        o = o || {};
        var cw = w / cols, ww = cw * (o.k || .56), hh = h * (o.hk || .56), s = '';
        for (var i = 0; i < cols; i++) {
            var wx = x + i * cw + (cw - ww) / 2, wy = y + (h - hh) / 2;
            s += R(wx, wy, ww, hh, o.c || 'b');
            if (ww > 5 && h > 8) s += L(wx + ww / 2, wy, wx + ww / 2, wy + hh, o.c === 'h' ? 'hl' : 'b');
        }
        return s;
    }
    function wheel(x, y, r, spokes) {
        var s = C(x, y, r, 'a') + C(x, y, r * .62, 'b') + C(x, y, r * .16, 'b');
        for (var i = 0; i < (spokes || 5); i++) {
            var t = i / (spokes || 5) * Math.PI * 2 - Math.PI / 2;
            s += L(x + Math.cos(t) * r * .16, y + Math.sin(t) * r * .16, x + Math.cos(t) * r * .62, y + Math.sin(t) * r * .62, 'b');
        }
        return s;
    }
    /** Katta protektorli g'ildirak (traktor, yuklagich) */
    function lug(x, y, r) {
        return C(x, y, r, 'a') + C(x, y, r * .86, 'b') + C(x, y, r * .5, 'b') + C(x, y, r * .14, 'b') +
            rep(20, function (i) { var t = i / 20 * Math.PI * 2; return L(x + Math.cos(t) * r * .86, y + Math.sin(t) * r * .86, x + Math.cos(t + .12) * r, y + Math.sin(t + .12) * r, 'b'); }) +
            rep(6, function (i) { var t = i / 6 * Math.PI * 2; return C(x + Math.cos(t) * r * .32, y + Math.sin(t) * r * .32, r * .045, 'b'); });
    }
    /** Zanjirli yurish qismi */
    function tracks(x, y, w, h) {
        var r = h / 2, s = R(x, y, w, h, 'a', r) + R(x + 5, y + 5, w - 10, h - 10, 'b', r - 5);
        s += rep(Math.floor((w - h) / 8), function (i) { var tx = x + r + 4 + i * 8; return L(tx, y, tx, y + 5, 'b') + L(tx, y + h - 5, tx, y + h, 'b'); });
        s += C(x + r, y + r, r * .62, 'b') + C(x + r, y + r, r * .2, 'b') + C(x + w - r, y + r, r * .62, 'b') + C(x + w - r, y + r, r * .2, 'b');
        var n = Math.max(2, Math.floor((w - h * 2) / (h * .55)));
        return s + rep(n, function (i) { return C(x + h + (w - 2 * h) * (n === 1 ? .5 : i / (n - 1)), y + h - 5 - r * .26, r * .26, 'b'); });
    }
    var svg = function (w, h, body, cls) { return '<svg class="art' + (cls ? ' ' + cls : '') + '" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">' + body + '</svg>'; };

    /* ---------- Ko'chmas mulk ------------------------------------------------ */

    var G = 178, W = 320, H = 210; // yer chizig'i va kartochka chizmasi o'lchami
    var ground = function () { return L(14, G, W - 14, G, 'a'); };

    /** Ko'p qavatli bino: har bir qavat alohida chiziladi, analog qavati ajratiladi */
    function block(a, o) {
        var F = clamp(Number(a.floors_total) || o.floors, 1, 16), f = !a.detached && a.floor ? clamp(Number(a.floor), 1, F) : 0;
        var fh = Math.min(o.fh, 138 / F), w = o.w, x = (W - w) / 2, top = G - F * fh, s = '';
        s += R(x, top, w, F * fh, 'a');
        s += R(x - 4, top - 5, w + 8, 5, 'a');
        if (F > 3) s += R(x + w * .58, top - 15, w * .2, 10, 'a') + L(x + w * .64, top - 15, x + w * .64, top - 24, 'b');
        for (var i = 1; i <= F; i++) {
            var y = G - i * fh, on = i === f;
            if (i < F) s += L(x, y, x + w, y, 'b');
            if (on) s += R(x, y, w, fh, 'hb');
            if (i === 1 && o.lobby) {
                s += o.lobby(x, y, w, fh, on);
            } else s += windows(x + 4, y, w - 8, fh, o.cols, { k: o.k, hk: o.hk, c: on ? 'h' : 'b' });
            if (o.balcony && i > 1 && fh > 7) s += rep(Math.floor(o.cols / 3), function (k) {
                var bw = (w - 8) / o.cols, bx = x + 4 + bw * (k * 3 + 1) + 1; return R(bx, y + fh * .58, bw - 2, fh * .34, on ? 'h' : 'b') + L(bx + (bw - 2) / 3, y + fh * .58, bx + (bw - 2) / 3, y + fh * .92, on ? 'hl' : 'b') + L(bx + (bw - 2) * 2 / 3, y + fh * .58, bx + (bw - 2) * 2 / 3, y + fh * .92, on ? 'hl' : 'b');
            });
        }
        return ground() + tree(x - 26, G, 42) + tree(x + w + 22, G, 34) + tree(x + w + 42, G, 26) + s + dimV(x - 48, top, G, F, 0) + dimH(x, x + w, G + 16, G + 4);
    }
    function doorway(x, y, w, fh, c) {
        var dw = Math.min(16, w * .12), dx = x + w / 2 - dw;
        return R(dx, y + fh * .16, dw, fh * .84, c) + R(dx + dw, y + fh * .16, dw, fh * .84, c);
    }
    var glassLobby = function (x, y, w, fh, on) {
        var c = on ? 'h' : 'b', n = 8, cw = (w - 12) / n, s = '';
        for (var i = 0; i < n; i++) if (i !== 3 && i !== 4) s += R(x + 6 + i * cw + 1, y + fh * .14, cw - 2, fh * .86, c);
        return s + doorway(x, y, w, fh, c);
    };
    var homeLobby = function (x, y, w, fh, on) {
        var c = on ? 'h' : 'b';
        return windows(x + 4, y, w * .4, fh, 4, { c: c }) + windows(x + w * .6 - 4, y, w * .4, fh, 4, { c: c }) + doorway(x, y, w, fh, c) + R(x + w / 2 - 22, y - 1, 44, 3, 'a');
    };

    var ART = {
        apartment: function (a) { return block(a, { floors: 9, fh: 20, w: 150, cols: 9, balcony: true, k: .5, lobby: homeLobby }); },
        office: function (a) { return block(a, { floors: 6, fh: 24, w: 136, cols: 11, k: .84, hk: .74, lobby: glassLobby }); },
        retail: function (a) {
            var F = clamp(Number(a.floors_total) || 1, 1, 9), up = F - 1, f = !a.detached && a.floor ? Number(a.floor) : 0;
            var fh = up ? Math.min(24, 84 / up) : 0, w = 196, x = 62, gh = 58, top = G - gh, on = f === 1 || (!f && F === 1), s = '';
            for (var i = 1; i <= up; i++) {
                var y = top - i * fh, hot = f === i + 1;
                s += R(x, y, w, fh, 'a') + (hot ? R(x, y, w, fh, 'hb') : '') + windows(x + 6, y, w - 12, fh, 10, { c: hot ? 'h' : 'b' });
            }
            s += R(x - 3, top - up * fh - 5, w + 6, 5, 'a');
            s += R(x, top, w, gh, 'a') + (on ? R(x, top, w, gh, 'hb') : '');
            s += R(x + 8, top + 5, w - 16, 10, 'b');                                             // peshtaxta
            var aw = top + 18, n = 14, cw = (w - 8) / n;                                          // soyabon
            s += P('M' + (x + 6) + ',' + aw + 'H' + (x + w - 6) + 'L' + (x + w + 4) + ',' + (aw + 10) + 'H' + (x - 4) + 'Z', 'a');
            s += rep(n - 1, function (k) { return L(x + 6 + (w - 12) / n * (k + 1), aw, x - 4 + (w + 8) / n * (k + 1), aw + 10, 'b'); });
            s += rep(n, function (k) { var bx = x - 4 + (w + 8) / n * k; return P('M' + f1(bx) + ',' + (aw + 10) + 'q' + f1(cw / 2) + ',5 ' + f1((w + 8) / n) + ',0', 'b'); });
            var by = aw + 18, bh = G - by;
            [[x + 10, 62], [x + w - 72, 62]].forEach(function (v) {
                s += R(v[0], by, v[1], bh - 5, 'b') + L(v[0] + v[1] / 2, by, v[0] + v[1] / 2, by + bh - 5, 'b') + L(v[0] + 6, by + bh * .5, v[0] + 18, by + 4, 'b') + L(v[0] + v[1] / 2 + 6, by + bh * .6, v[0] + v[1] / 2 + 20, by + 4, 'b');
            });
            s += R(x + w / 2 - 17, by, 17, bh, 'b') + R(x + w / 2, by, 17, bh, 'b') + L(x + w / 2 - 4, by + bh * .45, x + w / 2 - 4, by + bh * .65, 'b') + L(x + w / 2 + 4, by + bh * .45, x + w / 2 + 4, by + bh * .65, 'b');
            return ground() + tree(34, G, 40) + tree(288, G, 46) + s + dimH(x, x + w, G + 16, G + 4);
        },
        nonresidential: function (a) {
            var F = clamp(Number(a.floors_total) || 2, 1, 9), fh = Math.min(30, 112 / F), w = 208, x = 56, top = G - 6 - F * fh, f = !a.detached && a.floor ? Number(a.floor) : 0, s = '';
            s += R(x - 6, G - 6, w + 12, 6, 'a') + R(x, top, w, F * fh, 'a') + R(x - 5, top - 6, w + 10, 6, 'a');
            for (var i = 1; i <= F; i++) {
                var y = G - 6 - i * fh, on = i === f;
                if (on) s += R(x, y, w, fh, 'hb');
                if (i < F) s += L(x, y, x + w, y, 'b');
                s += windows(x + 4, y, 64, fh, 4, { hk: .6, c: on ? 'h' : 'b' }) + windows(x + w - 68, y, 64, fh, 4, { hk: .6, c: on ? 'h' : 'b' });
            }
            var px = x + 72, pw = w - 144, ph = Math.min(F * fh, 62), pt = G - 6 - ph;             // ustunli kirish
            s += R(px, pt, pw, ph, 'a') + P('M' + (px - 6) + ',' + pt + 'L' + (px + pw / 2) + ',' + (pt - 17) + 'L' + (px + pw + 6) + ',' + pt + 'Z', 'a') + P('M' + (px + 8) + ',' + (pt - 3) + 'L' + (px + pw / 2) + ',' + (pt - 13) + 'L' + (px + pw - 8) + ',' + (pt - 3) + 'Z', 'b');
            s += rep(4, function (k) { var cx = px + 4 + k * (pw - 13) / 3; return R(cx, pt + 6, 5, ph - 9, 'a') + R(cx - 2, pt + 3, 9, 3, 'b') + R(cx - 2, G - 9, 9, 3, 'b'); });
            s += R(px + pw / 2 - 8, G - 6 - Math.min(26, ph - 14), 16, Math.min(26, ph - 14), 'b') + L(px + pw / 2, G - 6 - Math.min(26, ph - 14), px + pw / 2, G - 6, 'b');
            return ground() + tree(30, G, 44) + tree(292, G, 38) + s + dimH(x, x + w, G + 16, G + 4);
        },
        warehouse: function () {
            var x = 34, w = 252, e = 112, r = 78, s = '';
            s += P('M' + x + ',' + G + 'V' + e + 'L160,' + r + 'L' + (x + w) + ',' + e + 'V' + G + 'Z', 'a');
            s += P('M' + (x - 6) + ',' + (e + 2) + 'L160,' + (r - 6) + 'L' + (x + w + 6) + ',' + (e + 2), 'l');
            s += L(x, e + 4, x + w, e + 4, 'b') + rep(41, function (k) { var bx = x + 6 + k * 6; return L(bx, e + 4, bx, G, 'c'); });
            s += rep(8, function (k) { var tx = x + 14 + k * 32, t2 = tx + 16, yy = function (q) { return r + Math.abs(160 - q) / 126 * (e - r) + 5; }; return L(tx, e, t2, yy(t2), 'b') + L(t2, yy(t2), Math.min(tx + 32, x + w - 2), e, 'b'); });
            [52, 130, 208].forEach(function (dx, i) {
                s += R(dx, 132, 60, G - 132, i === 1 ? 'hf' : 'a') + rep(5, function (k) { return L(dx, 132 + (k + 1) * 7.6, dx + 60, 132 + (k + 1) * 7.6, i === 1 ? 'hl' : 'b'); }) + R(dx - 4, 127, 68, 5, 'a');
            });
            return ground() + s + dimH(x, x + w, G + 16, G + 4);
        },
        industrial: function () {
            var x = 30, s = '', n = 5, cw = 42, base = 112;
            s += R(252, 40, 13, G - 40, 'a') + R(249, 36, 19, 5, 'a') + L(252, 56, 265, 56, 'b') + L(252, 62, 265, 62, 'b') + L(252, 90, 265, 90, 'b') + P('M258,30c-7,-8 8,-10 2,-19', 'b') + P('M264,30c-4,-6 6,-8 4,-14', 'b');
            for (var i = 0; i < n; i++) {
                var sx = x + i * cw;
                s += P('M' + sx + ',' + base + 'L' + sx + ',' + (base - 28) + 'L' + (sx + cw) + ',' + base + 'Z', 'a') + L(sx + 4, base - 23, sx + 4, base - 2, 'b') + L(sx + 9, base - 19, sx + 9, base - 2, 'b') + L(sx, base - 14, sx + 14, base - 14, 'b');
            }
            s += R(x, base, n * cw, G - base, 'a') + R(x + 8, base + 10, n * cw - 16, 13, 'b') + rep(24, function (k) { return L(x + 8 + (n * cw - 16) / 25 * (k + 1), base + 10, x + 8 + (n * cw - 16) / 25 * (k + 1), base + 23, 'b'); });
            s += R(x + 14, 142, 44, G - 142, 'hf') + rep(4, function (k) { return L(x + 14, 142 + (k + 1) * 7.2, x + 58, 142 + (k + 1) * 7.2, 'hl'); });
            s += R(x + 78, 148, 12, G - 148, 'b') + windows(x + 104, 144, 98, 20, 5, { k: .7, hk: .9 });
            s += R(268, 118, 30, G - 118, 'a') + P('M268,118q15,-13 30,0', 'a') + L(268, 132, 298, 132, 'b') + L(268, 148, 298, 148, 'b') + L(268, 163, 298, 163, 'b');
            return ground() + s + dimH(x, x + n * cw, G + 16, G + 4);
        },
        house: function (a) {
            var F = clamp(Number(a.floors_total) || 1, 1, 3), fh = 40, w = 150, x = 78, top = G - 8 - F * fh * (F > 1 ? .86 : 1), s = '', h1 = (G - 8 - top) / F;
            s += R(206, top - 40, 14, 34, 'a') + R(203, top - 43, 20, 4, 'a');
            s += P('M' + (x - 14) + ',' + top + 'L' + (x + w / 2) + ',' + (top - 50) + 'L' + (x + w + 14) + ',' + top + 'Z', 'a');
            s += rep(5, function (k) { var t = (k + 1) / 6, y = top - 50 * (1 - t); return L(x + w / 2 - (w / 2 + 14) * t, y, x + w / 2 + (w / 2 + 14) * t, y, 'b'); });
            s += R(x, top, w, G - 8 - top, 'a') + R(x - 5, G - 8, w + 10, 8, 'a');
            for (var i = 0; i < F; i++) {
                var y = top + i * h1;
                if (i) s += L(x, y, x + w, y, 'b');
                s += [x + 14, x + w - 48].map(function (wx) { return R(wx, y + h1 * .24, 34, h1 * .46, i === F - 1 ? 'hf' : 'b') + L(wx + 17, y + h1 * .24, wx + 17, y + h1 * .7, i === F - 1 ? 'hl' : 'b') + R(wx - 2, y + h1 * .7, 38, 2.5, 'b'); }).join('');
            }
            s += R(x + w / 2 - 10, G - 8 - 29, 20, 29, 'a') + C(x + w / 2 + 6, G - 22, 1.1, 'b');
            var fence = function (fx, n) { return L(fx, G - 18, fx + n * 7, G - 18, 'b') + L(fx, G - 7, fx + n * 7, G - 7, 'b') + rep(n, function (k) { return P('M' + (fx + k * 7 + 1) + ',' + G + 'v-21l2,-3l2,3v21', 'b'); }); };
            return ground() + fence(20, 7) + fence(244, 8) + tree(44, G, 58) + tree(280, G, 48) + s + dimH(x, x + w, G + 16, G + 4);
        },
        land: function () {
            var pts = [[74, 60], [206, 40], [262, 120], [170, 172], [58, 138]], s = '';
            s += P('M14,40C70,20 120,52 190,18S290,20 306,34', 'b') + P('M14,74C40,58 46,70 60,66M276,96C290,84 296,90 306,84', 'b') + P('M14,192C90,176 150,200 306,150', 'a') + P('M14,206C96,190 156,214 306,166', 'a') + P('M22,199C94,183 154,207 300,159', 'ds');
            var d = 'M' + pts.map(function (p) { return p.join(','); }).join('L') + 'Z';
            s += P(d, 'hf') + '<clipPath id="land-clip"><path d="' + d + '"/></clipPath><g clip-path="url(#land-clip)">' + rep(22, function (k) { return L(20 + k * 13, 190, 110 + k * 13, 20, 'hd'); }) + '</g>';
            s += pts.map(function (p, i) { return C(p[0], p[1], 3.4, 'a') + L(p[0], p[1], p[0] + [-14, 10, 16, 4, -16][i], p[1] + [-12, -14, 2, 14, 8][i], 'b'); }).join('');
            s += tree(40, 118, 30) + tree(284, 78, 26) + P('M286,118l7,-22l7,22l-7,-5z', 'a');
            return s;
        }
    };

    /* ---------- Mashina va texnika -------------------------------------------- */

    function carBody(kind) {
        // [kontur, oyna, old/orqa eshik chiziqlari]
        var g = G - 12, K = {
            sedan: 'M36,' + (g - 4) + 'C32,' + (g - 14) + ' 34,' + (g - 26) + ' 44,' + (g - 33) + 'L86,' + (g - 40) + 'C104,' + (g - 58) + ' 122,' + (g - 68) + ' 146,' + (g - 69) + 'C178,' + (g - 70) + ' 198,' + (g - 62) + ' 218,' + (g - 43) + 'L264,' + (g - 37) + 'C280,' + (g - 34) + ' 288,' + (g - 24) + ' 287,' + (g - 4) + 'Z',
            hatch: 'M44,' + (g - 4) + 'C39,' + (g - 22) + ' 42,' + (g - 44) + ' 56,' + (g - 56) + 'C78,' + (g - 72) + ' 110,' + (g - 76) + ' 148,' + (g - 75) + 'C180,' + (g - 74) + ' 198,' + (g - 62) + ' 216,' + (g - 45) + 'L258,' + (g - 37) + 'C274,' + (g - 33) + ' 281,' + (g - 22) + ' 280,' + (g - 4) + 'Z',
            suv: 'M38,' + (g - 8) + 'C33,' + (g - 30) + ' 36,' + (g - 56) + ' 50,' + (g - 72) + 'C62,' + (g - 85) + ' 100,' + (g - 88) + ' 150,' + (g - 87) + 'C182,' + (g - 86) + ' 200,' + (g - 72) + ' 216,' + (g - 53) + 'L264,' + (g - 46) + 'C280,' + (g - 42) + ' 287,' + (g - 30) + ' 286,' + (g - 8) + 'Z',
            van: 'M40,' + (g - 6) + 'C37,' + (g - 40) + ' 38,' + (g - 84) + ' 50,' + (g - 92) + 'C66,' + (g - 99) + ' 170,' + (g - 98) + ' 204,' + (g - 94) + 'C224,' + (g - 90) + ' 244,' + (g - 62) + ' 254,' + (g - 48) + 'C274,' + (g - 42) + ' 282,' + (g - 32) + ' 281,' + (g - 6) + 'Z',
            pickup: 'M30,' + (g - 8) + 'L32,' + (g - 46) + 'H132L146,' + (g - 80) + 'C152,' + (g - 86) + ' 180,' + (g - 86) + ' 194,' + (g - 80) + 'C206,' + (g - 74) + ' 214,' + (g - 60) + ' 222,' + (g - 50) + 'L270,' + (g - 43) + 'C284,' + (g - 39) + ' 290,' + (g - 28) + ' 289,' + (g - 8) + 'Z'
        }, GL = {
            sedan: 'M98,' + (g - 42) + 'C112,' + (g - 56) + ' 126,' + (g - 63) + ' 147,' + (g - 64) + 'L149,' + (g - 42) + 'ZM155,' + (g - 64) + 'C178,' + (g - 64) + ' 192,' + (g - 57) + ' 206,' + (g - 42) + 'H156Z',
            hatch: 'M60,' + (g - 47) + 'C74,' + (g - 62) + ' 104,' + (g - 70) + ' 138,' + (g - 70) + 'V' + (g - 46) + 'ZM145,' + (g - 70) + 'C176,' + (g - 70) + ' 190,' + (g - 59) + ' 204,' + (g - 45) + 'L146,' + (g - 46) + 'Z',
            suv: 'M50,' + (g - 56) + 'C58,' + (g - 74) + ' 66,' + (g - 80) + ' 92,' + (g - 81) + 'V' + (g - 55) + 'ZM99,' + (g - 81) + 'H146V' + (g - 54) + 'L99,' + (g - 55) + 'ZM153,' + (g - 81) + 'C180,' + (g - 80) + ' 192,' + (g - 68) + ' 204,' + (g - 53) + 'L153,' + (g - 54) + 'Z',
            van: 'M48,' + (g - 58) + 'V' + (g - 86) + 'H104V' + (g - 57) + 'ZM111,' + (g - 86) + 'H166V' + (g - 56) + 'H111ZM173,' + (g - 87) + 'C200,' + (g - 87) + ' 216,' + (g - 78) + ' 240,' + (g - 52) + 'L173,' + (g - 55) + 'Z',
            pickup: 'M142,' + (g - 50) + 'L152,' + (g - 76) + 'C158,' + (g - 80) + ' 168,' + (g - 80) + ' 174,' + (g - 80) + 'V' + (g - 50) + 'ZM180,' + (g - 80) + 'C194,' + (g - 79) + ' 202,' + (g - 66) + ' 210,' + (g - 50) + 'H180Z'
        };
        var wx = { sedan: [84, 238], hatch: [88, 232], suv: [86, 236], van: [84, 232], pickup: [80, 242] }[kind], wr = kind === 'suv' || kind === 'pickup' ? 21 : 18, wy = G - wr;
        var arch = function (x) { return P('M' + (x - wr - 4) + ',' + (g - 5) + 'A' + (wr + 4) + ',' + (wr + 4) + ' 0 0 1 ' + (x + wr + 4) + ',' + (g - 5), 'a'); };
        var belt = { sedan: 40, hatch: 44, suv: 51, van: 52, pickup: 47 }[kind];
        return P(K[kind], 'a') + P(GL[kind], 'hf') +
            P('M' + (wx[0] + wr + 8) + ',' + (g - 12) + 'H' + (wx[1] - wr - 8), 'b') + P('M' + (kind === 'pickup' ? 136 : 60) + ',' + (g - belt + 9) + 'C130,' + (g - belt + 6) + ' 200,' + (g - belt + 7) + ' 262,' + (g - belt + 15), 'b') +
            P('M152,' + (g - belt) + 'V' + (g - 12) + (kind === 'pickup' ? '' : 'M104,' + (g - belt) + 'C106,' + (g - 26) + ' 108,' + (g - 22) + ' 112,' + (g - 12)) + 'M208,' + (g - belt + 2) + 'C212,' + (g - 28) + ' 208,' + (g - 20) + ' 206,' + (g - 12), 'b') +
            L(138, g - belt + 14, 147, g - belt + 14, 'b') + L(160, g - belt + 14, 169, g - belt + 14, 'b') +
            P('M' + (kind === 'sedan' ? 262 : 258) + ',' + (g - belt + 11) + 'l18,5c2,5 2,8 -1,8l-16,-4z', 'b') + P('M' + (kind === 'pickup' ? 32 : 40) + ',' + (g - belt + 14) + 'h9v10h-9', 'b') +
            (kind === 'pickup' ? L(34, g - 40, 130, g - 40, 'b') + L(132, g - 46, 132, g - 14, 'b') : '') +
            arch(wx[0]) + arch(wx[1]) + wheel(wx[0], wy, wr, 5) + wheel(wx[1], wy, wr, 5) + dimH(wx[0], wx[1], G + 16, G + 4);
    }
    var cabOver = function (x, g, h) { // kabinasi motor ustida — x: kabinaning orqa tomoni
        return P('M' + x + ',' + g + 'V' + (g - h) + 'H' + (x + 34) + 'C' + (x + 44) + ',' + (g - h) + ' ' + (x + 47) + ',' + (g - h + 6) + ' ' + (x + 50) + ',' + (g - h * .5) + 'L' + (x + 53) + ',' + (g - h * .3) + 'V' + g + 'Z', 'a') +
            P('M' + (x + 16) + ',' + (g - h * .52) + 'V' + (g - h + 9) + 'H' + (x + 34) + 'C' + (x + 40) + ',' + (g - h + 9) + ' ' + (x + 42) + ',' + (g - h + 14) + ' ' + (x + 45) + ',' + (g - h * .5) + 'Z', 'hf') +
            P('M' + (x + 12) + ',' + (g - h + 6) + 'V' + (g - 10) + 'H' + (x + 40) + 'L' + (x + 46) + ',' + (g - h * .46), 'b') + L(x + 17, g - h * .4, x + 24, g - h * .4, 'b') + R(x + 45, g - h * .24, 8, 7, 'b') + L(x + 12, g - 10, x + 53, g - 10, 'b') + P('M' + (x + 47) + ',' + (g - h * .78) + 'h7v15h-5', 'b');
    };
    function truck(a) {
        var t = String(a.body_type || '').toLowerCase(), g = G - 14, s = '';
        if (/tyagach|shatak/.test(t)) {
            s += cabOver(196, g, 92) + R(60, g - 12, 136, 7, 'a') + P('M92,' + (g - 12) + 'l6,-7h44l6,7', 'a') + R(150, g - 11, 34, 14, 'b') + R(184, g - 78, 8, 66, 'b') + L(186, g - 78, 186, g - 88, 'b');
            return ground() + s + wheel(84, G - 19, 19, 8) + wheel(126, G - 19, 19, 8) + wheel(226, G - 19, 19, 8) + dimH(105, 226, G + 16, G + 4);
        }
        s += cabOver(228, g, 84) + R(24, g - 10, 204, 7, 'a') + R(146, g - 4, 34, 11, 'b') + R(186, g - 6, 20, 13, 'b', 3);
        if (/samosval/.test(t)) s += P('M22,' + (g - 16) + 'L30,' + (g - 72) + 'H208L222,' + (g - 84) + 'H236V' + (g - 79) + 'H226L212,' + (g - 16) + 'Z', 'a') + rep(6, function (k) { return L(52 + k * 26, g - 72, 50 + k * 26, g - 16, 'b'); }) + L(29, g - 63, 210, g - 63, 'b') + L(200, g - 10, 188, g - 34, 'b');
        else if (/bortli|manip/.test(t)) s += R(24, g - 42, 198, 32, 'a') + rep(5, function (k) { return L(24 + 33 * (k + 1), g - 42, 24 + 33 * (k + 1), g - 10, 'b'); }) + L(24, g - 31, 222, g - 31, 'b') + L(24, g - 21, 222, g - 21, 'b') +
            (/manip/.test(t) ? R(206, g - 70, 12, 28, 'a') + P('M212,' + (g - 70) + 'L206,' + (g - 112) + 'L120,' + (g - 98) + 'L118,' + (g - 78), 'l') + P('M118,' + (g - 78) + 'v8c6,0 6,8 0,8', 'b') : '');
        else if (/sisterna/.test(t)) s += R(22, g - 62, 200, 50, 'a', 24) + [62, 112, 162].map(function (x) { return L(x, g - 62, x, g - 12, 'b'); }).join('') + R(96, g - 69, 34, 7, 'a') + L(40, g - 37, 204, g - 37, 'b');
        else s += R(20, g - 98, 202, 88, 'a') + (/tent/.test(t) ? rep(9, function (k) { return L(20 + 20.2 * (k + 1), g - 98, 20 + 20.2 * (k + 1), g - 20, 'b'); }) + L(20, g - 20, 222, g - 20, 'b') : R(26, g - 92, 190, 76, 'b') + L(121, g - 92, 121, g - 16, 'b')) + (/refrij/.test(t) ? R(212, g - 96, 14, 34, 'a') + L(214, g - 88, 224, g - 88, 'b') + L(214, g - 82, 224, g - 82, 'b') + L(214, g - 76, 224, g - 76, 'b') : '');
        return ground() + s + wheel(66, G - 18, 18, 8) + wheel(106, G - 18, 18, 8) + wheel(250, G - 18, 18, 8) + dimH(86, 250, G + 16, G + 4);
    }
    function bus(a) {
        var mini = /mikro/i.test(a.body_type || ''), g = G - 11, x = mini ? 62 : 22, w = mini ? 200 : 276, h = mini ? 84 : 98, n = mini ? 4 : 7, s = '';
        s += mini ? P('M62,' + g + 'V' + (g - 74) + 'Q62,' + (g - 84) + ' 74,' + (g - 84) + 'H204C224,' + (g - 84) + ' 234,' + (g - 66) + ' 244,' + (g - 46) + 'C258,' + (g - 42) + ' 263,' + (g - 34) + ' 262,' + g + 'Z', 'a') : R(x, g - h, w, h, 'a', 9);
        if (!mini) s += R(x + 40, g - h - 8, 74, 8, 'a', 2) + R(x + 170, g - h - 6, 44, 6, 'a', 2);
        var cw = (w - (mini ? 58 : 30)) / n;
        s += rep(n, function (k) { return R(x + 8 + k * cw, g - h + 13, cw - 5, h * .37, 'hf', 2); });
        s += mini ? P('M' + (x + 152) + ',' + (g - 71) + 'C216,' + (g - 71) + ' 222,' + (g - 60) + ' 232,' + (g - 42) + 'H' + (x + 152) + 'Z', 'hf') : R(x + w - 20, g - h + 12, 14, 48, 'hf', 2);
        s += L(x, g - h * .36, mini ? 256 : x + w, g - h * .36, 'b') + L(x, g - h * .2, mini ? 262 : x + w, g - h * .2, 'b');
        s += mini ? R(x + 8 + 2 * cw, g - h + 9, cw * 2 - 4, h - 16, 'b') : R(x + 8 + 2 * cw + 1, g - h + 9, cw - 6, h - 15, 'a') + L(x + 8 + 2.45 * cw, g - h + 9, x + 8 + 2.45 * cw, g - 6, 'b') + R(x + w - 42, g - h + 9, 18, h - 15, 'a') + L(x + w - 33, g - h + 9, x + w - 33, g - 6, 'b');
        var w1 = mini ? 102 : 72, w2 = mini ? 224 : 234, r = mini ? 17 : 19;
        s += [w1, w2].map(function (q) { return P('M' + (q - r - 4) + ',' + g + 'A' + (r + 4) + ',' + (r + 4) + ' 0 0 1 ' + (q + r + 4) + ',' + g, 'a') + wheel(q, G - r, r, 8); }).join('');
        return ground() + s + dimH(w1, w2, G + 16, G + 4);
    }
    function excavator(dx, g, k) { // dx,g — surish va yer chizig'i, k — masshtab (asl o'lcham 660×300)
        var s = tracks(70, 240, 258, 60) + R(160, 226, 78, 14, 'a');
        s += P('M66,222V164Q66,140 92,138L176,134V222Z', 'a') + P('M78,222V168Q78,154 92,152L176,149', 'b') + R(120, 168, 44, 34, 'b') + rep(6, function (i) { return L(120, 173 + i * 5, 164, 173 + i * 5, 'b'); }) + R(132, 112, 9, 24, 'a') + P('M130,112q6,-6 13,-3', 'b');
        s += P('M176,222V146H252V222Z', 'a') + L(176, 160, 252, 160, 'b') + L(214, 160, 214, 222, 'b') + L(182, 190, 190, 190, 'b') + L(220, 190, 228, 190, 'b') + P('M180,146v-12h60v12', 'b');
        // strela, tirsak, cho'mich — kabinadan oldin chiziladi; har biri o'z bo'g'ini atrofida buriladi
        s += '<g class="j j1">' + P('M300,214C330,160 366,92 404,44Q422,24 448,32L560,78Q572,86 567,98Q561,109 547,106L450,82Q434,78 424,92C392,140 360,186 330,226Q314,236 303,229Q294,224 300,214Z', 'a');
        s += P('M318,212C346,166 380,104 412,64Q426,50 446,56L548,94', 'b') + C(314, 218, 7, 'a') + C(558, 92, 7, 'a') + C(314, 218, 2, 'b') + C(558, 92, 2, 'b') + C(416, 98, 4.5, 'a') + C(430, 24, 4.5, 'a');
        s += '<g class="j j2">' + P('M516,36L540,30L574,84L628,218Q632,232 620,236Q608,238 602,226L548,108Z', 'a') + P('M536,46L562,98L612,220', 'b') + C(528, 38, 4, 'a') + C(616, 226, 5, 'a');
        s += P('M566,62L604,158', 'cy') + P('M599,146L614,184', 'l') + C(566, 62, 4, 'a') + P('M614,184L596,198M614,184L640,208', 'l') + C(614, 184, 4, 'a');
        s += '<g class="j j3">' + P('M600,220L646,204C672,226 676,268 648,292C626,308 590,306 566,296L562,284L590,270Q606,256 600,220Z', 'a') + P('M612,226L640,216C660,236 662,264 640,282C622,296 596,296 576,290', 'b') + rep(4, function (i) { return P('M' + (562 + i * 1) + ',' + (284 + i * 3.4) + 'l-13,' + (3 + i) + 'l12,3', 'b'); }) + '</g></g></g>';
        s += '<g class="cyl cyl1">' + P('M346,226L406,118', 'cy') + P('M394,140L416,98', 'l') + '</g>' + C(346, 226, 4.5, 'a') + '<g class="cyl cyl2">' + P('M430,24L498,32', 'cy') + P('M488,31L526,36', 'l') + '</g>';
        // kabina
        s += P('M246,222V106Q247,90 262,90H306Q319,90 323,102L342,182V222Z', 'a') + P('M256,176V108Q256,100 264,100H288V176Z', 'hf') + P('M295,100H304Q312,100 315,108L331,176H295Z', 'hf') + P('M256,182H288V214H256Z', 'b') + L(288, 100, 288, 214, 'b') + L(262, 196, 270, 196, 'b') + P('M268,176v-26q0,-6 6,-6h4v32', 'b') + R(252, 84, 54, 6, 'a') + P('M298,214v-30h30', 'b');
        return '<g class="exc" transform="translate(' + dx + ',' + (g - 300 * k) + ') scale(' + k + ')">' + s + '</g>';
    }
    function special(a) {
        var t = String(a.body_type || '').toLowerCase(), g = G, s = '';
        if (/kran/.test(t)) {
            s += R(26, g - 34, 218, 12, 'a') + cabOver(236, g - 14, 56) + R(96, g - 60, 62, 26, 'a') + R(78, g - 66, 32, 32, 'a') + P('M84,' + (g - 48) + 'v-12h18v12z', 'hf');
            s += P('M106,' + (g - 58) + 'L268,' + (g - 142) + 'L273,' + (g - 133) + 'L114,' + (g - 48) + 'Z', 'a') + P('M214,' + (g - 114) + 'L300,' + (g - 158) + 'L303,' + (g - 152) + 'L218,' + (g - 106), 'a') + P('M140,' + (g - 46) + 'L176,' + (g - 88), 'cy') + L(301, g - 155, 301, g - 96, 'b') + P('M297,' + (g - 96) + 'h8v7h-8zM301,' + (g - 89) + 'c7,2 5,10 -1,9', 'b');
            s += [48, 84, 196, 226].map(function (x) { return wheel(x, g - 15, 15, 8); }).join('') + P('M128,' + (g - 22) + 'v22m-8,0h16', 'l') + P('M168,' + (g - 22) + 'v22m-8,0h16', 'l');
            return ground() + s + dimH(48, 262, G + 16, G + 4);
        }
        if (/buldozer/.test(t)) {
            s += tracks(66, g - 44, 158, 44) + P('M70,' + (g - 46) + 'V' + (g - 80) + 'H124V' + (g - 46) + 'Z', 'a') + P('M124,' + (g - 46) + 'V' + (g - 88) + 'H210Q218,' + (g - 88) + ' 220,' + (g - 80) + 'V' + (g - 46) + 'Z', 'a') + rep(7, function (k) { return L(176 + k * 5.5, g - 78, 176 + k * 5.5, g - 54, 'b'); }) + R(152, g - 108, 7, 20, 'a');
            s += P('M78,' + (g - 80) + 'L84,' + (g - 126) + 'H126L132,' + (g - 88) + 'H124V' + (g - 80) + 'Z', 'a') + P('M86,' + (g - 86) + 'L90,' + (g - 118) + 'H102V' + (g - 86) + 'ZM107,' + (g - 118) + 'H121L126,' + (g - 88) + 'H107Z', 'hf') + R(78, g - 132, 56, 6, 'a');
            s += P('M252,' + (g - 62) + 'C238,' + (g - 44) + ' 238,' + (g - 18) + ' 258,' + g + 'L264,' + (g - 2) + 'C248,' + (g - 20) + ' 248,' + (g - 44) + ' 260,' + (g - 62) + 'Z', 'a') + P('M142,' + (g - 20) + 'H244', 'cy') + P('M196,' + (g - 66) + 'L246,' + (g - 34), 'cy') + P('M66,' + (g - 34) + 'L44,' + (g - 42) + 'V' + (g - 4) + 'l-8,6', 'l');
            return ground() + s + dimH(88, 202, G + 16, G + 4);
        }
        if (/yuklagich/.test(t) && !/ekskavator/.test(t) || /pogruz|forklift/.test(t)) {
            s += P('M52,' + (g - 34) + 'V' + (g - 74) + 'Q52,' + (g - 84) + ' 64,' + (g - 84) + 'L124,' + (g - 88) + 'V' + (g - 34) + 'Z', 'a') + rep(6, function (k) { return L(60, g - 74 + k * 6, 92, g - 74 + k * 6, 'b'); }) + R(84, g - 106, 7, 20, 'a') + P('M124,' + (g - 34) + 'V' + (g - 88) + 'H172L184,' + (g - 34) + 'Z', 'a');
            s += P('M120,' + (g - 88) + 'L124,' + (g - 136) + 'H164L174,' + (g - 88) + 'Z', 'a') + P('M127,' + (g - 93) + 'L130,' + (g - 129) + 'H142V' + (g - 93) + 'ZM147,' + (g - 129) + 'H159L167,' + (g - 93) + 'H147Z', 'hf') + R(118, g - 142, 54, 6, 'a');
            s += P('M166,' + (g - 80) + 'L178,' + (g - 88) + 'L262,' + (g - 40) + 'L258,' + (g - 28) + 'L246,' + (g - 32) + 'Z', 'a') + P('M172,' + (g - 50) + 'L226,' + (g - 56), 'cy') + P('M252,' + (g - 44) + 'L262,' + (g - 48) + 'C256,' + (g - 30) + ' 262,' + (g - 12) + ' 302,' + (g - 4) + 'L300,' + g + 'H258C246,' + (g - 12) + ' 244,' + (g - 32) + ' 252,' + (g - 44) + 'Z', 'a');
            return ground() + s + lug(84, g - 30, 30) + lug(194, g - 30, 30) + dimH(84, 194, G + 16, G + 4);
        }
        if (/ekskavator-yuk/.test(t)) {
            s += P('M96,' + (g - 34) + 'V' + (g - 70) + 'H206V' + (g - 34) + 'Z', 'a') + P('M110,' + (g - 70) + 'L114,' + (g - 122) + 'H160L170,' + (g - 70) + 'Z', 'a') + P('M117,' + (g - 76) + 'L120,' + (g - 115) + 'H136V' + (g - 76) + 'ZM141,' + (g - 115) + 'H156L163,' + (g - 76) + 'H141Z', 'hf') + R(108, g - 128, 60, 6, 'a') + R(176, g - 92, 6, 22, 'a');
            s += P('M188,' + (g - 66) + 'L244,' + (g - 36) + 'L250,' + (g - 24), 'ct') + P('M250,' + (g - 40) + 'C244,' + (g - 24) + ' 252,' + (g - 6) + ' 286,' + (g - 3) + 'V' + g + 'H246C234,' + (g - 14) + ' 238,' + (g - 34) + ' 246,' + (g - 42) + 'Z', 'a');
            s += P('M102,' + (g - 44) + 'L70,' + (g - 116) + 'L34,' + (g - 84) + 'L40,' + (g - 34), 'ct') + P('M30,' + (g - 36) + 'H54C56,' + (g - 16) + ' 46,' + (g - 8) + ' 28,' + (g - 12) + 'Z', 'a');
            return ground() + s + lug(114, g - 28, 28) + lug(212, g - 20, 20) + dimH(114, 212, G + 16, G + 4);
        }
        return ground() + excavator(16, G, .44) + dimH(58, 148, G + 16, G + 4);
    }
    function agri(a) {
        var t = String(a.body_type || '').toLowerCase(), g = G, s = '';
        if (/kombayn|paxta/.test(t)) {
            s += P('M58,' + (g - 34) + 'V' + (g - 98) + 'L74,' + (g - 108) + 'H182V' + (g - 34) + 'Z', 'a') + P('M78,' + (g - 108) + 'L70,' + (g - 126) + 'H164L158,' + (g - 108), 'a') + L(58, g - 72, 182, g - 72, 'b') + R(72, g - 98, 40, 18, 'b') + rep(5, function (k) { return L(80 + k * 6, g - 98, 80 + k * 6, g - 80, 'b'); }) + L(120, g - 98, 120, g - 40, 'b');
            s += P('M180,' + (g - 40) + 'V' + (g - 120) + 'H212Q224,' + (g - 120) + ' 226,' + (g - 108) + 'L232,' + (g - 66) + 'V' + (g - 40) + 'Z', 'a') + P('M188,' + (g - 72) + 'V' + (g - 112) + 'H211Q217,' + (g - 112) + ' 219,' + (g - 104) + 'L224,' + (g - 72) + 'Z', 'hf') + R(176, g - 126, 52, 6, 'a');
            s += P('M222,' + (g - 48) + 'L258,' + (g - 22) + 'L252,' + (g - 10) + 'L214,' + (g - 30) + 'Z', 'a') + P('M250,' + (g - 30) + 'V' + (g - 6) + 'H300', 'l') + C(278, g - 32, 20, 'b') + rep(6, function (i) { var q = i / 6 * Math.PI * 2; return L(278, g - 32, 278 + Math.cos(q) * 20, g - 32 + Math.sin(q) * 20, 'b'); }) + P('M150,' + (g - 122) + 'L60,' + (g - 146) + 'l-10,8', 'ct');
            return ground() + s + lug(176, g - 30, 30) + lug(78, g - 19, 19) + dimH(78, 176, G + 16, G + 4);
        }
        s += P('M142,' + (g - 46) + 'V' + (g - 86) + 'L238,' + (g - 80) + 'Q252,' + (g - 78) + ' 253,' + (g - 64) + 'V' + (g - 40) + 'H160Z', 'a') + rep(6, function (k) { return L(192 + k * 7, g - 72, 192 + k * 7, g - 52, 'b'); }) + L(146, g - 76, 250, g - 71, 'b') + R(246, g - 66, 9, 20, 'b') + R(206, g - 112, 6, 29, 'a') + P('M204,' + (g - 112) + 'q5,-5 10,-2', 'b');
        s += P('M78,' + (g - 76) + 'L84,' + (g - 138) + 'H136L150,' + (g - 84) + 'V' + (g - 50) + 'H110Z', 'a') + P('M86,' + (g - 82) + 'L91,' + (g - 130) + 'H110V' + (g - 82) + 'ZM116,' + (g - 130) + 'H131L142,' + (g - 84) + 'V' + (g - 80) + 'H116Z', 'hf') + R(78, g - 144, 64, 6, 'a') + L(92, g - 144, 92, g - 150, 'b') + P('M120,' + (g - 72) + 'h22m-22,10h24', 'b');
        s += P('M60,' + (g - 46) + 'C62,' + (g - 84) + ' 100,' + (g - 94) + ' 124,' + (g - 76), 'l') + P('M44,' + (g - 30) + 'H28V' + (g - 20), 'l');
        return ground() + s + lug(94, g - 40, 40) + lug(226, g - 24, 24) + dimH(94, 226, G + 16, G + 4);
    }
    function machinery(a) {
        var t = String(a.body_type || '').toLowerCase(), g = G, s = '';
        if (/liniya|qadoq/.test(t)) {
            s += R(18, g - 46, 284, 10, 'a') + rep(23, function (k) { return C(26 + k * 12, g - 41, 3.4, 'b'); }) + [34, 106, 214, 286].map(function (x) { return R(x - 3, g - 36, 6, 36, 'a') + L(x - 8, g, x + 8, g, 'l'); }).join('');
            s += R(64, g - 112, 70, 66, 'a') + R(72, g - 104, 54, 34, 'hf') + L(99, g - 104, 99, g - 70, 'hl') + R(186, g - 122, 62, 76, 'a') + R(194, g - 114, 30, 22, 'hf') + C(236, g - 108, 3, 'b') + C(236, g - 98, 3, 'b') + P('M196,' + (g - 122) + 'L204,' + (g - 142) + 'H230L238,' + (g - 122) + 'Z', 'a');
            s += [30, 148, 164, 262, 278].map(function (x) { return P('M' + x + ',' + (g - 46) + 'v-14l3,-4v-5h5v5l3,4v14z', 'b'); }).join('');
            return ground() + s + dimH(34, 286, G + 16, G + 4);
        }
        s += P('M44,' + (g - 8) + 'V' + (g - 106) + 'L62,' + (g - 128) + 'H214V' + (g - 8) + 'Z', 'a') + R(40, g - 8, 244, 8, 'a') + P('M60,' + (g - 100) + 'L72,' + (g - 114) + 'H172V' + (g - 42) + 'H60Z', 'hf') + L(116, g - 114, 116, g - 42, 'hl') + P('M100,' + (g - 112) + 'v22h30v-22', 'b') + R(109, g - 90, 12, 14, 'b') + L(115, g - 76, 115, g - 66, 'l') + R(82, g - 60, 66, 6, 'b') + R(94, g - 54, 42, 12, 'b') + L(112, g - 34, 112, g - 24, 'b') + L(120, g - 34, 120, g - 24, 'b');
        s += R(214, g - 118, 66, 110, 'a') + R(224, g - 106, 40, 30, 'b') + P('M228,' + (g - 84) + 'l8,-9l7,5l9,-12l7,7', 'hl') + rep(3, function (i) { return rep(4, function (j) { return R(225 + j * 10, g - 66 + i * 9, 6, 5, 'b'); }); }) + C(272, g - 52, 3.4, 'b') + rep(5, function (k) { return L(224, g - 30 + k * 4, 270, g - 30 + k * 4, 'b'); }) + R(184, g - 100, 18, 70, 'b') + L(188, g - 70, 188, g - 56, 'l');
        return ground() + s + dimH(44, 280, G + 16, G + 4);
    }
    function equipment(a) {
        var g = G, t = String(a.body_type || '').toLowerCase(), s = '';
        if (/sovut|server/.test(t)) {
            s += [46, 162].map(function (x) {
                return R(x, g - 112, 108, 104, 'a') + C(x + 54, g - 64, 38, 'a') + C(x + 54, g - 64, 30, 'b') + C(x + 54, g - 64, 20, 'b') + C(x + 54, g - 64, 7, 'hf') + rep(6, function (i) { var q = i / 6 * Math.PI * 2; return P('M' + f1(x + 54 + Math.cos(q) * 7) + ',' + f1(g - 64 + Math.sin(q) * 7) + 'Q' + f1(x + 54 + Math.cos(q + .5) * 24) + ',' + f1(g - 64 + Math.sin(q + .5) * 24) + ' ' + f1(x + 54 + Math.cos(q + .3) * 37) + ',' + f1(g - 64 + Math.sin(q + .3) * 37), 'b'); }) + R(x + 8, g - 8, 14, 8, 'a') + R(x + 86, g - 8, 14, 8, 'a');
            }).join('');
            return ground() + s + dimH(46, 270, G + 16, G + 4);
        }
        s += R(34, g - 10, 252, 10, 'a') + P('M44,' + (g - 10) + 'V' + (g - 92) + 'Q44,' + (g - 104) + ' 56,' + (g - 104) + 'H264Q276,' + (g - 104) + ' 276,' + (g - 92) + 'V' + (g - 10) + 'Z', 'a') + [104, 160, 216].map(function (x) { return L(x, g - 98, x, g - 10, 'b'); }).join('') + L(44, g - 94, 276, g - 94, 'b');
        s += R(54, g - 84, 40, 60, 'b') + rep(11, function (k) { return L(54, g - 79 + k * 5, 94, g - 79 + k * 5, 'b'); }) + R(114, g - 84, 36, 60, 'b') + R(170, g - 84, 36, 60, 'b') + L(143, g - 58, 143, g - 48, 'l') + L(177, g - 58, 177, g - 48, 'l') + R(226, g - 84, 40, 26, 'hf') + C(236, g - 46, 4, 'b') + C(248, g - 46, 4, 'b') + C(260, g - 46, 4, 'b') + R(232, g - 36, 28, 10, 'b') + R(78, g - 122, 10, 18, 'a') + P('M76,' + (g - 122) + 'q8,-7 15,-3', 'b') + P('M148,' + (g - 104) + 'q12,-16 24,0', 'l');
        return ground() + s + dimH(44, 276, G + 16, G + 4);
    }
    ART.car = function (a) {
        var t = String(a.body_type || '').toLowerCase();
        return ground() + carBody(/xetch|hatch|хэтч/.test(t) ? 'hatch' : /suv|kross|yo'ltan|кросс/.test(t) ? 'suv' : /mini|van|univers/.test(t) ? 'van' : /pikap|пикап/.test(t) ? 'pickup' : 'sedan');
    };
    ART.truck = truck; ART.bus = bus; ART.special_vehicles = special; ART.agricultural = agri; ART.machinery = machinery; ART.equipment = equipment;

    /* ---------- Kirish sahifasidagi katta chizmalar ----------------------------- */

    function heroBuilding() {
        var g = 340, s = '';
        // chapdagi do'kon
        s += R(64, g - 92, 150, 92, 'a') + R(58, g - 99, 162, 7, 'a') + R(74, g - 84, 130, 16, 'b') + P('M70,' + (g - 62) + 'H208L218,' + (g - 48) + 'H60Z', 'a') + rep(11, function (k) { return L(70 + 11.5 * (k + 1), g - 62, 60 + 13.2 * (k + 1), g - 48, 'b'); });
        s += R(74, g - 40, 48, 34, 'b') + R(156, g - 40, 48, 34, 'b') + R(126, g - 40, 13, 40, 'b') + R(139, g - 40, 13, 40, 'b') + L(80, g - 18, 94, g - 36, 'b') + L(164, g - 16, 180, g - 36, 'b');
        // markazdagi minora
        var x = 246, w = 178, F = 13, fh = 21.5, top = g - 20 - F * fh;
        s += R(x, top, w, g - top, 'a') + R(x - 5, top - 7, w + 10, 7, 'a') + R(x + 34, top - 24, 46, 17, 'a') + L(x + 104, top - 7, x + 104, top - 38, 'a') + L(x + 98, top - 22, x + 110, top - 22, 'b') + L(x + 100, top - 30, x + 108, top - 30, 'b');
        for (var i = 0; i < F; i++) {
            var y = top + i * fh;
            s += (i ? L(x, y, x + w, y, 'b') : '') + '<g class="fl' + (i === 4 ? ' on' : '') + '" data-q="' + (F - i) + '">' + R(x, y, w, fh, 'hb') + windows(x + 6, y, w - 12, fh, 12, { k: .74, hk: .66, c: 'b' }) + '</g>';
        }
        s += L(x, g - 20, x + w, g - 20, 'b') + rep(10, function (k) { return k === 4 || k === 5 ? '' : R(x + 7 + k * 16.5, g - 17, 14, 17, 'b'); }) + R(x + 73, g - 18, 16, 18, 'a') + R(x + 89, g - 18, 16, 18, 'a') + R(x + 58, g - 23, 62, 5, 'a');
        // o'ngdagi arrasimon tomli sex
        var bx = 482, cw = 52;
        s += R(bx + 226, g - 150, 14, 150, 'a') + R(bx + 222, g - 155, 22, 6, 'a') + L(bx + 226, g - 132, bx + 240, g - 132, 'b') + L(bx + 226, g - 125, bx + 240, g - 125, 'b');
        for (var k = 0; k < 4; k++) { var sx = bx + k * cw; s += P('M' + sx + ',' + (g - 78) + 'V' + (g - 114) + 'L' + (sx + cw) + ',' + (g - 78) + 'Z', 'a') + L(sx + 5, g - 107, sx + 5, g - 81, 'b') + L(sx + 11, g - 103, sx + 11, g - 81, 'b') + L(sx, g - 96, sx + 18, g - 96, 'b'); }
        s += R(bx, g - 78, 4 * cw, 78, 'a') + R(bx + 10, g - 68, 4 * cw - 20, 17, 'b') + rep(27, function (q) { return L(bx + 10 + 7 * (q + 1), g - 68, bx + 10 + 7 * (q + 1), g - 51, 'b'); });
        s += R(bx + 16, g - 42, 56, 42, 'a') + rep(5, function (q) { return L(bx + 16, g - 42 + 7 * (q + 1), bx + 72, g - 42 + 7 * (q + 1), 'b'); }) + R(bx + 92, g - 34, 16, 34, 'b') + windows(bx + 122, g - 42, 84, 24, 4, { k: .74, hk: .9 });
        var lv = [0, 4, 8, 13].map(function (q) { var y = q === 0 ? g : g - 20 - q * fh; return L(x + w + 2, y, 470, y, 'd'); }).join('');
        s = tree(34, g, 84) + tree(232, g, 46) + tree(738, g, 62) + s;
        // balandlik belgilari, o'lchamlar va o'q doirachalari — haqiqiy fasad chizmasidagidek
        var mark = function (q) { var y = q === 0 ? g : g - 20 - q * fh; return P('M430,' + f1(y) + 'l-4,-5h8z', 'd') + T(437, y - 4, q === 0 ? '0,000' : '+' + (q * 3.3 + 3.6).toFixed(3).replace('.', ','), 'start'); };
        var axis = function (ax, name) { return L(ax, g + 20, ax, g + 33, 'd') + C(ax, g + 41, 8, 'd') + T(ax, g + 44, name); };
        s += [0, 4, 8, 13].map(mark).join('') + T(139, g + 16, '15 000') + T(x + w / 2, g + 16, '18 000') + T(bx + 2 * cw, g + 16, '21 600');
        s += axis(64, '1') + axis(214, '2') + axis(x, '3') + axis(x + w, '4') + axis(bx, '5') + axis(bx + 4 * cw, '6');
        s += rep(130, function (q) { return L(-600 + q * 15, g + 6, -594 + q * 15, g, 'c'); }) + L(-700, g, 1460, g, 'a');
        s += '<g class="lead" data-top="' + top + '" data-fh="' + fh + '" transform="translate(0 ' + f1(top + 4.5 * fh) + ')">' + P('M' + (x + 12) + ',0L' + (x - 34) + ',-24H' + (x - 160), 'd') + C(x + 12, 0, 2.2, 'd') + T(x - 160, -42, '9-qavat', 'start', 't t1') + T(x - 160, -30, 'baholanayotgan qavat', 'start') + '</g>';
        return svg(760, 394, s + lv + dimH(64, 214, g + 20, g + 8) + dimH(x, x + w, g + 20, g + 8) + dimH(bx, bx + 4 * cw, g + 20, g + 8), 'is-hero');
    }
    function heroExcavator() {
        var g = 340, s = excavator(40, g, 1);
        s += L(-700, g, 1460, g, 'a') + rep(130, function (q) { return L(-600 + q * 15, g + 6, -594 + q * 15, g, 'c'); });
        s += dimH(140, 338, g + 20, g + 8) + T(239, g + 16, '3 270') + dimH(96, 722, g + 40, 0) + L(96, g - 80, 96, g + 45, 'ds') + T(409, g + 36, '9 480');
        s += dimV(740, g - 292, g, 1, 0) + L(480, g - 292, 745, g - 292, 'ds') + '<g transform="translate(734 ' + (g - 146) + ') rotate(-90)">' + T(0, 0, '5 680') + '</g>';
        // ishchi radius yoyi va bo'g'in markazlari
        s += P('M354,' + (g - 82) + 'm-38,-330', 'd') + P('M' + (354 + 318) + ',' + (g - 250) + 'A360,360 0 0 1 ' + (354 + 358) + ',' + (g - 40), 'ds');
        var cr = function (p) { return L(p[0] - 14, p[1], p[0] + 14, p[1], 'd') + L(p[0], p[1] - 14, p[0], p[1] + 14, 'd'); };
        s += cr([354, g - 82]) + P('M182,' + (g - 112) + 'L214,' + (g - 262) + 'H96', 'd') + C(182, g - 112, 2, 'd') + T(96, g - 267, 'dvigatel, 148 o.k.', 'start');
        s += '<g class="fix">' + cr([598, g - 208]) + cr([656, g - 74]) + P('M614,' + (g - 30) + 'L548,' + (g - 66) + 'H452', 'd') + C(614, g - 30, 2, 'd') + T(452, g - 71, 'cho\'mich, 1,2 m³', 'start') + '</g>';
        return svg(760, 394, s, 'is-hero');
    }

    AB.Art = {
        has: function (cat) { return !!ART[cat]; },
        of: function (a) { var fn = ART[a && a.category]; return fn ? svg(W, H, fn(a)) : ''; },
        hero: function (id) { return id === 'vehicles' ? heroExcavator() : heroBuilding(); }
    };
})();
