/*
 * Analog rasmlari — umumiy bazada (Cloudflare R2): /api/photos/<id>/full va /thumb.
 * Yuklangan rasm brauzerning o'zida kichraytiriladi (eng katta tomoni 1600 px, JPEG ~80 %) va serverga yuboriladi.
 * Yozuvda faqat rasm id lari saqlanadi: analog.photos = ['p_…', …].
 * Umumiy bazagacha rasmlar shu brauzerning IndexedDB omborida turardi: "Serverga yuklash" ularni serverga o'tkazadi,
 * serverda topilmasa — o'sha eski nusxa ko'rsatiladi.
 */
(function () {
    'use strict';
    var AB = window.AB, U = AB.U;
    var DB_NAME = 'analog-photos', STORE = 'photos', MAX = 1600, THUMB = 520, QUALITY = 0.8;
    var dbp = null, cache = {};

    function db() {
        if (dbp) return dbp;
        dbp = new Promise(function (resolve, reject) {
            if (!window.indexedDB) { reject(new Error('IndexedDB yo\'q')); return; }
            var req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = function () { req.result.createObjectStore(STORE); };
            req.onsuccess = function () { resolve(req.result); };
            req.onerror = function () { reject(req.error); };
        });
        return dbp;
    }
    /** Shu brauzerdagi eski nusxa: { full, thumb } (data URL) yoki null. */
    function local(id) {
        return db().then(function (d) {
            return new Promise(function (resolve) {
                var req = d.transaction(STORE, 'readonly').objectStore(STORE).get(id);
                req.onsuccess = function () { resolve(req.result || null); };
                req.onerror = function () { resolve(null); };
            });
        }).then(null, function () { return null; });
    }
    function shrink(file, max) {
        return new Promise(function (resolve, reject) {
            var url = URL.createObjectURL(file), img = new Image();
            img.onload = function () {
                var k = Math.min(1, max / Math.max(img.width, img.height));
                var c = document.createElement('canvas');
                c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
                var g = c.getContext('2d');
                g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
                g.drawImage(img, 0, 0, c.width, c.height);
                URL.revokeObjectURL(url);
                resolve(c.toDataURL('image/jpeg', QUALITY));
            };
            img.onerror = function () { URL.revokeObjectURL(url); reject(new Error(file.name + ': rasm o\'qilmadi')); };
            img.src = url;
        });
    }
    function toBlob(dataUrl) {
        var m = /^data:([^;,]+)(;base64)?,(.*)$/.exec(dataUrl || '');
        if (!m) return null;
        var bin = m[2] ? atob(m[3]) : decodeURIComponent(m[3]), arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        return new Blob([arr], { type: m[1] });
    }
    function toDataUrl(blob) {
        return new Promise(function (resolve, reject) {
            var r = new FileReader();
            r.onload = function () { resolve(r.result); };
            r.onerror = function () { reject(r.error); };
            r.readAsDataURL(blob);
        });
    }
    /** rec: { full, thumb } (data URL) → serverga. */
    function send(id, rec) {
        var full = toBlob(rec.full), thumb = toBlob(rec.thumb || rec.full);
        if (!full) return Promise.reject(new Error('Rasm o\'qilmadi: ' + id));
        return Promise.all([
            AB.Api.call('PUT', '/photos/' + encodeURIComponent(id) + '/full', full),
            AB.Api.call('PUT', '/photos/' + encodeURIComponent(id) + '/thumb', thumb)
        ]);
    }
    /** Bir vaqtda n tadan. */
    function pool(list, n, fn) {
        var queue = list.slice(), workers = [];
        function next() { var x = queue.shift(); return x === undefined ? Promise.resolve() : fn(x).then(next); }
        for (var i = 0; i < n; i++) workers.push(next());
        return Promise.all(workers);
    }

    var P = AB.Photos = {
        url: function (id, size) { return AB.Api.base + '/photos/' + encodeURIComponent(id) + '/' + (size === 'full' ? 'full' : 'thumb'); },
        /** Faylni kichraytirib serverga yuklaydi → id. */
        add: function (file) {
            if (!/^image\//.test(file.type)) return Promise.reject(new Error(file.name + ': rasm emas'));
            var id = 'p_' + U.uid();
            return Promise.all([shrink(file, MAX), shrink(file, THUMB)]).then(function (pair) {
                var rec = { full: pair[0], thumb: pair[1] };
                return send(id, rec).then(function () { cache[id] = rec; return id; });
            });
        },
        /** Ko'rsatish uchun manba: { full, thumb } — yangi yuklangani xotiradan, qolgani server manzili. */
        get: function (id) { return Promise.resolve(cache[id] || { full: P.url(id, 'full'), thumb: P.url(id, 'thumb') }); },
        /** Zaxira nusxa uchun rasmlarning o'zi (data URL): { id: { full, thumb } }. */
        many: function (ids) {
            var out = {};
            var fetchOne = function (id, size) { return fetch(P.url(id, size)).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); }).then(toDataUrl); };
            return pool(ids, 4, function (id) {
                if (cache[id]) { out[id] = cache[id]; return Promise.resolve(); }
                return Promise.all([fetchOne(id, 'full'), fetchOne(id, 'thumb')]).then(
                    function (p) { out[id] = { full: p[0], thumb: p[1] }; },
                    function () { return local(id).then(function (rec) { if (rec) out[id] = { full: rec.full, thumb: rec.thumb }; }); });
            }).then(function () { return out; });
        },
        /** Zaxiradan tiklash: { id: { full, thumb } } rasmlarni serverga yuklaydi. */
        pushMany: function (map) {
            return pool(Object.keys(map).filter(function (id) { return /^p_[a-z0-9]+$/.test(id); }), 3, function (id) { return send(id, map[id]); });
        },
        /** Shu brauzerdagi eski rasmlarni serverga yuklaydi; brauzerda topilmaganlari o'tkazib yuboriladi. */
        pushLocal: function (ids) {
            return pool(ids, 3, function (id) { return local(id).then(function (rec) { return rec ? send(id, rec) : null; }); });
        },
        remove: function (id) { delete cache[id]; return AB.Api.call('DELETE', '/photos/' + encodeURIComponent(id)).then(null, function () { }); },
        /** <img data-photo="id" data-size="thumb|full"> larga rasmni qo'yadi. */
        hydrate: function (root) {
            (root || document).querySelectorAll('img[data-photo]:not([data-ready])').forEach(function (img) {
                img.setAttribute('data-ready', '1');
                var id = img.dataset.photo, size = img.dataset.size === 'full' ? 'full' : 'thumb';
                img.addEventListener('load', function () { img.classList.add('is-loaded'); }, { once: true });
                img.addEventListener('error', function () {
                    local(id).then(function (rec) {
                        if (rec) img.src = rec[size] || rec.full;
                        else if (img.closest('.ph')) img.closest('.ph').classList.add('is-missing');
                    });
                }, { once: true });
                img.src = cache[id] ? cache[id][size] : P.url(id, size);
            });
        }
    };
})();
