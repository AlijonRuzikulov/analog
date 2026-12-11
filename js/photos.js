/*
 * Analog rasmlari — brauzerning IndexedDB omborida (localStorage ga sig'maydi).
 * Yuklangan rasm brauzerning o'zida kichraytiriladi (eng katta tomoni 1600 px, JPEG ~80 %).
 * Yozuvda faqat rasm id lari saqlanadi: analog.photos = ['p_…', …].
 */
(function () {
    'use strict';
    var AB = window.AB, U = AB.U;
    var DB_NAME = 'analog-photos', STORE = 'photos', MAX = 1600, THUMB = 520, QUALITY = 0.8;
    var dbp = null, cache = {};

    function db() {
        if (dbp) return dbp;
        dbp = new Promise(function (resolve, reject) {
            if (!window.indexedDB) { reject(new Error('Brauzer rasm saqlashni qo\'llamaydi (IndexedDB yo\'q).')); return; }
            var req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = function () { req.result.createObjectStore(STORE); };
            req.onsuccess = function () { resolve(req.result); };
            req.onerror = function () { reject(req.error); };
        });
        return dbp;
    }
    function tx(mode, fn) {
        return db().then(function (d) {
            return new Promise(function (resolve, reject) {
                var t = d.transaction(STORE, mode), st = t.objectStore(STORE), out;
                out = fn(st);
                t.oncomplete = function () { resolve(out && 'result' in out ? out.result : out); };
                t.onerror = function () { reject(t.error); };
            });
        });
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

    var P = AB.Photos = {
        /** Faylni kichraytirib saqlaydi → id. */
        add: function (file) {
            if (!/^image\//.test(file.type)) return Promise.reject(new Error(file.name + ': rasm emas'));
            var id = 'p_' + U.uid();
            return Promise.all([shrink(file, MAX), shrink(file, THUMB)]).then(function (pair) {
                return tx('readwrite', function (st) { st.put({ full: pair[0], thumb: pair[1], at: Date.now() }, id); }).then(function () {
                    cache[id] = { full: pair[0], thumb: pair[1] };
                    return id;
                });
            });
        },
        putRaw: function (id, rec) { cache[id] = rec; return tx('readwrite', function (st) { st.put(rec, id); }); },
        get: function (id) {
            if (cache[id]) return Promise.resolve(cache[id]);
            return tx('readonly', function (st) { return st.get(id); }).then(function (rec) { if (rec) cache[id] = rec; return rec || null; }).catch(function () { return null; });
        },
        many: function (ids) {
            var out = {};
            return Promise.all(ids.map(function (id) { return P.get(id).then(function (r) { if (r) out[id] = r; }); })).then(function () { return out; });
        },
        remove: function (id) { delete cache[id]; return tx('readwrite', function (st) { st['delete'](id); }).catch(function () { }); },
        /** <img data-photo="id" data-size="thumb|full"> larga rasmni qo'yadi. */
        hydrate: function (root) {
            (root || document).querySelectorAll('img[data-photo]:not([data-ready])').forEach(function (img) {
                img.setAttribute('data-ready', '1');
                P.get(img.dataset.photo).then(function (rec) {
                    if (!rec) { img.closest('.ph') && img.closest('.ph').classList.add('is-missing'); return; }
                    img.src = img.dataset.size === 'full' ? rec.full : rec.thumb;
                    img.addEventListener('load', function () { img.classList.add('is-loaded'); }, { once: true });
                });
            });
        }
    };
})();
